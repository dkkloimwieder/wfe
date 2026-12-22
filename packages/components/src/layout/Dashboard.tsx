import { createContainerLayout } from '../internal/containerLayout'
import { ownsFocus } from '../internal/ownedFocus'
import { styledClasses, type ClassValue } from '../internal/classes'
import {
  Show,
  children,
  createContext,
  createSignal,
  createEffect,
  createMemo,
  createUniqueId,
  omit,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import { Icon } from '../components/Icon'
import { iconPanelLeftClose, iconPanelLeftOpen } from '../icons'
import { Button } from '../components/NativeFields'
import { Card } from '../components/Display'
import { nativeEventProps, ownedElementEvents } from '../internal/events'
import { uiScope } from '../styles/density'
import { Dynamic, Portal } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type { CardProps } from '../components/Display'
import type { UIDensity } from '../styles/density'

export type DashboardNavigation = {
  close: () => void
  compact: () => boolean
  mobile: () => boolean
}
type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

function hasSlotContent(slot: ReturnType<typeof children>) {
  return slot
    .toArray()
    .some(
      (value) => value != null && typeof value !== 'boolean' && value !== '',
    )
}

export type DashboardShellProps = {
  header?: JSX.Element
  title?: JSX.Element
  /** Defaults to h1. */
  titleAs?: HeadingTag
  headerActions?: JSX.Element
  navigation?: (controls: DashboardNavigation) => JSX.Element
  navigationHeader?: (controls: DashboardNavigation) => JSX.Element
  /** Small muted label in the main area of the app footer. */
  navigationFooter?: JSX.Element
  context?: (controls: DashboardNavigation) => JSX.Element
  contextLabel?: string
  contextToggleLabel?: string
  contextCloseLabel?: string
  footer?: JSX.Element
  footerLabel?: string
  children: JSX.Element
  navigationCollapsed?: boolean
  onNavigationCollapsedChange?: (collapsed: boolean) => void
  navigationLabel?: string
  toggleLabel?: string
  closeLabel?: string
  mainLabel?: string
  mainRef?: (element: HTMLElement) => void
  mainAs?: 'main' | 'section'
  scroll?: 'main' | 'content'
  /** Removes the main inset while retaining the chosen scroll mode. */
  mainPadding?: 'default' | 'none'
  density?: UIDensity
  theme?: 'dark'
  id?: string
  class?: ClassValue
  style?: JSX.CSSProperties
}

const HeaderActionsTarget = createContext<
  (() => HTMLDivElement | undefined) | null
>(null)

export type DashboardHeaderActionsProps = { children: JSX.Element }

/** Places page actions in the nearest shell header on the client. Outside a shell, they render inline. */
export function DashboardHeaderActions(
  props: DashboardHeaderActionsProps,
): JSX.Element {
  const target = useContext(HeaderActionsTarget)
  return (
    <Show
      when={target?.()}
      fallback={target ? undefined : props.children}
      keyed
    >
      {(mount) => <Portal mount={mount}>{props.children}</Portal>}
    </Show>
  )
}

type RailOptions = {
  kind: 'navigation' | 'context'
  collapsed: () => boolean
  label: () => string | undefined
  toggleLabel: () => string | undefined
  closeLabel: () => string | undefined
  content: () => DashboardShellProps['navigation']
  header?: () => DashboardShellProps['navigationHeader']
  closeInFooter?: () => boolean
  open: () => boolean
  onToggle: () => void
  onClose: () => void
  fallback: () => HTMLElement | undefined
}

function createRail(options: RailOptions) {
  const [mobile, setMobile] = createSignal(false)
  const compact = () => options.collapsed() && !mobile()
  const navigationId = `dashboard-${options.kind}-${createUniqueId()}`
  let toggle: HTMLButtonElement | undefined
  let navigation: HTMLElement | undefined
  let closeButton: HTMLButtonElement | undefined
  let alive = true
  let navigationFocused = false
  let toggleFocused = false
  const narrow = () =>
    toggle !== undefined && getComputedStyle(toggle).display !== 'none'
  const close = (returnFocus = false) => {
    if (!alive) return
    if (narrow() && (returnFocus || ownsFocus(navigation)))
      toggle?.focus({ preventScroll: true })
    options.onClose()
  }
  const events = ownedElementEvents({
    onFocusIn: (event: FocusEvent) => {
      const target = event.target
      const region = navigation
      navigationFocused = target instanceof Node && ownsFocus(region, target)
      toggleFocused = target === toggle || target === closeButton
      if (!region || navigationFocused || toggleFocused) return
      // A popup option can receive focus before its trigger links to it.
      queueMicrotask(() => {
        if (
          region === navigation &&
          region.ownerDocument.activeElement === target
        )
          navigationFocused = ownsFocus(region)
      })
    },
    onFocusOut: (event: FocusEvent) => {
      if (
        event.relatedTarget instanceof Node &&
        !(event.currentTarget as HTMLElement).contains(event.relatedTarget) &&
        !ownsFocus(navigation, event.relatedTarget)
      ) {
        navigationFocused = toggleFocused = false
      }
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        !narrow() ||
        !untrack(options.open) ||
        !(event.target instanceof Node) ||
        !(
          navigation?.contains(event.target) ||
          event.target === toggle ||
          event.target === closeButton
        )
      )
        return
      event.preventDefault()
      event.stopPropagation()
      close(event.target === closeButton)
    },
  })
  const setResponsive = (value: boolean) => {
    if (!alive || value === untrack(mobile)) return
    setMobile(value)
    if (
      value &&
      !untrack(options.open) &&
      (ownsFocus(navigation) ||
        (navigationFocused && document.activeElement === document.body))
    )
      toggle?.focus({ preventScroll: true })
    else if (
      !value &&
      (document.activeElement === toggle ||
        document.activeElement === closeButton ||
        (toggleFocused && document.activeElement === document.body))
    )
      navigation?.focus({ preventScroll: true })
  }
  onCleanup(() => {
    alive = false
    toggle = undefined
    navigation = undefined
    closeButton = undefined
  })
  function NavigationToggle() {
    let element: HTMLButtonElement | undefined
    onCleanup(() => {
      if (toggle === element) {
        if (
          alive &&
          typeof document !== 'undefined' &&
          element !== undefined &&
          element.ownerDocument.activeElement === element
        )
          options.fallback()?.focus({ preventScroll: true })
        toggle = undefined
        toggleFocused = false
      }
      element = undefined
    })
    return (
      <Button
        class={
          options.kind === 'navigation'
            ? 'ui-dashboard-toggle'
            : 'ui-dashboard-context-toggle'
        }
        ref={(node) => {
          element = node
          toggle = node
        }}
        aria-controls={navigationId}
        aria-expanded={options.open() ? 'true' : 'false'}
        onClick={() => {
          if (narrow()) toggle?.focus({ preventScroll: true })
          options.onToggle()
        }}
      >
        {options.toggleLabel() ??
          (options.kind === 'navigation' ? 'Navigation' : 'Context')}
      </Button>
    )
  }
  function NavigationClose() {
    let element: HTMLButtonElement | undefined
    onCleanup(() => {
      if (closeButton === element) closeButton = undefined
    })
    return (
      <Button
        kind="icon"
        variant="ghost"
        class="ui-dashboard-close"
        aria-label={options.closeLabel() ?? 'Close navigation'}
        title={options.closeLabel() ?? 'Close navigation'}
        aria-controls={navigationId}
        ref={(node) => {
          element = node
          closeButton = node
        }}
        onClick={() => close(true)}
      >
        <Icon glyph={iconPanelLeftClose} />
      </Button>
    )
  }
  function NavigationRegion() {
    let element: HTMLElement | undefined
    onCleanup(() => {
      if (navigation === element) {
        if (
          alive &&
          typeof document !== 'undefined' &&
          (ownsFocus(element) ||
            (navigationFocused && document.activeElement === document.body))
        ) {
          if (toggle?.isConnected && narrow())
            toggle.focus({ preventScroll: true })
          else options.fallback()?.focus({ preventScroll: true })
        }
        navigation = undefined
        navigationFocused = false
      }
      element = undefined
    })
    return (
      <nav
        id={navigationId}
        class={
          options.kind === 'navigation'
            ? 'ui-dashboard-navigation'
            : 'ui-dashboard-context'
        }
        aria-label={
          options.label() ??
          (options.kind === 'navigation'
            ? 'Primary navigation'
            : 'Context navigation')
        }
        tabindex={-1}
        ref={(node) => {
          element = node
          navigation = node
        }}
      >
        {options.kind === 'navigation' ? (
          <>
            <Show when={options.header?.()}>
              {(header) => (
                <header class="ui-dashboard-navigation-header">
                  {header()({ close, compact, mobile })}
                </header>
              )}
            </Show>
            <div class="ui-dashboard-navigation-content">
              <div class="ui-dashboard-navigation-body">
                {options.content()?.({ close, compact, mobile })}
              </div>
              <Show when={!options.closeInFooter?.()}>
                <div class="ui-dashboard-navigation-close">
                  <NavigationClose />
                </div>
              </Show>
            </div>
          </>
        ) : (
          <>
            <Button
              kind="text"
              class="ui-dashboard-context-close"
              onClick={() => close()}
            >
              {options.closeLabel() ?? 'Close context'}
            </Button>
            {options.content()?.({ close, compact, mobile })}
          </>
        )}
      </nav>
    )
  }
  return {
    Toggle: NavigationToggle,
    Close: NavigationClose,
    Region: NavigationRegion,
    events,
    compact,
    mobile,
    setResponsive,
    id: navigationId,
    focusToggle: () => toggle?.focus({ preventScroll: true }),
  }
}

