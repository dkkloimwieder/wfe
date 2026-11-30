import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EventCalendar } from '@wfe/components/event-calendar'
import type {
  EventCalendarEdit,
  EventCalendarEvent,
  EventCalendarSpan,
} from '@wfe/components/event-calendar'

const now = new Date('2026-11-12T09:00:00Z')
const civil: EventCalendarEvent = {
  id: 'release',
  label: 'Release',
  allDay: true,
  start: '2026-11-12',
  end: '2026-11-14',
}
const timed: EventCalendarEvent = {
  id: 'handoff',
  label: 'Handoff',
  allDay: false,
  start: new Date('2026-11-12T09:00:00.123Z'),
  end: new Date('2026-11-12T10:30:19.321Z'),
}

beforeEach(() => {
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
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: () => null,
  })
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  Object.defineProperties(Element.prototype, {
    scrollIntoView: { configurable: true, value() {} },
    getAnimations: { configurable: true, value: () => [] },
  })
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    value: () => [],
  })
})

afterEach(async () => {
  cleanup()
  await settle()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  Reflect.deleteProperty(Element.prototype, 'getAnimations')
  Reflect.deleteProperty(document, 'getAnimations')
  Reflect.deleteProperty(document, 'elementFromPoint')
})

async function settle() {
  flush()
  await import('../../packages/components/src/event-calendar/editRuntime')
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

async function press(node: HTMLElement, code: string, shiftKey = false) {
  fireEvent.keyDown(node, {
    key: code === 'Space' ? ' ' : code,
    code,
    shiftKey,
  })
  await settle()
}

function date(root: HTMLElement, day: string) {
  return root.querySelector<HTMLButtonElement>(`button[data-date="${day}"]`)!
}
function slot(root: HTMLElement, time: string) {
  return root.querySelector<HTMLElement>(
    `[data-slot-instant="${Date.parse(time)}"]`,
  )!
}
function eventNode(root: HTMLElement, id: string) {
  return root.querySelector<HTMLElement>(`[data-event-id="${id}"]`)!
}

test('a declined keyboard selection can be retried and creates only after acceptance', async () => {
  const [selection, setSelection] = createSignal<EventCalendarSpan | null>(null)
  let accept = false
  const change = vi.fn((span: EventCalendarSpan | null) => {
    if (accept) setSelection(span)
  })
  const create = vi.fn()
  const { container } = render(() => (
    <EventCalendar
      events={[]}
      now={now}
      selection={selection()}
      onSelectionChange={change}
      onCreate={create}
    />
  ))
  const start = date(container, '2026-11-12')
  const next = date(container, '2026-11-13')
  const span = { allDay: true, start: '2026-11-12', end: '2026-11-14' } as const
  const tools = () =>
    container.querySelector('[data-slot="event-calendar-selection-tools"]')
  const select = async () => {
    start.focus()
    await press(start, 'Space')
    await press(start, 'ArrowRight', true)
    expect(document.activeElement).toBe(next)
    expect(container.querySelectorAll('[data-calendar-selected]')).toHaveLength(
      2,
    )
    expect(tools()).toBeNull()
  }

  await select()
  await press(next, 'Escape')
  expect(change).not.toHaveBeenCalled()
  expect(create).not.toHaveBeenCalled()
  expect(container.querySelector('[data-calendar-selected]')).toBeNull()

  await select()
  await press(next, 'Enter')
  expect(change).toHaveBeenCalledExactlyOnceWith(span)
  expect(create).not.toHaveBeenCalled()
  expect(container.querySelector('[data-calendar-selected]')).toBeNull()
  expect(tools()).toBeNull()

  accept = true
  await select()
  await press(next, 'Enter')
  expect(change.mock.calls).toEqual([[span], [span]])
  expect(create).toHaveBeenCalledExactlyOnceWith({ span, input: 'keyboard' })
  expect(change.mock.invocationCallOrder[1]).toBeLessThan(
    create.mock.invocationCallOrder[0]!,
  )
  expect(container.querySelectorAll('[data-calendar-selected]')).toHaveLength(2)
  expect(tools()).toBeNull()
  await press(next, 'Enter')
  expect(change).toHaveBeenCalledTimes(2)
  expect(create).toHaveBeenCalledTimes(1)
})

test('uncontrolled keyboard creation commits selection before requesting creation', async () => {
  const change = vi.fn()
  const create = vi.fn()
  const { container } = render(() => (
    <EventCalendar
      events={[]}
      now={now}
      defaultView="day"
      onSelectionChange={change}
      onCreate={create}
    />
  ))
  const start = slot(container, '2026-11-12T09:00Z')
  await press(start, 'Space')
  await press(start, 'Enter')
  const span = { allDay: false, start: now, end: new Date('2026-11-12T09:30Z') }
  expect(change).toHaveBeenCalledExactlyOnceWith(span)
  expect(create).toHaveBeenCalledExactlyOnceWith({ span, input: 'keyboard' })
  expect(change.mock.invocationCallOrder[0]).toBeLessThan(
    create.mock.invocationCallOrder[0]!,
  )
  expect(start.getAttribute('aria-selected')).toBe('true')
})

test('disposal during a selection callback cancels creation', async () => {
  const create = vi.fn()
  const change = vi.fn(() => unmount())
  const { container, unmount } = render(() => (
    <EventCalendar
      events={[]}
      now={now}
      defaultView="day"
      onSelectionChange={change}
      onCreate={create}
    />
  ))
  const start = slot(container, '2026-11-12T09:00Z')
  await press(start, 'Space')
  await press(start, 'Enter')
  expect(change).toHaveBeenCalledTimes(1)
  expect(create).not.toHaveBeenCalled()
})

test('a single empty slot opens the existing selection tools', async () => {
  const change = vi.fn()
  const create = vi.fn()
  const { container } = render(() => (
    <EventCalendar
      events={[]}
      now={now}
      defaultView="day"
      onSelectionChange={change}
      onCreate={create}
    />
  ))
  const time = slot(container, '2026-11-12T09:00Z')
  fireEvent.click(time, { detail: 1 })
  await settle()
  expect(change).not.toHaveBeenCalled()
  expect(create).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Select range' }), {
    detail: 1,
  })
  await settle()
  const span = { allDay: false, start: now, end: new Date('2026-11-12T09:30Z') }
  expect(change).toHaveBeenCalledExactlyOnceWith(span)
  expect(create).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Create event' }), {
    detail: 1,
  })
  expect(create).toHaveBeenCalledExactlyOnceWith({ span, input: 'pointer' })
})

