import type { JSX } from '@solidjs/web'
import { Theme } from '@wfe/components/theme'

export function ProjectFixtureFrame(props: { children: JSX.Element }) {
  return (
    <Theme preset="vanilla" mode="light">
      {props.children}
    </Theme>
  )
}
