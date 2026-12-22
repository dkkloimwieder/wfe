import { getFocusableTreeWalker } from '@solid-primitives/focus'
import {
  createEffect,
  createSignal,
  merge,
  omit,
  onCleanup,
  onFlush,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styledClasses } from '../internal/classes'
import { createPopupFocusRecovery } from '../internal/controls/popupFocusRecovery'
import * as PopoverCore from '../internal/controls/popover'
import { pointerInTooltipSafeArea } from '../internal/controls/tooltip'
import {
  callHandler,
  nativeEventProps,
  ownedElementEvents,
} from '../internal/events'
import { ownsFocus } from '../internal/ownedFocus'
import { nativeEvents } from '../utils/nativeEvents'
import { DismissableLayer } from '../vendor/kobalte/core/src/dismissable-layer'
import { Popper, usePopperContext } from '../vendor/kobalte/core/src/popper'
import type { LocalePreferences } from '../internal/locale'
import { popupPortalFrame, popupRoot } from './popupPresentation'
import { usePopupScope } from './popupScope'

export type HoverCardProps = LocalePreferences &
  Pick<PopoverCore.PopoverRootProps, 'open' | 'defaultOpen' | 'placement'> & {
    href: string
    children: JSX.Element
    content: JSX.Element
    label: string
    openDelay?: number
    onOpenChange?: (open: boolean) => void | boolean
    triggerProps?: Omit<
      JSX.AnchorHTMLAttributes<HTMLAnchorElement>,
      'href' | 'children'
    >
  }

/** A native link with an interactive preview on hover and keyboard focus. */
export function HoverCard(props: HoverCardProps) {
  return <HoverPreview {...props} />
}

export type PreviewGroup = {
  inTransit?: (event: PointerEvent) => boolean
}

type PreviewProps = Omit<HoverCardProps, 'href' | 'children'> & {
  href?: string
  children?: JSX.Element
  button?: JSX.ButtonHTMLAttributes<HTMLButtonElement>
  corner?: Pick<
    PopoverCore.PopoverRootProps,
    'getAnchorRect' | 'shift' | 'flip' | 'gutter' | 'overflowPadding'
  >
  group?: PreviewGroup
}

/** Internal button variant for controls that also have a primary action. */
export function HoverPreview(props: PreviewProps) {
  const [local, setLocal] = createSignal(
    untrack(() => props.defaultOpen ?? false),
  )
  const opened = () => props.open ?? local()
  function request(next: boolean) {
    if (next === opened()) return
    if (props.onOpenChange?.(next) !== false && props.open === undefined)
      setLocal(next)
  }
  return popupRoot(
    () => (
      <PopoverCore.Root
        open={opened()}
        onOpenChange={request}
        placement={props.placement ?? 'bottom-start'}
        {...props.corner}
        fitViewport
      >
        <HoverCardParts {...props} request={request} />
      </PopoverCore.Root>
    ),
    'popover',
    undefined,
    props,
  )
}

type PartProps = PreviewProps & { request: (open: boolean) => void }
type AnchorEvent<E extends Event> = E & {
  currentTarget: HTMLAnchorElement
  target: Element
}

