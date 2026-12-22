import { Show } from 'solid-js'
import { callHandler } from '../internal/events'
import type { ComboboxContextValue } from '../internal/controls/combobox'
import type { JSX } from '@solidjs/web'
import type {
  FocusOutsideEvent,
  PointerDownOutsideEvent,
} from '@solid-primitives/interaction'
import type { useChoiceScope } from './choiceScope'

type ChoiceContentCallbacks<T> = {
  onPointerDownOutside?: (event: PointerDownOutsideEvent) => void
  onFocusOutside?: (event: FocusOutsideEvent) => void
  onKeyDown?: JSX.EventHandlerUnion<T, KeyboardEvent>
  onCloseAutoFocus?: (event: Event) => void
}

/** Give the browser the labels of offscreen rows for intrinsic width sizing. */
export function virtualChoiceLabels(
  context: Pick<ComboboxContextValue, 'isVirtualized' | 'listState'>,
) {
  if (!context.isVirtualized()) return undefined
  const labels = []
  for (const node of context.listState().collection()) {
    if (node.type === 'item')
      labels.push(
        node.textValue.replace(/[\t\n\f\r ]+/g, ' ').replace(/^ | $/g, ''),
      )
  }
  return labels.join('\n') || undefined
}

/** The two choice contents have the same caller-first event composition. */
export function choiceContentHandlers<T>(
  props: ChoiceContentCallbacks<T>,
  scope: Pick<
    ReturnType<typeof useChoiceScope>,
    'outside' | 'tab' | 'closeAutoFocus'
  >,
) {
  return {
    onPointerDownOutside: (event: PointerDownOutsideEvent) => {
      props.onPointerDownOutside?.(event)
      if (!event.defaultPrevented) scope.outside()
    },
    onFocusOutside: (event: FocusOutsideEvent) => {
      props.onFocusOutside?.(event)
      if (!event.defaultPrevented) scope.outside()
    },
    onKeyDown: (
      event: KeyboardEvent & { currentTarget: T; target: Element },
    ) => {
      callHandler(event, props.onKeyDown)
      scope.tab(event)
    },
    onCloseAutoFocus: (event: Event) => {
      scope.closeAutoFocus(event, props.onCloseAutoFocus)
    },
  }
}

/** Called in the existing content owner; does not add a root or provider. */
export function choiceContentSlots(
  props: { status?: JSX.Element; footer?: JSX.Element },
  family: 'select' | 'combobox',
) {
  return (
    <>
      <Show when={props.status}>
        {(status) => (
          <div
            data-slot={`${family}-status`}
            class="choice-status"
            role="status"
          >
            {status()}
          </div>
        )}
      </Show>
      <Show when={props.footer}>
        {(footer) => (
          <div data-slot={`${family}-footer`} class="choice-footer">
            {footer()}
          </div>
        )}
      </Show>
    </>
  )
}
