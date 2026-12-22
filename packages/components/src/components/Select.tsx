import { PopupRowLabel } from './popupPresentation'
import { LocaleContext } from '../internal/locale'
import { withSlot } from '../internal/withSlot'
import {
  inspectComposition,
  warnMixedControlProps,
} from '../internal/controlDiagnostics'
import {
  choiceContentHandlers,
  choiceContentSlots,
  virtualChoiceLabels,
} from './choiceContent'
import { renderCompoundFieldRoot } from '../internal/fieldRendering'
import { HiddenChoiceSelect } from '../internal/HiddenChoiceSelect'
import {
  createCompoundField,
  createCompoundFieldTarget,
} from '../internal/compoundField'
import type {
  CompoundFieldProps,
  WithValueChange,
} from '../internal/compoundField'
import {
  CompoundControl,
  type ControlDecorationProps,
} from '../internal/controlDecoration'
import type { IconDefinition } from '../icons/types'
import { Icon } from './Icon'
import { PopupCaret } from './PopupCaret'
import { styledClasses, type ClassValue } from '../internal/classes'
import { FieldContext } from '../internal/fieldContext'
import * as Core from '../internal/controls/select'
import { Show, createUniqueId, omit, untrack, useContext } from 'solid-js'
import {
  ChoiceScope,
  createChoiceScope,
  defaultChoicePlacement,
  useChoiceScope,
} from './choiceScope'
import type { Component } from 'solid-js'
import type { JSX, ValidComponent } from '@solidjs/web'
import type {
  ElementOf,
  PolymorphicProps,
} from '../vendor/kobalte/core/src/polymorphic'

export type SelectRootProps<
  Option,
  OptGroup = never,
  T extends ValidComponent | HTMLElement = HTMLElement,
> = WithValueChange<Core.SelectRootProps<Option, OptGroup, T>> &
  CompoundFieldProps & { class?: ClassValue; locale?: string }
export function SelectRoot<
  Option,
  OptGroup = never,
  T extends ValidComponent = 'div',
>(props: PolymorphicProps<T, SelectRootProps<Option, OptGroup, T>>) {
  warnMixedControlProps(
    'Select',
    props,
    ['value', 'defaultValue'],
    ['open', 'defaultOpen'],
  )
  const composition = inspectComposition('Select', {
    parts: [['select-trigger', 'Select.Trigger']],
    name: {
      slot: 'select-trigger',
      label: 'Select.Label',
      part: 'Select.Trigger',
      ignoreLabelSlot: 'select-value',
    },
  })
  const state = createCompoundField(props)
  const scope = createChoiceScope({
    get locale() {
      return props.locale
    },
    get dir() {
      return props.dir
    },
    get open() {
      return props.open
    },
    get defaultOpen() {
      return props.defaultOpen
    },
    get sameWidth() {
      return props.sameWidth
    },
    get disabled() {
      return state.disabled() || state.readonly()
    },
    onOpenChange: (value) => props.onOpenChange?.(value),
  })
  return renderCompoundFieldRoot(() => (
    <ChoiceScope value={scope}>
      <LocaleContext value={scope.reading}>
        <Core.Root<Option, OptGroup, T>
          data-slot="select-root"
          {...(omit(
            props,
            'locale',
            'readonly',
            'invalid',
            'onValueChange',
          ) as typeof props)}
          placement={props.placement ?? defaultChoicePlacement}
          sameWidth={false}
          disabled={state.disabled()}
          required={state.required()}
          optionDisabled={state.readonly() ? () => true : props.optionDisabled}
          disallowTypeAhead={state.readonly() || props.disallowTypeAhead}
          readOnly={state.readonly()}
          validationState={state.validationState()}
          onChange={(value: Option | Option[] | null) => {
            if (state.disabled() || state.readonly()) return
            const change = props.onValueChange ?? props.onChange
            ;(
              change as ((value: Option | Option[] | null) => void) | undefined
            )?.(value)
          }}
          data-ui=""
          dir={scope.reading.preferredDir()}
          class={styledClasses('ui-field', props.class)}
          ref={[untrack(() => props.ref), composition]}
          open={scope.open()}
          onOpenChange={scope.changeOpen}
        />
      </LocaleContext>
    </ChoiceScope>
  ))
}

