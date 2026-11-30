import { onCleanup, onFlush } from 'solid-js'

type InputRef = () => HTMLInputElement | undefined

export function createPickerFormEvents(
  textInput: InputRef | undefined,
  ...valueInputs: InputRef[]
) {
  let notifying: InputEvent | undefined
  let alive = true
  onCleanup(() => {
    alive = false
  })

  function commit(update: () => void) {
    const previousText = textInput?.()?.value
    const previousValues = valueInputs.map((read) => read()?.value)
    update()
    onFlush(() => {
      if (!alive) return
      const input = textInput?.()
      const textChanged = input?.isConnected && input.value !== previousText
      const valueInput = valueInputs
        .map((read) => read())
        .find(
          (node, index) =>
            node?.isConnected && node.value !== previousValues[index],
        )
      if (textChanged) {
        const Input = input.ownerDocument.defaultView?.InputEvent ?? InputEvent
        const event = new Input('input', { bubbles: true, composed: true })
        notifying = event
        try {
          input.dispatchEvent(event)
        } finally {
          notifying = undefined
        }
      }
      const target = valueInput ?? (textChanged ? input : undefined)
      if (target?.isConnected) {
        const Change = target.ownerDocument.defaultView?.Event ?? Event
        target.dispatchEvent(new Change('change', { bubbles: true }))
      }
    })
  }

  return { commit, isNotification: (event: InputEvent) => event === notifying }
}
