import { createEffect, createSignal, For, Show } from 'solid-js'
import { Breadcrumbs } from '@wfe/components/breadcrumbs'
import { Button } from '@wfe/components/fields'
import { Icon } from '@wfe/components/icon'
import { InlineAlert } from '@wfe/components/display'
import { FormGrid } from '@wfe/components/form-layout'
import {
  DropdownMenuContent,
  DropdownMenuIcon,
  DropdownMenuItemIndicator,
  DropdownMenuItemLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from '@wfe/components/dropdown-menu'
import { DashboardPanel, DashboardShell } from '@wfe/components/dashboard'
import type { DashboardNavigation } from '@wfe/components/dashboard'
import { SidebarGroup } from '@wfe/components/sidebar-group'
import { SidebarLink } from '@wfe/components/sidebar-link'
import { ToastProvider } from '@wfe/components/toast'
import { DefaultAppearance } from '../shared/appearance/DefaultAppearance'
import { schemeMode, schemes } from '../shared/appearance/appearance'
import {
  defaultPrimaryChoice,
  defaults,
  galleryThemeOptions,
  layersForPreset,
} from '../shared/appearance/galleryConfig'
import { createRecordNavigation } from '../shared/navigation/recordNavigation'
import { useDemoAppearance } from '../shared/settings/demoAppearance'
import { DemoSchemePicker } from '../shared/settings/DemoSchemePicker'
import { DemoThemePicker } from '../shared/settings/DemoThemePicker'
import { ChunkBoundary, inventoryChunk } from './ChunkBoundary'
import {
  commands,
  commandTitle,
  navigationGroups,
  pages,
  parseRoute,
} from './routes'
import type { Navigate, Route } from './routes'
import { sessionKey, sessionValue } from './session'

const inventoryApp = inventoryChunk('App.tsx', () => import('./App'))

type InventoryNavigationProps = {
  route: Route['type']
  controls: DashboardNavigation
  navigate: Navigate
}

function InventoryNavigation(props: InventoryNavigationProps) {
  return (
    <For each={navigationGroups}>
      {(group) => <InventoryNavigationGroup {...props} group={group} />}
    </For>
  )
}

function InventoryNavigationGroup(
  props: InventoryNavigationProps & {
    group: (typeof navigationGroups)[number]
  },
) {
  const [open, setOpen] = createSignal(true)
  const active = () =>
    props.route === 'record'
      ? 'inventory'
      : props.route === 'transaction'
        ? 'transactions'
        : props.route
  return (
    <SidebarGroup
      label={props.group.label}
      icon={<Icon name={props.group.icon} />}
      active={props.group.pages.some(({ id }) => id === active())}
      compact={props.controls.compact()}
      open={open()}
      onOpenChange={setOpen}
      onExpand={() => setOpen(true)}
    >
      {(close) => (
        <For each={props.group.pages}>
          {(page) => {
            let link: HTMLAnchorElement | undefined
            const shellNode = () => link?.closest('.blocks-page')
            return (
              <SidebarLink
                ref={(node) => {
                  link = node
                }}
                href={page.href}
                active={page.id === active()}
                onSelect={() => props.navigate(page.href)}
                closeGroup={close}
                closeNavigation={props.controls.close}
                scrollTarget={() =>
                  shellNode()?.querySelector<HTMLElement>(
                    ':scope > .ui-dashboard-main',
                  )
                }
                focusTarget={() =>
                  shellNode()?.querySelector<HTMLElement>(
                    ':scope > .ui-dashboard-header h1',
                  )
                }
              >
                {page.label}
              </SidebarLink>
            )
          }}
        </For>
      )}
    </SidebarGroup>
  )
}

const availableSchemes = schemes.filter(
  (choice) => schemeMode(choice) !== 'monochrome',
)
const accounts = [
  { id: 'operator', name: 'Morgan Lee', role: 'Warehouse operator' },
  { id: 'restricted', name: 'Jamie Park', role: 'Restricted viewer' },
] as const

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
        <DefaultAppearance preset="clean">
          <main class="inventory-sign-in">
            <DashboardPanel title="Warehouse inventory" titleAs="h1">
              <Button tone="accent" variant="filled" onClick={signIn}>
                Sign in to demo
              </Button>
            </DashboardPanel>
          </main>
        </DefaultAppearance>
      }
    >
      <Workspace focusHeading={focusHeading} />
    </Show>
  )
}

