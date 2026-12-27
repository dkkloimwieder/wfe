import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { InlineAlert } from '@wfe/components/display'
import { Button, Field, FieldError, Input, Label } from '@wfe/components/fields'
import {
  FormFieldColumns,
  FormGrid,
  FormSection,
} from '@wfe/components/form-layout'
import { NumberInput } from '@wfe/components/number-input'
import { SelectField } from '@wfe/components/select'
import { SwitchField } from '@wfe/components'
import { useToaster } from '@wfe/components/toast'
import { choices } from '../shared/workspace/values'
import {
  findEnvironment,
  demoOf,
  recordOperation,
  placesFor,
  type SettingValue as Value,
} from './data'
import { placeHref } from './route'
import {
  Confirm,
  List,
  protectEdits,
  Stack,
  useNavigate,
  type PageProps,
} from './kit'

type Setting = {
  id: string
  label: string
  value: Value
  effect: string
  min?: number
  max?: number
  options?: string[]
  locked?: boolean
}
type Section = { title: string; settings: Setting[] }

// The names and limits follow crates/env/env.schema.json in the wamn repository.
const environmentSettings = (prod: boolean): Section[] => {
  return [
    {
      title: 'Environment',
      settings: [
        {
          id: 'host_pods',
          label: 'Host pods',
          value: prod ? 3 : 1,
          min: 1,
          max: 12,
          effect: 'Starts or drains pods. Requests continue.',
        },
        {
          id: 'guest_pool_size',
          label: 'SQL connections per pod',
          value: 16,
          min: 1,
          max: 64,
          effect: 'Restarts host pods one at a time.',
        },
        {
          id: 'readiness_budget_seconds',
          label: 'Readiness limit (seconds)',
          value: 600,
          min: 1,
          effect: 'Applies to the next deployment.',
        },
        {
          id: 'drain_bound_seconds',
          label: 'Drain limit (seconds)',
          value: 300,
          min: 1,
          effect: 'Applies to the next deployment.',
        },
        {
          id: 'revocation_seconds',
          label: 'Access revocation delay (seconds)',
          value: 30,
          min: 0,
          max: 60,
          effect: 'Restarts host pods one at a time.',
        },
        {
          id: 'prod',
          label: 'Production environment',
          value: prod,
          locked: true,
          effect: '',
        },
        {
          id: 'disposable',
          label: 'Allow schema reset',
          value: !prod,
          locked: prod,
          effect: 'Permits an operation that deletes all data.',
        },
      ],
    },
  ]
}
/** Each project in an environment has its own database. */
const projectSettings = (prod: boolean): Section[] => {
  return [
    {
      title: 'Database',
      settings: [
        {
          id: 'database.instances',
          label: 'Instances',
          value: prod ? 2 : 1,
          min: 1,
          max: 5,
          effect: 'Adds or removes a replica.',
        },
        {
          id: 'database.cpu',
          label: 'CPU',
          value: prod ? '2' : '500m',
          effect: 'Restarts the database.',
        },
        {
          id: 'database.memory',
          label: 'Memory',
          value: prod ? '8Gi' : '1Gi',
          effect: 'Restarts the database.',
        },
        {
          id: 'database.storage',
          label: 'Storage',
          value: prod ? '100Gi' : '10Gi',
          effect: 'Grows the volume. It cannot shrink.',
        },
        {
          id: 'database.parameters.shared_buffers',
          label: 'shared_buffers',
          value: prod ? '2GB' : '256MB',
          effect: 'Restarts the database.',
        },
        {
          id: 'database.parameters.work_mem',
          label: 'work_mem',
          value: '8MB',
          effect: 'Reloads the database configuration.',
        },
        {
          id: 'database.backup.cadence',
          label: 'Daily backup (HH:mm)',
          value: '02:00',
          effect: 'Applies to the next backup.',
        },
        {
          id: 'database.backup.retention',
          label: 'Backup retention',
          value: prod ? '30d' : '7d',
          options: ['7d', '14d', '30d', '3m'],
          effect: 'Removes backups older than the limit.',
        },
      ],
    },
  ]
}

