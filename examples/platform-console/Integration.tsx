import { createSignal, Show, untrack, onCleanup } from 'solid-js'
import { InlineAlert } from '@wfe/components/display'
import { StatusTile, TileRow, SwitchField } from '@wfe/components'
import { Button, Field, FieldError, Input, Label } from '@wfe/components/fields'
import {
  FormActions,
  FormFieldColumns,
  FormGrid,
  FormSection,
} from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
import { useToaster } from '@wfe/components/toast'
import { nativeEvents } from '@wfe/components/events'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { LoadingArea } from '../shared/loading/LoadingArea'
import { choices } from '../shared/workspace/values'
import {
  connectionsOf,
  demoOf,
  consumersOf,
  databaseOf,
  saveConnection,
  findEnvironment,
  type Connection,
} from './data'
import { placeHref } from './route'
import {
  Confirm,
  Go,
  List,
  RecordPage,
  Stack,
  Status,
  protectEdits,
  useNavigate,
  type PageProps,
} from './kit'

export function ConnectionsPage(props: PageProps) {
  if (props.route.id === 'create')
    return <CreateConnection route={props.route} />
  if (props.route.id) {
    const connection = () =>
      connectionsOf(props.route).find((c) => c.id === props.route.id)
    return (
      <Show
        when={connection()}
        fallback={<InlineAlert tone="error">Connection not found.</InlineAlert>}
      >
        {(current) => (
          <ConnectionDetail route={props.route} connection={current()} />
        )}
      </Show>
    )
  }
  return <ConnectionList route={props.route} />
}

function ConnectionList(props: PageProps) {
  const navigate = useNavigate()
  const link = (id: string) => placeHref(props.route, 'connections', id)
  return (
    <List
      title="Connections"
      rows={connectionsOf(props.route)}
      toolbar={
        <Button variant="filled" onClick={() => navigate(link('create'))}>
          Create connection
        </Button>
      }
      columns={[
        {
          id: 'Name',
          value: (c) => c.id,
          width: '11rem',
          render: (c) => <Go to={link(c.id)} text={c.id} />,
        },
        { id: 'Type', value: (c) => c.type, kind: 'choice', width: '9rem' },
        { id: 'Target', value: (c) => c.authority, width: '13rem' },
        { id: 'Status', value: (c) => c.status, kind: 'status', width: '9rem' },
        {
          id: 'Last test',
          value: (c) => c.test,
          kind: 'status',
          width: '9rem',
        },
        {
          id: 'Tested',
          hidden: true,
          value: (c) => c.testedAt,
          kind: 'date',
          width: '11rem',
        },
        { id: 'Used by', value: (c) => c.apps.join(', '), width: '11rem' },
        {
          id: 'Calls (24 h)',
          value: (c) => c.calls,
          kind: 'number',
          width: '8rem',
        },
        {
          id: 'Failed (24 h)',
          hidden: true,
          value: (c) => c.failures,
          kind: 'number',
          width: '8rem',
        },
        {
          id: 'Authentication',
          hidden: true,
          value: (c) => c.auth,
          kind: 'choice',
          width: '13rem',
        },
      ]}
    />
  )
}

