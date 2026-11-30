import { isServer } from '@solidjs/web'
import { untrack } from 'solid-js'
import { GeneratedFormView } from '../FormView'
import { connectForm } from './integration'
import type { AgentAction, AgentRegistry } from '@wfe/agent'
import type { FormShape } from '@wfe/form'
import type { FormDescription, FormViewProps } from '../types'

/** Opt a generated form into a registry for the life of its Solid owner. */
export function AgentFormView<
  T extends object & FormShape<T>,
  D extends FormDescription<T>,
>(
  props: FormViewProps<T, D> & {
    registry: AgentRegistry
    hidden?: () => boolean
    fieldRule?: (
      targetId: string,
    ) => Pick<AgentAction, 'args' | 'validate'> | undefined
  },
) {
  const binding = isServer
    ? undefined
    : untrack(() =>
        connectForm(props.registry, props.description.id, {
          observeDrafts:
            typeof props.bindings.form.setValueObserved === 'function',
          hidden: () => props.hidden?.() ?? false,
          fieldRule: (id) => props.fieldRule?.(id),
        }),
      )
  return GeneratedFormView(props, binding)
}