function error(setting: Setting, value: Value) {
  if (typeof value === 'number')
    return Number.isSafeInteger(value) ? '' : 'Enter a whole number.'
  if (typeof value !== 'string' || setting.options) return ''
  switch (setting.id) {
    case 'database.cpu':
      return /^(?:[1-9]\d*m?|\d+\.\d{1,3})$/.test(value) &&
        Number.parseFloat(value) > 0 &&
        Number.parseFloat(value) <= Number.MAX_SAFE_INTEGER
        ? ''
        : 'Enter CPU units, such as 2 or 500m.'
    case 'database.backup.cadence':
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
        ? ''
        : 'Enter a time from 00:00 to 23:59.'
    case 'database.storage':
      if (!/^[1-9]\d*Gi$/.test(value) || !Number.isSafeInteger(parseInt(value)))
        return 'Enter storage in Gi, such as 100Gi.'
      return parseInt(value) < parseInt(String(setting.value))
        ? 'Storage cannot shrink.'
        : ''
    case 'database.memory':
      return /^[1-9]\d*(Mi|Gi)$/.test(value) &&
        Number.isSafeInteger(parseInt(value))
        ? ''
        : 'Enter memory in Mi or Gi.'
    default:
      return /^[1-9]\d*(kB|MB|GB)$/.test(value) &&
        Number.isSafeInteger(parseInt(value))
        ? ''
        : 'Enter a size in kB, MB or GB.'
  }
}

