import { createRoot, createSignal, flush } from 'solid-js'
import { expect, test, vi, afterEach, beforeEach, describe } from 'vitest'
import { createForm } from '@wfe/form'
import { fireEvent, render, waitFor, cleanup } from '@solidjs/testing-library'
import { FormView, type FormDescription } from '@wfe/generator'
import {
  FieldGroup,
  FormGrid,
  Field,
  Label,
  HelpText,
  FieldError,
  FieldValue,
} from '@wfe/components'

test('form validation runs on submission and blocks an invalid value', async () => {
  const defaults = { name: 'Ready' }
  const validate = vi.fn(({ name }: typeof defaults) =>
    name ? {} : { fields: { name: 'Required' } },
  )
  const submit = vi.fn(() => ({ ok: true as const }))
  const h = createRoot((dispose) => {
    const [values, setValues] = createSignal(defaults)
    const form = createForm({
      values,
      defaults: () => defaults,
      onValuesChange: setValues,
      validate,
      onSubmit: submit,
    })
    return { form, dispose }
  })
  try {
    h.form.setValue('name', '')
    flush()
    expect(validate).not.toHaveBeenCalled()
    expect(await h.form.submit()).toEqual({ status: 'invalid' })
    flush()
    expect(h.form.errors.fields?.name).toBe('Required')
    expect(submit).not.toHaveBeenCalled()

    h.form.setValue('name', 'Ready')
    flush()
    expect(await h.form.submit()).toEqual({ status: 'success' })
    expect(submit).toHaveBeenCalledOnce()
  } finally {
    h.dispose()
  }
})

test('required errors start hidden and appear on their own fields', async () => {
  const blank = { reason: '', amount: '' }
  const [values, setValues] = createSignal(blank)
  const submit = vi.fn(() => ({ ok: true as const }))
  const h = render(() => {
    const form = createForm({
      values,
      defaults: () => blank,
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: submit,
    })
    return (
      <FormView
        description={{
          id: 'validation',
          fields: [
            {
              field: 'reason',
              label: 'Reason',
              control: 'text',
              required: true,
            },
            {
              field: 'amount',
              label: 'Amount',
              control: 'decimal',
              empty: 'blank',
              required: true,
            },
          ],
          submit: { id: 'save', label: 'Save' },
        }}
        bindings={{
          form,
          validation: () => ({
            fields: {
              reason: values().reason ? undefined : 'Enter a reason.',
              amount: values().amount ? undefined : 'Enter an amount.',
            },
          }),
        }}
      />
    )
  })
  const reason = h.getByRole('textbox', { name: 'Reason' })
  const amount = h.getByRole('textbox', { name: 'Amount' })
  const errorFor = (input: HTMLElement) =>
    (input.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent)
      .filter(Boolean)

  for (const field of [reason, amount]) {
    expect(field.hasAttribute('required')).toBe(true)
    expect(field.getAttribute('aria-invalid')).toBeNull()
    expect(errorFor(field)).toEqual([])
  }
  fireEvent.focusOut(reason, { relatedTarget: amount })
  flush()
  expect(reason.getAttribute('aria-invalid')).toBe('true')
  expect(errorFor(reason)).toEqual(['Enter a reason.'])
  expect(errorFor(amount)).toEqual([])

  fireEvent.submit(h.container.querySelector('form')!)
  flush()
  await waitFor(() => expect(errorFor(amount)).toEqual(['Enter an amount.']))
  expect(errorFor(reason)).toEqual(['Enter a reason.'])
  expect(submit).not.toHaveBeenCalled()
})

