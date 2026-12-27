import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Match,
  Show,
  Switch,
} from 'solid-js'
import { Badge, EmptyState, InlineAlert } from '@wfe/components/display'
import { DashboardPanel, DashboardShell } from '@wfe/components/dashboard'
import type { DashboardNavigation } from '@wfe/components/dashboard'
import { DropdownMenu } from '@wfe/components/dropdown-menu'
import { FormGrid } from '@wfe/components/form-layout'
import { Icon } from '@wfe/components/icon'
import {
  iconActivity,
  iconBoxes,
  iconCable,
  iconDatabase,
  iconServer,
  iconShieldCheck,
} from '@wfe/components/icons'
import { SidebarContextSwitcher } from '@wfe/components/layout'
import { SidebarGroup } from '@wfe/components/sidebar-group'
import { SidebarLink } from '@wfe/components/sidebar-link'
import { ToastProvider } from '@wfe/components/toast'
import { DefaultAppearance } from '../shared/appearance/DefaultAppearance'
import { schemeMode, schemes } from '../shared/appearance/appearance'
import {
  defaultPrimaryChoice,
  defaultsForPreset,
  galleryThemeOptions,
} from '../shared/appearance/galleryConfig'
import {
  AccountMenu,
  AccountMenuChoices,
} from '../shared/navigation/AccountMenu'
import { createRecordNavigation } from '../shared/navigation/recordNavigation'
import { WorkspaceBreadcrumbs } from '../shared/navigation/WorkspaceBreadcrumbs'
import { useDemoAppearance } from '../shared/settings/demoAppearance'
import { DemoSchemePicker } from '../shared/settings/DemoSchemePicker'
import { DemoThemePicker } from '../shared/settings/DemoThemePicker'
import {
  appUsers,
  connectionsOf,
  environments,
  findEnvironment,
  findPlace,
  held as isHeld,
  me,
  org,
  placeName,
  placesFor,
  roleNames,
  type Role,
} from './data'
import { allApps, Navigation, Session } from './kit'
import { appOf, appQuery, parseRoute, placeHref, type Route } from './route'
import { AppUsersPage, RolesPage } from './Access'
import { ConfigurationPage } from './Configuration'
import { ConnectionsPage, ConsumersPage } from './Integration'
import { DatabasePage } from './Database'
import {
  EnvironmentPage,
  EnvironmentsPage,
  MembersPage,
  OrgUsersPage,
  OverviewPage,
  SummaryPage,
} from './Home'
import { LogsPage } from './Logs'
import { MetricsPage } from './Metrics'
import { OperationsPage, ReleasesPage } from './Releases'
import { SqlPage } from './Sql'
import { TracesPage } from './Traces'

type Page = { id: string; label: string; scroll?: boolean }
const orgPages: Page[] = [
  { id: 'overview', label: 'Overview', scroll: true },
  { id: 'users', label: 'Users' },
]
const envPages: Page[] = [
  { id: 'overview', label: 'Overview', scroll: true },
  { id: 'configuration', label: 'Configuration' },
  { id: 'operations', label: 'Operations' },
]
const projectGroups = [
  {
    label: 'Project',
    icon: iconBoxes,
    pages: [
      { id: 'overview', label: 'Overview', scroll: true },
      { id: 'releases', label: 'Releases' },
      { id: 'configuration', label: 'Configuration' },
      { id: 'operations', label: 'Operations' },
    ] as Page[],
  },
  {
    label: 'Access',
    icon: iconShieldCheck,
    pages: [
      { id: 'members', label: 'Members' },
      { id: 'app-users', label: 'Application users' },
      { id: 'roles', label: 'Roles' },
    ] as Page[],
  },
  {
    label: 'Integration',
    icon: iconCable,
    pages: [
      { id: 'connections', label: 'Connections' },
      { id: 'consumers', label: 'Event consumers' },
    ] as Page[],
  },
  {
    label: 'Data',
    icon: iconDatabase,
    pages: [
      { id: 'sql', label: 'SQL console' },
      { id: 'database', label: 'Database' },
    ] as Page[],
  },
  {
    label: 'Health',
    icon: iconActivity,
    pages: [
      { id: 'logs', label: 'Logs' },
      { id: 'traces', label: 'Traces' },
      { id: 'metrics', label: 'Metrics', scroll: true },
    ] as Page[],
  },
]

