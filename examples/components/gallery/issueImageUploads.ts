import type { Attachment } from '@wfe/components'
import { finishMarkdownImageUpload } from '@wfe/components/markdown'
import type { MarkdownImageUpload } from '@wfe/components/markdown-editor'
import { createSignal, flush, onCleanup } from 'solid-js'

export const issueImageAccept =
  'image/png,image/jpeg,image/gif,image/webp,image/avif'
export const issueImageMaxFileSize = 10 * 1024 * 1024
const path = '/issue-attachments/'

type IssueImage = {
  key: string
  attachment: Attachment
  display?: string
}

export function createIssueImageUploads(
  fails: () => boolean,
  onComplete?: (key: string, file: File) => void,
) {
  const [images, setImages] = createSignal<ReadonlyMap<string, IssueImage>>(
    new Map(),
  )
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const objectUrls = new Set<string>()

  function update(id: string, image: IssueImage) {
    setImages((current) => new Map(current).set(id, image))
  }

  function send(
    key: string,
    file: File,
    upload: MarkdownImageUpload,
    writeDetached: (rewrite: (text: string) => string) => void,
  ) {
    const id = upload.id
    function start(attempt: MarkdownImageUpload) {
      update(id, {
        key,
        attachment: { id, file, state: 'uploading', progress: 0 },
      })
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id)
          if (fails()) {
            const message = 'The simulated upload failed.'
            update(id, {
              key,
              attachment: { id, file, state: 'error', message },
            })
            attempt.complete({ error: message, retry: start })
            return
          }
          const display = URL.createObjectURL(file)
          objectUrls.add(display)
          const url = path + id
          flush(() =>
            update(id, {
              key,
              attachment: { id, file, state: 'done' },
              display,
            }),
          )
          onComplete?.(key, file)
          if (!attempt.complete({ url })) {
            writeDetached((text) => finishMarkdownImageUpload(text, id, url))
          }
        }, 1500),
      )
    }
    start(upload)
  }

  onCleanup(() => {
    for (const timer of timers.values()) clearTimeout(timer)
    for (const url of objectUrls) URL.revokeObjectURL(url)
  })

  const display = (url: string) =>
    url.startsWith(path)
      ? images().get(url.slice(path.length))?.display
      : undefined

  return {
    send,
    remove: (id: string | number) => {
      const image = images().get(String(id))
      if (!image?.display) return false
      URL.revokeObjectURL(image.display)
      objectUrls.delete(image.display)
      setImages((current) => {
        const next = new Map(current)
        next.delete(String(id))
        return next
      })
      return true
    },
    items: (key: string) =>
      [...images().values()]
        .filter((image) => image.key === key)
        .map((image) => image.attachment),
    allowImage: (url: string) => Boolean(display(url)),
    imageSource: display,
    downloadUrl: (id: string | number) => images().get(String(id))?.display,
  }
}

export type IssueImageUploads = ReturnType<typeof createIssueImageUploads>
