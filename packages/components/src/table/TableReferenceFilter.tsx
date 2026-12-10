import { createEffect, createMemo, createSignal } from 'solid-js'
import type { ReferenceSelectOption } from '../components/ReferenceSelect'
import { TableReferenceFilterEditor } from './TableReferenceFilterEditor'
import type { TableReferenceFilterConfig } from './referenceFilter'

const noIds: readonly string[] = []

export function TableReferenceFilter(props: {
  label: string
  clearLabel: string
  placeholder: string
  config: TableReferenceFilterConfig
  value: readonly string[] | undefined
  onValueChange: (value: readonly string[] | undefined) => void
  disabled?: boolean
}) {
  const ids = () => props.value ?? noIds
  const [picked, setPicked] = createSignal<readonly ReferenceSelectOption[]>([])
  const [labels, setLabels] = createSignal<readonly ReferenceSelectOption[]>([])
  const selected = createMemo(() => {
    const known = new Map(
      [...picked(), ...labels()].map((option) => [option.value, option]),
    )
    return ids().map((value) => known.get(value) ?? { value, label: value })
  })
  createEffect(
    () => [props.config.lookupLabels, [...ids()]] as const,
    ([lookup, values]) => {
      if (!values.length) return
      const controller = new AbortController()
      void (async () => {
        await Promise.resolve()
        if (controller.signal.aborted) return
        try {
          const result = await lookup(values, controller.signal)
          if (!controller.signal.aborted) setLabels(result)
        } catch {
          // Unavailable records keep their IDs so users can still remove them.
        }
      })()
      return () => controller.abort()
    },
  )

  return (
    <div
      class="table-filter table-column-filter"
      role="group"
      aria-label={props.label}
    >
      <span class="ui-label">{props.label}</span>
      <TableReferenceFilterEditor
        label={props.label}
        clearLabel={props.clearLabel}
        placeholder={props.placeholder}
        search={props.config.search}
        value={selected()}
        disabled={props.disabled}
        onValueChange={(next) => {
          if (props.disabled) return
          setPicked(next)
          props.onValueChange(
            next.length ? next.map(({ value }) => value) : undefined,
          )
        }}
      />
    </div>
  )
}
