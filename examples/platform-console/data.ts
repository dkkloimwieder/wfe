import { createSignal } from 'solid-js'
// In-memory records for evaluation. No backend exists behind this example.
const start = Date.now()
export const ago = (minutes: number) =>
  new Date(start - minutes * 60_000).toISOString()

export const org = 'WAMN Industries'
export const me = 'DKK'

/** The projects of an environment share its host pods. */
export type Environment = {
  id: string
  env: string
  changed?: string
  prod: boolean
  pods: string
}
export const environments: readonly Environment[] = [
  { id: 'prod', env: 'prod', prod: true, pods: '3/3' },
  { id: 'staging', env: 'staging', prod: false, pods: '1/1' },
  { id: 'dev', env: 'dev', prod: false, pods: '1/1' },
]
export const findEnvironment = (scope: { env?: string }) =>
  environments.find((e) => e.env === scope.env)

/** One project in one environment, with its own database and releases. */
export type Place = {
  id: string
  env: string
  project: string
  status: 'Healthy' | 'Degraded' | 'Inactive'
  apps: number
  pods: string
  requests: number
  errorRate: number
  p95: number
  usedGiB: number
  capture: 'Healthy' | 'Lagging' | 'Inactive'
  changed: string
}
const place = (
  env: string,
  project: string,
  status: Place['status'],
  values: Partial<Place> = {},
): Place => ({
  id: env + '-' + project,
  env,
  project,
  status,
  apps: project === 'tracker' ? 1 : 3,
  pods: status === 'Inactive' ? '0/0' : env === 'prod' ? '3/3' : '1/1',
  requests: status === 'Inactive' ? 0 : env === 'prod' ? 842 : 37,
  errorRate: status === 'Inactive' ? 0 : 0.0021,
  p95: status === 'Inactive' ? 0 : 184,
  usedGiB: env === 'prod' ? 61 : 1.2,
  capture: status === 'Inactive' ? 'Inactive' : 'Healthy',
  changed: ago(60 * 26),
  ...values,
})
export const places: readonly Place[] = [
  place('prod', 'erp', 'Healthy', { requests: 1296, p95: 221 }),
  place('prod', 'mes', 'Degraded', {
    errorRate: 0.0187,
    p95: 412,
    capture: 'Lagging',
    changed: ago(48),
  }),
  place('prod', 'tracker', 'Healthy', { requests: 58, p95: 96 }),
  place('staging', 'erp', 'Healthy', { changed: ago(60 * 5) }),
  place('staging', 'mes', 'Healthy', { changed: ago(95) }),
  place('dev', 'erp', 'Inactive', { changed: ago(60 * 24 * 9) }),
  place('dev', 'mes', 'Healthy', { changed: ago(12) }),
  place('dev', 'tracker', 'Healthy', { changed: ago(60 * 3) }),
]
export const placeName = (scope: { env?: string; project?: string }) =>
  scope.env + ' / ' + scope.project
export const findPlace = (scope: { env?: string; project?: string }) =>
  places.find((p) => p.env === scope.env && p.project === scope.project)

const projectApps: Record<string, string[]> = {
  mes: ['production', 'quality', 'maintenance'],
  erp: ['inventory', 'purchasing', 'mrp'],
  tracker: ['issues'],
}
export const appsOf = (project?: string) =>
  project && Object.hasOwn(projectApps, project) ? projectApps[project]! : []

/** One person can hold an organization role and project roles together. */
export type Role = 'org' | 'project'
export const roleNames: Record<Role, string> = {
  org: 'Organization admin',
  project: 'Project admin',
}
export const projectGrants: readonly { env: string; project: string }[] = [
  { env: 'prod', project: 'erp' },
  { env: 'dev', project: 'mes' },
]
export const held = (scope: { env?: string; project?: string }) =>
  projectGrants.some((g) => g.project === scope.project && g.env === scope.env)
export const placesFor = (role: Role, env?: string) =>
  places.filter((p) => (role === 'org' || held(p)) && (!env || p.env === env))

export const users = [{ id: 'dkk', name: me, lastSeen: ago(2) }] as const

export type Problem = {
  id: string
  project: string
  env: string
  app?: string
  tone: 'error' | 'warning'
  text: string
  action: string
  page: string
  record?: string
}
export const problems: Problem[] = [
  {
    id: 'sap-gateway',
    project: 'mes',
    env: 'prod',
    app: 'production',
    tone: 'error',
    text: 'Connection sap-gateway: HTTP 401 invalid_client.',
    action: 'Open connection',
    page: 'connections',
    record: 'sap-gateway',
  },
  {
    id: 'sap-export',
    project: 'mes',
    env: 'prod',
    app: 'production',
    tone: 'warning',
    text: 'Consumer production-sap-export has 1,284 pending events.',
    action: 'Open consumers',
    page: 'consumers',
  },
  {
    id: 'idle-session',
    project: 'mes',
    env: 'prod',
    tone: 'warning',
    text: 'One database session is idle in a transaction for 38 seconds.',
    action: 'Open database',
    page: 'database',
  },
]

