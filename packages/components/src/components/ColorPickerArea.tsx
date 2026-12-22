import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
} from 'solid-js'
import {
  chromaRange,
  clamp,
  fromHsv,
  inRange,
  linearRgb,
  pixelChannel,
  round,
  type ColorGamut,
} from '../internal/color'
import { getElementDirection } from '../internal/locale'
import type { ColorPickerState } from './colorPickerState'

function paint(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  hue: number,
  gamut: ColorGamut,
) {
  if (!width || !height) return
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { colorSpace: 'display-p3' })
  if (!context) return
  const space = context.getContextAttributes?.().colorSpace ?? 'srgb'
  const image = context.createImageData(width, height, { colorSpace: space })
  const sample = { h: hue, l: 0, c: 0, alpha: 1 }
  for (let y = 0; y < height; y++) {
    sample.l = 1 - y / Math.max(1, height - 1)
    for (let x = 0; x < width; x++) {
      sample.c = (x * chromaRange) / Math.max(1, width - 1)
      const rgb = linearRgb(sample, space === 'display-p3')
      if (
        gamut &&
        !inRange(
          (gamut === 'p3') === (space === 'display-p3')
            ? rgb
            : linearRgb(sample, gamut === 'p3'),
        )
      )
        continue
      const i = (y * width + x) * 4
      image.data[i] = pixelChannel(rgb[0])
      image.data[i + 1] = pixelChannel(rgb[1])
      image.data[i + 2] = pixelChannel(rgb[2])
      image.data[i + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
}

function ColorAreaCanvas(props: { state: ColorPickerState }) {
  let canvas!: HTMLCanvasElement
  const [size, setSize] = createSignal<[number, number]>([0, 0], {
    equals: (a, b) => a[0] === b[0] && a[1] === b[1],
  })
  onSettled(() => {
    const view = canvas.ownerDocument.defaultView!
    let resolution: MediaQueryList | undefined
    function measure() {
      const rect = canvas.getBoundingClientRect()
      setSize([
        Math.round(rect.width * view.devicePixelRatio),
        Math.round(rect.height * view.devicePixelRatio),
      ])
    }
    function watchRatio() {
      resolution?.removeEventListener('change', watchRatio)
      resolution = view.matchMedia?.(
        `(resolution: ${view.devicePixelRatio}dppx)`,
      )
      resolution?.addEventListener('change', watchRatio)
      measure()
    }
    watchRatio()
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(measure)
    observer?.observe(canvas)
    view.addEventListener('resize', measure)
    return () => {
      resolution?.removeEventListener('change', watchRatio)
      view.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  })
  const paintHue = createMemo(() => round(props.state.hue()))
  createEffect(
    () => [size(), paintHue(), props.state.gamut()] as const,
    ([[w, h], hue, gamut]) => paint(canvas, w, h, hue, gamut),
  )
  return (
    <canvas
      ref={(node) => {
        canvas = node
      }}
      aria-hidden="true"
      data-out-of-gamut={props.state.out()}
    />
  )
}

export function ColorPickerArea(props: { state: ColorPickerState }) {
  const s = props.state
  const perceptual = () => s.format() === 'oklch'
  const point = () => s.excursion() ?? s.color()
  const x = () => (perceptual() ? point().c / chromaRange : s.hsv().s)
  const y = () => (perceptual() ? point().l : s.hsv().v)
  const xLabel = () =>
    perceptual() ? s.label('chroma') : s.label('saturation')
  const yLabel = () =>
    perceptual() ? s.label('lightness') : s.label('brightness')
  let pointer: number | undefined
  let pending: ReturnType<typeof s.change>
  function move(
    horizontal: number,
    vertical: number,
    event: PointerEvent | KeyboardEvent,
  ) {
    const reason = event.type === 'keydown' ? 'key' : 'drag'
    const h = s.hue()
    const hsv = { h, s: clamp(horizontal), v: clamp(vertical) }
    const color = perceptual()
      ? { ...s.color(), l: hsv.v, c: hsv.s * chromaRange, h }
      : fromHsv(hsv, s.color().alpha)
    pending = s.change(
      color,
      { reason, event },
      perceptual() ? { okHue: h } : { hsv },
    )
  }
  function position(event: PointerEvent & { currentTarget: HTMLElement }) {
    const node = event.currentTarget
    const rect = node.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const fraction = (event.clientX - rect.left) / rect.width
    move(
      getElementDirection(node) === 'rtl' ? 1 - fraction : fraction,
      1 - (event.clientY - rect.top) / rect.height,
      event,
    )
  }
  function finish(event?: Event) {
    if (event) s.commit(pending, event)
    pending = undefined
    pointer = undefined
    s.clearExcursion()
  }
  onSettled(() => () => s.clearExcursion())
  return (
    <div
      class="ui-color-area"
      role="slider"
      data-slot="color-picker-area"
      data-space={perceptual() ? 'oklch' : 'hsv'}
      data-out-of-gamut={s.out()}
      tabindex={s.disabled() ? -1 : 0}
      aria-label={s.label('area')}
      aria-disabled={s.disabled() ? 'true' : undefined}
      aria-readonly={s.readonly() ? 'true' : undefined}
      aria-valuemin={0}
      aria-valuemax={perceptual() ? chromaRange : 100}
      aria-valuenow={perceptual() ? round(point().c, 4) : round(x() * 100, 1)}
      aria-valuetext={s.areaValueText(
        `${xLabel()} ${perceptual() ? round(point().c, 3) : round(x() * 100, 1) + '%'}`,
        `${yLabel()} ${round(y() * 100, 1)}%`,
      )}
      style={{ '--ui-color-hue': `hsl(${s.hue()} 100% 50%)` }}
      onPointerDown={(event) => {
        if (
          s.locked() ||
          event.button !== 0 ||
          event.isPrimary === false ||
          pointer !== undefined
        )
          return
        event.preventDefault()
        finish(event)
        event.currentTarget.focus()
        pointer = event.pointerId
        event.currentTarget.setPointerCapture?.(pointer)
        position(event)
      }}
      onPointerMove={(event) => {
        if (pointer !== undefined && pointer === event.pointerId && !s.locked())
          position(event)
      }}
      onPointerUp={(event) => {
        if (pointer !== event.pointerId) return
        finish(event)
        if (event.currentTarget.hasPointerCapture?.(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId)
      }}
      onPointerCancel={(event) => {
        if (pointer === event.pointerId) finish()
      }}
      onLostPointerCapture={(event) => {
        if (pointer === event.pointerId) finish()
      }}
      onKeyDown={(event) => {
        if (
          s.locked() ||
          pointer !== undefined ||
          event.isComposing ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey
        )
          return
        const step = event.shiftKey ? 0.1 : 0.01
        const across =
          getElementDirection(event.currentTarget) === 'rtl' ? -step : step
        let horizontal = x()
        let vertical = y()
        switch (event.key) {
          case 'ArrowRight':
            horizontal += across
            break
          case 'ArrowLeft':
            horizontal -= across
            break
          case 'ArrowUp':
            vertical += step
            break
          case 'ArrowDown':
            vertical -= step
            break
          case 'PageUp':
            vertical += 0.1
            break
          case 'PageDown':
            vertical -= 0.1
            break
          case 'Home':
            horizontal = 0
            break
          case 'End':
            horizontal = 1
            break
          default:
            return
        }
        event.preventDefault()
        move(horizontal, vertical, event)
      }}
      onKeyUp={(event) => {
        if (pointer === undefined && /^(Arrow|Page|Home$|End$)/.test(event.key))
          finish(event)
      }}
      onBlur={(event) => {
        if (pointer === undefined) finish(event)
      }}
    >
      <Show when={perceptual()}>
        <ColorAreaCanvas state={s} />
      </Show>
      <span
        class="ui-color-area-thumb"
        data-out-of-gamut={s.out()}
        style={{
          'inset-inline-start': `${clamp(x()) * 100}%`,
          top: `${(1 - clamp(y())) * 100}%`,
        }}
      />
    </div>
  )
}
