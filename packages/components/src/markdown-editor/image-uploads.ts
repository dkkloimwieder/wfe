import { createMemo, createSignal, onCleanup, untrack } from 'solid-js'
import {
  finishMarkdownImageUpload,
  isMarkdownImageUploadUrl,
  markdownUploadMarkers,
} from '../markdown/uploads'
import type { MarkdownImageUpload, MarkdownImageUploadResult } from './types'

type Result = MarkdownImageUploadResult
export type ImageUploadSettlement = {
  id: string
  url: string
  before: string
  next: string
}

type Upload = {
  state: 'uploading' | 'error' | 'done'
  message?: string
  retry?: () => void
}
type Slot = { apply?: MarkdownImageUpload['complete'] }

function uploadRequest(id: string, slot: Slot): MarkdownImageUpload {
  return { id, complete: (result) => slot.apply?.(result) ?? false }
}

export function createImageUploads(options: {
  value: () => string
  request: (next: string) => string
  settle: (id: string, url: string) => boolean
  blocked: () => boolean
  invalidAddress: () => string
  failed: () => string
  unavailable: () => string
  rejected: () => string
}) {
  const [uploads, setUploads] = createSignal<ReadonlyMap<string, Upload>>(
    new Map(),
  )
  const slots = new Map<string, Slot>()
  const anchors = createMemo(() => markdownUploadMarkers(options.value()), {
    equals: (previous, next) =>
      previous.length === next.length &&
      previous.every(
        ({ id, label }, index) =>
          id === next[index]?.id && label === next[index]?.label,
      ),
  })
  const items = createMemo(() => {
    const records = uploads()
    const unique = new Map(anchors().map(({ id, label }) => [id, label]))
    return Array.from(unique, ([id, label]) => ({
      id,
      label,
      upload: records.get(id) ?? {
        state: 'error' as const,
        message: options.unavailable(),
      },
    }))
  })
  const pending = () =>
    items().filter(({ upload }) => upload.state === 'uploading').length
  const failed = () =>
    items().filter(({ upload }) => upload.state === 'error').length
  function update(id: string, upload: Upload) {
    setUploads((previous) => new Map(previous).set(id, upload))
  }

  function showError(id: string, message: string, retry?: () => void) {
    update(id, { state: 'error', message, retry })
  }

  function finish(id: string, url: string) {
    const present = untrack(anchors).some((anchor) => anchor.id === id)
    if (options.settle(id, url)) {
      update(id, { state: 'done' })
      return present
    }
    showError(id, options.rejected(), () => finish(id, url))
    return false
  }

  function start(id: string, send: (upload: MarkdownImageUpload) => void) {
    const slot: Slot = {}
    slots.set(id, slot)
    function complete(result: Result) {
      slot.apply = undefined
      slots.delete(id)
      if ('error' in result) {
        showError(id, result.error || options.failed(), () =>
          start(id, result.retry),
        )
        return untrack(anchors).some((anchor) => anchor.id === id)
      }
      if (!isMarkdownImageUploadUrl(result.url)) {
        showError(id, options.invalidAddress())
        return false
      }
      return finish(id, result.url)
    }
    slot.apply = (result) => untrack(() => complete(result))
    try {
      send(uploadRequest(id, slot))
    } catch (error) {
      if (!slot.apply) throw error
      slot.apply = undefined
      slots.delete(id)
      showError(id, options.failed())
    }
  }

  function retry(id: string) {
    if (options.blocked()) return
    const upload = uploads().get(id)
    if (upload?.state !== 'error' || !upload.retry) return
    update(id, { state: 'uploading' })
    try {
      upload.retry()
    } catch {
      showError(id, options.failed(), upload.retry)
    }
  }

  function remove(id: string) {
    if (options.blocked()) return false
    const value = untrack(options.value)
    const next = finishMarkdownImageUpload(value, id, null)
    if (value === next) return false
    const answer = options.request(next)
    return !markdownUploadMarkers(answer).some((marker) => marker.id === id)
  }

  onCleanup(() => {
    for (const slot of slots.values()) slot.apply = undefined
    slots.clear()
  })

  function reserve(ids: readonly string[]) {
    setUploads((previous) => {
      const next = new Map(previous)
      for (const id of ids) next.set(id, { state: 'uploading' })
      return next
    })
  }

  function abandon(ids: readonly string[]) {
    setUploads((previous) => {
      const next = new Map(previous)
      for (const id of ids) next.delete(id)
      return next
    })
  }

  return {
    anchors,
    items,
    pending,
    failed,
    reserve,
    abandon,
    start,
    retry,
    remove,
  }
}