type NavPage = {
  label: string
  href: string
  active: (route: Route) => boolean
}
type NavGroup = { label: string; icon: typeof iconBoxes; pages: NavPage[] }

/** The left pane of one level: organization, environment or project. */
function navigationFor(role: Role, env = '', project = ''): NavGroup[] {
  const own = (page: Page, href: string): NavPage => ({
    label: page.label,
    href,
    active: (route) => route.page === page.id,
  })
  const enter = (label: string, href: string): NavPage => ({
    label,
    href,
    active: () => false,
  })
  if (project)
    return projectGroups.map((group) => ({
      ...group,
      pages: group.pages.map((page) =>
        own(page, placeHref({ env, project }, page.id)),
      ),
    }))
  if (role === 'project')
    return [
      {
        label: 'Projects',
        icon: iconBoxes,
        pages: [
          own({ id: 'environments', label: 'My projects' }, '/environments'),
          ...placesFor(role).map((p) => enter(placeName(p), placeHref(p))),
        ],
      },
    ]
  if (env)
    return [
      {
        label: 'Environment',
        icon: iconServer,
        pages: envPages.map((page) => own(page, placeHref({ env }, page.id))),
      },
      {
        label: 'Projects',
        icon: iconBoxes,
        pages: placesFor(role, env).map((p) => enter(p.project, placeHref(p))),
      },
    ]
  return [
    {
      label: 'Organization',
      icon: iconShieldCheck,
      pages: orgPages.map((page) =>
        own(page, page.id === 'overview' ? '/' : '/' + page.id),
      ),
    },
    {
      label: 'Environments',
      icon: iconServer,
      pages: [
        own({ id: 'environments', label: 'All environments' }, '/environments'),
        ...environments.map((e) => enter(e.env, placeHref({ env: e.env }))),
      ],
    },
  ]
}

type Context = { id: string; kind: string; name: string; href: string }
const orgContext: Context = {
  id: 'org',
  kind: 'Organization',
  name: org,
  href: '/',
}
const ownContext: Context = {
  id: 'own',
  kind: roleNames.project,
  name: 'My projects',
  href: '/environments',
}
const envContext = (env: string, page?: string): Context => ({
  id: 'env ' + env,
  kind: findEnvironment({ env })?.prod ? 'Production' : 'Environment',
  name: env,
  href: placeHref({ env }, page),
})
/** The open place, the places beside it, and the place above it. */
function contextsFor(role: Role, env = '', project = '', page?: string) {
  const top = role === 'org' ? orgContext : ownContext
  if (project || role === 'project') {
    const beside = placesFor(role, role === 'org' ? env : undefined).map(
      (p) => ({
        id: p.id,
        kind: 'Project',
        name: placeName(p),
        href: placeHref(p, page),
      }),
    )
    return {
      value: beside.find((c) => c.id === env + '-' + project) ?? top,
      options: beside,
      parent: role === 'org' ? envContext(env) : project ? top : undefined,
    }
  }
  return {
    value: findEnvironment({ env }) ? envContext(env) : top,
    options: environments.map((e) => envContext(e.env, page)),
    parent: env ? top : undefined,
  }
}
const availableSchemes = schemes.filter(
  (choice) => schemeMode(choice) !== 'monochrome',
)

