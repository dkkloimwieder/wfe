import type { JSX } from '@solidjs/web'
import type { DisplayTone } from '../components/Display'
import type { ClassValue } from '../internal/classes'
import type { DatePickerMessages } from '../components/dateMessages'

/** A Gregorian calendar date in YYYY-MM-DD form. */
export type EventCalendarDate = string

/** Start is inclusive and end is exclusive. Treat Date values as immutable. */
export type EventCalendarSpan =
  | { allDay: true; start: EventCalendarDate; end: EventCalendarDate }
  | { allDay: false; start: Date; end: Date }

export type EventCalendarEvent<TData = unknown> = EventCalendarSpan & {
  id: string
  /** The event title. The field name matches Gantt. */
  label: string
  tone?: DisplayTone
  data?: TData
  readOnly?: boolean
  /** Defaults to true. A non-resizable event can still move. */
  resizable?: boolean
}

export type EventCalendarView = 'month' | 'week' | 'day' | 'agenda'
export type EventCalendarInput = 'pointer' | 'keyboard'

export interface EventCalendarEdit<TData = unknown> {
  id: string
  previous: Readonly<EventCalendarEvent<TData>>
  next: EventCalendarSpan
  kind: 'move' | 'resize-start' | 'resize-end'
  input: EventCalendarInput
}

export interface EventCalendarCreate {
  span: EventCalendarSpan
  input: EventCalendarInput
}

/** All range ends are exclusive. */
export interface EventCalendarVisibleRange {
  view: EventCalendarView
  date: EventCalendarDate
  timeZone: string
  /** Full displayed weeks, including days outside the named month. */
  visible: { start: EventCalendarDate; end: EventCalendarDate }
  active: { start: EventCalendarDate; end: EventCalendarDate }
  timed: { start: Date; end: Date }
}

export interface EventCalendarEventInfo {
  view: EventCalendarView
  day: EventCalendarDate
  continuesBefore: boolean
  continuesAfter: boolean
}

export interface EventCalendarMessages {
  calendar: string
  previous: string
  next: string
  previousView?: (view: Exclude<EventCalendarView, 'month'>) => string
  nextView?: (view: Exclude<EventCalendarView, 'month'>) => string
  today: string
  goToDate: string
  month: string
  week?: string
  day?: string
  agenda?: string
  time?: string
  weekDays?: string
  differentTimeScales?: string
  repeatedTime?: (time: string, occurrence: 'first' | 'second') => string
  timeBand?: (date: string, time: string) => string
  view: string
  allDay: string
  timed: string
  continuesBefore: string
  continuesAfter: string
  loading: string
  empty: string
  close: string
  keyboardHelp: string
  timeKeyboardHelp?: string
  selectionHelp?: string
  editHelp?: string
  readOnly?: string
  selectRange?: string
  clearSelection?: string
  create?: string
  cancel?: string
  move?: string
  resizeStart?: string
  resizeEnd?: string
  editRequested?: (label: string) => string
  editRejected?: (label: string) => string
  editCanceled?: (label: string) => string
  more: (count: string) => string
  moreLabel: (count: string, date: string, hidden: number) => string
  eventCount: (count: string) => string
  picker: Partial<DatePickerMessages>
}

export interface EventCalendarPartProps {
  class?: ClassValue
  style?: JSX.CSSProperties
}

export interface EventCalendarProps<
  TData = unknown,
> extends EventCalendarPartProps {
  label?: string
  'aria-labelledby'?: string
  direction?: 'ltr' | 'rtl'
  events: readonly EventCalendarEvent<TData>[]
  locale?: string
  /** Sunday is 0. Defaults to Monday. */
  firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  timeZone?: string
  now?: Date
  messages?: Partial<EventCalendarMessages>
  loading?: boolean
  /** Show all records as read-only. Selection and creation stay available. */
  readOnly?: boolean
  date?: EventCalendarDate
  defaultDate?: EventCalendarDate
  onDateChange?: (date: EventCalendarDate) => boolean | void
  view?: EventCalendarView
  defaultView?: EventCalendarView
  enabledViews?: readonly EventCalendarView[]
  onViewChange?: (view: EventCalendarView) => boolean | void
  onRangeChange?: (range: EventCalendarVisibleRange) => void
  selection?: EventCalendarSpan | null
  defaultSelection?: EventCalendarSpan | null
  onSelectionChange?: (selection: EventCalendarSpan | null) => void
  onActivate?: (event: EventCalendarEvent<TData>) => void
  onCreate?: (request: EventCalendarCreate) => void
  onChange?: (request: EventCalendarEdit<TData>) => void
  canEdit?: (request: EventCalendarEdit<TData>) => boolean
  renderEvent?: (
    event: EventCalendarEvent<TData>,
    info: EventCalendarEventInfo,
  ) => JSX.Element
  children?: JSX.Element
}

export interface EventCalendarToolbarProps extends EventCalendarPartProps {
  children?: JSX.Element
}