test('create-only needs explicit commit from one real slot, and Escape clears a draft', async () => {
  const create = vi.fn()
  const { container } = render(() => (
    <EventCalendar events={[]} now={now} defaultView="day" onCreate={create} />
  ))
  const start = slot(container, '2026-11-12T09:00Z')
  start.focus()
  await press(start, 'Enter')
  expect(create).not.toHaveBeenCalled()
  await press(start, 'Space')
  expect(start.getAttribute('aria-selected')).toBe('true')
  expect(create).not.toHaveBeenCalled()
  await press(start, 'Escape')
  expect(start.getAttribute('aria-selected')).toBe('false')
  await press(start, 'Space')
  await press(start, 'Enter')
  expect(create).toHaveBeenCalledExactlyOnceWith({
    span: { allDay: false, start: now, end: new Date('2026-11-12T09:30Z') },
    input: 'keyboard',
  })
  expect(container.querySelector('[data-calendar-selected]')).toBeNull()
})

test.each([
  [
    'Move',
    'move',
    'ArrowDown',
    '2026-11-12T09:30:00.000Z',
    '2026-11-12T11:00:19.198Z',
  ],
  [
    'Resize start',
    'resize-start',
    'ArrowUp',
    '2026-11-12T08:30:00.000Z',
    '2026-11-12T10:30:19.321Z',
  ],
  [
    'Resize end',
    'resize-end',
    'ArrowDown',
    '2026-11-12T09:00:00.123Z',
    '2026-11-12T11:30:00.000Z',
  ],
] as const)(
  'keyboard %s emits one proposal and keeps the accepted event until a record arrives',
  async (name, kind, arrow, start, end) => {
    const request = vi.fn()
    const { container } = render(() => (
      <EventCalendar events={[timed]} now={now} view="day" onChange={request} />
    ))
    await settle()
    const original = eventNode(container, 'handoff')
    const handle =
      kind === 'move'
        ? original
        : screen.getByRole('button', { name: `${name} Handoff` })
    const label = original.getAttribute('aria-label')
    handle.focus()
    await press(handle, 'Space')
    await press(handle, arrow)
    expect(container.querySelector('[data-calendar-preview]')).toBeTruthy()
    expect(request).not.toHaveBeenCalled()
    await press(handle, kind === 'move' ? 'Space' : 'Enter')
    expect(request).toHaveBeenCalledExactlyOnceWith({
      id: 'handoff',
      previous: timed,
      input: 'keyboard',
      kind,
      next: { allDay: false, start: new Date(start), end: new Date(end) },
    })
    expect(container.querySelector('[data-calendar-preview]')).toBeNull()
    expect(eventNode(container, 'handoff').getAttribute('aria-label')).toBe(
      label,
    )
    expect(document.activeElement).toBe(original)
  },
)

