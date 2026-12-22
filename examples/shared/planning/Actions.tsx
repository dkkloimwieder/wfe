import { createSignal, For, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { formatDisplayValue } from '@wfe/components'
import { DetailList } from '../workspace/DetailList'
import { z } from 'zod'
import { Dialog } from '@wfe/components/dialog'
import { Field, Label } from '@wfe/components/fields'
import { InlineAlert } from '@wfe/components/display'
import { Checkbox } from '@wfe/components/checkbox'
import { NumberInput } from '@wfe/components/number-input'
import { DateTimePicker } from '@wfe/components/date-time-picker'
import { FormActions, FormGrid } from '@wfe/components/form-layout'
import { nativeEvents } from '@wfe/components/events'
import { createAction, message, send, type ServiceError } from './api'
import { planningZone, words } from './format'
import { live } from './data'

export function CountList(props: {
  status: string
  counts: Record<string, number>
}) {
  return (
    <DetailList
      lines={[
        { field: 'Status', text: props.status },
        ...Object.entries(props.counts).map(([field, count]) => ({
          field: words(field),
          text: formatDisplayValue(count, 'number-grouped'),
        })),
      ]}
    />
  )
}
export function Errors(props: { error?: ServiceError }) {
  return (
    <Show when={props.error}>
      {(e) => (
        <InlineAlert tone="error" announce="assertive">
          {message(e().message)}
          <Show when={e().rows.length}>
            <ul>
              <For each={e().rows}>
                {(r) => (
                  <li>
                    {r.line !== undefined
                      ? 'Line ' + r.line
                      : r.row !== undefined
                        ? 'Row ' + (r.row + 1)
                        : ''}
                    {r.table && ' · ' + words(r.table)}
                    {r.field && ' · ' + words(r.field)} · {message(r.message)}
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </InlineAlert>
      )}
    </Show>
  )
}
export type DialogAction = ReturnType<typeof createAction> & {
  reloadOnClose: () => void
  close: () => void
}
export function ActionDialog(props: {
  onDismiss?: () => void
  label: string
  children: (action: DialogAction) => JSX.Element
}) {
  const action = createAction()
  let reload = false
  function close() {
    if (action.busy()) return
    if (reload) location.reload()
    else if (props.onDismiss) props.onDismiss()
    else setOpen(false)
  }
  const controls = {
    ...action,
    close,
    reloadOnClose: () => {
      reload = true
    },
  }
  const [open, setOpen] = createSignal(untrack(() => Boolean(props.onDismiss)))
  return (
    <Show when={live}>
      <Dialog
        open={open()}
        onOpenChange={(next) => {
          if (!next) close()
          else {
            action.clear()
            setOpen(true)
          }
        }}
      >
        <Show when={!props.onDismiss}>
          <Dialog.Trigger>{props.label}</Dialog.Trigger>
        </Show>
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>{props.label}</Dialog.Title>
            <Show when={open()}>{props.children(controls)}</Show>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
    </Show>
  )
}
export function Check(props: {
  label: string
  value: boolean
  disabled?: boolean
  change: (v: boolean) => void
}) {
  return (
    <Checkbox
      checked={props.value}
      disabled={props.disabled}
      onChange={props.change}
    >
      <Checkbox.Input />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label>{props.label}</Checkbox.Label>
    </Checkbox>
  )
}
export function Integer(props: {
  label: string
  value?: number
  min?: number
  change: (v: number | undefined) => void
}) {
  return (
    <Field>
      <Label>{props.label}</Label>
      <NumberInput
        required
        min={props.min ?? 1}
        step={1}
        value={props.value}
        onValueChange={props.change}
      />
    </Field>
  )
}
export function submit(work: () => void) {
  return nativeEvents<HTMLFormElement>({
    submit(event) {
      event.preventDefault()
      work()
    },
  })
}
const runResult = z.object({
  status: z.string(),
  run_id: z.string(),
  counts: z.record(z.string(), z.number()),
  warnings: z.array(z.string()),
})
export function RunForm(props: {
  label: string
  path: string
  snapshot: string
  days: number
  options: () => object
  action: DialogAction
  children: JSX.Element
}) {
  const [snapshot, setSnapshot] = createSignal<string | undefined>(
    untrack(() => props.snapshot),
  )
  const [days, setDays] = createSignal<number | undefined>(
    untrack(() => props.days),
  )
  const [result, setResult] = createSignal<z.infer<typeof runResult>>()
  const action = untrack(() => props.action)
  function pickerValue() {
    const value = snapshot()
    return value ? new Date(value).toISOString() : undefined
  }
  function run() {
    void action.perform(
      () =>
        send(
          props.path,
          { snapshot_at: snapshot(), horizon_days: days(), ...props.options() },
          runResult,
        ),
      (data) => {
        action.reloadOnClose()
        setResult(data)
      },
    )
  }
  return (
    <Show
      when={result()}
      fallback={
        <form ref={submit(run)}>
          <FormGrid>
            <Dialog.Description>
              A run continues if you close the page.
            </Dialog.Description>
            <Field>
              <Label>Snapshot time</Label>
              <DateTimePicker
                label="Snapshot time"
                required
                dateFormat="yyyy/MM/dd"
                timeFormat="HH:mm"
                timeZone={planningZone}
                value={pickerValue()}
                onValueChange={setSnapshot}
              />
            </Field>
            <Integer label="Horizon in days" value={days()} change={setDays} />
            {props.children}
            <Errors error={action.error()} />
            <FormActions
              primary={{
                type: 'submit',
                children: action.busy() ? 'Running…' : props.label,
                disabled: action.busy() || !snapshot() || !days(),
              }}
            >
              <Dialog.CloseButton aria-label="Cancel" disabled={action.busy()}>
                Cancel
              </Dialog.CloseButton>
            </FormActions>
          </FormGrid>
        </form>
      }
    >
      {(r) => (
        <FormGrid>
          <div role="status">
            <CountList status={words(r().status)} counts={r().counts} />
          </div>
          <Show when={r().warnings.length}>
            <ul>
              <For each={r().warnings}>
                {(warning) => <li>{message(warning)}</li>}
              </For>
            </ul>
          </Show>
          <FormActions
            primary={{
              children: 'Open run',
              onClick: () => location.assign('/runs/' + r().run_id),
            }}
          >
            <Dialog.CloseButton aria-label="Close">Close</Dialog.CloseButton>
          </FormActions>
        </FormGrid>
      )}
    </Show>
  )
}
