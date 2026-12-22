import { createSignal, Show } from 'solid-js'
import { Button } from '@wfe/components/fields'
import { DropdownMenu } from '@wfe/components/dropdown-menu'
import { DashboardPanel } from '@wfe/components/dashboard'
import { DefaultAppearance } from '../shared/appearance/DefaultAppearance'
import { AccountMenuChoices } from '../shared/navigation/AccountMenu'
import { Workspace } from '../shared/workspace/Workspace'
import { ChunkBoundary, inventoryChunk } from './ChunkBoundary'
import { navigationGroups, pages, parseRoute } from './routes'
import { sessionKey, sessionValue } from './session'
import { inventoryAccounts } from '../shared/inventory/fixtures'

const inventoryApp = inventoryChunk({
  file: 'App.tsx',
  load: () => import('./App'),
  exports: ['App'],
})

const accountChoices = inventoryAccounts.map(({ id, label }) => ({
  value: id,
  label,
}))

function signedInForTab() {
  try {
    return sessionStorage.getItem(sessionKey) === sessionValue
  } catch {
    return false
  }
}

export function Shell() {
  const [signedIn, setSignedIn] = createSignal(signedInForTab)
  let focusHeading = false

  function signIn() {
    try {
      sessionStorage.setItem(sessionKey, sessionValue)
    } catch {
      // The demo can still open if the browser blocks storage.
    }
    focusHeading = true
    setSignedIn(true)
  }

  return (
    <Show
      when={signedIn()}
      fallback={
        <DefaultAppearance preset="clean-alt">
          <main class="inventory-sign-in">
            <DashboardPanel title="WAMN Industries" titleAs="h1">
              <Button tone="accent" variant="filled" onClick={signIn}>
                Sign in to demo
              </Button>
            </DashboardPanel>
          </main>
        </DefaultAppearance>
      }
    >
      <InventoryWorkspace focusHeading={focusHeading} />
    </Show>
  )
}

function InventoryWorkspace(props: { focusHeading: boolean }) {
  const [account, setAccount] = createSignal<
    (typeof inventoryAccounts)[number]
  >(inventoryAccounts[0])
  return (
    <Workspace
      id="inventory"
      label="Inventory"
      section="Warehouse inventory"
      account={account()}
      groups={navigationGroups}
      focusHeading={props.focusHeading}
      parseRoute={parseRoute}
      describe={(route) => {
        if (route.type === 'record')
          return {
            title: route.id,
            parent: pages[0],
            active: 'inventory',
            fill: false,
          }
        if (route.type === 'transaction')
          return {
            title: `Transaction ${route.id}`,
            parent: pages[1],
            active: 'transactions',
            fill: false,
          }
        return {
          title:
            pages.find(({ id }) => id === route.type)?.label ??
            'Page not found',
          active: route.type,
          fill: route.type === 'inventory' || route.type === 'transactions',
        }
      }}
      menu={
        <>
          <AccountMenuChoices
            label="View as"
            value={account().id}
            choices={accountChoices}
            onChange={(value) => {
              const next = inventoryAccounts.find(({ id }) => id === value)
              if (next) setAccount(next)
            }}
          />
          <DropdownMenu.Separator />
        </>
      }
    >
      {({ route, canRead, navigate, pageRef }) => (
        <ChunkBoundary source={inventoryApp} label="inventory" reloadOnRetry>
          {({ App }) => (
            <App
              route={route()}
              canRead={canRead}
              navigate={navigate}
              pageRef={pageRef}
            />
          )}
        </ChunkBoundary>
      )}
    </Workspace>
  )
}
