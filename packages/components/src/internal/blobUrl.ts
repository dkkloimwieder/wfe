import { createEffect, createMemo, createSignal, type Accessor } from 'solid-js'

/** Only the browser effect owns a URL, for exactly one Blob identity. */
export function createBlobUrl(blob: Accessor<Blob | undefined>) {
  const [url, setUrl] = createSignal<string>()
  const identity = createMemo(blob)
  createEffect(identity, (current) => {
    if (!current || typeof URL.createObjectURL !== 'function') {
      setUrl(undefined)
      return
    }
    const objectUrl = URL.createObjectURL(current)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  })
  return url
}