export type AppStat = {
  project: string
  env: string
  app: string
  requests: number
  errorRate: number
  p95: number
  incident: boolean
}
/** Each project total, divided over its applications. */
export const appStats: readonly AppStat[] = places.flatMap((e) => {
  const apps = appsOf(e.project)
  const shares = apps.length === 1 ? [1] : [0.5, 0.3, 0.2]
  const degraded = e.status === 'Degraded'
  const usual = degraded ? 0.0021 : e.errorRate
  return apps.map((app, index) => ({
    project: e.project,
    env: e.env,
    app,
    requests: e.requests * shares[index]!,
    errorRate:
      index === 0
        ? (e.errorRate - usual * (1 - shares[0]!)) / shares[0]!
        : usual,
    p95: index === 0 ? e.p95 : degraded ? 184 : Math.round(e.p95 * 0.8),
    incident: degraded && index === 0,
  }))
})
export function summarize(stats: readonly AppStat[]) {
  const requests = stats.reduce((sum, s) => sum + s.requests, 0)
  const failed = stats.reduce((sum, s) => sum + s.requests * s.errorRate, 0)
  return {
    requests: Math.round(requests),
    errorRate: requests ? failed / requests : 0,
    p95: Math.max(0, ...stats.map((s) => s.p95)),
    incident: stats.some((s) => s.incident),
  }
}

export type Release = {
  id: string
  app: string
  version: string
  digest: string
  state: 'Live' | 'Inactive' | 'Superseded' | 'Failed'
  pods: string
  schema: string
  deployed: string
  by: string
}
const digest = (seed: number) =>
  'sha256:' +
  Array.from({ length: 64 }, (_, i) =>
    ((seed * 7919 + i * i * 31 + i * seed) % 16).toString(16),
  ).join('')
/** Staging and dev run newer versions than production. */
function initialReleases(scope: Scope) {
  const found = findPlace(scope)
  const ahead = scope.env === 'dev' ? 2 : scope.env === 'staging' ? 1 : 0
  const newest = found ? (start - Date.parse(found.changed)) / 60_000 : 48
  return appsOf(scope.project).flatMap((app, index) =>
    [0, 1, 2, 3].map((age): Release => {
      const seed = index * 10 + age + 3 - ahead
      const failed = age === 1 && index === 0
      return {
        id: app + '-' + (42 + ahead - age - index * 5),
        app,
        version: '1.' + (14 - index * 3) + '.' + (3 + ahead - age),
        digest: digest(seed),
        state:
          age === 0
            ? found?.status === 'Inactive'
              ? 'Inactive'
              : 'Live'
            : failed
              ? 'Failed'
              : 'Superseded',
        pods: age === 0 ? (found?.pods ?? '0/0') : '0/0',
        schema: '000' + (7 + ahead - age),
        deployed: ago(newest + age * 60 * 31 + index * 370),
        by: me,
      }
    }),
  )
}

export type Operation = {
  id: string
  type: string
  target: string
  app?: string
  status: 'Running' | 'Completed' | 'Failed' | 'Refused'
  started: string
  seconds?: number
  by: string
  detail: string
  steps: { name: string; status: string; seconds?: number; note: string }[]
}
type Scope = { env?: string; project?: string }
export type SettingValue = string | number | boolean
type Demo = {
  publish: () => void
  roles: string[]
  permissions: Record<string, string[]>
  configuration: Record<string, SettingValue>
  releases: Release[]
  operations: Operation[]
  connections: Connection[]
  previous: { until: number; connections: Connection[] }[]
  events: Map<string, ConnectionEvent[]>
}

// Each operation publishes one revision of its place, including its history.
const saved = new Map<string, () => Demo>()

let sequence = 20418

function deployment(
  release: Release,
  id: string,
  type: string,
  pods: string,
  immediate = false,
): Operation {
  const failed = release.state === 'Failed'
  const status = failed ? 'Failed' : 'Completed'
  return {
    id,
    type,
    target: release.app,
    app: release.app,
    status,
    started: release.deployed,
    seconds: immediate ? 0 : failed ? 604 : 75,
    by: release.by,
    detail: release.id + ' · version ' + release.version,
    steps: [
      {
        name: 'Check schema',
        status: 'Completed',
        seconds: immediate ? 0 : 4,
        note: 'Migration ' + release.schema,
      },
      {
        name: type,
        status,
        seconds: immediate ? 0 : failed ? 600 : 71,
        note: failed
          ? 'Release did not become ready'
          : pods === '0/0'
            ? 'Project inactive'
            : pods + ' pods ready',
      },
    ],
  }
}

