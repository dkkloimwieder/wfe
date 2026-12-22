import type {
  ChartContinuousValue,
  ChartControl,
  ChartControlContext,
  ChartHostControl,
  ResolvedScale,
} from '../vendor/charts/charts-core/src/types'
import { clamp } from '../vendor/kobalte/utils/src/number'
import { zoomHostExtension } from './zoom-host'

export type ChartZoomValue = ChartContinuousValue
export type ChartZoomRange<V extends ChartZoomValue = ChartZoomValue> =
  readonly [V, V]
export interface ChartZoomWindow<
  X extends ChartZoomValue = ChartZoomValue,
  Y extends ChartZoomValue = ChartZoomValue,
> {
  x?: ChartZoomRange<X>
  y?: ChartZoomRange<Y>
}
export type ChartZoomAxes = 'x' | 'y' | 'both'

export interface ChartZoomOptions<
  X extends ChartZoomValue = ChartZoomValue,
  Y extends ChartZoomValue = ChartZoomValue,
> {
  id?: string
  axes?: ChartZoomAxes
  /** Use a normalized projected plot window when a chart has no Cartesian scales. */
  projection?: boolean
  extent: ChartZoomWindow<X, Y>
  window: ChartZoomWindow<X, Y>
  onWindowChange: (window: ChartZoomWindow<X, Y>) => void
  maxZoom?: number
  mode?: 'pan' | 'select'
  onSelect?: (selection: ChartZoomWindow<X, Y>) => void
  /** An accepted horizontal range, for example in an overview chart. */
  selection?: ChartZoomWindow<X, Y>
  /** Show keyboard-accessible start and end handles for an x selection. */
  handles?: boolean
  format?: (value: ChartZoomValue) => string
}

export interface ZoomNavigation<
  X extends ChartZoomValue,
  Y extends ChartZoomValue,
> {
  zoom: (factor: number) => void
  constrain: (window: ChartZoomWindow<X, Y>) => ChartZoomWindow<X, Y>
}

type HostOptions<
  X extends ChartZoomValue,
  Y extends ChartZoomValue,
> = ChartZoomOptions<X, Y> & {
  navigationRef?: (navigation: ZoomNavigation<X, Y> | undefined) => void
}

export type ZoomCoordinate = 'x' | 'y'
export interface ZoomAxis {
  scale: ResolvedScale & { invert: NonNullable<ResolvedScale['invert']> }
  extent: ChartZoomRange
  window: ChartZoomRange
  pixels: readonly [number, number]
}
export interface ZoomFrame extends ChartHostControl {
  options: HostOptions<ChartZoomValue, ChartZoomValue>
  axes: Partial<Record<ZoomCoordinate, ZoomAxis>>
  bounds: ChartControlContext['chart']
  maxZoom: number
}

export const zoomCoordinates = ['x', 'y'] as const

/** A controlled, scale-bound chart zoom and selection interaction. */
export function chartZoom<
  X extends ChartZoomValue = never,
  Y extends ChartZoomValue = never,
>(options: ChartZoomOptions<X, Y>): ChartControl<X, Y> {
  const id = options.id?.trim() ?? 'chart-zoom'
  if (!id) throw new TypeError('Chart zoom id cannot be empty')
  const maxZoom = options.maxZoom ?? 1000
  if (!Number.isFinite(maxZoom) || maxZoom < 1)
    throw new RangeError('Chart zoom maximum must be finite and at least 1')

  return {
    id,
    resolve(context) {
      const axes: ZoomFrame['axes'] = {}
      for (const coordinate of zoomCoordinates) {
        const extent = options.extent[coordinate]
        if (
          options.axes &&
          options.axes !== 'both' &&
          options.axes !== coordinate
        )
          continue
        if (!extent) {
          if (options.axes)
            throw new TypeError(`Chart zoom requires a ${coordinate} extent`)
          continue
        }
        const window = options.window[coordinate] ?? extent
        const start = context.chart[coordinate]
        const size =
          coordinate === 'x' ? context.chart.width : context.chart.height
        const span = +window[1] - +window[0]
        const scale = options.projection
          ? {
              id: coordinate,
              type: 'projection',
              domain: extent,
              map: (value: unknown) =>
                start + ((Number(value) - +window[0]) / span) * size,
              invert: (pixel: number) =>
                +window[0] + ((pixel - start) / size) * span,
              ticks: [],
              bandwidth: 0,
            }
          : context.scales[coordinate]
        if (!scale?.invert)
          throw new TypeError(
            `Chart zoom requires an invertible ${coordinate} scale`,
          )
        const temporal = extent[0] instanceof Date
        if (
          ![...extent, ...window].every(
            (value) =>
              (typeof value === 'number' || value instanceof Date) &&
              Number.isFinite(+value) &&
              value instanceof Date === temporal,
          ) ||
          +extent[0] === +extent[1] ||
          +window[0] === +window[1]
        ) {
          throw new RangeError(
            'Chart zoom requires distinct finite endpoints of the same type',
          )
        }
        axes[coordinate] = {
          scale: scale as ZoomAxis['scale'],
          extent,
          window,
          pixels: [start, start + size],
        }
      }
      const frame: ZoomFrame = {
        key: id,
        extension: zoomHostExtension,
        options: options as unknown as ZoomFrame['options'],
        axes,
        bounds: context.chart,
        maxZoom,
      }
      return { controls: [frame] }
    },
  }
}

