import type { NumberInputMessages, NumberInputFormat } from '@wfe/components'
import { createSignal, flush } from 'solid-js'
import {
  NumberInput,
  Button,
  CheckboxField,
  Field,
  FormGrid,
  Label,
  HelpText,
} from '@wfe/components'
import { DecimalInput } from '@wfe/components/decimal-input'
import { nativeEvents } from '@wfe/components/events'
import type { GalleryState } from '../appearance/galleryConfig'

type Configuration = {
  messages?: Partial<NumberInputMessages>
  value: number | undefined
  min: number | undefined
  max: number | undefined
  accept: boolean
  disabled: boolean
  readonly: boolean
  required: boolean
  allowEmpty: boolean
  live: boolean
}
export const numberLifecycle = {
  configure: (_next: Partial<Configuration>) => {},
  read: () => ({
    value: 2 as number | undefined,
    requests: [] as Array<number | 'empty'>,
    validity: [] as boolean[],
    submissions: 0,
    refs: 0,
  }),
  stop: () => {},
}
/** Shared numeric behavior fixture for rendering and hydration. */
export function NumberControls() {
  const [state, setState] = createSignal<Configuration>({
    value: 2,
    min: undefined,
    max: undefined,
    accept: true,
    disabled: false,
    readonly: false,
    required: false,
    allowEmpty: true,
    live: false,
  })
  const requests: Array<number | 'empty'> = []
  const validity: boolean[] = []
  let submissions = 0,
    refs = 0
  numberLifecycle.configure = (next) => {
    setState((previous) => ({ ...previous, ...next }))
    flush()
  }
  numberLifecycle.read = () => ({
    value: state().value,
    requests: [...requests],
    validity: [...validity],
    submissions,
    refs,
  })
  return (
    <form
      id="number-review"
      class="example-stack"
      data-ui=""
      ref={nativeEvents<HTMLFormElement>({
        submit: (event) => {
          event.preventDefault()
          submissions++
        },
      })}
    >
      <Field
        disabled={state().disabled}
        readonly={state().readonly}
        required={state().required}
      >
        <Label>Numeric amount</Label>
        <NumberInput
          messages={state().messages}
          name="amount"
          value={state().value}
          min={state().min}
          max={state().max}
          allowEmpty={state().allowEmpty}
          class={['caller-number', { 'caller-live': state().live }]}
          onValueChange={(value) => {
            requests.push(value ?? 'empty')
            if (state().accept) setState((previous) => ({ ...previous, value }))
          }}
          onValidityChange={(value) => validity.push(value)}
          ref={() => {
            refs++
          }}
        />
        <HelpText>Enter a numeric value.</HelpText>
      </Field>
      <div class="example-actions">
        <Button type="submit">Submit numeric value</Button>
        <Button id="number-outside">Outside numeric field</Button>
      </div>
    </form>
  )
}
declare global {
  interface Window {
    numberFixture: typeof numberLifecycle
  }
}

function LocalizedAmount(props: {
  label: string
  name: string
  initial: number
  locale: string
  format?: NumberInputFormat
  state?: GalleryState
}) {
  const [value, setValue] = createSignal<number | undefined>(
    () => props.initial,
  )
  return (
    <Field>
      <Label>{props.label}</Label>
      <NumberInput
        name={props.name}
        locale={props.locale}
        format={props.format}
        value={value()}
        disabled={props.state === 'disabled'}
        readonly={props.state === 'readonly'}
        onValueChange={setValue}
      />
    </Field>
  )
}

export function NumberExamples(props: { state?: GalleryState }) {
  const [value, setValue] = createSignal<number | undefined>(0.2)
  const [decimal, setDecimal] = createSignal<string | undefined>(
    '9007199254740993.0100',
  )
  const [accept, setAccept] = createSignal(true)
  const [result, setResult] = createSignal('')
  return (
    <div class="example-stack">
      <NumberControls />
      <Field
        disabled={props.state === 'disabled'}
        readonly={props.state === 'readonly'}
      >
        <Label>Exact decimal amount</Label>
        <DecimalInput
          name="exactAmount"
          value={decimal()}
          onValueChange={setDecimal}
        />
      </Field>
      <section class="example-stack" aria-label="Localized numbers">
        <h3>Localized numbers</h3>
        <FormGrid as="form" aria-label="Localized number values" columns={2}>
          <LocalizedAmount
            label="Currency (EUR)"
            name="currency"
            locale="de-DE"
            initial={1234.5}
            format={{ style: 'currency', currency: 'EUR' }}
            state={props.state}
          />
          <LocalizedAmount
            label="Percent"
            name="percent"
            locale="en-US"
            initial={0.25}
            format={{ style: 'percent', maximumFractionDigits: 2 }}
            state={props.state}
          />
          <LocalizedAmount
            label="Distance (kilometers)"
            name="distance"
            locale="en-US"
            initial={12.5}
            format={{
              style: 'unit',
              unit: 'kilometer',
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }}
            state={props.state}
          />
          <LocalizedAmount
            label="German number"
            name="german"
            locale="de-DE"
            initial={1234.5}
            state={props.state}
          />
          <LocalizedAmount
            label="Arabic number"
            name="arabic"
            locale="ar-EG"
            initial={1234.5}
            state={props.state}
          />
        </FormGrid>
      </section>
      <section class="example-stack" aria-label="Number stepping">
        <h3>Number stepping</h3>
        <Field>
          <Label>Step amount</Label>
          <NumberInput
            value={value()}
            min={0.1}
            max={2}
            step={0.1}
            largeStep={0.5}
            stepOnWheel
            steppers
            incrementLabel="Increase step amount"
            decrementLabel="Decrease step amount"
            disabled={props.state === 'disabled'}
            readonly={props.state === 'readonly'}
            onValueChange={(next) => {
              setResult(accept() ? 'Step accepted' : 'Step rejected')
              if (accept()) setValue(next)
            }}
          />
        </Field>
        <CheckboxField
          label="Accept step changes"
          checked={accept()}
          onCheckedChange={setAccept}
        />
        <output aria-label="Step result">{result()}</output>
      </section>
    </div>
  )
}
