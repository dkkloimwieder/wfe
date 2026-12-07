import { createSignal, untrack } from 'solid-js'
import { priorityChoices, typeChoices, useDraftImages } from './controls'
import {
  assigneeChoices,
  issueChoice,
  milestoneChoices,
  noChoice,
} from './issueActions'
import { issueDefaults } from './store'
import type { Issue, IssueFields, Tracker } from './store'
import { CreateDialog } from '../shared/issue-workflow/Workflow'

export function CreateRecord(props: {
  store: Tracker
  document?: boolean
  parent?: Issue
  onClose: () => void
  onCreated: (id: string) => void
}) {
  return (
    <CreateDialog
      label={
        props.document
          ? 'New document'
          : props.parent
            ? 'New sub-issue'
            : 'New issue'
      }
      submitLabel={props.document ? 'Create document' : 'Create issue'}
      descriptionLabel={props.document ? 'Document body' : undefined}
      onClose={props.onClose}
      onCreated={props.onCreated}
      draft={() => {
        const isDocument = untrack(() => props.document)
        const [fields, setFields] = createSignal(
          issueDefaults(untrack(() => props.parent)),
        )
        const [milestone, setMilestone] = createSignal('')
        const images = useDraftImages(props.store, () => [])
        function update<K extends keyof IssueFields>(
          key: K,
          value: IssueFields[K],
        ) {
          setFields((previous) => ({ ...previous, [key]: value }))
        }
        return {
          images,
          chips: isDocument
            ? undefined
            : [
                {
                  label: 'Type',
                  choices: typeChoices,
                  get value() {
                    return fields().type
                  },
                  run: (value: string) =>
                    update('type', value as IssueFields['type']),
                },
                {
                  label: 'Priority',
                  choices: priorityChoices,
                  get value() {
                    return fields().priority
                  },
                  run: (value: string) =>
                    update('priority', value as IssueFields['priority']),
                },
                {
                  label: 'Assignee',
                  choices: assigneeChoices,
                  get value() {
                    return fields().assignee
                  },
                  run: (value: string) => update('assignee', value),
                },
                {
                  label: 'Milestone',
                  get choices() {
                    return [
                      noChoice('No milestone'),
                      ...milestoneChoices(props.store),
                    ]
                  },
                  get value() {
                    return milestone()
                  },
                  run: setMilestone,
                },
                {
                  label: 'Parent',
                  get choices() {
                    return [
                      noChoice('No parent'),
                      ...props.store.issues().map(issueChoice),
                    ]
                  },
                  get value() {
                    return fields().parent
                  },
                  run: (value: string) => update('parent', value),
                },
              ],
          save(title, description) {
            const result = isDocument
              ? props.store.saveDocument({
                  title,
                  body: description,
                  archived: false,
                })
              : props.store.open(
                  { ...fields(), title, description },
                  milestone() ? [milestone()] : [],
                )
            if (!result.ok) return result
            images.save(result.value.id)
            return { ok: true, id: result.value.id }
          },
        }
      }}
    />
  )
}
