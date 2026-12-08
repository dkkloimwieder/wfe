import { For, createSignal } from 'solid-js'
import { Button } from '@wfe/components'
import { ToastProvider, useToaster, type ToastId } from '@wfe/components/toast'

const notifications = [
  { title: 'Export started', tone: 'neutral' },
  { title: 'Record saved', tone: 'success' },
  { title: 'Storage almost full', tone: 'warning' },
  { title: 'Export failed', tone: 'danger' },
] as const

function ToastActions() {
  const toaster = useToaster()
  const [latest, setLatest] = createSignal<ToastId>()

  return (
    <div class="example-actions">
      <For each={notifications}>
        {(notification) => (
          <Button
            onClick={() =>
              setLatest(toaster.show({ ...notification, persistent: true }))
            }
          >
            Show {notification.tone} toast
          </Button>
        )}
      </For>
      <Button
        disabled={latest() === undefined}
        onClick={() => {
          const id = latest()
          if (id !== undefined)
            toaster.update(id, {
              description: 'The application updated this notification.',
            })
        }}
      >
        Update latest toast
      </Button>
      <Button
        disabled={latest() === undefined}
        onClick={() => {
          const id = latest()
          if (id !== undefined) {
            toaster.dismiss(id)
            setLatest(undefined)
          }
        }}
      >
        Dismiss latest toast
      </Button>
    </div>
  )
}

export function ToastProviderExample() {
  return (
    <ToastProvider maxVisible={4}>
      <ToastActions />
    </ToastProvider>
  )
}
