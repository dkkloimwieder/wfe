import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { EmptyState } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'
import { DashboardGrid, DashboardPanel } from '@wfe/components/dashboard'
import { SelectField } from '@wfe/components/select'
import { DetailList } from '../shared/workspace/DetailList'
import { StatusTile, TileRow } from '@wfe/components'
import { choices } from '../shared/workspace/values'
import {
  appsOf,
  appStats,
  failures,
  latency,
  environments,
  findEnvironment,
  findPlace,
  held,
  operationsOf,
  placeName,
  places,
  placesFor,
  problems,
  projectGrants,
  releasesOf,
  roleNames,
  series,
  summarize,
  storageGiB,
  users,
  type AppStat,
  type Place,
  type Problem,
} from './data'
import { appQuery, placeHref } from './route'
import {
  allApps,
  AppSelect,
  Fit,
  Go,
  List,
  percent,
  RangeSelect,
  Status,
  Trend,
  useNavigate,
  useSession,
  type Col,
  type PageProps,
} from './kit'

const columns = { narrow: 1, medium: 2, wide: 4 }
const allProjects = 'All projects'
const allEnvironments = 'All environments'
const errorLimit = 0.01
const latencyLimit = 400

type Group = {
  id: string
  to: string
  name: string
  status: string
  projects: string[]
  apps: number
  requests: number
  errorRate: number
  p95: number
  incident: boolean
  problems: number
  changed: string
}
type Level = 'env' | 'project' | 'app'
const levelNames = {
  env: 'Environment',
  project: 'Project',
  app: 'Application',
}

/** One row for each member of the first level that has a choice left. */
function groupBy(level: Level, stats: readonly AppStat[], app?: string) {
  const names = [...new Set(stats.map((s) => s[level]))]
  return names.map((name): Group => {
    const own = stats.filter((s) => s[level] === name)
    const first = own[0]!
    const inside = places.filter((p) =>
      own.some((s) => s.project === p.project && s.env === p.env),
    )
    const active = inside.filter((p) => p.status !== 'Inactive')
    const total = summarize(own)
    return {
      id: name,
      name,
      to:
        inside.length > 1
          ? placeHref({ env: first.env })
          : placeHref(first) + appQuery(level === 'app' ? name : app),
      status: total.incident
        ? 'Degraded'
        : active.length
          ? 'Healthy'
          : 'Inactive',
      projects: inside.map((p) => p.project),
      apps: new Set(own.map((s) => s.app)).size,
      problems: problems.filter((p) =>
        own.some(
          (s) =>
            s.project === p.project &&
            s.env === p.env &&
            (p.app ? s.app === p.app : level !== 'app' && !app),
        ),
      ).length,
      changed: inside
        .map((p) => p.changed)
        .concat(findEnvironment(first)?.changed ?? '')
        .sort()
        .at(-1)!,
      ...total,
    }
  })
}

function Tiles(props: {
  total: ReturnType<typeof summarize>
  detail: string
  last: Parameters<typeof StatusTile>[0]
}) {
  const idle = () => !props.total.requests
  return (
    <TileRow columns={columns} gap="layout">
      <StatusTile
        label="Requests per minute"
        value={props.total.requests}
        format="number-grouped"
        state={idle() ? 'unknown' : 'ok'}
        detail={props.detail}
      />
      <StatusTile
        label="Error rate"
        value={idle() ? '—' : percent(props.total.errorRate)}
        state={
          idle()
            ? 'unknown'
            : props.total.errorRate > errorLimit
              ? 'warning'
              : 'ok'
        }
        detail={'Limit ' + percent(errorLimit)}
      />
      <StatusTile
        label="Slowest response time (p95)"
        value={idle() ? '—' : props.total.p95 + ' ms'}
        state={
          idle() ? 'unknown' : props.total.p95 > latencyLimit ? 'warning' : 'ok'
        }
        detail={'Limit ' + latencyLimit + ' ms'}
      />
      <StatusTile {...props.last} />
    </TileRow>
  )
}

