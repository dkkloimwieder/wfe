import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { LocaleProvider } from '@wfe/components/locale'
import { NumberInput } from '@wfe/components/number-input'
import type { NumberInputProps } from '@wfe/components/number-input'

afterEach(cleanup)

for (const locale of ['de-DE', 'fr-FR', 'en-US', 'en-IN', 'ar-EG', 'ja-JP']) {
  test(`displayed numbers round-trip in ${locale}`, () => {
    const formats = [
      { style: 'decimal' },
      { style: 'percent', maximumFractionDigits: 2 },
      { style: 'unit', unit: 'kilometer' },
      { style: 'currency', currency: 'EUR', currencySign: 'accounting' },
    ] as const
    for (const format of formats) {
      for (const useGrouping of [true, false]) {
        const options = { ...format, useGrouping }
        for (const digits of [1500, -1234567.25]) {
          const value = format.style === 'percent' ? digits / 100 : digits
          const h = field({ locale, format: options }, value)
          const displayed = h.input.value
          expect(displayed).toBe(
            new Intl.NumberFormat(locale, options).format(value),
          )
          h.setValue(0)
          flush()
          h.input.focus()
          h.edit(displayed)
          expect(h.input.validity.customError, displayed).toBe(false)
          expect(h.value(), displayed).toBe(value)
          h.unmount()
        }
      }
    }
  })
}

function field(props: Partial<NumberInputProps> = {}, initial?: number) {
  const [value, setValue] = createSignal(initial)
  let accept = true
  const change = vi.fn((next: number | undefined) => {
    if (!accept) return false
    setValue(next)
    return true
  })
  const rendered = render(() => (
    <form>
      <LocaleProvider locale="de-DE">
        <NumberInput
          aria-label="Amount"
          name="amount"
          {...props}
          value={value()}
          onValueChange={change}
        />
        <button type="button">Outside</button>
      </LocaleProvider>
    </form>
  ))
  const input = rendered.getByLabelText<HTMLInputElement>('Amount')
  return {
    ...rendered,
    input,
    change,
    value,
    setValue,
    reject: () => {
      accept = false
    },
    formValue: () =>
      new FormData(rendered.container.querySelector('form')!).get('amount'),
    edit: (text: string) => {
      fireEvent.input(input, { target: { value: text } })
      flush()
    },
    blur: async () => {
      input.blur()
      await Promise.resolve()
      flush()
    },
    press: (key: string, options?: KeyboardEventInit) => {
      fireEvent.keyDown(input, { key, ...options })
      flush()
    },
  }
}

test('localized currency keeps precision in the draft and submits the accepted number', async () => {
  const h = field({ format: { style: 'currency', currency: 'EUR' } }, 1234.5678)
  const german = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
  })
  expect(h.input.value).toBe(german.format(1234.5678))
  h.input.focus()
  flush()
  expect(h.input.value).toBe('1234,5678')
  h.edit('2.345,50 €')
  expect(h.value()).toBe(2345.5)
  expect(h.input.value).toBe('2.345,50 €')
  expect(h.formValue()).toBe('2345.5')
  await h.blur()
  expect(h.input.value).toBe(german.format(2345.5))
  h.input.focus()
  flush()
  h.edit('1.234')
  expect(h.input.validity.customError).toBe(false)
  expect(h.value()).toBe(1234)
  await h.blur()
  expect(h.input.value).toBe(german.format(1234))
  h.input.focus()
  h.edit('12.5')
  expect(h.value()).toBe(12.5)
  h.reject()
  h.edit('50,75')
  await h.blur()
  expect(h.input.value).toBe(german.format(12.5))
  expect(h.formValue()).toBe('12.5')
})

test('the explicit locale parses Arabic digits, signs and separators', async () => {
  const h = field({ locale: 'ar-EG' }, -1234.5)
  const arabic = new Intl.NumberFormat('ar-EG')
  expect(h.input.value).toBe(arabic.format(-1234.5))
  h.input.focus()
  h.edit(arabic.format(-5678.9))
  expect(h.value()).toBe(-5678.9)
  h.edit('١٢.٥')
  expect(h.value()).toBe(12.5)
  h.edit('١٢٫٥٫٠')
  expect(h.input.validity.customError).toBe(true)
  expect(h.value()).toBe(12.5)
  h.press('Escape')
  await h.blur()
  expect(h.input.value).toBe(arabic.format(12.5))
})

