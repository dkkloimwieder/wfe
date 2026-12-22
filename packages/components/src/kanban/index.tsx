import {
  Show,
  createEffect,
  createMemo,
  createUniqueId,
  omit,
  onSettled,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DecorationColor } from '../theme/appearance'
import { DropIndicator, DragHandle } from '../dnd/DragDropFeedback'
import { Card } from '../components/Display'
import { styledClasses } from '../internal/classes'
import {
  callHandler,
  nativeEventProps,
  ownedElementEvents,
} from '../internal/events'
import { createSortableContainer, createSortableItem } from '../sortable'
import { createSortableItemRegistration } from '../sortable/registrations'
import type { SortableScope, SortableId } from '../sortable'
import { createSpatialFocus } from '../createSpatialFocus'
import { createInlineEdit } from '../createInlineEdit'
import { InlineEditInput } from '../internal/InlineEditInput'

export type KanbanBoardProps = JSX.HTMLAttributes<HTMLDivElement>
/** A scroll-contained board. The caller supplies columns and accepted item order. */
export function KanbanBoard(props: KanbanBoardProps) {
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <div
      {...attributes}
      role={props.role ?? 'group'}
      class={styledClasses('ui-kanban-board', props.class)}
      ref={[props.ref, events]}
    />
  )
}

export type KanbanColumnProps = Omit<
  JSX.HTMLAttributes<HTMLElement>,
  'id' | 'title'
