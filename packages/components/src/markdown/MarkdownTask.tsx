import { createUniqueId } from 'solid-js'
import { Checkbox } from '../components/Checkbox'

export function MarkdownTask(props: {
  label: string
  checked: boolean
  readonly?: boolean
  disabled?: boolean
  invalid?: boolean
  onInputChange: (input: HTMLInputElement) => void
}) {
  const id = 'wfe-md-task-' + createUniqueId()
  return (
    <Checkbox
      as="span"
      class="ui-markdown-task"
      name=""
      checked={props.checked}
      readonly={props.readonly}
      disabled={props.disabled}
      invalid={props.invalid}
    >
      <Checkbox.Input
        id={id}
        aria-label={props.label}
        onChange={(event) => props.onInputChange(event.currentTarget)}
      />
      <Checkbox.Control as="label" for={id}>
        <Checkbox.Indicator as="span" />
      </Checkbox.Control>
    </Checkbox>
  )
}
