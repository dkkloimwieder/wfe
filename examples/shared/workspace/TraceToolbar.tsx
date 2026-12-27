import { onSettled } from 'solid-js'
import { SelectField } from '@wfe/components/select'
import { ToggleGroup } from '@wfe/components/toggle'
import { choices, traceDirections } from './values'
export type TraceDirection = (typeof traceDirections)[number]
export function createViewToolbar<View extends string>(props: {
  label: string
  views: readonly { value: View; label: string }[]
  view: () => View
  onView: (value: View) => void
  /** Each choice mounts the workspace again, so the new select takes the
   * focus. */
  remounts?: boolean
}) {
  let restoreViewFocus = false
  return function ViewToolbar() {
    let trigger: HTMLButtonElement | undefined
    onSettled(() => {
      // The table and visual results use separate workspace instances.
      if (!restoreViewFocus || !trigger?.isConnected) return
      restoreViewFocus = false
      trigger.focus()
    })
    return (
      <SelectField
        label={props.label}
        choices={props.views}
        value={props.view()}
        ref={(element) => {
          trigger = element
        }}
        onValueChange={(value) => {
          const next = props.views.find((item) => item.value === value)?.value
          if (!next) return
          restoreViewFocus =
            !!props.remounts ||
            (next === 'table') !== (props.view() === 'table')
          props.onView(next)
        }}
      />
    )
  }
}

export function createTraceToolbar<View extends string>(props: {
  direction: () => string
  onDirection: (value: TraceDirection) => void
  views: readonly { value: View; label: string }[]
  view: () => View
  onView: (value: View) => void
}) {
  const View = createViewToolbar({ ...props, label: 'Trace view' })
  return function TraceToolbar() {
    return (
      <>
        <ToggleGroup
          aria-label="Trace direction"
          items={choices(traceDirections)}
          value={props.direction()}
          allowEmpty={false}
          onValueChange={(value) => {
            const next = traceDirections.find((entry) => entry === value)
            if (!next) return
            props.onDirection(next)
          }}
        />
        <View />
      </>
    )
  }
}
