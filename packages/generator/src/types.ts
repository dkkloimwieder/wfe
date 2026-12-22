import type { TableMessages } from '@wfe/components/table'
import type { Accessor, Component } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ValueFormat,
  ValueFormatOptions,
  DateInputFormat,
  TimeInputFormat,
  DateTimeDisambiguation,
  DateTimePickerProps,
  TimePickerProps,
  ButtonTone,
  FormColumns,
  FormSpan,
  ButtonVariant,
} from '@wfe/components'
import type { DashboardShellProps } from '@wfe/components/layout'
import type {
  ReferenceSelectOption,
  ReferenceSelectProps,
} from '@wfe/components/reference-select'
import type {
  NativeColumn,
  NativeRow,
  NativeTable,
  ReadOnlyTable,
  TableWorkspaceProps,
} from '@wfe/components/table'
import type {
  FormContract,
  FormErrors,
  FormRowErrors,
  FormScalar,
  FormShape,
} from '@wfe/form'
import type { GeneratorControlMessageProps } from './controlMessages'
import type { GeneratorMessageProps } from './messages'

export type ActionDescription = Readonly<{
  id: string
  label?: string
  variant?: ButtonVariant
  tone?: ButtonTone
  iconOnly?: boolean
}>
export type ActionBinding = Readonly<{
  run: () => void
  icon?: Component
  disabled?: Accessor<boolean>
  hidden?: Accessor<boolean>
}>
export type ViewStatus = Readonly<{ loading?: boolean; error?: string }>

type ActionIds<D> = D extends { actions: readonly ActionDescription[] }
  ? D['actions'][number]['id']
  : never
type ActionBindings<D> = [ActionIds<D>] extends [never]
  ? { actions?: never }
  : { actions: Readonly<{ [Id in ActionIds<D>]: ActionBinding }> }

type FieldKey<T> = Extract<keyof T, string>
export type DateControlDescription = {
  control: 'date'
  dateFormat?: DateInputFormat
  locale?: string
  min?: string
  max?: string
  startOfWeek?: number
}
export type TimeControlDescription = {
  control: 'time'
  /** Defaults to 'clock'. The 'columns' view is deprecated. */
  timeView?: TimePickerProps['timeView']
  timeFormat?: TimeInputFormat
  locale?: string
  min?: string
  max?: string
}
export type DateTimeControlDescription = Omit<
  DateControlDescription,
  'control'
> & {
  control: 'datetime'
  /** Defaults to 'clock'. The 'columns' view is deprecated. */
  timeView?: DateTimePickerProps['timeView']
  timeFormat?: TimeInputFormat
  timeZone?: string
  compact?: boolean
  disambiguation?: DateTimeDisambiguation
}
export type NumberControlDescription = {
  control: 'number'
  min?: number
  max?: number
}
export type DecimalControlDescription = {
  control: 'decimal'
  min?: string
  max?: string
  maxFractionDigits?: number
}
type NumericControl<V, Value, Description> = [
  Exclude<V, null | undefined>,
] extends [Value]
  ? Value extends Exclude<V, null | undefined>
    ? Description &
        ([V] extends [Value]
          ? { empty?: 'reject' | (Value extends string ? 'blank' : never) }
          : | (undefined extends V ? { empty: 'undefined' } : never)
            | (null extends V ? { empty: 'null' } : never))
    : never
  : never

type BuiltInControl<V> =
  | NumericControl<V, number, NumberControlDescription>
  | NumericControl<V, string, DecimalControlDescription>
  | ([V] extends [string]
      ? | { control: 'select' }
        | (string extends V
            ? | { control: 'text' | 'textarea' }
              | { control: 'password' }
              | { control: 'reference' }
              | DateControlDescription
              | TimeControlDescription
              | DateTimeControlDescription
            : never)
      : [V] extends [boolean]
        ? boolean extends V
          ? { control: 'checkbox' | 'switch' }
          : never
        : never)

export type FieldPresentation = Readonly<{
  label?: string
  format?: ValueFormat
  formatOptions?: Readonly<ValueFormatOptions>
  /** The value display alignment. Numbers and number formats align at the end. */
  align?: 'start' | 'end'
  help?: string
  required?: boolean
  secret?: boolean
  span?: FormSpan
}>

