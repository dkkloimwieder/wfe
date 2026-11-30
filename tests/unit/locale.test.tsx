import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'
import {
  Calendar,
  Slider,
  Popover,
  DatePicker,
  TimePicker,
  ValueDisplay,
  formatDisplayValue,
  LocaleProvider,
} from '@wfe/components'
import { useLocale } from '@wfe/components/locale'
import { SidebarContextSwitcher } from '@wfe/components/layout'

afterEach(cleanup)

function Settings(props: { label: string }) {
  const settings = useLocale()
  return (
    <output aria-label={props.label}>
      {settings.locale()}/{settings.dir()}
    </output>
  )
}

test('nested locale scopes inherit each setting independently and add no DOM wrapper', () => {
  const [locale, setLocale] = createSignal('de-DE')
  const { container } = render(() => (
    <LocaleProvider locale={locale()} dir="rtl">
      <Settings label="Outer" />
      <LocaleProvider dir="ltr">
        <Settings label="Direction override" />
      </LocaleProvider>
      <LocaleProvider locale="ja-JP">
        <Settings label="Locale override" />
      </LocaleProvider>
    </LocaleProvider>
  ))
  expect(container.children).toHaveLength(3)
  expect(screen.getByLabelText('Outer').textContent).toBe('de-DE/rtl')
  expect(screen.getByLabelText('Direction override').textContent).toBe(
    'de-DE/ltr',
  )
  expect(screen.getByLabelText('Locale override').textContent).toBe('ja-JP/rtl')
  setLocale('ar-EG')
  flush()
  expect(screen.getByLabelText('Direction override').textContent).toBe(
    'ar-EG/ltr',
  )
  expect(screen.getByLabelText('Locale override').textContent).toBe('ja-JP/rtl')
})

test('picker, calendar, and table formatting props take precedence over locale defaults', () => {
  render(() => (
    <LocaleProvider locale="en-US" dir="rtl">
      <DatePicker
        label="Default date"
        value="2026-11-29"
        onValueChange={() => {}}
      />
      <DatePicker
        label="German date"
        value="2026-11-29"
        locale="de-DE"
        direction="ltr"
        onValueChange={() => {}}
      />
      <TimePicker label="Default time" value="14:30" onValueChange={() => {}} />
      <TimePicker
        label="Explicit time"
        value="14:30"
        timeFormat="HH:mm:ss"
        onValueChange={() => {}}
      />
      <Calendar
        label="American calendar"
        value="2026-11-29"
        onValueChange={() => {}}
      />
      <Calendar
        label="Override weekday"
        locale="de-DE"
        startOfWeek={2}
        value="2026-11-29"
        onValueChange={() => {}}
      />
      <output aria-label="Scoped table value">
        {formatDisplayValue(1234.5, 'number-decimal')}
      </output>
      <output aria-label="German table value">
        <ValueDisplay value={1234.5} format="number-decimal" locale="de-DE" />
      </output>
    </LocaleProvider>
  ))
  const input = (label: string) =>
    screen.getByRole<HTMLInputElement>('textbox', { name: label })
  expect(input('Default date').value).toBe('11/29/2026')
  expect(input('German date').value).toBe('29.11.2026')
  expect(input('German date').closest('[dir]')?.getAttribute('dir')).toBe('ltr')
  expect(input('Default time').value).toBe('02:30 PM')
  expect(input('Explicit time').value).toBe('14:30:00')
  const weekday = (name: string) =>
    screen.getByRole('grid', { name }).querySelector('th')?.textContent
  expect(weekday('American calendar')).toBe('Sun')
  expect(weekday('Override weekday')).toBe('Di')
  expect(screen.getByLabelText('Scoped table value').textContent).toBe(
    '1,234.50',
  )
  expect(screen.getByLabelText('German table value').textContent).toBe(
    '1.234,50',
  )
})

test('a popup inherits the trigger DOM direction through an explicit portal mount', async () => {
  render(() => (
    <div dir="rtl">
      <Popover>
        <Popover.Trigger>Open inherited direction</Popover.Trigger>
        <Popover.Portal mount={document.body}>
          <Popover.Content>
            <Popover.Title>Inherited direction</Popover.Title>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
    </div>
  ))
  fireEvent.click(
    screen.getByRole('button', { name: 'Open inherited direction' }),
  )
  const content = await screen.findByRole('dialog', {
    name: 'Inherited direction',
  })
  expect(content.getAttribute('dir')).toBe('rtl')
  expect(content.parentElement?.closest('[dir]')).toBeNull()
})

test('context search uses the scoped tie-break locale and accepts a local override', async () => {
  const [locale, setLocale] = createSignal<string>()
  const options = [
    { id: 'o', kind: 'Project', name: 'Alpha Ö' },
    { id: 'z', kind: 'Project', name: 'Alpha Z' },
  ]
  render(() => (
    <LocaleProvider locale="sv-SE">
      <SidebarContextSwitcher
        label="Choose project"
        value={options[0]!}
        options={options}
        locale={locale()}
        onValueChange={() => {}}
      />
    </LocaleProvider>
  ))
  fireEvent.click(screen.getByRole('button', { name: /^Choose project/ }))
  const input = await screen.findByLabelText('Search contexts')
  fireEvent.input(input, { target: { value: 'Alpha' } })
  flush()
  const results = () =>
    Array.from(
      document.querySelectorAll('[data-context-option]'),
      (option) => option.textContent,
    )
  expect(results().map((text) => text?.includes('Alpha Z'))).toEqual([
    true,
    false,
  ])
  setLocale('de-DE')
  flush()
  expect(results().map((text) => text?.includes('Alpha Z'))).toEqual([
    false,
    true,
  ])
})

test('slider direction props override the provider and DOM direction', () => {
  const [value, setValue] = createSignal(5)
  render(() => (
    <div dir="rtl">
      <LocaleProvider dir="rtl">
        <Slider
          aria-label="Amount slider"
          dir="ltr"
          value={value()}
          onValueChange={setValue}
        />
      </LocaleProvider>
    </div>
  ))
  fireEvent.keyDown(screen.getByRole('slider', { name: 'Amount slider' }), {
    key: 'ArrowRight',
  })
  flush()
  expect(value()).toBe(6)
})