/** Persistent menu owners with independent scrolling and responsive placement. */
export function DashboardShell(props: DashboardShellProps) {
  const [active, setActive] = createSignal<'navigation' | 'context'>()
  const [headerActionsTarget, setHeaderActionsTarget] = createSignal<
    HTMLDivElement | undefined
  >(undefined, { ownedWrite: true })
  const title = children(() => props.title)
  const footer = createMemo(() => props.footer)
  const navigationFooter = createMemo(() => props.navigationFooter)
  const hasFooter = () =>
    footer() !== undefined ||
    navigationFooter() !== undefined ||
    Boolean(props.navigation && props.onNavigationCollapsedChange)
  let main: HTMLElement | undefined
  const rail = (kind: 'navigation' | 'context') =>
    createRail({
      kind,
      collapsed: () =>
        kind === 'navigation' && Boolean(props.navigationCollapsed),
      label: () =>
        kind === 'navigation' ? props.navigationLabel : props.contextLabel,
      toggleLabel: () =>
        kind === 'navigation' ? props.toggleLabel : props.contextToggleLabel,
      closeLabel: () =>
        kind === 'navigation' ? props.closeLabel : props.contextCloseLabel,
      content: () => (kind === 'navigation' ? props.navigation : props.context),
      ...(kind === 'navigation'
        ? {
            header: () => props.navigationHeader,
            closeInFooter: hasFooter,
          }
        : {}),
      open: () => active() === kind,
      onToggle: () =>
        setActive((current) => (current === kind ? undefined : kind)),
      onClose: () =>
        setActive((current) => (current === kind ? undefined : current)),
      fallback: () => main,
    })
  const navigation = rail('navigation')
  const context = rail('context')
  let root: HTMLDivElement | undefined
  onSettled(() => {
    if (!root) return
    const layout = createContainerLayout(
      root,
      ['navigation', 'context'],
      typeof ResizeObserver !== 'undefined',
      (state) => {
        navigation.setResponsive(Boolean(state.navigation))
        context.setResponsive(Boolean(state.context))
      },
    )
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(layout.observe)
    observer?.observe(root, { box: 'border-box' })
    // The first observer delivery measures after the browser lays out the shell.
    if (!observer) layout.measure()
    return () => {
      observer?.disconnect()
      layout.dispose()
    }
  })
  function NavigationCollapse() {
    let button: HTMLButtonElement | undefined
    let focused = false
    const events = ownedElementEvents({
      onFocusIn: () => {
        focused = true
      },
      onFocusOut: (event: FocusEvent) => {
        if (
          event.relatedTarget &&
          event.relatedTarget !== button?.ownerDocument.body
        )
          focused = false
      },
      onClick: () =>
        props.onNavigationCollapsedChange?.(
          !Boolean(props.navigationCollapsed),
        ),
    })
    createEffect(navigation.mobile, (mobile) => {
      if (
        mobile &&
        button &&
        (button.ownerDocument.activeElement === button ||
          (focused &&
            button.ownerDocument.activeElement === button.ownerDocument.body))
      ) {
        navigation.focusToggle()
        focused = false
      }
    })
    onCleanup(() => {
      if (button && button.ownerDocument.activeElement === button)
        main?.focus({ preventScroll: true })
      button = undefined
    })
    return (
      <Button
        kind="icon"
        variant="ghost"
        class="ui-dashboard-divider-toggle"
        aria-label={
          props.navigationCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
        }
        title={
          props.navigationCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
        }
        aria-expanded={props.navigationCollapsed ? 'false' : 'true'}
        aria-controls={navigation.id}
        ref={[
          (node) => {
            button = node
          },
          events,
        ]}
      >
        <Icon
          glyph={
            props.navigationCollapsed ? iconPanelLeftOpen : iconPanelLeftClose
          }
        />
      </Button>
    )
  }

  onCleanup(() => {
    main = undefined
  })
  return (
    <div
      {...uiScope(props.density, props.theme)}
      data-ui-density={props.density}
      id={props.id}
      data-ui-portal-root=""
      class={styledClasses('ui-dashboard', props.class)}
      style={{
        ...(props.density ? uiScope(props.density, props.theme).style : {}),
        ...props.style,
      }}
      data-navigation-collapsed={navigation.compact() ? '' : undefined}
      data-navigation-open={
        props.navigation && active() === 'navigation' ? '' : undefined
      }
      data-context-open={
        props.context && active() === 'context' ? '' : undefined
      }
      data-has-context={props.context ? '' : undefined}
      data-has-footer={hasFooter() ? '' : undefined}
      data-has-navigation={props.navigation ? '' : undefined}
      data-main-padding={props.mainPadding}
      data-scroll={props.scroll ?? 'main'}
      ref={[
        (node) => {
          root = node
        },
        navigation.events,
        context.events,
      ]}
    >
      <HeaderActionsTarget value={headerActionsTarget}>
        <header class="ui-dashboard-header">
          <Show when={props.navigation}>
            <navigation.Toggle />
          </Show>
          <Show when={props.context}>
            <context.Toggle />
          </Show>
          <Show when={hasSlotContent(title)}>
            <Dynamic
              component={props.titleAs ?? 'h1'}
              class="ui-dashboard-title"
              tabindex={-1}
            >
              {title()}
            </Dynamic>
          </Show>
          {props.header}
          <div class="ui-dashboard-header-actions">
            <div
              class="ui-dashboard-action-target"
              ref={setHeaderActionsTarget}
            />
            <div class="ui-dashboard-static-actions">{props.headerActions}</div>
          </div>
        </header>
        <Show when={props.navigation}>
          <navigation.Region />
        </Show>
        <Show when={props.context}>
          <context.Region />
        </Show>
        <Dynamic
          component={props.mainAs ?? 'main'}
          ref={(node) => {
            main = node
            props.mainRef?.(node)
          }}
          tabindex={-1}
          class="ui-dashboard-main"
          aria-label={props.mainLabel}
        >
          {props.children}
        </Dynamic>
        <Show when={hasFooter()}>
          <footer class="ui-dashboard-footer" aria-label={props.footerLabel}>
            <Show when={props.navigation}>
              <div class="ui-dashboard-navigation-footer">
                <Show when={props.onNavigationCollapsedChange}>
                  <NavigationCollapse />
                </Show>
                <navigation.Close />
              </div>
            </Show>
            <div class="ui-dashboard-footer-content">
              <Show when={navigationFooter() !== undefined}>
                <span class="ui-dashboard-footer-label">
                  {navigationFooter()}
                </span>
              </Show>
              {footer()}
            </div>
          </footer>
        </Show>
      </HeaderActionsTarget>
    </div>
  )
}

