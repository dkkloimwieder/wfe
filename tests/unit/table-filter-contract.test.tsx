import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush, getOwner, untrack } from 'solid-js'
import {
  TableColumnFilter,
  TableHeaderFilter,
  TableFilter,
  createTable,
  createTableFilterDraft,
  fromLegacyTableFilterValue,
  matchesReferenceFilter,
  toLegacyTableFilterValue,
} from '@wfe/components/table'
import { tableViewFilterValue } from '../../packages/components/src/table/readOnlyTableViewState'
import type {
  TableColumnFilterConfig,
  TableFilterValue,
  TableColumnFilterValue,
  TableFilterCriteria,
} from '@wfe/components/table'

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

test('matches any saved reference ID and restores only the selected labels', async () => {
  const search = vi.fn(() => Promise.resolve({ options: [] }))
  const lookupLabels = vi.fn((ids: readonly string[]) =>
    Promise.resolve(ids.map((value) => ({ value, label: `Rack ${value}` }))),
  )
  const config = { kind: 'reference', search, lookupLabels } as const
  const restored = tableViewFilterValue(['01', '03'], {
    kind: 'reference',
    config,
  })
  const rows = { a: '01', b: '02', c: '03', d: '01' }
  let filtered!: () => readonly string[]
  const h = render(() => {
    const table = createTable({
      source: {
        ids: () => Object.keys(rows),
        get: (id) => rows[id as keyof typeof rows],
      },
      columns: [
        {
          id: 'location',
          accessorFn: (row) => `Rack ${row}`,
          filterAccessorFn: (row) => row,
          filterFn: matchesReferenceFilter,
        },
      ],
      initialState: {
        columnFilters: [{ id: 'location', value: restored }],
      },
    })
    filtered = table.getFilteredRowIds
    return (
      <TableColumnFilter
        label="Location"
        config={config}
        value={table.state.columnFilters[0]?.value as readonly string[]}
        onValueChange={() => {}}
      />
    )
  })
  expect(untrack(filtered)).toEqual(['a', 'c', 'd'])
  expect(h.getByRole('combobox', { name: 'Location' })).toBeTruthy()
  await h.findByRole('button', { name: 'Remove Rack 01' })
  expect(h.getByRole('button', { name: 'Remove Rack 03' })).toBeTruthy()
  expect(lookupLabels).toHaveBeenCalledExactlyOnceWith(
    ['01', '03'],
    expect.any(AbortSignal),
  )
  expect(search).not.toHaveBeenCalled()
})

function mount(
  placement: 'header' | 'panel',
  config: TableColumnFilterConfig,
  initial?: TableFilterValue,
) {
  const changes: (TableFilterValue | undefined)[] = []
  const applied = vi.fn<(criteria: TableFilterCriteria) => void>()
  let draft!: ReturnType<typeof createTableFilterDraft>
  let table!: ReturnType<typeof createTable>
  const view = render(() => {
    table = createTable<unknown>({
      source: { ids: () => [], get: () => undefined },
      columns: [{ id: 'value' }],
      manualProcessing: true,
      initialState: {
        columnFilters:
          initial === undefined ? [] : [{ id: 'value', value: initial }],
      },
    })
    draft = createTableFilterDraft(table, { onApply: applied })
    const props = {
      label: 'Value',
      clearLabel: 'Clear Value',
      config,
      get value() {
        return draft.getValue('value') as TableFilterValue | undefined
      },
      onValueChange(value: TableFilterValue | undefined) {
        changes.push(value)
        draft.setValue('value', value)
      },
    }
    return placement === 'header' ? (
      <TableHeaderFilter {...props} columnId="value" columnLabel="Value" />
    ) : (
      <TableColumnFilter {...props} />
    )
  })
  flush()
  return { ...view, changes, applied, draft, table }
}

