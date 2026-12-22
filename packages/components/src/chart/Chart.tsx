import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  isHydrating,
  onCleanup,
  omit,
  untrack,
} from 'solid-js'
import { For, isServer, Portal, Show, type JSX } from '@solidjs/web'
import { chartTheme } from './theme'
import { chartDefinition, type ChartAxisTypography } from './chartDefinition'
import { Button } from '../components/NativeFields'
import { useLocale } from '../internal/locale'
import { styledClasses, type ClassValue } from '../internal/classes'
import { createChartRendererAdapter } from '../vendor/charts/charts-core/src/adapter-renderer'
import { createSvgChartRenderer } from '../vendor/charts/charts-core/src/svg-surface'
import type {
  ChartRendererHostOptions,
  ChartRenderer,
  ChartTooltipBodyTarget,
} from '../vendor/charts/charts-core/src/dom-types'
import type {
  ChartTooltipBodyContext,
  ChartTooltipContent,
  ChartKey,
  ChartValue,
} from '../vendor/charts/charts-core/src/types'

type TooltipTarget<
  TDatum,
  TX extends ChartValue,
  TY extends ChartValue,
> = ChartTooltipBodyTarget<TDatum, TX, TY>
export interface ChartTooltipContext<
  TDatum = unknown,
  TX extends ChartValue = ChartValue,
  TY extends ChartValue = ChartValue,
> extends ChartTooltipBodyContext<TDatum, TX, TY> {
  defaultBody: JSX.Element
}
export type ChartProps<
  TDatum = unknown,
  TX extends ChartValue = ChartValue,
  TY extends ChartValue = ChartValue,
> = Omit<
  ChartRendererHostOptions<TDatum, TX, TY>,
  'renderer' | 'onTooltipBodyChange'
> & {
  class?: ClassValue
  style?: JSX.CSSProperties
  renderer?: ChartRenderer<NoInfer<TDatum>, NoInfer<TX>, NoInfer<TY>>
  highlightSeries?: ChartKey | null
  renderTooltipDetails?: (
    context: ChartTooltipContext<TDatum, TX, TY>,
  ) => JSX.Element
  renderTooltipBody?: (
    context: ChartTooltipContext<TDatum, TX, TY>,
  ) => JSX.Element
}

/** Solid owns the host and tooltip UI. The renderer owns chart geometry. */
export function Chart<
  TDatum,
  TX extends ChartValue = ChartValue,
  TY extends ChartValue = ChartValue,
