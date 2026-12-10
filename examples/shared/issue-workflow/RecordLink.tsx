import { ButtonLink } from '@wfe/components/fields'

export type RecordAction = (id: string, origin?: HTMLElement) => void

export function RecordLink(props: {
  path: string
  href?: string
  id: string
  label: string
  text: string
  onOpen: RecordAction
}) {
  return (
    <ButtonLink
      href={props.href ?? `/${props.path}/${props.id}`}
      variant="ghost"
      aria-label={`Open ${props.label}`}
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
      {props.text}
    </ButtonLink>
  )
}
