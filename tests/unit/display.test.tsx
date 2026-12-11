import { render, fireEvent } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { expect, test, describe } from 'vitest'
import {
  InlineAlert,
  Progress,
  Spinner,
  Icon,
  type IconName,
  StatusTile,
  type StatusTileState,
  type ValueFormat,
  ValueDisplay,
  formatDisplayValue,
  isValueFormat,
} from '@wfe/components'
import { Avatar } from '@wfe/components/avatar'

test('display controls announce only named status and bounded progress', () => {
  const [announce, setAnnounce] = createSignal<'off' | 'assertive'>('off')
  const h = render(() => (
    <>
      <Progress aria-label="Export progress" max={50} value={200} />
      <Spinner aria-label="Loading records" />
      <InlineAlert announce={announce()}>Export failed</InlineAlert>
    </>
  ))
  const progress = h.getByRole<HTMLProgressElement>('progressbar', {
    name: 'Export progress',
  })
  expect(progress.value).toBe(50)
  expect(h.getByRole('img', { name: 'Loading records' })).toBeTruthy()
  expect(h.queryByRole('alert')).toBeNull()
  setAnnounce('assertive')
  flush()
  expect(h.getByRole('alert').textContent).toBe('Export failed')
})

test('shows initials during loading and after errors and keeps the image for the same source', () => {
  const view = render(() => {
    const [src, setSrc] = createSignal('/portrait.png')
    const [name, setName] = createSignal('Ada Lovelace')
    return (
      <>
        <Avatar name={name()} src={src()} />
        <button onClick={() => setName('Ada Byron')}>Rename</button>
        <button onClick={() => setSrc('/other.png')}>Change photo</button>
      </>
    )
  })
  const avatar = view.getByRole('img', { name: 'Ada Lovelace' })
  const image = avatar.querySelector('img')!
  const fallback = avatar.querySelector('.ui-avatar-fallback')!
  expect(image.hasAttribute('data-loaded')).toBe(false)
  expect(fallback.textContent).toBe('AL')
  expect(fallback.hasAttribute('hidden')).toBe(false)
  fireEvent.load(image)
  flush()
  expect(image.hasAttribute('data-loaded')).toBe(true)
  expect(fallback.hasAttribute('hidden')).toBe(true)
  fireEvent.click(view.getByRole('button', { name: 'Rename' }))
  flush()
  expect(view.getByRole('img', { name: 'Ada Byron' })).toBe(avatar)
  expect(avatar.querySelector('img')).toBe(image)
  fireEvent.error(image)
  flush()
  expect(image.hasAttribute('data-loaded')).toBe(false)
  expect(fallback.hasAttribute('hidden')).toBe(false)
  expect(fallback.textContent).toBe('AB')
  fireEvent.click(view.getByRole('button', { name: 'Change photo' }))
  flush()
  const replacement = avatar.querySelector('img')!
  expect(replacement).not.toBe(image)
  expect(replacement.hasAttribute('data-loaded')).toBe(false)
  fireEvent.load(image)
  flush()
  expect(replacement.hasAttribute('data-loaded')).toBe(false)
  view.unmount()
  fireEvent.load(replacement)
  flush()
  expect(replacement.hasAttribute('data-loaded')).toBe(false)
})

test('Icon updates its glyph and stays hidden from assistive technology', () => {
  const [name, setName] = createSignal<IconName>('check')
  const h = render(() => <Icon name={name()} />)
  const svg = h.container.querySelector('svg')!
  const path = svg.querySelector('path')!.getAttribute('d')
  expect(svg.getAttribute('aria-hidden')).toBe('true')
  setName('minus')
  flush()
  expect(h.container.querySelector('svg')).toBe(svg)
  expect(svg.querySelector('path')!.getAttribute('d')).not.toBe(path)
})

describe('status tile', () => {
  async function settle() {
    flush()
    await Promise.resolve()
    flush()
  }

  test('controlled values, labels, state, detail and format preserve the tile node', async () => {
    const [label, setLabel] = createSignal('Capacity')
    const [value, setValue] = createSignal<unknown>(1200)
    const [state, setState] = createSignal<StatusTileState>('unknown')
    const [detail, setDetail] = createSignal<string | undefined>()
    const [format, setFormat] = createSignal<ValueFormat | undefined>(
      'number-grouped',
    )
    const h = render(() => (
      <StatusTile
        label={label()}
        value={value()}
        state={state()}
        detail={detail()}
        format={format()}
      />
    ))
    const tile = h.getByRole('group', { name: 'Capacity' })
    expect(h.getByText('1,200')).toBeTruthy()
    setLabel('Ready')
    setState('ok')
    setDetail('Current records')
    setValue(1500)
    await settle()
    expect(h.getByRole('group', { name: 'Ready' })).toBe(tile)
    expect(h.getByText('1,500')).toBeTruthy()
    expect(h.getByText('OK')).toBeTruthy()
    setFormat('boolean-symbol')
    setValue(false)
    await settle()
    expect(h.getByRole('img', { name: 'No' })).toBeTruthy()
    expect(h.getByText('OK')).toBeTruthy()
    setFormat(undefined)
    setValue('Plain value')
    setDetail(undefined)
    await settle()
    expect(h.getByText('Plain value')).toBeTruthy()
    expect(h.container.querySelector('.ui-status-tile-detail')).toBeNull()
  })
})

test('currency follows locale and code through the shared formatter', () => {
  const [locale, setLocale] = createSignal('en-US')
  const [currency, setCurrency] = createSignal('USD')
  const h = render(() => (
    <ValueDisplay
      value={1249.5}
      format="currency"
      currency={currency()}
      locale={locale()}
    />
  ))
  expect(isValueFormat('currency')).toBe(true)
  expect(h.container.textContent).toBe('$1,249.50')
  setCurrency('EUR')
  setLocale('de-DE')
  flush()
  expect(h.container.textContent).toBe('1.249,50\u00a0€')
  expect(formatDisplayValue(-420, 'currency', { currency: 'JPY' })).toBe(
    '-¥420',
  )
  expect(formatDisplayValue(1249.5, 'currency')).toBe('1249.5')
  expect(formatDisplayValue(null, 'currency', { currency: 'USD' })).toBe('')
  expect(formatDisplayValue('pending', 'currency', { currency: 'USD' })).toBe(
    'pending',
  )
})
