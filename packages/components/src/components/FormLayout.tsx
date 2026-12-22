import { createUniqueId, For, omit, Show } from 'solid-js'
import type { Accessor } from 'solid-js'
import { Dynamic, type JSX } from '@solidjs/web'
import type { DecorationColor } from '../theme/appearance'
import { Button, type ButtonProps } from '../internal/Button'
import { styledClasses } from '../internal/classes'
import { nativeEventProps, ownedElementEvents } from '../internal/events'

export type FormColumns = 1 | 2 | 3
export type FormSpan = FormColumns | 'full'
export type FormGridProps = {
  columns?: FormColumns
  /** Actions kept above the field grid, with a divider. */
  header?: JSX.Element
  /** Let the fields and footer scroll within a bounded parent. */
  scrollBody?: boolean
  /** Use section spacing between groups of fields. */
  spacing?: 'fields' | 'sections'
  /** Center the layout at the width of one or two field columns. */
  fieldWidth?: 1 | 2
  /** Actions rendered below the fields within the same container. */
  footer?: JSX.Element
  /** Primary footer action, placed after secondary actions. */
  primary?: Omit<ButtonProps, 'variant' | 'tone'>
} & (
  | ({ as?: 'div' } & JSX.HTMLAttributes<HTMLDivElement>)
  | ({ as: 'form' } & JSX.FormHTMLAttributes<HTMLFormElement>)
)

function formGridAttributes<Props extends FormGridProps>(props: Props) {
  return omit(
    props,
    'as',
    'columns',
    'header',
    'scrollBody',
    'spacing',
    'fieldWidth',
    'footer',
    'primary',
    'children',
    'ref',
    ...nativeEventProps,
  )
}

/** A container-responsive grid for fields or field groups. */
export function FormGrid(props: FormGridProps) {
  const events = ownedElementEvents(props)
  const fields = () => (
    <>
      <div class="ui-form-grid" data-columns={props.columns ?? 1}>
        {props.children}
      </div>
      <Show when={props.footer || props.primary}>
        <FormActions class="ui-form-grid-footer" primary={props.primary}>
          {props.footer}
        </FormActions>
      </Show>
    </>
  )
  const content = () => (
    <>
      <Show when={props.header}>
        {(header) => <div class="ui-form-layout-header">{header()}</div>}
      </Show>
      <Show when={props.scrollBody} fallback={fields()}>
        <div class="ui-form-layout-scroll">{fields()}</div>
      </Show>
    </>
  )
  return (
    <Show
      when={props.as === 'form'}
      fallback={
        <div
          {...(props.as !== 'form' ? formGridAttributes(props) : {})}
          data-ui=""
          class={styledClasses('ui-form-layout', props.class)}
          data-form-spacing={props.spacing}
          data-form-scrolling={props.scrollBody ? '' : undefined}
          data-form-field-width={props.fieldWidth}
          ref={[props.as !== 'form' ? props.ref : undefined, events]}
        >
          {content()}
        </div>
      }
    >
      <form
        {...(props.as === 'form' ? formGridAttributes(props) : {})}
        data-ui=""
        class={styledClasses('ui-form-layout', props.class)}
        data-form-spacing={props.spacing}
        data-form-scrolling={props.scrollBody ? '' : undefined}
        data-form-field-width={props.fieldWidth}
        ref={[props.as === 'form' ? props.ref : undefined, events]}
      >
        {content()}
      </form>
    </Show>
  )
}

export type FormFieldColumnsProps<Column> = {
  columns: readonly [Column] | readonly [Column, Column]
  children: (column: Accessor<Column>) => JSX.Element
}

/** Left-aligned field stacks that wrap to fit the form. */
export function FormFieldColumns<Column>(props: FormFieldColumnsProps<Column>) {
  return (
    <div class="ui-form-field-columns" data-form-span="full">
      <For each={props.columns} keyed={false}>
        {(column) => (
          <div class="ui-form-field-column">{props.children(column)}</div>
        )}
      </For>
    </div>
  )
}

export type FormSectionProps = Pick<
  JSX.HTMLAttributes<HTMLElement>,
  'class' | 'ref' | 'tabindex'
> & {
  label: string
  /** Keep the accessible group name while hiding its visible label. */
  hideLabel?: boolean
  children: JSX.Element
  as?: 'div' | 'section' | 'fieldset'
  /** Use a heading for a document section and keep its actions outside its name. */
  headingLevel?: 2 | 3 | 4
  headerAction?: JSX.Element
  /** Put the content on a framed field surface. */
  framed?: boolean
}

