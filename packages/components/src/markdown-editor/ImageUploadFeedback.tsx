import { For, Show } from 'solid-js'
import { FormActions } from '../components/FormLayout'
import { Button } from '../components/NativeFields'
import type { createImageUploads } from './image-uploads'
import type { MarkdownEditorMessages } from './types'

export function ImageUploadFeedback(props: {
  uploads: ReturnType<typeof createImageUploads>
  messages: MarkdownEditorMessages
  blocked: boolean
  refocus: () => void
}) {
  const active = () =>
    props.uploads.items().filter(({ upload }) => upload.state !== 'done')
  return (
    <Show when={active().length}>
      <ul class="ui-file-list" data-slot="markdown-image-uploads">
        <For each={active()} keyed={(item) => item.id}>
          {(item) => (
            <li
              data-slot="markdown-image-upload"
              data-state={item().upload.state}
            >
              <span class="ui-file-name" data-ui-text="value">
                {item().label}
              </span>
              <span
                role="status"
                class={
                  item().upload.state === 'error' ? 'ui-field-error' : 'ui-help'
                }
              >
                {item().upload.state === 'error'
                  ? item().upload.message
                  : props.messages.uploadingImage}
              </span>
              <FormActions>
                <Show when={item().upload.retry}>
                  <Button
                    type="button"
                    disabled={props.blocked}
                    onClick={() => {
                      props.uploads.retry(item().id)
                      props.refocus()
                    }}
                  >
                    {props.messages.retryImage}
                  </Button>
                </Show>
                <Button
                  type="button"
                  disabled={props.blocked}
                  onClick={() => {
                    if (props.uploads.remove(item().id)) props.refocus()
                  }}
                >
                  {props.messages.removeImage}
                </Button>
              </FormActions>
            </li>
          )}
        </For>
      </ul>
    </Show>
  )
}