test('percent edits use percentage points while canonical and form values are fractions', async () => {
  const h = field(
    { locale: 'en-US', format: { style: 'percent', maximumFractionDigits: 2 } },
    0.25,
  )
  expect(h.input.value).toBe('25%')
  h.input.focus()
  flush()
  expect(h.input.value).toBe('25')
  h.edit('24.03%')
  expect(h.value()).toBe(0.2403)
  expect(h.formValue()).toBe('0.2403')
  h.edit('12.5')
  expect(h.value()).toBe(0.125)
  await h.blur()
  expect(h.input.value).toBe('12.5%')
})

test('unit text can be pasted and display rounding does not change the accepted value', async () => {
  const h = field(
    {
      locale: 'en-US',
      format: {
        style: 'unit',
        unit: 'kilometer',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      },
    },
    5,
  )
  expect(h.input.value).toBe('5.0 km')
  h.input.focus()
  h.edit('12.56 km')
  expect(h.value()).toBe(12.56)
  await h.blur()
  expect(h.input.value).toBe('12.6 km')
  expect(h.formValue()).toBe('12.56')
})

test('step keys use the min grid and stay on the accepted value after rejection', () => {
  const h = field({ step: 0.1, min: 0.1, max: 2.05, largeStep: 0.5 }, 0.2)
  expect(h.input).toBe(screen.getByRole('spinbutton', { name: 'Amount' }))
  expect(h.input.getAttribute('aria-valuemin')).toBe('0.1')
  expect(h.input.getAttribute('aria-valuemax')).toBe('2.05')
  h.input.focus()
  h.press('ArrowUp')
  expect(h.value()).toBe(0.3)
  expect(h.input.value).toBe('0,3')
  expect(h.input.getAttribute('aria-valuetext')).toBe('0,3')
  h.press('ArrowUp', { shiftKey: true })
  expect(h.value()).toBe(1.3)
  h.press('PageDown')
  expect(h.value()).toBe(0.8)
  h.press('End')
  expect(h.value()).toBe(2.05)
  h.press('ArrowUp')
  expect(h.value()).toBe(2.05)
  h.press('ArrowDown')
  expect(h.value()).toBe(2)
  h.press('Home')
  expect(h.value()).toBe(0.1)
  h.press('ArrowUp', { ctrlKey: true })
  expect(h.value()).toBe(0.1)
  h.reject()
  h.press('ArrowUp')
  expect(h.change).toHaveBeenLastCalledWith(0.2, expect.any(InputEvent))
  expect(h.input.value).toBe('0,1')
  expect(h.input.getAttribute('aria-valuenow')).toBe('0.1')
  expect(h.formValue()).toBe('0.1')
})

test('native reset restores the latest accepted amount in the active locale', async () => {
  const [locale, setLocale] = createSignal('de-DE')
  const h = field(
    {
      get locale() {
        return locale()
      },
    },
    1234.5,
  )
  const form = h.input.form!
  const settleReset = async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
    flush()
  }
  h.setValue(2345.75)
  setLocale('en-US')
  flush()
  h.input.focus()
  h.reject()
  h.edit('9')
  form.reset()
  expect(h.input.value).toBe('2,345.75')
  await settleReset()
  expect(h.input.defaultValue).toBe('2,345.75')
  expect(h.input.value).toBe('2,345.75')
  expect(h.formValue()).toBe('2345.75')

  h.edit('1e-')
  form.addEventListener('reset', (event) => event.preventDefault(), {
    once: true,
  })
  form.reset()
  await settleReset()
  expect(h.input.value).toBe('1e-')
  expect(h.input.validity.customError).toBe(true)

  form.reset()
  expect(h.input.value).toBe('2,345.75')
  await settleReset()
  expect(h.input.value).toBe('2,345.75')
  expect(h.input.validity.customError).toBe(false)
  expect(h.change).toHaveBeenCalledExactlyOnceWith(9, expect.any(InputEvent))
})

test('both replacement number inputs preserve native validity for the draft', () => {
  const [steppers, setSteppers] = createSignal(false)
  const h = field(
    {
      get steppers() {
        return steppers()
      },
    },
    2,
  )
  h.edit('1e-')
  const form = h.input.form!
  expect(h.input.validity.customError).toBe(true)
  let previous = h.input
  for (const enabled of [true, false]) {
    setSteppers(enabled)
    flush()
    const current = h.getByLabelText<HTMLInputElement>('Amount')
    expect(current).not.toBe(previous)
    expect(current.value).toBe('1e-')
    expect(current.validity.customError).toBe(true)
    expect(form.checkValidity()).toBe(false)
    previous = current
  }
  expect(h.formValue()).toBe('2')
})

