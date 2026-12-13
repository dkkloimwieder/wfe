import { isFormColumnCount, isFormSpan } from './guards'
import type { GeneratorControlMessageProps } from './controlMessages'
import { resolveGeneratorMessages } from './messages'
import type { GeneratorMessageProps } from './messages'
import { For, Show, createMemo, onCleanup, untrack } from 'solid-js'
import { Button, FieldError, IconButton } from '@wfe/components/fields'
import { FieldGroup, FormActions } from '@wfe/components/form-layout'
import { Icon } from '@wfe/components/icon'
import type { Accessor } from 'solid-js'
import type { FormScalar, FormRowErrors } from '@wfe/form'
import type {
  FormChoice,
  ReferenceBinding,
  RepeatedFieldDescription,
} from './types'
import { ScalarField, validateScalarDescription } from './scalarField'
import type {
  RuntimeScalarField,
  RuntimeCustomField,
  ScalarFieldRenderers,
} from './scalarField'
import type { AgentFieldBinding, ObserveValue } from './agent/binding'
import {
  descriptionLabel,
  keyPart,
  ownProperty,
  requireValue,
  uniqueIds,
} from './shared'

export type RuntimeRow = Readonly<Record<string, FormScalar>>
export type RuntimeRepeatedField = Omit<
  RepeatedFieldDescription<Record<string, FormScalar>>,
  'fields'
> & { fields: readonly RuntimeScalarField[] }
export type RuntimeRepeatedBinding = {
  rowKey: (row: RuntimeRow) => string
  createRow?: () => RuntimeRow
  removeEnabled?: (row: RuntimeRow) => boolean
  maxRows?: number
  readOnly?: (field: string, row: RuntimeRow) => boolean
  disabled?: (field: string, row: RuntimeRow) => boolean
  choices?: Readonly<
    Record<string, (row: RuntimeRow) => readonly FormChoice<FormScalar>[]>
  >
  references?: Readonly<Record<string, ReferenceBinding<[row: RuntimeRow]>>>
  fields?: Readonly<Record<string, RuntimeCustomField>>
}
export type RepeatedFieldAdapter = {
  rows: Accessor<readonly RuntimeRow[]>
  errors: Accessor<
    Readonly<Record<string, FormRowErrors<RuntimeRow>>> | undefined
  >
  error: Accessor<string | undefined>
  binding: Accessor<RuntimeRepeatedBinding | undefined>
  request: (
    rows: readonly RuntimeRow[],
    observe?: ObserveValue<readonly RuntimeRow[]>,
  ) => void
  disabled: Accessor<boolean>
  readOnly: Accessor<boolean>
}
export function validateRepeatedDescription(field: RuntimeRepeatedField) {
  descriptionLabel(field.label, field.field)
  requireValue(
    field.layout === undefined ||
      field.layout === 'stacked' ||
      field.layout === 'compact',
    `unsupported repeated layout "${field.field}"`,
  )
  requireValue(
    field.columns === undefined || isFormColumnCount(field.columns),
    `unsupported repeated column count "${field.field}"`,
  )
  uniqueIds(
    field.fields.map((child) => child.field),
    'repeated field',
  )
  for (const child of field.fields) {
    validateScalarDescription(child)
    requireValue(
      isFormSpan(child.span, field.columns ?? 1),
      `unsupported span for field "${child.field}"`,
    )
  }
}