export type DashboardPanelProps = Omit<CardProps, 'title'> & {
  fill?: boolean
  /** Extends to the dashboard main edges and keeps a padded surface. */
  flush?: boolean
  title?: JSX.Element
  /** Defaults to h2. */
  titleAs?: HeadingTag
  description?: JSX.Element
  headerEnd?: JSX.Element
  footer?: JSX.Element
}

export function DashboardPanel(props: DashboardPanelProps) {
  const rest = omit(
    props,
    'fill',
    'flush',
    'title',
    'titleAs',
    'description',
    'headerEnd',
    'footer',
    'children',
  )
  const titleId = `dashboard-panel-title-${createUniqueId()}`
  const descriptionId = `dashboard-panel-description-${createUniqueId()}`
  const title = children(() => props.title)
  const description = children(() => props.description)
  const headerEnd = children(() => props.headerEnd)
  const footer = children(() => props.footer)
  const hasTitle = () => hasSlotContent(title)
  const hasDescription = () => hasSlotContent(description)
  const hasHeader = () => hasTitle() || hasSlotContent(headerEnd)
  return (
    <Card
      {...rest}
      class={styledClasses('ui-dashboard-panel', props.class)}
      data-fill={props.fill ? '' : undefined}
      data-flush={props.flush ? '' : undefined}
      aria-labelledby={
        props['aria-labelledby'] ??
        (props.role && !props['aria-label'] && hasTitle() ? titleId : undefined)
      }
      aria-describedby={
        props['aria-describedby'] ??
        (props.role && hasDescription() ? descriptionId : undefined)
      }
    >
      <Show when={hasHeader() || hasDescription()}>
        <div class="ui-dashboard-panel-heading">
          <Show when={hasHeader()}>
            <div class="ui-dashboard-panel-header">
              <Show when={hasTitle()}>
                <Dynamic component={props.titleAs ?? 'h2'} id={titleId}>
                  {title()}
                </Dynamic>
              </Show>
              <Show when={hasSlotContent(headerEnd)}>
                <div class="ui-dashboard-panel-header-end">{headerEnd()}</div>
              </Show>
            </div>
          </Show>
          <Show when={hasDescription()}>
            <div id={descriptionId} data-ui-text="prose">
              {description()}
            </div>
          </Show>
        </div>
      </Show>
      {props.children}
      <Show when={hasSlotContent(footer)}>
        <div class="ui-dashboard-panel-footer">{footer()}</div>
      </Show>
    </Card>
  )
}