function NavigationGroup(props: {
  group: NavGroup
  route: Route
  controls: DashboardNavigation
  navigate: (path: string) => void
  main: () => HTMLElement | undefined
}) {
  const [open, setOpen] = createSignal(true)
  return (
    <SidebarGroup
      label={props.group.label}
      icon={<Icon glyph={props.group.icon} />}
      active={props.group.pages.some((page) => page.active(props.route))}
      compact={props.controls.compact()}
      open={open()}
      onOpenChange={setOpen}
      onExpand={() => setOpen(true)}
    >
      {(close) => (
        <For each={props.group.pages}>
          {(page) => (
            <SidebarLink
              href={page.href}
              active={page.active(props.route)}
              onSelect={() => props.navigate(page.href)}
              closeGroup={close}
              closeNavigation={props.controls.close}
              scrollTarget={props.main}
              focusTarget={props.main}
            >
              {page.label}
            </SidebarLink>
          )}
        </For>
      )}
    </SidebarGroup>
  )
}

function problem(route: Route, role: Role) {
  const { env, project, page } = route
  if (
    role === 'project' &&
    (project ? !isHeld(route) : env || page === 'users' || page === 'overview')
  )
    return 'Your role does not include this page.'
  if (env && !findEnvironment(route)) return 'This environment does not exist.'
  if (project && !findPlace(route))
    return 'This environment does not contain this project.'
  return undefined
}