for (const placement of ['header', 'panel'] as const) {
  test(`${placement} text commits composition once and keeps server criteria pending until apply`, () => {
    const h = mount(placement, { kind: 'text' })
    const input = h.getByLabelText<HTMLInputElement>('Value', {
      selector: 'input',
    })
    fireEvent.compositionStart(input)
    fireEvent.input(input, { target: { value: '字' }, isComposing: true })
    flush()
    expect(h.changes).toEqual([])
    expect(input.value).toBe('字')
    fireEvent.compositionEnd(input)
    flush()
    fireEvent.input(input, {
      target: { value: '字' },
      isComposing: false,
      inputType: 'insertCompositionText',
    })
    flush()
    const criterion = { operator: 'contains', value: '字' }
    expect(h.changes).toEqual([criterion])
    expect(untrack(() => h.draft.getValue('value'))).toEqual(criterion)
    expect(h.applied).not.toHaveBeenCalled()
    expect(h.table.state.columnFilters).toEqual([])
    h.draft.apply()
    flush()
    expect(h.applied).toHaveBeenCalledExactlyOnceWith({
      globalFilter: '',
      columnFilters: [{ id: 'value', value: criterion }],
    })
    expect(h.table.state.columnFilters).toEqual([])
    fireEvent.input(input, { target: { value: '' } })
    flush()
    expect(h.changes.at(-1)).toBeUndefined()
  })

  test(`${placement} boolean cycles true, false and absent without losing false`, () => {
    const h = mount(placement, { kind: 'boolean' })
    const input = h.getByLabelText<HTMLInputElement>('Value', {
      selector: 'input',
    })
    fireEvent.click(input)
    flush()
    fireEvent.click(input)
    flush()
    expect(h.changes).toEqual([true, false])
    expect(input.checked).toBe(false)
    expect(input.indeterminate).toBe(false)
    if (placement === 'header')
      expect(
        h.container
          .querySelector('[data-header-filter]')
          ?.getAttribute('data-filtered'),
      ).toBe('true')
    h.draft.apply()
    flush()
    expect(h.applied).toHaveBeenCalledExactlyOnceWith({
      globalFilter: '',
      columnFilters: [{ id: 'value', value: false }],
    })
    fireEvent.click(input)
    flush()
    expect(h.changes).toEqual([true, false, undefined])
  })

  test(`${placement} numeric range retains zero and independent empty bounds`, () => {
    const h = mount(placement, { kind: 'number-range' })
    const min = h.getByLabelText('Value minimum')
    const max = h.getByLabelText('Value maximum')
    fireEvent.input(min, { target: { value: '0' } })
    flush()
    fireEvent.input(max, { target: { value: '12' } })
    flush()
    expect(untrack(() => h.draft.getValue('value'))).toEqual({
      operator: 'between',
      min: 0,
      max: 12,
    })
    fireEvent.input(max, { target: { value: '' } })
    flush()
    expect(untrack(() => h.draft.getValue('value'))).toEqual({
      operator: 'between',
      min: 0,
      max: undefined,
    })
    fireEvent.input(min, { target: { value: '' } })
    flush()
    expect(h.changes.at(-1)).toBeUndefined()
  })

  test(`${placement} date range keeps date-only boundaries and clears independently`, async () => {
    const h = mount(placement, { kind: 'date-range' })
    if (placement === 'header') {
      const isOpen = stubHeaderPopover(h.container)
      h.getByRole('button', { name: 'Filter Value' }).click()
      expect(isOpen()).toBe(true)
    }
    const start = await h.findByLabelText('Value start')
    if (placement === 'header')
      await waitFor(() => expect(document.activeElement).toBe(start))
    fireEvent.input(start, {
      target: { value: '2026-01-01' },
    })
    flush()
    fireEvent.input(h.getByLabelText('Value end'), {
      target: { value: '2026-02-01' },
    })
    flush()
    expect(untrack(() => h.draft.getValue('value'))).toEqual({
      start: '2026-01-01',
      end: '2026-02-01',
    })
    fireEvent.click(h.getByLabelText('Clear Value start'))
    flush()
    expect(untrack(() => h.draft.getValue('value'))).toEqual({
      start: undefined,
      end: '2026-02-01',
    })
    fireEvent.click(h.getByLabelText('Clear Value end'))
    flush()
    expect(h.changes.at(-1)).toBeUndefined()
  })

  for (const kind of ['select', 'multi-select', 'tags'] as const) {
    test(`${placement} ${kind} retains accepted choices and clears to absent`, () => {
      const criterion: TableFilterValue = {
        operator: kind === 'tags' ? 'all' : 'in',
        values: ['a'],
      }
      const h = mount(
        placement,
        { kind, choices: [{ value: 'a', label: 'Alpha' }] },
        criterion,
      )
      expect(h.container.textContent).toContain('Alpha')
      expect(h.queryByRole('button', { name: /^Value match/ })).toBeNull()
      h.draft.apply({ refresh: true })
      flush()
      expect(h.applied).toHaveBeenCalledExactlyOnceWith({
        globalFilter: '',
        columnFilters: [{ id: 'value', value: criterion }],
      })
      fireEvent.click(h.getByLabelText('Clear Value'))
      flush()
      expect(h.changes).toEqual([undefined])
    })
  }

  test(`${placement} empty criterion is active and clears without manufacturing a text value`, () => {
    const h = mount(
      placement,
      { kind: 'text', empty: true },
      { operator: 'empty' },
    )
    expect(h.queryByLabelText('Value', { selector: 'input' })).toBeNull()
    h.draft.apply({ refresh: true })
    flush()
    expect(h.applied).toHaveBeenCalledExactlyOnceWith({
      globalFilter: '',
      columnFilters: [{ id: 'value', value: { operator: 'empty' } }],
    })
    fireEvent.click(h.getByLabelText('Clear Value'))
    flush()
    expect(h.changes).toEqual([undefined])
  })
}

