import { For, untrack } from 'solid-js'
import { Meter, StatusTile, TileRow } from '@wfe/components'
import { DashboardGrid, DashboardPanel } from '@wfe/components/dashboard'
import { Tabs } from '@wfe/components/tabs'
import { databaseOf, series, type Database } from './data'
import { duration, List, Stack, Trend, type PageProps } from './kit'

const size = (mb: number) =>
  mb >= 1024 ? (mb / 1024).toFixed(1) + ' GiB' : mb + ' MiB'
const seconds = (value: number) =>
  value >= 3600 ? (value / 3600).toFixed(1) + ' h' : value + ' s'

export function DatabasePage(props: PageProps) {
  const db = untrack(() => databaseOf(props.route))
  const active = db.activity.filter((a) => a.state === 'Active').length
  const idle = db.activity.length - active
  const transaction = db.activity.find((a) => a.state === 'Idle in transaction')

  const calls = db.statements.reduce((sum, s) => sum + s.calls, 0)
  const hits = db.statements.reduce((sum, s) => sum + s.calls * s.hit, 0)
  const tabs = [
    { label: 'Statements', render: () => <Statements db={db} /> },
    { label: 'Tables', render: () => <Tables db={db} /> },
    { label: 'Sessions', render: () => <Sessions db={db} /> },
    { label: 'Trends', render: () => <Trends db={db} /> },
  ]
  return (
    <Stack
      top={
        <TileRow columns={{ narrow: 2, medium: 2, wide: 4 }} gap="layout">
          <StatusTile
            label="Sessions"
            value={db.activity.length + ' of 140'}
            state="ok"
            detail={active + ' active, ' + idle + ' idle'}
          />
          <StatusTile
            label="Storage"
            value={db.usedGiB + ' of ' + db.capacityGiB + ' GiB'}
            state="ok"
            detail="Used storage"
          />
          <StatusTile
            label="Cache hit rate"
            value={calls ? (hits / calls).toFixed(1) + '%' : '—'}
            state={calls ? 'ok' : 'unknown'}
            detail="All statements"
          />
          <StatusTile
            label="Idle transaction"
            value={transaction ? seconds(transaction.seconds) : 'None'}
            state={transaction ? 'warning' : 'ok'}
            detail={
              transaction ? 'Session ' + transaction.id : 'No idle transaction'
            }
          />
        </TileRow>
      }
    >
      <Tabs
        fill
        data-form-panels=""
        defaultValue="Statements"
        panelMount="active"
      >
        <Tabs.List aria-label="Database sections">
          <For each={tabs}>
            {(tab) => (
              <Tabs.Trigger value={tab.label}>{tab.label}</Tabs.Trigger>
            )}
          </For>
        </Tabs.List>
        <For each={tabs}>
          {(tab) => (
            <Tabs.Content
              value={tab.label}
              padding={tab.label === 'Trends' ? undefined : 'none'}
            >
              {tab.render()}
            </Tabs.Content>
          )}
        </For>
      </Tabs>
    </Stack>
  )
}

function Statements({ db }: { db: Database }) {
  const statements = db.statements
  const total = statements.reduce((sum, s) => sum + s.total, 0)
  return (
    <List
      title="Statements by total time"
      viewId="statements"
      rows={statements}
      sort={[{ id: 'Total time', desc: true }]}
      columns={[
        {
          id: 'Statement',
          value: (s) => s.query,
          width: '22rem',
          render: (s) => (
            <span class="console-mono" title={s.query}>
              {s.query}
            </span>
          ),
        },
        { id: 'Calls', value: (s) => s.calls, kind: 'number', width: '7rem' },
        {
          id: 'Total time',
          value: (s) => s.total,
          kind: 'number',
          width: '8rem',
          render: (s) => duration(s.total * 1000),
        },
        {
          id: 'Share',
          value: (s) => s.total / total,
          kind: 'number',
          width: '7rem',
          render: (s) => ((s.total / total) * 100).toFixed(1) + '%',
        },
        {
          id: 'Mean',
          value: (s) => s.mean,
          kind: 'number',
          width: '7rem',
          render: (s) => duration(s.mean),
        },
        {
          id: 'Max',
          value: (s) => s.max,
          kind: 'number',
          width: '7rem',
          render: (s) => duration(s.max),
        },
        {
          id: 'Rows/call',
          hidden: true,
          value: (s) => s.rows,
          kind: 'number',
          width: '8rem',
        },
        {
          id: 'Cache hit',
          value: (s) => s.hit,
          kind: 'number',
          width: '8rem',
          render: (s) => s.hit.toFixed(1) + '%',
        },
      ]}
    />
  )
}

