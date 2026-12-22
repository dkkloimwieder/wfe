import type { JSX } from '@solidjs/web'
import { ButtonLink } from '@wfe/components/fields'

export type RecordAction = (id: string, origin?: HTMLElement) => void

export function RecordLink(props: {
  path: string
  href?: string
  id: string
  label: string
  text?: string
  children?: JSX.Element
  accessibleLabel?: string
  variant?: 'ghost' | 'outline'
  class?: string
  style?: JSX.CSSProperties
  ref?: (node: HTMLAnchorElement) => void
  onOpen: RecordAction
}) {
  return (
    <ButtonLink
      href={props.href ?? `/${props.path}/${props.id}`}
      variant={props.variant ?? 'ghost'}
      aria-label={props.accessibleLabel ?? `Open ${props.label}`}
      title={props.text ?? props.label}
      class={props.class}
      style={props.style}
      ref={props.ref}
      onClick={(event) => {
        if (
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        props.onOpen(props.id, event.currentTarget)
      }}
    >
      {props.children ?? <span class="ui-truncate">{props.text}</span>}
    </ButtonLink>
  )
}
