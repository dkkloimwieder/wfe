import { For, Show } from 'solid-js'
import { Button } from '@wfe/components/fields'
import { schemes } from '@wfe/components/theme'
import type { SurfaceScheme } from '@wfe/components/theme'

export function DemoSchemePicker(props: {
  choices?: readonly SurfaceScheme[]
  value: SurfaceScheme
  onChange: (value: SurfaceScheme) => void
  system?: boolean
  onSystem?: () => void
  label?: string
}) {
  return (
    <div class="appearance-options" role="group" aria-label="Neutral surfaces">
      <span data-ui-text="system">{props.label ?? 'Surfaces'}</span>
      <For each={props.choices ?? schemes}>
        {(scheme) => (
          <Button
            aria-label={`${scheme.name} surfaces`}
            aria-pressed={
              !props.system && props.value === scheme ? 'true' : 'false'
            }
            onClick={() => props.onChange(scheme)}
          >
            {scheme.name}
          </Button>
        )}
      </For>
      <Show when={props.onSystem}>
        <Button
          aria-label="System surfaces"
          aria-pressed={props.system ? 'true' : 'false'}
          onClick={() => props.onSystem?.()}
        >
          System
        </Button>
      </Show>
    </div>
  )
}
