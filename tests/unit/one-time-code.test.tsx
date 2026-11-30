import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { OneTimeCodeInput } from '@wfe/components/one-time-code-input'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function field() {
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Code' })
}

async function enter(input: HTMLInputElement, value: string) {
  fireEvent.input(input, { target: { value } })
  flush()
  await Promise.resolve()
}

async function paste(input: HTMLInputElement, text: string) {
  fireEvent.paste(input, { clipboardData: { getData: () => text } })
  flush()
  await Promise.resolve()
}

test('keeps one labeled native field with grouped cells and a form value', () => {
  const { container } = render(() => (
    <form dir="rtl" aria-label="Code form">
      <OneTimeCodeInput
        label="Code"
        description={<span>Read the message.</span>}
        invalid
        error={<span>Try again.</span>}
        length={4}
        groups={[2, 2]}
        autoFocus
        name="code"
        defaultValue="0147"
      />
    </form>
  ))
  const input = field()
  expect(container.querySelectorAll('input')).toHaveLength(1)
  expect(input.getAttribute('inputmode')).toBe('numeric')
  expect(input.autocomplete).toBe('one-time-code')
  expect(input.maxLength).toBe(4)
  expect(input.autofocus).toBe(true)
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(
    input
      .getAttribute('aria-describedby')
      ?.split(' ')
      .map((id) => document.getElementById(id)?.textContent),
  ).toEqual(['Read the message.', 'Try again.'])
  expect(input.labels?.[0]?.textContent).toBe('Code')
  expect(container.querySelector('.ui-code')?.getAttribute('dir')).toBe('ltr')
  expect(container.querySelectorAll('.ui-code-separator')).toHaveLength(1)
  expect(
    Array.from(container.querySelectorAll('.ui-code-cell-face')).map(
      (cell) => cell.textContent,
    ),
  ).toEqual(['0', '1', '4', '7'])
  expect(new FormData(input.form!).get('code')).toBe('0147')
})

test('accepts whole and selected pastes, rejects invalid pastes, and completes each new full value once', async () => {
  const change = vi.fn()
  const complete = vi.fn()
  render(() => (
    <OneTimeCodeInput
      label="Code"
      length={4}
      onChange={change}
      onComplete={complete}
    />
  ))
  const input = field()
  await enter(input, '9')
  await paste(input, '01 - 47')
  expect(input.value).toBe('0147')
  expect(complete.mock.calls).toEqual([['0147']])
  await paste(input, '01x7')
  await paste(input, '0147')
  expect(change.mock.calls).toEqual([['9'], ['0147']])
  input.setSelectionRange(1, 3)
  await paste(input, '9 8')
  expect(input.value).toBe('0987')
  expect(input.selectionStart).toBe(3)
  expect(complete.mock.calls).toEqual([['0147'], ['0987']])
})

test('restores the selection and value after a rejected controlled edit', async () => {
  const change = vi.fn()
  const complete = vi.fn()
  const view = render(() => {
    const [code, setCode] = createSignal('13')
    return (
      <>
        <OneTimeCodeInput
          label="Code"
          length={3}
          value={code()}
          onChange={(next) => {
            change(next)
            if (next === '123') setCode(next)
          }}
          onComplete={complete}
        />
        <button onClick={() => setCode('321')}>Replace code</button>
      </>
    )
  })
  const input = field()
  input.setSelectionRange(1, 2)
  fireEvent(input, new InputEvent('beforeinput', { bubbles: true }))
  await enter(input, '113')
  expect(input.value).toBe('13')
  expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2])
  expect(complete).not.toHaveBeenCalled()
  await enter(input, '123')
  expect(input.value).toBe('123')
  expect(complete.mock.calls).toEqual([['123']])
  fireEvent.click(view.getByRole('button'))
  flush()
  expect(input.value).toBe('321')
  expect(complete).toHaveBeenCalledOnce()
  expect(change.mock.calls).toEqual([['113'], ['123']])
})

test('commits composition once and supports explicit rejection and disposal', async () => {
  const change = vi.fn((value: string) => value !== 'NO')
  const complete = vi.fn()
  const view = render(() => (
    <OneTimeCodeInput
      type="alphanumeric"
      label="Code"
      length={2}
      onChange={change}
      onComplete={complete}
    />
  ))
  const input = field()
  expect(input.inputMode).toBe('text')
  fireEvent.compositionStart(input)
  fireEvent.input(input, { target: { value: 'A1' }, isComposing: true })
  flush()
  expect(change).not.toHaveBeenCalled()
  fireEvent.compositionEnd(input)
  fireEvent.input(input, { inputType: 'insertFromComposition' })
  flush()
  await Promise.resolve()
  expect(change.mock.calls).toEqual([['A1']])
  expect(complete.mock.calls).toEqual([['A1']])
  await enter(input, 'NO')
  expect(input.value).toBe('A1')
  expect(complete).toHaveBeenCalledOnce()
  view.unmount()
  await enter(input, 'B2')
  await paste(input, 'C3')
  expect(change.mock.calls).toEqual([['A1'], ['NO']])
})

test('resets an uncontrolled field and preserves disabled and readonly form behavior', async () => {
  vi.useFakeTimers()
  const change = vi.fn()
  const form = render(() => (
    <form aria-label="Code form">
      <OneTimeCodeInput
        label="Code"
        length={3}
        defaultValue="1"
        name="code"
        onChange={change}
      />
      <OneTimeCodeInput
        label="Disabled code"
        length={3}
        defaultValue="345"
        name="disabled"
        disabled
      />
      <OneTimeCodeInput
        label="Saved code"
        length={3}
        defaultValue="678"
        name="saved"
        readOnly
      />
    </form>
  )).getByRole<HTMLFormElement>('form')
  await enter(field(), '012')
  expect([...new FormData(form)]).toEqual([
    ['code', '012'],
    ['saved', '678'],
  ])
  form.reset()
  await vi.runAllTimersAsync()
  flush()
  expect([...new FormData(form)]).toEqual([
    ['code', '1'],
    ['saved', '678'],
  ])
  expect(change.mock.calls).toEqual([['012']])
  form.reset()
  cleanup()
  await vi.runAllTimersAsync()
  expect(change).toHaveBeenCalledOnce()
})