>(props: ChartProps<TDatum, TX, TY>) {
  const scope = useLocale()
  const dir = () => props.dir ?? scope.dir()
  const generatedId = createUniqueId()
  const prefix = `ui-chart-${generatedId.replaceAll(/[^a-zA-Z0-9_-]/g, '')}`
  const renderer = createSvgChartRenderer<TDatum, TX, TY>()
  const [container, setContainer] = createSignal<HTMLDivElement>()
  const [presentation, setPresentation] = createSignal<{
    monochrome: boolean
    axisTypography?: ChartAxisTypography
  }>({ monochrome: false })
  const [target, setTarget] = createSignal<TooltipTarget<
    TDatum,
    TX,
    TY
  > | null>(null)
  let alive = true
  let mounted = false
  const notifyTooltip = (value: TooltipTarget<TDatum, TX, TY> | null) => {
    if (alive) setTarget(value)
  }
  const hostProps = omit(
    props,
    'class',
    'style',
    'renderTooltipBody',
    'renderTooltipDetails',
    'renderer',
    'highlightSeries',
  )
  const aspectRatio = createMemo(() =>
    typeof props.aspectRatio === 'number' &&
    Number.isFinite(props.aspectRatio) &&
    props.aspectRatio > 0
      ? props.aspectRatio
      : undefined,
  )
  function options(): ChartRendererHostOptions<TDatum, TX, TY> {
    // Snapshot inside the effect compute phase, so every host option stays reactive.
    const host = { ...hostProps }
    const locale = host.locale ?? scope.locale()
    const paint = presentation()
    return {
      ...host,
      definition: chartDefinition(
        host.definition,
        locale,
        props.highlightSeries,
        paint.monochrome,
        paint.axisTypography,
      ),
      idPrefix: host.idPrefix ?? prefix,
      locale,
      dir: dir(),
      renderer: props.renderer ?? renderer,
      onTooltipBodyChange: notifyTooltip,
    }
  }
  const adapter = untrack(() =>
    createChartRendererAdapter(options(), { defaultTheme: chartTheme }),
  )
  // The server markup is retained during hydration. A client-only mount can
  // render directly into the host instead of building the full scene twice.
  const markup =
    isServer || isHydrating() ? untrack(() => adapter.prerender()) : ''
  createEffect(
    () => ({ container: container(), options: options() }),
    (next) => {
      if (!alive) return
      // The renderer can send a focus notification while it updates the scene.
      untrack(() => {
        adapter.update(next.options)
        if (next.container && !mounted) {
          mounted = true
          adapter.mount(next.container)
        }
      })
    },
  )
  createEffect(
    () => container(),
    (element) => {
      if (!element) return undefined
      const theme = element.closest('[data-ui-tokens]')
      const view = element.ownerDocument.defaultView
      const update = () => {
        const style = view?.getComputedStyle(element)
        const size = Number.parseFloat(style?.fontSize ?? '')
        const weight = Number.parseFloat(style?.fontWeight ?? '')
        const next = {
          monochrome: theme?.getAttribute('data-ui-mode') === 'monochrome',
          axisTypography: {
            fontSize: Number.isFinite(size) && size > 0 ? size : undefined,
            fontWeight:
              Number.isFinite(weight) && weight > 0 ? weight : undefined,
          },
        }
        setPresentation((current) =>
          current.monochrome === next.monochrome &&
          current.axisTypography?.fontSize === next.axisTypography.fontSize &&
          current.axisTypography?.fontWeight === next.axisTypography.fontWeight
            ? current
            : next,
        )
      }
      update()
      const Observer = view?.MutationObserver
      if (!theme || !Observer) return undefined
      const observer = new Observer(update)
      observer.observe(theme, {
        attributes: true,
        attributeFilter: [
          'data-ui-mode',
          'data-ui-preset',
          'data-ui-traits',
          'data-ui-density',
          'class',
          'style',
        ],
      })
      return () => observer.disconnect()
    },
  )
  onCleanup(() => {
    alive = false
    adapter.destroy()
  })
  const tooltipElement = createMemo(() => target()?.element)
  return (
    <>
      <div
        data-ui=""
        dir={dir()}
        class={styledClasses('ui-chart', props.class)}
        style={{
          position: 'relative',
          width: props.width === undefined ? '100%' : `${props.width}px`,
          height:
            props.height !== undefined
              ? `${props.height}px`
              : aspectRatio()
                ? undefined
                : '320px',
          'aspect-ratio':
            props.height === undefined && aspectRatio()
              ? String(aspectRatio())
              : undefined,
          ...props.style,
        }}
      >
        <div
          ref={(node) => untrack(() => setContainer(node))}
          class="ui-chart-surface"
          style={{ width: '100%', height: '100%' }}
          innerHTML={markup}
        />
      </div>
      <Show when={tooltipElement()} keyed>
        {(element) => (
          <Portal mount={element}>
            <TooltipBody
              render={props.renderTooltipBody}
              details={props.renderTooltipDetails}
              target={() => target()!}
            />
          </Portal>
        )}
      </Show>
    </>
  )
}

function TooltipBody<
  TDatum,
  TX extends ChartValue,
  TY extends ChartValue,
>(props: {
  render?: ChartProps<TDatum, TX, TY>['renderTooltipBody']
  details?: ChartProps<TDatum, TX, TY>['renderTooltipDetails']
  target: () => TooltipTarget<TDatum, TX, TY>
}) {
  const defaultBody = <DefaultTooltipBody content={props.target().content} />
  const context: ChartTooltipContext<TDatum, TX, TY> = {
    get primaryPoint() {
      return props.target().primaryPoint
    },
    get points() {
      return props.target().points
    },
    get content() {
      return props.target().content
    },
    get pinned() {
      return props.target().pinned
    },
    get dismiss() {
      return props.target().dismiss
    },
    defaultBody,
  }
  return (
    <>
      <Show when={context.pinned}>
        <div class="ui-chart-tooltip-actions">
          <Button
            variant="ghost"
            kind="embedded"
            onClick={() => context.dismiss()}
          >
            Close
          </Button>
        </div>
      </Show>
      <Show when={props.render} keyed fallback={defaultBody}>
        {(render) => untrack(() => render(context))}
      </Show>
      <Show when={context.pinned && props.details} keyed>
        {(details) => untrack(() => details(context))}
      </Show>
    </>
  )
}

function DefaultTooltipBody(props: { content: ChartTooltipContent | string }) {
  const content = createMemo(() =>
    typeof props.content === 'string' ? undefined : props.content,
  )
  return (
    <div class="ui-chart-tooltip-body">
      <Show when={content()} fallback={props.content}>
        {(value) => (
          <>
            <Show when={value().title}>
              <div class="ui-chart-tooltip-title">{value().title}</div>
            </Show>
            <For each={value().rows}>
              {(row) => (
                <div
                  class="ui-chart-tooltip-row"
                  data-active={row.active ? '' : undefined}
                >
                  <span
                    aria-hidden="true"
                    class="ui-chart-tooltip-swatch"
                    style={{ background: row.color ?? value().color }}
                  />
                  <span>{row.label}</span>
                  <span>{row.value}</span>
                </div>
              )}
            </For>
          </>
        )}
      </Show>
    </div>
  )
}
