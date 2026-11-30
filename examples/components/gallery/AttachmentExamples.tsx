import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  Show,
} from 'solid-js'
import {
  AttachmentList,
  Avatar,
  Button,
  CheckboxField,
  FileInput,
  FormActions,
  ImageCrop,
  cropImage,
  type Attachment,
  type CropRectangle,
} from '@wfe/components'
import catDrawing from '../../shared/appearance/cat-drawing.svg'
import type { GalleryState } from './catalog'

type ExampleProps = { state?: GalleryState }

function CropRecipe(
  props: ExampleProps & { src: string | File; square?: boolean },
) {
  const [value, setValue] = createSignal<CropRectangle | undefined>(() =>
    typeof props.src === 'string'
      ? { x: 32, y: 24, width: 96, height: 96 }
      : undefined,
  )
  const [accept, setAccept] = createSignal(true)
  const [blob, setBlob] = createSignal<Blob>()
  const [preview, setPreview] = createSignal<string>()
  const [result, setResult] = createSignal('')
  let image: HTMLImageElement | undefined
  let alive = true
  let exportVersion = 0
  onCleanup(() => {
    alive = false
  })
  createEffect(blob, (value) => {
    if (!value) return
    const url = URL.createObjectURL(value)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  })

  async function exportCrop() {
    if (!image?.naturalWidth) return
    const rect = value() ?? {
      x: 0,
      y: 0,
      width: image.naturalWidth,
      height: image.naturalHeight,
    }
    const version = ++exportVersion
    try {
      const cropped = await cropImage(image, rect)
      if (!alive || version !== exportVersion) return
      setBlob(cropped)
      setResult(
        `Saved ${Math.round(rect.width)} × ${Math.round(rect.height)} pixels`,
      )
    } catch {
      if (alive && version === exportVersion)
        setResult('The crop could not be saved.')
    }
  }
  return (
    <>
      <ImageCrop
        src={props.src}
        alt={
          typeof props.src === 'string' ? 'A drawing of a cat' : props.src.name
        }
        value={value()}
        aspectRatio={props.square ? 1 : undefined}
        imageRef={(node) => {
          image = node
        }}
        disabled={props.state === 'disabled'}
        readonly={props.state === 'readonly'}
        invalid={props.state === 'invalid'}
        onChange={(next) => {
          if (!accept()) {
            setResult('Crop change rejected')
            return false
          }
          ++exportVersion
          setValue(next)
          setResult('')
          return true
        }}
      />
      <CheckboxField
        label="Accept crop changes"
        checked={accept()}
        onCheckedChange={setAccept}
      />
      <FormActions>
        <Button
          type="button"
          onClick={() => {
            void exportCrop()
          }}
        >
          Export crop
        </Button>
        <Show when={preview()}>
          <Avatar src={preview()} alt="Cropped preview" />
        </Show>
      </FormActions>
      <output aria-label="Crop result">{result()}</output>
    </>
  )
}

export function ImageCropExample(props: ExampleProps) {
  return (
    <section class="example-stack" aria-label="Cat drawing crop">
      <CropRecipe src={catDrawing} state={props.state} square />
    </section>
  )
}

function FileComposition(props: ExampleProps) {
  const [attachments, setAttachments] = createSignal<readonly Attachment[]>([])
  const [submitted, setSubmitted] = createSignal('')
  const files = createMemo(() => attachments().map((item) => item.file))
  const image = createMemo(() =>
    files().find((file) => file.type.startsWith('image/')),
  )
  let nextId = 0
  return (
    <section class="example-stack" aria-label="Select and crop attachments">
      <h3>Select and crop attachments</h3>
      <form
        class="example-stack"
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted(`${files().length} files selected`)
        }}
      >
        <FileInput
          label="Source files"
          accept="image/*,text/plain"
          multiple
          showFiles={false}
          files={files()}
          disabled={props.state === 'disabled'}
          readonly={props.state === 'readonly'}
          onFilesChange={(next) =>
            setAttachments((current) =>
              next.map(
                (file) =>
                  current.find((item) => item.file === file) ?? {
                    id: nextId++,
                    file,
                    state: 'idle',
                  },
              ),
            )
          }
        />
        <AttachmentList
          items={attachments()}
          label="Selected files"
          disabled={props.state === 'disabled'}
          readonly={props.state === 'readonly'}
          onRemove={(item) => {
            setAttachments((current) =>
              current.filter(({ id }) => id !== item.id),
            )
          }}
        />
        <Show when={image()} keyed>
          {(file) => <CropRecipe src={file} state={props.state} />}
        </Show>
        <FormActions>
          <Button type="submit">Review selection</Button>
        </FormActions>
        <output aria-label="Selected file result">{submitted()}</output>
      </form>
    </section>
  )
}

