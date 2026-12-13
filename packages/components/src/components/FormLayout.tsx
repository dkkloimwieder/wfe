import { createUniqueId, omit, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DecorationColor } from '../theme/appearance'
import { styledClasses } from '../internal/classes'
import { nativeEventProps, ownedElementEvents } from '../internal/events'

export type FormColumns = 1 | 2 | 3
export type FormSpan = FormColumns | 'full'
export type FormGridProps = {
  columns?: FormColumns
  /** Actions rendered below the fields within the same container. */
  footer?: JSX.Element
} & (
  | ({ as?: 'div' } & JSX.HTMLAttributes<HTMLDivElement>)
  | ({ as: 'form' } & JSX.FormHTMLAttributes<HTMLFormElement>)
)

function formGridAttributes<Props extends FormGridProps>(props: Props) {
  return omit(
    props,
    'as',
    'columns',
    'footer',
    'children',
    'ref',
    ...nativeEventProps,
  )
}

/** A container-responsive grid for fields or field groups. */
export function FormGrid(props: FormGridProps) {
  const events = ownedElementEvents(props)
  const content = () => (
    <>
      <div class="ui-form-grid" data-columns={props.columns ?? 1}>
        {props.children}
      </div>
      <Show when={props.footer}>
        {(footer) => (
          <FormActions class="ui-form-grid-footer">{footer()}</FormActions>
        )}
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
        ref={[props.as === 'form' ? props.ref : undefined, events]}
      >
        {content()}
      </form>
    </Show>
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
      <Show when={props.help}>
        <div id={helpId} class="ui-help">
          {props.help}
        </div>
      </Show>
      <FormGrid columns={props.columns}>{props.children}</FormGrid>
    </fieldset>
  )
}

export type FormActionsProps = JSX.HTMLAttributes<HTMLDivElement>

/** A shared wrapping row. Callers supply buttons and their behavior. */
export function FormActions(props: FormActionsProps) {
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <div
      {...attributes}
      data-ui=""
      class={styledClasses('ui-form-actions', props.class)}
      ref={[props.ref, events]}
    />
  )
}
