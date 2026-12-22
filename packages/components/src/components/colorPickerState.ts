import {
  createContext,
  createMemo,
  createSignal,
  onFlush,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import { FieldContext } from '../internal/fieldContext'
import type { ControlDecorationProps } from '../internal/controlDecoration'
import {
  colorName,
  formats,
  initialFormat,
  mapGamut,
  parseColor,
  sameColor,
  toHsv,
  writeColor,
  type Color,
  type ColorFormat,
  type ColorGamut,
  type Hsv,
} from '../internal/color'
import type { NumberInputMessages } from './inputMessages'

export type ColorPickerDetails = {
  reason: 'drag' | 'key' | 'input' | 'preset' | 'eyedropper' | 'format'
  event?: Event
}
const labels = {
  area: 'Color area',
  saturation: 'Saturation',
  brightness: 'Brightness',
  lightness: 'Lightness',
  chroma: 'Chroma',
  hue: 'Hue',
  alpha: 'Opacity',
  redChannel: 'Red',
  greenChannel: 'Green',
  blueChannel: 'Blue',
  eyedropper: 'Pick a screen color',
  eyedropperError: 'Could not pick a screen color.',
  format: 'Color format',
  hex: 'Hex',
  rgb: 'RGB',
  hsl: 'HSL',
  oklch: 'OKLCH',
  input: 'Color value',
  presets: 'Preset colors',
  invalid: 'Enter a valid CSS color.',
}
export type ColorPickerMessages = Partial<
  typeof labels & {
    open: string
    title: string
    colorName: (value: string) => string
    areaValueText: (
      horizontal: string,
      vertical: string,
      name: string,
    ) => string
    numberInput: Partial<NumberInputMessages>
  }
>
export type ColorPickerProps = ControlDecorationProps & {
  label: string
  value: string
  format?: ColorFormat
  formats?: readonly ColorFormat[]
  onFormatChange?: (format: ColorFormat) => void
  alpha?: boolean
  gamut?: ColorGamut
  channelInputs?: boolean
  presets?: readonly (string | { value: string; label: string })[]
  onValueChange: (value: string, details: ColorPickerDetails) => void
  onValueCommit?: (value: string, details: ColorPickerDetails) => void
  id?: string
  name?: string
  form?: string
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  'aria-describedby'?: string
  messages?: ColorPickerMessages
}

type Request = { before: string; value: string; details: ColorPickerDetails }
type Memory = { value: string; hsv: Hsv; okHue: number }
export function createColorPickerState(props: ColorPickerProps) {
  const field = useContext(FieldContext)
  let host: HTMLElement | undefined
  const [fieldsetDisabled, setFieldsetDisabled] = createSignal(false)
  onSettled(() => {
    if (!host) return
    const groups: HTMLFieldSetElement[] = []
    for (
      let group = host.closest('fieldset');
      group;
      group = group.parentElement?.closest('fieldset') ?? null
    ) {
      if (!group.querySelector(':scope > legend')?.contains(host))
        groups.push(group)
    }
    if (!groups.length) return
    const sync = () =>
      setFieldsetDisabled(groups.some((group) => group.disabled))
    sync()
    const observer = new MutationObserver(sync)
    for (const group of groups)
      observer.observe(group, { attributeFilter: ['disabled'] })
    return () => observer.disconnect()
  })
  const disabled = () =>
    fieldsetDisabled() || (props.disabled ?? field?.disabled())
  const readonly = () => props.readonly ?? field?.readonly()
  const locked = () => Boolean(disabled() || readonly())
  const gamut = () => props.gamut ?? 'srgb'
  const effective = (color: Color) =>
    props.alpha === false ? { ...color, alpha: 1 } : color
  const color = createMemo(() => {
    const parsed = parseColor(props.value)
    if (!parsed)
      throw new RangeError('ColorPicker value requires a valid CSS color')
    return effective(parsed)
  })
  const choices = createMemo(() =>
    props.formats?.length ? [...new Set(props.formats)] : formats,
  )
  const [localFormat, setLocalFormat] = createSignal(
    untrack(() => initialFormat(props.value)),
  )
  const format = () => {
    const selected = props.format ?? localFormat()
    return choices().includes(selected) ? selected : choices()[0]!
  }
  const text = createMemo(() => writeColor(color(), format()))
  const label = (part: keyof typeof labels) =>
    props.messages?.[part] ?? labels[part]
  const name = (c: Color) =>
    props.messages?.colorName?.(writeColor(c, 'oklch')) ?? colorName(c)
  const [memory, setMemory] = createSignal<Memory | undefined>((previous) => {
    const value = props.value
    return previous?.value === value ? previous : undefined
  })
  const hsv = createMemo(() => memory()?.hsv ?? toHsv(color()))
  const okHue = () => memory()?.okHue ?? color().h
  const hue = createMemo(() => (format() === 'oklch' ? okHue() : hsv().h))
  const [outside, setOutside] = createSignal<{ value: string; point: Color }>()
  const excursion = () =>
    outside()?.value === props.value ? outside()?.point : undefined
  const out = () => (excursion() ? '' : undefined)

  function accepted(request: Request) {
    if (props.value === request.value) return true
    const requested = parseColor(request.value)
    return (
      props.value !== request.before &&
      requested &&
      sameColor(color(), requested)
    )
  }
  function change(
    next: Color,
    details: ColorPickerDetails,
    hints?: { hsv?: Hsv; okHue?: number },
    as = format(),
  ) {
    if (locked()) return
    const candidate = effective(next)
    const mapped =
      details.reason === 'format' ? candidate : mapGamut(candidate, gamut())
    const value = writeColor(mapped, as)
    const request = { before: props.value, value, details }
    const nextHsv = hints?.hsv ?? toHsv(mapped, hsv())
    const nextHue = hints?.okHue ?? (mapped.c < 1e-7 ? okHue() : mapped.h)
    if (details.reason === 'drag')
      setOutside(mapped !== candidate ? { value, point: candidate } : undefined)
    props.onValueChange(value, details)
    onFlush(() => {
      if (accepted(request))
        setMemory({ value: props.value, hsv: nextHsv, okHue: nextHue })
    })
    return request
  }
  function commit(request: Request | undefined, event?: Event) {
    if (!request) return
    onFlush(() => {
      if (!locked() && accepted(request))
        props.onValueCommit?.(request.value, {
          ...request.details,
          event: event ?? request.details.event,
        })
    })
  }
  function pick(
    next: Color,
    reason: ColorPickerDetails['reason'],
    event: Event,
  ) {
    commit(change(next, { reason, event }))
  }
  function chooseFormat(next: ColorFormat, event: Event) {
    if (locked() || format() === next) return
    if (props.format === undefined) setLocalFormat(next)
    props.onFormatChange?.(next)
    commit(change(color(), { reason: 'format', event }, undefined, next))
  }
  const areaValueText = (x: string, y: string) => {
    const description = name(color())
    return (
      props.messages?.areaValueText?.(x, y, description) ??
      `${x}, ${y}, ${description}`
    )
  }
  return {
    props,
    bindHost: (node: HTMLElement) => {
      host = node
    },
    color,
    effective,
    gamut,
    format,
    choices,
    text,
    label,
    name,
    areaValueText,
    hsv,
    okHue,
    hue,
    disabled,
    readonly,
    locked,
    invalid: () => props.invalid ?? field?.invalid(),
    excursion,
    out,
    clearExcursion: () => setOutside(undefined),
    change,
    commit,
    pick,
    chooseFormat,
  }
}
export type ColorPickerState = ReturnType<typeof createColorPickerState>
export const PopupColorState = createContext<ColorPickerState | null>(null)