/** The page of the record that has the problem opens from the last column. */
function Problems(props: { items: readonly Problem[] }) {
  return (
    <Fit rows={props.items.length}>
      <List
        title="Open problems"
        viewId="problems"
        rows={props.items}
        columns={[
          {
            id: 'Severity',
            value: (p) => (p.tone === 'error' ? 'Error' : 'Warning'),
            kind: 'status',
            width: '8rem',
          },
          {
            id: 'Environment',
            value: (p) => p.env,
            kind: 'choice',
            width: '9rem',
          },
          {
            id: 'Project',
            value: (p) => p.project,
            kind: 'choice',
            width: '8rem',
          },
          {
            id: 'Application',
            value: (p) => p.app,
            kind: 'choice',
            width: '9rem',
          },
          { id: 'Problem', value: (p) => p.text, width: '32rem' },
          {
            id: 'Record',
            value: (p) => p.action,
            width: '11rem',
            render: (p) => (
              <Go to={placeHref(p, p.page, p.record)} text={p.action} />
            ),
          },
        ]}
      />
    </Fit>
  )
}

const [range, setRange] = createSignal('6h')
const [env, setEnv] = createSignal(allEnvironments)
const [project, setProject] = createSignal(allProjects)
const [application, setApplication] = createSignal(allApps)

const projectsIn = (env: string) => [
  ...new Set(
    places
      .filter((p) => env === allEnvironments || p.env === env)
      .map((p) => p.project),
  ),
]
const appsIn = (env: string, project: string) =>
  (project === allProjects ? projectsIn(env) : [project]).flatMap(appsOf)

/** The organization summary. Details stay in the project pages. */
export function SummaryPage() {
  // A choice clears each lower filter that it no longer contains.
  const choose = (env: string, project: string) => {
    const kept = projectsIn(env).includes(project) ? project : allProjects
    setEnv(env)
    setProject(kept)
    if (!appsIn(env, kept).includes(application())) setApplication(allApps)
  }
  const stats = createMemo(() =>
    appStats.filter(
      (s) =>
        (env() === allEnvironments || s.env === env()) &&
        (project() === allProjects || s.project === project()) &&
        (application() === allApps || s.app === application()),
    ),
  )
  const key = () => [env(), project(), application(), range()].join('/')
  return (
    <div class="console-attention">
      <div class="console-filters">
        <SelectField
          label="Environment"
          choices={choices([
            allEnvironments,
            ...environments.map((e) => e.env),
          ])}
          value={env()}
          onValueChange={(next) => choose(next, project())}
        />
        <SelectField
          label="Project"
          choices={choices([allProjects, ...projectsIn(env())])}
          value={project()}
          onValueChange={(next) => choose(env(), next)}
        />
        <SelectField
          label="Application"
          choices={choices([allApps, ...appsIn(env(), project())])}
          value={application()}
          onValueChange={setApplication}
        />
        <RangeSelect value={range()} onChange={setRange} />
      </div>
      <Show when={key()} keyed>
        {(_) => (
          <Show
            when={stats().length}
            fallback={
              <EmptyState>No project matches these filters.</EmptyState>
            }
          >
            <Summary
              stats={stats()}
              app={application() === allApps ? undefined : application()}
              range={range()}
            />
          </Show>
        )}
      </Show>
    </div>
  )
}

