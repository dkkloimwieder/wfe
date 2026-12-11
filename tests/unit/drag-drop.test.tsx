import { afterEach, beforeEach, expect, test, vi, describe } from 'vitest'
import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import {
  createDragDrop,
  createDraggable,
  createDroppable,
  type DragDropScope,
  type DragDropOptions,
  type DragKeyboardOptions,
  type DraggableOptions,
} from '../../packages/components/src/dnd'
import {
  createSortable,
  createSortableContainer,
  createSortableItem,
  moveSortableItem,
  type SortableContainer,
  type SortableId,
  type SortableMove,
  type SortableScope,
} from '../../packages/components/src/sortable'
import {
  KanbanItem,
  KanbanColumn,
  type KanbanItemProps,
} from '../../packages/components/src/kanban'

describe('drag drop', () => {
  beforeEach(() => {
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => document.body,
    })
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    Object.defineProperty(document, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }))
    class Observer {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    }
    vi.stubGlobal('ResizeObserver', Observer)
    vi.stubGlobal('IntersectionObserver', Observer)
  })
  afterEach(async () => {
    cleanup()
    await Promise.resolve()
    await Promise.resolve()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document, 'getAnimations')
    Reflect.deleteProperty(document, 'elementFromPoint')
    Reflect.deleteProperty(Element.prototype, 'getAnimations')
    Reflect.deleteProperty(document.body, 'setPointerCapture')
  })

  function fixture(
    keyboard = true,
    navigate?: DragKeyboardOptions<string>['navigate'],
    activation?: DraggableOptions<string>['activation'],
  ) {
    const onStart = vi.fn()
    const onOver = vi.fn()
    const onDrop = vi.fn()
    const onCancel = vi.fn()
    const [autoScroll, setAutoScroll] =
      createSignal<DragDropOptions['autoScroll']>('both')
    const [revision, setRevision] = createSignal(0)
    const [disabled, setDisabled] = createSignal(false)
    const [accept, setAccept] = createSignal(true)
    let scope!: DragDropScope<string>
    const view = render(() => {
      scope = createDragDrop<string>({
        get autoScroll() {
          return autoScroll()
        },
        get revision() {
          return revision()
        },
        navigate,
        onStart,
        onOver,
        onDrop,
        onCancel,
      })
      const source = createDraggable(scope, {
        id: 'source',
        keyboard,
        activation,
        label: 'Source',
        data: 'record',
        get disabled() {
          return disabled()
        },
      })
      const target = createDroppable(scope, {
        id: 'target',
        label: 'Target',
        data: 'lane',
        get accepts() {
          const allowed = accept()
          return () => allowed
        },
      })
      return (
        <>
          <button
            ref={(element) => {
              source.ref(element)
              source.handleRef(element)
            }}
          >
            Source
          </button>
          <div ref={target.ref.bind(target)}>Target</div>
        </>
      )
    })
    flush()
    return {
      scope,
      view,
      onStart,
      onOver,
      onDrop,
      onCancel,
      setDisabled,
      setRevision,
      setAutoScroll,
      setAccept,
    }
  }

  test('menu moves dispatch a typed request without moving application DOM', () => {
    const { scope, view, onDrop } = fixture()
    const original = [...view.container.querySelectorAll('button')]
    expect(scope.requestDrop('source', 'target')).toBe(true)
    expect(onDrop).toHaveBeenCalledTimes(1)
    expect(onDrop).toHaveBeenCalledWith({
      source: { id: 'source', label: 'Source', data: 'record' },
      target: { id: 'target', label: 'Target', data: 'lane' },
      input: 'menu',
      point: null,
    })
    expect([...view.container.querySelectorAll('button')]).toEqual(original)
    expect(scope.operation()).toBe(null)
  })
})

