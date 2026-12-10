import { Field, Label } from '../components/NativeFields'
import { SelectField } from '../components/Select'
import type { TableControlsPlacement } from './tableViewState'
import type { controlsPaneMessages } from './messageDefaults'

export function TableViewPlacement(props: {
  messages: typeof controlsPaneMessages
  placement: TableControlsPlacement
  onPlacementChange: (placement: TableControlsPlacement) => void
}) {
  return (
    <Field class="table-view-placement">
      <Label>{props.messages.controlsPlacement}</Label>
      <SelectField
        label={props.messages.controlsPlacement}
        choices={[
          { value: 'left', label: props.messages.controlsLeft },
          { value: 'top', label: props.messages.controlsTop },
          { value: 'right', label: props.messages.controlsRight },
        ]}
        value={props.placement}
        onValueChange={(value) => {
          if (value === 'left' || value === 'top' || value === 'right')
            props.onPlacementChange(value)
        }}
      />
    </Field>
  )
}
