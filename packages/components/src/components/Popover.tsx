import { createSignal, omit, untrack } from 'solid-js'
import { createPopupSpacing } from '../internal/popupSpacing'
import type { LocalePreferences } from '../internal/locale'
import { withSlot } from '../internal/withSlot'
import {
  inspectComposition,
  warnMixedControlProps,
} from '../internal/controlDiagnostics'
import { styledClasses, type ClassValue } from '../internal/classes'
import { buttonAttributes } from '../internal/buttonPresentation'
import type { ButtonAppearanceProps } from '../internal/buttonPresentation'
import * as Core from '../internal/controls/popover'
import { usePopupScope } from './popupScope'
import { popupPortalFrame, popupRoot } from './popupPresentation'
import type { Component } from 'solid-js'
import type { ValidComponent } from '@solidjs/web'
import type { PolymorphicProps } from '../vendor/kobalte/core/src/polymorphic'

export type PopoverRootProps = Core.PopoverRootProps & LocalePreferences
export function PopoverRoot(props: PopoverRootProps) {
  warnMixedControlProps('Popover', props, ['open', 'defaultOpen'])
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
    'popover',
    () => props.anchorRef?.(),
    props,
  )
}
export type PopoverTriggerProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.PopoverTriggerProps<T> & ButtonAppearanceProps
export function PopoverTrigger<T extends ValidComponent = 'button'>(
  props: PolymorphicProps<T, PopoverTriggerProps<T>>,
) {
  const attributes = buttonAttributes(props) as typeof props
  const Primitive = Core.Trigger as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot="popover-trigger"
      {...attributes}
      data-ui=""
      dir={props.dir ?? scope.reading.preferredDir()}
      ref={[scope.setTrigger, untrack(() => props.ref)]}
    />
  )
}
export type PopoverContentProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.PopoverContentProps<T> & { class?: ClassValue }
export function PopoverContent<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, PopoverContentProps<T>>,
) {
  const Primitive = Core.Content as Component<typeof props>
  const { reading } = usePopupScope()
  const composition = inspectComposition('Popover', { title: 'Popover.Title' })
  return (
    <Primitive
      data-slot="popover-content"
      {...props}
      data-ui=""
      dir={props.dir ?? reading.dir()}
      lang={props.lang ?? reading.locale()}
      class={styledClasses('ui-popover', props.class)}
      ref={[untrack(() => props.ref), composition]}
    />
  )
}
export type PopoverCloseButtonProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.PopoverCloseButtonProps<T> & ButtonAppearanceProps
export function PopoverCloseButton<T extends ValidComponent = 'button'>(
  props: PolymorphicProps<T, PopoverCloseButtonProps<T>>,
) {
  const attributes = buttonAttributes(props) as typeof props
  const Primitive = Core.CloseButton as Component<typeof props>
  return (
    <Primitive data-slot="popover-close-button" {...attributes} data-ui="" />
  )
}
export type PopoverTitleProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.PopoverTitleProps<T> & { class?: ClassValue }
export function PopoverTitle<T extends ValidComponent = 'h2'>(
  props: PolymorphicProps<T, PopoverTitleProps<T>>,
) {
  const Primitive = Core.Title as Component<typeof props>
  return (
    <Primitive
      data-slot="popover-title"
      {...props}
      data-ui=""
      class={styledClasses('ui-popup-title', props.class)}
    />
  )
}
export type PopoverDescriptionProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.PopoverDescriptionProps<T> & { class?: ClassValue }
export function PopoverDescription<T extends ValidComponent = 'p'>(
  props: PolymorphicProps<T, PopoverDescriptionProps<T>>,
) {
  const Primitive = Core.Description as Component<typeof props>
  return (
    <Primitive
      data-slot="popover-description"
      {...props}
      data-ui=""
      class={styledClasses('ui-popup-description', props.class)}
    />
  )
}
export type PopoverPortalProps = Core.PopoverPortalProps
export function PopoverPortal(props: PopoverPortalProps) {
  const scope = usePopupScope()
  return (
    <Core.Portal {...props} mount={props.mount ?? scope.mount()}>
      {popupPortalFrame(props, scope.family)}
    </Core.Portal>
  )
}
export const Popover = /* @__PURE__ */ Object.assign(PopoverRoot, {
  // Refresh proxies hide function keys. Copy named parts without enumerating them.
  Anchor: /* @__PURE__ */ withSlot(Core.Anchor, 'popover-anchor'),
  Arrow: /* @__PURE__ */ withSlot(Core.Arrow, 'popover-arrow'),
  Root: PopoverRoot,
  Portal: PopoverPortal,
  Trigger: PopoverTrigger,
  Content: PopoverContent,
  CloseButton: PopoverCloseButton,
  Title: PopoverTitle,
  Description: PopoverDescription,
})
// Explicit compatibility exports retain the previously available primitive types.
export type {
  PopoverAnchorCommonProps,
  PopoverAnchorOptions,
  PopoverAnchorProps,
  PopoverAnchorRenderProps,
  PopoverArrowCommonProps,
  PopoverArrowOptions,
  PopoverArrowProps,
  PopoverArrowRenderProps,
  PopoverCloseButtonCommonProps,
  PopoverCloseButtonOptions,
  PopoverCloseButtonRenderProps,
  PopoverContentCommonProps,
  PopoverContentOptions,
  PopoverContentRenderProps,
  PopoverDescriptionCommonProps,
  PopoverDescriptionOptions,
  PopoverDescriptionRenderProps,
  PopoverRootOptions,
  PopoverTitleCommonProps,
  PopoverTitleOptions,
  PopoverTitleRenderProps,
  PopoverTriggerCommonProps,
  PopoverTriggerOptions,
  PopoverTriggerRenderProps,
  Anchor,
  Arrow,
  CloseButton,
  Content,
  Description,
  Portal,
  Root,
  Title,
  Trigger,
  PopoverContextValue,
  usePopoverContext,
} from '../internal/controls/popover'
