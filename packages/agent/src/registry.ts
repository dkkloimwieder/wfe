import {
  createEffect,
  createRoot,
  getOwner,
  latest,
  onCleanup,
  untrack,
} from 'solid-js'
import { isServer } from '@solidjs/web'
import type {
  AgentAction,
  AgentActOptions,
  AgentArgument,
  AgentArgumentSchema,
  AgentFailure,
  AgentFailureCode,
  AgentJournalEntry,
  AgentOutcome,
  AgentRegistry,
  AgentSelector,
  AgentSnapshot,
  AgentSettledOutcome,
  AgentStep,
  AgentStepResult,
  AgentTarget,
  AgentTargetSnapshot,
  AgentValue,
} from './types'

const noActions: Readonly<Record<string, AgentAction>> = Object.freeze({})
const compare = (a: string, b: string) => (a < b ? -1 : Number(a !== b))

function refuse(code: AgentFailureCode, message: string): AgentFailure {
  return code === 'stale'
    ? { status: 'stale', code, message }
    : { status: 'refused', code, message }
}

function copyValue(value: AgentValue): AgentValue {
  if (Array.isArray(value)) return Object.freeze(value.map(copyValue))
  if (value === null || typeof value !== 'object') return value
  return Object.freeze(
    Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => compare(a, b))
        .map(([key, child]) => [key, copyValue(child)]),
    ),
  )
}

function validArgs(
  schema: AgentArgumentSchema,
  args: unknown,
): args is AgentArgument {
  switch (schema.type) {
    case 'none':
      return args === undefined
    case 'boolean':
      return typeof args === 'boolean'
    case 'string':
      return (
        typeof args === 'string' && (schema.choices?.includes(args) ?? true)
      )
    case 'number':
      if (args === null)
        return schema.empty === 'null' || schema.empty === 'undefined'
      if (args === undefined) return schema.empty === 'undefined'
      return (
        typeof args === 'number' &&
        Number.isFinite(args) &&
        (schema.min === undefined || args >= schema.min) &&
        (schema.max === undefined || args <= schema.max)
      )
  }
}

function describe(target: AgentTarget) {
  const state = target.read()
  const hidden = !!state.hidden
  const secret = !!state.secret
  const actions =
    hidden || secret ? noActions : (target.actions?.() ?? noActions)
  const available = Object.keys(actions)
    .sort(compare)
    .map((name) => {
      const action = actions[name]!
      const args = Object.freeze(
        action.args.type === 'string' && action.args.choices
          ? { ...action.args, choices: Object.freeze([...action.args.choices]) }
          : { ...action.args },
      )
      return { name, args, allowed: !action.can || action.can() === true }
    })
  const value =
    hidden || secret || !target.value ? undefined : (target.value() ?? null)
  const node: Omit<AgentTargetSnapshot, 'children'> = {
    id: target.id,
    kind: target.kind,
    name: state.name.trim().replace(/\s+/g, ' '),
    ...(value === undefined ? {} : { value: copyValue(value) }),
    secret,
    disabled: !!state.disabled,
    readonly: !!state.readonly,
    required: !!state.required,
    invalid: state.invalid ?? !!state.error,
    ...(!secret && state.error ? { error: state.error } : {}),
    pending: !!state.pending,
    actions: Object.freeze(
      available
        .filter(({ allowed }) => allowed && !state.disabled && !state.readonly)
        .map(({ name, args }) => Object.freeze({ name, args })),
    ),
  }
  return { hidden, node, key: JSON.stringify([hidden, node, available]) }
}

type Entry = {
  target: AgentTarget
  token: symbol
  description: ReturnType<typeof describe>
  changed: number
  waiters: Set<(outcome: AgentSettledOutcome) => void>
}
type Change = {
  entry: AgentJournalEntry
  token: symbol
  formId: string | undefined
  undoable: boolean
}

