import { createSignal, For, Show, type ParentProps } from 'solid-js'
import { CheckboxField, SelectField, Sheet } from '@wfe/components'
import type { SheetContentProps } from '@wfe/components/sheet'

const snapPoints = [0.4, 1]
const locations = [
  { value: 'office', label: 'Office' },
  { value: 'remote', label: 'Remote' },
]

function GestureExample(
  props: ParentProps<{
    name: string
    description: string
    rejectDismissal?: boolean
  }> &
    Pick<SheetContentProps, 'snapPoints' | 'snap' | 'onSnapChange'>,
) {
  const [open, setOpen] = createSignal(false)
  const [accept, setAccept] = createSignal(false)
  const [result, setResult] = createSignal('')
  return (
    <Sheet
      open={open()}
      onOpenChange={(next) => {
        if (!next && props.rejectDismissal && !accept()) {
          setResult('Dismissal rejected.')
          return
        }
        setResult('')
        setOpen(next)
      }}
    >
      <Sheet.Trigger>{props.name}</Sheet.Trigger>
      <Sheet.Portal>
        <Sheet.Overlay />
        <Sheet.Content
          side="bottom"
          swipeToDismiss
          snapPoints={props.snapPoints}
          snap={props.snap}
          onSnapChange={props.onSnapChange}
        >
          <Sheet.Title>{props.name}</Sheet.Title>
          <Sheet.Description>{props.description}</Sheet.Description>
          {props.children}
          <Show when={props.rejectDismissal}>
            <CheckboxField
              label="Allow dismissal"
              checked={accept()}
              onCheckedChange={setAccept}
            />
            <output aria-label="Dismissal result">{result()}</output>
          </Show>
          <Sheet.CloseButton>Close</Sheet.CloseButton>
        </Sheet.Content>
      </Sheet.Portal>
    </Sheet>
  )
}

export function SheetRecipes() {
  const [snap, setSnap] = createSignal(snapPoints[0]!)
  const [acceptSnap, setAcceptSnap] = createSignal(true)
  const [location, setLocation] = createSignal('office')
  return (
    <div class="example-actions">
      <GestureExample
        name="Swipe to dismiss"
        description="Swipe down on this panel or drag its button toward the edge."
        snapPoints={[0.45]}
      />
      <GestureExample
        name="Snap positions"
        description="Drag the button up or down. Choose a size with the arrow keys, Enter, or Space."
        snapPoints={snapPoints}
        snap={snap()}
        onSnapChange={(next) => {
          if (acceptSnap()) setSnap(next)
        }}
      >
        <CheckboxField
          label="Accept size changes"
          checked={acceptSnap()}
          onCheckedChange={setAcceptSnap}
        />
        <SelectField
          label="Meeting location"
          choices={locations}
          value={location()}
          onValueChange={(next) => {
            if (next) setLocation(next)
          }}
        />
      </GestureExample>
      <GestureExample
        name="Scrollable content"
        description="Scroll through the list. At the top, start a new swipe down to dismiss."
        snapPoints={[0.55]}
      >
        <ol>
          <For each={Array.from({ length: 36 }, (_, index) => index + 1)}>
            {(index) => <li>Sample record {index}</li>}
          </For>
        </ol>
      </GestureExample>
      <GestureExample
        name="Rejected dismissal"
        description="Swipe down to see the panel return. Enable dismissal to allow it to close."
        snapPoints={[0.45]}
        rejectDismissal
      />
    </div>
  )
}
