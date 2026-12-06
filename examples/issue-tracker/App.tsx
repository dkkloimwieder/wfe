import {
  createEffect,
  createMemo,
  createSignal,
  For,
  lazy,
  Loading,
  Match,
  onSettled,
  Show,
  Switch,
} from 'solid-js'
import { Button, EmptyState, Icon, InlineAlert } from '@wfe/components'
import {
  DashboardGrid,
  DashboardPanel,
  DashboardShell,
  SidebarGroup,
  SidebarLink,
} from '@wfe/components/layout'
import type { DashboardNavigation } from '@wfe/components/layout'
import { DefaultAppearance } from '../shared/appearance/DefaultAppearance'
import { schemeMode, schemes } from '../shared/appearance/appearance'
import {
  defaults,
  galleryThemeOptions,
  layersForPreset,
} from '../shared/appearance/galleryConfig'
import { useDemoAppearance } from '../shared/settings/demoAppearance'
import { DemoSchemePicker } from '../shared/settings/DemoSchemePicker'
import { DemoThemePicker } from '../shared/settings/DemoThemePicker'
import { DocumentDetail, IssueDetail, TrackerSheet } from './Details'
import { DocumentForm, IssueForm } from './Forms'
import { Refusal } from './controls'
import { DocumentsTable, IssueTable } from './IssueLists'
import type { IssueCriteria } from './IssueLists'
import { groups, labelFor, readLocation, sectionPath } from './routes'
import type { Section } from './routes'
import { createTracker } from './store'

const IssueBoard = lazy(() =>
  import('./Board').then(({ IssueBoard }) => ({ default: IssueBoard })),
)

const availableSchemes = schemes.filter(
  (choice) => schemeMode(choice) !== 'monochrome',
)
type IssueSection = Exclude<Section, 'documents'>
function NavigationGroup(props: {
  group: (typeof groups)[number]
  section: Section
  controls: DashboardNavigation
  onSelect: (section: Section) => void
}) {
  const [open, setOpen] = createSignal(true)
  return (
    <SidebarGroup
      label={props.group.title}
      icon={<Icon name={props.group.icon} />}
      active={props.group.sections.some((section) => section === props.section)}
      compact={props.controls.compact()}
      open={open()}
      onOpenChange={setOpen}
      onExpand={() => setOpen(true)}
    >
      {(close) => (
        <For each={props.group.sections}>
          {(section) => {
            let link: HTMLAnchorElement | undefined
            const shell = () => link?.closest('.ui-dashboard')
            return (
              <SidebarLink
                ref={(node) => {
                  link = node
                }}
                href={sectionPath(section)}
                active={props.section === section}
                onSelect={() => props.onSelect(section)}
                closeGroup={close}
                closeNavigation={props.controls.close}
                scrollTarget={() =>
                  shell()?.querySelector<HTMLElement>('.ui-dashboard-main')
                }
                focusTarget={() =>
                  shell()?.querySelector<HTMLElement>('.ui-dashboard-title')
                }
              >
                {labelFor(section)}
              </SidebarLink>
            )
          }}
        </For>
      )}
    </SidebarGroup>
  )
}

