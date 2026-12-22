import { createSignal, Show } from 'solid-js'
import {
  Button,
  Field,
  Input,
  Label,
  SelectField,
  Slider,
  Theme,
} from '@wfe/components'
import type { ThemeMode, ThemePagePattern } from '@wfe/components'
import { EntryPanel, EntryPanelActions } from '@wfe/components/layout'
import { pagePatternControls } from '@wfe/components/theme'

const patternChoices = [
  { label: 'None', value: 'none' },
  { label: 'Dots', value: 'dots' },
  { label: 'Grid', value: 'grid' },
  { label: 'Rotated grid', value: 'rotated-grid' },
  { label: 'Horizontal lines', value: 'horizontal' },
  { label: 'Diagonal lines', value: 'diagonal' },
  { label: 'Triangles', value: 'triangles' },
] as const satisfies readonly { label: string; value: ThemePagePattern }[]

export type PageBackgroundSettings = {
  pattern: ThemePagePattern
  spacing: number
  width: number
  darkness: number
  dialogStyle: boolean
}

const { spacing, width, darkness } = pagePatternControls

export const defaultPageBackground: PageBackgroundSettings = {
  pattern: 'dots',
  spacing: spacing.defaultValue,
  width: width.defaultValue,
  darkness: darkness.defaultValue,
  dialogStyle: false,
}

export function PageBackgroundControls(props: {
  settings: PageBackgroundSettings
  onChange: (settings: PageBackgroundSettings) => void
}) {
  return (
    <div
      class="page-background-controls"
      role="group"
      aria-label="Page background"
    >
      <SelectField
        label="Page pattern"
        value={props.settings.pattern}
        choices={patternChoices}
        onValueChange={(value) => {
          const choice = patternChoices.find((choice) => choice.value === value)
          if (choice)
            props.onChange({ ...props.settings, pattern: choice.value })
        }}
      />
      <Field>
        <Label>Density</Label>
        <Slider
          min={spacing.min}
          max={spacing.max}
          step={spacing.step}
          value={props.settings.spacing}
          getValueText={(value) => `${value} rem`}
          onValueChange={(spacing) =>
            props.onChange({ ...props.settings, spacing })
          }
        />
      </Field>
      <Field>
        <Label>Width</Label>
        <Slider
          min={width.min}
          max={width.max}
          step={width.step}
          value={props.settings.width}
          getValueText={(value) => `${value} px`}
          onValueChange={(width) =>
            props.onChange({ ...props.settings, width })
          }
        />
      </Field>
      <Field>
        <Label>Darkness</Label>
        <Slider
          min={darkness.min}
          max={darkness.max}
          step={darkness.step}
          value={props.settings.darkness}
          getValueText={(value) => `${value}%`}
          onValueChange={(darkness) =>
            props.onChange({ ...props.settings, darkness })
          }
        />
      </Field>
      <Button
        aria-pressed={props.settings.dialogStyle ? 'true' : 'false'}
        onClick={() =>
          props.onChange({
            ...props.settings,
            dialogStyle: !props.settings.dialogStyle,
          })
        }
      >
        Dialog style
      </Button>
    </div>
  )
}

export function PageBackgroundExample(props: {
  mode: ThemeMode
  settings: PageBackgroundSettings
}) {
  const [saved, setSaved] = createSignal(false)
  return (
    <Theme
      preset="clean-alt"
      mode={props.mode === 'dark' ? 'dark' : 'light'}
      pagePattern={props.settings.pattern}
      pagePatternSpacing={props.settings.spacing}
      pagePatternWidth={props.settings.width}
      pagePatternDarkness={props.settings.darkness}
      class="gallery-example-fill"
    >
      <EntryPanel
        class="page-background-entry"
        size="container"
        role="group"
        title={props.settings.dialogStyle ? 'Edit profile' : 'Profile'}
        data-dialog-style={props.settings.dialogStyle ? '' : undefined}
      >
        <form
          class="example-stack"
          onSubmit={(event) => {
            event.preventDefault()
            setSaved(true)
          }}
          onInput={() => setSaved(false)}
          onReset={() => setSaved(false)}
        >
          <Field required>
            <Label>Name</Label>
            <Input name="name" autocomplete="name" />
          </Field>
          <Show when={props.settings.dialogStyle}>
            <Field required>
              <Label>Email</Label>
              <Input name="email" type="email" autocomplete="email" />
            </Field>
          </Show>
          <EntryPanelActions>
            <Show when={props.settings.dialogStyle}>
              <Button type="reset">Reset</Button>
            </Show>
            <Button type="submit" tone="primary">
              Save
            </Button>
          </EntryPanelActions>
          <Show when={saved()}>
            <p role="status">Saved for this preview.</p>
          </Show>
        </form>
      </EntryPanel>
    </Theme>
  )
}