function initialOperations(scope: Scope, releases: Release[]): Operation[] {
  if (scope.project)
    return releases
      .map((r, i) =>
        deployment(
          r,
          'op-' + (i === 0 ? 20417 : i === 1 ? 20411 : 20410 - i),
          'Deploy',
          findPlace(scope)!.pods,
        ),
      )
      .sort((a, b) => b.started.localeCompare(a.started))
  return [
    {
      id: 'op-20418',
      type: 'Change configuration',
      target: scope.env!,
      status: 'Completed',
      started: ago(60 * 24 * 14),
      seconds: 7,
      by: me,
      detail: 'Set SQL connections per pod to 16.',
      steps: [
        {
          name: 'Apply settings',
          status: 'Completed',
          seconds: 7,
          note: '16 connections per pod',
        },
      ],
    },
  ]
}

export function demoOf(scope: Scope): Demo {
  const key = scope.project ? placeName(scope) : scope.env!
  const existing = saved.get(key)
  if (existing) return existing()
  const releases = initialReleases(scope)
  const [revision, setRevision] = createSignal(0)
  const demo: Demo = {
    publish: () => setRevision((n) => n + 1),
    roles: [...appUsers[0]!.roles],
    permissions: Object.fromEntries(
      permissionsOf(scope).map((p) => [p.id, [...p.roles]]),
    ),
    configuration: {},
    releases,
    operations: initialOperations(scope, releases),
    connections: initialConnections(scope),
    previous: [],
    events:
      findPlace(scope)?.status === 'Degraded'
        ? new Map([['sap-gateway', connectionEvents]])
        : new Map<string, ConnectionEvent[]>(),
  }
  const get = () => {
    revision()
    return demo
  }
  saved.set(key, get)
  return get()
}
export const releasesOf = (scope: Scope) => demoOf(scope).releases
export const operationsOf = (scope: Scope) => demoOf(scope).operations

export function recordOperation(
  scope: Scope,
  type: string,
  target: string,
  detail: string,
  status: Operation['status'] = 'Completed',
) {
  const state = demoOf(scope)
  const started = new Date().toISOString()
  state.operations = [
    {
      id: 'op-' + ++sequence,
      type,
      target,
      status,
      started,
      seconds: 0,
      by: me,
      detail,
      steps: [{ name: type, status, seconds: 0, note: detail }],
    },
    ...state.operations,
  ]
  const targetPlace = scope.project ? findPlace(scope) : findEnvironment(scope)
  if (targetPlace) targetPlace.changed = started
  state.publish()
}

export function deploy(
  scope: Scope,
  app: string,
  digest: string,
  rollback?: Release,
) {
  const state = demoOf(scope)
  const current = state.releases.find(
    (r) => r.app === app && (r.state === 'Live' || r.state === 'Inactive'),
  )!
  const id = ++sequence
  const release: Release = {
    ...current,
    id: app + '-' + id,
    digest,
    version: rollback?.version ?? 'build-' + id,
    deployed: new Date().toISOString(),
  }
  state.releases = [
    release,
    ...state.releases.map((r): Release =>
      r === current ? { ...r, state: 'Superseded', pods: '0/0' } : r,
    ),
  ]
  state.operations = [
    deployment(
      release,
      'op-' + id,
      rollback ? 'Roll back' : 'Deploy',
      release.pods,
      true,
    ),
    ...state.operations,
  ]
  findPlace(scope)!.changed = release.deployed
  state.publish()
}

export const appUsers = [
  { id: 'dkk', name: me, roles: ['admin', 'supervisor'], lastSeen: ago(2) },
]
export const roles = ['admin', 'supervisor', 'operator', 'quality', 'viewer']
const permissions: readonly {
  id: string
  app: string
  permission: string
  description: string
  roles: string[]
}[] = [
  [
    'production',
    'work_order.read',
    'Read work orders',
    'supervisor operator quality viewer',
  ],
  [
    'production',
    'work_order.release',
    'Release a work order to the line',
    'supervisor',
  ],
  [
    'production',
    'work_order.complete',
    'Record completed quantity',
    'supervisor operator',
  ],
  [
    'production',
    'scrap.record',
    'Record scrap with a reason',
    'supervisor operator quality',
  ],
  [
    'production',
    'downtime.record',
    'Start and stop downtime',
    'supervisor operator',
  ],
  [
    'quality',
    'inspection.read',
    'Read inspections',
    'supervisor quality viewer',
  ],
  ['quality', 'inspection.approve', 'Approve or reject a lot', 'quality'],
  ['quality', 'hold.release', 'Release a lot from hold', 'quality'],
  [
    'maintenance',
    'request.create',
    'Request maintenance',
    'supervisor operator',
  ],
  ['maintenance', 'request.assign', 'Assign a technician', 'supervisor'],
].map(([app, permission, description, granted]) => ({
  id: app + '.' + permission,
  app: app!,
  permission: permission!,
  description: description!,
  roles: ['admin', ...granted!.split(' ')],
}))

export function permissionsOf(scope: Scope) {
  if (scope.project === 'mes') return permissions
  return appsOf(scope.project).flatMap((app) =>
    ['read', 'edit'].map((action) => ({
      id: app + '.' + action,
      app,
      permission: app + '.' + action,
      description: (action === 'read' ? 'View ' : 'Edit ') + app,
      roles:
        action === 'read' ? [...roles] : ['admin', 'supervisor', 'operator'],
    })),
  )
}