function Summary(props: {
  stats: readonly AppStat[]
  app?: string
  range: string
}) {
  const { stats, app, range } = untrack(() => ({
    stats: props.stats,
    app: props.app,
    range: props.range,
  }))
  const level: Level =
    new Set(stats.map((s) => s.env)).size > 1
      ? 'env'
      : new Set(stats.map((s) => s.project)).size > 1
        ? 'project'
        : 'app'
  const groups = groupBy(level, stats, app)
  const open = problems.filter((p) =>
    stats.some(
      (s) =>
        s.project === p.project &&
        s.env === p.env &&
        (p.app ? s.app === p.app : !app),
    ),
  )
  const name = levelNames[level]
  const count = (
    id: string,
    value: (g: Group) => number,
    width = '8rem',
  ): Col<Group> => ({ id, value, kind: 'number', width })
  return (
    <>
      <Tiles
        total={summarize(stats)}
        detail="Last 5 minutes"
        last={{
          label: 'Open problems',
          value: open.length,
          state: open.length ? 'warning' : 'ok',
          detail: [...new Set(open.map(placeName))].join(', ') || 'None',
        }}
      />
      <DashboardGrid minPanelWidth="24rem" gap="layout">
        <Trend
          title={'Requests by ' + name.toLowerCase()}
          unit="per minute"
          series={groups.map((g) => ({
            label: g.name,
            samples: series(1, range, { base: g.requests }),
          }))}
        />
        <Trend
          title={'Failed requests by ' + name.toLowerCase()}
          unit="per minute"
          series={groups.map((g) => ({
            label: g.name,
            samples: series(1, range, failures(g)),
          }))}
        />
      </DashboardGrid>
      <Fit rows={groups.length}>
        <List
          title={name + 's'}
          viewId={'summary-' + level}
          rows={groups}
          columns={[
            {
              id: name,
              value: (g) => g.name,
              width: '9rem',
              render: (g) => <Go to={g.to} text={g.name} />,
            },
            {
              id: 'Status',
              value: (g) => g.status,
              kind: 'status',
              width: '8rem',
            },
            ...(level === 'env'
              ? [count('Projects', (g) => g.projects.length)]
              : []),
            ...(level === 'app' ? [] : [count('Apps', (g) => g.apps, '6rem')]),
            count('Requests/min', (g) => g.requests, '10rem'),
            {
              ...count('Error rate', (g) => g.errorRate),
              render: (g) => (g.requests ? percent(g.errorRate) : '—'),
            },
            {
              ...count('Response time (p95)', (g) => g.p95, '14rem'),
              render: (g) => (g.p95 ? g.p95 + ' ms' : '—'),
            },
            count('Problems', (g) => g.problems, '8rem'),
          ]}
        />
      </Fit>
      <Show when={open.length}>
        <Problems items={open} />
      </Show>
    </>
  )
}

/** The way in: all environments, or the projects of the project role. */
export function EnvironmentsPage() {
  const session = useSession()
  return (
    <Show
      when={session.role() === 'org'}
      fallback={<ProjectCards items={placesFor('project')} named />}
    >
      <List
        title="Environments"
        rows={groupBy('env', appStats)}
        columns={[
          {
            id: 'Environment',
            value: (g) => g.name,
            width: '10rem',
            render: (g) => <Go to={g.to} text={g.name} />,
          },
          {
            id: 'Projects',
            value: (g) => g.projects.join(', '),
            width: '16rem',
            render: (g) => (
              <span class="console-links">
                <For each={placesFor('org', g.name)}>
                  {(p) => (
                    <Go
                      to={placeHref(p)}
                      text={p.project}
                      label={placeName(p)}
                    />
                  )}
                </For>
              </span>
            ),
          },
          {
            id: 'Host pods',
            value: (g) => findEnvironment({ env: g.name })?.pods,
            width: '8rem',
          },
          {
            id: 'Status',
            value: (g) => g.status,
            kind: 'status',
            width: '8rem',
          },
          {
            id: 'Open problems',
            label: 'Problems',
            value: (g) => g.problems,
            kind: 'number',
            width: '11rem',
          },
          {
            id: 'Last change',
            value: (g) => g.changed,
            kind: 'date',
            width: '11rem',
          },
        ]}
      />
    </Show>
  )
}

