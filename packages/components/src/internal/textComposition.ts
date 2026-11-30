import { createSignal, untrack } from 'solid-js'
import { restoreTextValue } from './controlledText'

const composingInputs = new WeakSet<EventTarget>()

export function isCompositionKey(event: KeyboardEvent) {
  return (
    event.isComposing ||
    event.keyCode === 229 ||
    (event.target !== null && composingInputs.has(event.target))
  )
}

export function createTextComposition(
  accepted: () => string,
  commit: (value: string) => void,
  restoreOnEdit = true,
) {
  const [draft, setDraft] = createSignal<string>()
  let started = false
  let endedWith: string | undefined

  function start(input: HTMLInputElement) {
    started = true
    endedWith = undefined
    composingInputs.add(input)
    setDraft(input.value)
  }

  function end(input: HTMLInputElement) {
    if (!composingInputs.delete(input)) return
    started = false
    const previousDraft = untrack(draft)
    endedWith = input.value
    if (input.value !== untrack(accepted)) commit(input.value)
    setDraft(undefined)
    // The binding applies a changed accepted value after the owner settles.
    // Restore explicitly if rejection keeps the value that was already bound.
    const value = untrack(accepted)
    if (restoreOnEdit && value === previousDraft) restoreTextValue(input, value)
  }

  function edit(input: HTMLInputElement, event: InputEvent) {
    if (started || event.isComposing) {
      composingInputs.add(input)
      setDraft(input.value)
      return
    }
    const echo =
      (event.inputType === 'insertCompositionText' ||
        event.inputType === 'insertFromComposition') &&
      endedWith !== undefined &&
      input.value === endedWith
    endedWith = undefined
    if (composingInputs.has(input)) {
      end(input)
      endedWith = undefined
    } else {
      if (!echo) commit(input.value)
      if (restoreOnEdit) restoreTextValue(input, untrack(accepted))
    }
  }

  return { value: () => draft() ?? accepted(), start, end, edit }
}
