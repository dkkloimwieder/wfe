import type { JSX } from '@solidjs/web'
import { createMemo, For } from 'solid-js'
import type { Accessor } from 'solid-js'
import { Field, FieldValue, Label } from '@wfe/components/fields'
import { FormFieldColumns, FormSection } from '@wfe/components/form-layout'

export type RecordField = readonly [
  label: string,
  value: string | number | undefined,
  presentation?: 'multiline' | 'start' | 'end',
  content?: () => JSX.Element,
]

export function RecordFieldColumns(props: {
  columns: readonly [readonly RecordField[], readonly RecordField[]]
  alignNumericText?: boolean
}) {
  return (
    <FormFieldColumns columns={props.columns}>
      {(column: Accessor<readonly RecordField[]>) => (
        <For each={column()} keyed={false}>
          {(field) => (
            <Field readonly>
              <Label>{field()[0]}</Label>
              <FieldValue
                value={field()[1]}
                renderValue={field()[3]}
                multiline={field()[2] === 'multiline'}
                align={
                  field()[2] === 'start'
                    ? 'start'
                    : field()[2] === 'end' ||
                        (props.alignNumericText &&
                          /^[-+]?\d[\d,.]*$/.test(String(field()[1] ?? '')))
                      ? 'end'
                      : undefined
                }
              />
            </Field>
          )}
        </For>
      )}
    </FormFieldColumns>
  )
}

export function RecordFields(props: {
  title: string
  headerAction?: JSX.Element
  fields: readonly RecordField[]
}) {
  const columns = createMemo(() => {
    const fields = props.fields
    const middle = Math.ceil(fields.length / 2)
    return [fields.slice(0, middle), fields.slice(middle)] as const
  })
  return (
    <FormSection label={props.title} headerAction={props.headerAction} framed>
      <RecordFieldColumns columns={columns()} alignNumericText />
    </FormSection>
  )
}
