import {
  controlsPaneMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import { createContainerLayout } from '../internal/containerLayout'
import type { TableMessages } from './messages'
import { ownsFocus } from '../internal/ownedFocus'
import { ResizeHandle } from '../components/Resizable'
import { Tooltip } from '../components/Tooltip'
import { Icon } from '../components/Icon'
import { styledClasses, type ClassValue } from '../internal/classes'
import {
  Show,
  createSignal,
  createMemo,
  createEffect,
  createRenderEffect,
  createUniqueId,
  onCleanup,
  onSettled,
  untrack,
} from 'solid-js'
import { Button, IconButton } from '../components/NativeFields'
import { FormActions } from '../components/FormLayout'
import type { TableControlsPlacement } from './tableViewState'
import type { DisplayColumn, DisplayCell } from './DisplayTable'
import type { TableFeature, TablePaneViewBinding } from './tableFeature'
export { TableControlSection } from './TableControlSection'
import { nativeEvents } from '../utils/nativeEvents'
import type { JSX } from '@solidjs/web'

export type TableControlsHandle = {
  focus: (target?: HTMLElement) => void
}

export type ControlsPaneProps = {
  messages?: Partial<TableMessages>
  /** Omit the title/actions bar and configuration pane, retaining column headings. */
  headerEnabled?: boolean
  /** Omit the summary and pagination without constructing their slots. */
  footerEnabled?: boolean
  /** Fixed controls are the default. Enable resizing explicitly for custom content. */
  controlsEnabled?: boolean
  /** Render the controls on first open, then keep their local state. */
  deferControls?: boolean
  controlsResizable?: boolean
  controlsSize?: number
  defaultControlsSize?: number
  onControlsSizeChange?: (size: number) => void
  controlsPlacement?: TableControlsPlacement
  defaultControlsPlacement?: TableControlsPlacement
  onControlsPlacementChange?: (placement: TableControlsPlacement) => void
  controlsCollapsed?: boolean
  defaultControlsCollapsed?: boolean
  onControlsCollapsedChange?: (collapsed: boolean) => void
  controls: JSX.Element
  controlsHeader?: JSX.Element
  controlsRef?: (handle: TableControlsHandle) => void
  resultsHeader?: JSX.Element
  resultsHeaderAction?: JSX.Element
  footer?: JSX.Element
  footerActions?: JSX.Element
  children: JSX.Element
  label?: string
  controlsLabel?: string
  toggleLabel?: string
  closeLabel?: string
  /** Fill the available height when true, or fit the results when false. */
  fill?: boolean
  /** Choose the workspace layout at mount. Form tables place commands below the results. */
  layout?: 'workspace' | 'form'
  /** Compatibility layout option. Workspace headers use one control row. */
  toolbarLayout?: 'wrap' | 'nowrap'
  class?: ClassValue
  style?: JSX.CSSProperties
}

/** Independent controls and results. The application assigns the workspace height. */
export function ControlsPane(
  props: ControlsPaneProps & {
    bindViews?: TablePaneViewBinding
  },
) {
  const formLayout = untrack(() => props.layout === 'form')
  const messages = resolveTableMessageGroup(
    controlsPaneMessages,
    () => props.messages,
  )
  const headerEnabled = createMemo(() => props.headerEnabled !== false)
  const footerEnabled = createMemo(() => props.footerEnabled !== false)
  const controlsEnabled = createMemo(
    () => headerEnabled() && props.controlsEnabled !== false,
  )
  const [localPlacement, setLocalPlacement] = createSignal(
    // The default seeds the uncontrolled placement once.
    untrack(() => props.defaultControlsPlacement ?? 'left'),
  )
  const placement = () => props.controlsPlacement ?? localPlacement()
  const canPlace = () =>
    props.controlsPlacement === undefined ||
    Boolean(props.onControlsPlacementChange)
  function changePlacement(next: TableControlsPlacement) {
    if (!canPlace() || next === placement()) return
    if (props.controlsPlacement === undefined) setLocalPlacement(next)
    props.onControlsPlacementChange?.(next)
  }
  const [controlsOpened, setControlsOpened] = createSignal(false)
  const renderControls = () => !props.deferControls || controlsOpened()
  const controls = createMemo(
    () => (controlsEnabled() && renderControls() ? props.controls : undefined),
    { lazy: true },
  )
  const footer = createMemo(() => (footerEnabled() ? props.footer : undefined))
  const footerActions = createMemo(() =>
    footerEnabled() ? props.footerActions : undefined,
  )
  const [open, setOpen] = createSignal(false, { ownedWrite: true })
  const [localCollapsed, setLocalCollapsed] = createSignal(
    untrack(() => props.defaultControlsCollapsed ?? true),
  )
  const collapsed = () =>
    !controlsEnabled() || (props.controlsCollapsed ?? localCollapsed())
  const [localSize, setLocalSize] = createSignal(
    untrack(() => props.defaultControlsSize),
  )
  const [measuredSize, setMeasuredSize] = createSignal(30)
  const [headerHeight, setHeaderHeight] = createSignal(0, { ownedWrite: true })
  const size = () => props.controlsSize ?? localSize()
  const controlledSize = untrack(() => props.controlsSize !== undefined)
  function validateSize(current: number | undefined) {
    if (
      current !== undefined &&
      (!Number.isFinite(current) || current < 10 || current > 90)
    )
      throw new Error('Table controls size must be a percentage from 10 to 90')
  }
  untrack(() => validateSize(size()))
  createEffect(
    () => [props.controlsSize, localSize()] as const,
    ([value, current]) => {
      if ((value !== undefined) !== controlledSize)
        throw new Error('Table controls cannot change size control mode')
      validateSize(value ?? current)
    },
  )
  let workspace: HTMLElement | undefined
  let separator: HTMLDivElement | undefined
  let header: HTMLElement | undefined
  let footerElement: HTMLElement | undefined
  let headerFocused = false
  let footerFocused = false
  function availableSize() {
    if (!panel || !results) return 0
    const first = panel.getBoundingClientRect()
    const second = results.getBoundingClientRect()
    return placement() === 'top'
      ? first.height + second.height
      : first.width + second.width
  }
  function changeSize(next: number) {
    if (props.controlsSize === undefined) setLocalSize(next)
    props.onControlsSizeChange?.(next)
  }
  const panelId = `table-controls-${createUniqueId()}`
  let toggle: HTMLButtonElement | undefined
  let panelObserver: ResizeObserver | undefined
  let measurePanel: (() => void) | undefined
  let panel: HTMLElement | undefined
  let results: HTMLDivElement | undefined
  let headerActions: HTMLDivElement | undefined
  let alive = true
  let panelFocused = false
  const [narrow, setNarrow] = createSignal(false)
  const [layoutReady, setLayoutReady] = createSignal(false)
  function controlsOwnFocus(target: Node | null = document.activeElement) {
    return Boolean(
      target && (separator?.contains(target) || ownsFocus(panel, target)),
    )
  }
  createRenderEffect(controlsEnabled, (enabled) => {
    if (enabled !== false || !workspace) return
    const active = document.activeElement
    if (
      workspace &&
      (controlsOwnFocus(active) ||
        toggle === active ||
        (panelFocused && active === document.body))
    )
      workspace?.focus({ preventScroll: true })
    setOpen(false)
    panelFocused = false
    toggle = undefined
    if (panel) panelObserver?.unobserve(panel)
    panel = undefined
    separator = undefined
  })
  createRenderEffect(headerEnabled, (enabled) => {
    if (enabled || !workspace) return
    const active = document.activeElement
    if (
      ownsFocus(header ?? headerActions, active) ||
      (headerFocused && active === document.body)
    )
      workspace.focus({ preventScroll: true })
    if (header) panelObserver?.unobserve(header)
    if (headerActions) panelObserver?.unobserve(headerActions)
    header = undefined
    headerActions = undefined
    headerFocused = false
    setHeaderHeight(0)
  })
  createRenderEffect(footerEnabled, (enabled) => {
    if (enabled || !workspace) return
    const active = document.activeElement
    if (
      ownsFocus(footerElement, active) ||
      (footerFocused && active === document.body)
    )
      workspace.focus({ preventScroll: true })
    footerElement = undefined
    footerFocused = false
  })
  const panelCollapsed = () => (narrow() ? !open() : collapsed())
  createEffect(
    () => controlsEnabled() && !panelCollapsed(),
    (opened) => {
      if (opened) setControlsOpened(true)
    },
  )
  function changeCollapsed(next: boolean) {
    if (!alive) return
    if (
      next &&
      controlsOwnFocus() &&
      !separator?.contains(document.activeElement)
    )
      toggle?.focus({ preventScroll: true })
    if (views?.active()) setOpen(!next)
    if (!views?.active() || next !== collapsed()) {
      if (props.controlsCollapsed === undefined) setLocalCollapsed(next)
      props.onControlsCollapsedChange?.(next)
    }
  }
  function close() {
    if (!alive) return
    if (untrack(narrow) && panel?.contains(document.activeElement))
      toggle?.focus({ preventScroll: true })
    if (views?.active()) changeCollapsed(true)
    else setOpen(false)
  }
  function focusControls(target?: HTMLElement) {
    if (
      !alive ||
      !controlsEnabled() ||
      !panel?.isConnected ||
      (target && !panel.contains(target))
    )
      return
    if (untrack(narrow)) {
      if (views?.active()) changeCollapsed(false)
      else setOpen(true)
    } else if (untrack(collapsed)) changeCollapsed(false)
    for (
      let ancestor = target?.parentElement;
      ancestor && ancestor !== panel;
      ancestor = ancestor.parentElement
    )
      if (ancestor instanceof HTMLDetailsElement) ancestor.open = true
    queueMicrotask(() => {
      if (
        !alive ||
        !controlsEnabled() ||
        !panel?.isConnected ||
        (target && !panel.contains(target)) ||
        (untrack(narrow) ? !untrack(open) : untrack(collapsed))
      )
        return
      const destination = target ?? panel
      destination.focus()
    })
  }
  const views = props.bindViews?.({
    configuration: props,
    enabled: controlsEnabled,
    placement,
    panelCollapsed,
    size,
    layoutReady,
    canPlace,
    narrow,
    collapsed,
    changePlacement,
    changeCollapsed,
    setLocalSize: () => setLocalSize(undefined),
    changeSize,
  })
  const events = nativeEvents<HTMLElement>({
    focusin: (event) => {
      headerFocused = ownsFocus(header ?? headerActions, event.target as Node)
      footerFocused = ownsFocus(footerElement, event.target as Node)
      panelFocused = Boolean(
        panel?.contains(event.target as Node) ||
        separator?.contains(event.target as Node),
      )
      // Keep focused results unobscured when keyboard users leave the drawer.
      if (
        untrack(narrow) &&
        event.target !== toggle &&
        results?.contains(event.target as Node) &&
        untrack(open)
      )
        close()
    },
    focusout: (event) => {
      if (
        event.relatedTarget instanceof Node &&
        !event.currentTarget.contains(event.relatedTarget) &&
        !controlsOwnFocus(event.relatedTarget)
      ) {
        panelFocused = false
        if (!ownsFocus(header ?? headerActions, event.relatedTarget))
          headerFocused = false
        if (!ownsFocus(footerElement, event.relatedTarget))
          footerFocused = false
      }
    },
    keydown: (event) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        (untrack(narrow) ? !untrack(open) : untrack(collapsed))
      )
        return
      if (
        !(event.target instanceof Node) ||
        !(
          panel?.contains(event.target) || headerActions?.contains(event.target)
        )
      )
        return
      event.preventDefault()
      event.stopPropagation()
      if (untrack(narrow)) close()
      else changeCollapsed(true)
    },
  })
  onSettled(() => {
    if (!workspace) return
    const layout = createContainerLayout(
      workspace,
      ['controls'],
      typeof ResizeObserver !== 'undefined',
      (state) => {
        if (!alive) return
        setNarrow(Boolean(state.controls))
        setLayoutReady(true)
        const hidden = Boolean(state.controls)
          ? !untrack(open)
          : untrack(collapsed)
        if (
          hidden &&
          (controlsOwnFocus() ||
            (panelFocused && document.activeElement === document.body))
        )
          toggle?.focus({ preventScroll: true })
      },
    )
    const observedBoxes = new WeakMap<
      Element,
      { width: number; height: number }
    >()
    const observeBox = (entry: ResizeObserverEntry) => {
      const box = entry.borderBoxSize?.[0]
      observedBoxes.set(
        entry.target,
        box
          ? { width: box.inlineSize, height: box.blockSize }
          : entry.contentRect,
      )
    }
    const measure = (entries?: readonly ResizeObserverEntry[]) =>
      untrack(() => {
        if (!alive || !workspace?.isConnected) return
        const box = (node: HTMLElement | undefined) =>
          node &&
          (entries ? observedBoxes.get(node) : node.getBoundingClientRect())
        const height = box(header)?.height ?? 0
        if (entries) layout.observe(entries)
        else layout.measure()
        setHeaderHeight(height)
        if (header && headerActions) {
          const width = box(headerActions)?.width
          if (width !== undefined)
            header.style.setProperty('--_ui-header-action-width', `${width}px`)
        }
        if (
          props.controlsResizable === true &&
          !collapsed() &&
          !narrow() &&
          size() === undefined
        ) {
          const dimension = placement() === 'top' ? 'height' : 'width'
          const current = box(panel)?.[dimension]
          const remaining = box(results)?.[dimension]
          if (
            current !== undefined &&
            remaining !== undefined &&
            current + remaining > 0
          )
            setMeasuredSize((current / (current + remaining)) * 100)
        }
      })
    let frame: number | undefined
    let workspaceEntry: ResizeObserverEntry | undefined
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver((entries) => {
            for (const entry of entries) {
              observeBox(entry)
              if (entry.target === workspace) workspaceEntry = entry
            }
            if (frame !== undefined) return
            // The header offset and drawer state can resize the observed boxes.
            frame = requestAnimationFrame(() => {
              frame = undefined
              const entry = workspaceEntry
              workspaceEntry = undefined
              measure(entry ? [entry] : [])
            })
          })
    panelObserver = observer
    measurePanel = observer ? undefined : measure
    // Set the drawer layout before the toolbar and results are first painted.
    if (observer) layout.initialize()
    else measure()
    for (const node of [workspace, header, headerActions, panel, results])
      if (node) observer?.observe(node, { box: 'border-box' })
    props.controlsRef?.({ focus: focusControls })
    const doc = panel?.ownerDocument ?? document
    // A popup can finish autofocus after its owning pane collapses.
    const guardHiddenFocus = (event: FocusEvent) => {
      if (
        untrack(narrow) ||
        !untrack(collapsed) ||
        !controlsOwnFocus(event.target as Node) ||
        separator?.contains(event.target as Node)
      )
        return
      queueMicrotask(() => {
        if (
          alive &&
          !untrack(narrow) &&
          untrack(collapsed) &&
          controlsOwnFocus() &&
          !separator?.contains(document.activeElement)
        )
          toggle?.focus({ preventScroll: true })
      })
    }
    doc.addEventListener('focusin', guardHiddenFocus)
    return () => {
      observer?.disconnect()
      if (frame !== undefined) cancelAnimationFrame(frame)
      panelObserver = undefined
      measurePanel = undefined
      layout.dispose()
      doc.removeEventListener('focusin', guardHiddenFocus)
    }
  })
  createRenderEffect(
    () => props.controlsResizable,
    (enabled) => {
      if (enabled !== true && separator?.contains(document.activeElement))
        toggle?.focus({ preventScroll: true })
    },
  )
  createEffect(collapsed, (hidden) => {
    if (
      hidden &&
      !untrack(narrow) &&
      ((controlsOwnFocus() && !separator?.contains(document.activeElement)) ||
        (panelFocused && document.activeElement === document.body))
    )
      toggle?.focus({ preventScroll: true })
  })
  onCleanup(() => {
    alive = false
    toggle = undefined
    panel = undefined
    results = undefined
    headerActions = undefined
    workspace = undefined
    separator = undefined
    header = undefined
    footerElement = undefined
  })
  function ToolbarActions() {
    return (
      <>
        <Show when={controlsEnabled()} keyed>
          {(_enabled) => (
            <Tooltip>
              <Tooltip.Trigger
                as={IconButton}
                class="table-controls-toggle"
                ref={(node) => {
                  toggle = node instanceof HTMLButtonElement ? node : undefined
                }}
                aria-controls={panelId}
                aria-label={props.toggleLabel ?? messages.controls}
                aria-expanded={
                  (narrow() ? open() : !collapsed()) ? 'true' : 'false'
                }
                onClick={() => {
                  if (views?.active()) changeCollapsed(!panelCollapsed())
                  else if (narrow()) {
                    if (open()) close()
                    else setOpen(true)
                  } else changeCollapsed(!collapsed())
                }}
              >
                <Icon class="table-controls-icon" name="controls" />
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content>
                  {panelCollapsed()
                    ? messages.showControls
                    : messages.hideControls}
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip>
          )}
        </Show>
        <Show when={props.controlsHeader} keyed>
          {(actions) => actions}
        </Show>
      </>
    )
  }
  return (
    <section
      data-ui=""
      tabindex={-1}
      class={styledClasses('table-workspace', props.class)}
      data-table-layout={formLayout ? 'form' : undefined}
      data-table-fill={props.fill ? '' : undefined}
      data-table-fit-content={props.fill === false ? '' : undefined}
      data-toolbar-layout={props.toolbarLayout}
      style={{
        ...props.style,
        '--ui-table-header-height': `${headerHeight()}px`,
        '--ui-table-controls-resized-width':
          size() === undefined
            ? undefined
            : `calc((100% - ${props.controlsResizable !== true ? '0px' : 'var(--ui-resize-handle-size, 6px)'}) * ${size()! / 100})`,
        '--ui-table-controls-resized-height':
          size() === undefined
            ? undefined
            : `calc((100% - var(--ui-table-header-height) - ${props.controlsResizable !== true ? '0px' : 'var(--ui-resize-handle-size, 6px)'}) * ${size()! / 100})`,
      }}
      data-controls-resizable={
        controlsEnabled() && props.controlsResizable === true ? '' : undefined
      }
      data-controls-sized={size() !== undefined ? '' : undefined}
      aria-label={props.label ?? messages.workspace}
      data-controls-open={open() ? '' : undefined}
      data-controls-collapsed={collapsed() ? '' : undefined}
      data-controls-placement={placement()}
      ref={[
        (node: HTMLElement) => {
          workspace = node
        },
        events,
      ]}
    >
      <Show when={headerEnabled() && !formLayout} keyed>
        {(_enabled) => (
          <header
            class="table-workspace-header"
            ref={(node) => {
              header = node
              panelObserver?.observe(node, { box: 'border-box' })
              if (measurePanel)
                queueMicrotask(() => {
                  if (alive && header === node && node.isConnected)
                    measurePanel?.()
                })
            }}
          >
            <div class="table-workspace-title">
              <Show when={props.resultsHeader} keyed>
                {(title) => (
                  <div
                    class="table-workspace-title-face ui-button"
                    data-variant="outline"
                    data-tone="neutral"
                  >
                    <div class="table-workspace-title-text">{title}</div>
                  </div>
                )}
              </Show>
              {props.resultsHeaderAction}
            </div>
            <div
              class="table-workspace-header-actions"
              ref={(node) => {
                headerActions = node
                panelObserver?.observe(node, { box: 'border-box' })
              }}
            >
              <ToolbarActions />
            </div>
          </header>
        )}
      </Show>
      <Show when={controlsEnabled()} keyed>
        {(_enabled) => (
          <>
            <aside
              id={panelId}
              class="table-workspace-controls"
              aria-label={props.controlsLabel ?? messages.controls}
              tabindex={-1}
              ref={(node) => {
                panel = node
                panelObserver?.observe(node, { box: 'border-box' })
                // Initial measurement belongs to onSettled. Suspended owners can
                // outlive their DOM, so deferred remount work also checks connection.
                if (measurePanel)
                  queueMicrotask(() => {
                    if (alive && panel === node && node.isConnected)
                      measurePanel?.()
                  })
              }}
            >
              <Button class="table-controls-close" onClick={close}>
                {props.closeLabel ?? messages.closeControls}
              </Button>
              <div class="table-workspace-controls-body">
                <Show when={renderControls()}>{views?.actions()}</Show>
                {controls()}
                <Show when={renderControls()}>{views?.controls()}</Show>
              </div>
            </aside>
            <ResizeHandle
              class="table-workspace-resize"
              ref={(node) => {
                separator = node
              }}
              aria-label={props.controlsLabel ?? messages.controls}
              aria-controls={panelId}
              value={collapsed() ? 0 : (size() ?? measuredSize())}
              collapsed={collapsed()}
              onToggle={() => changeCollapsed(!collapsed())}
              onValueChange={changeSize}
              disabled={props.controlsResizable !== true || narrow()}
              orientation={placement() === 'top' ? 'horizontal' : 'vertical'}
              reverse={placement() === 'right'}
              getAvailableSize={availableSize}
            />
          </>
        )}
      </Show>
      {/* In a form, table actions sit above the table at the end edge. */}
      <Show when={headerEnabled() && formLayout}>
        <FormActions
          align="end"
          class="table-workspace-form-actions"
          ref={(node) => {
            headerActions = node
          }}
        >
          <ToolbarActions />
        </FormActions>
      </Show>
      <div
        class={styledClasses(
          'table-workspace-results',
          formLayout && 'ui-form-repeat-surface',
        )}
        data-ui-section-decoration={formLayout ? 'neutral' : undefined}
        data-ui-section-always={formLayout ? '' : undefined}
        ref={(node) => {
          results = node
        }}
      >
        <div class="table-workspace-content">{props.children}</div>
        <Show
          when={
            (footer() != null && footer() !== false) ||
            (footerActions() != null && footerActions() !== false)
          }
        >
          <footer
            class="table-workspace-summary"
            ref={(node) => {
              footerElement = node
            }}
          >
            <div role="status">{footer()}</div>
            {footerActions()}
          </footer>
        </Show>
      </div>
    </section>
  )
}

