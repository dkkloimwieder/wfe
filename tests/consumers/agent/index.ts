// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  AgentAction,
  AgentActionContext,
  AgentActOptions,
  AgentArgument,
  AgentArgumentSchema,
  AgentFailure,
  AgentFailureCode,
  AgentJournalEntry,
  AgentKind,
  AgentOutcome,
  AgentRegistry,
  AgentSelector,
  AgentSettledOutcome,
  AgentSnapshot,
  AgentStep,
  AgentStepResult,
  AgentTarget,
  AgentTargetSnapshot,
  AgentTargetState,
  AgentValue,
  createAgentRegistry,
} from '@wfe/agent'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    AgentAction: AgentAction
    AgentActionContext: AgentActionContext
    AgentActOptions: AgentActOptions
    AgentArgument: AgentArgument
    AgentArgumentSchema: AgentArgumentSchema
    AgentFailure: AgentFailure
    AgentFailureCode: AgentFailureCode
    AgentJournalEntry: AgentJournalEntry
    AgentKind: AgentKind
    AgentOutcome: AgentOutcome
    AgentRegistry: AgentRegistry
    AgentSelector: AgentSelector
    AgentSettledOutcome: AgentSettledOutcome
    AgentSnapshot: AgentSnapshot
    AgentStep: AgentStep
    AgentStepResult: AgentStepResult
    AgentTarget: AgentTarget
    AgentTargetSnapshot: AgentTargetSnapshot
    AgentTargetState: AgentTargetState
    AgentValue: AgentValue
    createAgentRegistry: typeof createAgentRegistry
  }>
>
