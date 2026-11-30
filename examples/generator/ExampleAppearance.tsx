import '@wfe/components/styles.css'
import type { JSX } from '@solidjs/web'
import { themePresets } from '@wfe/components/theme'
import type { ThemeOptions } from '@wfe/components/theme'
import { DefaultAppearance } from '../shared/appearance/DefaultAppearance'

export function agentPreset(name: string, url: string): ThemeOptions['preset'] {
  if (name !== 'agent') return undefined
  const preset = new URL(url, 'http://localhost').searchParams.get('preset')
  return themePresets.find((name) => name === preset)
}

export function ExampleAppearance(props: {
  children: JSX.Element
  preset?: ThemeOptions['preset']
}) {
  return (
    <DefaultAppearance class="generator-example" preset={props.preset}>
      {props.children}
    </DefaultAppearance>
  )
}
