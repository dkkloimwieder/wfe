import { omit } from 'solid-js'
import { styledClasses } from './classes'
import { buttonAttributes } from './buttonPresentation'
import { nativeEventProps, ownedElementEvents } from './ownedEvents'
import type { JSX } from '@solidjs/web'
import type { ButtonAppearanceProps } from './buttonPresentation'

export type ButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> &
  ButtonAppearanceProps
export function Button(props: ButtonProps) {
  const attributes = buttonAttributes(omit(props, 'ref', ...nativeEventProps))
  const events = ownedElementEvents(props)
  return (
    <button
      {...attributes}
      type={props.type ?? 'button'}
      ref={[props.ref, events]}
    />
  )
}

export type IconButtonProps = ButtonProps & { 'aria-label': string }
export function IconButton(props: IconButtonProps) {
  return (
    <Button {...props} class={styledClasses('ui-icon-button', props.class)} />
  )
}
