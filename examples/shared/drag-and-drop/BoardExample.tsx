import {
  For,
  Show,
  createSignal,
  createStore,
  createUniqueId,
  reconcile,
} from 'solid-js'
import {
  Button,
  Badge,
  FormGrid,
  Select,
  Checkbox,
  DropdownMenu,
  Field,
  Icon,
  IconButton,
  Input,
  Label,
  Sheet,
  EmptyState,
} from '@wfe/components'
import { DragDropFeedback, DragPreview } from '@wfe/components/dnd'
import { KanbanBoard, KanbanColumn, KanbanItem } from '@wfe/components/kanban'
import { createSortable, moveSortableItem } from '@wfe/components/sortable'
import type {
  SortableContainer,
  SortableId,
  SortableMove,
} from '@wfe/components/sortable'
import { nativeEvents } from '@wfe/components/events'
import { primaryColors } from '@wfe/components/theme'
import { iconEllipsis, iconPlus } from '@wfe/components/icons'
import { LoadingArea } from '../loading/LoadingArea'
import './style.css'

type Issue = { id: string; title: string; description: string; tags: string[] }
const categories = ['Design', 'Engineering', 'Accessibility', 'Testing']
const stageAccents = {
  planned: primaryColors.find((accent) => accent.name === 'Blue')!,
  active: primaryColors.find((accent) => accent.name === 'Green')!,
}
function stageStyle(id: SortableId) {
  const accent = stageAccents[id as keyof typeof stageAccents]
  return accent
    ? { '--ui-primary': `light-dark(${accent.light}, ${accent.dark})` }
    : undefined
}
const initial: ReadonlyArray<SortableContainer> = [
  { id: 'planned', items: ['outline', 'review', 'test'] },
  { id: 'active', items: ['keyboard'] },
  { id: 'done', items: [] },
]
const titles: Record<string, string> = {
  planned: 'Planned',
  active: 'Active',
  done: 'Done',
}
const seed: Issue[] = [
  {
    id: 'outline',
    title: 'Outline the release',
    tags: ['Engineering'],
    description: 'Agree on the scope before work starts.',
  },
  {
    id: 'review',
    title: 'Review the design',
    tags: ['Design'],
    description: 'Compare the light and dark themes.',
  },
  {
    id: 'test',
    title: 'Test the small screen',
    tags: ['Testing', 'Accessibility'],
    description: 'Use the move menu when a destination is offscreen.',
  },
  {
    id: 'keyboard',
    title: 'Support the keyboard',
    tags: ['Engineering', 'Accessibility'],
    description:
      'Pick up with Space, move with arrows, and drop with Space. Escape cancels.',
  },
]
const seedIssues = () =>
  Object.fromEntries(
    seed.map((issue) => [issue.id, { ...issue, tags: [...issue.tags] }]),
  )