export type DashboardGridProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** CSS length for auto-fit columns. Defaults to 18rem. */
  minPanelWidth?: string
  /** Defaults to the control gap. Layout uses the dashboard inset. */
  gap?: 'default' | 'layout'
  /** Positive integer column counts below 29rem, from 29rem, and from 55rem. */
  columns?: { narrow: number; medium: number; wide: number }
}

export function DashboardGrid(props: DashboardGridProps) {
  const rest = omit(
    props,
    'ref',
    'style',
    'children',
    'minPanelWidth',
    'gap',
    'columns',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(props)
  const panels = children(() => props.children)
  const style = () => {
    const minPanelWidth = props.minPanelWidth
    if (minPanelWidth === undefined) return props.style
    const custom = props.style
    return typeof custom === 'string'
      ? `--ui-panel-min-width:${minPanelWidth};${custom}`
      : { '--ui-panel-min-width': minPanelWidth, ...custom }
  }
  return (
    <div
      {...rest}
      class={styledClasses('ui-dashboard-grid', props.class)}
      style={style()}
      data-gap={props.gap}
      data-responsive-columns={props.columns ? '' : undefined}
      ref={[props.ref, events]}
    >
      <Show when={props.columns} fallback={panels()}>
        {(columns) => (
          <div
            class="ui-dashboard-grid-columns"
            style={{
              '--_ui-grid-narrow-columns': columns().narrow,
              '--_ui-grid-medium-columns': columns().medium,
              '--_ui-grid-wide-columns': columns().wide,
            }}
          >
            {panels()}
          </div>
        )}
      </Show>
    </div>
  )
}
