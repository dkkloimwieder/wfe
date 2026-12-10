// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  ActionBinding,
  ActionDescription,
  ChartAxisDescription,
  ChartDescription,
  ChartLayerDescription,
  ChartViewBindings,
  checkboxField,
  ColumnPresentation,
  createFormView,
  CustomCellProps,
  customField,
  CustomFieldProps,
  dateField,
  dateTimeField,
  DecimalControlDescription,
  decimalField,
  DeleteDescription,
  DeleteView,
  DeleteViewBindings,
  DetailDescription,
  DetailFieldDescription,
  DetailView,
  DetailViewBindings,
  FormChoice,
  FormDescription,
  FormFieldDescription,
  FormFieldRenderers,
  FormGroupDescription,
  FormLayoutDescription,
  FormReferenceSource,
  FormView,
  FormViewBindings,
  GeneratorControlMessageProps,
  GeneratorControlMessages,
  GeneratorMessageProps,
  generatorMessages,
  GeneratorMessages,
  GridBindings,
  GridCellChange,
  GridColumnDescription,
  GridColumnId,
  GridDescription,
  GridRowDescription,
  GridRowId,
  GridView,
  GridViewProps,
  LayoutDescription,
  LayoutView,
  LayoutViewBindings,
  NumberControlDescription,
  numberField,
  PanelDescription,
  passwordField,
  RecordKey,
  referenceField,
  RepeatedFieldBinding,
  RepeatedFieldDescription,
  repeatField,
  ScalarFieldDescription,
  selectField,
  switchField,
  TableDescription,
  TableView,
  TableViewBindings,
  textareaField,
  textField,
  TimeControlDescription,
  timeField,
  ViewStatus,
} from '@wfe/generator'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    ActionBinding: ActionBinding
    ActionDescription: ActionDescription
    ChartAxisDescription: ChartAxisDescription<{ id: string; value: string }>
    ChartDescription: ChartDescription
    ChartLayerDescription: ChartLayerDescription<{ id: string; value: string }>
    ChartViewBindings: ChartViewBindings<{ id: string; value: string }>
    checkboxField: typeof checkboxField
    ColumnPresentation: ColumnPresentation
    createFormView: typeof createFormView
    CustomCellProps: CustomCellProps<unknown, unknown>
    customField: typeof customField
    CustomFieldProps: CustomFieldProps<{ id: string; value: string }, 'value'>
    dateField: typeof dateField
    dateTimeField: typeof dateTimeField
    DecimalControlDescription: DecimalControlDescription
    decimalField: typeof decimalField
    DeleteDescription: DeleteDescription
    DeleteView: typeof DeleteView
    DeleteViewBindings: DeleteViewBindings<string>
    DetailDescription: DetailDescription<{ id: string; value: string }>
    DetailFieldDescription: DetailFieldDescription<{
      id: string
      value: string
    }>
    DetailView: typeof DetailView
    DetailViewBindings: DetailViewBindings<
      { id: string; value: string },
      import('@wfe/generator').DetailDescription<{ id: string; value: string }>
    >
    FormChoice: FormChoice<unknown>
    FormDescription: FormDescription<{ id: string; value: string }>
    FormFieldDescription: FormFieldDescription<{ id: string; value: string }>
    FormFieldRenderers: FormFieldRenderers
    FormGroupDescription: FormGroupDescription
    FormLayoutDescription: FormLayoutDescription
    FormReferenceSource: FormReferenceSource
    FormView: typeof FormView
    FormViewBindings: FormViewBindings<
      { id: string; value: string },
      import('@wfe/generator').FormDescription<{ id: string; value: string }>
    >
    GeneratorControlMessageProps: GeneratorControlMessageProps
    GeneratorControlMessages: GeneratorControlMessages
    GeneratorMessageProps: GeneratorMessageProps
    generatorMessages: typeof generatorMessages
    GeneratorMessages: GeneratorMessages
    GridBindings: GridBindings
    GridCellChange: GridCellChange
    GridColumnDescription: GridColumnDescription
    GridColumnId: GridColumnId<import('@wfe/generator').GridDescription>
    GridDescription: GridDescription
    GridRowDescription: GridRowDescription
    GridRowId: GridRowId<import('@wfe/generator').GridDescription>
    GridView: typeof GridView
    GridViewProps: GridViewProps
    LayoutDescription: LayoutDescription
    LayoutView: typeof LayoutView
    LayoutViewBindings: LayoutViewBindings<
      import('@wfe/generator').LayoutDescription
    >
    NumberControlDescription: NumberControlDescription
    numberField: typeof numberField
    PanelDescription: PanelDescription
    passwordField: typeof passwordField
    RecordKey: RecordKey
    referenceField: typeof referenceField
    RepeatedFieldBinding: RepeatedFieldBinding<
      { id: string; value: string },
      unknown
    >
    RepeatedFieldDescription: RepeatedFieldDescription<{
      id: string
      value: string
    }>
    repeatField: typeof repeatField
    ScalarFieldDescription: ScalarFieldDescription<{
      id: string
      value: string
    }>
    selectField: typeof selectField
    switchField: typeof switchField
    TableDescription: TableDescription
    TableView: typeof TableView
    TableViewBindings: TableViewBindings<
      { id: string; value: string },
      unknown,
      import('@wfe/generator').TableDescription
    >
    textareaField: typeof textareaField
    textField: typeof textField
    TimeControlDescription: TimeControlDescription
    timeField: typeof timeField
    ViewStatus: ViewStatus
  }>
>
