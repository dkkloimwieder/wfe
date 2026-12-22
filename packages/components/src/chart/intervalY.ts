import {
  createMark,
  channelValues,
  inferredKeyValues,
  isChartKey,
  isChartValue,
  isFiniteNumber,
} from '../vendor/charts/charts-core/src/mark'
import { valueKey } from '../vendor/charts/charts-core/src/scales'
import type {
  Channel,
  ChartKey,
  ChartPoint,
  ChartValue,
  SceneNode,
} from '../vendor/charts/charts-core/src/types'
import { chartShape, fillSceneStates } from './defaults'
import { chartColors } from './theme'

export interface IntervalYOptions<T> {
  x: Channel<T, ChartValue | null | undefined>
  low: Channel<T, number | null | undefined>
  high: Channel<T, number | null | undefined>
  key?: Channel<T, ChartKey>
  z?: Channel<T, ChartKey | null | undefined>
  /** Open and close channels add a candle body or two OHLC ticks. */
  open?: Channel<T, number | null | undefined>
  close?: Channel<T, number | null | undefined>
  mode?: 'caps' | 'candle' | 'ohlc'
}

/** A vertical interval, with optional endpoint caps, candle body or OHLC ticks. */
export function intervalY<T>(
  source: Iterable<T>,
  options: IntervalYOptions<T>,
) {
  const data = Array.from(source)
  const xs = channelValues(data, options.x, () => undefined)
  const lows = channelValues(data, options.low, () => undefined)
  const highs = channelValues(data, options.high, () => undefined)
  const opens = channelValues(data, options.open, () => undefined)
  const closes = channelValues(data, options.close, () => undefined)
  const groups = channelValues(data, options.z, () => null)
  const keys = inferredKeyValues(data, options.key, { groups })
  return createMark<T, ChartValue, number>(({ markIndex }) => {
    const id = `interval-y-${markIndex}`
    return {
      id,
      channels: {
        x: { scale: 'x', values: xs.filter(isChartValue) },
        y: {
          scale: 'y',
          values: [...lows, ...highs, ...opens, ...closes].filter(
            isFiniteNumber,
          ),
        },
        color: { scale: 'color', values: groups.filter(isChartKey) },
      },
      render({ scales, chart, color: resolveColor }) {
        const xScale = scales.x!
        const yScale = scales.y!
        const bandwidth =
          xScale.bandwidth || chart.width / Math.max(1, xs.length)
        const halfWidth =
          Math.max(
            0,
            Math.min(chartShape.barWidth, bandwidth) - chartShape.gap,
          ) / 2
        const nodes: SceneNode[] = []
        const mode = options.mode ?? 'caps'
        data.forEach((datum, datumIndex) => {
          const xValue = xs[datumIndex]
          const low = lows[datumIndex]
          const high = highs[datumIndex]
          if (
            !isChartValue(xValue) ||
            !isFiniteNumber(low) ||
            !isFiniteNumber(high)
          )
            return
          const open = opens[datumIndex]
          const close = closes[datumIndex]
          if (
            mode !== 'caps' &&
            (!isFiniteNumber(open) || !isFiniteNumber(close))
          )
            return
          const group = groups[datumIndex] ?? null
          const fill = resolveColor(group)
          const x = xScale.map(xValue)
          const y = yScale.map(isFiniteNumber(close) ? close : (low + high) / 2)
          const key = `${id}:${valueKey(group)}:${valueKey(keys[datumIndex])}`
          const point: ChartPoint<T, ChartValue, number> = {
            key,
            markId: id,
            group,
            groupLabel: group == null ? 'Range' : String(group),
            datum,
            datumIndex,
            xValue,
            yValue: isFiniteNumber(close) ? close : (low + high) / 2,
            y1Value: low,
            y2Value: high,
            yInterval: 'range',
            x,
            y,
            color: fill,
          }
          const line = (
            name: string,
            x1: number,
            x2: number,
            y1: number,
            y2: number,
          ): SceneNode => ({
            ...(mode === 'ohlc'
              ? {
                  kind: 'polyline' as const,
                  points: [
                    [x1, y1],
                    [x2, y2],
                  ] as const,
                }
              : { kind: 'rule' as const, x1, x2, y1, y2 }),
            key: `${key}:${name}`,
            style: {
              stroke: mode === 'caps' ? chartColors.reference : fill,
              strokeWidth: chartShape.referenceWidth,
              lineCap: 'round',
            },
            interaction: { point, affinity: 'x' },
          })
          const lowY = yScale.map(low)
          const highY = yScale.map(high)
          nodes.push(line('range', x, x, lowY, highY))
          if (mode === 'caps') {
            const cap = Math.min(halfWidth, chartShape.pointRadius)
            nodes.push(
              line('low', x - cap, x + cap, lowY, lowY),
              line('high', x - cap, x + cap, highY, highY),
            )
          } else if (isFiniteNumber(open) && isFiniteNumber(close)) {
            const openY = yScale.map(open)
            const closeY = yScale.map(close)
            if (mode === 'ohlc' || open === close) {
              nodes.push(
                line('open', x - halfWidth, x, openY, openY),
                line('close', x, x + halfWidth, closeY, closeY),
              )
            } else {
              nodes.push({
                kind: 'rect',
                key: `${key}:body`,
                x: x - halfWidth,
                y: Math.min(openY, closeY),
                width: halfWidth * 2,
                height: Math.abs(closeY - openY),
                style: { fill },
                interaction: { point, affinity: 'x' },
              })
            }
          }
        })
        return fillSceneStates<T, ChartValue, number>({ nodes })
      },
    }
  })
}
