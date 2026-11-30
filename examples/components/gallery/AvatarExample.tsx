import { createSignal } from 'solid-js'
import { Avatar, Button, FormActions, Icon } from '@wfe/components'
import catDrawing from '../../shared/appearance/cat-drawing.svg?no-inline'

export function AvatarExample() {
  const [src, setSrc] = createSignal(catDrawing)
  return (
    <section class="example-stack" aria-label="Avatar review">
      <FormActions>
        <Avatar
          src={src()}
          name="Nadia Chen"
          alt="A drawing of a cat"
          size="large"
        />
        <span>Nadia Chen</span>
      </FormActions>
      <FormActions>
        <Button onClick={() => setSrc(catDrawing)}>Load drawing</Button>
        <Button onClick={() => setSrc('data:image/png;base64,AA==')}>
          Load unavailable drawing
        </Button>
      </FormActions>
      <FormActions>
        <Avatar name="Samira Patel" size="small" />
        <Avatar name="Alex Calder" shape="circle" />
        <Avatar alt="Research team" fallback={<Icon name="people" />} />
      </FormActions>
    </section>
  )
}
