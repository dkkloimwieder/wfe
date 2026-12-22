import { createSignal } from 'solid-js'
import {
  ColorPicker,
  ColorPickerPanel,
  Field,
  FieldGroup,
  HelpText,
  Label,
} from '@wfe/components'

const presets = [
  'tomato',
  'gold',
  'seagreen',
  { value: '#3569c8', label: 'Cornflower' },
  'rebeccapurple',
  'transparent',
]

export function ColorExample() {
  const [color, setColor] = createSignal('#3569c8')
  const [wide, setWide] = createSignal('color(display-p3 0.25 0.75 0.95 / 0.8)')
  const [opaque, setOpaque] = createSignal('#3569c8')
  return (
    <section class="example-stack">
      <FieldGroup title="Color field">
        <Field>
          <Label>Color</Label>
          <ColorPicker
            label="Color"
            value={color()}
            onValueChange={setColor}
            presets={presets}
            decoration="primary"
          />
          <HelpText>Type a color or open the swatch to mix one.</HelpText>
        </Field>
      </FieldGroup>
      <FieldGroup title="Inline panel">
        <ColorPickerPanel
          label="Inline color"
          value={color()}
          onValueChange={setColor}
          presets={presets}
        />
      </FieldGroup>
      <FieldGroup title="Display P3">
        <ColorPickerPanel
          label="Wide gamut color"
          value={wide()}
          onValueChange={setWide}
          format="oklch"
          formats={['oklch']}
          gamut="p3"
        />
      </FieldGroup>
      <FieldGroup title="Opaque hex">
        <ColorPicker
          label="Opaque hex color"
          value={opaque()}
          onValueChange={setOpaque}
          formats={['hex']}
          alpha={false}
        />
      </FieldGroup>
      <FieldGroup title="Read only">
        <ColorPicker
          label="Read only"
          value={color()}
          onValueChange={setColor}
          readonly
        />
      </FieldGroup>
      <FieldGroup title="Disabled">
        <ColorPicker
          label="Disabled"
          value={color()}
          onValueChange={setColor}
          disabled
        />
      </FieldGroup>
      <FieldGroup title="Invalid">
        <Field invalid>
          <Label>Required brand color</Label>
          <ColorPicker
            label="Required brand color"
            value={color()}
            onValueChange={setColor}
          />
          <HelpText>Choose a color from the brand palette.</HelpText>
        </Field>
      </FieldGroup>
    </section>
  )
}
