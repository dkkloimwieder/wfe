import { defineShell } from '@wfe/shell'

export const description = defineShell({
  id: 'issue-tracker',
  title: 'Issue tracker',
  audiences: [{ id: 'tracker', label: 'Issue tracker' }],
  routes: [
    { id: 'issues', label: 'Issues', view: 'issues' },
    { id: 'board', label: 'Board', view: 'board' },
    { id: 'milestones', label: 'Milestones', view: 'milestones' },
    { id: 'documents', label: 'Documents', view: 'documents' },
    { id: 'issue', label: 'Issue detail', view: 'issue', parent: 'issues' },
    {
      id: 'new-issue',
      label: 'New issue',
      view: 'new-issue',
      parent: 'issues',
    },
    {
      id: 'document',
      label: 'Document detail',
      view: 'document',
      parent: 'documents',
    },
    {
      id: 'new-document',
      label: 'New document',
      view: 'new-document',
      parent: 'documents',
    },
  ],
} as const)
export type RouteId = (typeof description.routes)[number]['id']
export const groups = [
  { title: 'Work', icon: 'grid', sections: ['issues', 'board'] },
  { title: 'Plan', icon: 'form', sections: ['milestones', 'documents'] },
] as const
export type Section = (typeof groups)[number]['sections'][number]
const sections = [...groups[0].sections, ...groups[1].sections]
export const labelFor = (id: RouteId) =>
  description.routes.find((route) => route.id === id)!.label
export const sectionPath = (section: Section) => '/' + section

export function readLocation() {
  const url = new URL(location.href)
  const [first, id] = url.pathname.split('/').filter(Boolean)
  const section: Section =
    first === 'board' || first === 'milestones' || first === 'documents'
      ? first
      : 'issues'
  const route: RouteId =
    id && first === 'issues'
      ? id === 'new'
        ? 'new-issue'
        : 'issue'
      : id && first === 'documents'
        ? id === 'new'
          ? 'new-document'
          : 'document'
        : section
  const overlay = route !== section
  const state: unknown = history.state
  const previous =
    overlay && state !== null && typeof state === 'object' ? state : {}
  const background =
    'trackerSection' in previous
      ? sections.find((entry) => entry === previous.trackerSection)
      : undefined
  const sectionSearch =
    background &&
    'trackerSearch' in previous &&
    typeof previous.trackerSearch === 'string'
      ? previous.trackerSearch
      : url.search
  return {
    url,
    section: background ?? section,
    sectionSearch,
    route,
    id: id ?? '',
    overlay,
    canGoBack: background !== undefined,
  }
}
