import { createSignal, Show, untrack } from 'solid-js'
import { InlineAlert } from '@wfe/components/display'
import { Button, Field, FieldError, Input, Label } from '@wfe/components/fields'
import {
  FormFieldColumns,
  FormGrid,
  FormSection,
} from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
import { useToaster } from '@wfe/components/toast'
import { nativeEvents } from '@wfe/components/events'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { choices } from '../shared/workspace/values'
import {
  appsOf,
  deploy,
  placeName,
  findEnvironment,
  operationsOf,
  releasesOf,
  type Release,
} from './data'
import { placeHref } from './route'
import {
  Confirm,
  Go,
  List,
  RecordPage,
  Status,
  protectEdits,
  useNavigate,
  type PageProps,
} from './kit'

const short = (digest: string) => digest.slice(0, 19)

export function ReleasesPage(props: PageProps) {
  return props.route.id === 'deploy' ? (
    <DeployForm route={props.route} />
  ) : props.route.id ? (
    <ReleaseDetail route={props.route} />
  ) : (
    <ReleaseList route={props.route} />
  )
}

function ReleaseList(props: PageProps) {
  const navigate = useNavigate()
  const link = (id: string) => placeHref(props.route, 'releases', id)
  return (
    <List
      title="Releases"
      rows={releasesOf(props.route)}
      sort={[{ id: 'Deployed', desc: true }]}
      toolbar={
        <Button variant="filled" onClick={() => navigate(link('deploy'))}>
          Deploy release
        </Button>
      }
      columns={[
        {
          id: 'Release',
          value: (r) => r.id,
          width: '10rem',
          render: (r) => <Go to={link(r.id)} text={r.id} />,
        },
        {
          id: 'Application',
          value: (r) => r.app,
          kind: 'choice',
          width: '9rem',
        },
        { id: 'Version', value: (r) => r.version, width: '7rem' },
        { id: 'Status', value: (r) => r.state, kind: 'status', width: '9rem' },
        { id: 'Pods', value: (r) => r.pods, width: '6rem' },
        { id: 'Schema', hidden: true, value: (r) => r.schema, width: '7rem' },
        {
          id: 'Digest',
          value: (r) => r.digest,
          width: '13rem',
          render: (r) => (
            <span class="console-mono" title={r.digest}>
              {short(r.digest)}
            </span>
          ),
        },
        {
          id: 'Deployed',
          value: (r) => r.deployed,
          kind: 'date',
          width: '11rem',
        },
        { id: 'Deployed by', value: (r) => r.by, width: '9rem' },
      ]}
    />
  )
}

function ReleaseDetail(props: PageProps) {
  const navigate = useNavigate()
  const toaster = useToaster()
  const [confirm, setConfirm] = createSignal(false)
  const releases = untrack(() => releasesOf(props.route))
  const release = releases.find((r) => r.id === props.route.id)
  if (!release)
    return <InlineAlert tone="error">Release not found.</InlineAlert>
  const live = releases.find(
    (r) =>
      r.app === release.app && (r.state === 'Live' || r.state === 'Inactive'),
  )
  const production = findEnvironment(props.route)?.prod
  const scope = props.route.env + ' / ' + props.route.project
  return (
    <>
      <RecordPage
        title={release.id}
        actions={
          <Show when={release.state === 'Superseded'}>
            <Button onClick={() => setConfirm(true)}>
              Roll back to this release
            </Button>
          </Show>
        }
        notice={
          <Show when={release.state === 'Failed'}>
            <InlineAlert tone="error">
              This release did not become ready. It never served requests.
            </InlineAlert>
          </Show>
        }
        sections={[
          {
            title: 'Release',
            fields: [
              ['Application', release.app],
              ['Version', release.version, 'start'],
              [
                'Status',
                release.state,
                'start',
                () => <Status value={release.state} />,
              ],
              ['Pods', release.pods],
              ['Schema migration', release.schema, 'start'],
              ['Digest', release.digest, 'start'],
              ['Deployed', formatDate(release.deployed)],
              ['Deployed by', release.by],
            ],
          },
        ]}
        tabs={[
          {
            label: 'Operations',
            render: () => (
              <OperationList route={props.route} target={release.app} />
            ),
          },
        ]}
      />
      <Confirm
        open={confirm()}
        onClose={() => setConfirm(false)}
        title={'Roll back application ' + release.app + ' in ' + scope + '?'}
        action="Roll back"
        typed={production ? release.app : undefined}
        onConfirm={() => {
          deploy(props.route, release.app, release.digest, release)
          toaster.show({ title: 'Rollback complete', tone: 'success' })
          navigate(placeHref(props.route, 'operations'))
        }}
      >
        Version {release.version} replaces version {live?.version} in {scope}.
        The rollback does not reverse schema migrations.
      </Confirm>
    </>
  )
}

