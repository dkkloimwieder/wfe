import { Theme } from '@wfe/components/theme'
import type { DateTimePickerMessages } from '@wfe/components'
import { createSignal, untrack } from 'solid-js'
import {
  DateTimePicker,
  LocaleProvider,
  TimePicker,
  NumberInput,
  Button,
  Field,
  Label,
  ValueDisplay,
} from '@wfe/components'
export function HydrationApp(props: {
  ready?: (snapshot: () => unknown) => void
}) {
  const [messages, setMessages] = createSignal<
    Partial<DateTimePickerMessages> | undefined
  >({
    openDateTimePicker: (label) => `Abrir ${label}`,
    nextMonth: 'Mes siguiente',
  })
  const [value, setValue] = createSignal('2024-02-29T02:15:16.123Z')
  let requests = 0
  props.ready?.(() => untrack(() => ({ value: value(), requests })))
  const change = (next: string | undefined) => {
    requests++
    setValue(next ?? '')
  }
  return (
    <Theme style={{ 'min-height': '100dvh', display: 'flow-root' }}>
      <main data-ui="" data-ui-portal-root="">
        <Button onClick={() => setMessages(undefined)}>
          Use English messages
        </Button>
        <Field controlId="system-date">
          <Label>System date</Label>
          <DateTimePicker
            messages={messages()}
            label="System date"
            timeLabel="System time"
            value={value() || undefined}
            timeZone="America/New_York"
            dateFormat="dd/MM/yyyy"
            onValueChange={change}
          />
        </Field>
        <Field controlId="browser-date">
          <Label>Browser date</Label>
          <DateTimePicker
            label="Browser date"
            timeLabel="Browser time"
            value={value() || undefined}
            timeZone="browser"
            dateFormat="dd/MM/yyyy"
            onValueChange={change}
          />
        </Field>
        <section aria-label="Localized hydration" data-localized-hydration="">
          <LocaleProvider locale="de-DE" dir="rtl">
            <DateTimePicker
              label="Localized date and time"
              value="2024-02-29T14:30:00Z"
              timeZone="UTC"
              onValueChange={() => {}}
            />
            <p data-date-display="localized-amount">
              <ValueDisplay value={1234.5} format="number-decimal" />
            </p>
            <NumberInput
              aria-label="Localized numeric amount"
              value={1234.5}
              format={{ style: 'currency', currency: 'EUR' }}
              step={0.1}
              min={0}
              steppers
              onValueChange={() => {}}
            />
            <LocaleProvider locale="en-US">
              <TimePicker
                label="Nested time"
                value="14:30"
                onValueChange={() => {}}
              />
            </LocaleProvider>
          </LocaleProvider>
        </section>
        <p data-date-display="date">
          <ValueDisplay
            value="2024-02-29"
            format="date"
            dateFormat="dd/MM/yyyy"
            timeZone="America/New_York"
          />
        </p>
        <p data-date-display="system">
          <ValueDisplay
            value={value()}
            format="datetime"
            dateFormat="dd/MM/yyyy"
            timeZone="America/New_York"
          />
        </p>
        <p data-date-display="browser">
          <ValueDisplay
            value={value()}
            format="datetime"
            dateFormat="dd/MM/yyyy"
            timeZone="browser"
          />
        </p>
      </main>
    </Theme>
  )
}
