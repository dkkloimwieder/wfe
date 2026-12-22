import { createSignal, omit, untrack } from 'solid-js'
import { createPopupSpacing } from '../internal/popupSpacing'
import type { LocalePreferences } from '../internal/locale'
import { withSlot } from '../internal/withSlot'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import { Icon } from './Icon'
import { PopupCaret } from './PopupCaret'
import { styledClasses, type ClassValue } from '../internal/classes'
import { buttonAttributes } from '../internal/buttonPresentation'
import type { ButtonAppearanceProps } from '../internal/buttonPresentation'
import * as Core from '../internal/controls/dropdown-menu'
import { usePopupScope } from './popupScope'
import { PopupRowLabel, popupPortalFrame, popupRoot } from './popupPresentation'
import type { Component } from 'solid-js'
import type { ValidComponent } from '@solidjs/web'
import type { PolymorphicProps } from '../vendor/kobalte/core/src/polymorphic'

export type DropdownMenuRootProps = Core.DropdownMenuRootProps &
  LocalePreferences
export function DropdownMenuRoot(props: DropdownMenuRootProps) {
  warnMixedControlProps('DropdownMenu', props, ['open', 'defaultOpen'])
  const attributes = omit(props, 'dir', 'locale')
  const Primitive = Core.Root
  const [expanded, setExpanded] = createSignal(
    untrack(() => props.defaultOpen ?? false),
  )
  return popupRoot(
    (scope) => {
      const spacing = createPopupSpacing(() =>
        (props.open ?? expanded()) ? scope.reading.anchor() : undefined,
      )
      return (
        <Primitive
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
    'dropdown-menu',
    undefined,
    props,
  )
}
export type DropdownMenuTriggerProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuTriggerProps<T> & ButtonAppearanceProps
export function DropdownMenuTrigger<T extends ValidComponent = 'button'>(
  props: PolymorphicProps<T, DropdownMenuTriggerProps<T>>,
) {
  const attributes = buttonAttributes(props) as typeof props
  const Primitive = Core.Trigger as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-trigger`}
      {...attributes}
      data-ui=""
      dir={props.dir ?? scope.reading.preferredDir()}
      ref={[scope.setTrigger, untrack(() => props.ref)]}
    >
      {props.children}
      <PopupCaret automatic />
    </Primitive>
  )
}
export type DropdownMenuContentProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuContentProps<T> & { class?: ClassValue }
export function DropdownMenuContent<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuContentProps<T>>,
) {
  const Primitive = Core.Content as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-content`}
      {...props}
      data-ui=""
      dir={props.dir ?? scope.reading.dir()}
      lang={props.lang ?? scope.reading.locale()}
      class={styledClasses('ui-menu', props.class)}
    />
  )
}
export type DropdownMenuSubContentProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuSubContentProps<T> & { class?: ClassValue }
export function DropdownMenuSubContent<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuSubContentProps<T>>,
) {
  const Primitive = Core.SubContent as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-sub-content`}
      {...props}
      data-ui=""
      dir={props.dir ?? scope.reading.dir()}
      lang={props.lang ?? scope.reading.locale()}
      class={styledClasses('ui-menu', props.class)}
    />
  )
}
export type DropdownMenuItemProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuItemProps<T> & { class?: ClassValue }
export function DropdownMenuItem<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuItemProps<T>>,
) {
  const Primitive = Core.Item as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-item`}
      {...props}
      data-ui=""
      class={styledClasses('ui-menu-item', props.class)}
    >
      <PopupRowLabel>{props.children}</PopupRowLabel>
    </Primitive>
  )
}
export type DropdownMenuCheckboxItemProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuCheckboxItemProps<T> & { class?: ClassValue }
export function DropdownMenuCheckboxItem<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuCheckboxItemProps<T>>,
) {
  const Primitive = Core.CheckboxItem as Component<typeof props>
  const scope = usePopupScope()
  const name = scope.family === 'context-menu' ? 'ContextMenu' : 'DropdownMenu'
  warnMixedControlProps(`${name}.CheckboxItem`, props, [
    'checked',
    'defaultChecked',
  ])
  return (
    <Primitive
      data-slot={`${scope.family}-checkbox-item`}
      {...props}
      data-ui=""
      class={styledClasses('ui-menu-item', props.class)}
    >
      <PopupRowLabel>{props.children}</PopupRowLabel>
    </Primitive>
  )
}
export type DropdownMenuRadioItemProps<
  TValue = string,
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuRadioItemProps<T, TValue> & { class?: ClassValue }
export function DropdownMenuRadioItem<
  TValue = string,
  T extends ValidComponent = 'div',