test('Home and End request the updated signed zero bounds', () => {
  const [bound, setBound] = createSignal<number>(0, { equals: Object.is })
  const h = field(
    {
      step: 1,
      get min() {
        return bound()
      },
      get max() {
        return bound()
      },
    },
    1,
  )
  h.reject()
  setBound(-0)
  flush()
  h.press('Home')
  h.press('End')
  expect(h.change.mock.calls.map(([value]) => value)).toEqual([-0, -0])
})

test('wheel stepping requires opt-in and input focus', () => {
  const h = field({ stepOnWheel: true, step: 2 }, 10)
  const scroll = () => {
    const result = fireEvent.wheel(h.input, { deltaY: -40, cancelable: true })
    flush()
    return result
  }
  expect(scroll()).toBe(true)
  expect(h.value()).toBe(10)
  h.input.focus()
  expect(scroll()).toBe(false)
  expect(h.value()).toBe(12)
  h.input.blur()
  expect(scroll()).toBe(true)
  expect(h.value()).toBe(12)
})

test('step buttons repeat and release pointer, blur, and disposal resources', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const h = field(
      {
        steppers: true,
        incrementLabel: 'Raise amount',
        decrementLabel: 'Lower amount',
      },
      10,
    )
    const plus = screen.getByRole('button', { name: 'Raise amount' })
    const minus = screen.getByRole('button', { name: 'Lower amount' })
    expect(plus.tabIndex).toBe(-1)
    expect(minus.tabIndex).toBe(-1)
    const down = (button: HTMLElement) => {
      fireEvent.pointerDown(button, {
        pointerId: 1,
        isPrimary: true,
        button: 0,
      })
      flush()
    }
    const time = () => {
      vi.advanceTimersByTime(600)
      flush()
    }
    down(plus)
    expect(h.value()).toBe(11)
    expect(document.activeElement).toBe(h.input)
    time()
    expect(h.value()).toBeGreaterThan(11)
    for (const stop of [
      () => fireEvent.pointerLeave(plus, { pointerId: 1 }),
      () =>
        document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })),
      () => h.input.blur(),
      () => h.unmount(),
    ]) {
      stop()
      flush()
      const calls = h.change.mock.calls.length
      time()
      expect(h.change).toHaveBeenCalledTimes(calls)
      if (plus.isConnected) down(plus)
    }
  } finally {
    vi.useRealTimers()
  }
})

test('accepts the locale minus sign and space grouping', () => {
  const h = field({ locale: 'sv-SE' }, 5)
  h.input.focus()
  h.edit('−1 234,56')
  expect(h.value()).toBe(-1234.56)
  h.edit('−1 23,56')
  expect(h.input.validity.customError).toBe(true)
  expect(h.value()).toBe(-1234.56)
})

test('step events use the native input path and keep rejected drafts', () => {
  const native = vi.fn((event: InputEvent) => {
    if (event.inputType === 'insertReplacementText') event.preventDefault()
  })
  const h = field({ step: 1, onInput: native }, 4)
  h.input.focus()
  h.edit('04,00')
  expect(h.input.value).toBe('04,00')
  h.press('ArrowUp')
  expect(native).toHaveBeenCalledTimes(2)
  expect(h.change).toHaveBeenCalledTimes(1)
  expect(h.value()).toBe(4)
  expect(h.input.value).toBe('04,00')
})

test('stepping an empty field can fill the minimum while locked fields retain their value', () => {
  const h = field({ min: 10, step: 1, allowEmpty: false })
  expect(h.input.validity.customError).toBe(true)
  h.press('ArrowUp')
  expect(h.value()).toBe(10)
  expect(h.formValue()).toBe('10')
  expect(h.input.validity.customError).toBe(false)
  h.unmount()
  for (const state of [{ disabled: true }, { readonly: true }]) {
    const locked = field({ step: 1, steppers: true, ...state }, 4)
    locked.press('ArrowUp')
    fireEvent.click(locked.getByRole('button', { name: 'Increase value' }))
    flush()
    expect(locked.change).not.toHaveBeenCalled()
    expect(locked.value()).toBe(4)
    locked.unmount()
  }
})