export function ConfigurationPage(props: PageProps) {
  const navigate = useNavigate()
  const toaster = useToaster()
  const environment = findEnvironment(props.route)!
  const project = props.route.project
  const scope = project ? environment.env + ' / ' + project : environment.env
  const state = untrack(() => demoOf(props.route))
  const saved = (project ? projectSettings : environmentSettings)(
    environment.prod,
  )
  for (const section of saved)
    for (const setting of section.settings)
      setting.value = state.configuration[setting.id] ?? setting.value
  const [invalid, setInvalid] = createSignal<Record<string, boolean>>({})
  const [revision, setRevision] = createSignal(1)
  const [edits, setEdits] = createSignal<Record<string, Value>>({})
  const [review, setReview] = createSignal(false)
  const [confirm, setConfirm] = createSignal(false)
  const changes = createMemo(() =>
    saved
      .flatMap((section) => section.settings)
      .filter((s) => s.id in edits() && edits()[s.id] !== s.value)
      .map((s) => ({
        ...s,
        next: edits()[s.id]!,
        effect:
          s.id === 'disposable' && !edits()[s.id]
            ? 'Blocks schema reset.'
            : s.effect,
      })),
  )
  const numberError = () => Object.values(invalid()).some(Boolean)
  let applied = false
  protectEdits(() => !applied && (numberError() || changes().length > 0))
  const blocked = () => numberError() || changes().some((s) => error(s, s.next))
  const restarts = () => changes().some((c) => c.effect.includes('Restarts'))
  const change = (id: string, value: Value | undefined) => {
    if (value !== undefined) setEdits((all) => ({ ...all, [id]: value }))
  }
  const reset = () => {
    setInvalid({})
    setRevision((n) => n + 1)
    setEdits({})
    setReview(false)
  }

  function Control(field: { setting: Setting }) {
    const setting = field.setting
    const value = () => edits()[setting.id] ?? setting.value
    if (typeof setting.value === 'boolean')
      return (
        <SwitchField
          label={setting.label}
          checked={Boolean(value())}
          disabled={setting.locked}
          onCheckedChange={(next: boolean) => change(setting.id, next)}
        />
      )
    if (setting.options)
      return (
        <Field>
          <Label>{setting.label}</Label>
          <SelectField
            label={setting.label}
            choices={choices(setting.options)}
            value={String(value())}
            onValueChange={(next) => change(setting.id, next)}
          />
        </Field>
      )
    const issue = () => error(setting, value())
    return (
      <Field invalid={Boolean(issue())}>
        <Label>{setting.label}</Label>
        {typeof setting.value === 'number' ? (
          <NumberInput
            value={Number(value())}
            allowEmpty={false}
            onValidityChange={(valid) =>
              setInvalid((all) => ({ ...all, [setting.id]: !valid }))
            }
            min={setting.min}
            max={setting.max}
            onValueChange={(next) => change(setting.id, next)}
          />
        ) : (
          <Input
            value={String(value())}
            onValueChange={(next) => change(setting.id, next)}
          />
        )}
        <FieldError>{issue()}</FieldError>
      </Field>
    )
  }

  return (
    <>
      <Show
        when={review()}
        fallback={
          <div class="console-editor-page">
            <FormGrid
              data-form-panels="wide"
              spacing="sections"
              primary={{
                children: changes().length
                  ? 'Review changes (' + changes().length + ')'
                  : 'Review changes',
                disabled: !changes().length || blocked(),
                onClick: () => setReview(true),
              }}
              footer={
                <Button
                  disabled={!changes().length && !numberError()}
                  onClick={reset}
                >
                  Reset changes
                </Button>
              }
            >
              <Show when={revision()} keyed>
                {(_) => (
                  <For each={saved}>
                    {(section) => {
                      const middle = Math.ceil(section.settings.length / 2)
                      return (
                        <FormSection framed as="fieldset" label={section.title}>
                          <FormFieldColumns
                            columns={[
                              section.settings.slice(0, middle),
                              section.settings.slice(middle),
                            ]}
                          >
                            {(column) => (
                              <For each={column()}>
                                {(setting) => <Control setting={setting} />}
                              </For>
                            )}
                          </FormFieldColumns>
                        </FormSection>
                      )
                    }}
                  </For>
                )}
              </Show>
            </FormGrid>
          </div>
        }
      >
        <Stack
          top={
            <div class="console-filters">
              <InlineAlert tone={restarts() ? 'warning' : 'neutral'}>
                {restarts()
                  ? project
                    ? 'One or more changes restart the database.'
                    : 'One or more changes restart the host pods of all projects.'
                  : 'No change causes a restart.'}
              </InlineAlert>
              <span class="console-note" />
              <Button onClick={() => setReview(false)}>Continue editing</Button>
              <Button variant="filled" onClick={() => setConfirm(true)}>
                Apply changes
              </Button>
            </div>
          }
        >
          <List
            title="Review changes"
            rows={changes()}
            columns={[
              { id: 'Setting', value: (c) => c.label, width: '16rem' },
              { id: 'Current', value: (c) => String(c.value), width: '9rem' },
              { id: 'New', value: (c) => String(c.next), width: '9rem' },
              { id: 'Effect', value: (c) => c.effect, width: '24rem' },
            ]}
          />
        </Stack>
      </Show>
      <Confirm
        open={confirm()}
        onClose={() => setConfirm(false)}
        title={'Apply configuration to ' + scope + '?'}
        action="Apply"
        typed={environment.prod ? (project ?? environment.env) : undefined}
        onConfirm={() => {
          if (blocked()) return
          state.configuration = { ...state.configuration, ...edits() }
          const pods = edits().host_pods
          if (pods) {
            environment.pods = pods + '/' + pods
            for (const place of placesFor('org', environment.env)) {
              if (place.status === 'Inactive') continue
              const demo = demoOf(place)
              place.pods = environment.pods
              for (const release of demo.releases)
                if (release.state === 'Live') release.pods = environment.pods
            }
          }
          recordOperation(
            props.route,
            'Change configuration',
            scope,
            changes()
              .map((c) => c.label + ' → ' + c.next)
              .join(', '),
          )
          applied = true
          reset()
          toaster.show({
            title: 'Configuration applied',
            tone: 'success',
          })
          navigate(placeHref(props.route, 'operations'))
        }}
      >
        {changes().length} changed{' '}
        {changes().length === 1 ? 'setting' : 'settings'}.{' '}
        {restarts()
          ? project
            ? 'The database restarts.'
            : 'The host pods restart one at a time.'
          : 'Nothing restarts.'}
      </Confirm>
    </>
  )
}