> & {
  id: SortableId
  title: string
  sortable: SortableScope
  /** Optional, separate horizontal sorter for column ordering. */
  columnSortable?: SortableScope
  count?: number
  frameless?: boolean
  headerDecoration?: boolean | DecorationColor
  headerDecorationHover?: boolean
  headerDecorationFocusWithin?: boolean
  headerDecorationAlways?: boolean
  headerDecorationActive?: boolean
  actions?: JSX.Element
  disabled?: boolean
  instructionsId?: string
}
export function KanbanColumn(props: KanbanColumnProps) {
  const drop = createSortableContainer(props.sortable, {
    get id() {
      return props.id
    },
    get label() {
      return props.title
    },
    get disabled() {
      return props.disabled
    },
  })
  const attributes = omit(
    props,
    'id',
    'title',
    'sortable',
    'columnSortable',
    'count',
    'frameless',
    'headerDecoration',
    'headerDecorationHover',
    'headerDecorationFocusWithin',
    'headerDecorationAlways',
    'headerDecorationActive',
    'actions',
    'disabled',
    'instructionsId',
    'children',
    'ref',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(props)
  return (
    <section
      {...attributes}
      class={styledClasses('ui-kanban-column', props.class)}
      aria-label={props.title}
      data-frameless={props.frameless || undefined}
      ref={[props.ref, events]}
    >
      <header
        class="ui-kanban-column-header"
        data-ui-section-decoration={
          props.headerDecoration === true
            ? 'primary'
            : props.headerDecoration || 'none'
        }
        data-ui-section-hover={
          props.headerDecorationHover !== false ? '' : undefined
        }
        data-ui-section-focus={
          props.headerDecorationFocusWithin !== false ? '' : undefined
        }
        data-ui-section-always={props.headerDecorationAlways ? '' : undefined}
        data-ui-section-active={props.headerDecorationActive ? '' : undefined}
      >
        <Show
          keyed
          when={props.columnSortable}
          fallback={<h2>{props.title}</h2>}
        >
          {(scope) => (
            <ColumnHandle
              sortable={scope}
              id={props.id}
              title={props.title}
              disabled={props.disabled}
              instructionsId={props.instructionsId}
            />
          )}
        </Show>
        <Show when={props.count !== undefined}>
          <span class="ui-kanban-count" aria-label={`${props.count} items`}>
            {props.count}
          </span>
        </Show>
        <div class="ui-kanban-column-actions">{props.actions}</div>
      </header>
      <div
        class="ui-kanban-items"
        ref={drop.ref.bind(drop)}
        data-drop-target={drop.targeted() || undefined}
      >
        {props.children}
        <DropIndicator
          active={
            props.sortable.preview()?.destination.containerId === props.id &&
            props.sortable.preview()?.destination.beforeId === null
          }
        />
      </div>
    </section>
  )
}
function ColumnHandle(props: {
  sortable: SortableScope
  id: SortableId
  title: string
  disabled?: boolean
  instructionsId?: string
}) {
  const registration = createSortableItem(props.sortable, {
    get id() {
      return props.id
    },
    get label() {
      return props.title
    },
    get disabled() {
      return props.disabled
    },
  })
  return (
    <div
      class="ui-kanban-column-heading"
      ref={registration.ref.bind(registration)}
    >
      <DragHandle
        drag={registration}
        label={`Move column ${props.title}`}
        aria-describedby={props.instructionsId}
        disabled={props.disabled}
      />
      <h2>{props.title}</h2>
    </div>
  )
}

export type KanbanItemProps = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  'id' | 'title'
> & {
  id: SortableId
  label: string
  title?: JSX.Element
  description?: JSX.Element
  meta?: JSX.Element
  onOpen?: (card: HTMLDivElement) => void
  /** Request a new title. The accepted label remains application-controlled. */
  onRename?: (title: string) => void
  sortable: SortableScope
  disabled?: boolean
  dragSurface?: 'handle' | 'card'
  decoration?: boolean | DecorationColor
  decorationHover?: boolean
  decorationFocusWithin?: boolean
  decorationAlways?: boolean
  decorationActive?: boolean
  actions?: JSX.Element
  instructionsId?: string
}

const interactiveCardContent = `
  .ui-kanban-item-actions, button, a[href], area[href], input, select, textarea,
  label, summary, audio[controls], video[controls], [tabindex],
  [contenteditable]:not([contenteditable="false" i]),
  [role~="button"], [role~="link"], [role~="switch"], [role~="checkbox"],
  [role~="menuitem"], [role~="menuitemcheckbox"], [role~="menuitemradio"],
  [role~="radio"], [role~="tab"], [role~="option"], [role~="combobox"],
  [role~="listbox"], [role~="slider"], [role~="spinbutton"], [role~="textbox"],
  [role~="searchbox"], [role~="scrollbar"], [role~="treeitem"]
`

function isCardControlEvent(event: Event) {
  for (const entry of event.composedPath()) {
    if (entry === event.currentTarget) break
    if (entry instanceof Element && entry.matches(interactiveCardContent))
      return true
  }
  return false
}

function hasSlotContent(value: JSX.Element) {
  return value != null && value !== false && value !== ''
}

function itemInstructions(
  surface: KanbanItemProps['dragSurface'],
  openable: boolean,
  editable: boolean,
) {
  const open = editable
    ? `With the card focused, press Enter or type to edit the title. Press Enter to save or Escape to cancel. ${openable ? 'Press F2 to open the card. ' : ''}`
    : openable
      ? 'With the card focused, press Enter to open. '
      : ''
  const pickup =
    surface === 'card'
      ? openable || editable
        ? 'Press Space to pick up.'
        : 'Press Space or Enter to pick up.'
      : 'With the move handle focused, press Space or Enter to pick up.'
  return `Use the arrow keys to focus a nearby card. ${open}${pickup} Use the arrow keys to move. Press Space, Enter, or Tab to drop. Press Escape to cancel.`
}

/** Shared Card with an optional keyboard-focusable, whole-card drag surface. */
export function KanbanItem(props: KanbanItemProps) {
  const title = createMemo(() => props.title)
  const actions = createMemo(() => props.actions)
  const description = createMemo(() => props.description)
  const meta = createMemo(() => props.meta)
  const defaultInstructionsId = createUniqueId()
  const instructionsId = () =>
    props.instructionsId ?? (props.disabled ? undefined : defaultInstructionsId)
  const registration = createSortableItemRegistration(
    props.sortable,
    {
      get id() {
        return props.id
      },
      get label() {
        return props.label
      },
      get disabled() {
        return props.disabled
      },
    },
    (event) => !isCardControlEvent(event),
  )
  createEffect(
    () => props.dragSurface,
    (surface) => {
      if (surface === 'card') registration.handleRef(undefined)
    },
  )
  let card: HTMLDivElement | undefined
  const edit = createInlineEdit<void>({
    getText: () => props.label,
    canEdit: () =>
      !!props.onRename &&
      !props.disabled &&
      !props.sortable.dragDrop.operation(),
    onSave: (_, value) => props.onRename?.(value),
    restoreFocus: () => card?.focus({ preventScroll: true }),
  })
  const spatial = createSpatialFocus({
    get disabled() {
      return !!props.sortable.dragDrop.operation() || !!edit.session()
    },
    items() {
      const board = card?.closest('.ui-kanban-board')
      if (!board) return []
      const fromHandle = card?.ownerDocument.activeElement?.matches(
        '[data-kanban-move-handle]',
      )
      return [...board.querySelectorAll<HTMLDivElement>('.ui-kanban-item')]
        .filter(
          (item) =>
            item.closest('.ui-kanban-board') === board &&
            item.getAttribute('aria-disabled') !== 'true',
        )
        .flatMap((item) => {
          const handle = item.querySelector<HTMLButtonElement>(
            '[data-kanban-move-handle]:not(:disabled)',
          )
          const focusable = item.tabIndex >= 0 ? item : undefined
          const target = fromHandle
            ? (handle ?? focusable)
            : (focusable ?? handle)
          return target ? [target] : []
        })
    },
  })
  let pointerDragged = false
  createEffect(
    () => (props.onOpen ? props.sortable.dragDrop : undefined),
    (dragDrop) =>
      dragDrop?.subscribe(({ type, operation }) => {
        if (
          type === 'start' &&
          operation.input === 'pointer' &&
          operation.source.data.id === props.id
        )
          pointerDragged = true
      }),
  )
  onSettled(() => {
    const node = card
    if (!node) return
    const pointerdown = () => {
      pointerDragged = false
    }
    // Run the card's handler before the drag sensor receives keys on the card.
    const keydown = (event: KeyboardEvent) => {
      if (event.target !== node) {
        if (
          event.target instanceof Element &&
          event.target.matches('[data-kanban-move-handle]')
        )
          spatial.onKeyDown(event)
        return
      }
      callHandler(
        event as Parameters<
          typeof callHandler<HTMLDivElement, KeyboardEvent>
        >[0],
        props.onKeyDown,
      )
      if (spatial.onKeyDown(event) || edit.onKeyDown(event, undefined)) return
      const open = props.onOpen
      if (
        !open ||
        props.disabled ||
        (event.key !== 'Enter' && !(props.onRename && event.key === 'F2')) ||
        event.isComposing ||
        event.defaultPrevented ||
        props.sortable.dragDrop.operation()
      )
        return
      event.preventDefault()
      if (!event.repeat) open(node)
    }
    node.addEventListener('pointerdown', pointerdown, true)
    node.addEventListener('keydown', keydown, true)
    return () => {
      node.removeEventListener('pointerdown', pointerdown, true)
      node.removeEventListener('keydown', keydown, true)
    }
  })
  const click: JSX.EventHandler<HTMLDivElement, MouseEvent> = (event) => {
    callHandler(event, props.onClick)
    const open = props.onOpen
    const { currentTarget, target } = event
    if (
      !open ||
      edit.session() ||
      props.disabled ||
      event.defaultPrevented ||
      (event.detail > 0 && pointerDragged) ||
      props.sortable.dragDrop.operation() ||
      !currentTarget.contains(target) ||
      isCardControlEvent(event)
    )
      return
    open(currentTarget)
  }
  const focusable = () =>
    props.dragSurface === 'card' || !!props.onOpen || !!props.onRename
  const attributes = omit(
    props,
    'id',
    'label',
    'title',
    'description',
    'meta',
    'onOpen',
    'onRename',
    'onClick',
    'onKeyDown',
    'dragSurface',
    'decoration',
    'decorationHover',
    'decorationFocusWithin',
    'decorationAlways',
    'decorationActive',
    'sortable',
    'disabled',
    'actions',
    'instructionsId',
    'children',
    'ref',
  )
  return (
    <>
      <DropIndicator
        active={props.sortable.preview()?.destination.beforeId === props.id}
      />
      <Card
        {...attributes}
        class={styledClasses('ui-kanban-item', props.class)}
        ref={[
          props.ref,
          registration.ref.bind(registration),
          (node) => {
            card = node
          },
        ]}
        onClick={click}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget)
            callHandler(event, props.onKeyDown)
        }}
        data-dragging={registration.dragging() || undefined}
        data-drag-surface={props.dragSurface ?? 'handle'}
        data-openable={(props.onOpen && !props.disabled) || undefined}
        data-title-editable={(props.onRename && !props.disabled) || undefined}
        role={props.role ?? (focusable() ? 'group' : undefined)}
        tabindex={
          props.tabindex ?? (focusable() && !props.disabled ? 0 : undefined)
        }
        aria-label={
          props['aria-label'] ?? (focusable() ? props.label : undefined)
        }
        aria-roledescription={
          props['aria-roledescription'] ??
          (props.dragSurface === 'card' ? 'draggable card' : undefined)
        }
        aria-disabled={props.disabled ? 'true' : undefined}
        aria-describedby={
          [
            props['aria-describedby'],
            props.dragSurface === 'card'
              ? instructionsId()
              : (props.onOpen || props.onRename) && !props.disabled
                ? defaultInstructionsId
                : undefined,
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
        data-ui-section-decoration={
          props.decoration === true ? 'primary' : props.decoration || 'none'
        }
        data-ui-section-hover={props.decorationHover !== false ? '' : undefined}
        data-ui-section-focus={
          props.decorationFocusWithin !== false ? '' : undefined
        }
        data-ui-section-always={props.decorationAlways ? '' : undefined}
        data-ui-section-active={props.decorationActive ? '' : undefined}
      >
        <Show
          when={
            hasSlotContent(title()) ||
            props.onRename ||
            props.dragSurface !== 'card' ||
            hasSlotContent(actions())
          }
        >
          <div class="ui-kanban-item-header">
            <Show
              when={edit.session()}
              keyed
              fallback={
                <Show when={hasSlotContent(title()) || props.onRename}>
                  <h3 class="ui-kanban-item-title" data-ui-text="system">
                    {hasSlotContent(title()) ? title() : props.label}
                  </h3>
                </Show>
              }
            >
              {(session) => (
                <InlineEditInput
                  edit={edit}
                  session={session}
                  label="Edit card title"
                />
              )}
            </Show>
            <Show
              when={props.dragSurface !== 'card' || hasSlotContent(actions())}
            >
              <div class="ui-kanban-item-actions">
                <Show when={props.dragSurface !== 'card'}>
                  <DragHandle
                    drag={registration}
                    data-kanban-move-handle=""
                    label={`Move ${props.label}`}
                    aria-describedby={instructionsId()}
                    disabled={props.disabled}
                  />
                </Show>
                {actions()}
              </div>
            </Show>
          </div>
        </Show>
        <Show when={hasSlotContent(description())}>
          <div class="ui-kanban-item-description">{description()}</div>
        </Show>
        {props.children}
        <Show when={hasSlotContent(meta())}>
          <div class="ui-kanban-item-meta">{meta()}</div>
        </Show>
      </Card>
      <Show
        when={
          !props.disabled &&
          (!props.instructionsId ||
            (props.dragSurface !== 'card' && (props.onOpen || props.onRename)))
        }
      >
        <span hidden id={defaultInstructionsId}>
          {props.dragSurface !== 'card' &&
          props.instructionsId &&
          !props.onRename
            ? 'With the card focused, press Enter to open. Focus the move handle to drag.'
            : itemInstructions(
                props.dragSurface,
                !!props.onOpen,
                !!props.onRename,
              )}
        </span>
      </Show>
    </>
  )
}
