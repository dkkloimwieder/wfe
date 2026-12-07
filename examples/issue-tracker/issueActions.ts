import { priorityChoices, statusChoices } from './controls'
import type { Choice } from './controls'
import { people } from './store'
import type { Issue, Priority, Status, Tracker } from './store'

export const issueLabel = (issue: Issue) => `${issue.number} · ${issue.title}`
export const issueChoice = (issue: Issue) => ({
  value: issue.id,
  label: issueLabel(issue),
})
export const noChoice = (label: string) => ({ value: '', label })
export const peopleChoices = people.map(({ id, name }) => ({
  value: id,
  label: name,
}))
export const assigneeChoices = [noChoice('Unassigned'), ...peopleChoices]
export const milestonesFor = (store: Tracker, id: string) =>
  store.blocked(id).filter(({ type }) => type === 'milestone')
export const milestoneChoices = (store: Tracker, id?: string): Choice[] =>
  store
    .issues()
    .filter((issue) => issue.type === 'milestone' && issue.id !== id)
    .map(issueChoice)

export function issueActionGroups(
  store: Tracker,
  ids: readonly string[],
  report: (message: string) => void,
) {
  function apply(
    field: 'assignee' | 'status' | 'priority' | 'milestone',
    value: string,
  ) {
    const found = store.issues().filter(({ id }) => ids.includes(id))
    const errors = []
    for (const issue of found) {
      const patch =
        field === 'assignee'
          ? { assignee: value }
          : field === 'status'
            ? { status: value as Status }
            : field === 'priority'
              ? { priority: value as Priority }
              : {}
      const result = store.editIssue(
        issue.id,
        issue.revision,
        patch,
        field === 'milestone'
          ? value
            ? [...milestonesFor(store, issue.id).map(({ id }) => id), value]
            : []
          : undefined,
      )
      if (!result.ok) errors.push(`${issue.number}: ${result.message}`)
    }
    report(errors.join(' '))
  }
  return [
    {
      label: 'Assign',
      choices: assigneeChoices,
      run: (value: string) => apply('assignee', value),
    },
    {
      label: 'Status',
      choices: statusChoices,
      run: (value: string) => apply('status', value),
    },
    {
      label: 'Priority',
      choices: priorityChoices,
      run: (value: string) => apply('priority', value),
    },
    {
      label: 'Milestone',
      choices: [
        noChoice('No milestone'),
        ...milestoneChoices(store, ids.length === 1 ? ids[0] : undefined),
      ],
      run: (value: string) => apply('milestone', value),
    },
  ]
}
