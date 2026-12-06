import { createSignal, For, Show, untrack } from 'solid-js'
import {
  Button,
  DateTimePicker,
  Field,
  FormActions,
  FormGrid,
  Input,
  Label,
  SwitchField,
} from '@wfe/components'
import { createForm } from '@wfe/form'
import {
  MarkdownInput,
  Picker,
  priorityChoices,
  Refusal,
  typeChoices,
  useDraftImages,
} from './controls'
import { dateFields, issueDefaults, people, priorities, types } from './store'
import type {
  DateField,
  DocumentFields,
  Issue,
  IssueFields,
  Tracker,
  TrackerDocument,
} from './store'

export const assigneeChoices = [
  { value: '', label: 'Unassigned' },
  ...people.map(({ id, name }) => ({ value: id, label: name })),
]
export const issueChoice = (issue: Issue) => ({
  value: issue.id,
  label: `${issue.number} · ${issue.title}`,
})
const dateKeys = Object.keys(dateFields) as DateField[]
const typeOptions = typeChoices.map((choice) => ({
  ...choice,
  badge: { kind: 'type' as const, code: choice.value },
}))
const priorityOptions = priorityChoices.map((choice) => ({
  ...choice,
  badge: { kind: 'priority' as const, code: choice.value },
}))

function fieldsFor(record: Issue): IssueFields {
  const {
    title,
    type,
    priority,
    description,
    acceptance,
    assignee,
    parent,
    app,
    scheduledStart,
    scheduledEnd,
    actualStart,
    actualEnd,
  } = record
  return {
    title,
    type,
    priority,
    description,
    acceptance,
    assignee,
    parent,
    app,
    scheduledStart,
    scheduledEnd,
    actualStart,
    actualEnd,
  }
}

export function IssueForm(props: {
  store: Tracker
  record?: Issue
  parent?: Issue
  onSaved: (record: Issue) => void
  onCancel: () => void
}) {
  const startingRecord = untrack(() => props.record)
  const images = useDraftImages(props.store, () =>
    startingRecord ? [startingRecord.id] : [],
  )
  const initial = startingRecord
    ? fieldsFor(startingRecord)
    : issueDefaults(untrack(() => props.parent))
  const [expected, setExpected] = createSignal(startingRecord?.revision)
  const [defaults, setDefaults] = createSignal(initial)
  const [values, setValues] = createSignal(initial)
  const [stale, setStale] = createSignal(false)
  const [dateValid, setDateValid] = createSignal<
    Partial<Record<DateField, boolean>>
  >({})
  const [markdownValid, setMarkdownValid] = createSignal({
    description: true,
    acceptance: true,
  })
  const valid = () =>
    Object.values(dateValid()).every(Boolean) &&
    Object.values(markdownValid()).every(Boolean)
  const form = createForm({
    values,
    defaults,
    onValuesChange: setValues,
    validate: () =>
      valid()
        ? {}
        : { form: 'Finish the date, time, or Markdown edit before saving.' },
    onSubmit(draft) {
      const result = startingRecord
        ? props.store.editIssue(startingRecord.id, expected()!, draft)
        : props.store.open(draft)
      if (!result.ok) {
        setStale('stale' in result)
        return { ok: false, errors: { form: result.message } }
      }
      images.save(result.value.id)
      props.onSaved(result.value)
      return { ok: true }
    },
  })
  function recover(reapply: boolean) {
    const current = startingRecord && props.store.issue(startingRecord.id)
    if (!current) return
    setExpected(current.revision)
    setStale(false)
    if (reapply) void form.submit()
    else {
      setDefaults(fieldsFor(current))
      form.reset()
    }
  }
  return (
    <FormGrid
      as="form"
      aria-label={startingRecord ? 'Edit issue' : 'New issue'}
      onSubmit={(event) => {
        event.preventDefault()
        void form.submit()
      }}
      footer={
        <>
          <Button
            type="submit"
            tone="primary"
            disabled={form.pending || stale() || !valid()}
          >
            Save issue
          </Button>
          <Button type="button" onClick={props.onCancel}>
            Cancel
          </Button>
        </>
      }
    >
      <Refusal message={form.errors.form} />
      <Show when={stale()}>
        <p>
          Current revision {props.store.issue(startingRecord!.id)?.revision}.
          Your draft is still open.
        </p>
        <FormActions>
          <Button onClick={() => recover(false)}>Reload current issue</Button>
          <Button onClick={() => recover(true)}>Reapply draft</Button>
        </FormActions>
      </Show>
      <Field required>
        <Label>Title</Label>
        <Input
          required
          value={form.values.title}
          onValueChange={(value) => form.setValue('title', value)}
        />
      </Field>
      <FormGrid columns={2}>
        <Picker
          label="Type"
          choices={typeOptions}
          value={form.values.type}
          onChange={(value) => {
            if (Object.hasOwn(types, value))
              form.setValue('type', value as IssueFields['type'])
          }}
        />
        <Picker
          label="Priority"
          choices={priorityOptions}
          value={form.values.priority}
          onChange={(value) => {
            if (Object.hasOwn(priorities, value))
              form.setValue('priority', value as IssueFields['priority'])
          }}
        />
        <Picker
          label="Assignee"
          choices={assigneeChoices}
          value={form.values.assignee}
          onChange={(value) => form.setValue('assignee', value)}
        />
        <Picker
          label="Parent"
          choices={[
            { value: '', label: 'No parent' },
            ...props.store.issues().map(issueChoice),
          ]}
          value={form.values.parent}
          onChange={(value) => form.setValue('parent', value)}
        />
        <Field>
          <Label>App</Label>
          <Input
            value={form.values.app}
            onValueChange={(value) => form.setValue('app', value)}
          />
        </Field>
      </FormGrid>
      <MarkdownInput
        label="Description"
        value={form.values.description}
        imageSource={images.imageSource}
        onImageUpload={images.onImageUpload}
        onValueChange={(value) => {
          form.setValue('description', value)
        }}
        onValidityChange={(valid) =>
          setMarkdownValid((previous) => ({ ...previous, description: valid }))
        }
      />
      <MarkdownInput
        label="Acceptance criteria"
        value={form.values.acceptance}
        imageSource={images.imageSource}
        onImageUpload={images.onImageUpload}
        onValueChange={(value) => {
          form.setValue('acceptance', value)
        }}
        onValidityChange={(valid) =>
          setMarkdownValid((previous) => ({ ...previous, acceptance: valid }))
        }
      />
      <FormGrid columns={2}>
        <For each={dateKeys}>
          {(key) => (
            <DateTimePicker
              label={dateFields[key]}
              value={form.values[key] || undefined}
              timeZone="browser"
              timeView="clock"
              onValueChange={(value) => form.setValue(key, value ?? '')}
              onValidityChange={(valid) =>
                setDateValid((previous) => ({ ...previous, [key]: valid }))
              }
            />
          )}
        </For>
      </FormGrid>
    </FormGrid>
  )
}

