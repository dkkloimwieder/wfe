import { LoadingArea } from '../loading/LoadingArea'
import { live } from './data'
import { requestedRun } from './results'
import { For, Loading, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { DashboardPanel } from '@wfe/components/dashboard'
import { EmptyState } from '@wfe/components/display'
import { FormGrid } from '@wfe/components/form-layout'
import { Tabs } from '@wfe/components/tabs'
import { recordState } from '../navigation/recordNavigation'
import {
  createHelp,
  HelpContext,
  type helpPages,
  type HelpTarget,
} from '../workspace/Help'
import { Workspace } from '../workspace/Workspace'
import {
  Fields,
  Navigation,
  PlanningTable,
  type TableDefaults,
} from './Presentation'
import { text, type ColumnValue, type Row } from './fields'

export type Tab = { label: string; render: () => JSX.Element }
type Section = { help: HelpTarget; title: string; fields: ColumnValue[] }
export type RecordPage = {
  action?: () => JSX.Element
  title: string
  sections: Section[]
  tabs: Tab[]
}
export function tables(defaults: Record<string, TableDefaults>, prefix = '') {
  return (
    label: string,
    help: HelpTarget,
    rows: () => Row[],
    viewId = label,
    toolbar?: () => JSX.Element,
  ): Tab => ({
    label,
    render: () => (
      <PlanningTable
        title={label}
        toolbar={toolbar?.()}
        help={help}
        rows={rows()}
        viewId={prefix + viewId}
        defaults={defaults[viewId] ?? defaults[label]}
      />
    ),
  })
}
export const section = (
  title: string,
  help: HelpTarget,
  fields: ColumnValue[],
) => ({ title, help, fields })
export const idField = (id: string) => text('ID', id)
export function group(
  label: string,
  icon: 'navigation' | 'people' | 'grid' | 'controls',
  entries: Tab[],
  home?: Tab,
) {
  return {
    label,
    icon,
    pages: entries.map((entry) => {
      const id = entry.label.toLowerCase().replaceAll(' ', '-')
      return { ...entry, id, href: entry === home ? '/' : '/' + id }
    }),
  }
}
export function PlanningWorkspace(props: {
  id: string
  label: string
  role: string
  canLeave?: () => boolean
  help: ReturnType<typeof helpPages>
  groups: ReturnType<typeof group>[]
  recordPage: (
    path: string,
    id: string,
    run?: string,
    line?: string,
  ) => RecordPage | undefined
}) {
  const recordPage = untrack(() => props.recordPage)
  const pages = untrack(() => props.groups).flatMap((g) => g.pages)
  const help = createHelp(untrack(() => props.help))
  const home = pages.find((p) => p.href === '/')!.id
  function parseRoute(path: string) {
    const guide = help.route(path)
    if (guide) return guide
    const match =
      /^\/([a-z-]+)?(?:\/([a-f0-9-]+)(?:\/(stock)|\/lines\/([a-f0-9-]+))?(?:\/runs\/([a-f0-9-]+))?)?\/?$/.exec(
        path,
      )
    const active = match ? (match[1] ?? home) : ''
    const page = pages.find((p) => p.id === active)
    const id = match?.[2]
    const record = id
      ? recordPage(active, id, match?.[5], match?.[4])
      : undefined
    const savedTab = recordState().planningTab
    const tab =
      savedTab === 'Details'
        ? 'Details'
        : record?.tabs.find(
            (t) => t.label === (savedTab ?? (match?.[3] && 'Stock')),
          )?.label
    const title = (id ? record?.title : page?.label) ?? 'Page not found'
    return {
      title,
      active,
      fill: !id,
      parent: id ? page : undefined,
      record,
      tab,
      list: id ? undefined : page,
    }
  }

  return (
    <Workspace
      id={props.id}
      label={props.label}
      section={props.label}
      account={{ name: 'D K', role: props.role }}
      groups={props.groups}
      help={help}
      parseRoute={parseRoute}
      canLeave={props.canLeave}
      describe={(route) => route}
    >
      {({ route, navigate, pageRef }) => (
        <Navigation
          value={(path) => {
            // Live results load the requested run and firm order origin at startup.
            if (
              live &&
              (requestedRun(path) || path.startsWith('/firm-orders/'))
            )
              location.assign(path)
            else navigate(path)
          }}
        >
          <HelpContext value={{ help, navigate }}>
            <Loading fallback={<LoadingArea />}>
              <Show when={route()} keyed>
                {(current) => {
                  if ('render' in current) return current.render(navigate)
                  if (current.record)
                    return (
                      <DashboardPanel flush ref={pageRef}>
                        <RecordTabs record={current.record} tab={current.tab} />
                      </DashboardPanel>
                    )
                  return current.list ? (
                    current.list.render()
                  ) : (
                    <EmptyState>Page not found.</EmptyState>
                  )
                }}
              </Show>
            </Loading>
          </HelpContext>
        </Navigation>
      )}
    </Workspace>
  )
}

function RecordTabs(props: { record: RecordPage; tab?: string }) {
  return (
    <Tabs
      fill
      data-form-panels=""
      defaultValue={props.tab ?? 'Details'}
      onValueChange={(planningTab) =>
        history.replaceState({ ...recordState(), planningTab }, '')
      }
      panelMount="active"
    >
      <Tabs.List
        end={props.record.action?.()}
        aria-label={props.record.title + ' sections'}
      >
        <Tabs.Trigger value="Details">Details</Tabs.Trigger>
        <For each={props.record.tabs}>
          {(tab) => <Tabs.Trigger value={tab.label}>{tab.label}</Tabs.Trigger>}
        </For>
      </Tabs.List>
      <Tabs.Content value="Details">
        <FormGrid spacing="sections">
          <For each={props.record.sections}>
            {(s) => <Fields help={s.help} title={s.title} fields={s.fields} />}
          </For>
        </FormGrid>
      </Tabs.Content>
      <For each={props.record.tabs}>
        {(tab) => (
          <Tabs.Content value={tab.label} padding="none">
            {tab.render()}
          </Tabs.Content>
        )}
      </For>
    </Tabs>
  )
}