function HoverCardParts(props: PartProps) {
  const scope = usePopupScope()
  const popover = PopoverCore.usePopoverContext()
  const popper = usePopperContext()
  const id = popover.generateId('content')
  const [content, setContent] = createSignal<HTMLElement | undefined>(
    undefined,
    { ownedWrite: true },
  )
  let openTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  let hovering = false
  let pointerFocus = false
  let keyboardFocus = false
  let restoreOnEscape = false
  let recoveringFocus = false
  let crossing = false

  function cancelOpen() {
    clearTimeout(openTimer)
    openTimer = undefined
  }
  function cancelClose() {
    clearTimeout(closeTimer)
    closeTimer = undefined
  }
  function close() {
    hovering = false
    cancelOpen()
    cancelClose()
    props.request(false)
  }
  onCleanup(() => {
    cancelOpen()
    cancelClose()
  })

  function inside(target: EventTarget | null) {
    const trigger = popover.triggerRef()
    const Node = trigger?.ownerDocument.defaultView?.Node
    return (
      Node &&
      target instanceof Node &&
      (ownsFocus(trigger, target) || ownsFocus(content(), target))
    )
  }
  function hover(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    // Crossing another trigger en route to an open preview must not replace it.
    crossing = !popover.isOpen() && !!props.group?.inTransit?.(event)
    if (crossing) return
    hovering = true
    cancelClose()
    if (popover.isOpen() || openTimer !== undefined) return
    const delay = props.openDelay ?? 700
    if (delay <= 0) props.request(true)
    else
      openTimer = setTimeout(
        () =>
          untrack(() => {
            openTimer = undefined
            if (hovering) props.request(true)
          }),
        delay,
      )
  }
  function inTransit(event: PointerEvent) {
    const trigger = popover.triggerRef()
    const card = content()
    return (
      !!trigger &&
      !!card &&
      pointerInTooltipSafeArea(
        event,
        popper.currentPlacement(),
        trigger,
        card,
        !!props.corner,
      )
    )
  }
  function hoverOutside(event: PointerEvent, target: EventTarget | null) {
    if (event.pointerType === 'touch' || !hovering) return
    if (inside(target) || inTransit(event)) {
      cancelClose()
      return
    }
    const trigger = popover.triggerRef()
    const card = content()
    const active = trigger?.ownerDocument.activeElement
    if (keyboardFocus || (card && ownsFocus(card, active))) return
    if (!popover.isOpen()) {
      hovering = false
      cancelOpen()
    } else if (closeTimer === undefined) {
      closeTimer = setTimeout(() => untrack(close), 300)
    }
  }
  createEffect(
    () => popover.isOpen() && popover.triggerRef(),
    (trigger) => {
      if (!trigger) return
      const group = props.group
      if (group) group.inTransit = inTransit
      const document = trigger.ownerDocument
      const move = (event: PointerEvent) =>
        untrack(() => hoverOutside(event, event.target))
      document.addEventListener('pointermove', move, true)
      return () => {
        if (group?.inTransit === inTransit) delete group.inTransit
        document.removeEventListener('pointermove', move, true)
      }
    },
  )

  function blur(event: FocusEvent) {
    if (!inside(event.relatedTarget)) {
      keyboardFocus = false
      restoreOnEscape = false
      close()
    }
  }
  createPopupFocusRecovery({
    element: content,
    trigger: popover.triggerRef,
    open: popover.isOpen,
    modal: () => false,
    triggerOnly: true,
    onClose: () => (event) => {
      if (!restoreOnEscape) {
        event.preventDefault()
        return
      }
      restoreOnEscape = false
      recoveringFocus = true
      queueMicrotask(() => {
        recoveringFocus = false
      })
    },
  })

  function moveFocus(event: KeyboardEvent, fromTrigger: boolean) {
    const card = content()
    const trigger = popover.triggerRef()
    if (
      event.defaultPrevented ||
      event.key !== 'Tab' ||
      !card ||
      !trigger ||
      (fromTrigger && event.shiftKey)
    )
      return
    const document = trigger.ownerDocument
    const walker = getFocusableTreeWalker(card, { tabbable: true })
    const active = document.activeElement
    if (!fromTrigger && active && card.contains(active))
      walker.currentNode = active
    const nextInside = event.shiftKey
      ? walker.previousNode()
      : walker.nextNode()
    // Native Tab order applies within the preview.
    if (!fromTrigger && nextInside) return
    let target: HTMLElement | null
    if (fromTrigger) target = (nextInside as HTMLElement | null) ?? card
    else if (event.shiftKey) target = trigger
    else {
      const outside = getFocusableTreeWalker(document.body, {
        tabbable: true,
        accept: (node) => !card.contains(node),
      })
      outside.currentNode = trigger
      target = outside.nextNode() as HTMLElement | null
    }
    if (target) {
      event.preventDefault()
      target.focus({ preventScroll: true })
    }
  }

  const button = untrack(() => props.button)
  const triggerProps = merge(() => props.triggerProps ?? {})
  const triggerEvents = ownedElementEvents(
    merge(triggerProps, {
      onPointerEnter(event: AnchorEvent<PointerEvent>) {
        if (!callHandler(event, triggerProps.onPointerEnter)) hover(event)
      },
      onPointerMove(event: AnchorEvent<PointerEvent>) {
        if (!callHandler(event, triggerProps.onPointerMove) && crossing)
          hover(event)
      },
      onPointerLeave(event: AnchorEvent<PointerEvent>) {
        callHandler(event, triggerProps.onPointerLeave)
        hoverOutside(event, event.relatedTarget)
      },
      onPointerDown(event: AnchorEvent<PointerEvent>) {
        callHandler(event, triggerProps.onPointerDown)
        pointerFocus = !event.defaultPrevented
      },
      onFocus(event: AnchorEvent<FocusEvent>) {
        const prevented = callHandler(event, triggerProps.onFocus)
        if (prevented || pointerFocus || recoveringFocus) return
        keyboardFocus = true
        cancelOpen()
        cancelClose()
        props.request(true)
      },
      onBlur(event: AnchorEvent<FocusEvent>) {
        callHandler(event, triggerProps.onBlur)
        pointerFocus = false
        blur(event)
      },
      onKeyDown(event: AnchorEvent<KeyboardEvent>) {
        callHandler(event, triggerProps.onKeyDown)
        moveFocus(event, true)
      },
    }),
  )

  return (
    <>
      {button ? (
        <button
          {...omit(button, 'ref', 'children', 'onClick')}
          aria-haspopup="dialog"
          aria-expanded={popover.isOpen() ? 'true' : 'false'}
          aria-controls={popover.isOpen() ? id : undefined}
          ref={[
            popover.setTriggerRef,
            scope.setTrigger,
            triggerEvents,
            untrack(() => button.ref),
          ]}
          onClick={(event) => {
            if (callHandler(event, button.onClick)) return
            cancelOpen()
            cancelClose()
            props.request(true)
          }}
        >
          {button.children}
        </button>
      ) : (
        <a
          {...omit(triggerProps, 'class', 'ref', ...nativeEventProps)}
          data-ui=""
          data-slot="hover-card-trigger"
          class={styledClasses('ui-hover-card-link', triggerProps.class)}
          href={props.href}
          dir={triggerProps.dir ?? scope.reading.preferredDir()}
          aria-haspopup="dialog"
          aria-expanded={popover.isOpen() ? 'true' : 'false'}
          aria-controls={popover.isOpen() ? id : undefined}
          ref={[
            popover.setTriggerRef,
            scope.setTrigger,
            triggerEvents,
            untrack(() => triggerProps.ref),
          ]}
        >
          {props.children}
        </a>
      )}
      <PopoverCore.Portal mount={scope.mount()}>
        {popupPortalFrame(
          {
            get children() {
              return (
                <HoverCardSurface
                  id={id}
                  reading={scope.reading}
                  label={props.label}
                  content={props.content}
                  setContent={setContent}
                  hover={hover}
                  leave={(event) => hoverOutside(event, event.relatedTarget)}
                  blur={blur}
                  tab={(event) => moveFocus(event, false)}
                  close={close}
                  escape={(event) => {
                    event.preventDefault()
                    restoreOnEscape = Boolean(ownsFocus(content()))
                    close()
                    onFlush(() => {
                      if (popover.isOpen()) restoreOnEscape = false
                    })
                  }}
                />
              )
            },
          },
          scope.family,
        )}
      </PopoverCore.Portal>
    </>
  )
}