function ConnectionDetail(props: PageProps & { connection: Connection }) {
  const toaster = useToaster()
  const connection = () => props.connection
  const active = () => connection().status === 'Active'
  const missing = () => connection().status === 'No credential'
  const update = (
    patch: Partial<Connection>,
    event: string,
    note: string,
    failed = false,
  ) =>
    saveConnection(
      props.route,
      { ...connection(), ...patch },
      event,
      note,
      failed ? 'Failed' : 'Completed',
    )
  const activate = (enabled: boolean) => {
    if (missing() || testing()) return
    update(
      { status: enabled ? 'Active' : 'Inactive' },
      enabled ? 'Activate' : 'Deactivate',
      connection().authority,
    )
  }
  const [testing, setTesting] = createSignal(false)
  const [credential, setCredential] = createSignal(false)
  const [secret, setSecret] = createSignal('')
  const [confirm, setConfirm] = createSignal(false)
  const production = findEnvironment(props.route)?.prod
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))
  const test = () => {
    if (missing() || testing()) return
    setTesting(true)
    timer = setTimeout(() => {
      setTesting(false)
      const failed = connection().test === 'Refused'
      const result = failed ? 'Refused' : 'Reachable'
      update(
        { test: result, testedAt: new Date().toISOString() },
        'Test connection',
        result,
        failed,
      )
    }, 900)
  }
  return (
    <>
      <RecordPage
        title={connection().id}
        actions={
          <>
            <Button disabled={testing() || missing()} onClick={test}>
              <Show when={testing()} fallback="Test">
                <LoadingArea size="line" label="Testing" />
              </Show>
            </Button>
            <Show when={connection().auth !== 'none'}>
              <Button
                disabled={testing()}
                onClick={() => {
                  setSecret('')
                  setCredential((open) => !open)
                }}
              >
                Set credential
              </Button>
            </Show>
            <Button
              disabled={testing() || missing()}
              onClick={() => {
                if (active()) setConfirm(true)
                else activate(true)
              }}
            >
              {active() ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        }
        notice={
          <>
            <Show when={missing()}>
              <InlineAlert tone="neutral">
                Set a credential before testing or activating.
              </InlineAlert>
            </Show>
            <Show when={connection().test === 'Reachable'}>
              <InlineAlert tone="success">Last test passed.</InlineAlert>
            </Show>
            <Show when={connection().test === 'Refused'}>
              <InlineAlert tone="error" announce="polite">
                HTTP 401 from https://{connection().authority}/oauth/token:
                invalid_client. Set a new credential, then test again.
              </InlineAlert>
            </Show>
            <Show when={credential()}>
              <FormSection framed as="fieldset" label="Set credential">
                <FormGrid spacing="sections">
                  <Field>
                    <Label>{credentialLabels[connection().auth]}</Label>
                    <Input
                      type="password"
                      autocomplete="off"
                      value={secret()}
                      onValueChange={setSecret}
                    />
                  </Field>
                  <FormActions align="start">
                    <Button
                      disabled={!secret().trim() || testing()}
                      onClick={() => {
                        update(
                          {
                            generation: connection().generation + 1,
                            status: missing()
                              ? 'Inactive'
                              : connection().status,
                            test: 'Not tested',
                            testedAt: undefined,
                            expires: undefined,
                          },
                          'Set credential',
                          'Credential updated',
                        )
                        setSecret('')
                        setCredential(false)
                        toaster.show({
                          title: 'Credential stored',
                          description: 'Test the connection.',
                          tone: 'success',
                        })
                      }}
                    >
                      Store credential
                    </Button>
                  </FormActions>
                </FormGrid>
              </FormSection>
            </Show>
          </>
        }
        sections={[
          {
            title: 'Connection',
            fields: [
              ['Name', connection().id],
              ['Type', connection().type],
              [
                'Status',
                connection().status,
                'start',
                () => <Status value={connection().status} />,
              ],
              ['Last test', connection().test],
              ['Tested', formatDate(connection().testedAt ?? '')],
              ['Target', connection().authority],
              ['Authentication', connection().auth],
              ['Used by', connection().apps.join(', ') || 'No application'],
              ['Credential version', connection().generation, 'start'],
              [
                'Token expires',
                connection().expires
                  ? formatDate(connection().expires!)
                  : 'No token',
              ],
            ],
          },
          {
            title: 'Call logging',
            fields: [
              ['Level', connection().logLevel],
              ['Payload', connection().logPayload ? 'Logged' : 'Not logged'],
              [
                'Calls in 24 hours',
                connection().calls.toLocaleString('en-US'),
                'start',
              ],
              [
                'Failed calls in 24 hours',
                connection().failures.toLocaleString('en-US'),
                'start',
              ],
            ],
          },
        ]}
        tabs={[
          {
            label: 'Events',
            render: () => (
              <List
                title="Events"
                viewId="connection-events"
                rows={demoOf(props.route).events.get(connection().id) ?? []}
                sort={[{ id: 'Time', desc: true }]}
                columns={[
                  {
                    id: 'Time',
                    value: (e) => e.at,
                    kind: 'date',
                    width: '11rem',
                  },
                  {
                    id: 'Event',
                    value: (e) => e.event,
                    kind: 'choice',
                    width: '10rem',
                  },
                  {
                    id: 'Outcome',
                    value: (e) => e.outcome,
                    kind: 'status',
                    width: '9rem',
                  },
                  {
                    id: 'Credential version',
                    label: 'Version',
                    value: (e) => e.generation,
                    kind: 'number',
                    width: '8rem',
                  },
                  { id: 'By', value: (e) => e.by, width: '9rem' },
                  { id: 'Detail', value: (e) => e.note, width: '22rem' },
                ]}
              />
            ),
          },
        ]}
      />
      <Confirm
        open={confirm()}
        onClose={() => setConfirm(false)}
        title={'Deactivate ' + connection().id + '?'}
        action="Deactivate"
        typed={production ? connection().id : undefined}
        onConfirm={() => activate(false)}
      >
        Calls from {connection().apps.join(' and ') || 'no application'} fail
        until you activate the connection again.
      </Confirm>
    </>
  )
}

