import { createCanvasChartRenderer } from '../vendor/charts/charts-core/src/canvas'
import type { UniversalChartRenderer } from '../vendor/charts/charts-core/src/dom-types'
import type {
  ChartScene,
  ChartValue,
  RenderChartOptions,
} from '../vendor/charts/charts-core/src/types'

/** Opt-in Canvas renderer. Paint is resolved inside the chart's theme scope. */
export const canvasRenderer: UniversalChartRenderer = {
  id: 'canvas',
  prerender<T, X extends ChartValue, Y extends ChartValue>(
    scene: ChartScene<T, X, Y>,
    options: RenderChartOptions,
  ) {
    return createCanvasChartRenderer<T, X, Y>().prerender(scene, options)
  },
  mount<T, X extends ChartValue, Y extends ChartValue>(
    container: HTMLElement,
    requestRender: (force?: boolean) => void,
  ) {
    const surface = createCanvasChartRenderer<T, X, Y>().mount(
      container,
      requestRender,
    )
    const Observer = container.ownerDocument.defaultView?.MutationObserver
    // The engine already observes inline style, class and media-query changes.
    // Theme uses data-ui attributes to select its preset, scheme and palette.
    const observer =
      Observer &&
      new Observer((records) => {
        if (
          records.some((record) => record.attributeName?.startsWith('data-ui-'))
        )
          requestRender(true)
      })
    let ancestor: HTMLElement | null = container
    while (ancestor && observer) {
      observer.observe(ancestor, { attributes: true })
      ancestor = ancestor.parentElement
    }
    return {
      ...surface,
      renderer: canvasRenderer,
      destroy() {
        observer?.disconnect()
        surface.destroy()
      },
    }
  },
}
