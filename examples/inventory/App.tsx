import {
  createEffect,
  createMemo,
  createSignal,
  Match,
  Show,
  Switch,
} from 'solid-js'
import { EmptyState } from '@wfe/components/display'
import { DashboardPanel } from '@wfe/components/dashboard'
import { LoadingArea } from '../shared/loading/LoadingArea'
import { ChunkBoundary, inventoryChunk } from './ChunkBoundary'
import { PostingDrawer, postingForm } from './PostingDrawer'
import { operatorPages } from './routes'
import type { Navigate, Route } from './routes'
import { InventoryTable, TransactionsTable } from './Tables'
import type { OpenPosting } from './Tables'
import { createInventory, delayedRead } from '../shared/inventory/store'

const records = inventoryChunk({
  file: 'Records.tsx',
  load: () => import('./Records'),
  exports: ['InventoryRecord', 'TransactionRecord'],
})
const operator = inventoryChunk({
  file: 'Operator.tsx',
  load: () => import('./Operator'),
  exports: ['Operator'],
})

export function App(props: {
  route: Route
  canRead: () => boolean
  navigate: Navigate
  pageRef: (node: HTMLElement) => void
}) {
  const store = createInventory()
  const route = () => props.route
  const { canRead, navigate } = props
  const [posting, setPosting] = createSignal<{
    command: Parameters<OpenPosting>[0]
    rows: Parameters<OpenPosting>[1]
    restoreFocus?: Parameters<OpenPosting>[2]
  }>()
  const recordId = createMemo(() => {
    const current = route()
    return 'id' in current ? current.id : undefined
  })
  const record = delayedRead(() => {
    const id = recordId()
    return canRead() && route().type === 'record' && id
      ? store.record(id)
      : undefined
  })
  const transaction = delayedRead(() => {
    const id = recordId()
    return canRead() && route().type === 'transaction' && id
      ? store.transactions().find((row) => row.id === id)
      : undefined
  })
  const activeRecord = () =>
    record.value()?.id === recordId() ? record.value() : undefined
  const activeTransaction = () =>
    transaction.value()?.id === recordId() ? transaction.value() : undefined
  const openPosting: OpenPosting = (command, rows, restoreFocus) => {
    setPosting({ command, rows, restoreFocus })
  }

  createEffect(
    route,
    () => {
      setPosting(undefined)
    },
    { defer: true },
  )

  return (
    <>
      <Switch fallback={<EmptyState>Page not found.</EmptyState>}>
        <Match when={!canRead()}>
          <EmptyState>You do not have access to inventory.</EmptyState>
        </Match>
        <Match when={route().type === 'inventory'}>
          <InventoryTable
            store={store}
            navigate={navigate}
            openPosting={openPosting}
          />
        </Match>
        <Match when={route().type === 'transactions'}>
          <TransactionsTable store={store} navigate={navigate} />
        </Match>
        <Match
          when={
            route().type === 'open-inventory' ||
            route().type === 'open-inventory-variant'
              ? route().type
              : undefined
          }
          keyed
        >
          {(type) => (
            <ChunkBoundary source={postingForm} label="posting form">
              {({ PostingSheet }) => (
                <DashboardPanel flush ref={props.pageRef}>
                  <PostingSheet
                    command="inventory.open"
                    rows={[]}
                    store={store}
                    host={{
                      type: 'page',
                      entryRow: type === 'open-inventory-variant',
                      onPosted: (id) => navigate(`/transaction/${id}`),
                    }}
                  />
                </DashboardPanel>
              )}
            </ChunkBoundary>
          )}
        </Match>
        <Match when={operatorPages.find(({ id }) => id === route().type)} keyed>
          {(page) => (
            <ChunkBoundary source={operator} label={page.label}>
              {({ Operator }) => (
                <Operator
                  command={page.command}
                  store={store}
                  pageRef={props.pageRef}
                />
              )}
            </ChunkBoundary>
          )}
        </Match>
        <Match when={route().type === 'record'}>
          <ChunkBoundary source={records} label="inventory record">
            {({ InventoryRecord }) => (
              <Show
                when={activeRecord()}
                fallback={
                  <Show
                    when={record.pending()}
                    fallback={
                      <EmptyState>Inventory record not found.</EmptyState>
                    }
                  >
                    <LoadingArea label="Loading inventory record" />
                  </Show>
                }
              >
                {(row) => (
                  <DashboardPanel flush ref={props.pageRef}>
                    <InventoryRecord
                      row={row()}
                      store={store}
                      navigate={navigate}
                      openPosting={openPosting}
                    />
                  </DashboardPanel>
                )}
              </Show>
            )}
          </ChunkBoundary>
        </Match>
        <Match when={route().type === 'transaction'}>
          <ChunkBoundary source={records} label="transaction">
            {({ TransactionRecord }) => (
              <Show
                when={activeTransaction()}
                fallback={
                  <Show
                    when={transaction.pending()}
                    fallback={<EmptyState>Transaction not found.</EmptyState>}
                  >
                    <LoadingArea label="Loading transaction" />
                  </Show>
                }
              >
                {(row) => (
                  <DashboardPanel flush ref={props.pageRef}>
                    <TransactionRecord
                      transaction={row()}
                      navigate={navigate}
                    />
                  </DashboardPanel>
                )}
              </Show>
            )}
          </ChunkBoundary>
        </Match>
      </Switch>
      <Show when={canRead() && posting()} keyed>
        {(entry) => (
          <PostingDrawer
            command={entry.command}
            rows={entry.rows}
            store={store}
            restoreFocus={entry.restoreFocus}
            close={() => setPosting(undefined)}
          />
        )}
      </Show>
    </>
  )
}