test('a pending, adjusted, and removed record restores focus unless the user leaves', async () => {
  const [records, setRecords] = createSignal<readonly EventCalendarEvent[]>([
    civil,
  ])
  const change = vi.fn<(request: EventCalendarEdit) => void>()
  const { container } = render(() => (
    <>
      <button>Outside schedule</button>
      <EventCalendar
        events={records()}
        now={now}
        onChange={(request) => {
          change(request)
          setRecords([{ ...civil, label: 'Release (saving)', readOnly: true }])
        }}
      />
    </>
  ))
  await settle()
  const move = eventNode(container, 'release')
  move.focus()
  await press(move, 'Space')
  await press(move, 'ArrowRight')
  await press(move, 'Space')
  expect(change).toHaveBeenCalledTimes(1)
  expect(eventNode(container, 'release')).toBe(document.activeElement)
  expect(eventNode(container, 'release').getAttribute('aria-label')).toMatch(
    /^Release \(saving\)/,
  )
  expect(
    container.querySelector('[data-slot="event-calendar-edit-handle"]'),
  ).toBeNull()
  setRecords([{ ...civil, start: '2026-11-16', end: '2026-11-18' }])
  await waitFor(() =>
    expect(document.activeElement).toBe(eventNode(container, 'release')),
  )
  expect(
    eventNode(container, 'release')
      .closest('[data-calendar-day]')
      ?.getAttribute('data-calendar-day'),
  ).toBe('2026-11-16')
  const outside = screen.getByRole('button', { name: 'Outside schedule' })
  outside.focus()
  setRecords([])
  await settle()
  expect(document.activeElement).toBe(outside)
})

test('rejected candidates and revisions cancel the gesture before dispatch', async () => {
  const [records, setRecords] = createSignal<readonly EventCalendarEvent[]>([
    civil,
  ])
  const change = vi.fn()
  const canEdit = vi.fn(
    (request: EventCalendarEdit) => request.next.start !== '2026-11-13',
  )
  const { container, unmount } = render(() => (
    <EventCalendar
      events={records()}
      now={now}
      onChange={change}
      canEdit={canEdit}
    />
  ))
  await settle()
  const pickup = () => eventNode(container, 'release')
  const handle = pickup()
  handle.focus()
  await press(handle, 'Space')
  await press(handle, 'ArrowRight')
  expect(canEdit).toHaveBeenCalledTimes(1)
  expect(container.querySelector('[data-calendar-preview]')).toBeNull()
  await press(handle, 'Space')
  expect(change).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(eventNode(container, 'release'))
  handle.focus()
  await press(handle, 'Space')
  await press(handle, 'ArrowLeft')
  expect(container.querySelector('[data-calendar-preview]')).toBeTruthy()
  setRecords([{ ...civil, end: '2026-11-15' }])
  await settle()
  expect(container.querySelector('[data-calendar-preview]')).toBeNull()
  expect(change).not.toHaveBeenCalled()
  const next = pickup()
  next.focus()
  await press(next, 'Space')
  await press(next, 'ArrowLeft')
  unmount()
  await settle()
  expect(change).not.toHaveBeenCalled()
  expect(document.querySelector('[data-dnd-cursor-layer]')).toBeNull()
})