export type Connection = {
  id: string
  type: string
  auth: string
  authority: string
  status: 'Active' | 'Inactive' | 'No credential'
  test: 'Reachable' | 'Refused' | 'Not tested'
  testedAt?: string
  generation: number
  apps: string[]
  calls: number
  failures: number
  expires?: string
  logLevel: string
  logPayload: boolean
}
const sapCallsPerMinute = 15
const incidentMinutes = 9
const incidentStart = start - incidentMinutes * 60000
const connections: readonly Connection[] = [
  {
    id: 'sap-gateway',
    type: 'http',
    auth: 'oauth2_client_credentials',
    authority: 'sap-gw.wamn.example',
    status: 'Active',
    test: 'Refused',
    testedAt: ago(incidentMinutes),
    generation: 7,
    apps: ['production'],
    calls: sapCallsPerMinute * 1440,
    failures: sapCallsPerMinute * incidentMinutes,
    expires: ago(-38),
    logLevel: 'info',
    logPayload: false,
  },
  {
    id: 'label-printer',
    type: 'http',
    auth: 'basic',
    authority: 'print.plant2.wamn.example',
    status: 'Active',
    test: 'Reachable',
    testedAt: ago(75),
    generation: 2,
    apps: ['production'],
    calls: 918,
    failures: 0,
    logLevel: 'warn',
    logPayload: false,
  },
  {
    id: 'quality-archive',
    type: 'blobstore',
    auth: 'gcs_service_account',
    authority: 'storage.googleapis.com',
    status: 'Active',
    test: 'Reachable',
    testedAt: ago(60 * 20),
    generation: 4,
    apps: ['quality'],
    calls: 233,
    failures: 0,
    logLevel: 'info',
    logPayload: false,
  },
  {
    id: 'shift-sheet',
    type: 'google-sheets',
    auth: 'oauth2_authorization_code',
    authority: 'sheets.googleapis.com',
    status: 'No credential',
    test: 'Not tested',
    generation: 1,
    apps: ['production'],
    calls: 0,
    failures: 0,
    logLevel: 'info',
    logPayload: false,
  },
  {
    id: 'cmms-legacy',
    type: 'http',
    auth: 'api_key',
    authority: 'cmms.wamn.example',
    status: 'Inactive',
    test: 'Reachable',
    testedAt: ago(60 * 24 * 18),
    generation: 11,
    apps: [],
    calls: 0,
    failures: 0,
    logLevel: 'error',
    logPayload: true,
  },
]
const connectionEvents = [
  {
    id: 'e6',
    event: 'Test',
    outcome: 'Refused',
    generation: 7,
    at: ago(incidentMinutes),
    by: me,
    note: 'HTTP 401 from the token endpoint',
  },
  {
    id: 'e5',
    event: 'Token refresh',
    outcome: 'Failed',
    generation: 7,
    at: ago(11),
    by: 'platform',
    note: 'invalid_client',
  },
  {
    id: 'e4',
    event: 'Credential set',
    outcome: 'Completed',
    generation: 7,
    at: ago(60 * 32),
    by: me,
    note: 'New client secret',
  },
  {
    id: 'e3',
    event: 'Write',
    outcome: 'Refused',
    generation: 6,
    at: ago(60 * 33),
    by: me,
    note: 'Generation 6 was not current',
  },
  {
    id: 'e2',
    event: 'Test',
    outcome: 'Completed',
    generation: 6,
    at: ago(60 * 24 * 8),
    by: me,
    note: 'Reachable in 212 ms',
  },
  {
    id: 'e1',
    event: 'Activated',
    outcome: 'Completed',
    generation: 6,
    at: ago(60 * 24 * 8),
    by: me,
    note: '',
  },
]

export type ConnectionEvent = (typeof connectionEvents)[number]
function initialConnections(scope: Scope): Connection[] {
  const place = findPlace(scope)
  if (!place) return []
  if (place.status === 'Degraded') return connections.map((c) => ({ ...c }))
  const inactive = place.status === 'Inactive'
  return statsOf(scope).map(({ app, requests }) => ({
    id: app + '-gateway',
    apps: [app],
    authority: app + '.' + place.env + '.wamn.example',
    type: 'http',
    auth: 'api_key',
    status: inactive ? 'Inactive' : 'Active',
    test: inactive ? 'Not tested' : 'Reachable',
    generation: 1,
    calls: Math.round(requests * 0.1 * 1440),
    failures: 0,
    logLevel: 'info',
    logPayload: false,
  }))
}
export const connectionsOf = (scope: Scope) => demoOf(scope).connections
export function saveConnection(
  scope: Scope,
  connection: Connection,
  event: string,
  note: string,
  outcome: Operation['status'] = 'Completed',
) {
  const state = demoOf(scope)
  const { id, generation } = connection
  state.previous.push({ until: Date.now(), connections: state.connections })
  state.connections = [
    connection,
    ...state.connections.filter((c) => c.id !== id),
  ]
  recordOperation(scope, event, id, note, outcome)
  const operation = state.operations[0]!
  state.events.set(id, [
    {
      id: operation.id,
      event,
      outcome,
      generation,
      at: operation.started,
      by: me,
      note,
    },
    ...(state.events.get(id) ?? []),
  ])
  if (
    id === 'sap-gateway' &&
    findPlace(scope)?.status === 'Degraded' &&
    connection.test === 'Reachable'
  ) {
    const index = problems.findIndex((p) => p.record === id)
    if (index >= 0) problems.splice(index, 1)
  }
}