export function BoardExample(props: { outlinedClean?: boolean } = {}) {
  const columnInstructionsId = createUniqueId()
  const [lanes, setLanes] = createSignal(initial)
  const [issues, setIssues] = createStore<Record<string, Issue>>(seedIssues())
  const [readonly, setReadonly] = createSignal(false)
  const [reject, setReject] = createSignal(false)
  const [loading, setLoading] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const [requests, setRequests] = createSignal(0)
  const [selected, setSelected] = createSignal<Issue>()
  const [title, setTitle] = createSignal('')
  const [description, setDescription] = createSignal('')
  const [tags, setTags] = createSignal<string[]>([])
  const [open, setOpen] = createSignal(false)
  const [origin, setOrigin] = createSignal<HTMLElement>()
  let nextId = 1
  const sorter = createSortable({
    get containers() {
      return lanes()
    },
    get disabled() {
      return readonly() || loading()
    },
    onMove(move: SortableMove) {
      setRequests((value) => value + 1)
      if (reject()) {
        setMessage(
          'The example app rejected this move. The board keeps its accepted order.',
        )
        return
      }
      setLanes((current) => moveSortableItem(current, move))
      setMessage(`Moved ${issues[String(move.itemId)]?.title ?? move.itemId}.`)
    },
  })
  const columnSorter = createSortable({
    get containers() {
      return [{ id: 'board', items: lanes().map((lane) => lane.id) }]
    },
    orientation: 'horizontal',
    get disabled() {
      return readonly() || loading()
    },
    onMove(move: SortableMove) {
      setRequests((value) => value + 1)
      if (reject()) {
        setMessage('The example app rejected this column move.')
        return
      }
      setLanes((current) => {
        const order = [{ id: 'board', items: current.map((lane) => lane.id) }]
        const next = moveSortableItem(order, move)
        if (next === order) return current
        const byId = new Map(current.map((lane) => [lane.id, lane]))
        return next[0]!.items.map((id) => byId.get(id)!)
      })
      setMessage(`Moved ${titles[String(move.itemId)] ?? move.itemId} column.`)
    },
  })
  function edit(issue: Issue | undefined, trigger: HTMLElement) {
    setOrigin(trigger)
    setSelected(issue)
    setTitle(issue?.title ?? '')
    setDescription(issue?.description ?? '')
    setTags([...(issue?.tags ?? [])])
    setOpen(true)
  }
  function save(event: SubmitEvent) {
    event.preventDefault()
    if (readonly() || !title().trim()) return
    const previous = selected()
    if (previous) {
      const next = {
        title: title(),
        description: description(),
        tags: [...tags()],
      }
      setIssues((draft) => {
        const issue = draft[previous.id]
        if (!issue) return
        issue.title = next.title
        issue.description = next.description
        issue.tags.splice(0, issue.tags.length, ...next.tags)
      })
    } else {
      const id = `new-${nextId++}`
      const issue = {
        id,
        title: title(),
        description: description(),
        tags: [...tags()],
      }
      setIssues((draft) => {
        draft[id] = issue
      })
      setLanes((current) =>
        current.map((lane) =>
          lane.id === 'planned'
            ? { ...lane, items: [...lane.items, id] }
            : lane,
        ),
      )
    }
    setMessage(previous ? 'Issue updated.' : 'Issue created.')
    setOpen(false)
  }
  function addSamples() {
    const extra = Array.from({ length: 24 }, () => {
      const id = `sample-${nextId++}`
      return {
        id,
        title: `Sample issue ${id}`,
        tags: ['Testing'],
        description: 'Sample content to explore scrolling and drop targets.',
      }
    })
    setIssues((draft) => {
      for (const issue of extra) draft[issue.id] = issue
    })
    setLanes((current) =>
      current.map((lane) =>
        lane.id === 'planned'
          ? {
              ...lane,
              items: [...lane.items, ...extra.map((issue) => issue.id)],
            }
          : lane,
      ),
    )
  }
  const issueFor = (id: SortableId) => issues[String(id)]!
  return (
    <section
      class={props.outlinedClean ? 'board-example ui-stack' : 'board-example'}
      aria-label="Issue board example"
    >
      <header class="table-workspace-header">
        <div class="table-workspace-title">
          <div
            class="table-workspace-title-face ui-button"
            data-variant="outline"
            data-tone="neutral"
          >
            <div class="table-workspace-title-text">
              <h1>Board</h1>
            </div>
          </div>
        </div>
        <div class="table-workspace-header-actions">
          <Button
            disabled={readonly() || loading()}
            onClick={(event) => edit(undefined, event.currentTarget)}
          >
            <Icon glyph={iconPlus} />
            Create issue
          </Button>
        </div>
      </header>
      <div class="ui-action-bar">
        <Checkbox checked={readonly()} onChange={setReadonly}>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Read only</Checkbox.Label>
        </Checkbox>
        <Checkbox checked={reject()} onChange={setReject}>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Reject moves</Checkbox.Label>
        </Checkbox>
        <Checkbox checked={loading()} onChange={setLoading}>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Loading</Checkbox.Label>
        </Checkbox>
        <Button disabled={readonly() || loading()} onClick={addSamples}>
          Add sample issues
        </Button>
        <Button
          onClick={() => {
            sorter.cancel()
            columnSorter.cancel()
            setLanes(initial)
            setIssues(reconcile(seedIssues()))
            setMessage('Board reset.')
          }}
        >
          Reset
        </Button>
      </div>
      <p class="board-example-help">
        Drag a card to move it. Focus a card and press Space to pick it up.
        Arrow keys choose a destination, Space drops, and Escape cancels. Click
        a card or press F2 to open its details. Focus a card and press Enter or
        type to rename it.
      </p>
      <Show
        when={!loading()}
        fallback={
          <div class="board-example-loading">
            <LoadingArea label="Loading issues" />
          </div>
        }
      >
        <KanbanBoard
          aria-label="Issues"
          style={
            props.outlinedClean
              ? {
                  '--ui-kanban-column-width':
                    'var(--ui-kanban-compact-column-width, 15rem)',
                }
              : undefined
          }
        >
          <For each={lanes().map((lane) => lane.id)}>
            {(laneId) => {
              const lane = () => lanes().find((value) => value.id === laneId)!
              return (
                <KanbanColumn
                  frameless={!props.outlinedClean}
                  style={props.outlinedClean ? undefined : stageStyle(laneId)}
                  headerDecoration={laneId === 'done' ? 'neutral' : 'primary'}
                  headerDecorationAlways
                  instructionsId={columnInstructionsId}
                  sortable={sorter}
                  columnSortable={columnSorter}
                  id={laneId}
                  title={titles[String(laneId)]!}
                  count={lane().items.length}
                  disabled={readonly()}
                >
                  <For each={lane().items}>
                    {(id) => {
                      let menuTrigger!: HTMLButtonElement
                      return (
                        <KanbanItem
                          title={issueFor(id).title}
                          description={issueFor(id).description}
                          dragSurface="card"
                          decoration={laneId === 'done' ? 'neutral' : 'primary'}
                          decorationActive={open() && selected()?.id === id}
                          id={id}
                          label={issueFor(id).title}
                          sortable={sorter}
                          disabled={readonly()}
                          data-issue={String(id)}
                          data-complete={
                            props.outlinedClean && laneId === 'done'
                              ? ''
                              : undefined
                          }
                          onOpen={(card) => edit(issueFor(id), card)}
                          onRename={(title) => {
                            if (readonly() || loading() || !title.trim()) return
                            setIssues((draft) => {
                              const issue = draft[String(id)]
                              if (issue) issue.title = title.trim()
                            })
                            setMessage(`Renamed ${title.trim()}.`)
                          }}
                          actions={
                            <DropdownMenu>
                              <DropdownMenu.Trigger
                                as={IconButton}
                                ref={menuTrigger}
                                aria-label={`Actions for ${issueFor(id).title}`}
                              >
                                <Icon glyph={iconEllipsis} />
                              </DropdownMenu.Trigger>
                              <DropdownMenu.Portal>
                                <DropdownMenu.Content>
                                  <DropdownMenu.Item
                                    disabled={readonly()}
                                    onSelect={() =>
                                      edit(issueFor(id), menuTrigger)
                                    }
                                  >
                                    Edit
                                  </DropdownMenu.Item>
                                  <For each={lanes()}>
                                    {(destination) => (
                                      <DropdownMenu.Item
                                        disabled={readonly()}
                                        onSelect={() =>
                                          sorter.requestMove(id, {
                                            containerId: destination.id,
                                            beforeId: null,
                                          })
                                        }
                                      >
                                        Move to {titles[String(destination.id)]}
                                      </DropdownMenu.Item>
                                    )}
                                  </For>
                                </DropdownMenu.Content>
                              </DropdownMenu.Portal>
                            </DropdownMenu>
                          }
                          meta={
                            issueFor(id).tags.length > 0 && (
                              <div
                                class="board-example-tags"
                                role="list"
                                aria-label="Categories"
                              >
                                <For each={issueFor(id).tags}>
                                  {(tag) => (
                                    <Badge role="listitem" data-value="">
                                      {tag}
                                    </Badge>
                                  )}
                                </For>
                              </div>
                            )
                          }
                        />
                      )
                    }}
                  </For>
                  <Show when={lane().items.length === 0}>
                    <EmptyState>No issues</EmptyState>
                  </Show>
                </KanbanColumn>
              )
            }}
          </For>
        </KanbanBoard>
      </Show>
      <DragDropFeedback scope={sorter.dragDrop} instructions={false} />
      <DragPreview scope={sorter.dragDrop} />
      <DragDropFeedback
        instructionsId={columnInstructionsId}
        scope={columnSorter.dragDrop}
      />
      <DragPreview scope={columnSorter.dragDrop} />
      <footer
        class={props.outlinedClean ? 'ui-action-bar' : 'board-example-footer'}
      >
        <span role="status">{message()}</span>
        <span data-ui-text="system" data-move-requests={requests()}>
          {requests()} move requests
        </span>
      </footer>
      <Sheet open={open()} onOpenChange={setOpen}>
        <Sheet.Portal>
          <Sheet.Overlay />
          <Sheet.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              origin()?.focus()
            }}
          >
            <Sheet.Title>
              {selected() ? 'Issue details' : 'Create issue'}
            </Sheet.Title>
            <Sheet.Description>
              Edit the issue title, description, and categories.
            </Sheet.Description>
            <form
              class="board-example-form"
              ref={nativeEvents({ submit: save })}
            >
              <FormGrid>
                <Field>
                  <Label>Title</Label>
                  <Input
                    required
                    value={title()}
                    onValueChange={setTitle}
                    readonly={readonly()}
                  />
                </Field>
                <Field>
                  <Label>Description</Label>
                  <Input
                    value={description()}
                    onValueChange={setDescription}
                    readonly={readonly()}
                  />
                </Field>
                <Select<string>
                  multiple
                  options={categories}
                  value={tags()}
                  onChange={setTags}
                  disabled={readonly()}
                  itemComponent={(props) => (
                    <Select.Item item={props.item}>
                      <Select.ItemLabel>{props.item.rawValue}</Select.ItemLabel>
                      <Select.ItemIndicator />
                    </Select.Item>
                  )}
                >
                  <Select.Label>Tags</Select.Label>
                  <Select.Trigger>
                    <Select.Value<string>>
                      {(state) =>
                        state.selectedOptions().join(', ') ||
                        'Choose categories'
                      }
                    </Select.Value>
                  </Select.Trigger>
                  <Select.Portal>
                    <Select.Content>
                      <Select.Listbox />
                    </Select.Content>
                  </Select.Portal>
                </Select>
              </FormGrid>
              <div class="ui-form-actions">
                <Button type="submit" disabled={readonly()}>
                  Save
                </Button>
                <Sheet.CloseButton as={Button}>Cancel</Sheet.CloseButton>
              </div>
            </form>
          </Sheet.Content>
        </Sheet.Portal>
      </Sheet>
    </section>
  )
}
