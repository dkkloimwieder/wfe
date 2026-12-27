import { createSignal, For, Show, untrack } from 'solid-js'
import { InlineAlert } from '@wfe/components/display'
import { CheckboxField } from '@wfe/components'
import { Button } from '@wfe/components/fields'
import { FormGrid, FormSection } from '@wfe/components/form-layout'
import { useToaster } from '@wfe/components/toast'
import {
  appUsers,
  held,
  permissionsOf,
  roles,
  demoOf,
  recordOperation,
} from './data'
import { placeHref } from './route'
import { Fit, Go, List, protectEdits, useNavigate, type PageProps } from './kit'

const source = (props: PageProps) =>
  held(props.route) ? 'Organization and project role' : 'Organization role'

export function AppUsersPage(props: PageProps) {
  const link = (id: string) => placeHref(props.route, 'app-users', id)
  const user = appUsers.find((u) => u.id === props.route.id)
  if (user) return <UserRoles route={props.route} user={user} />
  if (props.route.id)
    return <InlineAlert tone="error">User not found.</InlineAlert>
  return (
    <List
      title="Application users"
      rows={appUsers}
      columns={[
        {
          id: 'User',
          value: (u) => u.name,
          width: '10rem',
          render: (u) => <Go to={link(u.id)} text={u.name} />,
        },
        {
          id: 'Roles',
          value: () => demoOf(props.route).roles.join(', ') || 'None',
          width: '16rem',
        },
        {
          id: 'Access from',
          value: () => source(props),
          width: '14rem',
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

function UserRoles(props: PageProps & { user: (typeof appUsers)[number] }) {
  const navigate = useNavigate()
  const toaster = useToaster()
  const user = props.user
  const state = untrack(() => demoOf(props.route))
  const permissions = permissionsOf(props.route).map((p) => ({
    ...p,
    roles: state.permissions[p.id]!,
  }))
  const [draft, setDraft] = createSignal(state.roles)
  const dirty = () =>
    roles.some((r) => draft().includes(r) !== state.roles.includes(r))
  protectEdits(dirty)
  const back = () => navigate(placeHref(props.route, 'app-users'))
  const granted = () =>
    permissions.filter((p) => p.roles.some((role) => draft().includes(role)))
  return (
    <FormGrid
      data-form-panels="wide"
      spacing="sections"
      primary={{
        children: 'Save roles',
        disabled: !dirty(),
        onClick: () => {
          if (!dirty()) return
          state.roles = draft()
          recordOperation(
            props.route,
            'Change roles',
            user.name,
            draft().join(', '),
          )
          toaster.show({ title: 'Roles saved', tone: 'success' })
          back()
        },
      }}
      footer={<Button onClick={back}>Cancel</Button>}
    >
      <Show when={draft().includes('admin')}>
        <InlineAlert tone="neutral">
          The admin role comes from the {source(props).toLowerCase()}. Change it
          there.
        </InlineAlert>
      </Show>
      <FormSection framed as="fieldset" label={'Roles for ' + user.name}>
        <For each={roles}>
          {(role) => (
            <CheckboxField
              label={role}
              checked={draft().includes(role)}
              disabled={role === 'admin'}
              onCheckedChange={(checked: boolean) =>
                setDraft((all) =>
                  checked ? [...all, role] : all.filter((r) => r !== role),
                )
              }
            />
          )}
        </For>
      </FormSection>
      <Fit rows={granted().length}>
        <List
          title="Resulting permissions"
          rows={granted()}
          empty="No permissions."
          columns={[
            {
              id: 'Application',
              value: (p) => p.app,
              kind: 'choice',
              width: '9rem',
            },
            { id: 'Permission', value: (p) => p.description, width: '18rem' },
            { id: 'Name', value: (p) => p.permission, width: '14rem' },
            {
              id: 'From roles',
              value: (p) =>
                p.roles.filter((role) => draft().includes(role)).join(', '),
              width: '16rem',
            },
          ]}
        />
      </Fit>
    </FormGrid>
  )
}

export function RolesPage(props: PageProps) {
  const state = untrack(() => demoOf(props.route))
  const permissions = permissionsOf(props.route)
  const [granted, setGranted] = createSignal(state.permissions)
  const toaster = useToaster()
  const [draft, setDraft] = createSignal(untrack(granted))
  const count = () =>
    permissions.reduce((sum, p) => {
      const before = granted()[p.id]!
      const after = draft()[p.id]!
      return (
        sum +
        roles.filter((r) => before.includes(r) !== after.includes(r)).length
      )
    }, 0)
  protectEdits(() => count() > 0)
  return (
    <List
      title="Role permissions"
      rows={permissions}
      toolbar={
        <>
          <Button disabled={!count()} onClick={() => setDraft(granted())}>
            Reset
          </Button>
          <Button
            variant="filled"
            disabled={!count()}
            onClick={() => {
              state.permissions = draft()
              recordOperation(
                props.route,
                'Change permissions',
                props.route.project!,
                'Changes: ' + count(),
              )
              setGranted(draft())
              toaster.show({
                title: 'Permissions saved',
                tone: 'success',
              })
            }}
          >
            {count() ? 'Save changes (' + count() + ')' : 'Save changes'}
          </Button>
        </>
      }
      columns={[
        {
          id: 'Application',
          value: (p) => p.app,
          kind: 'choice',
          width: '9rem',
        },
        { id: 'Permission', value: (p) => p.description, width: '16rem' },
        { id: 'Name', value: (p) => p.permission, width: '12rem' },
        ...roles.map((role) => ({
          id: role,
          value: (p: (typeof permissions)[number]) =>
            draft()[p.id]!.includes(role),
          width: role === 'supervisor' ? '10rem' : '8rem',
          render: (p: (typeof permissions)[number]) => (
            <CheckboxField
              onPointerDown={(event: PointerEvent) => event.stopPropagation()}
              aria-label={role + ': ' + p.description}
              checked={draft()[p.id]!.includes(role)}
              disabled={role === 'admin'}
              onCheckedChange={(checked: boolean) =>
                setDraft((all) => ({
                  ...all,
                  [p.id]: checked
                    ? [...all[p.id]!, role]
                    : all[p.id]!.filter((r) => r !== role),
                }))
              }
            />
          ),
        })),
      ]}
    />
  )
}
