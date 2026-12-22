import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, For, Show } from 'solid-js'
import {
  Badge,
  Button,
  DropdownMenu,
  EmptyState,
  Icon,
  IconButton,
} from '@wfe/components'
import { iconEllipsis } from '@wfe/components/icons'
import { DragDropFeedback, DragPreview } from '@wfe/components/dnd'
import { KanbanBoard, KanbanColumn, KanbanItem } from '@wfe/components/kanban'
import { createSortable } from '@wfe/components/sortable'
import {
  TableControlSection,
  TableFilter,
  TableWorkspace,
} from '@wfe/components/table'
import '../shared/drag-and-drop/style.css'
import { badgeColor, TrackerBadge } from './controls'
import { Refusal } from '../shared/issue-workflow/TextControls'
import { filterActive, FiltersPane, OrderPicker } from './IssueLists'
import type { ListProps } from './IssueLists'
import { openStatuses, personName, statuses, types } from './store'
import type { IssueType, Status } from './store'
import { issueActionGroups } from './issueActions'
import { ActionChoices, RecordContext } from '../shared/issue-workflow/Workflow'

const pageSize = 50
const dueDateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
})

export function IssueBoard(
  props: ListProps & {
    toolbarActions: JSX.Element
    message: string
    onRefusal: (message: string) => void
  },
) {
  const [limits, setLimits] = createSignal<Partial<Record<Status, number>>>({})
  const rows = createMemo(() =>
    props.store.list(
      props.criteria,
      props.criteria.order ?? 'manual',
      props.criteria.search,
    ),
  )
  const lanes = createMemo(() => {
    const issues = props.store.issues()
    const visible = rows()
    return openStatuses.map((status) => {
      const items = visible.filter((row) => row.status === status)
      const columnIssues = issues.filter((issue) => issue.status === status)
      const typeCounts = new Map<IssueType, number>()
      for (const { type } of columnIssues)
        typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1)
      // A filter or a single card does not establish the column's usual type.
      const commonType = [...typeCounts].find(
        ([, count]) => count > 1 && count > columnIssues.length / 2,
      )?.[0]
      return {
        id: status,
        items: items
          .slice(0, limits()[status] ?? pageSize)
          .map((row) => row.id),
        total: items.length,
        commonType: commonType ?? 'task',
      }
    })
  })
  const sorter = createSortable({
    get containers() {
      return lanes()
    },
    onMove(move) {
      const issue = props.store.issue(String(move.itemId))
      const status = openStatuses.find(
        (code) => code === move.destination.containerId,
      )
      if (!issue || !status) return
      const result = props.store.editIssue(issue.id, issue.revision, { status })
      props.onRefusal(result.ok ? '' : result.message)
      if (result.ok && props.criteria.order !== 'priority') {
        const before = move.destination.beforeId
        const last = lanes()
          .find((lane) => lane.id === status)
          ?.items.filter((id) => id !== issue.id)
          .at(-1)
        if (before != null) props.store.move(issue.id, String(before), 'before')
        else if (last) props.store.move(issue.id, last, 'after')
      }
    },
  })
  const groups = (id: string) =>
    issueActionGroups(props.store, [id], props.onRefusal)
  const board = (
    <RecordContext
      selector="[data-issue-id]"
      id={(card) => card.getAttribute('data-issue-id') ?? undefined}
      groups={groups}
      onOpen={props.onIssue}
    >
      <section class="board-example ui-stack table-scroll">
        <Refusal message={props.message} />
        <KanbanBoard class="tracker-board" aria-label="Issues by status">
          <For each={openStatuses}>
            {(status) => {
              const lane = () => lanes().find((entry) => entry.id === status)!
              return (
                <KanbanColumn
                  id={status}
                  sortable={sorter}
                  title={statuses[status].label}
                  count={lane().total}
                  style={{ '--ui-primary': badgeColor('status', status) }}
                  headerDecoration="primary"
                  headerDecorationAlways
                  data-status={status}
                >
                  <For each={lane().items}>
                    {(id) => {
                      const issue = () => props.store.issue(id)!
                      const assignee = () => personName(issue().assignee)
                      const due = () => issue().scheduledEnd
                      let menuTrigger!: HTMLButtonElement
                      return (
                        <KanbanItem
                          id={id}
                          label={issue().title}
                          title={issue().title}
                          description={issue()
                            .description.split(/\r\n?|\n/, 1)[0]
                            ?.trim()}
                          sortable={sorter}
                          dragSurface="card"
                          decoration="primary"
                          data-issue={issue().number}
                          data-issue-id={id}
                          onOpen={(card) => props.onIssue(id, card)}
                          actions={
                            <DropdownMenu>
                              <DropdownMenu.Trigger
                                as={IconButton}
                                ref={menuTrigger}
                                aria-label={`Actions for ${issue().title}`}
                              >
                                <Icon glyph={iconEllipsis} />
                              </DropdownMenu.Trigger>
                              <DropdownMenu.Portal>
                                <DropdownMenu.Content>
                                  <DropdownMenu.Item
                                    onSelect={() =>
                                      props.onIssue(id, menuTrigger)
                                    }
                                  >
                                    Open
                                  </DropdownMenu.Item>
                                  <ActionChoices groups={groups(id)} />
                                </DropdownMenu.Content>
                              </DropdownMenu.Portal>
                            </DropdownMenu>
                          }
                          meta={
                            <>
                              <span class="ui-kanban-item-id">
                                #{issue().number}
                              </span>
                              <Show when={issue().type !== lane().commonType}>
                                <Badge>{types[issue().type]}</Badge>
                              </Show>
                              <Show
                                when={
                                  issue().priority === 'high' ||
                                  issue().priority === 'urgent'
                                }
                              >
                                <TrackerBadge
                                  kind="priority"
                                  code={issue().priority}
                                />
                              </Show>
                              <Show when={assignee() || due()}>
                                <span class="ui-help tracker-board-assignment">
                                  {assignee()}
                                  {assignee() && due() && ' · '}
                                  <Show when={due()}>
                                    {(date) => (
                                      <>
                                        Due{' '}
                                        <time datetime={date()}>
                                          {dueDateFormat.format(
                                            new Date(date()),
                                          )}
                                        </time>
                                      </>
                                    )}
                                  </Show>
                                </span>
                              </Show>
                            </>
                          }
                        />
                      )
                    }}
                  </For>
                  <Show when={!lane().items.length}>
                    <EmptyState>No issues</EmptyState>
                  </Show>
                  <Show when={lane().items.length < lane().total}>
                    <Button
                      aria-label={`Load more ${statuses[status].label} issues`}
                      onClick={() =>
                        setLimits((previous) => ({
                          ...previous,
                          [status]: (previous[status] ?? pageSize) + pageSize,
                        }))
                      }
                    >
                      Load more
                    </Button>
                  </Show>
                </KanbanColumn>
              )
            }}
          </For>
        </KanbanBoard>
        <DragDropFeedback scope={sorter.dragDrop} instructions={false} />
        <DragPreview scope={sorter.dragDrop} />
      </section>
    </RecordContext>
  )
  return (
    <TableWorkspace
      label="Issue board"
      resultsHeader="Board"
      controlsHeader={props.toolbarActions}
      fill
      toolbarLayout="nowrap"
      controlsPlacement="left"
      footerEnabled={false}
      controls={
        <TableControlSection title="Filters" defaultOpen>
          <div class="toolbar">
            <TableFilter
              label="Search issues"
              placeholder="Number or title"
              clearLabel="Clear search"
              search
              value={props.criteria.search ?? ''}
              onValueChange={(search) =>
                props.onCriteria({ ...props.criteria, search })
              }
            />
          </div>
          <FiltersPane
            store={props.store}
            criteria={props.criteria}
            onCriteria={props.onCriteria}
          />
          <OrderPicker
            criteria={props.criteria}
            onCriteria={props.onCriteria}
          />
          <Show when={props.criteria.search || filterActive(props.criteria)}>
            <div class="toolbar">
              <Button
                onClick={() =>
                  props.onCriteria({ order: props.criteria.order })
                }
              >
                Clear filters
              </Button>
            </div>
          </Show>
        </TableControlSection>
      }
    >
      {board}
    </TableWorkspace>
  )
}
