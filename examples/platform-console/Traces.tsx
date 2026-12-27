import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { EmptyState, InlineAlert } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'
import { SelectField } from '@wfe/components/select'
import {
  Chart,
  ChartLegend,
  symbolDots,
  chartColors,
  defineChart,
  dot,
  recordTooltip,
  scaleLinear,
  scaleTime,
} from '@wfe/components/chart'
import { FormGrid } from '@wfe/components/form-layout'
import { RecordFields } from '../shared/workspace/RecordFields'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { choices } from '../shared/workspace/values'
import {
  placeName,
  logsOf,
  minutesOf,
  tracesOf,
  type Span,
  type Trace,
} from './data'
import { LogTable } from './Logs'
import { placeHref } from './route'
import {
  allApps,
  AppSelect,
  useSession,
  duration,
  stamp,
  timeAxis,
  Fit,
  Go,
  List,
  RangeSelect,
  Stack,
  Status,
  type PageProps,
} from './kit'

export function TracesPage(props: PageProps) {
  if (!props.route.id) return <TraceList route={props.route} />
  const trace = untrack(() =>
    tracesOf(props.route, Date.now(), props.route.id).at(0),
  )
  if (!trace) return <InlineAlert tone="neutral">Trace not found.</InlineAlert>
  return <TraceDetail route={props.route} trace={trace} />
}

const filters = new Map<string, { range: string; status: string }>()
function TraceList(props: PageProps) {
  const key = placeName(props.route)
  const saved = filters.get(key)
  const [range, setRange] = createSignal(saved?.range ?? '6h')
  const { app } = useSession()
  const [status, setStatus] = createSignal(saved?.status ?? 'Any status')
  const rows = createMemo(() => {
    const end = Date.now()
    return tracesOf(props.route, end, undefined, minutesOf(range())).filter(
      (t) =>
        (app() === allApps || t.app === app()) &&
        (status() === 'Any status' || t.status === status()),
    )
  })
  const chart = createMemo(() =>
    defineChart({
      marks: ['OK', 'Error'].map((state) =>
        symbolDots(
          dot(
            rows()
              .filter((t) => t.status === state)
              .map((t) => ({ ...t, time: new Date(t.at) })),
            {
              id: state,
              key: 'id',
              x: 'time',
              y: 'duration',
              fill:
                state === 'Error'
                  ? chartColors.status.error
                  : chartColors.series(1),
            },
          ),
          () => (state === 'Error' ? 'triangle' : 'circle'),
        ),
      ),
      scales: {
        x: { scale: scaleTime, axis: timeAxis },
        y: { scale: scaleLinear, axis: { label: 'ms', ticks: { count: 3 } } },
      },
      tooltip: recordTooltip(
        (row: Trace & { time: Date }) => stamp(row.at) + ' · ' + row.name,
        [
          {
            label: 'Duration',
            value: (row) => Math.round(row.duration),
            unit: 'ms',
          },
          { label: 'Status', value: (row) => row.status },
        ],
      ),
    }),
  )
  return (
    <Stack
      top={
        <>
          <div class="console-filters">
            <RangeSelect
              value={range()}
              onChange={(value) => {
                filters.set(key, { range: value, status: status() })
                setRange(value)
              }}
            />
            <AppSelect project={props.route.project} />
            <SelectField
              label="Status"
              choices={choices(['Any status', 'OK', 'Error'])}
              value={status()}
              onValueChange={(value) => {
                filters.set(key, { range: range(), status: value })
                setStatus(value)
              }}
            />
            <span class="console-note">Sampled requests</span>
          </div>
          <Show
            when={rows().length}
            fallback={<EmptyState>No traces in this range.</EmptyState>}
          >
            <Chart
              definition={chart()}
              ariaLabel="Trace duration over time"
              height={150}
              initialWidth={800}
            />
            <ChartLegend
              label="Trace status"
              items={[
                {
                  id: 'OK',
                  label: 'OK',
                  shape: 'dot',
                  color: chartColors.series(1),
                },
                {
                  id: 'Error',
                  label: 'Error',
                  shape: 'triangle',
                  color: chartColors.status.error,
                },
              ]}
            />
          </Show>
        </>
      }
    >
      <List
        title="Traces"
        remember
        rows={rows()}
        sort={[{ id: 'Started', desc: true }]}
        columns={[
          {
            id: 'Trace',
            value: (t) => t.id,
            width: '8rem',
            render: (t) => (
              <Go
                to={placeHref(props.route, 'traces', t.id)}
                text={t.id.slice(-8)}
                label={'trace ' + t.id}
              />
            ),
          },
          { id: 'Request', value: (t) => t.name, width: '18rem' },
          {
            id: 'Application',
            value: (t) => t.app,
            kind: 'choice',
            width: '9rem',
          },
          {
            id: 'Status',
            value: (t) => t.status,
            kind: 'status',
            width: '7rem',
          },
          {
            id: 'Duration',
            value: (t) => t.duration,
            kind: 'number',
            width: '8rem',
            render: (t) => duration(t.duration),
          },
          {
            id: 'Spans',
            value: (t) => t.spans.length,
            kind: 'number',
            width: '6rem',
          },
          {
            id: 'Started',
            value: (t) => new Date(t.at).toISOString(),
            kind: 'date',
            width: '11rem',
          },
        ]}
      />
    </Stack>
  )
}

