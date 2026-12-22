import { expect, test, vi, describe } from 'vitest'
import { fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import {
  Field,
  Label,
  HelpText,
  FieldError,
  ColorPicker,
  ColorPickerPanel,
} from '@wfe/components'
import { NumberInput } from '@wfe/components/number-input'
import {
  DecimalInput,
  type DecimalInputProps,
} from '@wfe/components/decimal-input'

import {
  fromHsv,
  inRange,
  linearRgb,
  mapGamut,
  parseColor,
  sameColor,
  toHsv,
  writeColor,
} from '../../packages/components/src/internal/color'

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

describe('color conversion', () => {
  test.each([
    ['#abc', '#aabbcc'],
    ['#abcd', '#aabbccdd'],
    ['#10203080', '#10203080'],
    ['RGB(100% 0% 0% / 50%)', '#ff000080'],
    ['hsl(.5turn, 100%, 50%)', '#00ffff'],
    ['rebeccapurple', '#663399'],
    ['transparent', '#00000000'],
  ])('%s reads and writes in every format', (input, hex) => {
    const color = parseColor(input)!
    for (const format of ['hex', 'rgb', 'hsl', 'oklch'] as const)
      expect(writeColor(parseColor(writeColor(color, format))!, 'hex')).toBe(
        hex,
      )
  })
  test('keeps the hue of gray and the saturation of black', () => {
    const original = toHsv(parseColor('blue')!)
    const gray = toHsv(parseColor('#888')!, original)
    expect(gray.h).toBeCloseTo(240)
    expect(gray.s).toBe(0)
    const black = toHsv(parseColor('black')!, original)
    expect(writeColor(fromHsv({ ...black, v: 1 }, 1), 'hex')).toBe('#0000ff')
  })
  test('maps chroma to each gamut boundary and preserves wide colors in OKLCH', () => {
    const red = parseColor('color(display-p3 1 0 0 / 0.4)')!
    expect(sameColor(red, parseColor(writeColor(red, 'oklch'))!)).toBe(true)
    expect(inRange(linearRgb(red))).toBe(false)
    expect(mapGamut(red, 'p3')).toBe(red)
    expect(mapGamut(red, false)).toBe(red)
    const mapped = mapGamut(red, 'srgb')
    expect(mapped.c).toBeLessThan(red.c)
    expect(inRange(linearRgb(mapped))).toBe(true)
    expect(mapped.h).toBe(red.h)
    expect(mapped.alpha).toBe(0.4)
    expect(parseColor('rgb(1 2 wrong)')).toBeUndefined()
  })
})

test('popup hue uses the shared slider and updates the field', async () => {
  const [color, setColor] = createSignal('#ff0000')
  const commit = vi.fn()
  const h = render(() => (
    <ColorPicker
      label="Accent"
      value={color()}
      onValueChange={setColor}
      onValueCommit={commit}
    />
  ))
  const trigger = h.getByRole('button', { name: 'Choose Accent color' })
  trigger.focus()
  fireEvent.click(trigger)
  flush()
  const hue = await h.findByRole('slider', { name: 'Hue' })
  fireEvent.keyDown(hue, { key: 'ArrowRight' })
  flush()
  fireEvent.keyUp(hue, { key: 'ArrowRight' })
  flush()
  expect(
    h.getByRole<HTMLInputElement>('textbox', { name: 'Accent' }).value,
  ).toBe('#ff0400')
  await Promise.resolve()
  expect(commit).toHaveBeenCalledExactlyOnceWith(
    '#ff0400',
    expect.objectContaining({ reason: 'key' }),
  )
})

test('area steps, retains hue across gray, and resets it for an external value', async () => {
  const [color, setColor] = createSignal('#0000ff')
  const commit = vi.fn()
  const h = render(() => (
    <ColorPickerPanel
      label="Accent"
      value={color()}
      onValueChange={setColor}
      onValueCommit={commit}
    />
  ))
  const area = h.getByRole('slider', { name: 'Color area' })
  const key = async (key: string, shiftKey = false) => {
    fireEvent.keyDown(area, { key, shiftKey })
    flush()
    fireEvent.keyUp(area, { key })
    flush()
    await Promise.resolve()
  }
  await key('Home')
  expect(color()).toBe('#ffffff')
  await key('End')
  expect(color()).toBe('#0000ff')
  await key('PageDown')
  await key('ArrowLeft', true)
  expect(area.getAttribute('aria-valuetext')).toMatch(
    /Saturation 90%, Brightness 90%/,
  )
  expect(commit).toHaveBeenCalledTimes(4)
  setColor('#808080')
  flush()
  await key('End')
  expect(color()).toBe('#800000')
})

test('a rejected area edit keeps both coordinates and the submitted color', () => {
  const change = vi.fn()
  const h = render(() => (
    <form>
      <ColorPickerPanel
        label="Accent"
        value="blue"
        name="accent"
        onValueChange={change}
      />
    </form>
  ))
  const area = h.getByRole('slider', { name: 'Color area' })
  const valueText = area.getAttribute('aria-valuetext')
  fireEvent.keyDown(area, { key: 'Home' })
  fireEvent.keyUp(area, { key: 'Home' })
  flush()
  expect(change).toHaveBeenCalledWith(
    '#ffffff',
    expect.objectContaining({ reason: 'key' }),
  )
  expect(area.getAttribute('aria-valuetext')).toBe(valueText)
  expect(
    new FormData(h.container.querySelector('form')!).getAll('accent'),
  ).toEqual(['#0000ff'])
})

test('preset selection compares colors and shares one tab stop', async () => {
  const [color, setColor] = createSignal('rgb(0 0 255)')
  const commit = vi.fn()
  const h = render(() => (
    <ColorPickerPanel
      label="Accent"
      value={color()}
      onValueChange={setColor}
      onValueCommit={commit}
      presets={['#00f', { value: 'tomato', label: 'Tomato' }]}
    />
  ))
  const blue = h.getByRole('option', { name: 'vivid blue' })
  const tomato = h.getByRole('option', { name: 'Tomato' })
  expect(blue.getAttribute('aria-selected')).toBe('true')
  blue.focus()
  fireEvent.keyDown(blue, { key: 'ArrowRight' })
  expect(document.activeElement).toBe(tomato)
  expect([blue.tabIndex, tomato.tabIndex]).toEqual([-1, 0])
  fireEvent.click(tomato)
  flush()
  expect(tomato.getAttribute('aria-selected')).toBe('true')
  await Promise.resolve()
  expect(commit).toHaveBeenCalledExactlyOnceWith(
    color(),
    expect.objectContaining({ reason: 'preset' }),
  )
})

test('panel text commits once on Enter and restores invalid text on blur', async () => {
  const [color, setColor] = createSignal('#123456')
  const commit = vi.fn()
  const h = render(() => (
    <ColorPickerPanel
      label="Accent"
      value={color()}
      onValueChange={setColor}
      onValueCommit={commit}
    />
  ))
  const input = h.getByRole<HTMLInputElement>('textbox', {
    name: 'Color value',
  })
  fireEvent.input(input, { target: { value: '#0f08' } })
  flush()
  fireEvent.keyDown(input, { key: 'Enter' })
  flush()
  fireEvent.blur(input)
  expect(color()).toBe('#00ff0088')
  fireEvent.input(input, { target: { value: 'no color' } })
  flush()
  fireEvent.blur(input)
  flush()
  expect(input.value).toBe(color())
  await Promise.resolve()
  expect(commit).toHaveBeenCalledTimes(1)
})

test('an OKLCH drag maps the value immediately and releases the thumb at the gamut edge', async () => {
  const [color, setColor] = createSignal('oklch(0.5 0.05 30)')
  const commit = vi.fn()
  const h = render(() => (
    <ColorPickerPanel
      label="Accent"
      value={color()}
      onValueChange={setColor}
      onValueCommit={commit}
    />
  ))
  const area = h.getByRole('slider', { name: 'Color area' })
  const group = h.getByRole('group', { name: 'Accent' })
  vi.spyOn(area, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  )
  const capture = vi.fn()
  Object.defineProperty(area, 'setPointerCapture', { value: capture })
  const pointer = (type: string, x: number) => {
    const event = new MouseEvent(type, {
      bubbles: true,
      clientX: x,
      clientY: 50,
      button: 0,
    })
    Object.defineProperty(event, 'pointerId', { value: 4 })
    fireEvent(area, event)
    flush()
  }
  pointer('pointerdown', 70)
  pointer('pointermove', 100)
  expect(capture).toHaveBeenCalledWith(4)
  expect(group.hasAttribute('data-out-of-gamut')).toBe(true)
  expect(area.getAttribute('aria-valuenow')).toBe('0.4')
  expect(parseColor(color())!.c).toBeLessThan(0.4)
  expect(commit).not.toHaveBeenCalled()
  pointer('pointerup', 100)
  expect(group.hasAttribute('data-out-of-gamut')).toBe(false)
  expect(Number(area.getAttribute('aria-valuenow'))).toBeCloseTo(
    parseColor(color())!.c,
    3,
  )
  await Promise.resolve()
  expect(commit).toHaveBeenCalledExactlyOnceWith(
    color(),
    expect.objectContaining({ reason: 'drag' }),
  )
})

test('switching format writes the accepted color and opaque mode omits alpha', async () => {
  const [color, setColor] = createSignal('#0f08')
  const commit = vi.fn()
  const format = vi.fn()
  const h = render(() => (
    <ColorPickerPanel
      label="Accent"
      value={color()}
      onValueChange={setColor}
      formats={['hex', 'hsl']}
      alpha={false}
      onValueCommit={commit}
      onFormatChange={format}
    />
  ))
  fireEvent.click(h.getByRole('button', { name: 'HSL' }))
  flush()
  expect(format).toHaveBeenCalledExactlyOnceWith('hsl')
  expect(color()).toBe('hsl(120 100% 50%)')
  expect(h.getAllByRole('spinbutton')).toHaveLength(3)
  expect(h.queryByRole('slider', { name: 'Opacity' })).toBeNull()
  await Promise.resolve()
  expect(commit).toHaveBeenCalledExactlyOnceWith(
    color(),
    expect.objectContaining({ reason: 'format' }),
  )
})
