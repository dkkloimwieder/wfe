import { expectTypeOf, test } from 'vitest'
import type {
  EventCalendarEdit,
  EventCalendarCreate,
  EventCalendarInput,
  EventCalendarProps,
  EventCalendarSpan,
} from '@wfe/components/event-calendar'

test('exposes distinct endpoint pairs, callback payloads and typed record data', () => {
  type Data = { team: string }
  expectTypeOf<NonNullable<EventCalendarProps<Data>['onChange']>>()
    .parameter(0)
    .toEqualTypeOf<EventCalendarEdit<Data>>()
  expectTypeOf<
    NonNullable<EventCalendarProps<Data>['canEdit']>
  >().returns.toEqualTypeOf<boolean>()
  expectTypeOf<EventCalendarInput>().toEqualTypeOf<'pointer' | 'keyboard'>()
  expectTypeOf<
    EventCalendarEdit<Data>['previous']['resizable']
  >().toEqualTypeOf<boolean | undefined>()
  expectTypeOf<EventCalendarProps<Data>['readOnly']>().toEqualTypeOf<
    boolean | undefined
  >()
  expectTypeOf<EventCalendarEdit<Data>['previous']['data']>().toEqualTypeOf<
    Data | undefined
  >()
  expectTypeOf<NonNullable<EventCalendarProps['onSelectionChange']>>()
    .parameter(0)
    .toEqualTypeOf<EventCalendarSpan | null>()
  expectTypeOf<NonNullable<EventCalendarProps['onCreate']>>()
    .parameter(0)
    .toEqualTypeOf<EventCalendarCreate>()
  expectTypeOf<
    EventCalendarCreate['input']
  >().toEqualTypeOf<EventCalendarInput>()
  expectTypeOf<
    Extract<EventCalendarSpan, { allDay: true }>['start']
  >().toEqualTypeOf<string>()
  expectTypeOf<
    Extract<EventCalendarSpan, { allDay: false }>['end']
  >().toEqualTypeOf<Date>()
})
