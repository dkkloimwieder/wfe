import { createMemo, flush, onCleanup, Show } from 'solid-js'
import { Badge, Combobox } from '@wfe/components'
import type { MarkdownEditorProps } from '@wfe/components/markdown-editor'
import { priorities, statuses, types } from './store'
import type { Tracker } from './store'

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