>(props: PolymorphicProps<T, DropdownMenuRadioItemProps<TValue, T>>) {
  const Primitive = Core.RadioItem as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-radio-item`}
      {...props}
      data-ui=""
      class={styledClasses('ui-menu-item', props.class)}
    >
      <PopupRowLabel>{props.children}</PopupRowLabel>
    </Primitive>
  )
}
export type DropdownMenuSubTriggerProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuSubTriggerProps<T> & { class?: ClassValue }
export function DropdownMenuSubTrigger<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuSubTriggerProps<T>>,
) {
  const Primitive = Core.SubTrigger as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-sub-trigger`}
      {...props}
      data-ui=""
      class={styledClasses('ui-menu-item', props.class)}
    >
      <PopupRowLabel>{props.children}</PopupRowLabel>
    </Primitive>
  )
}
export type DropdownMenuGroupLabelProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuGroupLabelProps<T> & { class?: ClassValue }
export function DropdownMenuGroupLabel<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuGroupLabelProps<T>>,
) {
  const Primitive = Core.GroupLabel as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-group-label`}
      {...props}
      data-ui=""
      class={styledClasses('ui-menu-label', props.class)}
    />
  )
}
export type DropdownMenuItemDescriptionProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuItemDescriptionProps<T> & { class?: ClassValue }
export function DropdownMenuItemDescription<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuItemDescriptionProps<T>>,
) {
  const Primitive = Core.ItemDescription as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-item-description`}
      {...props}
      data-ui=""
      class={styledClasses('ui-popup-description', props.class)}
    />
  )
}
export type DropdownMenuSeparatorProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuSeparatorProps<T> & { class?: ClassValue }
export function DropdownMenuSeparator<T extends ValidComponent = 'hr'>(
  props: PolymorphicProps<T, DropdownMenuSeparatorProps<T>>,
) {
  const Primitive = Core.Separator as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-separator`}
      {...props}
      data-ui=""
      class={styledClasses('ui-menu-separator', props.class)}
    />
  )
}
export type DropdownMenuPortalProps = Core.DropdownMenuPortalProps
export function DropdownMenuPortal(props: DropdownMenuPortalProps) {
  const Primitive = Core.Portal
  const scope = usePopupScope()
  return (
    <Primitive {...props} mount={props.mount ?? scope.mount()}>
      {popupPortalFrame(props, scope.family)}
    </Primitive>
  )
}
export type DropdownMenuIconProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.DropdownMenuIconProps<T> & { class?: ClassValue }
export function DropdownMenuIcon<T extends ValidComponent = 'span'>(
  props: PolymorphicProps<T, DropdownMenuIconProps<T>>,
) {
  const Primitive = Core.Icon as Component<typeof props>
  const scope = usePopupScope()
  return (
    <Primitive
      data-slot={`${scope.family}-icon`}
      {...props}
      class={styledClasses('ui-choice-icon', props.class)}
    >
      <PopupCaret>{props.children ?? <Icon name="chevron-down" />}</PopupCaret>
    </Primitive>
  )
}

export const DropdownMenuArrow = /* @__PURE__ */ withSlot(
  Core.Arrow,
  () => `${usePopupScope().family}-arrow`,
)
export const DropdownMenuGroup = /* @__PURE__ */ withSlot(
  Core.Group,
  () => `${usePopupScope().family}-group`,
)
export const DropdownMenuItemIndicator = /* @__PURE__ */ withSlot(
  Core.ItemIndicator,
  () => `${usePopupScope().family}-item-indicator`,
)
export const DropdownMenuItemLabel = /* @__PURE__ */ withSlot(
  Core.ItemLabel,
  () => `${usePopupScope().family}-item-label`,
)
export const DropdownMenuRadioGroup = /* @__PURE__ */ withSlot(
  Core.RadioGroup,
  () => `${usePopupScope().family}-radio-group`,
)
export const DropdownMenuSub = Core.Sub

export const DropdownMenu = /* @__PURE__ */ Object.assign(DropdownMenuRoot, {
  // Refresh proxies hide function keys. Copy named parts without enumerating them.
  Arrow: DropdownMenuArrow,
  Group: DropdownMenuGroup,
  Icon: DropdownMenuIcon,
  ItemIndicator: DropdownMenuItemIndicator,
  ItemLabel: DropdownMenuItemLabel,
  RadioGroup: DropdownMenuRadioGroup,
  Sub: DropdownMenuSub,
  Root: DropdownMenuRoot,
  Portal: DropdownMenuPortal,
  Trigger: DropdownMenuTrigger,
  Content: DropdownMenuContent,
  SubContent: DropdownMenuSubContent,
  Item: DropdownMenuItem,
  CheckboxItem: DropdownMenuCheckboxItem,
  RadioItem: DropdownMenuRadioItem,
  SubTrigger: DropdownMenuSubTrigger,
  GroupLabel: DropdownMenuGroupLabel,
  ItemDescription: DropdownMenuItemDescription,
  Separator: DropdownMenuSeparator,
})
// Explicit compatibility exports retain the previously available primitive types.
export type {
  DropdownMenuArrowCommonProps,
  DropdownMenuArrowOptions,
  DropdownMenuArrowProps,
  DropdownMenuArrowRenderProps,
  DropdownMenuCheckboxItemCommonProps,
  DropdownMenuCheckboxItemOptions,
  DropdownMenuCheckboxItemRenderProps,
  DropdownMenuContentCommonProps,
  DropdownMenuContentOptions,
  DropdownMenuContentRenderProps,
  DropdownMenuGroupCommonProps,
  DropdownMenuGroupLabelCommonProps,
  DropdownMenuGroupLabelOptions,
  DropdownMenuGroupLabelRenderProps,
  DropdownMenuGroupOptions,
  DropdownMenuGroupProps,
  DropdownMenuGroupRenderProps,
  DropdownMenuIconCommonProps,
  DropdownMenuIconOptions,
  DropdownMenuIconRenderProps,
  DropdownMenuItemCommonProps,
  DropdownMenuItemDescriptionCommonProps,
  DropdownMenuItemDescriptionOptions,
  DropdownMenuItemDescriptionRenderProps,
  DropdownMenuItemIndicatorCommonProps,
  DropdownMenuItemIndicatorOptions,
  DropdownMenuItemIndicatorProps,
  DropdownMenuItemIndicatorRenderProps,
  DropdownMenuItemLabelCommonProps,
  DropdownMenuItemLabelOptions,
  DropdownMenuItemLabelProps,
  DropdownMenuItemLabelRenderProps,
  DropdownMenuItemOptions,
  DropdownMenuItemRenderProps,
  DropdownMenuRadioGroupCommonProps,
  DropdownMenuRadioGroupOptions,
  DropdownMenuRadioGroupProps,
  DropdownMenuRadioGroupRenderProps,
  DropdownMenuRadioItemCommonProps,
  DropdownMenuRadioItemOptions,
  DropdownMenuRadioItemPRenderrops,
  DropdownMenuRootOptions,
  DropdownMenuSeparatorCommonProps,
  DropdownMenuSeparatorOptions,
  DropdownMenuSeparatorRenderProps,
  DropdownMenuSubContentCommonProps,
  DropdownMenuSubContentOptions,
  DropdownMenuSubContentRenderProps,
  DropdownMenuSubOptions,
  DropdownMenuSubProps,
  DropdownMenuSubTriggerCommonProps,
  DropdownMenuSubTriggerOptions,
  DropdownMenuSubTriggerRenderProps,
  DropdownMenuTriggerCommonProps,
  DropdownMenuTriggerOptions,
  DropdownMenuTriggerRenderProps,
  Arrow,
  CheckboxItem,
  Content,
  Group,
  GroupLabel,
  Icon,
  Item,
  ItemDescription,
  ItemIndicator,
  ItemLabel,
  Portal,
  RadioGroup,
  RadioItem,
  Root,
  Separator,
  Sub,
  SubContent,
  SubTrigger,
  Trigger,
} from '../internal/controls/dropdown-menu'
