import { createMemo, flush, lazy, Loading, onCleanup, Show } from 'solid-js'
import { Badge, Combobox, InlineAlert } from '@wfe/components'
import { MarkdownView } from '@wfe/components/markdown'
import type { MarkdownEditorProps } from '@wfe/components/markdown-editor'
import { priorities, statuses, types } from './store'
import type { Tracker } from './store'

const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const dateFormat = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: browserZone,
  timeZoneName: 'short',
})
export const formatDate = (value: string) =>
  value ? dateFormat.format(new Date(value)) : '—'

export function choices(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }))
}
const labels = {
  status: Object.fromEntries(
    Object.entries(statuses).map(([code, status]) => [code, status.label]),
  ),
  type: types,
  priority: priorities,
}
export const statusChoices = choices(labels.status)
export const typeChoices = choices(types)
export const priorityChoices = choices(priorities)
type BadgeKind = keyof typeof labels
export const badgeColor = (kind: BadgeKind, code: string) =>
  `var(--tracker-${kind}-${code})`
type BadgeTone = 'neutral' | 'warning' | 'error' | 'success'
const badgeTones: Partial<Record<BadgeKind, Record<string, BadgeTone>>> = {
  status: {
    backlog: 'neutral',
    ready: 'neutral',
    in_progress: 'neutral',
    review: 'warning',
    done: 'success',
    cancelled: 'neutral',
  },
  priority: {
    urgent: 'error',
    high: 'warning',
    normal: 'neutral',
    low: 'neutral',
  },
}
export function TrackerBadge(props: { kind: BadgeKind; code: string }) {
  return (
    <Badge
      tone={badgeTones[props.kind]?.[props.code]}
      style={
        props.kind === 'type'
          ? { color: badgeColor(props.kind, props.code) }
          : undefined
      }
    >
      {(labels[props.kind] as Record<string, string>)[props.code]}
    </Badge>
  )
}

export type Choice = {
  value: string
  label: string
  badge?: { kind: BadgeKind; code: string }
}
export function Picker(props: {
  label: string
  choices: readonly Choice[]
  value: string
  onChange: (value: string) => void
}) {
  const selected = createMemo(
    () => props.choices.find((choice) => choice.value === props.value) ?? null,
  )
  return (
    <Combobox<Choice>
      options={[...props.choices]}
      optionValue="value"
      optionTextValue="label"
      optionLabel="label"
      value={selected()}
      onChange={(choice) => props.onChange(choice?.value ?? '')}
      itemComponent={({ item }) => (
        <Combobox.Item item={item}>
          <Combobox.ItemLabel>
            <Show when={item.rawValue.badge} fallback={item.rawValue.label}>
              {(badge) => (
                <TrackerBadge kind={badge().kind} code={badge().code} />
              )}
            </Show>
          </Combobox.ItemLabel>
          <Combobox.ItemIndicator />
        </Combobox.Item>
      )}
    >
      <Combobox.Label>{props.label}</Combobox.Label>
      <Combobox.Control decoration="primary">
        <Combobox.Input />
        <Combobox.Trigger
          aria-label={`Show ${props.label.toLowerCase()} choices`}
        >
          <Combobox.Icon />
        </Combobox.Trigger>
      </Combobox.Control>
      <Combobox.Portal>
        <Combobox.Content>
          <Combobox.Listbox />
        </Combobox.Content>
      </Combobox.Portal>
    </Combobox>
  )
}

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

export function useDraftImages(
  store: Tracker,
  owners: () => readonly string[],
) {
  const draft = crypto.randomUUID()
  onCleanup(() => store.discardFiles(draft))
  const onImageUpload: NonNullable<MarkdownEditorProps['onImageUpload']> = (
    file,
    upload,
  ) => {
    const image = store.attach(draft, file)
    flush()
    upload.complete({ url: image.path })
  }
  return {
    imageSource: (path: string) =>
      store.imageSource(path, [draft, ...owners()]),
    onImageUpload,
    save: (owner: string) => store.transferFiles(draft, owner),
  }
}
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
    <Loading fallback={<p role="status">Loading editor…</p>}>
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
  )
}
