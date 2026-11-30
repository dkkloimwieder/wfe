import { createSignal } from 'solid-js'
import {
  Avatar,
  Button,
  ButtonLink,
  CheckboxField,
  FormActions,
  HoverCard,
} from '@wfe/components'
import catDrawing from '../../shared/appearance/cat-drawing.svg'

export function HoverCardExample() {
  const [open, setOpen] = createSignal(false)
  const [accept, setAccept] = createSignal(true)
  const [result, setResult] = createSignal('')
  const [saved, setSaved] = createSignal(false)
  return (
    <section class="example-stack" aria-label="Hover card review">
      <p>
        Assignee{' '}
        <HoverCard
          href="#nadia-profile"
          label="Nadia Chen preview"
          open={open()}
          onOpenChange={(next) => {
            if (next && !accept()) {
              setResult('Preview rejected')
              return false
            }
            setOpen(next)
            setResult(next ? 'Preview opened' : 'Preview closed')
            return true
          }}
          content={
            <>
              <FormActions>
                <Avatar
                  src={catDrawing}
                  name="Nadia Chen"
                  alt="A drawing of a cat"
                  size="large"
                />
                <div>
                  <h3 class="ui-popup-title">Nadia Chen</h3>
                  <p class="ui-popup-description">Software researcher</p>
                </div>
              </FormActions>
              <FormActions>
                <ButtonLink href="#nadia-profile">View profile</ButtonLink>
                <Button onClick={() => setSaved((value) => !value)}>
                  {saved() ? 'Remove from contacts' : 'Save contact'}
                </Button>
              </FormActions>
            </>
          }
        >
          Nadia Chen
        </HoverCard>
      </p>
      <CheckboxField
        label="Allow preview"
        checked={accept()}
        onCheckedChange={setAccept}
      />
      <output aria-label="Preview result">{result()}</output>
      <h3 id="nadia-profile">Nadia Chen profile</h3>
    </section>
  )
}
