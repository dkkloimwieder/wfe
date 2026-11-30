export type AgentKind = 'form' | 'field' | 'action'
export type AgentArgument = string | number | boolean | null | undefined
export type AgentValue =
  | Exclude<AgentArgument, undefined>
  | readonly AgentValue[]
  | { readonly [key: string]: AgentValue }

export type AgentArgumentSchema =
  | { readonly type: 'none' }
  | { readonly type: 'boolean' }
  | { readonly type: 'string'; readonly choices?: readonly string[] }
  | {
      readonly type: 'number'
      readonly min?: number
      readonly max?: number
      readonly empty?: 'null' | 'undefined'
    }

export type AgentFailureCode =
  | 'unknown-target'
  | 'ambiguous-target'
  | 'unknown-action'
  | 'invalid-arguments'
  | 'disabled'
  | 'readonly'
  | 'hidden'
  | 'forbidden'
  | 'stale'
  | 'rejected-update'
  | 'invalid-input'
  | 'invalid'
  | 'rejected'
  | 'cancelled'
  | 'disposed'
  | 'error'
  | 'invalid-dependency'
  | 'nothing-to-undo'
  | 'pending-draft'

export type AgentFailure = (
  | {
      readonly status: 'refused'
      readonly code: Exclude<AgentFailureCode, 'stale'>
    }
  | { readonly status: 'stale'; readonly code: 'stale' }
) & { readonly message: string }
export type AgentSettledOutcome =
  | { readonly status: 'accepted' | 'unchanged'; readonly value: AgentValue }
  | AgentFailure

export type AgentOutcome =
  | AgentSettledOutcome
  | {
      readonly status: 'pending'
      readonly settled: Promise<AgentSettledOutcome>
    }

export type AgentActOptions = {
  readonly revision?: number
  readonly agent?: string
  readonly reason?: string
}

export type AgentActionContext = {
  /** Recheck the live target before applying a queued request. */
  readonly check: () => AgentFailure | undefined
  /** Report the accepted draft change. The registry supplies its source. */
  readonly recordChange: (previous: AgentArgument, value: AgentArgument) => void
}

export type AgentAction = {
  readonly args: AgentArgumentSchema
  readonly validate?: (args: AgentArgument) => boolean
  readonly can?: () => boolean
  readonly run: (
    args: AgentArgument,
    context: AgentActionContext,
  ) => AgentOutcome
}

export type AgentTargetState = {
  readonly name: string
  readonly disabled?: boolean
  readonly readonly?: boolean
  readonly required?: boolean
  readonly error?: string
  readonly invalid?: boolean
  readonly pending?: boolean
  readonly hidden?: boolean
  readonly secret?: boolean
}
export type AgentTarget = {
  readonly id: string
  readonly kind: AgentKind
  readonly parentId?: string
  readonly formId?: string
  readonly read: () => AgentTargetState
  /** Called only when the target is visible and is not secret. */
  readonly value?: () => AgentValue | undefined
  readonly actions?: () => Readonly<Record<string, AgentAction>>
  readonly draftAction?: string
  readonly submission?: boolean
}

export type AgentSelector = {
  readonly id?: string
  readonly kind?: AgentKind
  readonly name?: string
}
export type AgentTargetSnapshot = {
  readonly id: string
  readonly kind: AgentKind
  readonly name: string
  readonly value?: AgentValue
  readonly secret: boolean
  readonly disabled: boolean
  readonly readonly: boolean
  readonly required: boolean
  readonly invalid: boolean
  readonly error?: string
  readonly pending: boolean
  readonly actions: readonly {
    readonly name: string
    readonly args: AgentArgumentSchema
  }[]
  readonly children: readonly AgentTargetSnapshot[]
}
export type AgentSnapshot = {
  readonly revision: number
  readonly targets: readonly AgentTargetSnapshot[]
}

export type AgentStep = {
  readonly id: string
  readonly targetId: string
  readonly action: string
  readonly args?: unknown
  readonly options?: AgentActOptions
  readonly dependsOn?: readonly string[]
}
export type AgentStepResult = {
  readonly id: string
  readonly outcome:
    | AgentOutcome
    | {
        readonly status: 'skipped'
        readonly blockedBy: string
      }
}
export type AgentJournalEntry = {
  readonly sequence: number
  readonly targetId: string
  readonly previous: AgentArgument
  readonly value: AgentArgument
  readonly source: 'human' | 'agent'
  readonly agent?: string
  readonly reason?: string
}
export type AgentRegistry = {
  readonly journalEnabled: boolean
  readonly register: (target: AgentTarget) => () => void
  readonly snapshot: () => AgentSnapshot
  readonly query: (selector: AgentSelector) => readonly AgentTargetSnapshot[]
  readonly subscribe: (listener: () => void) => () => void
  readonly act: (
    targetId: string,
    action: string,
    args?: unknown,
    options?: AgentActOptions,
  ) => AgentOutcome
  readonly actBatch: (
    steps: readonly AgentStep[],
  ) => Promise<readonly AgentStepResult[]>
  readonly journal: () => readonly AgentJournalEntry[]
  readonly recordHumanChange: (
    targetId: string,
    previous: AgentArgument,
    value: AgentArgument,
  ) => void
  readonly sealDraft: (formId: string) => void
  readonly undo: () => AgentOutcome
}