function Tables({ db }: { db: Database }) {
  return (
    <List
      title="Tables"
      rows={db.tables}
      sort={[{ id: 'Size', desc: true }]}
      columns={[
        { id: 'Table', value: (t) => t.id, width: '13rem' },
        {
          id: 'Rows (estimate)',
          value: (t) => t.rows,
          kind: 'number',
          width: '11rem',
        },
        {
          id: 'Size',
          value: (t) => t.size,
          kind: 'number',
          width: '8rem',
          render: (t) => size(t.size),
        },
        {
          id: 'Indexes',
          value: (t) => t.indexes,
          kind: 'number',
          width: '8rem',
          render: (t) => size(t.indexes),
        },
        {
          id: 'Dead rows',
          value: (t) => t.dead,
          kind: 'number',
          width: '8rem',
          render: (t) => t.dead + '%',
        },
        {
          id: 'Last vacuum',
          value: (t) => t.vacuum,
          kind: 'date',
          width: '11rem',
        },
      ]}
    />
  )
}

function Sessions({ db }: { db: Database }) {
  return (
    <List
      title="Sessions"
      rows={db.activity}
      sort={[{ id: 'Time in state', desc: true }]}
      columns={[
        { id: 'Session', value: (a) => a.id, width: '7rem' },
        { id: 'Login', value: (a) => a.role, kind: 'choice', width: '9rem' },
        { id: 'State', value: (a) => a.state, kind: 'status', width: '11rem' },
        {
          id: 'Time in state',
          value: (a) => a.seconds,
          kind: 'number',
          width: '9rem',
          render: (a) => seconds(a.seconds),
        },
        { id: 'Waits for', value: (a) => a.wait, width: '14rem' },
        {
          id: 'Statement',
          value: (a) => a.query,
          width: '22rem',
          render: (a) => (
            <span class="console-mono" title={a.query}>
              {a.query}
            </span>
          ),
        },
      ]}
    />
  )
}

function Trends({ db }: { db: Database }) {
  return (
    <DashboardGrid minPanelWidth="24rem" gap="layout">
      <Trend
        title="Transactions"
        unit="per second"
        series={[
          {
            label: 'Commits',
            samples: series(21, '24h', { base: db.activity.length * 2 }),
          },
          {
            label: 'Rollbacks',
            error: true,
            samples: series(22, '24h', { base: db.activity.length * 0.01 }),
          },
        ]}
      />
      <Trend
        title="Sessions"
        unit="sessions"
        series={[
          {
            label: 'Active',
            samples: series(23, '24h', {
              base: db.activity.filter((a) => a.state === 'Active').length,
              fixed: true,
            }),
          },
          {
            label: 'Idle',
            samples: series(24, '24h', {
              base: db.activity.filter((a) => a.state !== 'Active').length,
              fixed: true,
            }),
          },
        ]}
      />
      <DashboardPanel title="Limits">
        <Meter
          label="Sessions"
          value={db.activity.length}
          max={140}
          thresholds={[{ at: 112, tone: 'warning', label: 'High' }]}
        />
        <Meter
          label="Storage (GiB)"
          value={db.usedGiB}
          max={db.capacityGiB}
          thresholds={[
            { at: db.capacityGiB * 0.8, tone: 'warning', label: 'High' },
          ]}
        />
        <Meter
          label="Retained log for capture (GiB)"
          value={db.retained}
          max={10}
          thresholds={[{ at: 7, tone: 'warning', label: 'High' }]}
        />
      </DashboardPanel>
    </DashboardGrid>
  )
}
