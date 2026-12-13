import { afterEach, beforeEach, expect, test, vi, describe } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { Gantt } from '../../packages/components/src/gantt/Gantt'
import { type GanttInterval } from '../../packages/components/src/gantt/types'
import {
  EventCalendar,
  type EventCalendarEvent,
} from '@wfe/components/event-calendar'

describe('gantt', () => {
  const range = {
    start: new Date('2026-10-01T00:00:00Z'),
    end: new Date('2026-11-01T00:00:00Z'),
  }
  const task = (id: string, rowId: string, label = id): GanttInterval => ({
    id,
    rowId,
    label,
    start: new Date('2026-10-03T00:00:00Z'),
    end: new Date('2026-10-07T00:00:00Z'),
  })

  const scrollToDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollTo',
  )

  beforeEach(() => {
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => null,
    })
    Object.defineProperty(document, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [],
    })
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value() {},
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
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.classList.contains('ui-gantt-scroll')
          ? 480
          : Number.parseFloat(this.style.height) || 0
      },
    )
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(480)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value(this: HTMLElement, options: ScrollToOptions | number = {}) {
        if (typeof options !== 'number')
          this.scrollTop = options.top ?? this.scrollTop
        this.dispatchEvent(new Event('scroll'))
      },
    })
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document, 'elementFromPoint')
    Reflect.deleteProperty(document, 'getAnimations')
    Reflect.deleteProperty(Element.prototype, 'getAnimations')
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    if (scrollToDescriptor)
      Object.defineProperty(
        HTMLElement.prototype,
        'scrollTo',
        scrollToDescriptor,
      )
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
  })

  async function settled() {
    await Promise.resolve()
    flush()
    await Promise.resolve()
    flush()
  }

  test('selection stays controlled and supports additive selection', async () => {
    const [selected, setSelected] = createSignal<string[]>([])
    const change = vi.fn()
    const h = render(() => (
      <Gantt
        rows={[{ id: 'a', label: 'A' }]}
        intervals={[task('first', 'a', 'First'), task('second', 'a', 'Second')]}
        range={range}
        selectedIds={selected()}
        onSelectionChange={change}
      />
    ))
    await settled()
    const first = await h.findByRole('button', { name: /^First,/ })
    fireEvent.click(first)
    expect(change).toHaveBeenLastCalledWith(['first'])
    expect(first.getAttribute('aria-pressed')).toBe('false')
    setSelected(['first'])
    flush()
    expect(first.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(h.getByRole('button', { name: /^Second,/ }), {
      ctrlKey: true,
    })
    expect(change).toHaveBeenLastCalledWith(['first', 'second'])
    fireEvent.click(first, { metaKey: true })
    expect(change).toHaveBeenLastCalledWith([])
  })
})

describe('event calendar', () => {
  const now = new Date('2026-11-12T01:00Z')
  const event: EventCalendarEvent = {
    id: 'release',
    label: 'Release',
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-13',
  }
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  test('marks today on its date cell or event button as events change', () => {
    const [events, setEvents] = createSignal<readonly EventCalendarEvent[]>([
      event,
    ])
    render(() => (
      <EventCalendar
        defaultDate="2026-11-12"
        now={now}
        timeZone="America/New_York"
        locale="en-US"
        events={events()}
      />
    ))
    const grid = screen.getByRole('grid')
    const currentDates = () =>
      Array.from(grid.querySelectorAll('[aria-current="date"]'))
    const cell = screen.getByRole('gridcell', {
      name: 'Wednesday, November 11, 2026',
    })
    expect(currentDates()).toEqual([cell])
    expect(cell.querySelector('button')).toBeNull()

    setEvents([{ ...event, start: '2026-11-11', end: '2026-11-12' }])
    flush()
    const button = cell.querySelector('button[data-date="2026-11-11"]')
    expect(button).not.toBeNull()
    expect(currentDates()).toEqual([button])

    setEvents([event])
    flush()
    expect(currentDates()).toEqual([cell])
  })

  test('focuses the full overflow list and restores the trigger on close', async () => {
    const activate = vi.fn()
    render(() => (
      <EventCalendar
        defaultDate="2026-11-12"
        now={now}
        events={[event, { ...event, id: 'review', label: 'Review' }]}
        onActivate={activate}
      />
    ))
    const more = screen.getByRole('button', {
      name: /1 more event on Thursday, November 12/,
    })
    fireEvent.click(more)
    const dialog = await screen.findByRole('dialog', {
      name: 'Thursday, November 12, 2026',
    })
    const buttons = Array.from(dialog.querySelectorAll('button[data-event-id]'))
    expect(buttons).toHaveLength(2)
    await waitFor(() => expect(document.activeElement).toBe(buttons[0]))
    fireEvent.click(buttons[1]!)
    expect(activate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'review' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(more)
    })
  })
})