// Styled parts add HTML classes and slots at the polymorphic forwarding boundary.
// Keep JSX reference arrays direct. The compiler drops callbacks behind outer assertions.
export type SelectTriggerProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectTriggerProps<T> & ControlDecorationProps & { class?: ClassValue }
export function SelectTrigger<T extends ValidComponent = 'button'>(
  props: PolymorphicProps<T, SelectTriggerProps<T>>,
) {
  const Primitive = Core.Trigger as Component<typeof props>
  const target = createCompoundFieldTarget(props)
  const scope = useChoiceScope()
  // Inside a compound control the outer surface owns the one decoration.
  const part = useContext(CompoundControl)
  return (
    <Primitive
      data-slot="select-trigger"
      {...(omit(props, 'decoration') as typeof props)}
      {...target}
      data-ui-control-surface={part ? undefined : ''}
      data-ui-control-decoration={
        part
          ? undefined
          : props.decoration === false
            ? 'none'
            : props.decoration
      }
      class={styledClasses('popup-trigger ui-disclosure-trigger', props.class)}
      ref={[scope.setControl, untrack(() => props.ref)]}
    >
      {props.children}
      <SelectIcon class="ui-choice-icon-auto" aria-hidden="true" />
    </Primitive>
  )
}
export type SelectContentProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectContentProps<T> & {
  class?: ClassValue
  children?: JSX.Element
  footer?: JSX.Element
  status?: JSX.Element
}
export function SelectContent<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, SelectContentProps<T>>,
) {
  const Primitive = Core.Content as Component<typeof props>
  const scope = useChoiceScope()
  const rest = omit(props, 'footer', 'status') as typeof props
  const handlers = choiceContentHandlers<ElementOf<T>>(props, scope)
  const composition = inspectComposition('Select.Content', {
    parts: [['select-listbox', 'Select.Listbox']],
  })
  return (
    <Primitive
      data-slot="select-content"
      {...rest}
      data-choice-same-width={scope.sameWidth() ? '' : undefined}
      dir={props.dir ?? scope.reading.dir()}
      lang={props.lang ?? scope.reading.locale()}
      class={styledClasses('popup-content', props.class)}
      ref={[scope.setContent, untrack(() => props.ref), composition]}
      {...handlers}
    >
      {props.children}
      {choiceContentSlots(props, 'select')}
    </Primitive>
  )
}
export type SelectItemProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectItemProps<T> & { class?: ClassValue }
export function SelectItem<T extends ValidComponent = 'li'>(
  props: PolymorphicProps<T, SelectItemProps<T>>,
) {
  const Primitive = Core.Item as Component<typeof props>
  return (
    <Primitive
      data-slot="select-item"
      {...props}
      class={styledClasses('popup-option', props.class)}
    >
      <PopupRowLabel>{props.children}</PopupRowLabel>
    </Primitive>
  )
}
/** Fixed-size selection marker shared by every choice popup. */
export type SelectItemIndicatorProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectItemIndicatorProps<T> & {
  class?: ClassValue
  children?: JSX.Element
}
export function SelectItemIndicator<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, SelectItemIndicatorProps<T>>,
) {
  const Primitive = Core.ItemIndicator as Component<typeof props>
  return (
    <Primitive
      data-slot="select-item-indicator"
      {...props}
      class={styledClasses('popup-item-indicator', props.class)}
    >
      {props.children ?? <Icon class="ui-check-mark" name="check" />}
    </Primitive>
  )
}

export type SelectPortalProps = Core.SelectPortalProps
export function SelectPortal(props: SelectPortalProps) {
  const scope = useChoiceScope()
  return <Core.Portal {...props} mount={props.mount ?? scope.mount()} />
}

export type SelectListboxProps<
  Option = unknown,
  OptGroup = never,
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectListboxProps<Option, OptGroup, T> & { class?: ClassValue }
export function SelectListbox<
  Option = unknown,
  OptGroup = never,
  T extends ValidComponent = 'ul',
>(props: PolymorphicProps<T, SelectListboxProps<Option, OptGroup, T>>) {
  const Primitive = Core.Listbox as Component<typeof props>
  const context = Core.useSelectContext()
  return (
    <Primitive
      data-slot="select-listbox"
      {...props}
      data-virtual-choice-labels={virtualChoiceLabels(context)}
      class={styledClasses('popup-listbox', props.class)}
    />
  )
}

const SelectValue = /* @__PURE__ */ withSlot(Core.Value, 'select-value')
const SelectItemLabel = /* @__PURE__ */ withSlot(
  Core.ItemLabel,
  'select-item-label',
)

export type SelectChoice = {
  value: string
  label: string
  disabled?: boolean
  icon?: { glyph: IconDefinition; label: string }
}

