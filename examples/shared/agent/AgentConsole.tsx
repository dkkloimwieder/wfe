import { createSignal, onSettled, untrack } from 'solid-js'
import {
  Button,
  Field,
  FormActions,
  FormGrid,
  Input,
  Label,
  Textarea,
} from '@wfe/components'
import { DashboardPanel } from '@wfe/components/layout'
import type {
  AgentJournalEntry,
  AgentOutcome,
  AgentRegistry,
  AgentSelector,
  AgentSnapshot,
} from '@wfe/agent'

function selector(text: string): AgentSelector | undefined {
  try {
    const value: unknown = JSON.parse(text)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return
    const entries: [string, unknown][] = Object.entries(value)
    if (
      !entries.every(
        ([key, entry]) =>
          typeof entry === 'string' &&
          (key === 'kind'
            ? ['field', 'form', 'action'].includes(entry)
            : key === 'id' || key === 'name'),
      )
    )
      return
    return value
  } catch {
    return undefined
  }
}

export function AgentConsole(props: {
  registry: AgentRegistry
  targetId?: string
}) {
  const registry = untrack(() => props.registry)
  const [view, setView] = createSignal<{
    snapshot: AgentSnapshot
    journal: readonly AgentJournalEntry[]
  }>({
    snapshot: { revision: 0, targets: [] },
    journal: [],
  })
  function refresh() {
    setView({
      snapshot: registry.snapshot(),
      journal: registry.journal(),
    })
  }
  registry.subscribe(refresh)
  onSettled(refresh)
  const [filter, setFilter] = createSignal('{"kind":"field"}')
  const [target, setTarget] = createSignal(() => props.targetId ?? '')
  const [action, setAction] = createSignal('set')
  const [argument, setArgument] = createSignal('')
  const [result, setResult] = createSignal<unknown>(null)
  let request = 0

  function query() {
    request++
    const input = selector(filter())
    setResult(
      input
        ? registry.query(input)
        : { message: 'Enter a selector with an ID, kind, or name.' },
    )
  }
  function show(outcome: AgentOutcome) {
    const id = ++request
    setResult(outcome.status === 'pending' ? { status: 'pending' } : outcome)
    if (outcome.status === 'pending')
      void outcome.settled.then((settled) => {
        if (id === request) setResult(settled)
      })
  }
  function act() {
    let args: unknown
    try {
      args = argument().trim() ? JSON.parse(argument()) : undefined
    } catch {
      request++
      setResult({ message: 'Enter a JSON argument or leave it blank.' })
      return
    }
    show(
      registry.act(target(), action(), args, {
        revision: view().snapshot.revision,
        agent: 'Console',
      }),
    )
  }
  const json = (value: unknown) => JSON.stringify(value, null, 2)
  return (
    <DashboardPanel title="Agent console" role="region">
      <FormGrid columns={2}>
        <Field data-form-span="full">
          <Label>Query selector (JSON)</Label>
          <Input value={filter()} onValueChange={setFilter} />
        </Field>
        <Field data-form-span="full">
          <Label>Target ID</Label>
          <Input value={target()} onValueChange={setTarget} />
        </Field>
        <Field>
          <Label>Action name</Label>
          <Input value={action()} onValueChange={setAction} />
        </Field>
        <Field>
          <Label>Argument (JSON)</Label>
          <Input value={argument()} onValueChange={setArgument} />
        </Field>
      </FormGrid>
      <FormActions>
        <Button onClick={query}>Query</Button>
        <Button onClick={act}>Act</Button>
        <Button onClick={() => show(registry.undo())}>Undo</Button>
      </FormActions>
      <Field readonly>
        <Label>Outcome</Label>
        <Textarea rows={4} value={json(result())} />
      </Field>
      <Field readonly>
        <Label>Live snapshot</Label>
        <Textarea rows={8} value={json(view().snapshot)} />
      </Field>
      <Field readonly>
        <Label>Draft journal</Label>
        <Textarea rows={5} value={json(view().journal)} />
      </Field>
    </DashboardPanel>
  )
}
