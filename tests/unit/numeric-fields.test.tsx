import { expect, test, vi, describe } from 'vitest'
import { fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import {
  Field,
  Label,
  HelpText,
  FieldError,
  ColorPicker,
} from '@wfe/components'
import { NumberInput } from '@wfe/components/number-input'
import {
  DecimalInput,
  type DecimalInputProps,
} from '@wfe/components/decimal-input'

describe('number input', () => {
  function mount() {
    const [value, setValue] = createSignal<number | undefined>(2)
    const [state, setState] = createSignal({
      accept: true,
      min: undefined as number | undefined,
      max: undefined as number | undefined,
      disabled: false,
      readonly: false,
      allowEmpty: true,
      required: false,
    })
    const changed = vi.fn((next: number | undefined) => {
      if (state().accept) setValue(next)
    })
    const validity = vi.fn()
    const reference = vi.fn()
    const view = render(() => (
      <form>
        <Field invalid={false}>
          <Label>Amount</Label>
          <NumberInput
            name="amount"
            value={value()}
            min={state().min}
            max={state().max}
            disabled={state().disabled}
            readonly={state().readonly}
            allowEmpty={state().allowEmpty}
            required={state().required}
            onValueChange={changed}
            onValidityChange={validity}
            ref={(node) => {
              reference(node)
            }}
          />
          <HelpText>Units</HelpText>
          <FieldError>Application error</FieldError>
        </Field>
      </form>
    ))
    const input = view.getByRole<HTMLInputElement>('textbox', {
      name: 'Amount',
    })
    const edit = (text: string) => {
      fireEvent.input(input, { target: { value: text } })
      flush()
    }
    return {
      ...view,
      input,
      value,
      setValue,
      state,
      setState,
      changed,
      validity,
      reference,
      edit,
    }
  }

  test('complete rejected edits restore accepted values on blur and canonical named serialization stays accepted', async () => {
    const h = mount()
    h.setState({ ...h.state(), accept: false })
    flush()
    h.edit('9.00')
    expect(h.value()).toBe(2)
    expect(new FormData(h.container.querySelector('form')!).get('amount')).toBe(
      '2',
    )
    fireEvent.blur(h.input)
    await Promise.resolve()
    flush()
    expect(h.input.value).toBe('2')
    expect(h.changed).toHaveBeenCalledTimes(1)
  })
})

describe('decimal input', () => {
  function mount(
    limits: Pick<
      DecimalInputProps,
      'min' | 'max' | 'maxFractionDigits' | 'allowEmpty'
    > = {},
  ) {
    const [value, setValue] = createSignal<string | undefined>('2.00')
    const changed = vi.fn((next: string | undefined, _event: InputEvent) =>
      setValue(next),
    )
    const validity = vi.fn()
    const view = render(() => (
      <form>
        <Field>
          <Label>Amount</Label>
          <DecimalInput
            {...limits}
            name="amount"
            value={value()}
            onValueChange={changed}
            onValidityChange={validity}
          />
          <HelpText>Enter an exact amount.</HelpText>
        </Field>
      </form>
    ))
    const input = view.getByRole<HTMLInputElement>('textbox', {
      name: 'Amount',
    })
    return {
      input,
      value,
      setValue,
      changed,
      validity,
      edit(text: string) {
        fireEvent.input(input, { target: { value: text } })
        flush()
      },
      async blur() {
        input.blur()
        await Promise.resolve()
        flush()
      },
    }
  }

  test('keeps draft spelling until blur and submits the accepted decimal text', async () => {
    const h = mount()
    expect(h.input.inputMode).toBe('decimal')
    expect(h.input.getAttribute('aria-describedby')).toBeTruthy()
    expect(h.validity).toHaveBeenCalledWith(true)
    h.input.focus()
    h.edit('.500')
    expect(h.input.value).toBe('.500')
    expect(h.changed).toHaveBeenLastCalledWith('0.500', expect.any(InputEvent))
    expect(new FormData(h.input.form!).getAll('amount')).toEqual(['0.500'])
    await h.blur()
    expect(h.input.value).toBe('0.500')

    h.input.focus()
    h.edit('001.')
    expect(h.changed).toHaveBeenCalledTimes(1)
    expect(h.input.validity.customError).toBe(true)
    await h.blur()
    expect(h.input.value).toBe('1')
    expect(h.value()).toBe('1')
  })
})

test('popup channels update the application-owned color', async () => {
  const h = render(() => {
    const [color, setColor] = createSignal('#112233')
    return (
      <ColorPicker label="Accent" value={color()} onValueChange={setColor} />
    )
  })
  const trigger = h.getByRole('button', { name: 'Choose Accent color' })
  trigger.focus()
  fireEvent.click(trigger)
  flush()
  const red = await h.findByRole<HTMLInputElement>('slider', { name: 'Red' })
  fireEvent.input(red, { target: { value: '255' } })
  flush()
  expect(h.getByRole<HTMLInputElement>('textbox').value).toBe('#ff2233')
})