function SelectChoiceLabel(props: { choice: SelectChoice | undefined }) {
  return (
    <Show when={props.choice?.icon} fallback={props.choice?.label} keyed>
      {(icon) => (
        <span class="ui-select-choice-label">
          <span class="ui-select-choice-text">{props.choice?.label}</span>
          <span
            class="ui-select-choice-icon"
            role="img"
            aria-label={icon.label}
          >
            <Icon glyph={icon.glyph} />
          </span>
        </span>
      )}
    </Show>
  )
}
export type SelectFieldProps = Omit<
  PolymorphicProps<'button', Core.SelectTriggerProps<'button'>>,
  'children' | 'value' | 'onChange' | 'disabled' | 'class' | 'name'
> &
  ControlDecorationProps & {
    class?: ClassValue
    'data-ui-text'?: 'system' | 'value' | 'prose'
    name?: string
    locale?: string
    contentProps?: { [key: `data-${string}`]: string | undefined }
    disabled?: boolean
    readonly?: boolean
    required?: boolean
    label: string
    choices: readonly SelectChoice[]
    value: string | undefined
    onValueChange: (value: string) => void
    placeholder?: string
    invalid?: boolean
  }

/** A single choice composed from the same Select parts as multiple choices. */
export function SelectField(props: SelectFieldProps) {
  const field = useContext(FieldContext)
  const generated = `select-field-${createUniqueId()}`
  const id = () => props.id || field?.baseControlId() || generated
  const disabled = () => props.disabled ?? field?.disabled()
  const readonly = () => props.readonly ?? field?.readonly()
  const rest = omit(
    props,
    'label',
    'choices',
    'value',
    'onValueChange',
    'placeholder',
    'invalid',
    'disabled',
    'name',
    'contentProps',
    'locale',
    'readonly',
    'required',
  )
  return (
    <SelectRoot<SelectChoice>
      class="ui-select-field"
      locale={props.locale}
      dir={props.dir}
      name={props.name}
      options={[...props.choices]}
      optionValue="value"
      optionTextValue="label"
      optionDisabled="disabled"
      value={
        props.choices.find((choice) => choice.value === props.value) ?? null
      }
      onChange={(choice) =>
        untrack(() => {
          if (!disabled() && !readonly())
            props.onValueChange(choice?.value ?? '')
        })
      }
      disabled={disabled()}
      readOnly={readonly()}
      required={props.required ?? field?.required()}
      open={readonly() ? false : undefined}
      invalid={props.invalid}
      placeholder={props.placeholder}
      itemComponent={(item) => (
        <SelectItem
          item={item.item}
          data-choice-value={item.item.rawValue.value}
        >
          <SelectItemLabel>
            <SelectChoiceLabel choice={item.item.rawValue} />
          </SelectItemLabel>
          <SelectItemIndicator />
        </SelectItem>
      )}
    >
      <SelectTrigger
        {...rest}
        id={id()}
        aria-disabled={readonly() ? 'true' : props['aria-disabled']}
        aria-describedby={
          [field?.describedBy(), props['aria-describedby']]
            .filter(Boolean)
            .join(' ') || undefined
        }
        aria-label={props.label}
        data-value={props.value ?? ''}
      >
        <SelectValue<SelectChoice>>
          {(state) => <SelectChoiceLabel choice={state.selectedOption()} />}
        </SelectValue>
      </SelectTrigger>
      <Show when={props.name}>
        <SelectHiddenSelect />
      </Show>
      <SelectPortal>
        <SelectContent
          {...props.contentProps}
          data-ui-text={props['data-ui-text']}
        >
          <SelectListbox />
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  )
}

export type SelectIconProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectIconProps<T> & { class?: ClassValue }
export function SelectIcon<T extends ValidComponent = 'span'>(
  props: PolymorphicProps<T, SelectIconProps<T>>,
) {
  const Primitive = Core.Icon as Component<typeof props>
  return (
    <Primitive
      data-slot="select-icon"
      {...props}
      class={styledClasses('ui-choice-icon', props.class)}
    >
      <PopupCaret choice>{props.children}</PopupCaret>
    </Primitive>
  )
}

export type SelectLabelProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectLabelProps<T> & { class?: ClassValue }
export function SelectLabel<T extends ValidComponent = 'span'>(
  props: PolymorphicProps<T, SelectLabelProps<T>>,
) {
  const Primitive = Core.Label as Component<typeof props>
  return (
    <Primitive
      data-slot="select-label"
      {...props}
      class={styledClasses('ui-label', props.class)}
    />
  )
}

