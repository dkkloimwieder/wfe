import { warnMixedControlProps } from '../internal/controlDiagnostics'
import { resolveMessages } from '../internal/messages'
import { styledClasses } from '../internal/classes'
import { createToastState } from '../internal/controls/toast'
import {
  callHandler,
  nativeEventProps,
  ownedElementEvents,
} from '../internal/events'
import {
  For,
  Show,
  createContext,
  createMemo,
  createSignal,
  merge,
  omit,
  onCleanup,
  useContext,
} from 'solid-js'
import { iconX } from '../icons'
import { Icon } from './Icon'
import { Button, IconButton } from './NativeFields'
import type { ToastOptions } from '../internal/controls/toast'
import { isServer, type JSX } from '@solidjs/web'
import type { ButtonProps } from './NativeFields'

export interface ToastMessages {
  regionLabel: string
  dismissLabel: string
  close: string
}
export const toastMessages: Readonly<ToastMessages> = {
  regionLabel: 'Notifications',
  dismissLabel: 'Dismiss notification',
  close: 'Close',
}
const ToastMessagesContext =
  createContext<Readonly<ToastMessages>>(toastMessages)
const ToastContext = createContext<ReturnType<typeof createToastState> | null>(
  null,
)
const ToastAnnouncesContext = createContext(true)
export type ToastRootProps = JSX.HTMLAttributes<HTMLDivElement> &
  ToastOptions & {
    priority?: 'polite' | 'assertive'
    messages?: Partial<ToastMessages>
  }
export function ToastRoot(props: ToastRootProps) {
  warnMixedControlProps('Toast', props, ['open', 'defaultOpen'])
  const messages = resolveMessages(
    useContext(ToastMessagesContext),
    () => props.messages,
  )
  const [node, setNode] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const state = createToastState(props, node)
  return (
    <Show when={state.open()}>
      <ToastMessagesContext value={messages}>
        <ToastContext value={state}>
          <ToastSurface {...props} state={state} setNode={setNode} />
        </ToastContext>
      </ToastMessagesContext>
    </Show>
  )
}
function ToastSurface(
  props: ToastRootProps & {
    state: ReturnType<typeof createToastState>
    setNode: (node: HTMLElement | undefined) => void
  },
) {
  const state = props.state
  const announces = useContext(ToastAnnouncesContext)
  if (!isServer) onCleanup(() => props.setNode(undefined))
  const handlers = {
    onPointerEnter(
      event: PointerEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      if (!callHandler(event, props.onPointerEnter)) state.pause('pointer')
    },
    onPointerLeave(
      event: PointerEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      callHandler(event, props.onPointerLeave)
      state.resume('pointer')
    },
    onFocusIn(
      event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      callHandler(event, props.onFocusIn)
      state.pause('focus')
    },
    onFocusOut(
      event: FocusEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      callHandler(event, props.onFocusOut)
      if (
        !(event.relatedTarget instanceof Node) ||
        !event.currentTarget.contains(event.relatedTarget)
      )
        state.resume('focus')
    },
    onKeyDown(
      event: KeyboardEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      if (!callHandler(event, props.onKeyDown) && event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        state.dismiss('escape')
      }
    },
  }
  const attributes = omit(
    props,
    'messages',
    'open',
    'defaultOpen',
    'duration',
    'persistent',
    'onOpenChange',
    'onDismiss',
    'onCloseAutoFocus',
    'priority',
    'state',
    'setNode',
    'ref',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(merge(props, handlers))
  return (
    <div
      data-slot="toast-root"
      {...attributes}
      role={announces ? 'status' : undefined}
      aria-live={announces ? (props.priority ?? 'polite') : undefined}
      aria-atomic={announces ? 'true' : undefined}
      data-ui=""
      class={styledClasses('ui-toast', props.class)}
      ref={[props.setNode, props.ref, events]}
    />
  )
}
export type ToastRegionProps = JSX.HTMLAttributes<HTMLDivElement> & {
  messages?: Partial<ToastMessages>
}
export function ToastRegion(props: ToastRegionProps) {
  const messages = resolveMessages(toastMessages, () => props.messages)
  const attributes = omit(props, 'messages', 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <ToastMessagesContext value={messages}>
      <div
        data-slot="toast-region"
        {...attributes}
        data-ui=""
        role="region"
        aria-label={props['aria-label'] ?? messages.regionLabel}
        class={styledClasses('ui-toast-region', props.class)}
        ref={[props.ref, events]}
      />
    </ToastMessagesContext>
  )
}
export function ToastTitle(props: JSX.HTMLAttributes<HTMLHeadingElement>) {
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <h3
      data-slot="toast-title"
      {...attributes}
      class={styledClasses('ui-toast-title', props.class)}
      ref={[props.ref, events]}
    />
  )
}
export function ToastDescription(
  props: JSX.HTMLAttributes<HTMLParagraphElement>,
) {
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <p
      data-slot="toast-description"
      {...attributes}
      class={styledClasses('ui-toast-description', props.class)}
      ref={[props.ref, events]}
    />
  )
}
export type ToastCloseButtonProps = ButtonProps & {
  messages?: Partial<ToastMessages>
}
export function ToastCloseButton(props: ToastCloseButtonProps) {
  const messages = resolveMessages(
    useContext(ToastMessagesContext),
    () => props.messages,
  )
  const attributes = omit(props, 'messages', 'children')
  const state = useContext(ToastContext)
  if (!state) throw new Error('Use Toast.CloseButton inside Toast.Root')
  const content = createMemo(() => props.children, { lazy: true })
  const close: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    if (!callHandler(event, props.onClick)) state.dismiss('close')
  }
  return (
    <Show
      when={content() != null}
      fallback={
        <IconButton
          data-slot="toast-close-button"
          {...attributes}
          class={styledClasses('ui-toast-close-button', props.class)}
          aria-label={props['aria-label'] || messages.close}
          onClick={close}
        >
          <Icon glyph={iconX} />
        </IconButton>
      }
    >
      <Button
        data-slot="toast-close-button"
        {...attributes}
        aria-label={props['aria-label'] ?? messages.dismissLabel}
        onClick={close}
      >
        {content()}
      </Button>
    </Show>
  )
}
export const Toast = /* @__PURE__ */ Object.assign(ToastRoot, {
  Root: ToastRoot,
  Region: ToastRegion,
  Title: ToastTitle,
  Description: ToastDescription,
  CloseButton: ToastCloseButton,
})