export function createAgentRegistry(
  options: { journalLimit?: number } = {},
): AgentRegistry {
  const limit = options.journalLimit ?? 0
  if (!Number.isSafeInteger(limit) || limit < 0)
    throw new RangeError('The journal limit must be a nonnegative integer')
  const entries = new Map<string, Set<Entry>>()
  const listeners = new Set<() => void>()
  const changes: Change[] = []
  let revision = 0
  let sequence = 0
  let notificationQueued = false

  function lookup(id: string) {
    const matches = entries.get(id)
    return matches?.size === 1 ? matches.values().next().value : undefined
  }

  function notify() {
    if (notificationQueued || listeners.size === 0) return
    notificationQueued = true
    queueMicrotask(() => {
      notificationQueued = false
      for (const listener of listeners) listener()
    })
  }

  function register(target: AgentTarget) {
    if (isServer) return () => {}
    if (!target.id) throw new Error('An agent target must have a nonempty ID')
    const entry: Entry = {
      target,
      token: Symbol(),
      description: untrack(() => describe(target)),
      changed: ++revision,
      waiters: new Set(),
    }
    const matches = entries.get(target.id) ?? new Set<Entry>()
    matches.add(entry)
    entries.set(target.id, matches)
    // Client-only bookkeeping must preserve the server's hydration keys.
    const stop = createRoot(
      (dispose) => {
        createEffect(
          () => describe(target),
          (description) => {
            if (description.key === entry.description.key) return
            entry.description = description
            entry.changed = ++revision
            if (description.node.secret) {
              for (let index = changes.length - 1; index >= 0; index--)
                if (changes[index]?.token === entry.token)
                  changes.splice(index, 1)
            }
            notify()
          },
          { transparent: true },
        )
        return dispose
      },
      { transparent: true },
    )
    const dispose = () => {
      if (!matches.delete(entry)) return
      stop()
      revision++
      if (matches.size === 0) entries.delete(target.id)
      const remaining = lookup(target.id)
      if (remaining) remaining.changed = revision
      for (const resolve of entry.waiters)
        resolve(refuse('disposed', 'The target was unmounted.'))
      entry.waiters.clear()
      notify()
    }
    if (getOwner()) onCleanup(dispose)
    notify()
    return dispose
  }

  function snapshot(): AgentSnapshot {
    const children = new Map<string | undefined, Entry[]>()
    for (const id of entries.keys()) {
      const entry = lookup(id)
      if (!entry) continue
      if (entry.description.hidden) continue
      const parent = entry.target.parentId
      const siblings = children.get(parent)
      if (siblings) siblings.push(entry)
      else children.set(parent, [entry])
    }
    function tree(parent?: string): readonly AgentTargetSnapshot[] {
      return Object.freeze(
        (children.get(parent) ?? [])
          .sort((a, b) => compare(a.target.id, b.target.id))
          .map(({ description }) =>
            Object.freeze({
              ...description.node,
              children: tree(description.node.id),
            }),
          ),
      )
    }
    return Object.freeze({ revision, targets: tree() })
  }

  function query(selector: AgentSelector) {
    const matches: AgentTargetSnapshot[] = []
    function visit(targets: readonly AgentTargetSnapshot[]) {
      for (const target of targets) {
        if (
          (selector.id === undefined || target.id === selector.id) &&
          (selector.kind === undefined || target.kind === selector.kind) &&
          (selector.name === undefined || target.name === selector.name)
        )
          matches.push(target)
        visit(target.children)
      }
    }
    visit(snapshot().targets)
    return matches
  }

  function record(
    entry: Entry,
    previous: AgentArgument,
    value: AgentArgument,
    source: 'human' | 'agent',
    options?: AgentActOptions,
    undoable = false,
  ) {
    if (
      limit === 0 ||
      Object.is(previous, value) ||
      lookup(entry.target.id) !== entry ||
      untrack(() =>
        latest(() => {
          const state = entry.target.read()
          return state.secret || state.hidden
        }),
      )
    )
      return
    changes.push({
      entry: Object.freeze({
        sequence: ++sequence,
        targetId: entry.target.id,
        previous,
        value,
        source,
        ...(options?.agent === undefined ? {} : { agent: options.agent }),
        ...(options?.reason === undefined ? {} : { reason: options.reason }),
      }),
      token: entry.token,
      formId: entry.target.formId,
      undoable,
    })
    if (changes.length > limit) changes.shift()
    notify()
  }

  function run(
    targetId: string,
    name: string,
    args: unknown,
    options?: AgentActOptions,
    reversal?: Change,
  ): AgentOutcome {
    const registered = lookup(targetId)
    if (!registered)
      return entries.has(targetId)
        ? refuse('ambiguous-target', 'More than one target uses this ID.')
        : refuse('unknown-target', 'The target is not registered.')
    const entry: Entry = registered
    const { target } = entry
    const readAction = () => {
      const actions = target.actions?.() ?? noActions
      return Object.hasOwn(actions, name) ? actions[name] : undefined
    }
    function check() {
      if (lookup(targetId) !== entry)
        return refuse('disposed', 'The target was unmounted.')
      const state = target.read()
      const ancestors = new Set([targetId])
      for (let id = target.parentId; id !== undefined;) {
        const parent = lookup(id)
        if (!parent || ancestors.has(id) || parent.target.read().hidden)
          return refuse('hidden', 'The target is hidden.')
        ancestors.add(id)
        if (
          options?.revision !== undefined &&
          parent.changed > options.revision
        )
          return refuse(
            'stale',
            'The target scope changed after the supplied revision.',
          )
        id = parent.target.parentId
      }
      if (
        options?.revision !== undefined &&
        (!Number.isSafeInteger(options.revision) ||
          options.revision > revision ||
          entry.changed > options.revision ||
          describe(target).key !== entry.description.key)
      )
        return refuse(
          'stale',
          'The target changed after the supplied revision.',
        )
      if (state.hidden) return refuse('hidden', 'The target is hidden.')
      if (state.disabled) return refuse('disabled', 'The target is disabled.')
      if (state.readonly) return refuse('readonly', 'The target is read-only.')
      if (reversal && (state.secret || !reversal.undoable))
        return refuse('stale', 'The draft change is no longer available.')
      if (reversal && state.pending)
        return refuse(
          'pending-draft',
          'Wait for the form submission to settle.',
        )
      if (reversal && !Object.is(target.value?.(), reversal.entry.value))
        return refuse('stale', 'The field changed after the agent edit.')
      if (state.secret)
        return refuse(
          'unknown-action',
          'The target does not offer that action.',
        )
      const action = readAction()
      if (!action)
        return refuse(
          'unknown-action',
          'The target does not offer that action.',
        )
      if (action.can && action.can() !== true)
        return refuse('forbidden', 'The application refused the action.')
      if (
        !validArgs(action.args, args) ||
        (action.validate && action.validate(args) !== true)
      )
        return refuse(
          'invalid-arguments',
          'The arguments do not match the action schema.',
        )
      return undefined
    }
    return untrack(() => {
      try {
        const failure = latest(check)
        if (failure) return failure
        const action = latest(readAction)!
        if (!validArgs(action.args, args))
          return refuse(
            'invalid-arguments',
            'The arguments do not match the action schema.',
          )
        const outcome = action.run(args, {
          check: () =>
            untrack(() => {
              try {
                return latest(check)
              } catch {
                return refuse('error', 'The application action failed.')
              }
            }),
          recordChange: (previous, value) => {
            if (name !== target.draftAction) return
            record(
              entry,
              previous,
              value,
              'agent',
              options,
              reversal === undefined,
            )
          },
        })
        const project = (result: AgentSettledOutcome): AgentSettledOutcome => {
          if (lookup(targetId) !== entry)
            return refuse('disposed', 'The target was unmounted.')
          if (result.status === 'accepted' || result.status === 'unchanged')
            return latest(target.read).secret
              ? { status: result.status, value: null }
              : result
          return result
        }
        return outcome.status === 'pending'
          ? {
              status: 'pending',
              settled: new Promise<AgentSettledOutcome>((resolve) => {
                entry.waiters.add(resolve)
                void outcome.settled
                  .then(
                    (result) => untrack(() => project(result)),
                    () => refuse('error', 'The application action failed.'),
                  )
                  .then(
                    (result) => {
                      if (entry.waiters.delete(resolve)) resolve(result)
                    },
                    () => {
                      if (entry.waiters.delete(resolve))
                        resolve(
                          refuse('error', 'The application action failed.'),
                        )
                    },
                  )
              }),
            }
          : project(outcome)
      } catch {
        return refuse('error', 'The application action failed.')
      }
    })
  }

  async function throughCommit(outcome: AgentOutcome) {
    if (outcome.status !== 'pending') return outcome
    // Let ordinary Solid commits settle. Longer application work stays pending.
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        outcome.settled,
        new Promise<AgentOutcome>((resolve) => {
          timer = setTimeout(() => resolve(outcome), 0)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }

  async function actBatch(steps: readonly AgentStep[]) {
    const results: AgentStepResult[] = []
    const outcomes = new Map<string, AgentStepResult['outcome']>()
    const formEdits = new Map<string, string[]>()
    const targets = steps.map(({ targetId }) => lookup(targetId)?.target)
    let blockedBy: string | undefined
    for (const [index, step] of steps.entries()) {
      const target = lookup(step.targetId)?.target ?? targets[index]
      const dependencies = [
        ...(target?.submission && target.formId
          ? (formEdits.get(target.formId) ?? [])
          : []),
        ...(step.dependsOn ?? []),
      ]
      blockedBy ??= dependencies.find((id) => {
        const dependency = outcomes.get(id)
        return (
          dependency &&
          dependency.status !== 'accepted' &&
          dependency.status !== 'unchanged'
        )
      })
      const outcome =
        blockedBy !== undefined
          ? { status: 'skipped' as const, blockedBy }
          : outcomes.has(step.id) ||
              !step.id ||
              dependencies.some((id) => !outcomes.has(id))
            ? refuse(
                'invalid-dependency',
                'Step IDs must be unique and dependencies must precede the step.',
              )
            : await throughCommit(
                run(step.targetId, step.action, step.args, step.options),
              )
      results.push({ id: step.id, outcome })
      outcomes.set(step.id, outcome)
      if (target?.kind === 'field' && target.formId) {
        const edits = formEdits.get(target.formId) ?? []
        edits.push(step.id)
        formEdits.set(target.formId, edits)
      }
    }
    return results
  }

  return {
    journalEnabled: limit > 0,
    register,
    snapshot,
    query,
    act: run,
    actBatch,
    subscribe(listener) {
      if (isServer) return () => {}
      listeners.add(listener)
      const dispose = () => {
        listeners.delete(listener)
      }
      if (getOwner()) onCleanup(dispose)
      return dispose
    },
    journal: () => changes.map(({ entry }) => entry),
    recordHumanChange(targetId, previous, value) {
      const entry = lookup(targetId)
      if (entry) record(entry, previous, value, 'human')
    },
    sealDraft(formId) {
      for (const change of changes)
        if (change.formId === formId) change.undoable = false
      notify()
    },
    undo() {
      let change: Change | undefined
      for (let index = changes.length - 1; index >= 0; index--) {
        const item = changes[index]!
        if (item.undoable) {
          change = item
          break
        }
      }
      if (!change)
        return refuse(
          'nothing-to-undo',
          'There is no agent draft change to undo.',
        )
      const draft = change
      const entry = lookup(change.entry.targetId)
      if (!entry || entry.token !== change.token || !entry.target.draftAction)
        return refuse('stale', 'The edited field is no longer mounted.')
      const outcome = run(
        entry.target.id,
        entry.target.draftAction,
        change.entry.previous,
        { agent: change.entry.agent, reason: 'Undo draft change' },
        change,
      )
      if (outcome.status === 'pending')
        return {
          status: 'pending',
          settled: outcome.settled.then((result) => {
            if (result.status === 'accepted' || result.status === 'unchanged')
              draft.undoable = false
            return result
          }),
        }
      if (outcome.status === 'accepted' || outcome.status === 'unchanged')
        change.undoable = false
      return outcome
    },
  }
}