describe('sortable', () => {
  beforeEach(() => {
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => null,
    })
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value() {},
    })
    Object.defineProperty(document, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }))
    class Observer {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    }
    vi.stubGlobal('ResizeObserver', Observer)
    vi.stubGlobal('IntersectionObserver', Observer)
  })
  afterEach(async () => {
    cleanup()
    await Promise.resolve()
    await Promise.resolve()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'getAnimations')
    Reflect.deleteProperty(document, 'elementFromPoint')
    Reflect.deleteProperty(Element.prototype, 'getAnimations')
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  function fixture(
    initial: ReadonlyArray<SortableContainer> = [
      { id: 'one', items: ['a', 'b', 'c'] },
      { id: 'two', items: [] },
    ],
    orientation: 'vertical' | 'horizontal' = 'vertical',
    canMove?: (move: SortableMove) => boolean,
  ) {
    const [containers, setContainers] = createSignal(initial)
    const [allowed, setAllowed] = createSignal(true)
    const [disabled, setDisabled] = createSignal(false)
    const onMove = vi.fn<(move: SortableMove) => void>()
    let scope!: SortableScope
    const items = new Map<SortableId, HTMLElement>()
    const view = render(() => {
      scope = createSortable({
        get containers() {
          return containers()
        },
        get disabled() {
          return disabled()
        },
        orientation,
        canMove: (move) => allowed() && (canMove?.(move) ?? true),
        onMove,
      })
      return (
        <>
          {initial.map((container, column) => {
            const lane = createSortableContainer(scope, {
              id: container.id,
              label: String(container.id),
            })
            return (
              <section ref={lane.ref.bind(lane)}>
                {container.items.map((id, index) => {
                  const item = createSortableItem(scope, {
                    id,
                    label: String(id),
                  })
                  return (
                    <button
                      ref={(node) => {
                        item.ref(node)
                        items.set(id, node)
                        vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
                          new DOMRect(column * 200, index * 50, 100, 40),
                        )
                      }}
                      data-active={item.dragging()}
                    >
                      {typeof id}:{String(id)}
                    </button>
                  )
                })}
              </section>
            )
          })}
        </>
      )
    })
    flush()
    return {
      scope,
      view,
      items,
      onMove,
      containers,
      setContainers,
      setAllowed,
      setDisabled,
    }
  }

  test('menu requests remain controlled until the application accepts them', () => {
    const { scope, containers, setContainers, onMove } = fixture()
    const accepted = containers()
    expect(scope.requestMove('b', { containerId: 'two', beforeId: null })).toBe(
      true,
    )
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(containers()).toBe(accepted)
    expect(scope.preview()).toBeNull()
    // Delayed acceptance uses the same request; no local reorder or persistence side effect.
    const move = onMove.mock.calls[0]![0]
    setContainers(moveSortableItem(containers(), move))
    flush()
    expect(containers()[0]!.items).toEqual(['a', 'c'])
    expect(containers()[1]!.items).toEqual(['b'])
    expect(accepted[0]!.items).toEqual(['a', 'b', 'c'])
  })
})

describe('kanban', () => {
  beforeEach(() => {
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => null,
    })
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value() {},
    })
    Object.defineProperty(document, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }))
    class Observer {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    }
    vi.stubGlobal('ResizeObserver', Observer)
    vi.stubGlobal('IntersectionObserver', Observer)
  })
  afterEach(async () => {
    cleanup()
    await Promise.resolve()
    await Promise.resolve()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'getAnimations')
    Reflect.deleteProperty(document, 'elementFromPoint')
    Reflect.deleteProperty(Element.prototype, 'getAnimations')
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  function fixture(
    props: Pick<KanbanItemProps, 'role' | 'onKeyDown' | 'instructionsId'> = {},
    openable = true,
  ) {
    const [surface, setSurface] = createSignal<'card' | 'handle'>('card')
    const [disabled, setDisabled] = createSignal(false)
    const open = vi.fn()
    let scope!: SortableScope
    const view = render(() => {
      scope = createSortable({
        containers: [{ id: 'lane', items: ['item'] }],
        onMove: vi.fn(),
      })
      return (
        <KanbanColumn
          sortable={scope}
          id="lane"
          title="Stage"
          frameless
          headerDecoration="primary"
          headerDecorationAlways
        >
          <KanbanItem
            sortable={scope}
            id="item"
            label="Record"
            title="Record title"
            description="Record description"
            meta={<span>Record metadata</span>}
            dragSurface={surface()}
            disabled={disabled()}
            actions={<button type="button">Edit</button>}
            onOpen={openable ? open : undefined}
            {...props}
          >
            <a href="#details">Details</a>
            <input aria-label="Note" />
            <span>Card content</span>
          </KanbanItem>
        </KanbanColumn>
      )
    })
    flush()
    return { scope, view, setSurface, setDisabled, open }
  }
  async function settle() {
    await Promise.resolve()
    await Promise.resolve()
    flush()
  }
  function key(element: Element, code = 'Space', value = ' ') {
    element.dispatchEvent(
      new KeyboardEvent('keydown', {
        code,
        key: value,
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  test('whole-card surface shares a header, opens on Enter and keeps nested controls separate', async () => {
    const { scope, view, open } = fixture({ instructionsId: 'drag-help' })
    const card = view.getByRole('group', { name: 'Record' })
    expect(card.tabIndex).toBe(0)
    expect(card.getAttribute('aria-describedby')).toBe('drag-help')
    expect(view.queryByRole('button', { name: 'Move Record' })).toBeNull()
    const title = view.getByRole('heading', { name: 'Record title' })
    const edit = view.getByRole('button', { name: 'Edit' })
    const header = card.querySelector('.ui-kanban-item-header')
    expect(header?.firstElementChild).toBe(title)
    expect(header?.contains(edit)).toBe(true)
    expect(card.querySelector('.ui-kanban-item-description')?.textContent).toBe(
      'Record description',
    )
    expect(card.lastElementChild?.textContent).toBe('Record metadata')
    for (const control of [
      edit,
      view.getByRole('link'),
      view.getByRole('textbox'),
    ]) {
      control.focus()
      key(control)
      key(control, 'Enter', 'Enter')
      control.click()
      await settle()
      expect(scope.dragDrop.operation()).toBeNull()
    }
    expect(open).not.toHaveBeenCalled()
    card.focus()
    key(card, 'Enter', 'Enter')
    await settle()
    expect(scope.dragDrop.operation()).toBeNull()
    expect(open).toHaveBeenCalledExactlyOnceWith(card)
    key(card)
    await settle()
    expect(scope.dragDrop.operation()?.input).toBe('keyboard')
    scope.cancel()
    await settle()
  })
})
