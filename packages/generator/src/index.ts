import { GeneratedFormView } from './FormView'
import type { FormDescription, FormViewProps } from './types'
import type { FormShape } from '@wfe/form'
import type { JSX } from '@solidjs/web'

export type {
  ActionDescription,
  ActionBinding,
  ViewStatus,
  FormFieldDescription,
  ScalarFieldDescription,
  RepeatedFieldDescription,
  RepeatedFieldBinding,
  FormDescription,
  FormGroupDescription,
  FormLayoutDescription,
  NumberControlDescription,
  DecimalControlDescription,
  TimeControlDescription,
  FormChoice,
  FormReferenceSource,
  CustomFieldProps,
  FormViewBindings,
  ColumnPresentation,
  TableDescription,
  CustomCellProps,
  TableViewBindings,
  PanelDescription,
  LayoutDescription,
  LayoutViewBindings,
} from './types'

export function FormView<
  T extends object & FormShape<T>,
  D extends FormDescription<T>,
>(props: FormViewProps<T, D>): JSX.Element {
  return GeneratedFormView(props)
}

export {
  checkboxField,
  customField,
  dateField,
  dateTimeField,
  decimalField,
  numberField,
  passwordField,
  referenceField,
  selectField,
  switchField,
  textField,
  textareaField,
  timeField,
  createFormView,
  repeatField,
} from './form'
export type { FormFieldRenderers } from './form'

export { TableView } from './TableView'
export { LayoutView } from './LayoutView'

export type {
  ChartAxisDescription,
  ChartLayerDescription,
  ChartDescription,
  ChartViewBindings,
} from './chart/types'

export type {
  GridRowDescription,
  GridColumnDescription,
  GridDescription,
  GridRowId,
  GridColumnId,
  GridCellChange,
  GridBindings,
  GridViewProps,
} from './gridTypes'

export { GridView } from './GridView'

export { DetailView } from './DetailView'
export { DeleteView } from './DeleteView'
export type {
  DetailDescription,
  DetailFieldDescription,
  DetailViewBindings,
  DeleteDescription,
  DeleteViewBindings,
  RecordKey,
} from './types'

export { generatorMessages } from './messages'
export type { GeneratorMessages, GeneratorMessageProps } from './messages'

export type {
  GeneratorControlMessages,
  GeneratorControlMessageProps,
} from './controlMessages'
