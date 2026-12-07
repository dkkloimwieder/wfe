import { defineShell } from '@wfe/shell'
import { recordState } from '../shared/navigation/recordNavigation'

export const description = defineShell({
  id: 'issue-tracker',
  title: 'Issue tracker',
  audiences: [{ id: 'tracker', label: 'Issue tracker' }],
  routes: [
    { id: 'issues', label: 'Issues', view: 'issues' },
    { id: 'board', label: 'Board', view: 'board' },
    { id: 'activity', label: 'Activity', view: 'activity' },
    { id: 'milestones', label: 'Milestones', view: 'milestones' },
    { id: 'documents', label: 'Documents', view: 'documents' },
    { id: 'issue', label: 'Issue detail', view: 'issue', parent: 'issues' },
    {
      id: 'document',
      label: 'Document detail',
      view: 'document',
      parent: 'documents',
    },
  ],
} as const)
type RouteId = (typeof description.routes)[number]['id']
export const groups = [
  { title: 'Work', icon: 'grid', sections: ['issues', 'board', 'activity'] },
  { title: 'Plan', icon: 'form', sections: ['milestones', 'documents'] },
] as const
export type Section = (typeof groups)[number]['sections'][number]
const sections = [...groups[0].sections, ...groups[1].sections]
export const labelFor = (id: RouteId) =>
  description.routes.find((route) => route.id === id)!.label
export const sectionPath = (section: Section) => '/' + section

function parse(url: URL) {
  const [first, id, ...rest] = url.pathname.split('/').filter(Boolean)
  const section = sections.find((entry) => entry === first) ?? 'issues'
  const record =
    id &&
    !rest.length &&
    id !== 'new' &&
    (first === 'issues' || first === 'documents')
      ? {
          id,
          kind: first === 'issues' ? ('issue' as const) : ('document' as const),
        }
      : undefined
  return { section, search: url.search, record }
}

export function readLocation() {
  const url = new URL(location.href)
  const state = recordState()
  const active = parse(url)
  const background =
    active.record && typeof state.trackerBackground === 'string'
      ? state.trackerBackground
      : undefined
  const mainUrl = background ? new URL(background, url) : url
  return {
    ...parse(mainUrl),
    mainPath: mainUrl.pathname + mainUrl.search,
    peek: background ? active.record : undefined,
  }
}