export type Consumer = {
  id: string
  app: string
  subject: string
  pending: number
  unacknowledged: number
  redelivered: number
  delivered: string
  status: 'Healthy' | 'Lagging'
}
const consumers: readonly Consumer[] = [
  {
    id: 'production-work-order',
    app: 'production',
    subject: 'work_order.*',
    pending: 0,
    unacknowledged: 2,
    redelivered: 0,
    delivered: ago(0.2),
    status: 'Healthy',
  },
  {
    id: 'production-sap-export',
    app: 'production',
    subject: 'work_order.completed',
    pending: 1284,
    unacknowledged: 64,
    redelivered: 311,
    delivered: ago(incidentMinutes),
    status: 'Lagging',
  },
  {
    id: 'quality-inspection',
    app: 'quality',
    subject: 'inspection.*',
    pending: 3,
    unacknowledged: 1,
    redelivered: 0,
    delivered: ago(1),
    status: 'Healthy',
  },
  {
    id: 'quality-archive-writer',
    app: 'quality',
    subject: 'lot.closed',
    pending: 0,
    unacknowledged: 0,
    redelivered: 1,
    delivered: ago(41),
    status: 'Healthy',
  },
  {
    id: 'maintenance-request',
    app: 'maintenance',
    subject: 'request.created',
    pending: 0,
    unacknowledged: 0,
    redelivered: 0,
    delivered: ago(77),
    status: 'Healthy',
  },
]

export function consumersOf(scope: Scope): readonly Consumer[] {
  const place = findPlace(scope)
  if (!place || place.status === 'Inactive') return []
  if (place.status === 'Degraded') return consumers
  return appsOf(place.project).map((app) => ({
    id: app + '-events',
    app,
    subject: app + '.*',
    pending: 0,
    unacknowledged: 0,
    redelivered: 0,
    delivered: ago(1),
    status: 'Healthy',
  }))
}

export type Statement = {
  id: string
  query: string
  calls: number
  mean: number
  max: number
  total: number
  rows: number
  hit: number
}
const statements: readonly Statement[] = [
  [
    'select w.*, s.name from work_order w join station s on s.id = w.station_id where w.status = $1 order by w.due_at limit $2',
    48210,
    21.4,
    1840,
    25,
    91.2,
  ],
  [
    'insert into scrap (work_order_id, reason_id, quantity) values ($1, $2, $3) returning id',
    9120,
    1.9,
    61,
    1,
    99.9,
  ],
  [
    'select sum(quantity) from production_count where work_order_id = $1',
    88410,
    6.2,
    420,
    1,
    97.4,
  ],
  [
    'update work_order set completed_quantity = $2, version = version + 1 where id = $1 and version = $3',
    30180,
    2.7,
    390,
    1,
    99.7,
  ],
  [
    'select * from inspection where lot_id = $1 order by created_at desc',
    12904,
    0.8,
    22,
    6,
    99.9,
  ],
  [
    'select date_trunc($1, started_at), sum(ended_at - started_at) from downtime group by 1',
    214,
    812.5,
    4120,
    48,
    62.3,
  ],
  ['delete from session where expires_at < now()', 1440, 3.1, 55, 11, 99.1],
].map(([query, calls, mean, max, rows, hit], index) => ({
  id: 's' + index,
  query: String(query),
  calls: Number(calls),
  mean: Number(mean),
  max: Number(max),
  total: (Number(calls) * Number(mean)) / 1000,
  rows: Number(rows),
  hit: Number(hit),
}))
const sampleRows = 24_000
const stationCount = 48
const sampleCount = (rows: number, prod: boolean) =>
  prod ? rows : Math.ceil(rows * 0.05)
export const stationOf = (index: number, stations: number) =>
  12 + (index % stations)