export function App() {
  const appearance = useDemoAppearance()
  const [appearanceOpen, setAppearanceOpen] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(false)
  const stored = sessionStorage.getItem('console-role')
  let held: Role = stored === 'project' ? 'project' : 'org'
  const [role, setRole] = createSignal<Role>(held)
  const read = (): Route => {
    // The organization overview belongs to the organization role.
    const current = parseRoute(location.pathname)
    if (held === 'project' && !current.env && current.page === 'overview') {
      history.replaceState(history.state, '', '/environments')
      return { page: 'environments' }
    }
    return current
  }
  const first = read()
  const [route, setRoute] = createSignal<Route>(first)
  const [app, setApp] = createSignal(appOf(first, location.search))
  let dirty: (() => boolean) | undefined
  const canLeave = () =>
    !dirty?.() || window.confirm('Discard unsaved changes?')
  const navigation = createRecordNavigation(() => {
    const next = read()
    setRoute(next)
    setApp(appOf(next, location.search))
  }, canLeave)
  const navigate = (path: string) => {
    const target = parseRoute(path.split('?')[0]!)
    const same =
      target.env === route().env && target.project === route().project
    const next = path.includes('?') || !same ? path : path + appQuery(app())
    if (next !== location.pathname + location.search)
      navigation.write(next, null)
  }
  const changeRole = (value: string) => {
    if (!canLeave()) return
    dirty = undefined
    held = value === 'project' ? 'project' : 'org'
    sessionStorage.setItem('console-role', held)
    setRole(held)
    navigation.write(held === 'org' ? '/' : '/environments', null)
  }
  const session = {
    guard(check: () => boolean) {
      dirty = check
      return () => {
        if (dirty === check) dirty = undefined
      }
    },
    role,
    route,
    app: () => app() ?? allApps,
    setApp: (value: string) =>
      navigation.write(
        location.pathname + appQuery(value === allApps ? undefined : value),
        null,
        true,
      ),
  }
  let main: HTMLElement | undefined
  const scheme = () => appearance.savedScheme() ?? 'system'
  const mode = () => appearance.resolveMode(scheme())
  const options = () => {
    const preset = appearance.preset()
    return galleryThemeOptions({
      ...defaultsForPreset(preset),
      primary: defaultPrimaryChoice(preset),
    })
  }
  const environment = createMemo(() => findEnvironment(route()))
  const blocked = createMemo(() => problem(route(), role()))
  const env = createMemo(() => route().env)
  const project = createMemo(() => route().project)
  const groups = createMemo(() =>
    blocked() ? navigationFor(role()) : navigationFor(role(), env(), project()),
  )
  const page = createMemo((): Page | undefined => {
    const { project, env, page: id } = route()
    if (!env && id === 'environments')
      return role() === 'org'
        ? { id, label: 'Environments' }
        : { id, label: 'My projects', scroll: true }
    const pages = project
      ? projectGroups.flatMap((group) => group.pages)
      : env
        ? envPages
        : orgPages
    return pages.find((item) => item.id === id)
  })
  const title = createMemo(() => {
    if (blocked()) return 'Page unavailable'
    const { page: name, id } = route()
    if (!id) return page()?.label ?? 'Page not found'
    if (name === 'releases' && id === 'deploy') return 'Deploy release'
    if (name === 'connections') {
      if (id === 'create') return 'Create connection'
      if (
        findPlace(route()) &&
        !connectionsOf(route()).some((c) => c.id === id)
      )
        return 'Connection not found'
    }
    if (name === 'app-users')
      return appUsers.find((user) => user.id === id)?.name ?? 'User not found'
    if (name === 'logs') return 'Log entry'
    return name === 'traces' ? 'Trace ' + id.slice(-8) : id
  })
  const contexts = createMemo(() => {
    if (blocked()) return contextsFor(role())
    const { project, env, page: open } = route()
    return contextsFor(role(), env, project, env ? open : undefined)
  })
  const fill = () => !page()?.scroll && !route().id
  createEffect(title, (value) => {
    document.title = value + ' | ' + org
  })
  const crumbs = () => {
    const current = route()
    const items: { label: string; href?: string }[] =
      role() === 'org'
        ? [{ label: org, href: '/' }]
        : [{ label: org }, { label: 'My projects', href: '/environments' }]
    if (role() === 'project' && current.page === 'environments') items.pop()
    if (blocked()) return items
    if (current.env)
      items.push({
        label: current.env,
        href: role() === 'org' ? placeHref({ env: current.env }) : undefined,
      })
    if (current.project)
      items.push({ label: current.project, href: placeHref(current) })
    if (current.env && current.id && page())
      items.push({
        label: page()!.label,
        href: placeHref(current, current.page),
      })
    return items
  }
  const key = createMemo(() => {
    const current = route()
    return [
      role(),
      current.env,
      current.project,
      current.page,
      current.id,
    ].join('/')
  })

  let heading: HTMLHeadingElement | undefined
  createEffect(
    key,
    () => {
      heading?.focus({ preventScroll: true })
      main?.scrollTo({ top: 0 })
    },
    { defer: true },
  )

  return (
    <DefaultAppearance
      class="gallery-shell"
      preset={appearance.preset()}
      mode={mode()}
      options={options()}
    >
      <ToastProvider>
        <Navigation value={navigate}>
          <div class="gallery-example-fill">
            <DashboardShell
              class="blocks-page"
              header={
                <WorkspaceBreadcrumbs
                  label="Console location"
                  items={crumbs()}
                  title={title()}
                  titleRef={(node) => {
                    heading = node
                  }}
                  onNavigate={navigate}
                />
              }
              headerActions={
                <Show when={!blocked() && environment()?.prod}>
                  <Badge tone="warning">Production</Badge>
                </Show>
              }
              navigationHeader={(controls) => (
                <AccountMenu
                  name={me}
                  role={roleNames[role()]}
                  sidebar
                  compact={controls.compact()}
                >
                  <AccountMenuChoices
                    label="Role"
                    value={role()}
                    choices={[
                      { value: 'org', label: roleNames.org },
                      { value: 'project', label: roleNames.project },
                    ]}
                    onChange={changeRole}
                  />
                  <DropdownMenu.Item
                    onSelect={() => {
                      setAppearanceOpen((open) => !open)
                      controls.close()
                    }}
                  >
                    Appearance
                  </DropdownMenu.Item>
                </AccountMenu>
              )}
              navigationFooter="WAMN PLATFORM"
              navigationLabel="Console navigation"
              toggleLabel="Menu"
              closeLabel="Close sidebar"
              navigationCollapsed={collapsed()}
              onNavigationCollapsedChange={setCollapsed}
              scroll={fill() ? 'content' : 'main'}
              mainPadding={fill() ? 'none' : undefined}
              mainLabel={title()}
              mainRef={(node) => {
                main = node
              }}
              navigation={(controls) => (
                <>
                  <SidebarContextSwitcher
                    label="Change location"
                    searchLabel="Search"
                    value={contexts().value}
                    options={contexts().options}
                    parent={contexts().parent}
                    icon={<Icon name="layout" />}
                    compact={controls.compact()}
                    onValueChange={(next) => {
                      const { options, parent } = contexts()
                      const target = [...options, parent].find(
                        (item) => item?.id === next.id,
                      )
                      if (target) navigate(target.href)
                      controls.close()
                    }}
                  />
                  <For each={groups()}>
                    {(group) => (
                      <NavigationGroup
                        group={group}
                        route={route()}
                        controls={controls}
                        navigate={navigate}
                        main={() => main}
                      />
                    )}
                  </For>
                </>
              )}
            >
              <Show when={appearanceOpen()}>
                <section
                  class="gallery-appearance"
                  aria-label="Appearance settings"
                >
                  <DashboardPanel title="Display" titleAs="h2">
                    <FormGrid columns={1}>
                      <Show when={appearance.failure()}>
                        <InlineAlert announce="assertive" tone="error">
                          {appearance.failure()}
                        </InlineAlert>
                      </Show>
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
                </section>
              </Show>
              <Show when={key()} keyed>
                {(_) => (
                  <Session value={session}>
                    <Screen route={parseRoute(location.pathname)} role={held} />
                  </Session>
                )}
              </Show>
            </DashboardShell>
          </div>
        </Navigation>
      </ToastProvider>
    </DefaultAppearance>
  )
}

