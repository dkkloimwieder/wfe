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

export type IconButtonProps = Omit<ButtonProps, 'kind'> & {
  'aria-label': string
  /** Use a text-colored icon with no pointer ring or fill. */
  quiet?: boolean
}
export function IconButton(props: IconButtonProps) {
  const attributes = omit(props, 'quiet')
  return (
    <Button
      {...attributes}
      kind="icon"
      class={styledClasses('ui-icon-button', props.class)}
      variant={props.quiet ? 'ghost' : props.variant}
      data-ui-icon-quiet={props.quiet ? '' : undefined}
    />
  )
}