const credentialLabels: Record<string, string> = {
  basic: 'Password',
  api_key: 'API key',
  oauth2_client_credentials: 'Client secret',
  oauth2_authorization_code: 'Authorization code',
  gcs_service_account: 'Service account key',
  s3_access_key: 'Secret access key',
}
const authentication: Record<string, string[]> = {
  http: ['none', 'basic', 'api_key', 'oauth2_client_credentials'],
  blobstore: ['gcs_service_account', 's3_access_key'],
  'google-sheets': ['oauth2_authorization_code'],
}

function CreateConnection(props: PageProps) {
  const navigate = useNavigate()
  const toaster = useToaster()
  const [type, setType] = createSignal('http')
  const [auth, setAuth] = createSignal('basic')
  const [name, setName] = createSignal('')
  const [target, setTarget] = createSignal('')
  const [payload, setPayload] = createSignal(false)
  const [tried, setTried] = createSignal(false)
  let done = false
  protectEdits(
    () =>
      !done &&
      (name() !== '' ||
        target() !== '' ||
        type() !== 'http' ||
        auth() !== 'basic' ||
        payload()),
  )
  const nameValid = () => /^[a-z][a-z0-9_-]{0,62}$/.test(name())
  const duplicate = () =>
    name() === 'create' ||
    connectionsOf(props.route).some((c) => c.id === name())
  const validHost = () =>
    target().length <= 253 &&
    target()
      .split('.')
      .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    setTried(true)
    if (
      !nameValid() ||
      duplicate() ||
      !validHost() ||
      !authentication[type()]?.includes(auth())
    )
      return
    saveConnection(
      props.route,
      {
        id: name(),
        type: type(),
        auth: auth(),
        authority: target(),
        status: auth() === 'none' ? 'Inactive' : 'No credential',
        test: 'Not tested',
        generation: 0,
        apps: [],
        calls: 0,
        failures: 0,
        logLevel: 'info',
        logPayload: payload(),
      },
      'Create connection',
      target(),
    )
    done = true
    toaster.show({
      title: 'Connection created',
      tone: 'success',
    })
    navigate(placeHref(props.route, 'connections', name()))
  }
  return (
    <FormGrid
      data-form-panels="wide"
      as="form"
      novalidate
      spacing="sections"
      ref={nativeEvents<HTMLFormElement>({ submit })}
      primary={{ type: 'submit', children: 'Create connection' }}
      footer={
        <Button
          onClick={() => {
            done = true
            navigate(placeHref(props.route, 'connections'))
          }}
        >
          Cancel
        </Button>
      }
    >
      <FormSection framed as="fieldset" label="Connection">
        <FormFieldColumns columns={['left', 'right']}>
          {(column) => (
            <Show
              when={column() === 'left'}
              fallback={
                <>
                  <Field>
                    <Label>Type</Label>
                    <SelectField
                      label="Type"
                      choices={choices(Object.keys(authentication))}
                      value={type()}
                      onValueChange={(value) => {
                        setType(value)
                        setAuth(authentication[value]![0]!)
                      }}
                    />
                  </Field>
                  <Field>
                    <Label>Authentication</Label>
                    <SelectField
                      label="Authentication"
                      choices={choices(authentication[type()]!)}
                      value={auth()}
                      onValueChange={setAuth}
                    />
                  </Field>
                </>
              }
            >
              <Field
                required
                invalid={tried() && (!nameValid() || duplicate())}
              >
                <Label>Name</Label>
                <Input value={name()} onValueChange={setName} />
                <FieldError>
                  {duplicate()
                    ? 'Name already in use.'
                    : 'Start with a letter. Use up to 63 letters a-z, digits, _ or -.'}
                </FieldError>
              </Field>
              <Field required invalid={tried() && !validHost()}>
                <Label>Target host</Label>
                <Input value={target()} onValueChange={setTarget} />
                <FieldError>Enter a host name.</FieldError>
              </Field>
              <SwitchField
                label="Log request and response bodies"
                checked={payload()}
                onCheckedChange={(value: boolean) => setPayload(value)}
              />
            </Show>
          )}
        </FormFieldColumns>
      </FormSection>
    </FormGrid>
  )
}

