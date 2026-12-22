import { For, Show, createEffect, createSignal, onSettled } from 'solid-js'
import {
  Button,
  DropdownMenu,
  EmptyState,
  Icon,
  IconButton,
  Progress,
  createUndoStack,
} from '@wfe/components'
import { DragDropFeedback, DragPreview } from '@wfe/components/dnd'
import { nativeEvents } from '@wfe/components/events'
import { iconEllipsis, iconRedo2, iconUndo2 } from '@wfe/components/icons'
import { KanbanBoard, KanbanColumn, KanbanItem } from '@wfe/components/kanban'
import { createSortable, moveSortableItem } from '@wfe/components/sortable'
import type { SortableContainer, SortableMove } from '@wfe/components/sortable'
import '../../shared/drag-and-drop/style.css'

const jobs: Record<string, { title: string; steps: readonly string[] }> = {
  pricing: {
    title: 'Compare pricing pages',
    steps: ['Find pricing', 'read 6 pages', 'Write findings'],
  },
  feedback: {
    title: 'Sort user feedback',
    steps: ['Read responses', 'Group by topic', 'Draft summary'],
  },
  search: {
    title: 'Add search to the docs',
    steps: ['grep Search', 'Update indexing', 'Verify results'],
  },
  theme: {
    title: 'Fix dark mode flash',
    steps: [
      'Inspect theme state',
      'Update initialization',
      'Review light and dark',
    ],
  },
  billing: {
    title: 'Review the billing PR',
    steps: ['Read diff', 'run tests', 'Write review'],
  },
  guide: { title: 'Update the guide', steps: ['Complete'] },
}
const titles: Record<string, string> = {
  research: 'Research',
  code: 'Code',
  review: 'Review',
  done: 'Done',
}
const codeLimit = 2
const initial: readonly SortableContainer[] = [
  { id: 'research', items: ['pricing', 'feedback'] },
  { id: 'code', items: ['search', 'theme'] },
  { id: 'review', items: ['billing'] },
  { id: 'done', items: ['guide'] },
]
const initialProgress: Record<string, number> = {
  pricing: 40,
  search: 25,
  billing: 60,
  guide: 100,
}
const tickInterval = 500
const progressPerTick = 5