test('editing a legacy choice criterion matches any selected option', () => {
  const change = vi.fn()
  const owners = new Set<ReturnType<typeof getOwner>>()
  const h = render(() => {
    const [value, setValue] = createSignal<TableColumnFilterValue>({
      operator: 'not-in',
      values: ['open'],
    })
    return (
      <TableColumnFilter
        label="Status"
        config={{
          kind: 'multi-select',
          choices: [
            { value: 'open', label: 'Open' },
            { value: 'closed', label: 'Closed' },
          ],
        }}
        value={readValue()}
        onValueChange={(next) => {
          change(next)
          if (next) setValue(next)
        }}
      />
    )

    function readValue() {
      owners.add(getOwner())
      return value()
    }
  })
  flush()
  const trigger = h.getByRole('button', { name: /^Status Open$/ })
  const initialOwners = new Set(owners)
  expect([...initialOwners].some((owner) => owner !== null)).toBe(true)
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  flush()
  fireEvent.click(h.getByRole('option', { name: 'Closed' }))
  flush()
  expect(trigger.textContent).toContain('Open, Closed')
  expect(change).toHaveBeenCalledExactlyOnceWith({
    operator: 'in',
    values: ['open', 'closed'],
  })
  // The Select's client diagnostics reuse the owners that read the value.
  expect([...owners].filter((owner) => !initialOwners.has(owner))).toEqual([])
})

test('the legacy choice filter shares its empty face and menu message', () => {
  const h = render(() => {
    const [value, setValue] = createSignal('')
    return (
      <TableFilter
        label="Status"
        choices={[{ value: 'open', label: 'Open' }]}
        value={value()}
        onValueChange={setValue}
        messages={{ anyValue: 'Cualquiera' }}
      />
    )
  })
  const trigger = h.getByRole('button', { name: 'Status Cualquiera' })
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  flush()
  fireEvent.click(h.getByRole('option', { name: 'Open' }))
  flush()
  expect(trigger.textContent).toBe('Open')
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  flush()
  fireEvent.click(h.getByRole('option', { name: 'Cualquiera' }))
  flush()
  expect(trigger.textContent).toBe('Cualquiera')
})

test('the controlled boolean filter reuses the owners of its value read', () => {
  const owners = new Set<ReturnType<typeof getOwner>>()
  const h = render(() => {
    const [value, setValue] = createSignal<boolean | undefined>(false)
    const read = () => {
      owners.add(getOwner())
      return value()
    }
    return (
      <TableColumnFilter
        config={{ kind: 'boolean' }}
        label="Active"
        value={read()}
        onValueChange={setValue}
      />
    )
  })
  const input = h.getByRole<HTMLInputElement>('checkbox', { name: 'Active' })
  const initialOwners = new Set(owners)
  expect([...initialOwners].some((owner) => owner !== null)).toBe(true)
  fireEvent.click(input)
  flush()
  expect(input.indeterminate).toBe(true)
  fireEvent.click(input)
  flush()
  expect(input.checked).toBe(true)
  expect(owners).toEqual(initialOwners)
})

