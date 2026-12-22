import { createMemo, createSignal, type Accessor } from 'solid-js'
import {
  chartZoom,
  sameZoomWindow,
  type ChartZoomOptions,
  type ChartZoomValue,
  type ChartZoomWindow,
  type ZoomNavigation,
} from './zoom'

export type CreateChartZoomOptions<
  X extends ChartZoomValue,
  Y extends ChartZoomValue,
> = Pick<ChartZoomOptions<X, Y>, 'axes' | 'maxZoom' | 'projection'> & {
  extent: ChartZoomWindow<X, Y> | Accessor<ChartZoomWindow<X, Y>>
}

/** Own an accepted chart window and the commands for its mounted control. */
export function createChartZoom<
  X extends ChartZoomValue = never,
  Y extends ChartZoomValue = never,
>(options: CreateChartZoomOptions<X, Y>) {
  const extent = () =>
    typeof options.extent === 'function' ? options.extent() : options.extent
  const [accepted, setAccepted] = createSignal<ChartZoomWindow<X, Y>>()
  const window = createMemo(() => {
    const full = extent()
    const current = accepted()
    return current ? { ...full, ...current } : full
  })
  let navigation: ZoomNavigation<X, Y> | undefined
  const setWindow = (value: ChartZoomWindow<X, Y>) => {
    setAccepted(navigation?.constrain(value) ?? value)
  }
  const reset = () => {
    const current = window()
    const full = extent()
    if (options.axes === 'x' && current.y)
      setAccepted({ x: full.x, y: current.y })
    else if (options.axes === 'y' && current.x)
      setAccepted({ x: current.x, y: full.y })
    else setAccepted(undefined)
  }
  const isZoomed = () => {
    const current = window()
    const full = extent()
    if (options.axes === 'x')
      return !sameZoomWindow({ x: current.x }, { x: full.x })
    if (options.axes === 'y')
      return !sameZoomWindow({ y: current.y }, { y: full.y })
    return !sameZoomWindow(current, full)
  }
  const navigationRef = (value: ZoomNavigation<X, Y> | undefined) => {
    navigation = value
  }
  const control = (
    overrides: Partial<
      Pick<
        ChartZoomOptions<X, Y>,
        'id' | 'mode' | 'onSelect' | 'format' | 'selection' | 'handles'
      >
    > = {},
  ) => {
    const controlOptions = {
      ...overrides,
      axes: options.axes,
      projection: options.projection,
      maxZoom: options.maxZoom,
      extent: extent(),
      window: window(),
      onWindowChange: setAccepted,
      navigationRef,
    }
    return chartZoom(controlOptions)
  }
  return {
    window,
    setWindow,
    zoomIn: () => navigation?.zoom(1.25),
    zoomOut: () => navigation?.zoom(0.8),
    reset,
    isZoomed,
    control,
  }
}
