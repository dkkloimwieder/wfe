import type { FormOutcome, FormPhase, FormScalar } from '@wfe/form'
import type { RuntimeScalarField } from '../scalarField'
import type { RuntimeRepeatedField } from '../repeatedField'
import type { FormChoice } from '../types'

export type ObserveValue<T> = {
  before?: (accepted: T) => boolean
  update?: (accepted: T) => T
  complete: (values?: readonly [T, T]) => void
}
type FieldAccess = {
  error: () => string | undefined
  disabled: () => boolean
  readOnly: () => boolean
}
export type AgentFieldBinding = {
  scalar: (
    field: () => RuntimeScalarField,
    adapter: FieldAccess & {
      value: () => FormScalar
      choices: () => readonly FormChoice<string>[]
      request: (value: FormScalar, observe?: ObserveValue<FormScalar>) => void
    },
  ) => ((value: FormScalar) => void) | undefined
  repeated: (
    field: () => RuntimeRepeatedField,
    adapter: FieldAccess & { count: () => number },
  ) => ((before: number, after: number) => void) | undefined
  rowField: (rowId: string, field: string) => AgentFieldBinding
}
export type AgentActionBinding = {
  id: string
  name: () => string
  disabled: () => boolean
  hidden: () => boolean
} & (
  | { submit: false; run: () => void }
  | {
      submit: true
      invalidInput: () => boolean
      run: () => Promise<FormOutcome>
    }
)

export type AgentFormBinding = {
  form: (
    read: () => {
      name: string
      error?: string
      phase: FormPhase
      pending: boolean
      hasSecrets: boolean
    },
  ) => void
  field: (key: string) => AgentFieldBinding
  action: (binding: AgentActionBinding) => void
}