const tableSizes = [
  {
    id: 'production_count',
    size: 9_800,
    indexes: 4_100,
    dead: 2.1,
    vacuum: ago(210),
  },
  {
    id: 'work_order',
    size: 184,
    indexes: 96,
    dead: 14.8,
    vacuum: ago(60 * 50),
  },
  {
    id: 'downtime',
    size: 310,
    indexes: 41,
    dead: 0.4,
    vacuum: ago(420),
  },
  {
    id: 'inspection',
    size: 260,
    indexes: 88,
    dead: 1.2,
    vacuum: ago(800),
  },
  {
    id: 'scrap',
    size: 22,
    indexes: 12,
    dead: 0.2,
    vacuum: ago(1300),
  },
  {
    id: 'station',
    size: 0.1,
    indexes: 0.1,
    dead: 0,
    vacuum: ago(60 * 24 * 6),
  },
]
const activity = [
  {
    id: '21873',
    role: 'wamn_app',
    state: 'Active',
    wait: 'IO / DataFileRead',
    seconds: 4.1,
    query: statements[5]!.query,
  },
  {
    id: '21890',
    role: 'wamn_app',
    state: 'Idle in transaction',
    wait: 'Client / ClientRead',
    seconds: 38.6,
    query: statements[3]!.query,
  },
  {
    id: '21701',
    role: 'wamn_cdc',
    state: 'Active',
    wait: 'Activity / WalSenderMain',
    seconds: 86_400,
    query: 'START_REPLICATION SLOT "wamn_mes_prod" LOGICAL',
  },
  {
    id: '21902',
    role: 'wamn_app',
    state: 'Idle',
    wait: 'Client / ClientRead',
    seconds: 0.3,
    query: statements[2]!.query,
  },
]

const mesSchema: Record<string, string[]> = {
  work_order: [
    'id bigint',
    'station_id bigint',
    'status text',
    'quantity integer',
    'completed_quantity integer',
    'due_at timestamptz',
    'version integer',
  ],
  inspection: ['id bigint', 'lot_id bigint', 'created_at timestamptz'],
  station: ['id bigint', 'name text', 'line text', 'active boolean'],
  scrap: [
    'id bigint',
    'work_order_id bigint',
    'reason_id bigint',
    'quantity integer',
    'recorded_at timestamptz',
  ],
  production_count: [
    'id bigint',
    'work_order_id bigint',
    'quantity integer',
    'recorded_at timestamptz',
  ],
  downtime: [
    'id bigint',
    'station_id bigint',
    'started_at timestamptz',
    'ended_at timestamptz',
  ],
}

export function storageGiB(scope: Scope) {
  const value = demoOf(scope).configuration['database.storage']
  return typeof value === 'string'
    ? Number.parseInt(value, 10)
    : scope.env === 'prod'
      ? 100
      : 10
}

export function databaseOf(scope: Scope) {
  const place = findPlace(scope)!
  const prod = place.env === 'prod'
  const active = place.status !== 'Inactive'
  const mes = place.project === 'mes'
  const slot = 'wamn_' + place.project + '_' + place.env
  const names =
    place.project === 'tracker'
      ? ['issue', 'comment']
      : ['stock', 'purchase_order', 'plan']
  const schema: Record<string, string[]> = mes
    ? mesSchema
    : Object.fromEntries(
        names.map((name) => [
          name,
          ['id bigint', 'name text', 'updated_at timestamptz'],
        ]),
      )
  const tables = Object.keys(schema).map((id, i) => {
    const row = tableSizes.find((t) => t.id === id) ?? tableSizes[i]!
    const factor = prod ? 1 : 0.05
    return {
      ...row,
      id,
      rows: sampleCount(id === 'station' ? stationCount : sampleRows, prod),
      size: Number((row.size * factor).toFixed(3)),
      indexes: Number((row.indexes * factor).toFixed(3)),
    }
  })
  const queries = active
    ? statements.slice(0, mes ? 6 : names.length).map((s, i) => {
        const calls = Math.ceil((s.calls * place.requests) / 842)
        return {
          ...s,
          calls,
          total: (calls * s.mean) / 1000,
          query: mes ? s.query : 'select * from ' + names[i] + ' where id = $1',
        }
      })
    : []
  const sessions = active
    ? activity
        .filter(
          (a) =>
            place.status === 'Degraded' || a.state !== 'Idle in transaction',
        )
        .map((a, i) => ({
          ...a,
          query:
            a.role === 'wamn_cdc'
              ? 'START_REPLICATION SLOT "' + slot + '" LOGICAL'
              : mes
                ? a.query
                : queries[i % queries.length]!.query,
        }))
    : []
  const captureSeconds = !active ? 0 : place.capture === 'Lagging' ? 540 : 1.2
  return {
    captureSeconds,
    retained: !active ? 0 : place.capture === 'Lagging' ? 1.8 : 0.1,
    schema,
    slot,
    active,
    tables,
    statements: queries,
    activity: sessions,
    capacityGiB: storageGiB(scope),
    usedGiB: place.usedGiB,
  }
}
export type Database = ReturnType<typeof databaseOf>

export const levels = ['debug', 'info', 'warn', 'error'] as const
export type Level = (typeof levels)[number]
export type LogEntry = {
  id: string
  at: number
  level: Level
  app: string
  component: string
  origin: string
  message: string
  trace?: string
  fields: Record<string, string | number | boolean>
}

const random = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
const hex = (seed: number, length: number) =>
  Array.from({ length }, (_, i) =>
    Math.floor(random(seed * 31 + i * 7.3) * 16).toString(16),
  ).join('')