export function DocumentForm(props: {
  store: Tracker
  record?: TrackerDocument
  onSaved: (record: TrackerDocument) => void
  onCancel: () => void
}) {
  const expected = untrack(() => props.record)
  const images = useDraftImages(props.store, () =>
    expected
      ? [expected.id, ...props.store.issuesFor(expected.id).map(({ id }) => id)]
      : [],
  )
  const initial: DocumentFields = {
    title: expected?.title ?? '',
    body: expected?.body ?? '',
    archived: expected?.archived ?? false,
  }
  const [values, setValues] = createSignal(initial)
  const [valid, setValid] = createSignal(true)
  const form = createForm({
    values,
    defaults: () => initial,
    onValuesChange: setValues,
    validate: () =>
      valid() ? {} : { form: 'Finish the Markdown edit before saving.' },
    onSubmit(draft) {
      const result = props.store.saveDocument(draft, expected)
      if (!result.ok) return { ok: false, errors: { form: result.message } }
      images.save(result.value.id)
      props.onSaved(result.value)
      return { ok: true }
    },
  })
  return (
    <FormGrid
      as="form"
      aria-label={expected ? 'Edit document' : 'New document'}
      onSubmit={(event) => {
        event.preventDefault()
        void form.submit()
      }}
      footer={
        <>
          <Button
            type="submit"
            tone="primary"
            disabled={form.pending || !valid()}
          >
            Save document
          </Button>
          <Button type="button" onClick={props.onCancel}>
            Cancel
          </Button>
        </>
      }
    >
      <Refusal message={form.errors.form} />
      <Field required>
        <Label>Title</Label>
        <Input
          required
          value={form.values.title}
          onValueChange={(value) => form.setValue('title', value)}
        />
      </Field>
      <SwitchField
        label="Archived"
        checked={form.values.archived}
        onChange={(value) => form.setValue('archived', value)}
      />
      <MarkdownInput
        label="Document body"
        value={form.values.body}
        onValueChange={(value) => {
          form.setValue('body', value)
        }}
        onValidityChange={setValid}
        imageSource={images.imageSource}
        onImageUpload={images.onImageUpload}
      />
    </FormGrid>
  )
}