test('selects an all-day span from the strip and clears an uncontrolled value', async () => {
  const change = vi.fn()
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000)
  const { container } = render(() => (
    <EventCalendar
      events={[]}
      now={now}
      defaultView="week"
      onSelectionChange={change}
    />
  ))
  const first = container.querySelector<HTMLElement>(
    '[data-slot="event-calendar-all-day"] [data-calendar-day="2026-11-12"]',
  )!
  first.focus()
  await press(first, 'Space')
  await press(first, 'ArrowRight', true)
  expect(container.querySelectorAll('[data-calendar-selected]')).toHaveLength(2)
  await press(document.activeElement as HTMLElement, 'Enter')
  expect(change).toHaveBeenCalledExactlyOnceWith({
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-14',
  })
  fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
  await settle()
  expect(change).toHaveBeenLastCalledWith(null)
  expect(container.querySelector('[data-calendar-selected]')).toBeNull()
})

test('an accepted removal returns edit focus to the source date', async () => {
  const [events, setEvents] = createSignal([civil])
  const { container } = render(() => (
    <EventCalendar events={events()} now={now} onChange={() => setEvents([])} />
  ))
  await settle()
  const handle = eventNode(container, 'release')
  handle.focus()
  await press(handle, 'Space')
  await press(handle, 'ArrowRight')
  await press(handle, 'Space')
  expect(container.querySelector('[data-event-id="release"]')).toBeNull()
  expect(document.activeElement).toBe(date(container, '2026-11-12'))
})

test('record changes cancel pointer pickup and unmount releases active capture', async () => {
  class Pointer extends MouseEvent {
    readonly pointerId = 19
    readonly pointerType = 'mouse'
    readonly isPrimary = true
  }
  vi.stubGlobal('PointerEvent', Pointer)
  let captured = false
  const setCapture = vi.fn(() => {
    captured = true
  })
  const release = vi.fn(() => {
    captured = false
  })
  Object.defineProperties(document.body, {
    setPointerCapture: { configurable: true, value: setCapture },
    hasPointerCapture: { configurable: true, value: () => captured },
    releasePointerCapture: { configurable: true, value: release },
  })
  try {
    const [events, setEvents] = createSignal([civil])
    const change = vi.fn()
    const { container, unmount } = render(() => (
      <EventCalendar events={events()} now={now} onChange={change} />
    ))
    const region = container.querySelector('[data-slot="event-calendar-root"]')!
    const view = region.querySelector('[data-slot="event-calendar-viewport"]')!
    const cells = ['2026-11-12', '2026-11-13'].map((day, index) => {
      const cell = date(container, day).closest('[data-calendar-edit-cell]')!
      vi.spyOn(cell, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(index * 100, 0, 100, 100),
      )
      return cell
    })
    for (const element of [region, view]) {
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 700, 400),
      )
    }
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: (x: number) => [cells[Number(x >= 100)], view],
    })
    function dispatch(node: EventTarget, type: string, x: number) {
      node.dispatchEvent(
        new Pointer(type, {
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
          clientX: x,
          clientY: 25,
          bubbles: true,
          cancelable: true,
        }),
      )
    }
    await settle()
    dispatch(eventNode(container, 'release'), 'pointerdown', 25)
    setEvents([{ ...civil, label: 'New record' }])
    await settle()
    dispatch(document, 'pointermove', 125)
    dispatch(document, 'pointerup', 125)
    await settle()
    expect(setCapture).not.toHaveBeenCalled()
    expect(change).not.toHaveBeenCalled()
    dispatch(eventNode(container, 'release'), 'pointerdown', 25)
    dispatch(document, 'pointermove', 125)
    await settle()
    expect(setCapture).toHaveBeenCalledExactlyOnceWith(19)
    unmount()
    await settle()
    expect(release).toHaveBeenCalledExactlyOnceWith(19)
    expect(document.querySelector('[data-dnd-cursor-layer]')).toBeNull()
    dispatch(document, 'pointerup', 125)
    expect(change).not.toHaveBeenCalled()
  } finally {
    Reflect.deleteProperty(document.body, 'setPointerCapture')
    Reflect.deleteProperty(document.body, 'hasPointerCapture')
    Reflect.deleteProperty(document.body, 'releasePointerCapture')
    Reflect.deleteProperty(document, 'elementsFromPoint')
  }
})

