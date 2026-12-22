import { createSignal, omit, untrack } from 'solid-js'
import { createPopupSpacing } from '../internal/popupSpacing'
import type { LocalePreferences } from '../internal/locale'
import { withSlot } from '../internal/withSlot'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import { styledClasses, type ClassValue } from '../internal/classes'
import { buttonAttributes } from '../internal/buttonPresentation'
import type { ButtonAppearanceProps } from '../internal/buttonPresentation'
import * as Core from '../internal/controls/tooltip'
import { usePopupScope } from './popupScope'
import { popupPortalFrame, popupRoot } from './popupPresentation'
import type { Component } from 'solid-js'
import type { ValidComponent } from '@solidjs/web'
import type { PolymorphicProps } from '../vendor/kobalte/core/src/polymorphic'

export type TooltipRootProps = Core.TooltipRootProps & LocalePreferences
export function TooltipRoot(props: TooltipRootProps) {
  warnMixedControlProps('Tooltip', props, ['open', 'defaultOpen'])
  const attributes = omit(props, 'dir', 'locale')
  const [expanded, setExpanded] = createSignal(
    untrack(() => props.defaultOpen ?? false),
  )
  return popupRoot(
    (scope) => {
      const spacing = createPopupSpacing(() =>
        (props.open ?? expanded()) ? scope.reading.anchor() : undefined,
      )
      return (
        <Core.Root
          {...attributes}
          gutter={props.gutter ?? spacing()?.gap}
          overflowPadding={props.overflowPadding ?? spacing()?.inset}
          onOpenChange={(open) => {
            setExpanded(open)
            props.onOpenChange?.(open)
          }}
        />
      )
    },
    'tooltip',
    undefined,
    props,
  )
}
export type TooltipTriggerProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.TooltipTriggerProps<T> & ButtonAppearanceProps
export function TooltipTrigger<T extends ValidComponent = 'button'>(
  props: PolymorphicProps<T, TooltipTriggerProps<T>>,
) {
  const attributes = buttonAttributes(props) as typeof props
  const Primitive = Core.Trigger as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot="tooltip-trigger"
      {...attributes}
      type={
        props.type ??
        (props.as == null || props.as === 'button' ? 'button' : undefined)
      }
      data-ui=""
      dir={props.dir ?? scope.reading.preferredDir()}
      ref={[scope.setTrigger, untrack(() => props.ref)]}
    />
  )
}
export type TooltipContentProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.TooltipContentProps<T> & { class?: ClassValue }
export function TooltipContent<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, TooltipContentProps<T>>,
) {
  const scope = usePopupScope()
  const Primitive = Core.Content as Component<typeof props>
  return (
    <Primitive
      data-slot="tooltip-content"
      {...props}
      data-ui=""
      dir={props.dir ?? scope.reading.dir()}
      lang={props.lang ?? scope.reading.locale()}
      class={styledClasses('ui-tooltip', props.class)}
    />
  )
}
export type TooltipPortalProps = Core.TooltipPortalProps
export function TooltipPortal(props: TooltipPortalProps) {
  const scope = usePopupScope()
  return (
    <Core.Portal {...props} mount={props.mount ?? scope.mount()}>
      {popupPortalFrame(props, scope.family)}
    </Core.Portal>
  )
}
export const Tooltip = /* @__PURE__ */ Object.assign(TooltipRoot, {
  // Refresh proxies hide function keys. Copy named parts without enumerating them.
  Arrow: /* @__PURE__ */ withSlot(Core.Arrow, 'tooltip-arrow'),
  Root: TooltipRoot,
  Portal: TooltipPortal,
  Trigger: TooltipTrigger,
  Content: TooltipContent,
})
// Explicit compatibility exports retain the previously available primitive types.
export type {
  TooltipArrowCommonProps,
  TooltipArrowOptions,
  TooltipArrowProps,
  TooltipArrowRenderProps,
  TooltipContentCommonProps,
  TooltipContentOptions,
  TooltipContentRenderProps,
  TooltipRootOptions,
  TooltipTriggerCommonProps,
  TooltipTriggerOptions,
  TooltipTriggerRenderProps,
  Arrow,
  Content,
  Portal,
  Root,
  Trigger,
  TooltipContextValue,
  useTooltipContext,
} from '../internal/controls/tooltip'
