import { createSignal, onSettled, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styledClasses, type ClassValue } from '../internal/classes'
import { nativeEvents } from '../utils/nativeEvents'
import { Icon } from './Icon'

export type AvatarProps = {
  src?: string
  alt?: string
  name?: string
  fallback?: JSX.Element
  size?: 'small' | 'medium' | 'large'
  shape?: 'square' | 'circle'
  class?: ClassValue
  style?: JSX.CSSProperties
}

function initials(name?: string) {
  const words = name?.trim().normalize().split(/\s+/)
  if (!words?.[0]) return ''
  const first = Array.from(words[0])[0] ?? ''
  const last = words.length > 1 ? (Array.from(words.at(-1)!)[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/** A fixed-size image with a fallback that shares its accessible name. */
export function Avatar(props: AvatarProps) {
  const label = () => props.alt ?? props.name
  const fallback = () =>
    props.fallback ?? (initials(props.name) || <Icon name="people" />)
  return (
    <span
      data-ui=""
      data-slot="avatar"
      data-size={props.size ?? 'medium'}
      data-shape={props.shape ?? 'square'}
      class={styledClasses('ui-avatar', props.class)}
      style={props.style}
      role={label() ? 'img' : undefined}
      aria-label={label() || undefined}
      aria-hidden={label() ? undefined : 'true'}
    >
      <Show
        when={props.src}
        keyed
        fallback={
          <span class="ui-avatar-fallback" aria-hidden="true">
            {fallback()}
          </span>
        }
      >
        {(src) => <AvatarImage src={src} fallback={fallback()} />}
      </Show>
    </span>
  )
}

function AvatarImage(props: { src: string; fallback: JSX.Element }) {
  const [loaded, setLoaded] = createSignal(false)
  let image: HTMLImageElement | undefined
  const events = nativeEvents<HTMLImageElement>({
    load: () => {
      setLoaded(true)
    },
    error: () => {
      setLoaded(false)
    },
  })
  onSettled(() => {
    // A cached image can finish before hydration attaches its listeners.
    if (image?.complete && image.naturalWidth > 0) setLoaded(true)
    return () => {
      image = undefined
    }
  })
  return (
    <>
      <span class="ui-avatar-fallback" hidden={loaded()} aria-hidden="true">
        {props.fallback}
      </span>
      <img
        ref={[
          (node) => {
            image = node
          },
          events,
        ]}
        src={props.src}
        alt=""
        aria-hidden="true"
        data-loaded={loaded() ? '' : undefined}
      />
    </>
  )
}