export type ScalarFieldDescription<T extends object> = {
  [K in FieldKey<T>]: T[K] extends FormScalar
    ? Readonly<
        { field: K } & FieldPresentation &
          (BuiltInControl<T[K]> | { control: 'custom' })
      >
    : never
}[FieldKey<T>]

export type RepeatedFieldDescription<Row extends object> = Readonly<{
  field: string
  control: 'repeat'
  label?: string
  help?: string
  secret?: boolean
  /** Use inline to place the removal action after the fields in wide containers. */
  layout?: 'stacked' | 'compact' | 'inline'
  /** Keep inline fields at their minimum column width and scroll the rows together. */
  scrollInline?: boolean
  /** Show an entry draft above the accepted rows. Defaults to false. Requires inline layout and an entry binding. */
  entryRow?: boolean
  columns?: FormColumns
  span?: FormSpan
  fields: readonly ScalarFieldDescription<Row>[]
}>
export type FormFieldDescription<T extends object & FormShape<T>> = {
  [K in FieldKey<T>]: T[K] extends readonly (infer Row)[]
    ? Row extends object
      ? Omit<RepeatedFieldDescription<Row>, 'field'> & { readonly field: K }
      : never
    : Extract<ScalarFieldDescription<T>, { field: K }>
}[FieldKey<T>]

export type FormGroupDescription<Key extends string = string> = Readonly<{
  id: string
  title: string
  help?: string
  columns?: FormColumns
  span?: FormSpan
  fields: readonly Key[]
}>
export type FormLayoutDescription<Key extends string = string> = Readonly<{
  columns?: FormColumns
  groups?: readonly FormGroupDescription<Key>[]
  /** Two columns of keys to show before the remaining fields. */
  fieldColumns?: readonly [readonly Key[], readonly Key[]]
}>

export type FormDescription<T extends object & FormShape<T>> = Readonly<{
  id: string
  title?: string
  fields: readonly FormFieldDescription<T>[]
  layout?: FormLayoutDescription<FieldKey<T>>
  submit?: ActionDescription
  actions?: readonly ActionDescription[]
}>

export type FormChoice<V> = Readonly<{
  value: V
  label: string
  disabled?: boolean
}>
export type FormReferenceSource = Readonly<
  Pick<
    ReferenceSelectProps,
    | 'onSearch'
    | 'onLoadMore'
    | 'options'
    | 'pending'
    | 'hasMore'
    | 'pageSize'
    | 'minSearchLength'
    | 'searchDelay'
  > & {
    /** The option for the accepted record ID, even outside the current page. */
    selected?: ReferenceSelectOption | null
  }
>
export type ReferenceBinding<Args extends unknown[] = []> =
  FormReferenceSource | ((...args: Args) => FormReferenceSource)

export type CustomFieldProps<T, K extends keyof T> = Readonly<{
  id: string
  field: K
  value: T[K]
  onValueChange: (requested: T[K]) => void
  disabled: boolean
  readOnly: boolean
  /** The accepted row inside a repeated group. */
  row?: Readonly<T>
}>

type FieldsOf<D> = D extends { fields: readonly (infer F)[] } ? F : never
type FieldsUsing<T, D, Control extends string> =
  Extract<FieldsOf<D>, { control: Control }> extends infer F
    ? F extends { field: infer K extends keyof T }
      ? K
      : never
    : never

type ChoiceBindings<T, D, Args extends unknown[] = []> = [
  FieldsUsing<T, D, 'select'>,
] extends [never]
  ? { choices?: never }
  : {
      choices: Readonly<{
        [K in FieldsUsing<T, D, 'select'>]: (
          ...args: Args
        ) => readonly FormChoice<T[K]>[]
      }>
    }
type ReferenceBindings<T, D, Args extends unknown[] = []> = [
  FieldsUsing<T, D, 'reference'>,
] extends [never]
  ? { references?: never }
  : {
      references: Readonly<{
        [K in FieldsUsing<T, D, 'reference'>]: ReferenceBinding<Args>
      }>
    }