export function ConsumersPage(props: PageProps) {
  const db = untrack(() => databaseOf(props.route))
  const consumers = consumersOf(props.route)
  const pending = consumers.reduce((sum, c) => sum + c.pending, 0)
  return (
    <Stack
      top={
        <TileRow columns={{ narrow: 2, medium: 2, wide: 4 }} gap="layout">
          <StatusTile
            label="Replication slot"
            value={db.active ? 'Active' : 'Stopped'}
            state={db.active ? 'ok' : 'unknown'}
            detail={db.slot}
          />
          <StatusTile
            label="Retained log"
            value={db.retained + ' of 10 GiB'}
            state={db.active ? 'ok' : 'unknown'}
            detail="Limit 10 GiB"
          />
          <StatusTile
            label="Capture delay"
            value={db.active ? db.captureSeconds + ' s' : 'Stopped'}
            state={
              !db.active ? 'unknown' : db.captureSeconds > 60 ? 'warning' : 'ok'
            }
            detail="All applications"
          />
          <StatusTile
            label="Pending events"
            value={pending}
            format="number-grouped"
            state={pending ? 'warning' : 'ok'}
            detail="All consumers"
          />
        </TileRow>
      }
    >
      <List
        title="Event consumers"
        rows={consumers}
        sort={[{ id: 'Pending', desc: true }]}
        columns={[
          { id: 'Consumer', value: (c) => c.id, width: '13rem' },
          {
            id: 'Application',
            value: (c) => c.app,
            kind: 'choice',
            width: '9rem',
          },
          { id: 'Subject', value: (c) => c.subject, width: '13rem' },
          {
            id: 'Status',
            value: (c) => c.status,
            kind: 'status',
            width: '8rem',
          },
          {
            id: 'Pending',
            value: (c) => c.pending,
            kind: 'number',
            width: '7rem',
          },
          {
            id: 'Unacknowledged',
            hidden: true,
            value: (c) => c.unacknowledged,
            kind: 'number',
            width: '12rem',
          },
          {
            id: 'Redelivered',
            value: (c) => c.redelivered,
            kind: 'number',
            width: '9rem',
          },
          {
            id: 'Last delivery',
            value: (c) => c.delivered,
            kind: 'date',
            width: '11rem',
          },
        ]}
      />
    </Stack>
  )
}