function DeployForm(props: PageProps) {
  const navigate = useNavigate()
  const toaster = useToaster()
  const apps = appsOf(props.route.project)
  const [app, setApp] = createSignal(apps[0]!)
  const [digest, setDigest] = createSignal('')
  let deployed = false
  protectEdits(() => !deployed && (app() !== apps[0] || digest() !== ''))
  const [invalid, setInvalid] = createSignal(false)
  const [confirm, setConfirm] = createSignal(false)
  const production = findEnvironment(props.route)?.prod
  const live = () =>
    releasesOf(props.route).find(
      (r): r is Release =>
        r.app === app() && (r.state === 'Live' || r.state === 'Inactive'),
    )
  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    const valid = /^sha256:[0-9a-f]{64}$/i.test(digest().trim())
    setInvalid(!valid)
    if (valid) setConfirm(true)
  }
  return (
    <>
      <FormGrid
        data-form-panels="wide"
        as="form"
        novalidate
        spacing="sections"
        ref={nativeEvents<HTMLFormElement>({ submit })}
        primary={{ type: 'submit', children: 'Review deployment' }}
        footer={
          <Button onClick={() => navigate(placeHref(props.route, 'releases'))}>
            Cancel
          </Button>
        }
      >
        <FormSection framed as="fieldset" label="Deploy release">
          <FormFieldColumns columns={['new', 'live']}>
            {(column) => (
              <Show
                when={column() === 'new'}
                fallback={
                  <>
                    <Field readonly>
                      <Label>Current version</Label>
                      <Input value={live()?.version} readonly />
                    </Field>
                    <Field readonly>
                      <Label>Current digest</Label>
                      <Input value={live()?.digest} readonly />
                    </Field>
                  </>
                }
              >
                <Field>
                  <Label>Application</Label>
                  <SelectField
                    label="Application"
                    choices={choices(apps)}
                    value={app()}
                    onValueChange={setApp}
                  />
                </Field>
                <Field required invalid={invalid()}>
                  <Label>Package digest</Label>
                  <Input
                    value={digest()}
                    placeholder="sha256:"
                    onValueChange={(value) => {
                      setDigest(value)
                      setInvalid(false)
                    }}
                  />
                  <FieldError>
                    Enter sha256: and 64 hexadecimal characters.
                  </FieldError>
                </Field>
              </Show>
            )}
          </FormFieldColumns>
        </FormSection>
      </FormGrid>
      <Confirm
        open={confirm()}
        onClose={() => setConfirm(false)}
        title={
          'Deploy application ' + app() + ' to ' + placeName(props.route) + '?'
        }
        action="Deploy"
        typed={production ? app() : undefined}
        onConfirm={() => {
          deploy(props.route, app(), digest().trim().toLowerCase())
          deployed = true
          toaster.show({ title: 'Deployment complete', tone: 'success' })
          navigate(placeHref(props.route, 'operations'))
        }}
      >
        Digest <span class="console-mono">{digest().trim()}</span>. Replaces
        version {live()?.version}. Schema migrations run first and cannot be
        reversed.
      </Confirm>
    </>
  )
}

function OperationList(props: PageProps & { target?: string }) {
  const rows = () =>
    operationsOf(props.route).filter(
      (o) => !props.target || o.app === props.target,
    )
  return (
    <List
      title="Operations"
      rows={rows()}
      sort={[{ id: 'Started', desc: true }]}
      columns={[
        {
          id: 'Operation',
          value: (o) => o.id,
          width: '9rem',
          render: (o) => (
            <Go to={placeHref(props.route, 'operations', o.id)} text={o.id} />
          ),
        },
        { id: 'Type', value: (o) => o.type, kind: 'choice', width: '11rem' },
        { id: 'Target', value: (o) => o.target, width: '10rem' },
        { id: 'Status', value: (o) => o.status, kind: 'status', width: '9rem' },
        {
          id: 'Started',
          value: (o) => o.started,
          kind: 'date',
          width: '11rem',
        },
        {
          id: 'Duration',
          value: (o) => o.seconds,
          kind: 'number',
          width: '8rem',
          render: (o) => (o.seconds === undefined ? '—' : o.seconds + ' s'),
        },
        { id: 'Started by', hidden: true, value: (o) => o.by, width: '9rem' },
        { id: 'Detail', value: (o) => o.detail, width: '16rem' },
      ]}
    />
  )
}

export function OperationsPage(props: PageProps) {
  const operation = untrack(() => operationsOf(props.route)).find(
    (o) => o.id === props.route.id,
  )
  if (!props.route.id) return <OperationList route={props.route} />
  if (!operation)
    return <InlineAlert tone="error">Operation not found.</InlineAlert>
  return (
    <RecordPage
      title={operation.id}
      notice={
        <Show when={operation.status !== 'Completed'}>
          <InlineAlert
            tone={operation.status === 'Running' ? 'neutral' : 'error'}
          >
            {(() => {
              const index = operation.steps.findIndex(
                (step) => step.status === operation.status,
              )
              const step = operation.steps[index]
              return step
                ? `Step ${index + 1} of ${operation.steps.length}: ${step.name}. ${step.note}.`
                : operation.detail
            })()}
          </InlineAlert>
        </Show>
      }
      sections={[
        {
          title: 'Operation',
          fields: [
            ['Type', operation.type],
            ['Target', operation.target],
            [
              'Status',
              operation.status,
              'start',
              () => <Status value={operation.status} />,
            ],
            ['Started', formatDate(operation.started)],
            [
              'Duration',
              operation.seconds === undefined
                ? 'Not complete'
                : operation.seconds + ' s',
              'start',
            ],
            ['Started by', operation.by],
            ['Detail', operation.detail, 'multiline'],
          ],
        },
      ]}
      tabs={[
        {
          label: 'Steps',
          render: () => (
            <List
              title="Steps"
              rows={operation.steps.map((step, index) => ({
                ...step,
                id: String(index + 1),
              }))}
              columns={[
                { id: 'Step', value: (s) => s.id, width: '5rem' },
                { id: 'Name', value: (s) => s.name, width: '14rem' },
                {
                  id: 'Status',
                  value: (s) => s.status,
                  kind: 'status',
                  width: '9rem',
                },
                {
                  id: 'Duration',
                  value: (s) => s.seconds,
                  kind: 'number',
                  width: '8rem',
                  render: (s) =>
                    s.seconds === undefined ? '—' : s.seconds + ' s',
                },
                { id: 'Result', value: (s) => s.note, width: '22rem' },
              ]}
            />
          ),
        },
      ]}
    />
  )
}