export function sameZoomWindow(left: ChartZoomWindow, right: ChartZoomWindow) {
  return zoomCoordinates.every((coordinate) => {
    const a = left[coordinate]
    const b = right[coordinate]
    return a === b || (!!a && !!b && +a[0] === +b[0] && +a[1] === +b[1])
  })
}

export function frameWindow(frame: ZoomFrame): ChartZoomWindow {
  return {
    ...frame.options.window,
    ...(frame.axes.x ? { x: frame.axes.x.window } : {}),
    ...(frame.axes.y ? { y: frame.axes.y.window } : {}),
  }
}

export function isFrameZoomed(frame: ZoomFrame) {
  return zoomCoordinates.some((coordinate) => {
    const axis = frame.axes[coordinate]
    return (
      axis &&
      (+axis.extent[0] !== +axis.window[0] ||
        +axis.extent[1] !== +axis.window[1])
    )
  })
}

/** Convert back from scene pixels, respecting the full semantic extent and zoom limit. */
export function constrainPixels(
  axis: ZoomAxis,
  first: number,
  second: number,
  maxZoom: number,
): ChartZoomRange {
  const start = axis.scale.map(axis.extent[0])
  const end = axis.scale.map(axis.extent[1])
  const low = Math.min(start, end)
  const high = Math.max(start, end)
  const full = high - low
  if (
    !Number.isFinite(full) ||
    full <= 0 ||
    !Number.isFinite(first) ||
    !Number.isFinite(second)
  )
    return axis.window
  const span = Math.min(
    full,
    Math.max(full / maxZoom, Math.abs(second - first)),
  )
  const center = (first + second) / 2
  const left = Math.max(low, Math.min(high - span, center - span / 2))
  const right = left + span
  const tolerance = full * 1e-12
  const value = (pixel: number) => {
    if (Math.abs(pixel - start) <= tolerance) return axis.extent[0]
    if (Math.abs(pixel - end) <= tolerance) return axis.extent[1]
    return axis.scale.invert(pixel) as ChartZoomValue
  }
  const result: ChartZoomRange =
    start <= end ? [value(left), value(right)] : [value(right), value(left)]
  return result.every((endpoint) => Number.isFinite(+endpoint)) &&
    +result[0] !== +result[1]
    ? result
    : axis.window
}

export interface ZoomPoint {
  x: number
  y: number
}

/** Transform an accepted data window using the resolved scale's pixel space. */
export function transformWindow(
  frame: ZoomFrame,
  window: ChartZoomWindow,
  origin: ZoomPoint,
  target: ZoomPoint,
  factor: number,
): ChartZoomWindow {
  const next = { ...window }
  for (const coordinate of zoomCoordinates) {
    const axis = frame.axes[coordinate]
    const range = window[coordinate]
    if (!axis || !range) continue
    const first = axis.scale.map(range[0])
    const second = axis.scale.map(range[1])
    const span = Math.abs(second - first)
    const full = Math.abs(
      axis.scale.map(axis.extent[1]) - axis.scale.map(axis.extent[0]),
    )
    if (!(span > 0) || !(full > 0) || !Number.isFinite(full)) continue
    // Restrict the factor before transforming around the pointer. At the zoom
    // limit, further wheel input keeps the current anchor in place.
    const effective = clamp(factor, span / full, (span / full) * frame.maxZoom)
    const transform = (pixel: number) =>
      origin[coordinate] + (pixel - target[coordinate]) / effective
    next[coordinate] = constrainPixels(
      axis,
      transform(first),
      transform(second),
      frame.maxZoom,
    )
  }
  return next
}