/** One environment: what its projects share, then each project. */
export function EnvironmentPage(props: PageProps) {
  const environment = findEnvironment(props.route)!
  const inside = placesFor('org', environment.env)
  const open = problems.filter((p) => p.env === environment.env)
  return (
    <div class="console-attention">
      <Tiles
        total={summarize(appStats.filter((s) => s.env === environment.env))}
        detail={'All projects in ' + environment.env}
        last={{
          label: 'Host pods',
          value: environment.pods,
          state: 'ok',
          detail: 'Shared by ' + inside.length + ' projects',
        }}
      />
      <ProjectCards items={inside} />
      <Show when={open.length}>
        <Problems items={open} />
      </Show>
    </div>
  )
}

function ProjectCards(props: { items: readonly Place[]; named?: boolean }) {
  return (
    <DashboardGrid minPanelWidth="20rem" gap="layout">
      <For each={props.items}>
        {(place) => {
          const open = problems.filter(
            (p) => p.project === place.project && p.env === place.env,
          ).length
          const capacity = untrack(() => storageGiB(place))
          const facts: [string, string][] = [
            ['Requests per minute', place.requests.toLocaleString('en-US')],
            ['Error rate', place.requests ? percent(place.errorRate) : '—'],
            ['Response time (p95)', place.p95 ? place.p95 + ' ms' : '—'],
            [
              'Storage used',
              Math.round((place.usedGiB * 100) / capacity) + '%',
            ],
            ['Open problems', String(open)],
            ...untrack(() => releasesOf(place))
              .filter((r) => r.state === 'Live')
              .map((r): [string, string] => [r.app, r.version]),
          ]
          return (
            <DashboardPanel
              title={props.named ? placeName(place) : place.project}
              titleAs="h2"
              headerEnd={<Status value={place.status} />}
            >
              <DetailList
                lines={facts.map(([field, text]) => ({ field, text }))}
              />
              <Go
                to={placeHref(place)}
                text={'Open ' + placeName(place)}
                variant="outline"
              />
            </DashboardPanel>
          )
        }}
      </For>
    </DashboardGrid>
  )
}

const grantText = projectGrants.map(placeName).join(', ')

export function OrgUsersPage() {
  return (
    <List
      title="Users"
      viewId="org-users"
      rows={users}
      columns={[
        { id: 'Name', value: (u) => u.name, width: '9rem' },
        {
          id: 'Organization role',
          value: () => roleNames.org,
          width: '13rem',
        },
        {
          id: 'Project roles',
          value: () => roleNames.project + ': ' + grantText,
          width: '22rem',
        },
        { id: 'Status', value: () => 'Active', kind: 'status', width: '8rem' },
        {
          id: 'Last seen',
          value: (u) => u.lastSeen,
          kind: 'date',
          width: '11rem',
        },
      ]}
    />
  )
}

export function MembersPage(props: PageProps) {
  return (
    <List
      title="Members"
      rows={users}
      columns={[
        { id: 'Name', value: (u) => u.name, width: '9rem' },
        {
          id: 'Roles',
          value: () =>
            held(props.route)
              ? roleNames.org + ', ' + roleNames.project
              : roleNames.org,
          width: '20rem',
        },
        {
          id: 'Last seen',
          value: (u) => u.lastSeen,
          kind: 'date',
          width: '11rem',
        },
      ]}
    />
  )
}

export function OverviewPage(props: PageProps) {
  const session = useSession()
  return (
    <div class="console-attention">
      <div class="console-filters">
        <AppSelect project={props.route.project} />
      </div>
      <Show when={session.app()} keyed>
        {(app) => (
          <ProjectSummary
            route={props.route}
            app={app === allApps ? undefined : app}
          />
        )}
      </Show>
    </div>
  )
}