const services = ['web', 'host', 'postgres', 'connection', 'nats']

function TraceDetail(props: PageProps & { trace: Trace }) {
  const trace = props.trace
  const entries = untrack(() => logsOf(props.route, Date.now(), trace.id))
  const [selected, setSelected] = createSignal<Span>(
    trace.spans.find((s) => s.error && s.service !== 'web') ?? trace.spans[0]!,
  )
  const depth = (span: Span): number => {
    const parent = trace.spans.find((s) => s.id === span.parent)
    return parent ? depth(parent) + 1 : 0
  }
  const color = (span: Span) =>
    span.error
      ? chartColors.status.error
      : chartColors.series(services.indexOf(span.service) + 1)
  return (
    <FormGrid spacing="sections">
      <RecordFields
        title={trace.name}
        fields={[
          ['Application', trace.app],
          [
            'Status',
            trace.status,
            'start',
            () => <Status value={trace.status} />,
          ],
          ['Duration', duration(trace.duration), 'start'],
          ['Started', formatDate(new Date(trace.at).toISOString())],
        ]}
      />
      <Fit rows={trace.spans.length}>
        <List
          title="Spans"
          rows={trace.spans}
          columns={[
            {
              id: 'Span',
              value: (s) => s.name,
              width: '20rem',
              render: (span) => (
                <Button
                  variant="ghost"

                  aria-pressed={selected().id === span.id ? 'true' : 'false'}
                  style={{ 'margin-inline-start': depth(span) * 1.25 + 'rem' }}
                  title={span.name}
                  onClick={() => setSelected(span)}
                >
                  {span.name}
                </Button>
              ),
            },
            {
              id: 'Service',
              value: (s) => s.service,
              kind: 'choice',
              width: '9rem',
            },
            {
              id: 'Status',
              value: (s) => (s.error ? 'Error' : 'OK'),
              kind: 'status',
              width: '7rem',
            },
            {
              id: 'Starts after',
              value: (s) => s.start,
              kind: 'number',
              width: '9rem',
              render: (s) => duration(s.start),
            },
            {
              id: 'Duration',
              value: (s) => s.duration,
              kind: 'number',
              width: '8rem',
              render: (s) => duration(s.duration),
            },
            {
              id: 'Timeline',
              value: (s) => s.start,
              kind: 'number',
              width: '13rem',
              render: (span) => (
                <span class="console-span-track">
                  <span
                    class="console-span-bar"
                    style={{
                      'inset-inline-start':
                        (span.start / trace.duration) * 100 + '%',
                      width: (span.duration / trace.duration) * 100 + '%',
                      background: color(span),
                    }}
                  />
                </span>
              ),
            },
          ]}
        />
      </Fit>
      <Show when={selected()} keyed>
        {(span) => (
          <>
            <Show when={span.error}>
              <InlineAlert tone="error">{span.error}</InlineAlert>
            </Show>
            <RecordFields
              title={'Span: ' + span.name}
              fields={[
                ['Service', span.service],
                ['Starts after', duration(span.start), 'start'],
                ['Duration', duration(span.duration), 'start'],
                ...Object.entries(span.attributes).map(
                  ([name, value]) => [name, String(value), 'start'] as const,
                ),
              ]}
            />
          </>
        )}
      </Show>
      <Fit rows={entries.length}>
        <LogTable
          route={props.route}
          title="Logs of this trace"
          viewId="trace-logs"
          rows={entries}
        />
      </Fit>
    </FormGrid>
  )
}