export function TaskBoardExample() {
  const [lanes, setLanes] = createSignal(initial)
  const [progress, setProgress] = createSignal(initialProgress)
  const [running, setRunning] = createSignal(false)
  const [message, setMessage] = createSignal('')
  let region: HTMLElement | undefined

  const sorter = createSortable({
    get containers() {
      return lanes()
    },
    onMove: acceptMove,
  })
  const history = createUndoStack<readonly SortableContainer[]>({
    get disabled() {
      return Boolean(sorter.dragDrop.operation())
    },
    apply(next, previous, direction) {
      if (lanes() !== previous) return false
      setRunning(false)
      replaceOrder(next)
      setMessage(direction === 'undo' ? 'Change undone.' : 'Change redone.')
      return true
    },
  })

  const doneCount = () =>
    lanes().find((lane) => lane.id === 'done')!.items.length
  const allDone = () => doneCount() === Object.keys(jobs).length
  function replaceOrder(next: readonly SortableContainer[], movedId?: string) {
    const focused = region?.ownerDocument.activeElement
    const task =
      focused?.closest('[data-task]')?.getAttribute('data-task') ?? movedId
    // A returned completed job can run again. Progress ticks are independent
    // of the history of accepted board moves.
    setProgress((current) => {
      const updated = { ...current }
      for (const lane of next) {
        if (lane.id === 'done') continue
        for (const id of lane.items)
          if (updated[String(id)] === 100) updated[String(id)] = 0
      }
      return updated
    })
    setLanes(next)
    if (region?.contains(focused ?? null) || task)
      onSettled(() => {
        if (!region?.isConnected) return
        const document = region.ownerDocument
        const active = document.activeElement
        if (
          active &&
          active !== document.body &&
          !(active === focused && active.matches(':disabled'))
        )
          return
        const card =
          task && region.querySelector<HTMLElement>(`[data-task="${task}"]`)
        const destination = card || region
        destination.focus()
      })
  }
  function acceptOrder(next: readonly SortableContainer[], movedId?: string) {
    const before = lanes()
    if (next === before) return
    replaceOrder(next, movedId)
    history.record(before, next)
  }
  function acceptMove(move: SortableMove) {
    const current = lanes()
    const next = moveSortableItem(current, move)
    if (next === current) return
    const job = jobs[String(move.itemId)]!
    const target = next.find(
      (lane) => lane.id === move.destination.containerId,
    )!
    if (target.id === 'code' && target.items.length > codeLimit) {
      setMessage(
        `Move declined. Code is full. ${job.title} stayed in ${titles[String(move.source.containerId)]}.`,
      )
      return
    }
    acceptOrder(next, String(move.itemId))
    setMessage(`Moved ${job.title} to ${titles[String(target.id)]}.`)
  }

  function tick() {
    if (sorter.dragDrop.operation()) return
    const current = lanes()
    const nextProgress = { ...progress() }
    const finished: string[] = []
    for (const lane of current) {
      if (lane.id === 'done' || !lane.items.length) continue
      const id = String(lane.items[0])
      const amount = Math.min(100, (nextProgress[id] ?? 0) + progressPerTick)
      nextProgress[id] = amount
      if (amount === 100) finished.push(id)
    }
    setProgress(nextProgress)
    if (finished.length) {
      const next = current.map((lane) => ({
        ...lane,
        items:
          lane.id === 'done'
            ? [...lane.items, ...finished]
            : lane.items.filter((id) => !finished.includes(String(id))),
      }))
      acceptOrder(next)
      setMessage(
        `${finished.length} ${finished.length === 1 ? 'task finished' : 'tasks finished'}.`,
      )
    }
    const done = current.find((lane) => lane.id === 'done')!.items.length
    if (done + finished.length === Object.keys(jobs).length) setRunning(false)
  }
  createEffect(running, (active) => {
    if (!active) return
    const timer = setInterval(tick, tickInterval)
    return () => clearInterval(timer)
  })

  return (
    <section
      class="board-example ui-stack"
      aria-label="Task board example"
      tabindex={-1}
      ref={[
        (node) => {
          region = node
        },
        nativeEvents({ keydown: history.onKeyDown }),
      ]}
    >
      <header class="table-workspace-header">
        <div class="table-workspace-title">
          <div
            class="table-workspace-title-face ui-button"
            data-variant="outline"
            data-tone="neutral"
          >
            <div class="table-workspace-title-text">
              <h1>Task board</h1>
            </div>
          </div>
        </div>
        <div class="table-workspace-header-actions">
          <output aria-live="polite">
            <span class="ui-metric">
              {doneCount()}/{Object.keys(jobs).length}
            </span>{' '}
            <span class="ui-system-label">tasks done</span>
          </output>
        </div>
      </header>
      <div class="ui-action-bar">
        <Button
          variant={running() ? 'filled' : 'outline'}
          tone="neutral"
          disabled={allDone()}
          onClick={() => setRunning((active) => !active)}
        >
          {running() ? 'Pause' : 'Run'}
        </Button>
        <output class="ui-action-bar-text ui-system-label" aria-live="polite">
          {allDone() ? 'All tasks complete' : running() ? 'Working' : 'Paused'}
        </output>
        <IconButton
          aria-label="Undo"
          title="Undo"
          disabled={!history.canUndo()}
          onClick={history.undo}
        >
          <Icon glyph={iconUndo2} />
        </IconButton>
        <IconButton
          aria-label="Redo"
          title="Redo"
          disabled={!history.canRedo()}
          onClick={history.redo}
        >
          <Icon glyph={iconRedo2} />
        </IconButton>
        <Button
          onClick={() => {
            sorter.cancel()
            setRunning(false)
            setLanes(initial)
            setProgress(initialProgress)
            history.clear()
            setMessage('Board reset.')
          }}
        >
          Reset
        </Button>
      </div>
      <KanbanBoard
        aria-label="Tasks"
        style={{
          '--ui-kanban-column-width':
            'var(--ui-kanban-compact-column-width, 15rem)',
        }}
      >
        <For each={initial}>
          {(column) => {
            const items = () =>
              lanes().find((lane) => lane.id === column.id)!.items
            const done = column.id === 'done'
            return (
              <KanbanColumn
                id={column.id}
                title={titles[String(column.id)]!}
                sortable={sorter}
                headerDecoration={done ? 'neutral' : 'primary'}
                headerDecorationAlways
                actions={
                  !done && (
                    <span
                      class="ui-kanban-status"
                      role="img"
                      data-active={running() && items().length ? '' : undefined}
                      title={
                        column.id === 'code'
                          ? items().length >= codeLimit
                            ? 'Code is full'
                            : `Code holds ${codeLimit} tasks`
                          : undefined
                      }
                      aria-label={`${items().length} tasks`}
                    />
                  )
                }
              >
                <For each={items()}>
                  {(id, index) => {
                    const job = jobs[String(id)]!
                    const amount = () =>
                      done ? 100 : (progress()[String(id)] ?? 0)
                    const step = () =>
                      job.steps[
                        Math.min(
                          job.steps.length - 1,
                          Math.floor((amount() * job.steps.length) / 100),
                        )
                      ]
                    return (
                      <KanbanItem
                        id={id}
                        label={job.title}
                        title={job.title}
                        description={
                          done
                            ? undefined
                            : index() === 0
                              ? `→ ${step()}`
                              : 'Queued'
                        }
                        sortable={sorter}
                        dragSurface="card"
                        data-task={String(id)}
                        data-complete={done ? '' : undefined}
                        aria-label={done ? `${job.title}, complete` : undefined}
                        decoration={done ? 'neutral' : 'primary'}
                        decorationActive={!done && running() && index() === 0}
                        actions={
                          <DropdownMenu>
                            <DropdownMenu.Trigger
                              kind="icon"
                              aria-label={`Move ${job.title}`}
                            >
                              <Icon glyph={iconEllipsis} />
                            </DropdownMenu.Trigger>
                            <DropdownMenu.Portal>
                              <DropdownMenu.Content>
                                <For
                                  each={initial.filter(
                                    (lane) => lane.id !== column.id,
                                  )}
                                >
                                  {(destination) => (
                                    <DropdownMenu.Item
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
                      >
                        <Show when={!done}>
                          <Progress
                            aria-label={`${job.title} progress`}
                            value={amount()}
                            max={100}
                          />
                        </Show>
                      </KanbanItem>
                    )
                  }}
                </For>
                <Show when={!items().length}>
                  <EmptyState>No tasks</EmptyState>
                </Show>
              </KanbanColumn>
            )
          }}
        </For>
      </KanbanBoard>
      <DragDropFeedback scope={sorter.dragDrop} instructions={false} />
      <DragPreview scope={sorter.dragDrop} />
      <footer class="ui-action-bar">
        <p class="ui-action-bar-text ui-help">
          Drag a task or use its move menu. Code holds {codeLimit} tasks. Try
          moving a Research task into Code while it is full. Press Space and the
          arrow keys to move a focused card, Space to drop, or Escape to cancel.
          Ctrl+Z or Cmd+Z undoes. Shift+Ctrl+Z, Shift+Cmd+Z or Ctrl+Y redoes.
        </p>
        <output class="ui-system-label" aria-live="polite">
          {message()}
        </output>
      </footer>
    </section>
  )
}