test('focus moves to the local overflow control when the app accepts a hidden event', async () => {
  const blocking: EventCalendarEvent = {
    id: 'block',
    label: 'Long release',
    allDay: true,
    start: '2026-11-13',
    end: '2026-11-17',
  }
  const [events, setEvents] = createSignal<EventCalendarEvent[]>([
    civil,
    blocking,
  ])
  const { container } = render(() => (
    <EventCalendar
      events={events()}
      now={now}
      onChange={({ previous, next }) =>
        setEvents([{ ...previous, ...next }, blocking])
      }
    />
  ))
  await settle()
  const handle = eventNode(container, 'release')
  handle.focus()
  await press(handle, 'Space')
  await press(handle, 'ArrowRight')
  await press(handle, 'Space')
  expect(eventNode(container, 'release')).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: /more event on Friday, November 13/ }),
  )
})

test.each([
  ['display', false, false, false],
  ['read-only calendar', true, true, false],
  ['read-only record', true, false, true],
  ['edit', true, false, false],
] as const)(
  '%s mode activates through the expected input',
  async (_name, editable, readOnly, recordReadOnly) => {
    const activate = vi.fn()
    const change = vi.fn()
    const record = { ...civil, readOnly: recordReadOnly, resizable: false }
    const { container } = render(() => (
      <EventCalendar
        events={[record]}
        now={now}
        readOnly={readOnly}
        onActivate={activate}
        onChange={editable ? change : undefined}
      />
    ))
    await settle()
    const event = eventNode(container, 'release')
    const editMode = editable && !readOnly && !recordReadOnly
    fireEvent.click(event, { detail: 1 })
    if (editMode) {
      expect(document.activeElement).toBe(event)
      expect(activate).not.toHaveBeenCalled()
      fireEvent.dblClick(event)
      await press(event, 'Enter')
      await press(event, 'F2')
      expect(activate.mock.calls).toEqual([[record], [record], [record]])
      const move = eventNode(container, 'release')
      expect(move.getAttribute('aria-keyshortcuts')).toContain('Space')
      expect(screen.queryByRole('button', { name: 'Move Release' })).toBeNull()
      expect(
        screen.queryByRole('button', { name: /Resize.*Release/ }),
      ).toBeNull()
      move.focus()
      await press(move, 'Space')
      await press(move, 'ArrowRight')
      await press(move, 'Space')
      expect(change).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          kind: 'move',
          input: 'keyboard',
        }),
      )
    } else {
      expect(activate).toHaveBeenCalledExactlyOnceWith(record)
      expect(container.querySelector('[data-calendar-editable]')).toBeNull()
    }
    expect(event.hasAttribute('data-readonly')).toBe(readOnly || recordReadOnly)
  },
)

test('a timed draft and accepted selection share one block across consecutive slots', async () => {
  const { container } = render(() => (
    <EventCalendar
      events={[]}
      now={now}
      view="day"
      onSelectionChange={() => {}}
    />
  ))
  const start = slot(container, '2026-11-12T09:00Z')
  start.focus()
  await press(start, 'Space')
  await press(start, 'ArrowDown', true)
  await press(document.activeElement as HTMLElement, 'ArrowDown', true)
  for (const accepted of [false, true]) {
    if (accepted) await press(document.activeElement as HTMLElement, 'Enter')
    expect(container.querySelectorAll('[data-calendar-selected]')).toHaveLength(
      3,
    )
    const blocks = container.querySelectorAll<HTMLElement>(
      '[data-calendar-range="time"]',
    )
    expect(blocks).toHaveLength(1)
    expect(blocks[0]!.style.getPropertyValue('--_ui-time-length')).toBe('3')
    expect(blocks[0]!.textContent).toBe('')
  }
})
