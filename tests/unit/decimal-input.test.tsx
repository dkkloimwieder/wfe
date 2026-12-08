import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { Field, HelpText, Label } from '@wfe/components'
import {
  DecimalInput,
  type DecimalInputProps,
} from '@wfe/components/decimal-input'

afterEach(cleanup)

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
  const input = view.getByRole<HTMLInputElement>('textbox', { name: 'Amount' })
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

test('retains invalid drafts and replaces them on Escape or an outside edit', async () => {
  const h = mount()
  h.input.focus()
  for (const draft of [
    '-',
    '.',
    '1.2.',
    '+2',
    '1e2',
    '1 2',
    '1,200',
    'NaN',
    'Infinity',
  ]) {
    h.edit(draft)
    expect(h.input.value).toBe(draft)
    expect(h.input.hasAttribute('data-ui-invalid-input')).toBe(true)
  }
  h.edit('1.2.')
  await h.blur()
  expect(h.input.value).toBe('1.2.')
  expect(h.changed).not.toHaveBeenCalled()
  expect(h.validity).toHaveBeenLastCalledWith(false)
  fireEvent.keyDown(h.input, { key: 'Escape' })
  flush()
  expect(h.input.value).toBe('2.00')
  h.edit('-')
  h.setValue('007.050')
  flush()
  expect(h.input.value).toBe('7.050')
  h.edit('')
  expect(h.value()).toBeUndefined()
})

test('compares both bounds exactly and counts trailing fraction digits', () => {
  const h = mount({
    min: '-9007199254740993.0001',
    max: '9007199254740993.0001',
    maxFractionDigits: 4,
    allowEmpty: false,
  })
  for (const text of [
    '-9007199254740993.0002',
    '9007199254740993.0002',
    '1.00000',
    '',
  ]) {
    h.edit(text)
    expect(h.input.validity.customError).toBe(true)
  }
  expect(h.changed).not.toHaveBeenCalled()
  h.edit('09007199254740993.0001')
  expect(h.value()).toBe('9007199254740993.0001')
  h.edit('-9007199254740993.0001')
  expect(h.value()).toBe('-9007199254740993.0001')
  expect(h.input.validity.customError).toBe(false)
})