type CustomFieldBindings<T, D, Props = unknown> = [
  FieldsUsing<T, D, 'custom'>,
] extends [never]
  ? { fields?: never }
  : {
      fields: Readonly<{
        [K in FieldsUsing<T, D, 'custom'>]: Component<
          CustomFieldProps<T, K> & Props
        >
      }>
    }

type RepeatedRow<
  T,
  K extends keyof T,
> = T[K] extends readonly (infer Row extends object)[] ? Row : never
export type RepeatedFieldBinding<Row extends object, D> = Readonly<{
  rowKey: (row: Readonly<Row>) => string
  createRow?: () => Row
  /** Supply the draft, validation feedback, and actions for an opted-in entry row. */
  entry?: Readonly<{
    value: Accessor<Readonly<Row>>
    errors?: Accessor<FormRowErrors<Row> | undefined>
    onValueChange: (row: Row) => void
    /** Return true after accepting the row and resetting the draft. */
    onAdd: (hasInvalidInput: boolean) => boolean
  }>
  removeEnabled?: (row: Readonly<Row>) => boolean
  maxRows?: number
  /** Scroll the first control of a new row into view when it receives focus. */
  scrollOnAdd?: boolean
  readOnly?: (field: FieldKey<Row>, row: Readonly<Row>) => boolean
  disabled?: (field: FieldKey<Row>, row: Readonly<Row>) => boolean
}> &
  ChoiceBindings<Row, D, [row: Readonly<Row>]> &
  ReferenceBindings<Row, D, [row: Readonly<Row>]> &
  CustomFieldBindings<Row, D, { readonly row: Readonly<Row> }>
type RepeatedBindings<T, D> = [FieldsUsing<T, D, 'repeat'>] extends [never]
  ? { repeated?: never }
  : {
      repeated: Readonly<{
        [K in FieldsUsing<T, D, 'repeat'>]: RepeatedFieldBinding<
          RepeatedRow<T, K>,
          Extract<FieldsOf<D>, { field: K }>
        >
      }>
    }

export type FormViewBindings<
  T extends object & FormShape<T>,
  D extends FormDescription<T>,
> = Readonly<{
  form: FormContract<T>
  /**
   * Errors that the application computes from the current values.
   * A field shows its error after the user leaves the field or tries to submit.
   * A form error shows after a submit attempt. Any error blocks view submission.
   */
  validation?: Accessor<FormErrors<T>>
  submitDisabled?: Accessor<boolean>
  submitHidden?: Accessor<boolean>
  submitIcon?: Component
  status?: Accessor<ViewStatus>
  disabled?: (field: FieldKey<T>) => boolean
  readOnly?: (field: FieldKey<T>) => boolean
}> &
  ActionBindings<D> &
  ChoiceBindings<T, D> &
  ReferenceBindings<T, D> &
  CustomFieldBindings<T, D> &
  RepeatedBindings<T, D>

export type FormViewProps<
  T extends object & FormShape<T>,
  D extends FormDescription<T>,
> = GeneratorMessageProps &
  GeneratorControlMessageProps & {
    description: D
    bindings: FormViewBindings<T, D>
    /** Associate an external submit button with this form. */
    id?: string
    /** Use shared section spacing for the generated fields. */
    spacing?: 'fields' | 'sections'
    /** Replace the generated actions with a footer inside the form. */
    footer?: JSX.Element
    'aria-label'?: string
    /**
     * ID of an existing element that names the form, such as a dialog title.
     * When set, the form omits its own title heading and `aria-label`.
     * A blank value is a configuration error.
     */
    'aria-labelledby'?: string
  }

export type ColumnPresentation = Readonly<{
  sortable?: boolean
  filterable?: boolean
  label?: string
  renderer?: string
  format?: ValueFormat
  formatOptions?: Readonly<ValueFormatOptions>
}>
export type TableDescription = Readonly<{
  id: string
  title?: string
  columns: Readonly<Record<string, ColumnPresentation>>
  controls?: Parameters<typeof ReadOnlyTable<unknown, unknown>>[0]['controls']
  controlsPlacement?: TableWorkspaceProps['controlsPlacement']
  actions?: readonly ActionDescription[]
}>
export type CustomCellProps<Row, Meta> = Readonly<{
  row: NativeRow<Row>
  value: unknown
  column: NativeColumn<Row, Meta>
}>
type RendererIds<D extends TableDescription> = {
  [K in keyof D['columns']]: D['columns'][K] extends {
    renderer: infer Id extends string
  }
    ? Id
    : never
}[keyof D['columns']]
type CellBindings<Row, Meta, D extends TableDescription> = [
  RendererIds<D>,
] extends [never]
  ? { cells?: never }
  : {
      cells: Readonly<{
        [Id in RendererIds<D>]: Component<CustomCellProps<Row, Meta>>
      }>
    }

