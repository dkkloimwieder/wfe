import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush, onSettled } from 'solid-js'
import { KanbanItem, KanbanColumn } from '../../packages/components/src/kanban'
import type { KanbanItemProps } from '../../packages/components/src/kanban'
import { createSortable } from '../../packages/components/src/sortable'
import type { SortableScope } from '../../packages/components/src/sortable'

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

test('changing drag surface preserves handle mode and disabled cards cannot start or open', async () => {
  const { scope, view, setSurface, setDisabled, open } = fixture()
  setSurface('handle')
  flush()
  const handle = view.getByRole('button', { name: 'Move Record' })
  const card = view.getByRole('group', { name: 'Record' })
  expect(handle.closest('.ui-kanban-item-header')).not.toBeNull()
  expect(
    view.getByText(/with the move handle focused, press Space or Enter/i).id,
  ).toBe(handle.getAttribute('aria-describedby'))
  card.focus()
  key(card)
  await settle()
  expect(scope.dragDrop.operation()).toBeNull()
  handle.focus()
  key(handle, 'Enter', 'Enter')
  await settle()
  expect(scope.dragDrop.operation()?.input).toBe('keyboard')
  scope.cancel()
  await settle()
  setSurface('card')
  flush()
  card.focus()
  key(card)
  await settle()
  expect(scope.dragDrop.operation()?.input).toBe('keyboard')
  scope.cancel()
  await settle()
  setDisabled(true)
  flush()
  key(card)
  key(card, 'Enter', 'Enter')
  card.click()
  await settle()
  expect(card.tabIndex).toBe(-1)
  expect(scope.dragDrop.operation()).toBeNull()
  expect(open).not.toHaveBeenCalled()
})

test('a whole card without onOpen describes and starts dragging with Enter', async () => {
  const { scope, view } = fixture({}, false)
  const card = view.getByRole('group', { name: 'Record' })
  expect(view.getByText(/press Space or Enter to pick up/i).id).toBe(
    card.getAttribute('aria-describedby'),
  )
  card.focus()
  key(card, 'Enter', 'Enter')
  await settle()
  expect(scope.dragDrop.operation()?.input).toBe('keyboard')
  scope.cancel()
  await settle()
})

test('card slots mount only once', async () => {
  const mounts = vi.fn()
  function Slot(props: { name: string }) {
    onSettled(() => {
      mounts(props.name)
    })
    return <span>{props.name}</span>
  }
  const view = render(() => {
    const sortable = createSortable({ containers: [], onMove: vi.fn() })
    return (
      <KanbanItem
        id="item"
        label="Record"
        dragSurface="card"
        sortable={sortable}
        title={<Slot name="Title" />}
        actions={<Slot name="Actions" />}
        description={<Slot name="Description" />}
        meta={<Slot name="Metadata" />}
      />
    )
  })
  await settle()
  const slots = ['Title', 'Actions', 'Description', 'Metadata']
  for (const slot of slots) expect(view.getAllByText(slot)).toHaveLength(1)
  expect(mounts.mock.calls.flat().sort()).toEqual(slots.sort())
})

test('description and metadata show zero and omit empty slot values', () => {
  const [content, setContent] = createSignal<0 | false | '' | null | undefined>(
    0,
  )
  const view = render(() => {
    const sortable = createSortable({ containers: [], onMove: vi.fn() })
    return (
      <KanbanItem
        id="item"
        label="Record"
        sortable={sortable}
        description={content()}
        meta={content()}
      />
    )
  })
  const slots = () =>
    view.container.querySelectorAll(
      '.ui-kanban-item-description, .ui-kanban-item-meta',
    )
  expect(Array.from(slots(), (slot) => slot.textContent)).toEqual(['0', '0'])
  for (const empty of [null, undefined, false, ''] as const) {
    setContent(empty)
    flush()
    expect(slots()).toHaveLength(0)
  }
  setContent(0)
  flush()
  expect(Array.from(slots(), (slot) => slot.textContent)).toEqual(['0', '0'])
})

test('clicks on custom interactive descendants do not open the card', () => {
  const { view, open } = fixture()
  const card = view.getByRole('group', { name: 'Record' })
  for (const [name, value] of [
    ['role', 'switch'],
    ['role', 'checkbox'],
    ['role', 'menuitem'],
    ['tabindex', '-1'],
    ['contenteditable', 'plaintext-only'],
  ] as const) {
    const control = document.createElement('div')
    control.setAttribute(name, value)
    const child = document.createElement('span')
    control.append(child)
    card.append(control)
    child.click()
  }
  expect(open).not.toHaveBeenCalled()
})

