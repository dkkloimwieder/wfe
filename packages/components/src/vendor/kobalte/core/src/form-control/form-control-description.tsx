import { isServer } from '@solidjs/web'
import type { ValidComponent } from '@solidjs/web'
import { createEffect, omit, untrack } from 'solid-js'

import { Polymorphic, type PolymorphicProps } from '../polymorphic/index.tsx'
import {
  type FormControlDataSet,
  useFormControlContext,
} from './form-control-context.tsx'

export interface FormControlDescriptionOptions {}

export interface FormControlDescriptionCommonProps {
  id: string
}

export interface FormControlDescriptionRenderProps
  extends FormControlDescriptionCommonProps, FormControlDataSet {}

export type FormControlDescriptionProps = FormControlDescriptionOptions &
  Partial<FormControlDescriptionCommonProps>

/**
 * The description that gives the user more information on the form control.
 */
export function FormControlDescription<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, FormControlDescriptionProps>,
) {
  const context = useFormControlContext()

  const defaultId = untrack(() => context.generateId('description'))
  const id = () => props.id ?? defaultId
  const others = omit(props, 'id')

  if (isServer) {
    const descriptionId = id()
    if (descriptionId) context.registerDescription(descriptionId)
  }
  createEffect(id, (id) => context.registerDescription(id))

  return (
    <Polymorphic<FormControlDescriptionRenderProps>
      as="div"
      {...context.dataset()}
      id={id()}
      {...others}
    />
  )
}