test('the keyed choice filter keeps its configuration reads in existing owners', () => {
  const owners = new Set<ReturnType<typeof getOwner>>()
  const values = [{ value: 'open', label: 'Open' }]
  const configuration = (kind: 'select' | 'multi-select') =>
    new Proxy(
      { kind, choices: values },
      {
        has(target, key) {
          if (key === 'choices') owners.add(getOwner())
          return Reflect.has(target, key)
        },
      },
    )
  const [config, setConfig] = createSignal(configuration('multi-select'))
  const h = render(() => (
    <TableColumnFilter
      label="Status"
      config={config()}
      value={{ operator: 'in', values: ['open'] }}
      onValueChange={() => {}}
    />
  ))
  const trigger = h.getByRole('button', { name: 'Status Open' })
  const initialOwners = new Set(owners)
  setConfig(configuration('multi-select'))
  flush()
  expect(h.getByRole('button', { name: 'Status Open' })).toBe(trigger)
  expect([...owners].filter((owner) => !initialOwners.has(owner))).toHaveLength(
    0,
  )
})

test('legacy simple controls retain string callbacks in both placements', () => {
  for (const header of [false, true]) {
    const changes: string[] = []
    const h = render(() => {
      const [value, setValue] = createSignal('')
      const props = {
        label: 'Legacy',
        clearLabel: 'Clear legacy',
        get value() {
          return value()
        },
        onValueChange(next: string) {
          changes.push(next)
          setValue(next)
        },
      }
      return header ? (
        <TableHeaderFilter {...props} columnId="legacy" columnLabel="Legacy" />
      ) : (
        <TableFilter {...props} />
      )
    })
    fireEvent.input(h.getByLabelText('Legacy', { selector: 'input' }), {
      target: { value: '0' },
    })
    flush()
    fireEvent.click(h.getByLabelText('Clear legacy'))
    flush()
    expect(changes).toEqual(['0', ''])
    h.unmount()
  }
})

function stubHeaderPopover(container: HTMLElement) {
  const popup = container.querySelector<HTMLElement>(
    '[data-header-filter-popup]',
  )!
  const matches = popup.matches.bind(popup)
  let open = false
  function toggle(state: boolean) {
    popup.dispatchEvent(
      Object.assign(new Event('beforetoggle'), {
        newState: state ? 'open' : 'closed',
      }),
    )
    open = state
    popup.style.display = state ? 'block' : 'none'
  }
  Object.defineProperties(popup, {
    matches: {
      value: (selector: string) =>
        selector === ':popover-open' ? open : matches(selector),
    },
    showPopover: { value: () => toggle(true) },
    hidePopover: { value: () => toggle(false) },
  })
  return () => open
}

test('header filter stays open during nested choice focus recovery', async () => {
  const h = mount('header', {
    kind: 'select',
    choices: [{ value: 'a', label: 'Alpha' }],
  })
  const trigger = h.getByRole('button', { name: /^Filter Value$/ })
  const isOpen = stubHeaderPopover(h.container)
  trigger.focus()
  fireEvent.click(trigger)
  flush()
  expect(isOpen()).toBe(true)

  const choice = h.getByRole('button', { name: /^Value Any$/ })
  fireEvent.pointerDown(choice, { pointerType: 'mouse', button: 0 })
  const option = await h.findByRole('option', { name: 'Alpha' })
  option.focus()
  fireEvent.pointerUp(option, { pointerType: 'mouse', button: 0 })
  // Chromium sends a focusout with no destination when the listbox unmounts.
  option.blur()
  flush()
  await Promise.resolve()
  expect(isOpen()).toBe(true)
  expect(h.changes).toEqual([{ operator: 'in', values: ['a'] }])
  await waitFor(() => expect(document.activeElement).toBe(choice))

  const outside = document.createElement('button')
  h.container.append(outside)
  outside.focus()
  await Promise.resolve()
  expect(isOpen()).toBe(false)
})

test('explicit legacy adapters preserve false and zero text and reject lossy conversions', () => {
  expect(fromLegacyTableFilterValue('false', 'boolean')).toBe(false)
  expect(toLegacyTableFilterValue(false, 'boolean')).toBe('false')
  expect(fromLegacyTableFilterValue('0')).toEqual({
    operator: 'contains',
    value: '0',
  })
  expect(toLegacyTableFilterValue({ operator: 'contains', value: '0' })).toBe(
    '0',
  )
  expect(fromLegacyTableFilterValue('a', 'select')).toEqual({
    operator: 'in',
    values: ['a'],
  })
  expect(
    toLegacyTableFilterValue({ operator: 'in', values: ['a'] }, 'select'),
  ).toBe('a')
  expect(fromLegacyTableFilterValue('')).toBeUndefined()
  expect(toLegacyTableFilterValue(undefined)).toBe('')
  expect(() => toLegacyTableFilterValue({ operator: 'empty' })).toThrow(
    /cannot be represented/,
  )
  expect(() =>
    toLegacyTableFilterValue({ operator: 'in', values: ['a', 'b'] }, 'select'),
  ).toThrow(/cannot be represented/)
})

