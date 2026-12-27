import {
  createMemo,
  createEffect,
  untrack,
  createSignal,
  For,
  Show,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Icon, type IconName } from '@wfe/components/icon'
import { DropdownMenu } from '@wfe/components/dropdown-menu'
import { InlineAlert } from '@wfe/components/display'
import { FormGrid } from '@wfe/components/form-layout'
import { DashboardPanel, DashboardShell } from '@wfe/components/dashboard'
import type { DashboardNavigation } from '@wfe/components/dashboard'
import { SidebarGroup } from '@wfe/components/sidebar-group'
import { SidebarLink } from '@wfe/components/sidebar-link'
import { ToastProvider } from '@wfe/components/toast'
import { DefaultAppearance } from '../appearance/DefaultAppearance'
import { schemeMode, schemes } from '../appearance/appearance'
import {
  defaultPrimaryChoice,
  defaultsForPreset,
  galleryThemeOptions,
} from '../appearance/galleryConfig'
import { AccountMenu } from '../navigation/AccountMenu'
import { createRecordNavigation } from '../navigation/recordNavigation'
import { WorkspaceBreadcrumbs } from '../navigation/WorkspaceBreadcrumbs'
import { useDemoAppearance } from '../settings/demoAppearance'
import { DemoSchemePicker } from '../settings/DemoSchemePicker'
import { DemoThemePicker } from '../settings/DemoThemePicker'

type Navigate = (path: string) => void
type Page = {
  id: string
  label: string
  href: string
  accessibleLabel?: string
}
type Group = { label: string; icon: IconName; pages: readonly Page[] }
type Location = {
  title: string
  active: string
  parent?: Page & { parent?: Page }
  fill: boolean
  section?: string
  /** The breadcrumb text in place of the section of the workspace. */
  area?: string
  /** The shell class in place of the workspace ID. */
  shell?: string
}
type WorkspaceNavigationProps = {
  route: string
  collapseGroups: boolean | undefined
  groups: readonly Group[]
  controls: DashboardNavigation
  navigate: Navigate
  scrollTarget: () => HTMLElement | undefined
  focusTarget: () => HTMLElement | undefined
}

function WorkspaceNavigation(props: WorkspaceNavigationProps) {
  return (
    <For each={props.groups}>
      {(group) => <WorkspaceNavigationGroup {...props} group={group} />}
    </For>
  )
}

function WorkspaceNavigationGroup(
  props: WorkspaceNavigationProps & {
    group: Group
  },
) {
  const active = () => props.group.pages.some(({ id }) => id === props.route)
  const [open, setOpen] = createSignal(
    untrack(() => !props.collapseGroups || active()),
  )
  // Each new page opens its group. The user can close the group again.
  createEffect(
    () => (props.collapseGroups && active() ? props.route : undefined),
    (route) => {
      if (route !== undefined) setOpen(true)
    },
  )
  return (
    <SidebarGroup
      label={props.group.label}
      icon={<Icon name={props.group.icon} />}
      active={active()}
      compact={props.controls.compact()}
      open={open()}
      onOpenChange={setOpen}
      onExpand={() => setOpen(true)}
    >
      {(close) => (
        <For each={props.group.pages}>
          {(page) => (
            <SidebarLink
              href={page.href}
              aria-label={page.accessibleLabel}
              active={page.id === props.route}
              onSelect={() => props.navigate(page.href)}
              closeGroup={close}
              closeNavigation={props.controls.close}
              scrollTarget={props.scrollTarget}
              focusTarget={props.focusTarget}
            >
              {page.label}
            </SidebarLink>
          )}
        </For>
      )}
    </SidebarGroup>
  )
}

const availableSchemes = schemes.filter(
  (choice) => schemeMode(choice) !== 'monochrome',
)

