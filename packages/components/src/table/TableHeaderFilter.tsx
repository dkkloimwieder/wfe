import {
  columnFiltersMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import type { DatePickerMessages } from '../components/dateMessages'
import { ownsFocus } from '../internal/ownedFocus'
import { Icon } from '../components/Icon'
import {
  Show,
  createEffect,
  createSignal,
  createUniqueId,
  onCleanup,
} from 'solid-js'
import { Button } from '../internal/Button'
import { nativeEvents } from '../utils/nativeEvents'
import { TableColumnFilter } from './TableColumnFilter'
import type {
  TableColumnFilterProps,
  TableColumnFilterConfig,
  ConfiguredTableColumnFilterProps,
} from './TableColumnFilter'
import type { JSX } from '@solidjs/web'
import { TableFilter } from './TableFilter'
import type { TableFilterProps } from './TableFilter'

export type TableHeaderFilterProps = (
  | TableColumnFilterProps
  | TableColumnFilterProps<{ kind: 'boolean' }>
  | TableColumnFilterProps<{ kind: 'date-range' }>
  | TableColumnFilterProps<TableColumnFilterConfig>
  | (TableFilterProps & { config?: undefined })
) & {
  datePickerMessages?: Partial<DatePickerMessages>
  columnId: string
  columnLabel: string
  triggerRef?: (node: HTMLButtonElement) => void
  onRemovalFocus?: () => void
}

type HeaderFilterOptions = Pick<
  TableHeaderFilterProps,
  | 'columnId'
  | 'columnLabel'
  | 'triggerRef'
  | 'onRemovalFocus'
  | 'datePickerMessages'
>

// Keep overloads in a type so development compilation emits one component.
type TableHeaderFilterComponent = {
  (
    props: TableFilterProps & { config?: undefined } & HeaderFilterOptions,
  ): JSX.Element
  <const C extends TableColumnFilterConfig>(
    props: ConfiguredTableColumnFilterProps<C> & HeaderFilterOptions,
  ): JSX.Element
}

export const TableHeaderFilter: TableHeaderFilterComponent = (
  props: TableHeaderFilterProps,
) => {
  const messages = resolveTableMessageGroup(
    columnFiltersMessages,
    () => props.messages,
  )
  const canonical = () => props.config !== undefined
  const active = () =>
    canonical() ? props.value !== undefined : Boolean(props.value)
  const columnProps = () =>
    props as ConfiguredTableColumnFilterProps<TableColumnFilterConfig>
  const legacyProps = () => props as TableFilterProps
  const popupId = createUniqueId()
  const statusId = createUniqueId()
  const [open, setOpen] = createSignal(false)
  const [openedOnce, setOpenedOnce] = createSignal(false)
  let trigger: HTMLButtonElement | undefined
  let popup: HTMLDivElement | undefined
  let control: HTMLInputElement | HTMLButtonElement | undefined
  let waitingForControl: MutationObserver | undefined

  function position() {
    if (!trigger || !popup) return
    const anchor = trigger.getBoundingClientRect()
    const box = popup.getBoundingClientRect()
    popup.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - box.width - 8))}px`
    const top =
      anchor.bottom + 4 + box.height <= innerHeight - 8
        ? anchor.bottom + 4
        : anchor.top - box.height - 4
    popup.style.top = `${Math.max(8, Math.min(top, innerHeight - box.height - 8))}px`
  }
  function close(restoreFocus = false) {
    if (!popup?.matches(':popover-open')) return
    popup.hidePopover()
    if (restoreFocus && trigger && !trigger.disabled)
      trigger.focus({ preventScroll: true })
  }
  function filterControl() {
    return (
      (control?.isConnected ? control : undefined) ??
      popup?.querySelector<HTMLElement>(
        '.header-filter-popup-body input:not(:disabled)',
      ) ??
      popup?.querySelector<HTMLElement>(
        '.header-filter-popup-body [role=combobox]:not(:disabled), .header-filter-popup-body button:not(:disabled)',
      )
    )
  }
  function toggle() {
    if (props.disabled || !popup) return
    if (popup.matches(':popover-open')) close(true)
    else {
      const node = popup
      popup.showPopover()
      position()
      const target = filterControl()
      if (target) target.focus({ preventScroll: true })
      else {
        // A date editor can arrive after the native popover takes focus.
        const previousFocus = node.ownerDocument.activeElement
        waitingForControl = new MutationObserver(() => {
          const target = filterControl()
          if (!target) return
          waitingForControl?.disconnect()
          if (!node.matches(':popover-open')) return
          position()
          if (node.ownerDocument.activeElement === previousFocus)
            target.focus({ preventScroll: true })
        })
        waitingForControl.observe(node, { childList: true, subtree: true })
      }
      setOpenedOnce(true)
    }
  }
  createEffect(
    () => Boolean(props.disabled),
    (disabled) => {
      if (disabled) close()
    },
  )
  createEffect(open, (opened) => {
    if (!opened || !popup) return
    const node = popup
    const document = node.ownerDocument
    const onFocusIn = (event: FocusEvent) => {
      // Removing a focused child popup can leave focus on body until that
      // popup restores its trigger. Close once focus lands outside.
      if (
        event.target instanceof Node &&
        event.target !== trigger &&
        !ownsFocus(node, event.target)
      )
        close()
    }
    window.addEventListener('resize', position)
    document.addEventListener('scroll', position, true)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      window.removeEventListener('resize', position)
      document.removeEventListener('scroll', position, true)
      document.removeEventListener('focusin', onFocusIn)
    }
  })
  onCleanup(() => {
    waitingForControl?.disconnect()
    if (!popup || !trigger) return
    if (ownsFocus(popup) || document.activeElement === trigger)
      props.onRemovalFocus?.()
  })
  return (
    <span class="header-filter">
      <Button
        type="button"
        class="header-filter-trigger"
        data-header-filter={props.columnId}
        data-filtered={active() ? 'true' : undefined}
        aria-label={messages.filter(props.columnLabel)}
        aria-describedby={active() ? statusId : undefined}
        aria-haspopup="dialog"
        aria-expanded={open() ? 'true' : 'false'}
        aria-controls={popupId}
        title={messages.filterTitle(props.columnLabel, active())}
        disabled={props.disabled}
        ref={[
          (node) => {
            trigger = node
            props.triggerRef?.(node)
          },
          nativeEvents<HTMLButtonElement>({ click: toggle }),
        ]}
      >
        <Icon name="filter" />
      </Button>
      <Show when={active()}>
        <span id={statusId} class="sr-only">
          {messages.filterActive}
        </span>
      </Show>
      <div
        ref={[
          (node) => {
            popup = node
          },
          nativeEvents<HTMLDivElement>({
            beforetoggle: (event) => {
              const opened = (event as ToggleEvent).newState === 'open'
              if (!opened) waitingForControl?.disconnect()
              setOpen(opened)
            },
            keydown: (event) => {
              if (
                event.defaultPrevented ||
                event.isComposing ||
                event.keyCode === 229
              )
                return
              if (
                event.key === 'Escape' ||
                (event.key === 'Enter' &&
                  event.target instanceof HTMLInputElement)
              ) {
                event.preventDefault()
                event.stopPropagation()
                close(true)
              }
            },
          }),
        ]}
        id={popupId}
        data-header-filter-popup={props.columnId}
        class="header-filter-popup"
        popover="auto"
        role="dialog"
        aria-label={messages.filter(props.columnLabel)}
      >
        <Button
          type="button"
          class="header-filter-close"
          aria-label={messages.closeFilter(props.columnLabel)}
          ref={nativeEvents({ click: () => close(true) })}
        >
          <span aria-hidden="true">×</span>
        </Button>
        <div class="header-filter-popup-body">
          <Show
            when={canonical()}
            fallback={
              <TableFilter
                {...legacyProps()}
                controlRef={(node) => {
                  control = node
                  legacyProps().controlRef?.(node)
                }}
                onEscape={() => close(true)}
              />
            }
          >
            <Show when={props.config?.kind !== 'date-range' || openedOnce()}>
              <TableColumnFilter
                {...columnProps()}
                onEscape={() => close(true)}
              />
            </Show>
          </Show>
        </div>
      </div>
    </span>
  )
}