test('a clickable card still opens when the card itself has role button', () => {
  const { view, open } = fixture({ role: 'button' })
  const card = view.getByRole('button', { name: 'Record' })
  view.getByRole('heading', { name: 'Record title' }).click()
  expect(open).toHaveBeenCalledExactlyOnceWith(card)
})

test('a button inside a shadow root can be clicked without opening the card', () => {
  const { view, open } = fixture()
  const card = view.getByRole('group', { name: 'Record' })
  const host = document.createElement('div')
  const shadow = host.attachShadow({ mode: 'open' })
  const button = document.createElement('button')
  const label = document.createElement('span')
  const clicked = vi.fn()
  button.addEventListener('click', clicked)
  button.append(label)
  shadow.append(button)
  card.append(host)

  label.click()
  expect(clicked).toHaveBeenCalledOnce()
  expect(open).not.toHaveBeenCalled()
  view.getByText('Card content').click()
  expect(open).toHaveBeenCalledExactlyOnceWith(card)
})

test('onKeyDown runs once before Enter opens and can cancel it', async () => {
  let prevent = true
  const observed = vi.fn()
  const { scope, view, open } = fixture({
    onKeyDown(event) {
      observed(event.defaultPrevented)
      if (prevent) event.preventDefault()
    },
  })
  const card = view.getByRole('group', { name: 'Record' })
  card.focus()
  key(card, 'Enter', 'Enter')
  await settle()
  expect(observed.mock.calls).toEqual([[false]])
  expect(open).not.toHaveBeenCalled()
  expect(scope.dragDrop.operation()).toBeNull()
  prevent = false
  key(card, 'Enter', 'Enter')
  expect(observed.mock.calls).toEqual([[false], [false]])
  expect(open).toHaveBeenCalledExactlyOnceWith(card)
})

test.each(['native controls', 'custom controls'])(
  'whole-card pointer dragging ignores nested %s',
  async (kind) => {
    class Pointer extends MouseEvent {
      readonly pointerId = 1
      readonly pointerType = 'mouse'
      readonly isPrimary = true
    }
    vi.stubGlobal('PointerEvent', Pointer)
    Object.defineProperty(document.body, 'setPointerCapture', {
      configurable: true,
      value() {},
    })
    const { scope, view } = fixture()
    const controls = [
      view.getByRole('button', { name: 'Edit' }),
      view.getByRole('link'),
      view.getByRole('textbox'),
    ]
    if (kind === 'custom controls') {
      const card = view.getByRole('group', { name: 'Record' })
      const host = document.createElement('div')
      const shadow = host.attachShadow({ mode: 'open' })
      card.append(host)
      controls.length = 0
      for (const role of ['slider', 'spinbutton', 'scrollbar']) {
        const control = document.createElement('div')
        control.setAttribute('role', role)
        const child = document.createElement('span')
        control.append(child)
        shadow.append(control)
        controls.push(child)
      }
    }
    try {
      for (const control of controls) {
        control.dispatchEvent(
          new Pointer('pointerdown', {
            button: 0,
            clientX: 10,
            clientY: 10,
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        )
        document.dispatchEvent(
          new Pointer('pointermove', {
            clientX: 40,
            clientY: 40,
            bubbles: true,
            cancelable: true,
          }),
        )
        await settle()
        expect(scope.dragDrop.operation()).toBeNull()
        document.dispatchEvent(
          new Pointer('pointerup', { bubbles: true, cancelable: true }),
        )
      }
      view.getByText('Card content').dispatchEvent(
        new Pointer('pointerdown', {
          button: 0,
          clientX: 10,
          clientY: 10,
          bubbles: true,
          cancelable: true,
        }),
      )
      document.dispatchEvent(
        new Pointer('pointermove', {
          clientX: 40,
          clientY: 40,
          bubbles: true,
          cancelable: true,
        }),
      )
      await settle()
      expect(scope.dragDrop.operation()?.input).toBe('pointer')
      scope.cancel()
      await settle()
    } finally {
      Reflect.deleteProperty(document.body, 'setPointerCapture')
    }
  },
)
