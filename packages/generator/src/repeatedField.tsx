import { isFormColumnCount, isFormSpan } from './guards'
import { invalidInput } from './formValidation'
import type { GeneratorControlMessageProps } from './controlMessages'
import { resolveGeneratorMessages } from './messages'
import type { GeneratorMessageProps } from './messages'
import {
  For,
  Show,
  createMemo,
  createProjection,
  flush,
  onCleanup,
  untrack,
} from 'solid-js'
import { Button, FieldError, IconButton } from '@wfe/components/fields'
import { FieldGroup, FormActions, FormGrid } from '@wfe/components/form-layout'
import { Icon } from '@wfe/components/icon'
import { Tooltip } from '@wfe/components/tooltip'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FormScalar, FormRowErrors } from '@wfe/form'
import type {
  FormChoice,
  ReferenceBinding,
  RepeatedFieldBinding,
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
  entry?: RepeatedFieldBinding<RuntimeRow, never>['entry']
  removeEnabled?: (row: RuntimeRow) => boolean
  maxRows?: number
  scrollOnAdd?: boolean
  readOnly?: (field: string, row: RuntimeRow) => boolean
  disabled?: (field: string, row: RuntimeRow) => boolean
  choices?: Readonly<
    Record<string, (row: RuntimeRow) => readonly FormChoice<FormScalar>[]>
  >
  references?: Readonly<Record<string, ReferenceBinding<[row: RuntimeRow]>>>
  fields?: Readonly<Record<string, RuntimeCustomField>>
}
export type RowErrorMap = Readonly<Record<string, FormRowErrors<RuntimeRow>>>
export type RepeatedFieldAdapter = {
  rows: Accessor<readonly RuntimeRow[]>
  errors: Accessor<RowErrorMap | undefined>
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
      field.layout === 'compact' ||
      field.layout === 'inline',
    `unsupported repeated layout "${field.field}"`,
  )
  requireValue(
    field.columns === undefined || isFormColumnCount(field.columns),
    `unsupported repeated column count "${field.field}"`,
  )
  requireValue(
    field.entryRow === undefined ||
      field.entryRow === false ||
      (field.entryRow === true && field.layout === 'inline'),
    `entry row requires an inline layout for "${field.field}"`,
  )
  requireValue(
    field.scrollInline === undefined ||
      field.scrollInline === false ||
      (field.scrollInline === true && field.layout === 'inline'),
    `scrolling rows require an inline layout for "${field.field}"`,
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
    if (field.entryRow) {
      const entry = binding().entry
      requireValue(
        entry &&
          typeof entry.value === 'function' &&
          typeof entry.onValueChange === 'function' &&
          typeof entry.onAdd === 'function',
        `missing entry row binding "${identity}"`,
      )
    }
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
  const errorsByRow = createProjection<RowErrorMap>(
    () => props.adapter.errors() ?? {},
    {},
  )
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
  const entryId = () => `${props.id}-entry`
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
      element.matches(':disabled, [aria-disabled="true"]') ||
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
  function firstEditable(row: HTMLElement, invalidOnly = false) {
    const controls = row.querySelectorAll<HTMLElement>(
      ':scope > .ui-form-layout > .ui-form-grid [data-generator-field] :is(input:not([type="hidden"], [readonly]), textarea:not([readonly]), select, button):not([tabindex="-1"])',
    )
    return Array.from(controls).find(
      (control) =>
        eligible(control) &&
        (!invalidOnly ||
          control.matches('[data-ui-invalid-input]') ||
          control.closest('.ui-field[data-invalid]')),
    )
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
          ':scope > .ui-form-layout > .ui-form-grid :is(input:not([type="hidden"], [readonly]), textarea:not([readonly]), select, button):not([data-generator-remove-row], [tabindex="-1"], [aria-disabled="true"])',
        )
        const target =
          Array.from(controls).find(eligible) ??
          row.querySelector<HTMLElement>('[data-generator-remove-row]')
        if (eligible(target))
          target.focus({ preventScroll: !factory.scrollOnAdd })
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
  function addEntry(fromButton: boolean) {
    if (!alive || locked() || atLimit(model().length)) return
    flush()
    const entry = document.getElementById(entryId())
    if (!entry) return
    const added = binding().entry!.onAdd(Boolean(invalidInput(entry)))
    flush()
    if (added) {
      firstEditable(entry)?.focus()
    } else if (fromButton) {
      const target = firstEditable(entry, true) ?? firstEditable(entry)
      target?.focus()
    }
  }
  function entryKeyDown(event: KeyboardEvent) {
    const target = event.target
    if (
      event.key !== 'Enter' ||
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229 ||
      !(target instanceof HTMLElement) ||
      !target.closest('[data-generator-field]') ||
      target.closest('[aria-expanded="true"]') ||
      !target.matches(
        'input, textarea, select, button[role="combobox"], button[data-slot="select-trigger"]',
      )
    )
      return
    event.preventDefault()
    event.stopPropagation()
    if (!event.repeat) addEntry(false)
  }
  const groupErrorId = () => `${props.id}-error`
  const inline = () => description().layout === 'inline'
  const compact = () => inline() || description().layout === 'compact'
  const fieldCount = () => description().fields.length
  const columnCount = () => ({
    '--_ui-repeat-field-count': Math.max(1, fieldCount()),
  })
  const scrollingColumns = createMemo(() => {
    if (!description().scrollInline || !fieldCount()) return columnCount()
    const fields = description().fields
    return {
      ...columnCount(),
      '--_ui-repeat-reference-count': fields.filter(
        (field) => field.control === 'reference',
      ).length,
      '--_ui-repeat-tracks': fields
        .map((field) =>
          field.control === 'reference'
            ? 'var(--_ui-repeat-reference-track)'
            : 'var(--_ui-repeat-field-track)',
        )
        .join(' '),
    }
  })
  // Each row owns its controls and button. The headings, field viewports and
  // bottom scrollbar share the native horizontal offset, including in RTL.
  const fieldViewports = new Set<HTMLDivElement>()
  let fieldScrollLeft = 0
  function FieldViewport(view: {
    children?: JSX.Element
    scrollbar?: boolean
  }) {
    let viewport: HTMLDivElement | undefined
    onCleanup(() => {
      if (viewport) fieldViewports.delete(viewport)
      if (!fieldViewports.size) fieldScrollLeft = 0
    })
    return (
      <div
        class="ui-form-repeat-field-viewport"
        data-scrollbar={view.scrollbar ? '' : undefined}
        tabindex={view.scrollbar ? 0 : -1}
        role={view.scrollbar ? 'region' : undefined}
        aria-labelledby={view.scrollbar ? `${props.id}-label` : undefined}
        ref={(node) => {
          viewport = node
          fieldViewports.add(node)
          queueMicrotask(() => {
            if (fieldViewports.has(node)) node.scrollLeft = fieldScrollLeft
          })
        }}
        onScroll={(event) => {
          const source = event.currentTarget
          if (source.scrollLeft === fieldScrollLeft) return
          fieldScrollLeft = source.scrollLeft
          for (const peer of fieldViewports) {
            if (peer.scrollLeft !== fieldScrollLeft)
              peer.scrollLeft = fieldScrollLeft
          }
        }}
      >
        <div class="ui-form-repeat-entry-columns" data-scroll-inline="">
          {view.children}
        </div>
      </div>
    )
  }
  function FieldTracks(tracks: { children: JSX.Element }) {
    return (
      <Show when={description().scrollInline} fallback={tracks.children}>
        <FieldViewport>
          <div class="ui-form-repeat-fields">{tracks.children}</div>
        </FieldViewport>
      </Show>
    )
  }
  function ColumnLabels() {
    return (
      <div class="ui-form-repeat-header" aria-hidden="true">
        <FieldTracks>
          <For each={description().fields} keyed={(field) => field.field}>
            {(field) => (
              <span class="ui-label" data-ui-text="system">
                {descriptionLabel(field().label, field().field)}
              </span>
            )}
          </For>
        </FieldTracks>
      </div>
    )
  }
  function RowFields(rowProps: {
    id: string
    row: Accessor<RuntimeRow>
    errors: Accessor<FormRowErrors<RuntimeRow> | undefined>
    agentKey?: string
    setValue: (
      field: string,
      value: FormScalar,
      observe?: ObserveValue<FormScalar>,
    ) => void
  }) {
    return (
      <For each={description().fields} keyed={(field) => field.field}>
        {(field) => (
          <ScalarField
            renderers={props.renderers}
            controlMessages={props.controlMessages}
            field={field()}
            id={`${rowProps.id}-field-${keyPart(field().field)}`}
            agent={
              rowProps.agentKey === undefined
                ? undefined
                : agent?.rowField(rowProps.agentKey, field().field)
            }
            adapter={{
              value: () => rowProps.row()[field().field],
              error: () =>
                ownProperty(rowProps.errors()?.fields, field().field),
              setValue: (value, observe) =>
                rowProps.setValue(field().field, value, observe),
              choices: () =>
                ownProperty(binding().choices, field().field)?.(rowProps.row()),
              reference: () => {
                const source = ownProperty(binding().references, field().field)
                return typeof source === 'function'
                  ? source(rowProps.row())
                  : source
              },
              custom: () => ownProperty(binding().fields, field().field),
              row: rowProps.row,
              disabled: () =>
                props.adapter.disabled() ||
                rowDisabled(field().field, rowProps.row()),
              readOnly: props.adapter.readOnly,
              rowReadOnly: () => rowReadOnly(field().field, rowProps.row()),
            }}
          />
        )}
      </For>
    )
  }
  function AcceptedRows() {
    return (
      <For each={model()} keyed={(item) => item.key}>
        {(item, index) => {
          const key = untrack(() => item().key)
          const errors = () => ownProperty(errorsByRow, key)
          const removeAction = () => (
            <Show when={inline() || canRemove(item().row)}>
              <Tooltip>
                <Tooltip.Trigger
                  as={IconButton}
                  quiet={!description().scrollInline}
                  tone={description().scrollInline ? 'neutral' : undefined}
                  variant="inverted"
                  data-generator-remove-row=""
                  aria-label={messages.removeRowLabel(label(), index() + 1)}
                  aria-disabled={
                    inline() && (locked() || !canRemove(item().row))
                      ? 'true'
                      : undefined
                  }
                  disabled={!inline() && locked()}
                  onClick={(
                    event: MouseEvent & { currentTarget: HTMLButtonElement },
                  ) => remove(key, event.currentTarget)}
                >
                  <Icon name="cross" />
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content>{messages.removeRow}</Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip>
            </Show>
          )
          return (
            <FieldGroup
              id={rowId(key)}
              class={compact() ? 'ui-form-repeat-row' : undefined}
              framed={!inline()}
              title={messages.repeatedRowTitle(label(), index() + 1)}
              hideHeader={inline()}
              headerAction={inline() ? undefined : removeAction()}
              columns={inline() ? 1 : description().columns}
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
              <FieldTracks>
                <RowFields
                  id={rowId(key)}
                  row={() => item().row}
                  errors={errors}
                  agentKey={key}
                  setValue={(field, value, observe) =>
                    replaceRow(key, field, value, observe)
                  }
                />
              </FieldTracks>
              <Show when={inline()}>{removeAction()}</Show>
              <Show when={errors()?.row}>
                <FieldError id={`${rowId(key)}-error`} data-form-span="full">
                  {errors()?.row}
                </FieldError>
              </Show>
            </FieldGroup>
          )
        }}
      </For>
    )
  }
  function EntryRow() {
    const entry = () => binding().entry!
    const errors = () => entry().errors?.()
    const error = () => errors()?.row
    return (
      <FieldGroup
        id={entryId()}
        class="ui-form-repeat-row"
        title={messages.addRow}
        hideHeader
        framed={false}
        data-generator-entry-row={identity}
        aria-invalid={
          error() || Object.values(errors()?.fields ?? {}).some(Boolean)
            ? 'true'
            : undefined
        }
        aria-describedby={error() ? `${entryId()}-error` : undefined}
        ref={(node) => node.addEventListener('keydown', entryKeyDown, true)}
      >
        <FieldTracks>
          <RowFields
            id={entryId()}
            row={() => entry().value()}
            errors={errors}
            setValue={(field, value) => {
              const row = entry().value()
              if (
                !locked() &&
                !rowReadOnly(field, row) &&
                !rowDisabled(field, row)
              )
                entry().onValueChange({ ...row, [field]: value })
            }}
          />
        </FieldTracks>
        <Tooltip>
          <Tooltip.Trigger
            as={IconButton}
            quiet={!description().scrollInline}
            tone={description().scrollInline ? 'primary' : undefined}
            variant="filled"
            ref={(node: HTMLButtonElement) => {
              addButton = node
            }}
            data-generator-add-entry=""
            aria-label={messages.addRow}
            aria-disabled={atLimit(model().length) ? 'true' : undefined}
            disabled={locked()}
            onClick={() => addEntry(true)}
          >
            <Icon name="plus" />
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>{messages.addRow}</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip>
        <Show when={error()}>
          <FieldError id={`${entryId()}-error`} data-form-span="full">
            {error()}
          </FieldError>
        </Show>
      </FieldGroup>
    )
  }
  function RepeatSurface(surface: { children: JSX.Element }) {
    return (
      <div
        class="ui-form-repeat-surface"
        data-ui-section-decoration="neutral"
        data-ui-section-always=""
      >
        {surface.children}
      </div>
    )
  }
  function InlineSurface(surface: { framed: boolean; children: JSX.Element }) {
    return (
      <Show when={surface.framed} fallback={surface.children}>
        <RepeatSurface>
          <FormGrid class="ui-form-repeat ui-field-set" data-layout="inline">
            {surface.children}
          </FormGrid>
        </RepeatSurface>
      </Show>
    )
  }
  function AddRowAction() {
    return (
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
    )
  }
  function ScrollingGroup() {
    const titleId = () => `${props.id}-label`
    const helpId = () => `${props.id}-help`
    function GroupError() {
      return (
        <Show when={props.adapter.error()}>
          <FieldError id={groupErrorId()}>{props.adapter.error()}</FieldError>
        </Show>
      )
    }
    function Rows() {
      return (
        <>
          <Show when={description().entryRow}>
            <InlineSurface framed={!description().scrollInline}>
              <Show when={fieldCount() > 0}>
                <ColumnLabels />
              </Show>
              <EntryRow />
            </InlineSurface>
          </Show>
          <Show when={model().length > 0}>
            <InlineSurface framed={!description().scrollInline}>
              <Show when={!description().entryRow && fieldCount() > 0}>
                <ColumnLabels />
              </Show>
              <AcceptedRows />
            </InlineSurface>
          </Show>
        </>
      )
    }
    return (
      <div
        id={props.id}
        class={
          description().entryRow
            ? 'ui-form-repeat-group ui-form-repeat-entry'
            : 'ui-form-repeat-group'
        }
        role="group"
        data-form-span={description().span ?? 1}
        data-generator-field={identity}
        tabindex={-1}
        aria-labelledby={titleId()}
        aria-describedby={
          [
            description().help ? helpId() : undefined,
            props.adapter.error() ? groupErrorId() : undefined,
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
        aria-invalid={props.adapter.error() ? 'true' : undefined}
      >
        <div id={titleId()} class="ui-label" data-ui-text="system">
          {label()}
        </div>
        <Show when={description().help}>
          <div id={helpId()} class="ui-help">
            {description().help}
          </div>
        </Show>
        <Show when={description().scrollInline}>
          <GroupError />
        </Show>
        <Show when={description().entryRow || model().length > 0}>
          <Show
            when={description().scrollInline}
            fallback={
              <div class="ui-form-repeat-entry-scroll">
                <div class="ui-form-repeat-entry-scrollport">
                  <div
                    class="ui-form-repeat-entry-columns"
                    style={columnCount()}
                  >
                    <Rows />
                  </div>
                </div>
              </div>
            }
          >
            <RepeatSurface>
              <FormGrid
                class="ui-form-repeat ui-field-set ui-form-repeat-fields-panel"
                data-layout="inline"
                style={scrollingColumns()}
              >
                <Rows />
                <FieldViewport scrollbar />
              </FormGrid>
            </RepeatSurface>
          </Show>
        </Show>
        <Show when={!description().scrollInline}>
          <GroupError />
        </Show>
        <Show when={!description().entryRow}>
          <AddRowAction />
        </Show>
      </div>
    )
  }
  const group = () => (
    <FieldGroup
      id={props.id}
      class="ui-form-repeat"
      framed={inline()}
      data-layout={description().layout}
      style={compact() ? columnCount() : undefined}
      tabindex={-1}
      title={label()}
      hideHeader={inline()}
      help={description().help}
      span={description().span}
      data-generator-field={identity}
      disabled={props.adapter.disabled()}
      aria-invalid={props.adapter.error() ? 'true' : undefined}
      aria-describedby={props.adapter.error() ? groupErrorId() : undefined}
    >
      <Show when={compact() && fieldCount() > 0 && model().length > 0}>
        <ColumnLabels />
      </Show>
      <AcceptedRows />
      <Show when={props.adapter.error()}>
        <FieldError id={groupErrorId()}>{props.adapter.error()}</FieldError>
      </Show>
      <AddRowAction />
    </FieldGroup>
  )
  return (
    <Show
      when={description().entryRow || description().scrollInline}
      fallback={<DefaultGroup />}
    >
      <ScrollingGroup />
    </Show>
  )

  function DefaultGroup() {
    return (
      <Show when={inline()} fallback={group()}>
        <div
          class="ui-form-repeat-group"
          data-form-span={description().span ?? 1}
        >
          <div class="ui-label" data-ui-text="system" aria-hidden="true">
            {label()}
          </div>
          <RepeatSurface>{group()}</RepeatSurface>
        </div>
      </Show>
    )
  }
}