for (const placement of ['header', 'panel'] as const) {
  test(`${placement} rejected composition publishes one request and restores the accepted value`, () => {
    const requested =
      vi.fn<(value: TableColumnFilterValue | undefined) => void>()
    const props = {
      label: 'Rejected text',
      clearLabel: 'Clear rejected text',
      config: { kind: 'text' as const },
      value: { operator: 'contains' as const, value: 'accepted' },
      onValueChange: requested,
    }
    const h = render(() =>
      placement === 'header' ? (
        <TableHeaderFilter
          {...props}
          columnId="rejected"
          columnLabel="Rejected"
        />
      ) : (
        <TableColumnFilter {...props} />
      ),
    )
    const input = h.getByLabelText<HTMLInputElement>('Rejected text', {
      selector: 'input',
    })
    fireEvent.compositionStart(input)
    fireEvent.input(input, { target: { value: '字' }, isComposing: true })
    fireEvent.compositionEnd(input)
    flush()
    fireEvent.input(input, {
      target: { value: '字' },
      isComposing: false,
      inputType: 'insertCompositionText',
    })
    flush()
    expect(requested).toHaveBeenCalledExactlyOnceWith({
      operator: 'contains',
      value: '字',
    })
    expect(input.value).toBe('accepted')
  })
}

for (const placement of ['header', 'panel'] as const) {
  test(`${placement} a rejected composition without trailing input does not suppress later text`, async () => {
    const requested =
      vi.fn<(value: TableColumnFilterValue | undefined) => void>()
    const props = {
      label: 'Later text',
      clearLabel: 'Clear later text',
      config: { kind: 'text' as const },
      value: { operator: 'contains' as const, value: 'accepted' },
      onValueChange: requested,
    }
    const h = render(() =>
      placement === 'header' ? (
        <TableHeaderFilter {...props} columnId="later" columnLabel="Later" />
      ) : (
        <TableColumnFilter {...props} />
      ),
    )
    const input = h.getByLabelText<HTMLInputElement>('Later text', {
      selector: 'input',
    })
    fireEvent.compositionStart(input)
    fireEvent.input(input, { target: { value: '字' }, isComposing: true })
    fireEvent.compositionEnd(input)
    flush()
    expect(requested).toHaveBeenCalledTimes(1)
    await Promise.resolve()
    fireEvent.input(input, {
      target: { value: '字' },
      isComposing: false,
      inputType: 'insertFromPaste',
    })
    flush()
    expect(requested).toHaveBeenCalledTimes(2)
    expect(requested).toHaveBeenLastCalledWith({
      operator: 'contains',
      value: '字',
    })
    expect(input.value).toBe('accepted')
  })
}

for (const placement of ['header', 'panel'] as const) {
  test(`${placement} delayed marked completion is deduplicated while later text and paste remain requests`, async () => {
    const requested =
      vi.fn<(value: TableColumnFilterValue | undefined) => void>()
    const props = {
      label: 'Delayed composition',
      clearLabel: 'Clear delayed composition',
      config: { kind: 'text' as const },
      value: { operator: 'contains' as const, value: 'accepted' },
      onValueChange: requested,
    }
    const h = render(() =>
      placement === 'header' ? (
        <TableHeaderFilter
          {...props}
          columnId="delayed"
          columnLabel="Delayed"
        />
      ) : (
        <TableColumnFilter {...props} />
      ),
    )
    const input = h.getByLabelText<HTMLInputElement>('Delayed composition', {
      selector: 'input',
    })
    for (const inputType of [
      'insertCompositionText',
      'insertFromComposition',
    ]) {
      requested.mockClear()
      fireEvent.compositionStart(input)
      fireEvent.input(input, {
        target: { value: '字' },
        isComposing: true,
        inputType: 'insertCompositionText',
      })
      fireEvent.compositionEnd(input)
      flush()
      await Promise.resolve()
      fireEvent.input(input, {
        target: { value: '字' },
        isComposing: false,
        inputType,
      })
      flush()
      expect(requested).toHaveBeenCalledExactlyOnceWith({
        operator: 'contains',
        value: '字',
      })
      expect(input.value).toBe('accepted')
      for (const ordinary of ['insertText', 'insertFromPaste']) {
        fireEvent.input(input, {
          target: { value: '字' },
          isComposing: false,
          inputType: ordinary,
        })
        flush()
      }
      expect(requested).toHaveBeenCalledTimes(3)
      expect(input.value).toBe('accepted')
    }
  })
}

