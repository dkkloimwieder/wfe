import { lazy, Loading, Show } from 'solid-js'
import { InlineAlert, Field } from '@wfe/components'
import { MarkdownView } from '@wfe/components/markdown'
import type { MarkdownEditorProps } from '@wfe/components/markdown-editor'
import { LoadingArea } from '../loading/LoadingArea'

export function Refusal(props: { message?: string }) {
  return (
    <Show when={props.message}>
      <InlineAlert tone="error" announce="assertive">
        {props.message}
      </InlineAlert>
    </Show>
  )
}

const MarkdownEditor = lazy(() =>
  import('@wfe/components/markdown-editor').then(({ MarkdownEditor }) => ({
    default: MarkdownEditor,
  })),
)
const denyLink = () => false
type ImageSource = (path: string) => string | undefined
const imageAccept = 'image/png,image/jpeg,image/gif,image/webp,image/avif'
const imageMaxFileSize = 10 * 1024 * 1024

export function Markdown(props: { value: string; imageSource?: ImageSource }) {
  return (
    <MarkdownView
      value={props.value}
      readonly
      allowLink={denyLink}
      allowImage={(path) => Boolean(props.imageSource?.(path))}
      imageSource={(path) => props.imageSource?.(path)}
    />
  )
}

export function MarkdownInput(
  props: Pick<
    MarkdownEditorProps,
    'label' | 'value' | 'onValueChange' | 'onImageUpload'
  > & {
    imageSource?: ImageSource
    onValidityChange?: (valid: boolean) => void
  },
) {
  return (
    <Field>
      <span class="ui-label" data-ui-text="system">
        {props.label}
      </span>
      <Loading fallback={<LoadingArea size="small" label="Loading editor" />}>
        <MarkdownEditor
          label={props.label}
          value={props.value}
          onValueChange={props.onValueChange}
          allowLink={denyLink}
          allowImage={(path) => Boolean(props.imageSource?.(path))}
          imageSource={(path) => props.imageSource?.(path)}
          onImageUpload={props.onImageUpload}
          imageAccept={imageAccept}
          imageMaxFileSize={imageMaxFileSize}
          onDraftChange={(draft) => {
            const valid =
              !draft.marked &&
              draft.pendingUploads === 0 &&
              draft.failedUploads === 0
            props.onValidityChange?.(valid)
          }}
          compact
        />
      </Loading>
    </Field>
  )
}
