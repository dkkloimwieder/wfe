import { Show } from 'solid-js'
import { SummaryList } from '@wfe/components/summary-list'
import type { JSX } from '@solidjs/web'
import './trace.css'
export type DetailLine = { field: string; text: JSX.Element; datetime?: string }
export function DetailLabel(props: { field: string }) {
  return <span class="ui-system-label">{props.field}: </span>
}

export function DetailList(props: { lines: readonly DetailLine[] }) {
  return (
    <SummaryList
      class="inventory-trace-leg"
      data-layout="inline"
      items={props.lines.map((line) => ({
        label: <DetailLabel field={line.field} />,
        value: (
          <Show when={line.datetime} fallback={line.text}>
            <time datetime={line.datetime}>{line.text}</time>
          </Show>
        ),
      }))}
    />
  )
}