export type ToastId = number
export type ToastTone = 'neutral' | 'success' | 'warning' | 'danger'

export type ToastAction = {
  label: string
  onClick: (event: MouseEvent) => void
}

export type ToastNotification = {
  title: string
  description?: string
  tone?: ToastTone
  action?: ToastAction
  duration?: number
  persistent?: boolean
}

export type Toaster = {
  show: (notification: ToastNotification) => ToastId
  update: (id: ToastId, changes: Partial<ToastNotification>) => void
  dismiss: (id: ToastId) => void
}

export type ToastProviderProps = {
  children?: JSX.Element
  maxVisible?: number
  messages?: Partial<ToastMessages>
}

type ToastEntry = ToastNotification & { id: ToastId }

const ToasterContext = createContext<Toaster>()
const defaultMaxVisible = 3

export function useToaster(): Toaster {
  return useContext(ToasterContext)
}

export function ToastProvider(props: ToastProviderProps) {
  const [entries, setEntries] = createSignal<readonly ToastEntry[]>([], {
    ownedWrite: true,
  })
  let lastId = 0
  let active = !isServer
  if (!isServer) {
    onCleanup(() => {
      active = false
      setEntries([])
    })
  }

  const toaster: Toaster = {
    show(notification) {
      const id = ++lastId
      if (active) setEntries((current) => [...current, { ...notification, id }])
      return id
    },
    update(id, changes) {
      if (active)
        setEntries((current) =>
          current.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  ...changes,
                  id,
                  title: changes.title ?? entry.title,
                }
              : entry,
          ),
        )
    },
    dismiss(id) {
      if (active)
        setEntries((current) => current.filter((entry) => entry.id !== id))
    },
  }

  const visible = createMemo(() => {
    const limit = props.maxVisible ?? defaultMaxVisible
    const count = Number.isFinite(limit)
      ? Math.max(1, Math.floor(limit))
      : defaultMaxVisible
    return entries().slice(0, count)
  })

  return (
    <ToasterContext value={toaster}>
      {props.children}
      <Toast.Region messages={props.messages}>
        <div
          class="sr-only"
          role="status"
          aria-live="polite"
          aria-atomic="false"
          aria-relevant="additions text"
        >
          <For each={visible()} keyed={(entry) => entry.id}>
            {(entry) => (
              <div aria-atomic="true">
                {entry().title}
                {entry().description ? ` ${entry().description}` : ''}
              </div>
            )}
          </For>
        </div>
        <ToastAnnouncesContext value={false}>
          <For each={visible()} keyed={(entry) => entry.id}>
            {(entry) => (
              <ToastItem
                entry={entry()}
                dismiss={() => toaster.dismiss(entry().id)}
              />
            )}
          </For>
        </ToastAnnouncesContext>
      </Toast.Region>
    </ToasterContext>
  )
}

function ToastItem(props: { entry: ToastEntry; dismiss: () => void }) {
  const duration = createMemo(() => props.entry.duration)
  const persistent = createMemo(() => props.entry.persistent)
  return (
    <Toast
      data-tone={props.entry.tone ?? 'neutral'}
      duration={duration()}
      persistent={persistent()}
      onDismiss={props.dismiss}
    >
      <Toast.Title>{props.entry.title}</Toast.Title>
      <Show when={props.entry.description}>
        <Toast.Description>{props.entry.description}</Toast.Description>
      </Show>
      <Show when={props.entry.action}>
        <div class="ui-toast-actions">
          <Button onClick={(event) => props.entry.action?.onClick(event)}>
            {props.entry.action?.label}
          </Button>
        </div>
      </Show>
      <Toast.CloseButton />
    </Toast>
  )
}

export type { ToastDismissReason } from '../internal/controls/toast'
