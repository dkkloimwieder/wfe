import { createSignal, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { InlineAlert } from '../components/Display'
import { FormActions } from '../components/FormLayout'
import { Icon } from '../components/Icon'
import { Button, Field, Input, Label } from '../components/NativeFields'
import { Popover } from '../components/Popover'
import { iconLink } from '../icons'
import { resolveUrl } from '../markdown/urls'
import type { LinkPolicy } from '../markdown/urls'
import type { MarkdownEditorMessages } from './types'

export type LinkDraft = {
  url: string
  label: string
  image: boolean
  apply: (url: string, label: string) => 'stale' | 'rejected' | undefined
}

export function createLinkEditor(options: {
  blocked: () => boolean
  select: (imageOnly: boolean) => LinkDraft | undefined
}) {
  const [draft, setDraft] = createSignal<LinkDraft>()
  const [url, setUrl] = createSignal('')
  const [label, setLabel] = createSignal('')
  const [error, setError] = createSignal<
    'invalidAddress' | 'staleLink' | 'rejectedLink'
  >()
  return {
    draft,
    url,
    label,
    error,
    setUrl,
    setLabel,
    open(imageOnly = false) {
      if (options.blocked()) return false
      const next = options.select(imageOnly)
      if (!next) return false
      setUrl(next.url)
      setLabel(next.label)
      setError(undefined)
      setDraft(next)
      return true
    },
    close: () => setDraft(undefined),
    apply(next: string, policy: LinkPolicy) {
      const current = draft()
      if (!current || options.blocked()) return false
      if (
        next &&
        !(current.image && next === current.url) &&
        !resolveUrl(next, policy, current.image)
      ) {
        setError('invalidAddress')
        return false
      }
      const text = label().replace(/[\r\n]+/g, ' ')
      const result = current.apply(next, current.image ? text : text || next)
      if (result) {
        setError(result === 'stale' ? 'staleLink' : 'rejectedLink')
        return false
      }
      setDraft(undefined)
      return true
    },
  }
}

type LinkEditorProps = {
  editor: ReturnType<typeof createLinkEditor>
  policy: LinkPolicy
  messages: MarkdownEditorMessages
  disabled: boolean
  tabIndex: number
  refocus: () => void
  preserveSelection: JSX.EventHandler<HTMLButtonElement, PointerEvent>
}

export function LinkEditor(props: LinkEditorProps) {
  const editor = props.editor
  const image = () => editor.draft()?.image
  let address: HTMLInputElement | undefined

  function apply(next: string) {
    if (!editor.apply(next, props.policy)) address?.focus()
  }

  return (
    <Popover
      open={Boolean(editor.draft())}
      onOpenChange={(open) => {
        if (open) editor.open()
        else editor.close()
      }}
      placement="bottom-start"
    >
      <Popover.Trigger
        kind="icon"
        aria-label={props.messages.link}
        title={props.messages.link}
        aria-keyshortcuts="Control+K Meta+K"
        data-format="link"
        tabindex={props.tabIndex}
        disabled={props.disabled}
        onPointerDown={props.preserveSelection}
      >
        <Icon glyph={iconLink} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            address?.focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            props.refocus()
          }}
        >
          <Popover.Title>
            {image() ? props.messages.editImage : props.messages.editLink}
          </Popover.Title>
          <Popover.Description>
            {props.messages.linkDescription}
          </Popover.Description>
          <div class="ui-form" data-ui="">
            <Field>
              <Label>
                {image()
                  ? props.messages.imageDescription
                  : props.messages.linkText}
              </Label>
              <Input value={editor.label()} onValueChange={editor.setLabel} />
            </Field>
            <Field>
              <Label>{props.messages.address}</Label>
              <Input
                ref={(node) => {
                  address = node
                }}
                value={editor.url()}
                onValueChange={editor.setUrl}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.isComposing) return
                  event.preventDefault()
                  apply(editor.url())
                }}
              />
            </Field>
            <Show when={editor.error()}>
              {(error) => (
                <InlineAlert tone="error" announce="polite">
                  {props.messages[error()]}
                </InlineAlert>
              )}
            </Show>
            <FormActions>
              <Button tone="primary" onClick={() => apply(editor.url())}>
                {props.messages.apply}
              </Button>
              <Button onClick={() => apply('')}>
                {image()
                  ? props.messages.removeImage
                  : props.messages.removeLink}
              </Button>
              <Popover.CloseButton aria-label={props.messages.cancel}>
                {props.messages.cancel}
              </Popover.CloseButton>
            </FormActions>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  )
}
