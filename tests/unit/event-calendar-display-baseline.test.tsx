import { cleanup, render } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { EventCalendar } from '@wfe/components/event-calendar'
import type { EventCalendarEvent } from '@wfe/components/event-calendar'

const now = new Date('2026-11-12T09:00:00Z')
const events: EventCalendarEvent[] = [
  {
    id: 'release',
    label: 'Release',
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-14',
  },
  {
    id: 'timed',
    label: 'Handoff',
    allDay: false,
    start: now,
    end: new Date(+now + 3_600_000),
  },
]

// The two popup triggers install pointer listeners along with their inputs.
const display = {
  month: {
    counts: {
      'calendar:keydown': 46,
      'calendar:focusin': 2,
      'calendar:focusout': 2,
      'calendar:click': 51,
      'calendar:focus': 43,
      'calendar:blur': 2,
      'calendar:input': 1,
      'calendar:change': 1,
      'calendar:pointerdown': 4,
    },
    delegated: {},
  },
  week: {
    counts: {
      'calendar:keydown': 4,
      'calendar:focusin': 2,
      'calendar:focusout': 2,
      'calendar:click': 8,
      'calendar:blur': 2,
      'calendar:input': 1,
      'calendar:change': 1,
      'calendar:pointerdown': 4,
      'calendar:focus': 1,
    },
    delegated: {},
  },
  day: {
    counts: {
      'calendar:keydown': 4,
      'calendar:focusin': 2,
      'calendar:focusout': 2,
      'calendar:click': 8,
      'calendar:blur': 2,
      'calendar:input': 1,
      'calendar:change': 1,
      'calendar:pointerdown': 4,
      'calendar:focus': 1,
    },
    delegated: {},
  },
  agenda: {
    counts: {
      'calendar:keydown': 4,
      'calendar:focusin': 2,
      'calendar:focusout': 2,
      'calendar:click': 8,
      'calendar:scroll': 2,
      'calendar:blur': 2,
      'calendar:input': 1,
      'calendar:change': 1,
      'calendar:touchstart': 1,
      'calendar:touchend': 1,
      'calendar:pointerdown': 4,
      'calendar:focus': 1,
    },
    delegated: {},
  },
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test.each(['month', 'week', 'day', 'agenda'] as const)(
  'keeps the display-only listener counts in %s',
  async (view) => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000)
    const add = vi.spyOn(EventTarget.prototype, 'addEventListener')
    const rendered = render(() => (
      <EventCalendar
        events={events}
        now={now}
        view={view}
        date="2026-11-12"
        locale="en-US"
        onActivate={() => {}}
      />
    ))
    flush()
    await Promise.resolve()
    flush()
    const counts: Record<string, number> = {}
    const pointerTargets: string[] = []
    for (const [index, [type]] of add.mock.calls.entries()) {
      const target = add.mock.contexts[index]
      const area =
        target === document || target === window
          ? 'global'
          : target instanceof Node && rendered.container.contains(target)
            ? 'calendar'
            : undefined
      if (
        area === 'calendar' &&
        type === 'pointerdown' &&
        target instanceof HTMLElement
      )
        pointerTargets.push(target.dataset.slot ?? target.className)
      if (area) counts[`${area}:${type}`] = (counts[`${area}:${type}`] ?? 0) + 1
    }
    const root = rendered.container.querySelector<HTMLElement>(
      '[data-slot="event-calendar-root"]',
    )!
    for (const [name, selector] of [
      ['handle', '[data-slot="event-calendar-edit-handle"]'],
      [
        'drag attribute',
        '[data-calendar-editable], [data-calendar-edit-cell], [data-dragging], [data-dnd-cursor-layer]',
      ],
    ] as const) {
      expect(root.querySelector(selector), `${view} has no ${name}`).toBeNull()
    }
    const delegated: Record<string, number> = {}
    for (const node of [root, ...root.querySelectorAll('*')]) {
      for (const key of Object.keys(node).filter((key) =>
        key.startsWith('$$'),
      )) {
        delegated[key] = (delegated[key] ?? 0) + 1
      }
    }
    expect(pointerTargets.filter(Boolean).sort()).toEqual([
      'date-picker-trigger',
      'select-trigger',
    ])
    expect({ counts, delegated }).toEqual(display[view])
  },
)