export type TableViewBindings<
  Row,
  Meta,
  D extends TableDescription,
> = Readonly<{
  messages?: Partial<TableMessages>
  table: NativeTable<Row, Meta>
  /** Stable application component; remount the view to replace it. */
  toolbarActions?: Component
  headerAliases?: Accessor<
    Readonly<Partial<Record<Extract<keyof D['columns'], string>, string>>>
  >
  status?: Accessor<ViewStatus>
}> &
  Pick<
    Parameters<typeof ReadOnlyTable<Row, Meta>>[0],
    | 'pagination'
    | 'selection'
    | 'rowDetails'
    | 'width'
    | 'headerEnd'
    | 'onApplyFilters'
    | 'filter'
    | 'groupable'
    | 'columnAlignment'
    | 'onColumnAlignmentChange'
    | 'headerEnabled'
    | 'footerEnabled'
    | 'controlsEnabled'
    | 'refreshEnabled'
    | 'controlsResizable'
    | 'controlsSize'
    | 'onControlsSizeChange'
    | 'controlsCollapsed'
    | 'onControlsCollapsedChange'
  > &
  ActionBindings<D> &
  CellBindings<Row, Meta, D>

export type PanelDescription<ViewId extends string = string> = Readonly<{
  id: string
  view: ViewId
  title?: string
  fill?: boolean
}>
export type LayoutDescription<ViewId extends string = string> = Readonly<{
  id: string
  title?: string
  navigationLabel?: string
  contextLabel?: string
  footerLabel?: string
  scroll?: DashboardShellProps['scroll']
  columns?: 1 | 2
  panels: readonly PanelDescription<ViewId>[]
  navigation?: readonly PanelDescription<ViewId>[]
  context?: readonly PanelDescription<ViewId>[]
  footer?: readonly PanelDescription<ViewId>[]
  actions?: readonly ActionDescription[]
}>
type PanelsOf<D> =
  | (D extends { panels: readonly (infer P)[] } ? P : never)
  | (D extends { navigation: readonly (infer P)[] } ? P : never)
  | (D extends { context: readonly (infer P)[] } ? P : never)
  | (D extends { footer: readonly (infer P)[] } ? P : never)
type ViewIds<D> =
  PanelsOf<D> extends { view: infer Id extends string } ? Id : never
export type LayoutViewBindings<D extends LayoutDescription> = Readonly<{
  views: Readonly<{ [Id in ViewIds<D>]: () => JSX.Element }>
}> &
  ActionBindings<D>

export type DetailFieldDescription<T extends object> = Readonly<{
  field: Extract<keyof T, string>
  label?: string
  help?: string
  format?: ValueFormat
  formatOptions?: Readonly<ValueFormatOptions>
  /** The value alignment. Numbers and number formats align at the end. */
  align?: 'start' | 'end'
  span?: FormSpan
}>
export type DetailDescription<T extends object> = Readonly<{
  id: string
  title?: string
  columns?: FormColumns
  fields: readonly DetailFieldDescription<T>[]
  actions?: readonly ActionDescription[]
}>
export type DetailViewBindings<
  T extends object,
  D extends DetailDescription<T>,
> = Readonly<{
  record: Accessor<Readonly<T>>
  status?: Accessor<ViewStatus>
}> &
  ActionBindings<D>
export type RecordKey = string | number
export type DeleteDescription = Readonly<{
  id: string
  title: string
  confirmation: string
  triggerLabel?: string
  confirmLabel?: string
  cancelLabel?: string
}>
export type DeleteViewBindings<Key extends RecordKey> = Readonly<{
  recordKey: Accessor<Key>
  onConfirm: (key: Key) => void
  disabled?: Accessor<boolean>
  status?: Accessor<ViewStatus>
}>