export function App() {
  const store = createTracker()
  const appearance = useDemoAppearance()
  const [appearanceOpen, setAppearanceOpen] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(false)
  const [route, setRoute] = createSignal(readLocation())
  const [issuesPage, setIssuesPage] = createSignal(1)
  const [archived, setArchived] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const [criteria, setCriteria] = createSignal<
    Record<IssueSection, IssueCriteria>
  >({
    issues: {},
    board: {},
    milestones: {},
  })
  const section = createMemo(() => route().section)
  const overlay = createMemo(
    () =>
      route().overlay &&
      `${route().route}/${route().id}/${route().url.searchParams.get('parent') ?? ''}`,
  )
  const title = () => labelFor(section())
  const scheme = () => appearance.savedScheme() ?? 'system'
  const mode = () => appearance.resolveMode(scheme())
  const options = () => {
    const preset = appearance.preset()
    return galleryThemeOptions({
      ...defaults,
      preset,
      layers: layersForPreset(preset),
    })
  }
  let opener: HTMLElement | undefined
  let newButton: HTMLButtonElement | undefined

  onSettled(() => {
    const update = () => {
      setRoute(readLocation())
      setMessage('')
    }
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  })
  createEffect(
    () => route().route,
    (id) => {
      document.title = `${labelFor(id)} | Issue tracker`
    },
  )

  function navigate(path: string, background?: Section, replace = false) {
    if (path === location.pathname + location.search && !replace) return
    const state = background
      ? { trackerSection: background, trackerSearch: route().sectionSearch }
      : null
    if (replace) history.replaceState(state, '', path)
    else history.pushState(state, '', path)
    setRoute(readLocation())
    setMessage('')
  }
  function navigateSection(next: Section) {
    if (next === 'issues' && section() === next) {
      const query = new URLSearchParams(route().sectionSearch)
      if (query.has('blocks') || query.has('blockedBy')) resetList(next)
    }
    navigate(sectionPath(next))
  }
  function openIssue(id: string, origin?: HTMLElement) {
    if (!route().overlay) opener = origin
    navigate(`/issues/${id}`, section())
  }
  function openDocument(id: string, origin?: HTMLElement) {
    if (!route().overlay) opener = origin
    navigate(`/documents/${id}`, section())
  }
  function close() {
    if (route().canGoBack) history.back()
    else navigate(sectionPath(section()), undefined, true)
  }
  const restoreFocus = () => (opener?.isConnected ? opener : newButton)
  function openNew(parent?: string) {
    if (!route().overlay) opener = newButton
    navigate(
      section() === 'documents' && !parent
        ? '/documents/new'
        : `/issues/new${parent ? '?parent=' + parent : ''}`,
      section(),
    )
  }
  function getCriteria(key: IssueSection) {
    const current = criteria()[key]
    if (section() !== key) return current
    const query = new URLSearchParams(route().sectionSearch)
    const blocks = query.get('blocks')
    const blockedBy = query.get('blockedBy')
    return blocks || blockedBy
      ? {
          ...current,
          blocks: blocks || undefined,
          blockedBy: blockedBy || undefined,
          includeClosed: query.get('includeClosed') !== 'false',
        }
      : current
  }
  function updateCriteria(key: IssueSection, next: IssueCriteria) {
    setCriteria((previous) => ({
      ...previous,
      [key]: { ...next, blocks: undefined, blockedBy: undefined },
    }))
    const query = new URLSearchParams(route().sectionSearch)
    for (const filter of ['blocks', 'blockedBy'] as const) {
      const id = next[filter]
      if (id) query.set(filter, id)
      else query.delete(filter)
    }
    if ((next.blocks || next.blockedBy) && !next.includeClosed)
      query.set('includeClosed', 'false')
    else query.delete('includeClosed')
    const search = query.size ? `?${query}` : ''
    if (search !== route().sectionSearch)
      navigate(sectionPath(key) + search, undefined, true)
  }
  function updateSearch(key: IssueSection, search: string) {
    setCriteria((previous) => ({
      ...previous,
      [key]: { ...previous[key], search },
    }))
  }
  function resetList(key: 'issues' | 'board') {
    setCriteria((previous) => ({ ...previous, [key]: {} }))
    if (key === 'issues') setIssuesPage((page) => page + 1)
  }
  function dependencyView(
    next: 'issues' | 'board',
    filter: 'blocks' | 'blockedBy',
    id: string,
  ) {
    resetList(next)
    navigate(`${sectionPath(next)}?${filter}=${id}`)
  }
  function Overlay() {
    const issue = () => store.issue(route().id)
    const document = () => store.document(route().id)
    return (
      <Switch>
        <Match when={route().route === 'new-issue'}>
          <TrackerSheet
            title="New issue"
            description="Create an issue in Backlog."
            editing
            onClose={close}
            restoreFocus={restoreFocus}
          >
            <DashboardGrid minPanelWidth="23rem" class="tracker-detail">
              <DashboardPanel>
                <IssueForm
                  store={store}
                  parent={store.issue(
                    route().url.searchParams.get('parent') ?? '',
                  )}
                  onCancel={close}
                  onSaved={(record) =>
                    navigate(`/issues/${record.id}`, section(), true)
                  }
                />
              </DashboardPanel>
            </DashboardGrid>
          </TrackerSheet>
        </Match>
        <Match when={route().route === 'new-document'}>
          <TrackerSheet
            title="New document"
            description="Create a shared specification or reference."
            editing
            onClose={close}
            restoreFocus={restoreFocus}
          >
            <DashboardGrid minPanelWidth="23rem" class="tracker-detail">
              <DashboardPanel>
                <DocumentForm
                  store={store}
                  onCancel={close}
                  onSaved={(record) =>
                    navigate(`/documents/${record.id}`, section(), true)
                  }
                />
              </DashboardPanel>
            </DashboardGrid>
          </TrackerSheet>
        </Match>
        <Match when={route().route === 'issue' && issue()}>
          {(record) => (
            <IssueDetail
              store={store}
              issue={record()}
              onIssue={openIssue}
              onDocument={openDocument}
              onChild={(parent) => openNew(parent.id)}
              onDependencyView={dependencyView}
              onClose={close}
              restoreFocus={restoreFocus}
            />
          )}
        </Match>
        <Match when={route().route === 'document' && document()}>
          {(record) => (
            <DocumentDetail
              store={store}
              document={record()}
              onIssue={openIssue}
              onClose={close}
              restoreFocus={restoreFocus}
            />
          )}
        </Match>
        <Match when={route().overlay}>
          <TrackerSheet
            title="Record unavailable"
            description="This preview stores records in memory."
            onClose={close}
            restoreFocus={restoreFocus}
          >
            <EmptyState>This record could not be found.</EmptyState>
          </TrackerSheet>
        </Match>
      </Switch>
    )
  }

  return (
    <DefaultAppearance
      class="gallery-shell tracker-theme"
      preset={appearance.preset()}
      mode={mode()}
      options={options()}
    >
      <div class="gallery-example-fill">
        <DashboardShell
          class="blocks-page"
          title={title()}
          mainLabel={title()}
          scroll="content"
          mainPadding="none"
          navigationCollapsed={collapsed()}
          onNavigationCollapsedChange={setCollapsed}
          navigationLabel="Tracker navigation"
          toggleLabel="Tracker navigation"
          closeLabel="Close sidebar"
          navigation={(controls) => (
            <For each={groups}>
              {(group) => (
                <NavigationGroup
                  group={group}
                  section={section()}
                  controls={controls}
                  onSelect={navigateSection}
                />
              )}
            </For>
          )}
          headerActions={
            <>
              <Button
                aria-expanded={appearanceOpen() ? 'true' : 'false'}
                aria-controls="tracker-appearance"
                onClick={() => setAppearanceOpen((open) => !open)}
              >
                Appearance
              </Button>
              <Button
                tone="primary"
                ref={(node) => {
                  newButton = node
                }}
                onClick={() => openNew()}
              >
                {section() === 'documents' ? 'New document' : 'New issue'}
              </Button>
            </>
          }
        >
          <section
            id="tracker-appearance"
            class="gallery-appearance"
            aria-label="Appearance settings"
            hidden={!appearanceOpen()}
          >
            <Show when={appearanceOpen()}>
              <DemoThemePicker
                value={appearance.preset()}
                onChange={(value) => void appearance.savePreset(value)}
              />
              <div class="appearance-review">
                <div class="appearance-pickers">
                  <DemoSchemePicker
                    choices={availableSchemes}
                    value={availableSchemes.find(
                      (choice) => schemeMode(choice) === mode(),
                    )!}
                    system={scheme() === 'system'}
                    onSystem={() => void appearance.saveScheme('system')}
                    onChange={(value) => {
                      const choice = schemeMode(value)
                      if (choice === 'light' || choice === 'dark')
                        void appearance.saveScheme(choice)
                    }}
                  />
                </div>
              </div>
              <Show when={appearance.failure()}>
                <InlineAlert tone="error" announce="polite">
                  {appearance.failure()}
                </InlineAlert>
              </Show>
            </Show>
          </section>
          <Switch>
            <Match when={section() === 'issues'}>
              <Refusal message={message()} />
              <Show when={issuesPage()} keyed>
                <IssueTable
                  store={store}
                  criteria={getCriteria('issues')}
                  onCriteria={(next) => updateCriteria('issues', next)}
                  onSearch={(search) => updateSearch('issues', search)}
                  onIssue={openIssue}
                  onRefusal={setMessage}
                />
              </Show>
            </Match>
            <Match when={section() === 'board'}>
              <Loading fallback={<p role="status">Loading board…</p>}>
                <IssueBoard
                  store={store}
                  criteria={getCriteria('board')}
                  onCriteria={(next) => updateCriteria('board', next)}
                  onIssue={openIssue}
                  message={message()}
                  onRefusal={setMessage}
                />
              </Loading>
            </Match>
            <Match when={section() === 'milestones'}>
              <Refusal message={message()} />
              <IssueTable
                milestone
                store={store}
                criteria={getCriteria('milestones')}
                onCriteria={(next) => updateCriteria('milestones', next)}
                onSearch={(search) => updateSearch('milestones', search)}
                onIssue={openIssue}
                onRefusal={setMessage}
              />
            </Match>
            <Match when={section() === 'documents'}>
              <DocumentsTable
                store={store}
                archived={archived()}
                onArchived={setArchived}
                onDocument={openDocument}
              />
            </Match>
          </Switch>
          <Show when={overlay()} keyed>
            <Overlay />
          </Show>
        </DashboardShell>
      </div>
    </DefaultAppearance>
  )
}
