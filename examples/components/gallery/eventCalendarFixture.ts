import type { EventCalendarEvent } from '@wfe/components/event-calendar'

export const calendarDate = '2026-11-12'
export const calendarNow = new Date('2026-11-12T16:00:00Z')

export const calendarEvents: readonly EventCalendarEvent[] = [
  {
    id: 'handoff',
    label: 'Release handoff',
    allDay: true,
    start: '2026-10-29',
    end: '2026-11-05',
    tone: 'warning',
  },
  {
    id: 'rollout',
    label: 'Pilot rollout',
    allDay: true,
    start: '2026-11-09',
    end: '2026-11-17',
    tone: 'success',
  },
  {
    id: 'training',
    label: 'Staff training',
    allDay: true,
    start: '2026-11-11',
    end: '2026-11-14',
  },
  {
    id: 'review',
    label: 'Release review',
    allDay: false,
    start: new Date('2026-11-12T11:00:00Z'),
    end: new Date('2026-11-12T12:00:00Z'),
  },
  {
    id: 'cutover',
    label: 'Service cutover',
    allDay: false,
    start: new Date('2026-11-18T23:30:00Z'),
    end: new Date('2026-11-20T02:00:00Z'),
    tone: 'error',
  },
  {
    id: 'retrospective',
    label: 'Retrospective',
    allDay: false,
    start: new Date('2026-11-24T14:30:00Z'),
    end: new Date('2026-11-24T15:15:00Z'),
  },
  ...Array.from({ length: 8 }, (_, index): EventCalendarEvent => ({
    id: `review-${index + 1}`,
    label: `Readiness review ${index + 1}`,
    allDay: false,
    start: new Date(Date.UTC(2026, 10, 12, 13, index * 15)),
    end: new Date(Date.UTC(2026, 10, 12, 13, index * 15 + 15)),
  })),
]

export function denseCalendarEvents(count = 2_000): EventCalendarEvent[] {
  let seed = 47
  const pick = (max: number) => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0
    return seed % max
  }
  return Array.from({ length: count }, (_, index): EventCalendarEvent => {
    const day = index < 400 ? 12 : 1 + pick(30)
    const hour = 7 + pick(13)
    const start = new Date(Date.UTC(2026, 10, day, hour))
    if (index % 5 === 0) {
      return {
        id: `fixture-${index}`,
        label: `Work item ${index}`,
        allDay: true,
        start: start.toISOString().slice(0, 10),
        end: new Date(Date.UTC(2026, 10, day + 1 + pick(7)))
          .toISOString()
          .slice(0, 10),
      }
    }
    return {
      id: `fixture-${index}`,
      label: `Work item ${index}`,
      allDay: false,
      start,
      end: new Date(Date.UTC(2026, 10, day, hour, 30 + pick(60))),
    }
  })
}

function timed(
  id: string,
  label: string,
  start: string,
  end: string,
  tone?: EventCalendarEvent['tone'],
): EventCalendarEvent {
  return {
    id,
    label,
    allDay: false,
    start: new Date(start),
    end: new Date(end),
    tone,
  }
}

export const workWeekEvents: readonly EventCalendarEvent[] = [
  ...calendarEvents,
  timed('support', 'Support handoff', '2026-11-09T08:30Z', '2026-11-09T10:00Z'),
  timed(
    'design',
    'Design review',
    '2026-11-10T09:00Z',
    '2026-11-10T11:00Z',
    'success',
  ),
  timed(
    'inventory',
    'Inventory review',
    '2026-11-11T10:00Z',
    '2026-11-11T12:30Z',
    'warning',
  ),
  timed('ship', 'Release sign-off', '2026-11-12T09:00Z', '2026-11-12T10:30Z'),
  timed('coverage', 'Coverage check', '2026-11-12T09:30Z', '2026-11-12T10:30Z'),
  timed(
    'launch',
    'Launch call',
    '2026-11-12T09:45Z',
    '2026-11-12T10:30Z',
    'success',
  ),
  timed(
    'security',
    'Security review',
    '2026-11-12T09:45Z',
    '2026-11-12T11:00Z',
    'warning',
  ),
  timed('checks', 'Final checks', '2026-11-12T09:45Z', '2026-11-12T10:45Z'),
  timed('quality', 'Quality review', '2026-11-13T09:30Z', '2026-11-13T11:15Z'),
  timed(
    'overnight',
    'Overnight monitoring',
    '2026-11-13T23:30Z',
    '2026-11-14T08:45Z',
  ),
  timed('archive', 'Archive window', '2026-11-14T12:00Z', '2026-11-15T13:00Z'),
  ...['Accessibility audit', 'Release checklist'].map(
    (label, index): EventCalendarEvent => ({
      allDay: true,
      label,
      id: 'strip-' + index,
      start: '2026-11-12',
      end: '2026-11-13',
    }),
  ),
]

export const bookingEvents: readonly EventCalendarEvent[] = [
  timed(
    'intake',
    'Intake appointment',
    '2026-11-12T08:30Z',
    '2026-11-12T09:30Z',
  ),
  timed(
    'consult',
    'Consultation',
    '2026-11-12T09:00Z',
    '2026-11-12T11:00Z',
    'success',
  ),
  timed(
    'room',
    'Room maintenance',
    '2026-11-12T10:00Z',
    '2026-11-12T11:30Z',
    'warning',
  ),
  timed(
    'follow-up',
    'Follow-up visit',
    '2026-11-12T12:00Z',
    '2026-11-12T13:00Z',
  ),
  timed('pickup', 'Equipment pickup', '2026-11-12T14:00Z', '2026-11-12T14:30Z'),
]

export const springEvents: readonly EventCalendarEvent[] = [
  timed(
    'spring-check',
    'Overnight system check',
    '2026-03-08T06:30Z',
    '2026-03-08T07:30Z',
  ),
  timed(
    'spring-support',
    'Support shift',
    '2026-03-08T07:30Z',
    '2026-03-08T09:00Z',
    'success',
  ),
]

export const autumnEvents: readonly EventCalendarEvent[] = [
  timed(
    'autumn-first',
    'First backup',
    '2026-11-01T05:00Z',
    '2026-11-01T05:45Z',
  ),
  timed(
    'autumn-second',
    'Second backup',
    '2026-11-01T06:00Z',
    '2026-11-01T06:45Z',
    'success',
  ),
  timed(
    'autumn-summary',
    'Backup summary',
    '2026-11-01T07:00Z',
    '2026-11-01T08:00Z',
  ),
]

export function denseWeekEvents(): EventCalendarEvent[] {
  return Array.from({ length: 300 }, (_, index): EventCalendarEvent => {
    const day = index < 60 ? 12 : 9 + (index % 7)
    const minute = index < 60 ? 0 : (index * 17) % 540
    const start = new Date(Date.UTC(2026, 10, day, 8, minute))
    return {
      id: `shift-${index + 1}`,
      label: `Service appointment ${index + 1}`,
      allDay: false,
      start,
      end: new Date(+start + (30 + (index % 4) * 15) * 60_000),
    }
  })
}
