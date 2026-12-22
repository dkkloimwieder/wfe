import { portalMount } from '../internal/portalMount'
import { portal } from '../vendor/charts/charts-core/src/tooltip-portal'
import type { ChartTooltipPortalExtension } from '../vendor/charts/charts-core/src/dom-types'

/** Keep fallback tooltips in the same UI scope as the chart. */
export const tooltipPortal: ChartTooltipPortalExtension = {
  id: 'ui-tooltip-portal',
  create(context, options) {
    context.element.dataset.ui = ''
    context.element.dataset.uiChartTooltip = ''
    const withMount = (value: typeof options) => ({
      ...value,
      mount:
        value.mount ??
        portalMount(context.container) ??
        context.container.parentElement ??
        undefined,
    })
    const instance = portal.create(context, withMount(options))
    let latest: Parameters<typeof instance.position>[0] | undefined
    return {
      ...instance,
      position(next) {
        latest = next
        // Solid renders the body in a microtask after this call. Place the
        // tooltip again with its real size before the browser paints.
        queueMicrotask(() => {
          if (latest === next) instance.position(next)
        })
        return instance.position(next)
      },
      hide() {
        latest = undefined
        instance.hide()
      },
      destroy() {
        latest = undefined
        instance.destroy()
      },
      update(next) {
        instance.update(withMount(next))
      },
    }
  },
}
