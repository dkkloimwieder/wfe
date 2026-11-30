import { createMemo, omit, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Checkbox, type CheckboxRootProps } from './Checkbox'
import { Switch, type SwitchRootProps } from './Switch'
import type { PolymorphicProps } from '../vendor/kobalte/core/src/polymorphic'

type BooleanFieldContent = {
  description?: JSX.Element
  'aria-describedby'?: string
  inputRef?: JSX.Ref<HTMLInputElement>
} & (
  | { label: JSX.Element; 'aria-label'?: string }
  | { label?: never; 'aria-label': string }
)

export type CheckboxFieldProps = Omit<
  PolymorphicProps<'div', CheckboxRootProps<'div'>>,
  'as' | 'children'
> &
  BooleanFieldContent
export type SwitchFieldProps = Omit<
  PolymorphicProps<'div', SwitchRootProps<'div'>>,
  'as' | 'children'
> &
  BooleanFieldContent

const fieldContent = [
  'label',
  'description',
  'aria-label',
  'aria-describedby',
  'inputRef',
] as const

/** A checkbox with its native input, label, and optional description. */
export function CheckboxField(props: CheckboxFieldProps) {
  const root = omit(props, ...fieldContent)
  const label = createMemo(() => props.label)
  const description = createMemo(() => props.description)
  return (
    <Checkbox {...root}>
      <Checkbox.Input
        aria-label={props['aria-label']}
        aria-describedby={props['aria-describedby']}
        ref={props.inputRef}
      />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Show when={label() != null}>
        <Checkbox.Label>{label()}</Checkbox.Label>
      </Show>
      <Show when={description() != null}>
        <Checkbox.Description>{description()}</Checkbox.Description>
      </Show>
    </Checkbox>
  )
}

/** A switch with its native input, label, and optional description. */
export function SwitchField(props: SwitchFieldProps) {
  const root = omit(props, ...fieldContent)
  const label = createMemo(() => props.label)
  const description = createMemo(() => props.description)
  return (
    <Switch {...root}>
      <Switch.Input
        aria-label={props['aria-label']}
        aria-describedby={props['aria-describedby']}
        ref={props.inputRef}
      />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Show when={label() != null}>
        <Switch.Label>{label()}</Switch.Label>
      </Show>
      <Show when={description() != null}>
        <Switch.Description>{description()}</Switch.Description>
      </Show>
    </Switch>
  )
}
