import { createSignal, For } from 'solid-js'
import {
  Button,
  CheckboxField,
  DatePicker,
  DropdownMenu,
  Field,
  FormGrid,
  Label,
  LocaleProvider,
  NumberInput,
  RadioGroup,
  SelectField,
  Slider,
  Tabs,
  TimePicker,
  ToggleGroup,
  ValueDisplay,
} from '@wfe/components'
import { Tree } from '@wfe/components/tree'
import type { TextDirection } from '@wfe/components/locale'
import type { GalleryState } from './catalog'

const locales = [
  { value: 'en-US', label: 'English (United States)' },
  { value: 'de-DE', label: 'German (Germany)' },
  { value: 'ar-EG', label: 'Arabic (Egypt)' },
  { value: 'ja-JP', label: 'Japanese (Japan)' },
]
const directions = [
  { value: 'ltr', label: 'Left to right' },
  { value: 'rtl', label: 'Right to left' },
]
const places = [
  { value: 'office', label: 'Office' },
  { value: 'remote', label: 'Remote' },
]
const folders = [
  {
    id: 'planning',
    label: 'Planning',
    children: [{ id: 'agenda', label: 'Agenda' }],
  },
]

export function LocaleExample(props: { state?: GalleryState }) {
  const [locale, setLocale] = createSignal('en-US')
  const [dir, setDir] = createSignal<TextDirection>('ltr')
  const [date, setDate] = createSignal<string | undefined>('2026-11-29')
  const [time, setTime] = createSignal<string | undefined>('14:30')
  const [number, setNumber] = createSignal<number | undefined>(1234.5)
  const [place, setPlace] = createSignal<string | undefined>('office')
  const [accept, setAccept] = createSignal(true)
  const [result, setResult] = createSignal('')
  const [tab, setTab] = createSignal('visit')
  const [selected, setSelected] = createSignal<readonly string[]>([])
  const [expanded, setExpanded] = createSignal<readonly string[]>([])
  const [duration, setDuration] = createSignal(30)
  const [period, setPeriod] = createSignal<string | undefined>('am')
  const acceptDate = (next: string | undefined) => {
    if (accept()) setDate(next)
    setResult(accept() ? 'Date accepted' : 'Date rejected')
  }
  const disabled = () => props.state === 'disabled'
  const readonly = () => props.state === 'readonly'
  const invalid = () => props.state === 'invalid'
  return (
    <LocaleProvider locale={locale()} dir={dir()}>
      <section
        class="example-stack"
        aria-label="Locale settings review"
        lang={locale()}
        dir={dir()}
      >
        <FormGrid columns={2}>
          <SelectField
            label="Formatting locale"
            choices={locales}
            value={locale()}
            onValueChange={(next) => {
              if (next) setLocale(next)
            }}
          />
          <SelectField
            label="Reading direction"
            choices={directions}
            value={dir()}
            onValueChange={(next) => setDir(next === 'rtl' ? 'rtl' : 'ltr')}
          />
        </FormGrid>
        <FormGrid
          as="form"
          columns={2}
          aria-label="Visit details"
          onSubmit={(event) => {
            event.preventDefault()
            setResult('Visit submitted')
          }}
          footer={
            <Button type="submit" disabled={disabled()}>
              Submit visit
            </Button>
          }
        >
          <DatePicker
            label="Visit date"
            name="date"
            value={date()}
            disabled={disabled()}
            readonly={readonly()}
            invalid={invalid()}
            onValueChange={acceptDate}
          />
          <TimePicker
            label="Arrival time"
            name="time"
            value={time()}
            disabled={disabled()}
            readonly={readonly()}
            invalid={invalid()}
            onValueChange={setTime}
          />
          <Field>
            <Label>Budget</Label>
            <NumberInput
              name="budget"
              value={number()}
              disabled={disabled()}
              readonly={readonly()}
              invalid={invalid()}
              onValueChange={setNumber}
            />
          </Field>
          <SelectField
            label="Location"
            name="location"
            choices={places}
            value={place()}
            disabled={disabled()}
            readonly={readonly()}
            onValueChange={setPlace}
          />
        </FormGrid>
        <CheckboxField
          label="Accept date changes"
          checked={accept()}
          onCheckedChange={setAccept}
        />
        <output aria-label="Visit result">{result()}</output>
        <DropdownMenu>
          <DropdownMenu.Trigger disabled={disabled()}>
            Visit actions
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content>
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger>Export</DropdownMenu.SubTrigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.SubContent>
                    <DropdownMenu.Item
                      onSelect={() => setResult('Export selected')}
                    >
                      Export visit
                    </DropdownMenu.Item>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu>
        <Tabs value={tab()} onValueChange={setTab} disabled={disabled()}>
          <Tabs.List aria-label="Visit sections">
            <Tabs.Trigger value="visit">Visit</Tabs.Trigger>
            <Tabs.Trigger value="notes">Notes</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="visit">Visit information</Tabs.Content>
          <Tabs.Content value="notes">Visit notes</Tabs.Content>
        </Tabs>
        <Tree
          label="Visit folders"
          nodes={folders}
          expanded={expanded()}
          selected={selected()}
          onExpandedChange={setExpanded}
          onSelectionChange={setSelected}
        />
        <Slider
          aria-label="Visit duration"
          min={0}
          max={60}
          value={duration()}
          onValueChange={setDuration}
          disabled={disabled()}
          readonly={readonly()}
        />
        <ToggleGroup
          aria-label="Visit period"
          items={[
            { value: 'am', label: 'Morning' },
            { value: 'pm', label: 'Afternoon' },
          ]}
          value={period()}
          onValueChange={setPeriod}
          disabled={disabled()}
          readonly={readonly()}
        />
        <RadioGroup
          name="travel"
          defaultValue="rail"
          disabled={disabled()}
          readonly={readonly()}
        >
          <RadioGroup.Label>Travel</RadioGroup.Label>
          <For
            each={[
              { value: 'rail', label: 'Rail' },
              { value: 'bus', label: 'Bus' },
              { value: 'walk', label: 'Walk' },
            ]}
          >
            {(item) => (
              <RadioGroup.Item value={item.value}>
                <RadioGroup.ItemInput />
                <RadioGroup.ItemControl>
                  <RadioGroup.ItemIndicator />
                </RadioGroup.ItemControl>
                <RadioGroup.ItemLabel>{item.label}</RadioGroup.ItemLabel>
              </RadioGroup.Item>
            )}
          </For>
        </RadioGroup>
        <LocaleProvider locale="ja-JP" dir="ltr">
          <section
            class="example-stack"
            aria-label="Nested locale scope"
            lang="ja-JP"
            dir="ltr"
          >
            <h3>Nested locale scope</h3>
            <DatePicker
              label="Japanese visit date"
              value={date()}
              disabled={disabled()}
              readonly={readonly()}
              onValueChange={acceptDate}
            />
            <output aria-label="Japanese budget">
              <ValueDisplay value={number()} format="number-decimal" />
            </output>
          </section>
        </LocaleProvider>
      </section>
    </LocaleProvider>
  )
}