export type SelectDescriptionProps = Core.SelectDescriptionProps & {
  class?: ClassValue
}
export function SelectDescription<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, SelectDescriptionProps>,
) {
  const Primitive = Core.Description as Component<typeof props>
  return (
    <Primitive
      data-slot="select-description"
      {...props}
      class={styledClasses('ui-help', props.class)}
    />
  )
}

export type SelectErrorMessageProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = Core.SelectErrorMessageProps<T> & { class?: ClassValue }
export function SelectErrorMessage<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, SelectErrorMessageProps<T>>,
) {
  const Primitive = Core.ErrorMessage as Component<typeof props>
  return (
    <Primitive
      data-slot="select-error-message"
      {...props}
      class={styledClasses('ui-field-error', props.class)}
    />
  )
}

export function SelectHiddenSelect(props: SelectHiddenSelectProps) {
  const context = Core.useSelectContext()
  return (
    <HiddenChoiceSelect
      nativeProps={props}
      slot="select-hidden-select"
      collection={context.listState().collection()}
      selectionManager={context.listState().selectionManager()}
      isOpen={context.isOpen()}
      isMultiple={context.isMultiple()}
      isVirtualized={context.isVirtualized()}
      focusTrigger={() => context.triggerRef()?.focus()}
    />
  )
}

export const Select = /* @__PURE__ */ Object.assign(SelectRoot, {
  // Refresh proxies hide function keys. Copy named parts without enumerating them.
  Arrow: /* @__PURE__ */ withSlot(Core.Arrow, 'select-arrow'),
  Description: SelectDescription,
  ErrorMessage: SelectErrorMessage,
  HiddenSelect: SelectHiddenSelect,
  Icon: SelectIcon,
  ItemDescription: /* @__PURE__ */ withSlot(
    Core.ItemDescription,
    'select-item-description',
  ),
  ItemIndicator: SelectItemIndicator,
  ItemLabel: SelectItemLabel,
  Label: SelectLabel,
  Section: /* @__PURE__ */ withSlot(Core.Section, 'select-section'),
  Value: SelectValue,
  Root: SelectRoot,
  Trigger: SelectTrigger,
  Content: SelectContent,
  Item: SelectItem,
  Listbox: SelectListbox,
  Portal: SelectPortal,
})
// Explicit compatibility exports retain the previously available primitive types.
export type {
  SelectArrowCommonProps,
  SelectArrowOptions,
  SelectArrowProps,
  SelectArrowRenderProps,
  SelectContentCommonProps,
  SelectContentOptions,
  SelectContentRenderProps,
  SelectDescriptionCommonProps,
  SelectDescriptionOptions,
  SelectDescriptionRenderProps,
  SelectErrorMessageCommonProps,
  SelectErrorMessageOptions,
  SelectErrorMessageRenderProps,
  SelectIconCommonProps,
  SelectIconOptions,
  SelectIconRenderProps,
  SelectItemCommonProps,
  SelectItemDescriptionCommonProps,
  SelectItemDescriptionOptions,
  SelectItemDescriptionProps,
  SelectItemDescriptionRenderProps,
  SelectItemIndicatorCommonProps,
  SelectItemIndicatorOptions,
  SelectItemIndicatorRenderProps,
  SelectItemLabelCommonProps,
  SelectItemLabelOptions,
  SelectItemLabelProps,
  SelectItemLabelRenderProps,
  SelectItemOptions,
  SelectItemRenderProps,
  SelectLabelCommonProps,
  SelectLabelOptions,
  SelectLabelRenderProps,
  SelectListboxCommonProps,
  SelectListboxOptions,
  SelectListboxRenderProps,
  SelectMultipleSelectionOptions,
  SelectRootCommonProps,
  SelectRootItemComponentProps,
  SelectRootOptions,
  SelectRootRenderProps,
  SelectRootSectionComponentProps,
  SelectSectionProps,
  SelectSingleSelectionOptions,
  SelectTriggerCommonProps,
  SelectTriggerOptions,
  SelectTriggerRenderProps,
  SelectValueCommonProps,
  SelectValueOptions,
  SelectValueProps,
  SelectValueRenderProps,
  Arrow,
  Content,
  Description,
  ErrorMessage,
  Icon,
  Item,
  ItemDescription,
  ItemIndicator,
  ItemLabel,
  Label,
  Listbox,
  Portal,
  Root,
  Section,
  Trigger,
  Value,
  SelectContextValue,
  useSelectContext,
} from '../internal/controls/select'

export type SelectHiddenSelectProps = Core.SelectHiddenSelectProps
export { SelectHiddenSelect as HiddenSelect }
