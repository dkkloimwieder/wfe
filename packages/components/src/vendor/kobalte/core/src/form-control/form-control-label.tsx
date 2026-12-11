import { renderAfterRegistration } from '../../../../../internal/fieldRendering.tsx'
import { isServer } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { Polymorphic } from '../polymorphic/index.tsx'
import { createTagName } from '../primitives/index.ts'
import { useFormControlContext } from './form-control-context.tsx'
import type { Ref } from 'solid-js'
import type { ElementOf, PolymorphicProps } from '../polymorphic/index.tsx'
import type { FormControlDataSet } from './form-control-context.tsx'
import type { ValidComponent } from '@solidjs/web'

export interface FormControlLabelOptions {}

export interface FormControlLabelCommonProps<
  T extends HTMLElement = HTMLElement,
> {
  id: string
  ref: Ref<T>
}

export interface FormControlLabelRenderProps
  extends FormControlLabelCommonProps, FormControlDataSet {
  for: string | undefined
}

export type FormControlLabelProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = FormControlLabelOptions & Partial<FormControlLabelCommonProps<ElementOf<T>>>

/**
 * The label that gives the user information on the form control.
 */
export function FormControlLabel<T extends ValidComponent = 'label'>(
  props: PolymorphicProps<T, FormControlLabelProps<T>>,
) {
  const [ref, setRef] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })

  const context = useFormControlContext()

  const labelProps = props as FormControlLabelProps
  const defaultId = untrack(() => context.generateId('label'))
  const id = () => labelProps.id ?? defaultId
  const others = omit(labelProps, 'id', 'ref')

  const tagName = createTagName(ref, () => props.as ?? 'label')
  const forwardedRef = untrack(() => labelProps.ref)

  if (isServer) {
    const labelId = id()
    if (labelId) context.registerLabel(labelId)
  }
  createEffect(id, (id) => context.registerLabel(id))

  return renderAfterRegistration(() => (
    <Polymorphic<FormControlLabelRenderProps>
      as="label"
      id={id()}
      ref={[setRef, forwardedRef]}
      for={tagName() === 'label' ? context.fieldId() : undefined}
      {...context.dataset()}
      {...others}
    />
  ))
}