describe('generator labels', () => {
  beforeEach(() =>
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  )
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  const initial = { name: 'Harbor' }
  const description = {
    id: 'labels',
    fields: [{ field: 'name', control: 'text' }],
    submit: { id: 'save' },
  } as const satisfies FormDescription<typeof initial>

  test('aria-labelledby names the form from an existing heading without its own title', () => {
    const [values, setValues] = createSignal(initial)
    const h = render(() => {
      const form = createForm({
        values,
        defaults: () => initial,
        onValuesChange: setValues,
        validate: () => ({}),
        onSubmit: () => ({ ok: true }),
      })
      return (
        <>
          <h3 id="outer-title">Move inventory</h3>
          <FormView
            description={{ ...description, title: 'Labels form' }}
            bindings={{ form }}
            aria-labelledby="outer-title"
          />
        </>
      )
    })
    flush()
    const labelled = h.getByRole('form', { name: 'Move inventory' })
    expect(labelled.getAttribute('aria-labelledby')).toBe('outer-title')
    expect(labelled.hasAttribute('aria-label')).toBe(false)
    expect(labelled.querySelector('h2')).toBeNull()
    expect(h.getByRole('textbox', { name: 'name' })).toHaveProperty(
      'value',
      'Harbor',
    )
  })
})

test('FormGrid keeps its field group named, described and disabled', () => {
  const h = render(() => (
    <FormGrid columns={2}>
      <FieldGroup title="Direct group" help="Direct help" disabled>
        <input aria-label="Direct input" />
      </FieldGroup>
    </FormGrid>
  ))
  const group = h.getByRole<HTMLFieldSetElement>('group', {
    name: 'Direct group',
    description: 'Direct help',
  })
  expect(group.disabled).toBe(true)
  expect(group.contains(h.getByRole('textbox', { name: 'Direct input' }))).toBe(
    true,
  )
})

test('adding a read-only row focuses its Remove button', async () => {
  const initial = { adjustments: [] as { id: string; reason: string }[] }
  const description = {
    id: 'adjustments',
    fields: [
      {
        field: 'adjustments',
        control: 'repeat',
        label: 'Adjustments',
        fields: [{ field: 'reason', control: 'text' }],
      },
    ],
    submit: { id: 'save' },
  } as const satisfies FormDescription<typeof initial>
  const [values, setValues] = createSignal(initial)
  const h = render(() => {
    const form = createForm({
      values,
      defaults: () => initial,
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: () => ({ ok: true }),
    })
    return (
      <FormView
        description={description}
        bindings={{
          form,
          repeated: {
            adjustments: {
              rowKey: (row) => row.id,
              createRow: () => ({ id: 'credit', reason: 'Credit' }),
              readOnly: () => true,
            },
          },
        }}
      />
    )
  })
  const add = h.getByRole('button', { name: 'Add row' })
  add.focus()
  fireEvent.click(add)
  flush()
  const remove = h.getByRole('button', { name: 'Remove Adjustments row 1' })
  await waitFor(() => expect(document.activeElement).toBe(remove))
})

describe('generator formats', () => {
  beforeEach(() =>
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  )
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })
  const settle = async () => {
    flush()
    await Promise.resolve()
    flush()
  }

  test('FieldValue preserves caller attributes and shared invalid/error relationships', async () => {
    const [invalid, setInvalid] = createSignal(false)
    const clicked = vi.fn()
    const h = render(() => (
      <Field invalid={invalid()}>
        <Label>Amount</Label>
        <FieldValue
          value={0}
          format="number-decimal"
          class="custom"
          onClick={clicked}
          aria-describedby="external"
        />
        <HelpText>Amount help</HelpText>
        <FieldError>Amount error</FieldError>
      </Field>
    ))
    flush()
    const output = h.getByRole('status', { name: 'Amount' })
    expect(output.textContent).toBe('0.00')
    output.click()
    expect(clicked).toHaveBeenCalledTimes(1)
    setInvalid(true)
    await settle()
    expect(output.getAttribute('aria-invalid')).toBe('true')
    const ids = output.getAttribute('aria-describedby')!.split(' ')
    expect(ids).toContain('external')
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toContain(
      'Amount error',
    )
  })
})