export function Workspace<Route extends object>(props: {
  id: string
  label: string
  section: string
  groups: readonly Group[]
  /** Starts with only the group of the current page open. */
  collapseGroups?: boolean
  parseRoute: (path: string) => Route
  describe: (route: Route) => Location
  canLeave?: () => boolean
  focusHeading?: boolean
  account: { name: string; role: string; canRead?: boolean }
  menu?: JSX.Element
  help?: { group: Group; menu: () => JSX.Element }
  children: (context: {
    route: () => Route
    canRead: () => boolean
    navigate: Navigate
    pageRef: (node: HTMLElement) => void
  }) => JSX.Element
}) {
  const appearance = useDemoAppearance()
  const [appearanceOpen, setAppearanceOpen] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(false)
  const [route, setRoute] = createSignal<Route>(() =>
    props.parseRoute(location.pathname),
  )
  const canRead = () => props.account.canRead !== false
  const scheme = () => appearance.savedScheme() ?? 'system'
  const mode = () => appearance.resolveMode(scheme())
  const options = () => {
    const preset = appearance.preset()
    return galleryThemeOptions({
      ...defaultsForPreset(preset),
      primary: defaultPrimaryChoice(preset),
    })
  }

  const groups = createMemo(() =>
    props.help ? [...props.groups, props.help.group] : props.groups,
  )
  const page = createMemo(() => props.describe(route()))
  const title = () => page().title
  const fillContent = () => canRead() && page().fill
  let heading: HTMLHeadingElement | undefined
  let main: HTMLElement | undefined
  let panel: HTMLElement | undefined
  const scrollTarget = () => (panel?.isConnected ? panel : main)
  const navigation = createRecordNavigation(() => {
    setRoute(() => props.parseRoute(location.pathname))
  }, props.canLeave)
  createEffect(title, (value) => {
    document.title = `${value} | WAMN Industries`
  })
  createEffect(
    route,
    () => {
      heading?.focus({ preventScroll: true })
      if (!untrack(() => page().section)) scrollTarget()?.scrollTo({ top: 0 })
    },
    { defer: !untrack(() => props.focusHeading) },
  )

  function navigate(path: string) {
    const current =
      location.pathname + location.search + (props.help ? location.hash : '')
    if (path === current) return
    navigation.write(path, null)
  }
  const breadcrumbItems = () => {
    const parent = page().parent
    const items: { label: string; href?: string }[] = [
      { label: 'WAMN Industries' },
      { label: page().area ?? props.section },
    ]
    for (const above of [parent?.parent, parent])
      if (above)
        items.push({
          label: above.label,
          href: canRead() ? above.href : undefined,
        })
    return items
  }
  return (
    <DefaultAppearance
      class="gallery-shell"
      preset={appearance.preset()}
      mode={mode()}
      options={options()}
    >
      <ToastProvider>
        <div class="gallery-example-fill">
          <DashboardShell
            class={`blocks-page ${page().shell ?? props.id}-shell`}
            header={
              <WorkspaceBreadcrumbs
                label={`${props.label} location`}
                items={breadcrumbItems()}
                title={title()}
                titleRef={(node) => {
                  heading = node
                }}
                onNavigate={navigate}
              />
            }
            navigationHeader={(controls: DashboardNavigation) => (
              <AccountMenu
                name={props.account.name}
                role={props.account.role}
                sidebar
                compact={controls.compact()}
              >
                {props.menu}
                <DropdownMenu.Item
                  onSelect={() => {
                    setAppearanceOpen((open) => !open)
                    controls.close()
                  }}
                >
                  Appearance
                </DropdownMenu.Item>
                {props.help?.menu()}
              </AccountMenu>
            )}
            navigationFooter="WAMN INDUSTRIES"
            scroll={fillContent() ? 'content' : 'main'}
            mainPadding={fillContent() ? 'none' : undefined}
            navigationLabel={`${props.label} navigation`}
            toggleLabel="Menu"
            closeLabel="Close sidebar"
            navigationCollapsed={collapsed()}
            onNavigationCollapsedChange={setCollapsed}
            mainLabel={title()}
            mainRef={(node: HTMLElement) => {
              main = node
            }}
            navigation={(controls) => (
              <Show when={canRead()}>
                <WorkspaceNavigation
                  groups={groups()}
                  route={page().active}
                  collapseGroups={props.collapseGroups}
                  controls={controls}
                  navigate={navigate}
                  scrollTarget={scrollTarget}
                  focusTarget={() => heading}
                />
              </Show>
            )}
          >
            <Show when={appearanceOpen()}>
              <section
                id={`${props.id}-appearance`}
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
            {props.children({
              route,
              canRead,
              navigate,
              pageRef: (node) => {
                panel = node
              },
            })}
          </DashboardShell>
        </div>
      </ToastProvider>
    </DefaultAppearance>
  )
}