export type Span = {
  id: string
  parent?: string
  name: string
  service: string
  start: number
  duration: number
  error?: string
  attributes: Record<string, string | number>
}
export type Trace = {
  id: string
  name: string
  app: string
  at: number
  duration: number
  status: 'OK' | 'Error'
  spans: Span[]
  refused?: Connection
}
const operationNames: Record<string, string[]> = {
  production: [
    'POST work_order.complete',
    'GET work_order.list',
    'POST scrap.record',
  ],
  quality: ['GET inspection.list', 'POST inspection.approve'],
  maintenance: ['POST request.create'],
  inventory: ['GET stock.list', 'POST receipt.post'],
  purchasing: ['GET purchase_order.list'],
  mrp: ['POST plan.run'],
  issues: ['GET issue.list', 'POST issue.update'],
}
export const statsOf = (scope: Scope) =>
  appStats.filter((s) => s.env === scope.env && s.project === scope.project)

// Split each connection's daily calls across its applications.
export function outbound(state: Demo, app: string, at: number) {
  const records =
    state.previous.find((change) => at < change.until)?.connections ??
    state.connections
  return records
    .filter((c) => c.status === 'Active' && c.apps.includes(app))
    .map((connection) => ({
      connection,
      rate: connection.calls / 1440 / connection.apps.length,
      failed: connection.test === 'Refused' && at >= incidentStart,
    }))
}

function trace(place: Place, stats: AppStat[], state: Demo, at: number): Trace {
  const index = at / 5000 + places.indexOf(place) * 1000000
  let pick = random(index + 5) * place.requests
  const stat = stats.find((s) => (pick -= s.requests) < 0) ?? stats[0]!
  const app = stat.app
  const names = operationNames[app]!
  const name = names[Math.floor(random(index + 9) * names.length)]!
  const entity = name.split(' ')[1]!.split('.')[0]!
  const table =
    entity === 'receipt' ? 'stock' : entity === 'request' ? 'downtime' : entity
  const release = state.releases.find(
    (r) =>
      r.app === app && r.state !== 'Failed' && Date.parse(r.deployed) <= at,
  )
  const before = stat.incident && at < incidentStart
  let call = random(index + 3) * stat.requests
  const external = outbound(state, app, at).find((c) => (call -= c.rate) < 0)
  const failed = external?.failed || random(index + 2) < 0.0021
  const status = external?.failed ? 502 : failed ? 500 : 200

  const span = (
    id: string,
    parent: string | undefined,
    label: string,
    service: string,
    from: number,
    length: number,
    attributes: Span['attributes'],
    error?: string,
  ): Span => ({
    id,
    parent,
    name: label,
    service,
    start: from * scale,
    duration: length * scale,
    attributes,
    error,
  })
  const total = external ? 150 : 74
  const scale =
    ((before ? 184 : stat.p95) * (0.2 + random(index + 1) ** 4)) / total
  const spans = [
    span(
      'a',
      undefined,
      name,
      'web',
      0,
      total,
      { 'http.response.status_code': status, 'wamn.org': 'wamn' },
      external?.failed
        ? 'Upstream connection refused'
        : failed
          ? 'Request failed'
          : undefined,
    ),
    span('b', 'a', 'authorize ' + name.split(' ')[1], 'host', 2, 5, {
      'wamn.role': 'operator',
    }),
    span('c', 'a', 'invoke ' + app, 'host', 8, total - 10, {
      'wamn.component': app + '.wasm',
      ...(release ? { 'wamn.release': release.version } : {}),
    }),
    span('d', 'c', 'BEGIN', 'postgres', 10, 1, {}),
    span('e', 'c', 'SELECT ' + table, 'postgres', 12, 22, { 'db.rows': 25 }),
    span('f', 'c', 'UPDATE ' + table, 'postgres', 36, 9, { 'db.rows': 1 }),
    span('g', 'c', 'COMMIT', 'postgres', 47, 11, {}),
    ...(external
      ? [
          span(
            'h',
            'c',
            'POST ' + external.connection.authority,
            'connection',
            60,
            78,
            {
              'wamn.connection': external.connection.id,
              'wamn.generation': external.connection.generation,
              'http.response.status_code': external.failed ? 401 : 200,
            },
            external.failed ? 'HTTP 401 invalid_client' : undefined,
          ),
        ]
      : [span('h', 'c', 'publish ' + table + '.updated', 'nats', 59, 4, {})]),
  ]
  return {
    id: at.toString(16).padStart(12, '0') + hex(index + 11, 20),
    name,
    app,
    at,
    duration: total * scale,
    status: failed ? 'Error' : 'OK',
    spans,
    refused: external?.failed ? external.connection : undefined,
  }
}
// The timestamp in the ID lets a detail link recover an older sample.
export function tracesOf(
  scope: Scope,
  end: number,
  id?: string,
  minutes = 10080,
): Trace[] {
  const place = findPlace(scope)!
  if (!place.requests) return []
  const stats = statsOf(place)
  const state = demoOf(place)
  if (id !== undefined) {
    const at = Number.parseInt(id.slice(0, 12), 16)
    if (
      !Number.isFinite(at) ||
      at % 5000 ||
      at > end ||
      at < end - 7 * 86400000
    )
      return []
    const row = trace(place, stats, state, at)
    return row.id === id ? [row] : []
  }
  const list: Trace[] = []
  // At most 720 evenly spaced requests on the five-second grid.
  const step = Math.ceil(minutes / 60) * 5000
  const latest = end - 1000
  const first = end - minutes * 60000
  for (let at = latest - (latest % step); at > first; at -= step)
    list.push(trace(place, stats, state, at))
  return list
}