function HoverCardSurface(props: {
  reading: ReturnType<typeof usePopupScope>['reading']
  id: string
  label: string
  content: JSX.Element
  setContent: (node: HTMLElement | undefined) => void
  hover: (event: PointerEvent) => void
  leave: (event: PointerEvent) => void
  blur: (event: FocusEvent) => void
  tab: (event: KeyboardEvent) => void
  close: () => void
  escape: (event: KeyboardEvent) => void
}) {
  const popover = PopoverCore.usePopoverContext()
  const events = nativeEvents<HTMLDivElement>({
    pointerenter: (event) => untrack(() => props.hover(event)),
    pointerleave: (event) => untrack(() => props.leave(event)),
    focusout: (event) => untrack(() => props.blur(event)),
    keydown: (event) => untrack(() => props.tab(event)),
  })
  onCleanup(() => {
    props.setContent(undefined)
  })
  return (
    <Popper.Positioner>
      <DismissableLayer
        data-ui=""
        data-slot="hover-card-content"
        dir={props.reading.dir()}
        lang={props.reading.locale()}
        id={props.id}
        role="dialog"
        tabindex={-1}
        aria-label={props.label}
        class="ui-popover"
        enabled={popover.isOpen()}
        excludedElements={[popover.triggerRef]}
        onFocusOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={props.escape}
        onDismiss={props.close}
        ref={[popover.setContentRef, props.setContent, events]}
      >
        {props.content}
      </DismissableLayer>
    </Popper.Positioner>
  )
}
