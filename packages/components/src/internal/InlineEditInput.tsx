import { Input } from '../components/NativeFields'
import { untrack } from 'solid-js'
import type { InlineEdit, InlineEditSession } from '../createInlineEdit'

/** Shared field presentation for the inline editors. */
export function InlineEditInput<T>(props: {
  edit: InlineEdit<T>
  session: InlineEditSession<T>
  label: string
  class?: string
}) {
  const ref = untrack(() => props.edit.bindInput(props.session))
  return (
    <Input
      type="text"
      class={props.class}
      frameClass="ui-inline-edit"
      aria-label={props.label}
      defaultValue={props.session.text}
      ref={ref}
    />
  )
}
