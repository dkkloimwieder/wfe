import {
  createEffect,
  createMemo,
  createSignal,
  For,
  lazy,
  Loading,
  Match,
  Show,
  Switch,
} from 'solid-js'
import {
  Button,
  EmptyState,
  FormGrid,
  Icon,
  InlineAlert,
} from '@wfe/components'
import { Breadcrumbs } from '@wfe/components/breadcrumbs'
import { DropdownMenu } from '@wfe/components/dropdown-menu'
import {
  DashboardPanel,
  DashboardShell,
  SidebarGroup,
  SidebarLink,
} from '@wfe/components/layout'
import type { DashboardNavigation } from '@wfe/components/layout'
import { DefaultAppearance } from '../shared/appearance/DefaultAppearance'
import { schemeMode, schemes } from '../shared/appearance/appearance'
import {
  defaultsForPreset,
  galleryThemeOptions,
} from '../shared/appearance/galleryConfig'
import { LoadingArea } from '../shared/loading/LoadingArea'
import { useDemoAppearance } from '../shared/settings/demoAppearance'
import { DemoSchemePicker } from '../shared/settings/DemoSchemePicker'
import { DemoThemePicker } from '../shared/settings/DemoThemePicker'
import { DocumentDetail, IssueDetail } from './Details'
import { TrackerSheet } from '../shared/issue-workflow/TrackerSheet'
import { CreateRecord } from './Forms'
import { Refusal } from '../shared/issue-workflow/TextControls'
import { DocumentsTable, IssueTable } from './IssueLists'
import type { IssueCriteria } from './IssueLists'
import { groups, labelFor, readLocation, sectionPath } from './routes'
import type { Section } from './routes'
import { createRecordNavigation } from '../shared/navigation/recordNavigation'
import { createTracker, people, personName } from './store'
import { issueChoice } from './issueActions'
import {
  AccountMenu,
  AccountMenuChoices,
} from '../shared/navigation/AccountMenu'
import { ActivityTable } from '../shared/issue-workflow/Activity'
const IssueBoard = lazy(() =>
  import('./Board').then(({ IssueBoard }) => ({ default: IssueBoard })),
)