export interface TablePaneBindings {
  configuration: ControlsPaneProps
  enabled: () => boolean
  placement: () => TableControlsPlacement
  panelCollapsed: () => boolean
  size: () => number | undefined
  layoutReady: () => boolean
  canPlace: () => boolean
  narrow: () => boolean
  collapsed: () => boolean
  changePlacement: (placement: TableControlsPlacement) => void
  changeCollapsed: (collapsed: boolean) => void
  setLocalSize: (size: undefined) => void
  changeSize: (size: number) => void
}

export function controlsPane<C extends DisplayColumn, V extends DisplayCell<C>>(
  configuration: Partial<Omit<ControlsPaneProps, 'children'>> & {
    resultsLabel?: string
  } = {},
): TableFeature<C, V, 'layout'> {
  return () => ({
    layout: (slots) => (
      <ControlsPane
        {...configuration}
        bindViews={slots.bindViews}
        controls={slots.controls ?? configuration.controls}
        controlsHeader={slots.toolbar ?? configuration.controlsHeader}
        footer={slots.footer ?? configuration.footer}
        footerActions={slots.footerActions ?? configuration.footerActions}
      >
        <Show when={configuration.resultsLabel} fallback={slots.children}>
          {(label) => (
            <div
              class="table-scroll"
              role="region"
              aria-label={label()}
              tabindex={0}
            >
              {slots.children}
            </div>
          )}
        </Show>
      </ControlsPane>
    ),
  })
}