function Workspace(props: { focusHeading: boolean }) {
  const appearance = useDemoAppearance('clean')
  const [appearanceOpen, setAppearanceOpen] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(false)
  const [route, setRoute] = createSignal(parseRoute(location.pathname))
  const [account, setAccount] = createSignal<(typeof accounts)[number]>(
    accounts[0],
  )
  const canRead = () => account().id === 'operator'
  const scheme = () => appearance.savedScheme() ?? 'system'
  const mode = () => appearance.resolveMode(scheme())
  const options = () => {
    const preset = appearance.preset()
    return galleryThemeOptions({
      ...defaults,
      preset,
      primary: defaultPrimaryChoice(preset),
      layers: layersForPreset(preset),
    })
  }
  const title = () => {
    const current = route()
    if (current.type === 'record') return current.id
    if (current.type === 'transaction') return `Transaction ${current.id}`
    return (
      pages.find(({ id }) => id === current.type)?.label ?? 'Page not found'
    )
  }
  const fillContent = () =>
    canRead() &&
    (route().type === 'inventory' ||
      route().type === 'transactions' ||
      route().type === 'record' ||
      route().type === 'transaction')
  let heading: HTMLHeadingElement | undefined
  const navigation = createRecordNavigation(() => {
    setRoute(parseRoute(location.pathname))
  })
  createEffect(title, (value) => {
    document.title = value === 'Inventory' ? value : `${value} | Inventory`
  })
  createEffect(
    route,
    () => {
      heading?.focus({ preventScroll: true })
      heading
        ?.closest('.blocks-page')
        ?.querySelector(':scope > .ui-dashboard-main')
        ?.scrollTo({ top: 0 })
    },
    { defer: !props.focusHeading },
  )

  function navigate(path: string) {
    if (path !== location.pathname) navigation.write(path, null)
  }
  function Header() {
    const parentPage = () =>
      route().type === 'record'
        ? pages[0]
        : route().type === 'transaction'
          ? pages[1]
          : undefined
    return (
      <Breadcrumbs aria-label="Inventory location" separator="/">
        <Breadcrumbs.List>
          <Breadcrumbs.Item>
            <span>Ridgeway Manufacturing</span>
          </Breadcrumbs.Item>
          <Breadcrumbs.Item>
            <Breadcrumbs.Separator />
            <span>Warehouse inventory</span>
          </Breadcrumbs.Item>
          <Show when={parentPage()}>
            {(page) => (
              <Breadcrumbs.Item>
                <Breadcrumbs.Separator />
                <Show when={canRead()} fallback={<span>{page().label}</span>}>
                  <Breadcrumbs.Link
                    href={page().href}
                    onClick={(event) => {
                      if (
                        event.button ||
                        event.ctrlKey ||
                        event.metaKey ||
                        event.shiftKey ||
                        event.altKey
                      )
                        return
                      event.preventDefault()
                      navigate(page().href)
                    }}
                  >
                    {page().label}
                  </Breadcrumbs.Link>
                </Show>
              </Breadcrumbs.Item>
            )}
          </Show>
          <Breadcrumbs.Item>
            <Breadcrumbs.Separator />
            <h1
              ref={(node) => {
                heading = node
              }}
              tabindex={-1}
            >
              <Breadcrumbs.Current data-ui-text="system">
                {title()}
              </Breadcrumbs.Current>
            </h1>
          </Breadcrumbs.Item>
        </Breadcrumbs.List>
      </Breadcrumbs>
    )
  }
  function HeaderActions() {
    return (
      <>
        <Show when={canRead() && route().type === 'record'}>
          <div
            class="inventory-record-actions inventory-record-placeholder"
            aria-hidden="true"
            inert
          >
            <For each={commands}>
              {(command) => <Button>{commandTitle(command)}</Button>}
            </For>
          </div>
        </Show>
        <div class="inventory-account-actions">
          <Button
            aria-expanded={appearanceOpen() ? 'true' : 'false'}
            aria-controls="inventory-appearance"
            onClick={() => setAppearanceOpen(!appearanceOpen())}
          >
            Appearance
          </Button>
          <DropdownMenuRoot placement="bottom-end">
            <DropdownMenuTrigger aria-label={`View as ${account().name}`}>
              {account().name}
              <DropdownMenuIcon />
            </DropdownMenuTrigger>
            <DropdownMenuPortal>
              <DropdownMenuContent>
                <DropdownMenuRadioGroup
                  value={account().id}
                  onChange={(value) => {
                    const next = accounts.find(({ id }) => id === value)
                    if (next) setAccount(next)
                  }}
                >
                  <For each={accounts}>
                    {(option) => (
                      <DropdownMenuRadioItem value={option.id} closeOnSelect>
                        <DropdownMenuItemLabel>
                          {option.name} · {option.role}
                        </DropdownMenuItemLabel>
                        <DropdownMenuItemIndicator />
                      </DropdownMenuRadioItem>
                    )}
                  </For>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenuPortal>
          </DropdownMenuRoot>
        </div>
      </>
    )
  }
  return (
    <DefaultAppearance
      class="gallery-shell"
      preset={appearance.preset()}
      mode={mode()}
      options={options()}
    >
      <ToastProvider>
        <div
          class="gallery-example-fill"
          data-record-route={
            canRead() && route().type === 'record' ? '' : undefined
          }
        >
          <DashboardShell
            class="blocks-page inventory-shell"
            header={<Header />}
            headerActions={<HeaderActions />}
            scroll={fillContent() ? 'content' : 'main'}
            mainPadding={fillContent() ? 'none' : undefined}
            navigationLabel="Inventory navigation"
            toggleLabel="Menu"
            closeLabel="Close sidebar"
            navigationCollapsed={collapsed()}
            onNavigationCollapsedChange={setCollapsed}
            mainLabel={title()}
            navigation={(controls) => (
              <Show when={canRead()}>
                <InventoryNavigation
                  route={route().type}
                  controls={controls}
                  navigate={navigate}
                />
              </Show>
            )}
          >
            <Show when={appearanceOpen()}>
              <section
                id="inventory-appearance"
                class="gallery-appearance"
                aria-label="Appearance settings"
              >
                <DashboardPanel title="Display" titleAs="h2">
                  <FormGrid columns={1}>
                    <DemoThemePicker
                      value={appearance.preset()}
                      onChange={(value) => void appearance.savePreset(value)}
                    />
                    <Show when={appearance.failure()}>
                      <InlineAlert announce="assertive" tone="error">
                        {appearance.failure()}
                      </InlineAlert>
                    </Show>
                    <DemoSchemePicker
                      choices={availableSchemes}
                      value={availableSchemes.find(
                        (choice) => schemeMode(choice) === mode(),
                      )!}
                      system={scheme() === 'system'}
                      onSystem={() => void appearance.saveScheme('system')}
                      onChange={(value) => {
                        const choice = schemeMode(value)
                        if (choice === 'light' || choice === 'dark')
                          void appearance.saveScheme(choice)
                      }}
                    />
                  </FormGrid>
                </DashboardPanel>
              </section>
            </Show>
            <ChunkBoundary
              source={inventoryApp}
              label="inventory"
              reloadOnRetry
            >
              {({ App }) => (
                <App route={route()} canRead={canRead} navigate={navigate} />
              )}
            </ChunkBoundary>
          </DashboardShell>
        </div>
      </ToastProvider>
    </DefaultAppearance>
  )
}
