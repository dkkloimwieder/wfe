import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createComponent, renderToString } from '@solidjs/web'
import { createForm } from '@wfe/form'
import {
  FormView,
  createFormView,
  repeatField,
  textField,
  textareaField,
} from '@wfe/generator'

const description = {
  id: 'registered-form',
  fields: [
    { field: 'title', control: 'text', label: 'Title', required: true },
    {
      field: 'rows',
      control: 'repeat',
      fields: [{ field: 'name', control: 'textarea', label: 'Row name' }],
    },
  ],
  submit: { id: 'save', label: 'Save' },
}
const values = { title: 'Harbor', rows: [{ name: 'North' }] }

function render(View, rowKey) {
  return renderToString(() => {
    const form = createForm({
      values: () => values,
      defaults: () => values,
      onValuesChange: () => assert.fail('Server render requested a change'),
      validate: () => ({}),
      onSubmit: () => assert.fail('Server render submitted the form'),
    })
    return createComponent(View, {
      description,
      bindings: { form, repeated: { rows: { rowKey } } },
    })
  })
}

test('registered scalar and repeated fields render the same native form', async () => {
  const RegisteredForm = createFormView({
    text: textField,
    textarea: textareaField,
    repeat: repeatField,
  })
  const rowKey = (row) => row.name
  const html = await render(RegisteredForm, rowKey)
  assert.equal(html, await render(FormView, rowKey))
  assert.match(html, /<input[^>]*value="Harbor"/)
  assert.match(html, /<textarea[^>]*>North<\/textarea>/)
  assert.match(html, /<button[^>]*type="submit"/)
})

test('missing registrations fail before repeated bindings read row keys', async () => {
  const RegisteredForm = createFormView({
    text: textField,
    repeat: repeatField,
  })
  await assert.rejects(
    async () => render(RegisteredForm, () => assert.fail('Read a row key')),
    /missing renderer for control "textarea" in field "name"/,
  )
})