export function RepeatedField(
  props: GeneratorMessageProps &
    GeneratorControlMessageProps & {
      field: RuntimeRepeatedField
      id: string
      adapter: RepeatedFieldAdapter
      renderers: ScalarFieldRenderers
      agent?: AgentFieldBinding
    },
) {
  const messages = resolveGeneratorMessages(() => props.messages)
  const identity = untrack(() => props.field.field)
  let alive = true,
    focusRequest = 0
  onCleanup(() => {
    alive = false
    focusRequest++
  })
  let addButton: HTMLButtonElement | undefined
  const binding = createMemo(() => {
    const value = props.adapter.binding()
    requireValue(
      value &&
        typeof value.rowKey === 'function' &&
        (value.createRow === undefined ||
          typeof value.createRow === 'function'),
      `missing repeated binding "${identity}"`,
    )
    return value
  })
  const description = createMemo(() => {
    const field = props.field
    requireValue(
      field.field === identity && field.control === 'repeat',
      `remount field "${identity}" to replace its control`,
    )
    validateRepeatedDescription(field)
    for (const child of field.fields) {
      if (child.control === 'custom')
        requireValue(
          Object.hasOwn(binding().fields ?? {}, child.field) &&
            typeof binding().fields?.[child.field] === 'function',
          `missing custom field "${child.field}"`,
        )
      if (child.control === 'select')
        requireValue(
          Object.hasOwn(binding().choices ?? {}, child.field) &&
            typeof binding().choices?.[child.field] === 'function',
          `missing choices for field "${child.field}"`,
        )
      if (child.control === 'reference')
        requireValue(
          ownProperty(binding().references, child.field),
          `missing reference source for field "${child.field}"`,
        )
    }
    return field
  })
  function items(rows: readonly RuntimeRow[]) {
    requireValue(
      Array.isArray(rows),
      `incompatible repeated field "${identity}"`,
    )
    const result = Array.from<RuntimeRow, { key: string; row: RuntimeRow }>(
      rows,
      (row) => {
        requireValue(
          row !== null && typeof row === 'object' && !Array.isArray(row),
          `invalid row for field "${identity}"`,
        )
        return { key: binding().rowKey(row), row }
      },
    )
    uniqueIds(
      result.map((item) => item.key),
      'repeated row',
    )
    return result
  }
  const model = createMemo(() => items(props.adapter.rows()))
  const label = () => descriptionLabel(description().label, identity)
  const locked = () => props.adapter.disabled() || props.adapter.readOnly()
  const canRemove = (row: RuntimeRow) =>
    binding().removeEnabled?.(row) !== false
  const atLimit = (count: number) => count >= (binding().maxRows ?? Infinity)
  const rowReadOnly = (field: string, row: RuntimeRow) =>
    Boolean(binding().readOnly?.(field, row))
  const rowDisabled = (field: string, row: RuntimeRow) =>
    Boolean(binding().disabled?.(field, row))
  const agent = untrack(() => props.agent)
  const recordCount = agent?.repeated(description, {
    count: () => props.adapter.rows().length,
    error: () => props.adapter.error(),
    disabled: () => props.adapter.disabled(),
    readOnly: () => props.adapter.readOnly(),
  })
  function requestRows(rows: readonly RuntimeRow[]) {
    props.adapter.request(
      rows,
      recordCount && {
        complete: (values) => {
          if (values) recordCount(values[0].length, values[1].length)
        },
      },
    )
  }
  const rowId = (key: string) => `${props.id}-row-${keyPart(key)}`
  function replaceRow(
    key: string,
    field: string,
    value: FormScalar,
    observe?: ObserveValue<FormScalar>,
  ) {
    if (!alive || locked()) {
      observe?.complete()
      return
    }
    const current = untrack(model)
    const row = current.find((item) => item.key === key)?.row
    if (!row || rowReadOnly(field, row) || rowDisabled(field, row)) {
      observe?.complete()
      return
    }
    const replace = (rows: typeof current) =>
      rows.map((item) =>
        item.key === key ? { ...item.row, [field]: value } : item.row,
      )
    const rowValue = (rows: readonly RuntimeRow[]) =>
      items(rows).find((item) => item.key === key)?.row[field]
    props.adapter.request(
      replace(current),
      observe && {
        before: (accepted) => {
          if (!alive || locked()) return false
          const row = items(accepted).find((item) => item.key === key)?.row
          return (
            !!row &&
            !rowReadOnly(field, row) &&
            !rowDisabled(field, row) &&
            (observe.before?.(row[field]) ?? true)
          )
        },
        update: (accepted) => replace(items(accepted)),
        complete: (values) =>
          observe.complete(
            values && [rowValue(values[0]), rowValue(values[1])],
          ),
      },
    )
  }
  function eligible(
    element: HTMLElement | null | undefined,
  ): element is HTMLElement {
    if (
      !element?.isConnected ||
      !document.getElementById(props.id)?.contains(element) ||
      element.matches(':disabled') ||
      element.closest('[hidden], [inert], [aria-hidden="true"]')
    )
      return false
    for (
      let ancestor: Element | null = element;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      const style = getComputedStyle(ancestor)
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse'
      )
        return false
    }
    return true
  }
  function add() {
    if (!alive || locked()) return
    const current = untrack(model)
    const factory = binding()
    if (!factory.createRow || atLimit(current.length)) return
    const row = factory.createRow()
    if (!alive || locked()) return
    const next = items([...current.map((item) => item.row), row])
    const key = next.at(-1)!.key
    const request = ++focusRequest
    requestRows(next.map((item) => item.row))
    if (typeof document === 'undefined') return
    queueMicrotask(() =>
      untrack(() => {
        if (
          !alive ||
          request !== focusRequest ||
          locked() ||
          document.activeElement !== addButton ||
          !model().some((item) => item.key === key)
        )
          return
        const row = document.getElementById(rowId(key))
        if (!row) return
        const controls = row.querySelectorAll<HTMLElement>(
          ':scope > .ui-form-layout > .ui-form-grid :is(input:not([type="hidden"], [readonly]), textarea:not([readonly]), select, button):not([tabindex="-1"], [aria-disabled="true"])',
        )
        const target =
          Array.from(controls).find(eligible) ??
          row.querySelector<HTMLElement>(
            ':scope > .ui-field-group-header > button',
          )
        if (eligible(target)) target.focus({ preventScroll: true })
      }),
    )
  }
  function remove(key: string, button: HTMLButtonElement) {
    if (!alive || locked()) return
    const current = untrack(model)
    const row = current.find((item) => item.key === key)?.row
    if (!row || !canRemove(row)) return
    const request = ++focusRequest
    const focused =
      typeof document !== 'undefined' && document.activeElement === button
    requestRows(
      current.filter((item) => item.key !== key).map((item) => item.row),
    )
    if (typeof document === 'undefined') return
    queueMicrotask(() =>
      untrack(() => {
        if (
          !alive ||
          request !== focusRequest ||
          !focused ||
          locked() ||
          model().some((item) => item.key === key) ||
          (document.activeElement !== document.body &&
            document.activeElement !== button)
        )
          return
        const target = eligible(addButton)
          ? addButton
          : document.getElementById(props.id)
        if (eligible(target)) target.focus({ preventScroll: true })
      }),
    )
  }
  const groupErrorId = () => `${props.id}-error`
  const compact = () => description().layout === 'compact'
  const fieldCount = () => description().fields.length
  return (
    <FieldGroup
      id={props.id}
      class="ui-form-repeat"
      framed={false}
      data-layout={compact() ? 'compact' : undefined}
      style={
        compact()
          ? { '--_ui-repeat-field-count': Math.max(1, fieldCount()) }
          : undefined
      }
      tabindex={-1}
      title={label()}
      help={description().help}
      span={description().span}
      data-generator-field={identity}
      disabled={props.adapter.disabled()}
      aria-invalid={props.adapter.error() ? 'true' : undefined}
      aria-describedby={props.adapter.error() ? groupErrorId() : undefined}
    >
      <Show when={compact() && fieldCount() > 0 && model().length > 0}>
        <div class="ui-form-repeat-header" aria-hidden="true">
          <For each={description().fields} keyed={(field) => field.field}>
            {(field) => (
              <span class="ui-label" data-ui-text="system">
                {descriptionLabel(field().label, field().field)}
              </span>
            )}
          </For>
        </div>
      </Show>
      <For each={model()} keyed={(item) => item.key}>
        {(item, index) => {
          const key = untrack(() => item().key)
          const errors = () => {
            const map = props.adapter.errors()
            return map && Object.hasOwn(map, key) ? map[key] : undefined
          }
          const removeLabel = () =>
            messages.removeRowLabel(label(), index() + 1)
          return (
            <FieldGroup
              id={rowId(key)}
              class={compact() ? 'ui-form-repeat-row' : undefined}
              title={messages.repeatedRowTitle(label(), index() + 1)}
              headerAction={
                <Show when={canRemove(item().row)}>
                  <IconButton
                    variant="ghost"
                    aria-label={removeLabel()}
                    title={messages.removeRow}
                    disabled={locked()}
                    onClick={(event) => remove(key, event.currentTarget)}
                  >
                    <Icon name="cross" />
                  </IconButton>
                </Show>
              }
              columns={description().columns}
              data-generator-row={key}
              aria-invalid={
                errors()?.row ||
                Object.values(errors()?.fields ?? {}).some(Boolean)
                  ? 'true'
                  : undefined
              }
              aria-describedby={
                errors()?.row ? `${rowId(key)}-error` : undefined
              }
            >
              <For each={description().fields} keyed={(field) => field.field}>
                {(field) => (
                  <ScalarField
                    renderers={props.renderers}
                    controlMessages={props.controlMessages}
                    field={field()}
                    id={`${rowId(key)}-field-${keyPart(field().field)}`}
                    agent={agent?.rowField(key, field().field)}
                    adapter={{
                      value: () => item().row[field().field],
                      error: () => {
                        const fields = errors()?.fields
                        return fields && Object.hasOwn(fields, field().field)
                          ? fields[field().field]
                          : undefined
                      },
                      setValue: (value, observe) =>
                        replaceRow(key, field().field, value, observe),
                      choices: () =>
                        ownProperty(
                          binding().choices,
                          field().field,
                        )?.(item().row),
                      reference: () => {
                        const source = ownProperty(
                          binding().references,
                          field().field,
                        )
                        return typeof source === 'function'
                          ? source(item().row)
                          : source
                      },
                      custom: () =>
                        ownProperty(binding().fields, field().field),
                      row: () => item().row,
                      disabled: () =>
                        props.adapter.disabled() ||
                        rowDisabled(field().field, item().row),
                      readOnly: props.adapter.readOnly,
                      rowReadOnly: () => rowReadOnly(field().field, item().row),
                    }}
                  />
                )}
              </For>
              <Show when={errors()?.row}>
                <FieldError id={`${rowId(key)}-error`} data-form-span="full">
                  {errors()?.row}
                </FieldError>
              </Show>
            </FieldGroup>
          )
        }}
      </For>
      <Show when={props.adapter.error()}>
        <FieldError id={groupErrorId()}>{props.adapter.error()}</FieldError>
      </Show>
      <Show when={binding().createRow !== undefined}>
        <FormActions>
          <Button
            ref={(node) => {
              addButton = node
            }}
            disabled={locked()}
            aria-disabled={atLimit(model().length) ? 'true' : undefined}
            onClick={add}
          >
            {messages.addRow}
          </Button>
        </FormActions>
      </Show>
    </FieldGroup>
  )
}
