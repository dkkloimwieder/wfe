import { createMemo, createSignal, For, Show } from 'solid-js'
import {
  Avatar,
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
import { badgeColor, Refusal, TrackerBadge } from './controls'
import { filterActive, FiltersPane, OrderPicker } from './IssueLists'
import type { ListProps } from './IssueLists'
import { openStatuses, personName, statuses, types } from './store'
import type { Status } from './store'

const pageSize = 50

export function IssueBoard(
  props: ListProps & { message: string; onRefusal: (message: string) => void },
) {
  const [limits, setLimits] = createSignal<Partial<Record<Status, number>>>({})
  const rows = createMemo(() =>
    props.store.list(
      props.criteria,
      props.criteria.order ?? 'manual',
      props.criteria.search,
    ),
  )
  const lanes = createMemo(() =>
    openStatuses.map((status) => {
      const items = rows().filter((row) => row.status === status)
      return {
        id: status,
        items: items
          .slice(0, limits()[status] ?? pageSize)
          .map((row) => row.id),
        total: items.length,
      }
    }),
  )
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
  const board = (
    <section class="board-example table-scroll">
      <Refusal message={props.message} />
      <KanbanBoard aria-label="Issues by status">
        <For each={openStatuses}>
          {(status) => {
            const lane = () => lanes().find((entry) => entry.id === status)!
            return (
              <KanbanColumn
                id={status}
                sortable={sorter}
                frameless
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
                                <For
                                  each={openStatuses.filter(
                                    (code) => code !== status,
                                  )}
                                >
                                  {(code) => (
                                    <DropdownMenu.Item
                                      onSelect={() =>
                                        sorter.requestMove(id, {
                                          containerId: code,
                                          beforeId: null,
                                        })
                                      }
                                    >
                                      Move to {statuses[code].label}
                                    </DropdownMenu.Item>
                                  )}
                                </For>
                              </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                          </DropdownMenu>
                        }
                        meta={
                          <>
                            <span class="ui-kanban-item-id">
                              #{issue().number}
                            </span>
                            <Badge>{types[issue().type]}</Badge>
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
                            <Show when={personName(issue().assignee)}>
                              {(name) => (
                                <div data-kanban-footer-end="">
                                  <Avatar size="small" name={name()} />
                                </div>
                              )}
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
  )
  return (
    <TableWorkspace
      label="Issue board"
      resultsHeader="Board"
      fill
      toolbarLayout="wrap"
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
