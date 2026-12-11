import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { flush, createSignal } from 'solid-js'
import { afterEach, expect, test, vi, describe } from 'vitest'
import { OneTimeCodeInput } from '@wfe/components/one-time-code-input'
import { Slider } from '@wfe/components/slider'
import { Toggle, ToggleGroup } from '@wfe/components/toggle'

describe('one time code', () => {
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
})

describe('slider', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  function key(node: Element, value: string) {
    fireEvent.keyDown(node, { key: value })
    flush()
    fireEvent.keyUp(node, { key: value })
    flush()
  }

  test('keyboard changes accepted values and commits once on release with form values', () => {
    const [value, setValue] = createSignal(20)
    const commit = vi.fn()
    const h = render(() => (
      <form>
        <Slider
          aria-label="Volume"
          value={value()}
          step={2}
          name="volume"
          onValueChange={setValue}
          onValueCommit={commit}
        />
      </form>
    ))
    flush()
    const thumb = h.getByRole('slider', { name: 'Volume' })
    thumb.focus()
    fireEvent.keyDown(thumb, { key: 'ArrowRight' })
    flush()
    fireEvent.keyDown(thumb, { key: 'ArrowRight', repeat: true })
    flush()
    expect(value()).toBe(24)
    expect(commit).not.toHaveBeenCalled()
    fireEvent.keyUp(thumb, { key: 'ArrowRight' })
    flush()
    expect(commit).toHaveBeenCalledOnce()
    expect(commit.mock.calls[0]![0]).toBe(24)
    expect(new FormData(h.container.querySelector('form')!).get('volume')).toBe(
      '24',
    )
    expect(document.activeElement).toBe(thumb)
    key(thumb, 'Home')
    expect(value()).toBe(0)
    key(thumb, 'End')
    expect(value()).toBe(100)
    key(thumb, 'PageDown')
    expect(value()).toBe(80)
  })
})

describe('toggle', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })
  const items = [
    { value: 'list', label: 'List' },
    { value: 'disabled', label: 'Disabled', disabled: true },
    { value: 'board', label: 'Board' },
  ]

  test('a toggle delegates button behavior, acceptance and form values without submitting', () => {
    const [pressed, setPressed] = createSignal(false)
    const submit = vi.fn()
    const h = render(() => (
      <form onSubmit={submit}>
        <Toggle
          pressed={pressed()}
          onPressedChange={setPressed}
          name="format"
          value="bold"
        >
          Bold
        </Toggle>
      </form>
    ))
    flush()
    const button = h.getByRole('button', { name: 'Bold' })
    button.focus()
    fireEvent.click(button)
    flush()
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(new FormData(h.container.querySelector('form')!).get('format')).toBe(
      'bold',
    )
    expect(document.activeElement).toBe(button)
    expect(submit).not.toHaveBeenCalled()
    fireEvent.click(button)
    flush()
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(new FormData(h.container.querySelector('form')!).has('format')).toBe(
      false,
    )
  })

  test('single groups navigate enabled buttons without changing values until activation', () => {
    const [value, setValue] = createSignal<string | undefined>('list')
    const h = render(() => (
      <ToggleGroup
        aria-label="View"
        items={items}
        value={value()}
        onValueChange={setValue}
        allowEmpty={false}
      />
    ))
    flush()
    const list = h.getByRole('button', { name: 'List' }),
      board = h.getByRole('button', { name: 'Board' })
    expect(list.getAttribute('tabindex')).toBe('0')
    expect(board.getAttribute('tabindex')).toBe('-1')
    list.focus()
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(board)
    expect(value()).toBe('list')
    fireEvent.click(board)
    flush()
    expect(value()).toBe('board')
    expect(h.getByRole('button', { name: 'Board' })).toBe(board)
    expect(document.activeElement).toBe(board)
    fireEvent.click(board)
    flush()
    expect(value()).toBe('board')
    fireEvent.keyDown(board, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(list)
    fireEvent.keyDown(list, { key: 'End' })
    flush()
    expect(document.activeElement).toBe(board)
  })
})
