import { createMemo } from 'solid-js'
import { For, Show } from '@solidjs/web'
import { Button } from '../components/NativeFields'
import { styledClasses, type ClassValue } from '../internal/classes'
import { useLocale } from '../internal/locale'
import { formatChartValue } from './format'
import { chartShape } from './defaults'
import { chartColors, chartTheme } from './theme'
import type { ChartValue } from '../vendor/charts/charts-core/src/types'

export type ChartLegendItem = Readonly<{
  id: string
  label: string
  color: string
  visible?: boolean
  shape?: 'square' | 'line' | 'dot' | 'triangle' | 'diamond'
  lineStyle?: 'solid' | 'dashed' | 'dotted'
  disabled?: boolean
}>
export type ChartLegendProps = {
  label: string
  items: readonly ChartLegendItem[]
  disabled?: boolean
  class?: ClassValue
  mode?: 'static' | 'toggle'
  onVisibilityChange?: (id: string, visible: boolean) => void
  onHighlightChange?: (id: string | null) => void
}

/** Build static swatches in the same order as a chart's categorical color domain. */
export function seriesLegendItems(
  domain: readonly string[],
  shape: ChartLegendItem['shape'] = 'square',
): ChartLegendItem[] {
  return domain.map((id, index) => ({
    id,
    label: id,
    color: chartColors.series(index + 1),
    shape,
  }))
}

function monochromeSwatch(color: string, index: number) {
  const slot = chartTheme.palette.indexOf(color)
  const dash =
    chartShape.monochromeDashes[
      Math.max(0, slot >= 0 ? slot : index) % chartShape.monochromeDashes.length
    ]
  if (!dash) return 'var(--ui-chart-series-color)'
  let end = 0
  const stops = dash.split(' ').map((length, part) => {
    const start = end
    end += Number(length)
    return `${part % 2 ? 'transparent' : 'var(--ui-chart-series-color)'} ${start}px ${end}px`
  })
  return `repeating-linear-gradient(to right, ${stops.join(', ')})`
}

/** Visibility is application-owned. A legend without a callback is static. */
export function ChartLegend(props: ChartLegendProps) {
  const items = createMemo(() => {
    const byId = new Map<string, ChartLegendItem>()
    for (const item of props.items) {
      if (!item.id || byId.has(item.id))
        throw new Error('ChartLegend requires unique nonempty item IDs')
      byId.set(item.id, item)
    }
    return byId
  })
  const ids = createMemo<readonly string[]>((previous) => {
    const next = [...items().keys()]
    return previous?.length === next.length &&
      next.every((id, index) => id === previous[index])
      ? previous
      : next
  })
  const toggle = () =>
    props.mode !== 'static' && Boolean(props.onVisibilityChange)
  let hovered: string | null = null
  let focused: string | null = null
  const highlight = () => {
    const id = hovered ?? focused
    props.onHighlightChange?.(
      id && items().get(id)?.visible !== false ? id : null,
    )
  }
  return (
    <Show when={ids().length > 1}>
      <div
        data-ui=""
        role="group"
        aria-label={props.label}
        class={styledClasses('ui-chart-legend', props.class)}
      >
        <For each={ids()}>
          {(id) => {
            const item = () => items().get(id)!
            const disabled = () => props.disabled || item().disabled
            const enter = () => {
              if (disabled() || item().visible === false) return
              hovered = id
              highlight()
            }
            const leave = () => {
              if (hovered === id) hovered = null
              highlight()
            }
            const focus = () => {
              if (disabled() || item().visible === false) return
              focused = id
              highlight()
            }
            const blur = () => {
              if (focused === id) focused = null
              highlight()
            }
            const body = () => (
              <>
                <span
                  class="ui-chart-legend-swatch"
                  aria-hidden="true"
                  data-shape={
                    item().shape ?? (item().lineStyle ? 'line' : 'square')
                  }
                  data-line-style={item().lineStyle}
                  style={{
                    '--ui-chart-series-color': item().color,
                    '--_ui-chart-monochrome-line': monochromeSwatch(
                      item().color,
                      ids().indexOf(id),
                    ),
                    '--ui-chart-line-style': item().lineStyle ?? 'solid',
                  }}
                />
                <span class="ui-chart-legend-label">{item().label}</span>
              </>
            )
            return (
              <Show
                when={toggle()}
                fallback={
                  <span
                    class="ui-chart-legend-item"
                    data-visible={String(item().visible !== false)}
                    tabindex={
                      props.onHighlightChange && !disabled() ? 0 : undefined
                    }
                    onPointerEnter={enter}
                    onPointerLeave={leave}
                    onFocus={focus}
                    onBlur={blur}
                  >
                    {body()}
                  </span>
                }
              >
                <Button
                  class="ui-chart-legend-item ui-chart-legend-button"
                  variant="ghost"
                  tone="neutral"
                  kind="embedded"
                  disabled={disabled()}
                  data-visible={String(item().visible !== false)}
                  aria-pressed={item().visible !== false ? 'true' : 'false'}
                  onPointerEnter={enter}
                  onPointerLeave={leave}
                  onFocus={focus}
                  onBlur={blur}
                  onClick={() => {
                    if (!disabled())
                      props.onVisibilityChange?.(id, item().visible === false)
                  }}
                >
                  {body()}
                </Button>
              </Show>
            )
          }}
        </For>
      </div>
    </Show>
  )
}

