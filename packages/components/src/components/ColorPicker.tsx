import { createEffect, createSignal, Show } from 'solid-js'
import { FieldContext } from '../internal/fieldContext'
import { parseColor } from '../internal/color'
import { Input, InputGroup } from './NativeFields'
import { Popover } from './Popover'
import { ColorPickerPanel, ColorSwatch } from './ColorPickerPanel'
import {
  createColorPickerState,
  PopupColorState,
  type ColorPickerProps,
} from './colorPickerState'
export type { ColorPickerProps } from './colorPickerState'

/** A controlled color field with a local text draft and a shared picker panel. */
export function ColorPicker(props: ColorPickerProps) {
  const state = createColorPickerState(props)
  const [edit, setEdit] = createSignal<{ text: string; request?: string }>(
    (previous) => {
      const text = state.text()
      return previous?.request === text ? previous : { text }
    },
  )
  const draft = () => edit().text
  const restore = () => setEdit({ text: state.text() })
  const [open, setOpen] = createSignal<boolean>((previous) =>
    state.locked() ? false : (previous ?? false),
  )
  const invalid = () => !parseColor(draft())
  let input: HTMLInputElement | undefined
  let pending: ReturnType<typeof state.change>
  createEffect(
    () => (state.locked() || !invalid() ? '' : state.label('invalid')),
    (text) => input?.setCustomValidity(text),
  )
  function finish(event: Event) {
    if (!invalid()) {
      state.commit(pending, event)
      restore()
    }
    pending = undefined
  }
  return (
    <Popover open={open()} onOpenChange={setOpen}>
      <InputGroup
        class="ui-input-affix ui-color-picker"
        decoration={props.decoration}
        data-out-of-gamut={state.out()}
      >
        <Input
          id={props.id}
          form={props.form}
          aria-label={props.label}
          aria-describedby={props['aria-describedby']}
          data-out-of-gamut={state.out()}
          value={draft()}
          disabled={state.disabled()}
          readonly={state.readonly()}
          invalid={invalid() || state.invalid()}
          spellcheck={false}
          autocomplete="off"
          ref={(node) => {
            input = node
            state.bindHost(node)
          }}
          onValueChange={(text, event) => {
            if (state.locked()) return
            const color = parseColor(text)
            pending = color
              ? state.change(color, { reason: 'input', event })
              : undefined
            setEdit({ text, request: pending?.value })
          }}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.isComposing) return
            if (event.key === 'Enter' && pending) {
              event.preventDefault()
              finish(event)
            }
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              pending = undefined
              restore()
              setOpen(false)
            }
          }}
        />
        <Popover.Trigger
          type="button"
          kind="icon"
          class="ui-color-trigger"
          data-out-of-gamut={state.out()}
          disabled={state.locked()}
          aria-label={props.messages?.open ?? `Choose ${props.label} color`}
        >
          <ColorSwatch
            color={state.color()}
            name={state.name(state.color())}
            outside={state.out()}
          />
        </Popover.Trigger>
      </InputGroup>
      <Show when={props.name}>
        <input
          type="hidden"
          name={props.name}
          form={props.form}
          value={state.text()}
          disabled={state.disabled()}
        />
      </Show>
      <Popover.Portal>
        <Popover.Content class="ui-color-popup" data-out-of-gamut={state.out()}>
          <Popover.Title class="sr-only">
            {props.messages?.title ?? props.label}
          </Popover.Title>
          <FieldContext value={null}>
            <PopupColorState value={state}>
              <ColorPickerPanel {...props} name={undefined} id={undefined} />
            </PopupColorState>
          </FieldContext>
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  )
}