export function logsOf(
  scope: Scope,
  end = Date.now(),
  traceId?: string,
  minutes?: number,
): LogEntry[] {
  const prod = scope.env === 'prod'
  const traces = tracesOf(scope, end, traceId, minutes)
  const list = traces.flatMap((entry): LogEntry[] => {
    const index = (entry.at / 5000) % sampleCount(sampleRows, prod)
    const station = stationOf(index, sampleCount(stationCount, prod))
    const refused = entry.refused
    const base = { app: entry.app, trace: entry.id }
    const failed = entry.status === 'Error'
    return [
      {
        ...base,
        id: entry.id + '-0',
        at: entry.at,
        level: 'debug',
        component: 'router',
        origin: 'native',
        message: 'request admitted: ' + entry.name,
        fields: { route: entry.name, role: 'operator' },
      },
      {
        ...base,
        id: entry.id + '-1',
        at: entry.at + Math.min(30, entry.duration / 2),
        level: random(index) > 0.8 ? 'warn' : 'info',
        component: entry.app,
        origin: 'guest',
        message:
          entry.app !== 'production'
            ? entry.name
            : random(index) > 0.8
              ? 'work order ' +
                (4500100 + index) +
                ' is 2 hours past its due time'
              : 'work order ' +
                (4500100 + index) +
                ' accepted 40 pieces at station ' +
                station,
        fields:
          entry.app !== 'production'
            ? { operation: entry.name }
            : { work_order: 4500100 + index, station, quantity: 40 },
      },
      {
        ...base,
        id: entry.id + '-2',
        at: entry.at + entry.duration,
        level: failed ? 'error' : 'info',
        component: refused ? 'connection' : 'router',
        origin: 'native',
        message: refused
          ? 'connection ' +
            refused.id +
            ': HTTP 401 invalid_client after 1 attempt'
          : failed
            ? 'request failed: ' + entry.name
            : 'request completed: ' +
              entry.name +
              ' 200 in ' +
              Math.round(entry.duration) +
              ' ms',
        fields: refused
          ? {
              connection: refused.id,
              status: 401,
              attempt: 1,
              generation: refused.generation,
            }
          : {
              status: failed ? 500 : 200,
              duration_ms: Math.round(entry.duration),
            },
      },
    ]
  })
  list.sort((a, b) => a.at - b.at)
  return list
}

export const ranges = [
  { value: '15m', label: 'Last 15 minutes', minutes: 15 },
  { value: '1h', label: 'Last hour', minutes: 60 },
  { value: '6h', label: 'Last 6 hours', minutes: 360 },
  { value: '24h', label: 'Last 24 hours', minutes: 1440 },
  { value: '7d', label: 'Last 7 days', minutes: 10_080 },
] as const
export const minutesOf = (range: string) =>
  ranges.find((r) => r.value === range)?.minutes ?? 60

export type Sample = { key: string; time: Date; value: number }
export function series(
  seed: number,
  range: string,
  options: { base: number; before?: number; fixed?: boolean },
  end = Date.now(),
): Sample[] {
  const first = end - minutesOf(range) * 60000
  const times = new Set(
    Array.from(
      { length: 72 },
      (_, i) => first + Math.round(((end - first) * i) / 71),
    ),
  )
  if (
    options.before !== undefined &&
    incidentStart > first &&
    incidentStart <= end
  ) {
    times.add(incidentStart - 1).add(incidentStart)
  }
  return [...times]
    .sort((a, b) => a - b)
    .map((at) => {
      const base =
        at < incidentStart ? (options.before ?? options.base) : options.base
      const variation =
        options.fixed || at === end
          ? 1
          : 1 +
            0.12 * Math.sin(at / 60000 + seed) +
            0.08 * (random(seed + at / 1000) - 0.5)
      return { key: String(at), time: new Date(at), value: base * variation }
    })
}

export function failures(
  total: Pick<AppStat, 'requests' | 'errorRate' | 'incident'>,
) {
  return {
    base: total.requests * total.errorRate,
    before: total.incident ? total.requests * 0.0021 : undefined,
  }
}
export function latency(total: Pick<AppStat, 'p95' | 'incident'>) {
  return { base: total.p95, before: total.incident ? 184 : undefined }
}