export function FormSection(props: FormSectionProps) {
  const labelId = `form-section-label-${createUniqueId()}`
  const label = () => (
    <div
      id={labelId}
      class={props.hideLabel ? 'sr-only' : 'ui-label'}
      data-ui-text="system"
      role={props.headingLevel ? 'heading' : undefined}
      aria-level={props.headingLevel}
    >
      {props.label}
    </div>
  )
  return (
    <Dynamic
      component={props.as ?? 'div'}
      ref={props.ref}
      tabindex={props.tabindex}
      class={styledClasses('ui-form-section', props.class)}
      data-ui=""
      data-framed={props.framed ? '' : undefined}
      role={!props.as || props.as === 'div' ? 'group' : undefined}
      aria-labelledby={labelId}
    >
      <Show when={props.as === 'fieldset'}>
        <legend class="sr-only">{props.label}</legend>
      </Show>
      <Show when={props.headerAction} fallback={label()}>
        {(action) => (
          <div class="ui-field-group-header">
            {label()}
            {action()}
          </div>
        )}
      </Show>
      <Show when={props.framed} fallback={props.children}>
        <div class="ui-field-set ui-form-section-surface">{props.children}</div>
      </Show>
    </Dynamic>
  )
}

export type FieldGroupProps = Omit<
  JSX.FieldsetHTMLAttributes<HTMLFieldSetElement>,
  'title'
> & {
  title: string
  help?: string
  /** Action shown next to the visible title. */
  headerAction?: JSX.Element
  /** Hide the visible header and keep the native group name. */
  hideHeader?: boolean
  /** Keep the native group and omit its panel frame. */
  framed?: boolean
  columns?: FormColumns
  span?: FormSpan
  decoration?: boolean | DecorationColor
  decorationHover?: boolean
  decorationFocusWithin?: boolean
}

/** A named native fieldset with a responsive field grid. */
export function FieldGroup(props: FieldGroupProps) {
  const helpId = `field-group-help-${createUniqueId()}`
  const attributes = omit(
    props,
    'title',
    'help',
    'headerAction',
    'hideHeader',
    'framed',
    'columns',
    'span',
    'decoration',
    'decorationHover',
    'decorationFocusWithin',
    'children',
    'ref',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(props)
  return (
    <fieldset
      {...attributes}
      data-ui=""
      data-form-span={props.span ?? 1}
      data-ui-section-decoration={
        props.decoration === true ? 'primary' : props.decoration || 'none'
      }
      data-ui-section-hover={props.decorationHover !== false ? '' : undefined}
      data-ui-section-focus={
        props.decorationFocusWithin !== false ? '' : undefined
      }
      aria-describedby={
        [props['aria-describedby'], props.help ? helpId : undefined]
          .filter(Boolean)
          .join(' ') || undefined
      }
      class={styledClasses(
        props.framed === false
          ? 'ui-field-group'
          : 'ui-field-set ui-field-group',
        props.class,
      )}
      ref={[props.ref, events]}
    >
      <legend class="sr-only">{props.title}</legend>
      <Show when={!props.hideHeader}>
        <div class="ui-field-group-header">
          <div
            class="ui-field-group-title"
            data-ui-text="system"
            aria-hidden="true"
          >
            {props.title}
          </div>
          {props.headerAction}
        </div>
      </Show>
      <Show when={props.help}>
        <div id={helpId} class="ui-help">
          {props.help}
        </div>
      </Show>
      <FormGrid columns={props.columns}>{props.children}</FormGrid>
    </fieldset>
  )
}

export type FormActionsProps = JSX.HTMLAttributes<HTMLDivElement> & {
  align?: 'start' | 'center' | 'end'
  /** Filled primary action, rendered last. */
  primary?: Omit<ButtonProps, 'variant' | 'tone'>
  /** Actions at the end of the row, separate from the aligned group. */
  end?: JSX.Element
}

/** A shared wrapping row. Callers supply buttons and their behavior. */
export function FormActions(props: FormActionsProps) {
  const attributes = omit(
    props,
    'align',
    'primary',
    'children',
    'end',
    'ref',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(props)
  return (
    <div
      {...attributes}
      data-ui=""
      data-align={props.align ?? 'end'}
      class={styledClasses('ui-form-actions', props.class)}
      ref={[props.ref, events]}
    >
      <Show when={props.end} fallback={props.children}>
        {(end) => (
          <>
            <div class="ui-form-actions-main">{props.children}</div>
            <div class="ui-form-actions-end">{end()}</div>
          </>
        )}
      </Show>
      <Show when={props.primary}>
        {(primary) => <Button {...primary()} variant="filled" tone="primary" />}
      </Show>
    </div>
  )
}