for (const placement of ['header', 'panel'] as const) {
  test(`${placement} forwards reactive messages to canonical date criteria`, async () => {
    const [messages, setMessages] = createSignal({
      dateStart: (label: string) => `Inicio ${label}`,
      dateEnd: (label: string) => `Fin ${label}`,
      filter: (label: string) => `Filtrar ${label}`,
    })
    const change = vi.fn()
    const props = {
      label: 'Date',
      config: { kind: 'date-range' as const },
      value: { start: '2026-10-01' },
      onValueChange: change,
      get messages() {
        return messages()
      },
    }
    const h = render(() =>
      placement === 'header' ? (
        <TableHeaderFilter {...props} columnId="date" columnLabel="Date" />
      ) : (
        <TableColumnFilter {...props} />
      ),
    )
    if (placement === 'header') {
      stubHeaderPopover(h.container)
      h.getByRole('button', { name: 'Filtrar Date' }).click()
    }
    const input = await h.findByLabelText('Inicio Date')
    setMessages({
      dateStart: (label) => `Start ${label}`,
      dateEnd: (label) => `End ${label}`,
      filter: (label) => `Filter ${label}`,
    })
    flush()
    expect(h.getByLabelText('Start Date')).toBe(input)
    expect(change).not.toHaveBeenCalled()
    if (placement === 'header')
      expect(h.getByRole('button', { name: 'Filter Date' })).toBeTruthy()
  })
}

for (const placement of ['header', 'panel'] as const) {
  test(`${placement} numeric drafts survive sibling edits, expose invalidity and reset with Escape or replacement`, () => {
    const h = mount(
      placement,
      { kind: 'number-range' },
      {
        operator: 'between',
        min: 2,
        max: 20,
      },
    )
    const min = h.getByLabelText<HTMLInputElement>('Value minimum')
    const max = h.getByLabelText<HTMLInputElement>('Value maximum')
    fireEvent.input(min, { target: { value: '1e-' } })
    flush()
    expect(min.value).toBe('1e-')
    expect(min.validity.customError).toBe(true)
    fireEvent.input(max, { target: { value: '30' } })
    flush()
    expect(min.value).toBe('1e-')
    expect(untrack(() => h.draft.getValue('value'))).toEqual({
      operator: 'between',
      min: 2,
      max: 30,
    })
    expect(h.applied).not.toHaveBeenCalled()
    // Both placements expose the same validity marker used by APPLY/reveal.
    expect(min.hasAttribute('data-ui-invalid-input')).toBe(true)
    fireEvent.keyDown(min, { key: 'Escape' })
    flush()
    expect(min.value).toBe('2')
    expect(min.validity.customError).toBe(false)
    fireEvent.input(min, { target: { value: '-0.50' } })
    flush()
    expect(min.value).toBe('-0.50')
    expect(untrack(() => h.draft.getValue('value'))).toEqual({
      operator: 'between',
      min: -0.5,
      max: 30,
    })
    fireEvent.input(min, { target: { value: 'bad' } })
    flush()
    h.draft.setValue('value', { operator: 'between', min: 7, max: 40 })
    flush()
    expect(min.value).toBe('7')
    expect(min.validity.customError).toBe(false)
  })
}

test('numeric bounds retain rejected valid requests locally until Escape', () => {
  const requested = vi.fn()
  const h = render(() => (
    <TableColumnFilter
      label="Rejected"
      config={{ kind: 'number-range' }}
      value={{ operator: 'between', min: 2 }}
      onValueChange={requested}
    />
  ))
  const input = h.getByLabelText<HTMLInputElement>('Rejected minimum')
  fireEvent.input(input, { target: { value: '.25' } })
  flush()
  expect(requested).toHaveBeenLastCalledWith({ operator: 'between', min: 0.25 })
  expect(input.value).toBe('.25')
  fireEvent.keyDown(input, { key: 'Escape' })
  flush()
  expect(input.value).toBe('2')
})