const availableSchemes = schemes.filter(
  (choice) => schemeMode(choice) !== 'monochrome',
)
const personChoices = people.map(({ id, name }) => ({ value: id, label: name }))
type IssueSection = 'issues' | 'board' | 'milestones'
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
  const [activityPage, setActivityPage] = createSignal(1)
  const [archived, setArchived] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const [adding, setAdding] = createSignal<{
    document?: boolean
    parent?: string
  }>()
  const [criteria, setCriteria] = createSignal<
    Record<IssueSection, IssueCriteria>
  >({
    issues: { userView: 'assigned', order: 'priority' },
    board: {},
    milestones: {},
  })
  const section = createMemo(() => route().section)
  const sectionSearch = createMemo(() => route().search)
  const scheme = () => appearance.savedScheme() ?? 'system'
  const mode = () => appearance.resolveMode(scheme())
  const options = () => {
    const preset = appearance.preset()
    return galleryThemeOptions(defaultsForPreset(preset))
  }
  let opener: HTMLElement | undefined
  let newButton: HTMLButtonElement | undefined
  let heading: HTMLElement | undefined
  const navigation = createRecordNavigation(() => {
    setRoute(readLocation())
    setMessage('')
  })
  createEffect(
    () => {
      const record = route().record
      return record?.kind === 'issue'
        ? (store.issue(record.id)?.number ?? 'Issue')
        : labelFor(section())
    },
    (name) => {
      document.title = `${name} | Issue tracker`
    },
  )
  const pageId = createMemo(() => route().record?.id)
  createEffect(
    pageId,
    (id) => {
      if (id)
        heading
          ?.querySelector<HTMLElement>('.ui-dashboard-title')
          ?.focus({ preventScroll: true })
    },
    { defer: true },
  )

  function navigate(path: string, replace = false) {
    if (path !== location.pathname + location.search || replace)
      navigation.write(path, null, replace)
  }
  function navigateSection(next: Section) {
    if (
      next === 'issues' &&
      (section() !== next || route().record || sectionSearch())
    ) {
      setCriteria((previous) => ({
        ...previous,
        issues: { userView: 'assigned', order: 'priority' },
      }))
      setIssuesPage((page) => page + 1)
    }
    navigate(sectionPath(next))
  }
  function openRecord(path: string, origin?: HTMLElement) {
    if (path === location.pathname && route().peek) return
    if (!route().peek) opener = origin
    navigation.write(path, { trackerBackground: route().mainPath })
  }
  const openIssue = (id: string, origin?: HTMLElement) =>
    openRecord(`/issues/${id}`, origin)
  const openDocument = (id: string, origin?: HTMLElement) =>
    openRecord(`/documents/${id}`, origin)
  const restoreFocus = () => (opener?.isConnected ? opener : newButton)
  function openNew(parent?: string) {
    setAdding({ parent, document: section() === 'documents' && !parent })
  }
  function NewRecordAction() {
    return (
      <Button
        tone="primary"
        ref={(node) => {
          newButton = node
        }}
        onClick={() => openNew()}
      >
        {section() === 'documents' ? 'New document' : 'New issue'}
      </Button>
    )
  }
  function showActivity(id: string) {
    setActivityPage((page) => page + 1)
    navigate(`/activity?issue=${id}`)
  }
  function filterActivity(id: string) {
    const path = id ? `/activity?issue=${id}` : '/activity'
    if (path !== route().mainPath) navigate(path, true)
  }
  const history = createMemo(() =>
    store.history().flatMap((row) => {
      const record = store.issue(row.issue)
      return record
        ? [
            {
              ...row,
              issueLabel: record.number,
              issueTitle: record.title,
              person: personName(row.person) ?? row.person,
            },
          ]
        : []
    }),
  )
  function getCriteria(key: IssueSection) {
    const current = criteria()[key]
    if (section() !== key) return current
    const query = new URLSearchParams(sectionSearch())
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
    const query = new URLSearchParams(sectionSearch())
    for (const filter of ['blocks', 'blockedBy'] as const) {
      const id = next[filter]
      if (id) query.set(filter, id)
      else query.delete(filter)
    }
    if ((next.blocks || next.blockedBy) && !next.includeClosed)
      query.set('includeClosed', 'false')
    else query.delete('includeClosed')
    const search = query.size ? `?${query}` : ''
    if (search !== sectionSearch()) navigate(sectionPath(key) + search, true)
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

  type RecordRoute = NonNullable<ReturnType<typeof readLocation>['record']>
  function RecordContent(props: { record: RecordRoute; onPage?: () => void }) {
    return (
      <Switch
        fallback={<EmptyState>This record could not be found.</EmptyState>}
      >
        <Match
          when={props.record.kind === 'issue' && store.issue(props.record.id)}
        >
          {(record) => (
            <IssueDetail
              store={store}
              issue={record()}
              onIssue={openIssue}
              onDocument={openDocument}
              onChild={openNew}
              onDependencyView={dependencyView}
              onActivity={showActivity}
              onPage={props.onPage}
            />
          )}
        </Match>
        <Match
          when={
            props.record.kind === 'document' && store.document(props.record.id)
          }
        >
          {(record) => (
            <DocumentDetail
              store={store}
              document={record()}
              onIssue={openIssue}
              onPage={props.onPage}
            />
          )}
        </Match>
      </Switch>
    )
  }
  function Peek(props: { record: RecordRoute }) {
    const title = () =>
      props.record.kind === 'issue'
        ? store.issue(props.record.id)?.title
        : store.document(props.record.id)?.title
    const path = () =>
      `/${props.record.kind === 'issue' ? 'issues' : 'documents'}/${props.record.id}`
    return (
      <TrackerSheet
        title={title() ?? 'Record unavailable'}
        description={
          props.record.kind === 'issue'
            ? (store.issue(props.record.id)?.number ?? 'Issue')
            : 'Document'
        }
        onClose={navigation.back}
        restoreFocus={restoreFocus}
      >
        <RecordContent
          record={props.record}
          onPage={() => navigate(path(), true)}
        />
      </TrackerSheet>
    )
  }

  return (
    <DefaultAppearance
      class="gallery-shell tracker-theme"
      preset={appearance.preset()}
      mode={mode()}
      options={options()}
    >
      <div
        class="gallery-example-fill"
        ref={(node) => {
          heading = node
        }}
      >
        <DashboardShell
          class="blocks-page"
          title={pageId() ? undefined : labelFor(section())}
          header={
            <Show when={route().record}>
              {(record) => (
                // A record page shows its trail, as other record pages do.
                <Breadcrumbs aria-label="Tracker location" separator="/">
                  <Breadcrumbs.List>
                    <Breadcrumbs.Item>
                      <Breadcrumbs.Link
                        href={sectionPath(section())}
                        onClick={(event) => {
                          if (
                            event.button ||
                            event.ctrlKey ||
                            event.metaKey ||
                            event.shiftKey ||
                            event.altKey
                          )
                            return
                          event.preventDefault()
                          navigateSection(section())
                        }}
                      >
                        {labelFor(section())}
                      </Breadcrumbs.Link>
                    </Breadcrumbs.Item>
                    <Breadcrumbs.Item>
                      <Breadcrumbs.Separator />
                      <h1 class="ui-dashboard-title" tabindex={-1}>
                        {record().kind === 'issue'
                          ? (store.issue(record().id)?.number ?? 'Issue')
                          : (store.document(record().id)?.title ?? 'Document')}
                      </h1>
                    </Breadcrumbs.Item>
                  </Breadcrumbs.List>
                </Breadcrumbs>
              )}
            </Show>
          }
          mainLabel={labelFor(section())}
          scroll={pageId() ? 'main' : 'content'}
          mainPadding="none"
          navigationCollapsed={collapsed()}
          onNavigationCollapsedChange={setCollapsed}
          navigationLabel="Tracker navigation"
          toggleLabel="Tracker navigation"
          closeLabel="Close sidebar"
          navigation={(controls) => (
            <>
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
            </>
          )}
          navigationHeader={(controls) => (
            <AccountMenu
              name={store.currentUser().name}
              sidebar
              compact={controls.compact()}
            >
              <AccountMenuChoices
                label="Change current user"
                value={store.currentUser().id}
                choices={personChoices}
                onChange={(id) => {
                  store.setCurrentUser(id)
                  if (criteria().issues.userView === 'assigned')
                    setIssuesPage((page) => page + 1)
                }}
              />
              <DropdownMenu.Separator />
              <DropdownMenu.Item
                onSelect={() => {
                  setAppearanceOpen((open) => !open)
                  controls.close()
                }}
              >
                Appearance
              </DropdownMenu.Item>
              <Show when={pageId()}>
                <DropdownMenu.Item
                  onSelect={() => {
                    navigateSection(section())
                    controls.close()
                  }}
                >
                  Back to {labelFor(section())}
                </DropdownMenu.Item>
              </Show>
            </AccountMenu>
          )}
          navigationFooter="WAMN INDUSTRIES"
        >
          <section
            id="tracker-appearance"
            class="gallery-appearance"
            aria-label="Appearance settings"
            hidden={!appearanceOpen()}
          >
            <Show when={appearanceOpen()}>
              <DashboardPanel title="Display" titleAs="h2">
                <FormGrid columns={1}>
                  <DemoThemePicker
                    value={appearance.preset()}
                    onChange={(value) => void appearance.savePreset(value)}
                  />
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
                </FormGrid>
              </DashboardPanel>
              <Show when={appearance.failure()}>
                <InlineAlert tone="error" announce="polite">
                  {appearance.failure()}
                </InlineAlert>
              </Show>
            </Show>
          </section>
          <Show when={!pageId()}>
            <div class="gallery-example-unframed">
              <Switch>
                <Match when={section() === 'issues'}>
                  <Refusal message={message()} />
                  <Show when={issuesPage()} keyed>
                    <IssueTable
                      toolbarActions={<NewRecordAction />}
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
                  <Loading fallback={<LoadingArea label="Loading board" />}>
                    <IssueBoard
                      toolbarActions={<NewRecordAction />}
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
                    toolbarActions={<NewRecordAction />}
                    milestone
                    store={store}
                    criteria={getCriteria('milestones')}
                    onCriteria={(next) => updateCriteria('milestones', next)}
                    onSearch={(search) => updateSearch('milestones', search)}
                    onIssue={openIssue}
                    onRefusal={setMessage}
                  />
                </Match>
                <Match when={section() === 'activity'}>
                  <Show when={activityPage()} keyed>
                    <ActivityTable
                      toolbarActions={<NewRecordAction />}
                      rows={history()}
                      issue={
                        new URLSearchParams(sectionSearch()).get('issue') ?? ''
                      }
                      issues={store.issues().map(issueChoice)}
                      viewKey="issue-tracker-activity"
                      onFilter={filterActivity}
                      onIssue={openIssue}
                    />
                  </Show>
                </Match>
                <Match when={section() === 'documents'}>
                  <DocumentsTable
                    toolbarActions={<NewRecordAction />}
                    store={store}
                    archived={archived()}
                    onArchived={setArchived}
                    onDocument={openDocument}
                  />
                </Match>
              </Switch>
            </div>
          </Show>
          <Show when={pageId()} keyed>
            <DashboardPanel flush>
              <RecordContent record={route().record!} />
            </DashboardPanel>
          </Show>
          <Show when={route().peek?.id} keyed>
            <Peek record={route().peek!} />
          </Show>
          <Show when={adding()} keyed>
            {(draft) => (
              <CreateRecord
                store={store}
                document={draft.document}
                parent={store.issue(draft.parent ?? '')}
                onClose={() => setAdding(undefined)}
                onCreated={(id) => {
                  setAdding(undefined)
                  navigate(
                    draft.document ? `/documents/${id}` : `/issues/${id}`,
                  )
                }}
              />
            )}
          </Show>
        </DashboardShell>
      </div>
    </DefaultAppearance>
  )
}