function Screen(props: { route: Route; role: Role }) {
  const page = () => props.route.page
  const refusal = () => problem(props.route, props.role)
  return (
    <Show when={!refusal()} fallback={<EmptyState>{refusal()}</EmptyState>}>
      <Show
        when={props.route.project}
        fallback={
          <Switch fallback={<EmptyState>Page not found.</EmptyState>}>
            <Match when={props.route.env && page() === 'overview'}>
              <EnvironmentPage route={props.route} />
            </Match>
            <Match when={props.route.env && page() === 'configuration'}>
              <ConfigurationPage route={props.route} />
            </Match>
            <Match when={props.route.env && page() === 'operations'}>
              <OperationsPage route={props.route} />
            </Match>
            <Match when={!props.route.env && page() === 'overview'}>
              <SummaryPage />
            </Match>
            <Match when={!props.route.env && page() === 'environments'}>
              <EnvironmentsPage />
            </Match>
            <Match when={!props.route.env && page() === 'users'}>
              <OrgUsersPage />
            </Match>
          </Switch>
        }
      >
        <Switch fallback={<EmptyState>Page not found.</EmptyState>}>
          <Match when={page() === 'overview'}>
            <OverviewPage route={props.route} />
          </Match>
          <Match when={page() === 'members'}>
            <MembersPage route={props.route} />
          </Match>
          <Match when={page() === 'releases'}>
            <ReleasesPage route={props.route} />
          </Match>
          <Match when={page() === 'configuration'}>
            <ConfigurationPage route={props.route} />
          </Match>
          <Match when={page() === 'operations'}>
            <OperationsPage route={props.route} />
          </Match>
          <Match when={page() === 'app-users'}>
            <AppUsersPage route={props.route} />
          </Match>
          <Match when={page() === 'roles'}>
            <RolesPage route={props.route} />
          </Match>
          <Match when={page() === 'connections'}>
            <ConnectionsPage route={props.route} />
          </Match>
          <Match when={page() === 'consumers'}>
            <ConsumersPage route={props.route} />
          </Match>
          <Match when={page() === 'sql'}>
            <SqlPage route={props.route} />
          </Match>
          <Match when={page() === 'database'}>
            <DatabasePage route={props.route} />
          </Match>
          <Match when={page() === 'logs'}>
            <LogsPage route={props.route} />
          </Match>
          <Match when={page() === 'traces'}>
            <TracesPage route={props.route} />
          </Match>
          <Match when={page() === 'metrics'}>
            <MetricsPage route={props.route} />
          </Match>
        </Switch>
      </Show>
    </Show>
  )
}
