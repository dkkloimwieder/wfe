import { createSignal, Show } from 'solid-js'
import {
  AlertDialog,
  Badge,
  Button,
  FormActions,
  Sheet,
  SummaryList,
} from '@wfe/components'
import {
  blockCellText,
  BlockDate,
  BlockNavigation,
  BlockNotice,
  BlockShell,
  BlockStatus,
  BlockTable,
  createBlockTable,
} from './blocksParts'
import {
  accessActivity,
  accessMemberships,
  accessProfile,
  accessSessions,
} from './blocksData'

export const accessSections = [
  'User access',
  'Active sessions',
  'Recent activity',
] as const
const [membershipsSection, sessionsSection, activitySection] = accessSections

export function BlocksUserDetail(props: {
  contentOnly?: boolean
  visible?: boolean
  section?: string
}) {
  const [selected, setSelected] = createSignal<string>(membershipsSection)
  const section = () => props.section ?? selected()
  const [sessions, setSessions] = createSignal(accessSessions)
  const [activity, setActivity] = createSignal(accessActivity)
  const [revoke, setRevoke] = createSignal<(typeof accessSessions)[number]>()
  const [message, setMessage] = createSignal('')
  const memberships = createBlockTable(
    () => accessMemberships,
    [
      { id: 'tenant', header: 'Tenant', accessorKey: 'tenant' },
      { id: 'billing', header: 'Billing', accessorKey: 'billing' },
      { id: 'inventory', header: 'Inventory', accessorKey: 'inventory' },
      { id: 'support', header: 'Support', accessorKey: 'support' },
    ],
  )
  const sessionTable = createBlockTable(sessions, [
    { id: 'device', header: 'Device', accessorKey: 'device' },
    { id: 'tenant', header: 'Tenant', accessorKey: 'tenant' },
    { id: 'active', header: 'Last active (UTC)', accessorKey: 'active' },
  ])
  const activityTable = createBlockTable(activity, [
    { id: 'action', header: 'Action', accessorKey: 'action' },
    { id: 'tenant', header: 'Tenant', accessorKey: 'tenant' },
    { id: 'time', header: 'Time (UTC)', accessorKey: 'time' },
  ])

  return (
    <Sheet>
      <BlockShell
        title={section()}
        fillTable
        contentOnly={props.contentOnly}
        visible={props.visible}
        header={
          <>
            <BlockNotice message={message()} />
            <Sheet.Trigger tone="primary">View profile</Sheet.Trigger>
          </>
        }
        navigationLabel="User access navigation"
        navigation={(controls) => (
          <BlockNavigation
            title="Platform"
            icon="key"
            sections={accessSections}
            value={section()}
            onChange={setSelected}
            controls={controls}
          />
        )}
      >
        <Show when={section() === membershipsSection}>
          <BlockTable
            table={memberships}
            title="Tenant memberships"
            minWidth="28rem"
            pageSizes={false}
          />
        </Show>
        <Show when={section() === sessionsSection}>
          <BlockTable
            table={sessionTable}
            title={sessionsSection}
            minWidth="28rem"
            pageSizes={false}
            renderRowActions={(row) => (
              <Show when={row.original} keyed>
                {(item) =>
                  item.current ? (
                    <Badge>Current session</Badge>
                  ) : (
                    <Button
                      aria-label={`Revoke ${item.device}`}
                      onClick={() => setRevoke(item)}
                    >
                      Revoke
                    </Button>
                  )
                }
              </Show>
            )}
            formatValue={(value, column) =>
              column.id === 'active' ? (
                <BlockDate value={blockCellText(value)} time />
              ) : undefined
            }
          />
        </Show>
        <Show when={section() === activitySection}>
          <BlockTable
            table={activityTable}
            title={activitySection}
            minWidth="28rem"
            pageSizes={false}
            formatValue={(value, column) =>
              column.id === 'time' ? (
                <BlockDate value={blockCellText(value)} time />
              ) : undefined
            }
          />
        </Show>
        <Sheet.Portal>
          <Sheet.Overlay />
          <Sheet.Content size="wide">
            <Sheet.Title>{accessProfile.name}</Sheet.Title>
            <Sheet.Description>User access profile</Sheet.Description>
            <SummaryList
              items={[
                { label: 'Status', value: <BlockStatus value="Active" /> },
                { label: 'Email', value: accessProfile.email },
                {
                  label: 'Last active',
                  value: <BlockDate value={accessProfile.lastActive} />,
                },
              ]}
            />
            <FormActions>
              <Sheet.CloseButton aria-label="Close">Close</Sheet.CloseButton>
            </FormActions>
          </Sheet.Content>
        </Sheet.Portal>
        <AlertDialog
          open={Boolean(revoke())}
          onOpenChange={(open) => {
            if (!open) setRevoke(undefined)
          }}
        >
          <AlertDialog.Portal>
            <AlertDialog.Overlay />
            <AlertDialog.Content>
              <AlertDialog.Title>Revoke session?</AlertDialog.Title>
              <AlertDialog.Description>
                {revoke()?.device} will be signed out from {revoke()?.tenant}.
              </AlertDialog.Description>
              <FormActions>
                <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
                <AlertDialog.Action
                  onClick={() => {
                    const session = revoke()
                    if (!session) return
                    setSessions((rows) =>
                      rows.filter(({ id }) => id !== session.id),
                    )
                    setActivity((rows) => [
                      {
                        id: `revoked-${session.id}`,
                        tenant: session.tenant,
                        action: `Revoked ${session.device.toLowerCase()} session`,
                        time: new Date().toISOString(),
                      },
                      ...rows,
                    ])
                    setMessage(
                      `Revoked the ${session.device.toLowerCase()} session.`,
                    )
                    setRevoke(undefined)
                  }}
                >
                  Revoke session
                </AlertDialog.Action>
              </FormActions>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog>
      </BlockShell>
    </Sheet>
  )
}