export function AttachmentListExample(props: ExampleProps) {
  const [items, setItems] = createSignal<readonly Attachment[]>([
    {
      id: 'notes',
      file: new File(['Review notes'], 'notes.txt', { type: 'text/plain' }),
      state: 'done',
    },
    {
      id: 'plan',
      file: new File(['Project plan'], 'project-plan.txt', {
        type: 'text/plain',
      }),
      state: 'idle',
    },
  ])
  const [accept, setAccept] = createSignal(true)
  const [result, setResult] = createSignal('')
  const timers = new Map<Attachment['id'], ReturnType<typeof setInterval>>()
  onSettled(() => {
    const controller = new AbortController()
    void fetch(catDrawing, { signal: controller.signal })
      .then((response) => response.blob())
      .then((blob) => {
        if (controller.signal.aborted) return
        const file = new File([blob], 'cat-drawing.svg', {
          type: 'image/svg+xml',
        })
        setItems((current) => [{ id: 'cat', file, state: 'done' }, ...current])
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult('The sample drawing did not load.')
      })
    return () => controller.abort()
  })
  onCleanup(() => {
    for (const timer of timers.values()) clearInterval(timer)
    timers.clear()
  })
  function replace(item: Attachment) {
    setItems((current) =>
      current.map((entry) => (entry.id === item.id ? item : entry)),
    )
  }
  function stop(id: Attachment['id']) {
    const timer = timers.get(id)
    if (timer !== undefined) clearInterval(timer)
    timers.delete(id)
  }
  function upload(item: Attachment) {
    if (timers.has(item.id)) return
    let progress = 0
    replace({ ...item, state: 'uploading', progress })
    timers.set(
      item.id,
      setInterval(() => {
        progress += 25
        if (progress < 100) {
          replace({ ...item, state: 'uploading', progress })
          return
        }
        stop(item.id)
        replace(
          item.state === 'idle' && item.id === 'plan'
            ? { ...item, state: 'error', message: 'Upload timed out.' }
            : { ...item, state: 'done' },
        )
      }, 180),
    )
  }
  const locked = () => props.state === 'disabled' || props.state === 'readonly'
  return (
    <div class="example-stack">
      <section class="example-stack" aria-label="Attachment upload example">
        <AttachmentList
          items={items()}
          label="Project attachments"
          disabled={props.state === 'disabled'}
          readonly={props.state === 'readonly'}
          invalid={props.state === 'invalid'}
          onRetry={upload}
          onRemove={(item) => {
            if (!accept()) {
              setResult('Removal rejected')
              return false
            }
            stop(item.id)
            setItems((current) => current.filter(({ id }) => id !== item.id))
            setResult('Attachment removed')
            return true
          }}
        />
        <CheckboxField
          label="Accept removals"
          checked={accept()}
          onCheckedChange={setAccept}
        />
        <FormActions>
          <Button
            onClick={() => {
              for (const item of items())
                if (item.state === 'idle') upload(item)
            }}
            disabled={
              locked() || !items().some(({ state }) => state === 'idle')
            }
          >
            Upload attachments
          </Button>
        </FormActions>
        <output aria-label="Attachment result">{result()}</output>
      </section>
      <FileComposition state={props.state} />
    </div>
  )
}
