import {
  AttachmentList,
  Button,
  Dialog,
  Field,
  FormActions,
  HelpText,
  InlineAlert,
  Label,
  SwitchField,
} from '@wfe/components'
import { MarkdownEditor } from '@wfe/components/markdown-editor'
import type {
  MarkdownDraftState,
  MarkdownEditorHandle,
} from '@wfe/components/markdown-editor'
import { MarkdownView } from '@wfe/components/markdown'
import { createSignal, onSettled, Show } from 'solid-js'
import catDrawing from '../../shared/appearance/cat-drawing.svg?no-inline'
import type { GalleryState } from './catalog'
import {
  createIssueImageUploads,
  issueImageAccept,
  issueImageMaxFileSize,
} from './issueImageUploads'

const sample = `## Release draft

- [ ] Review the summary
- [x] Book the review

Read [the guide][guide] or visit www.example.com.

| Area | Status |
| :--- | ---: |
| Docs | **Ready** |

![A drawing of a cat](${catDrawing})

[guide]: /guide
`

const originalDescription = 'First line\n\nSecond line.'
const allowSampleImage = (source: string) => source === catDrawing

function CommentForm() {
  const [posted, setPosted] = createSignal('')
  return (
    <form
      class="example-stack"
      onSubmit={(event) => {
        event.preventDefault()
        const comment = new FormData(event.currentTarget).get('comment')
        setPosted(typeof comment === 'string' ? comment : '')
      }}
    >
      <Field>
        <Label>Comment</Label>
        <MarkdownEditor name="comment" compact />
        <HelpText>Choose Markdown to edit the source.</HelpText>
      </Field>
      <FormActions>
        <Button type="submit" tone="primary">
          Post comment
        </Button>
        <Button type="reset">Reset comment</Button>
      </FormActions>
      <output aria-label="Posted comment">{posted()}</output>
    </form>
  )
}

function DescriptionRecipe() {
  const [accepted, setAccepted] = createSignal(originalDescription)
  const [editing, setEditing] = createSignal(false)
  const [choice, setChoice] = createSignal(false)
  const [result, setResult] = createSignal('')
  let marked = false
  let reject = false
  let handle: MarkdownEditorHandle | undefined

  function beforeUnload(event: BeforeUnloadEvent) {
    if (!marked) return
    event.preventDefault()
    event.returnValue = ''
  }

  onSettled(() => {
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  })

  function edit() {
    setEditing(true)
    setResult('')
  }

  function close() {
    if (marked) setChoice(true)
    else setEditing(false)
  }

  function trackDraft(draft: MarkdownDraftState) {
    marked = draft.marked
  }

  function returnToDraft() {
    setChoice(false)
    handle?.focusMarked()
  }

  function discard() {
    handle?.discardMarked()
    marked = false
    setChoice(false)
    setEditing(false)
  }

  return (
    <section class="example-stack" aria-labelledby="markdown-description-title">
      <h3 id="markdown-description-title">In-place description</h3>
      <Show
        when={editing()}
        fallback={
          <>
            <MarkdownView value={accepted()} />
            <FormActions>
              <Button onClick={edit}>Edit description</Button>
            </FormActions>
          </>
        }
      >
        <form
          class="example-stack"
          onSubmit={(event) => {
            event.preventDefault()
            setResult('Saved the accepted description.')
          }}
        >
          <MarkdownEditor
            value={accepted()}
            label="Description"
            name="description"
            compact
            controlsRef={(controls) => {
              handle = controls
            }}
            onDraftChange={trackDraft}
            onValueChange={(next) => {
              if (reject) {
                reject = false
                setResult('The description kept its previous text.')
                return false
              }
              setAccepted(next)
              setResult('Accepted the update.')
              return undefined
            }}
          />
          <FormActions>
            <Button type="submit" tone="primary">
              Save description
            </Button>
            <Button
              onClick={() => {
                reject = true
                setResult('The next edit will be rejected.')
              }}
            >
              Reject next edit
            </Button>
            <Button onClick={close}>Close</Button>
          </FormActions>
          <Show when={choice()}>
            <InlineAlert tone="warning" announce="polite">
              The description contains a marked edit.
            </InlineAlert>
            <FormActions>
              <Button onClick={returnToDraft}>Go back</Button>
              <Button onClick={discard}>Discard marked edit</Button>
            </FormActions>
          </Show>
          <output aria-label="Description result">{result()}</output>
        </form>
      </Show>
    </section>
  )
}

export function MarkdownEditorExample(props: { state?: GalleryState }) {
  const [rtl, setRtl] = createSignal(false)
  const [draft, setDraft] = createSignal(sample)
  const [fails, setFails] = createSignal(false)
  const images = createIssueImageUploads(fails)
  const allowImage = (src: string) =>
    allowSampleImage(src) || images.allowImage(src)
  return (
    <div class="example-stack">
      <section
        class="example-stack"
        aria-label="Markdown editing sample"
        dir={rtl() ? 'rtl' : undefined}
      >
        <MarkdownEditor
          label="Release draft"
          name="release-draft"
          value={draft()}
          onValueChange={(next) => {
            setDraft(next)
          }}
          allowImage={allowImage}
          imageSource={images.imageSource}
          onImageUpload={(file, upload) =>
            images.send('sample', file, upload, (rewrite) => setDraft(rewrite))
          }
          imageAccept={issueImageAccept}
          imageMaxFileSize={issueImageMaxFileSize}
          disabled={props.state === 'disabled'}
          readonly={props.state === 'readonly'}
          invalid={props.state === 'invalid'}
        />
        <Show when={images.items('sample').length}>
          <AttachmentList
            label="Release images"
            items={images.items('sample')}
          />
        </Show>
        <FormActions>
          <SwitchField
            label="Fail image uploads"
            checked={fails()}
            onCheckedChange={setFails}
          />
          <Button
            aria-pressed={rtl() ? 'true' : 'false'}
            onClick={() => setRtl(!rtl())}
          >
            Right to left
          </Button>
        </FormActions>
      </section>
      <section class="example-stack" aria-labelledby="markdown-comment-title">
        <h3 id="markdown-comment-title">Compact comment form</h3>
        <CommentForm />
        <Dialog>
          <Dialog.Trigger>Comment in a dialog</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay />
            <Dialog.Content>
              <Dialog.Title>New comment</Dialog.Title>
              <CommentForm />
              <Dialog.CloseButton aria-label="Done">Done</Dialog.CloseButton>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog>
      </section>
      <DescriptionRecipe />
    </div>
  )
}