function ProjectSummary(props: PageProps & { app?: string }) {
  const { route, app } = untrack(() => ({ route: props.route, app: props.app }))
  const place = findPlace(route)!
  const lagging = place.capture === 'Lagging'
  const total = summarize(
    appStats.filter(
      (s) =>
        s.project === route.project &&
        s.env === route.env &&
        (!app || s.app === app),
    ),
  )
  const live = untrack(() => releasesOf(route)).filter(
    (r) => r.state === 'Live' && (!app || r.app === app),
  )
  const operations = untrack(() => operationsOf(route)).filter(
    (o) => !app || o.app === app,
  )
  const open = problems.filter(
    (p) =>
      p.project === route.project &&
      p.env === route.env &&
      (!app || p.app === app),
  )
  const link = (page: string, id?: string) => placeHref(place, page, id)
  const recent = operations.slice(0, 5)
  const navigate = useNavigate()
  return (
    <>
      <Tiles
        total={total}
        detail="Last 5 minutes"
        last={{
          label: 'Event capture',
          value:
            place.status === 'Inactive'
              ? 'Stopped'
              : lagging
                ? '9 min behind'
                : 'Current',
          state:
            place.status === 'Inactive'
              ? 'unknown'
              : lagging
                ? 'warning'
                : 'ok',
          detail: 'All applications of the project',
        }}
      />
      <DashboardGrid minPanelWidth="24rem" gap="layout">
        <Trend
          title="Requests"
          unit="per minute"
          series={[
            {
              label: 'Requests',
              samples: series(1, '1h', { base: total.requests }),
            },
            {
              label: 'Failed',
              error: true,
              samples: series(1, '1h', failures(total)),
            },
          ]}
        />
        <Trend
          title="Response time"
          unit="ms"
          series={[
            {
              label: 'p50',
              samples: series(3, '1h', {
                base: total.p95 / 4,
                before: total.incident ? 46 : undefined,
              }),
            },
            {
              label: 'p95',
              samples: series(4, '1h', latency(total)),
            },
          ]}
        />
      </DashboardGrid>
      <Show when={open.length}>
        <Problems items={open} />
      </Show>
      <Fit rows={live.length}>
        <List
          title="Live releases"
          rows={live}
          toolbar={
            <Button onClick={() => navigate(link('releases'))}>
              All releases
            </Button>
          }
          columns={[
            {
              id: 'Release',
              value: (r) => r.id,
              width: '11rem',
              render: (r) => <Go to={link('releases', r.id)} text={r.id} />,
            },
            {
              id: 'Application',
              value: (r) => r.app,
              kind: 'choice',
              width: '10rem',
            },
            { id: 'Version', value: (r) => r.version, width: '8rem' },
            { id: 'Pods', value: (r) => r.pods, width: '7rem' },
            {
              id: 'Deployed',
              value: (r) => r.deployed,
              kind: 'date',
              width: '11rem',
            },
            { id: 'Deployed by', value: (r) => r.by, width: '9rem' },
          ]}
        />
      </Fit>
      <Fit rows={recent.length}>
        <List
          title="Recent operations"
          rows={recent}
          sort={[{ id: 'Started', desc: true }]}
          toolbar={
            <Button onClick={() => navigate(link('operations'))}>
              All operations
            </Button>
          }
          columns={[
            {
              id: 'Operation',
              value: (o) => o.id,
              width: '9rem',
              render: (o) => <Go to={link('operations', o.id)} text={o.id} />,
            },
            {
              id: 'Type',
              value: (o) => o.type,
              kind: 'choice',
              width: '11rem',
            },
            { id: 'Target', value: (o) => o.target, width: '10rem' },
            {
              id: 'Status',
              value: (o) => o.status,
              kind: 'status',
              width: '9rem',
            },
            {
              id: 'Started',
              value: (o) => o.started,
              kind: 'date',
              width: '11rem',
            },
            { id: 'Detail', value: (o) => o.detail, width: '16rem' },
          ]}
        />
      </Fit>
    </>
  )
}
