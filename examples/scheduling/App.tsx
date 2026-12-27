import { helpPages } from '../shared/workspace/Help'
import { group, PlanningWorkspace } from '../shared/planning/PlanningWorkspace'
import { catalog } from '../shared/planning/references'
import { current, data } from './schedule'
import { calendarRow, groupRow, resourceRow, runRow } from './rows'
import { loadTab, recordPage, schedulePages, table } from './Records'

import { RunSchedule } from './RunSchedule'
const schedule = schedulePages(current)
const groups = [
  group(
    'Schedule',
    'navigation',
    [
      ...schedule,
      table(
        'Runs',
        'schedule#runs',
        () => data.sched_run.map(runRow),
        undefined,
        RunSchedule,
      ),
    ],
    schedule[0],
  ),
  group('Capacity', 'grid', [loadTab(current)]),
  group('Resources', 'controls', [
    table('Resources', 'resources#resources', () =>
      data.sched_resource.map((r) => resourceRow(r)),
    ),
    table('Resource groups', 'resources#resource-groups', () =>
      data.sched_resource_group.map(groupRow),
    ),
    table('Shift calendars', 'resources#shift-calendars', () =>
      catalog.shift_calendar.map(calendarRow),
    ),
  ]),
]

const help = helpPages(
  ['Overview', 'Schedule', 'Capacity', 'Resources', 'Glossary'],
  import.meta.glob<string>('./help/*.md', {
    query: '?url',
    eager: true,
    import: 'default',
  }),
)

export function App() {
  return (
    <PlanningWorkspace
      id="scheduling"
      label="Production scheduling"
      role="Production scheduler"
      groups={groups}
      help={help}
      recordPage={recordPage}
    />
  )
}
