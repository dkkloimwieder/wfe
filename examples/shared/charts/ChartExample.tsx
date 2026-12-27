import { createMemo } from 'solid-js'
import { For, Show, type JSX } from '@solidjs/web'
import { Card } from '@wfe/components/display'
import { Collapsible } from '@wfe/components/collapsible'
import './chart-example.css'

export type ChartExampleColumn<T> = {
  label: string
  value: (row: T) => string | number
  align?: 'start' | 'end'
}

/** One page of chart examples. Panels share the width and line up in rows. */
export function ChartExamples(props: {
  /** Each panel has its own row with the full width. */
  singleColumn?: boolean
  children: JSX.Element
}) {
  return (
    <div
      class="chart-examples"
      data-single-column={props.singleColumn ? '' : undefined}
    >
      {props.children}
    </div>
  )
}

/** The one panel that every chart example uses. The table repeats the chart data as text. */
export function ChartExample<T>(props: {
  title: string
  description?: string
  /** Two columns wide on pages that show several panels in a row. */
  wide?: boolean
  actions?: JSX.Element
  legend?: JSX.Element
  children?: JSX.Element
  dataSummary?: string
  rows?: readonly T[]
  columns?: readonly ChartExampleColumn<T>[]
}) {
  // Each read of the property builds the actions again, so read it only once.
  const actions = createMemo(() => props.actions)
  return (
    <Card
      class="chart-example"
      data-panel=""
      role="region"
      aria-label={props.title}
      data-wide={props.wide ? '' : undefined}
    >
      <header class="chart-example-header">
        <h2>{props.title}</h2>
        <Show when={props.description}>
          <p>{props.description}</p>
        </Show>
      </header>
      <div class="chart-example-controls">
        <Show when={actions()}>
          <div class="chart-example-actions">{actions()}</div>
        </Show>
        {props.legend}
      </div>
      <div class="chart-example-body">{props.children}</div>
      <Show when={props.columns}>
        {(columns) => (
          <Collapsible summary={props.dataSummary ?? 'View data'}>
            <div
              class="table-scroll"
              role="region"
              aria-label={`${props.title} data table`}
              tabindex={0}
            >
              <table class="ui-table">
                <thead>
                  <tr>
                    <For each={columns()}>
                      {(column) => (
                        <th scope="col" data-align={column.align}>
                          {column.label}
                        </th>
                      )}
                    </For>
                  </tr>
                </thead>
                <tbody>
                  <For each={props.rows ?? []}>
                    {(row) => (
                      <tr>
                        <For each={columns()}>
                          {(column) => (
                            <td data-align={column.align}>
                              {column.value(row)}
                            </td>
                          )}
                        </For>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
          </Collapsible>
        )}
      </Show>
    </Card>
  )
}
