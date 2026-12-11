import { descriptionLabel } from '../shared'
import { createEffect, onCleanup } from 'solid-js'
import type { FormOutcome } from '@wfe/form'
import type {
  AgentAction,
  AgentFailure,
  AgentOutcome,
  AgentRegistry,
  AgentSettledOutcome,
} from '@wfe/agent'
import type { AgentFieldBinding, AgentFormBinding } from './binding'

const pathPart = (key: string) =>
  key.replaceAll('~', '~0').replaceAll('/', '~1')
const noArguments = { type: 'none' } as const
const reportFailure = (
  code: Exclude<AgentFailure['code'], 'stale'>,
  message: string,
): AgentFailure => ({ status: 'refused', code, message })

const submissionMessages = {
  invalid: 'The form has validation errors.',
  rejected: 'The application rejected the submission.',
  cancelled: 'The submission was cancelled.',
  disposed: 'The form was unmounted.',
  error: 'The application could not submit the form.',
} satisfies Record<Exclude<FormOutcome['status'], 'success'>, string>

type FieldRule = Pick<AgentAction, 'args' | 'validate'>

export function connectForm(
  registry: AgentRegistry,
  identity: string,
  options: {
    observeDrafts: boolean
    hidden: () => boolean
    fieldRule: (id: string) => FieldRule | undefined
  },
): AgentFormBinding {
  const formId = `form/${pathPart(identity)}`
  let pending = () => false

  function field(
    id: string,
    parentId: string,
    inheritedSecret = () => false,
  ): AgentFieldBinding {
    let secret = inheritedSecret
    return {
      scalar(description, adapter) {
        secret = () =>
          inheritedSecret() ||
          !!description().secret ||
          description().control === 'password'
        function rules(): FieldRule | undefined {
          const current = description()
          switch (current.control) {
            case 'text':
            case 'textarea':
              return { args: { type: 'string' } }
            case 'checkbox':
            case 'switch':
              return { args: { type: 'boolean' } }
            case 'number':
              return {
                args: {
                  type: 'number',
                  min: current.min,
                  max: current.max,
                  // Description checks allow the blank policy only on decimal fields.
                  empty:
                    current.empty === 'reject' || current.empty === 'blank'
                      ? undefined
                      : current.empty,
                },
              }
            case 'select':
              return {
                args: {
                  type: 'string',
                  choices: adapter
                    .choices()
                    .filter((item) => !item.disabled)
                    .map((item) => item.value),
                },
              }
            default:
              return options.fieldRule(id)
          }
        }
        registry.register({
          id,
          parentId,
          formId,
          kind: 'field',
          draftAction: 'set',
          read: () => ({
            name: descriptionLabel(description().label, description().field),
            secret: secret(),
            hidden: options.hidden(),
            disabled: adapter.disabled(),
            readonly: adapter.readOnly(),
            required: description().required,
            error: adapter.error(),
            pending: pending(),
          }),
          value: adapter.value,
          actions: (): Readonly<Record<string, AgentAction>> => {
            if (!options.observeDrafts || secret()) return {}
            const rule = rules()
            if (!rule) return {}
            return {
              set: {
                ...rule,
                run(args, context): AgentOutcome {
                  const value =
                    rule.args.type === 'number' &&
                    rule.args.empty === 'undefined' &&
                    args === null
                      ? undefined
                      : args
                  let immediate: AgentSettledOutcome | undefined
                  let settle!: (outcome: AgentSettledOutcome) => void
                  const settled = new Promise<AgentSettledOutcome>(
                    (resolve) => {
                      settle = resolve
                    },
                  )
                  let refused: AgentFailure | undefined
                  adapter.request(value, {
                    before: () => {
                      refused = context.check()
                      return !refused
                    },
                    complete(values) {
                      if (!values)
                        immediate =
                          refused ??
                          reportFailure(
                            'cancelled',
                            'The draft request was discarded.',
                          )
                      else {
                        const [previous, accepted] = values
                        if (!Object.is(previous, accepted)) {
                          context.recordChange(previous, accepted)
                          immediate = {
                            status: 'accepted',
                            value: accepted ?? null,
                          }
                        } else if (Object.is(value, accepted)) {
                          immediate = {
                            status: 'unchanged',
                            value: accepted ?? null,
                          }
                        } else {
                          immediate = reportFailure(
                            'rejected-update',
                            'The application kept the previous draft value.',
                          )
                        }
                      }
                      settle(immediate)
                    },
                  })
                  return immediate ?? { status: 'pending', settled }
                },
              },
            }
          },
        })
        if (!options.observeDrafts || !registry.journalEnabled) return undefined
        let mounted = true
        onCleanup(() => {
          mounted = false
        })
        return (value) => {
          if (secret() || options.hidden()) adapter.request(value)
          else
            adapter.request(value, {
              complete: (values) => {
                if (mounted && values)
                  registry.recordHumanChange(id, values[0], values[1])
              },
            })
        }
      },
      repeated(description, adapter) {
        secret = () => inheritedSecret() || !!description().secret
        registry.register({
          id,
          parentId,
          formId,
          kind: 'field',
          read: () => ({
            name: descriptionLabel(description().label, description().field),
            secret: secret(),
            hidden: options.hidden(),
            disabled: adapter.disabled(),
            readonly: adapter.readOnly(),
            error: adapter.error(),
            pending: pending(),
          }),
          value: adapter.count,
        })
        return options.observeDrafts && registry.journalEnabled
          ? (before, after) => registry.recordHumanChange(id, before, after)
          : undefined
      },
      rowField: (rowId, key) =>
        field(
          `${id}/row/${pathPart(rowId)}/field/${pathPart(key)}`,
          id,
          secret,
        ),
    }
  }

  return {
    form(read) {
      pending = () => read().pending
      if (registry.journalEnabled) {
        createEffect(
          () => read().phase,
          (phase) => {
            if (phase === 'success') registry.sealDraft(formId)
          },
          { transparent: true },
        )
      }
      registry.register({
        id: formId,
        kind: 'form',
        read: () => {
          const state = read()
          return {
            name: state.name,
            pending: state.pending,
            invalid:
              !!state.error ||
              state.phase === 'invalid' ||
              state.phase === 'rejected',
            error:
              state.error && state.hasSecrets
                ? 'The form has validation errors.'
                : state.error,
            hidden: options.hidden(),
          }
        },
      })
    },
    field: (key) => field(`${formId}/field/${pathPart(key)}`, formId),
    action(binding) {
      const submit = binding.submit
      registry.register({
        id: `${formId}/action/${pathPart(binding.id)}`,
        kind: 'action',
        parentId: formId,
        formId,
        submission: submit,
        read: () => ({
          name: binding.name(),
          disabled: binding.disabled(),
          hidden: options.hidden() || binding.hidden(),
          pending: submit && pending(),
        }),
        actions: () => ({
          [submit ? 'submit' : 'run']: {
            args: noArguments,
            run(): AgentOutcome {
              if (binding.submit) {
                if (binding.invalidInput())
                  return reportFailure(
                    'invalid-input',
                    'A form control contains an invalid draft.',
                  )
                return {
                  status: 'pending',
                  settled: binding
                    .run()
                    .then((result): AgentSettledOutcome =>
                      result.status === 'success'
                        ? { status: 'accepted', value: null }
                        : reportFailure(
                            result.status,
                            submissionMessages[result.status],
                          ),
                    ),
                }
              }
              const result: unknown = binding.run()
              if (
                result &&
                typeof result === 'object' &&
                'then' in result &&
                typeof result.then === 'function'
              )
                return {
                  status: 'pending',
                  settled: Promise.resolve(result).then(
                    () => ({ status: 'accepted', value: null }),
                    () =>
                      reportFailure('error', 'The application action failed.'),
                  ),
                }
              return { status: 'accepted', value: null }
            },
          },
        }),
      })
    },
  }
}
