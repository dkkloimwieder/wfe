import { isServer } from '@solidjs/web'
import type { ValidComponent } from '@solidjs/web'
import { createEffect, omit, Show, untrack } from 'solid-js'

import {
  type ElementOf,
  Polymorphic,
  type PolymorphicProps,
} from '../polymorphic/index.tsx'
import {
  type FormControlDataSet,
  useFormControlContext,
} from './form-control-context.tsx'

export interface FormControlErrorMessageOptions {
  /**
   * Used to force mounting when more control is needed.
   * Useful when controlling animation with SolidJS animation libraries.
   */
  forceMount?: boolean
}

export interface FormControlErrorMessageCommonProps<
  _T extends HTMLElement = HTMLElement,
> {
  id: string
}

export interface FormControlErrorMessageRenderProps
  extends FormControlErrorMessageCommonProps, FormControlDataSet {}

export type FormControlErrorMessageProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = FormControlErrorMessageOptions &
  Partial<FormControlErrorMessageCommonProps<ElementOf<T>>>

/**
 * The error message that gives the user information about how to fix a validation error on the form control.
 */
export function FormControlErrorMessage<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, FormControlErrorMessageProps<T>>,
) {
  const context = useFormControlContext()

  const defaultId = untrack(() => context.generateId('error-message'))
  const id = () => props.id ?? defaultId

  const others = omit(props, 'id', 'forceMount')

  const isInvalid = () => context.validationState() === 'invalid'

  if (isServer && isInvalid()) {
    const errorId = id()
    if (errorId) context.registerErrorMessage(errorId)
  }
  createEffect(id, (id) => {
    if (!id) return
    return context.registerErrorMessage(id)
  })

  return (
    <Show when={props.forceMount || isInvalid()}>
      <Polymorphic<FormControlErrorMessageRenderProps>
        as="div"
        id={id()}
        {...context.dataset()}
        {...others}
      />
    </Show>
  )
}