export interface ChartColorLegendProps {
  label: string
  colors: readonly string[]
  min: ChartValue
  max: ChartValue
  mode?: 'continuous' | 'stepped'
  format?: (value: ChartValue) => string
  class?: ClassValue
}

export function ChartColorLegend(props: ChartColorLegendProps) {
  const scope = useLocale()
  const format = (value: ChartValue) =>
    props.format?.(value) ?? formatChartValue(value, scope.locale())
  const gradient = createMemo(() => {
    const colors = props.colors
    if (!colors.length) return 'transparent'
    if (colors.length === 1) return colors[0]
    const stops =
      props.mode === 'stepped'
        ? colors.map(
            (color, index) =>
              `${color} ${(100 * index) / colors.length}% ${(100 * (index + 1)) / colors.length}%`,
          )
        : colors
    return `linear-gradient(${scope.dir() === 'rtl' ? 'to left' : 'to right'}, ${stops.join(', ')})`
  })
  return (
    <div
      data-ui=""
      role="group"
      aria-label={props.label}
      class={styledClasses('ui-chart-color-legend', props.class)}
    >
      <span>{props.label}</span>
      <div
        class="ui-chart-color-legend-ramp"
        aria-hidden="true"
        style={{ background: gradient() }}
      />
      <div class="ui-chart-color-legend-labels">
        <span>{format(props.min)}</span>
        <span>{format(props.max)}</span>
      </div>
    </div>
  )
}

export interface ChartSizeLegendProps {
  label: string
  items: readonly { value: number; radius: number; label?: string }[]
  color?: string
  format?: (value: number) => string
  class?: ClassValue
}

export function ChartSizeLegend(props: ChartSizeLegendProps) {
  const scope = useLocale()
  return (
    <div
      data-ui=""
      role="group"
      aria-label={props.label}
      class={styledClasses('ui-chart-size-legend', props.class)}
    >
      <span class="ui-chart-size-legend-measure">{props.label}</span>
      <For each={props.items}>
        {(item) => (
          <span class="ui-chart-size-legend-item">
            <span
              aria-hidden="true"
              class="ui-chart-size-legend-circle"
              style={{
                'inline-size': `${Math.max(0, item.radius) * 2}px`,
                'block-size': `${Math.max(0, item.radius) * 2}px`,
                background: props.color ?? 'var(--ui-chart-series-1)',
              }}
            />
            <span>
              {item.label ??
                props.format?.(item.value) ??
                formatChartValue(item.value, scope.locale())}
            </span>
          </span>
        )}
      </For>
    </div>
  )
}
