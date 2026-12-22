import { For, createMemo, createSignal } from 'solid-js'
import { NumberInput } from './NumberInput'
import {
  chromaRange,
  fromHsv,
  fromRgb,
  hslToHsv,
  mapGamut,
  rgbChannels,
  round,
  toHsl,
} from '../internal/color'
import type { ColorPickerDetails, ColorPickerState } from './colorPickerState'

const channels = {
  redChannel: { max: 255, step: 1, unit: '' },
  greenChannel: { max: 255, step: 1, unit: '' },
  blueChannel: { max: 255, step: 1, unit: '' },
  hue: { max: 360, step: 1, unit: '°' },
  saturation: { max: 100, step: 1, unit: '%' },
  lightness: { max: 100, step: 1, unit: '%' },
  chroma: { max: chromaRange, step: 0.001, unit: '' },
  alpha: { max: 100, step: 1, unit: '%' },
}
type Channel = keyof typeof channels
const rgbKeys = ['redChannel', 'greenChannel', 'blueChannel'] as const
const group: Record<'rgb' | 'hsl' | 'oklch', readonly Channel[]> = {
  rgb: rgbKeys,
  hsl: ['hue', 'saturation', 'lightness'],
  oklch: ['lightness', 'chroma', 'hue'],
}

function ChannelInput(props: { state: ColorPickerState; channel: Channel }) {
  const s = props.state
  const key = props.channel
  const perceptual = () => s.format() === 'oklch'
  const unit = () =>
    key === 'lightness' && perceptual() ? '' : channels[key].unit
  const max = () =>
    key === 'lightness' && perceptual() ? 1 : channels[key].max
  const step = () =>
    key === 'lightness' && perceptual() ? 0.01 : channels[key].step
  const rgb = createMemo(() => rgbChannels(mapGamut(s.color(), 'srgb')))
  const hsl = createMemo(() => toHsl(s.hsv()))
  const value = createMemo(() => {
    switch (key) {
      case 'alpha':
        return round(s.color().alpha * 100, 2)
      case 'chroma':
        return round(s.color().c, 4)
      case 'hue':
        return round(s.hue(), 2)
      case 'saturation':
        return round(hsl()[1] * 100, 2)
      case 'lightness':
        return perceptual() ? round(s.color().l, 4) : round(hsl()[2] * 100, 2)
      default:
        return Math.round(rgb()[rgbKeys.indexOf(key)]! * 255)
    }
  })
  const [draft, setDraft] = createSignal(value)
  let dirty = false
  let stepEvent: KeyboardEvent | undefined
  let keyRequest: ReturnType<typeof s.change>
  function change(n: number, details: ColorPickerDetails) {
    const color = s.color()
    switch (key) {
      case 'alpha':
        return s.change({ ...color, alpha: n / 100 }, details)
      case 'redChannel':
      case 'greenChannel':
      case 'blueChannel': {
        const next = [...rgb()] as [number, number, number]
        next[rgbKeys.indexOf(key)] = n / 255
        return s.change(fromRgb(next, color.alpha), details)
      }
      default: {
        if (perceptual()) {
          const h = key === 'hue' ? n : s.okHue()
          return s.change(
            {
              ...color,
              h,
              c: key === 'chroma' ? n : color.c,
              l: key === 'lightness' ? n : color.l,
            },
            details,
            { okHue: h },
          )
        }
        const [h, sat, l] = hsl()
        const hsv = hslToHsv(
          key === 'hue' ? n : h,
          key === 'saturation' ? n / 100 : sat,
          key === 'lightness' ? n / 100 : l,
        )
        return s.change(fromHsv(hsv, color.alpha), details, { hsv })
      }
    }
  }
  function finishKey(event: Event) {
    s.commit(keyRequest, event)
    keyRequest = undefined
    stepEvent = undefined
  }
  function finish(event: Event & { currentTarget: HTMLInputElement }) {
    finishKey(event)
    if (dirty && event.currentTarget.validity.valid)
      s.commit(change(draft(), { reason: 'input', event }))
    dirty = false
    setDraft(value())
  }
  return (
    <label class="ui-color-channel">
      <span>
        {s.label(key)}
        {unit() && ` (${unit()})`}
      </span>
      <NumberInput
        aria-label={s.label(key)}
        value={draft()}
        min={0}
        max={max()}
        step={step()}
        allowEmpty={false}
        disabled={s.disabled()}
        readonly={s.readonly()}
        decoration={s.props.decoration}
        messages={s.props.messages?.numberInput}
        data-out-of-gamut={s.out()}
        onValueChange={(n, event) => {
          if (n === undefined) return
          if (stepEvent && event.inputType === 'insertReplacementText') {
            dirty = false
            keyRequest = change(n, { reason: 'key', event: stepEvent })
          } else {
            dirty = true
            setDraft(n)
          }
        }}
        onBlur={finish}
        onKeyUp={(event) => {
          if (event.key === stepEvent?.key) finishKey(event)
        }}
        onKeyDown={(event) => {
          if (event.isComposing) return
          stepEvent = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End)$/.test(
            event.key,
          )
            ? event
            : undefined
          if (event.key === 'Enter') {
            event.preventDefault()
            finish(event)
          }
          if (event.key === 'Escape') {
            dirty = false
            setDraft(value())
          }
        }}
      />
    </label>
  )
}
export function ColorPickerChannels(props: { state: ColorPickerState }) {
  const keys = createMemo(() => {
    const format = props.state.format()
    if (format === 'hex') return []
    return props.state.props.alpha === false
      ? group[format]
      : [...group[format], 'alpha' as const]
  })
  return (
    <div class="ui-color-channels">
      <For each={keys()}>
        {(key) => <ChannelInput state={props.state} channel={key} />}
      </For>
    </div>
  )
}
