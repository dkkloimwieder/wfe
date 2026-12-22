import { createSignal, onCleanup } from 'solid-js'
import { Field, FormGrid, HelpText, Label } from '@wfe/components'
import {
  ReferenceSelect,
  type ReferenceSelectOption,
  type ReferenceSelectProps,
} from '@wfe/components/reference-select'

import { referencePage } from '../../shared/controls/referencePage'

const pageSize = 20
const records = Array.from({ length: 60 }, (_, index) => ({
  value: String(index + 1),
  label:
    index === 59
      ? 'South record 60 · Regional warehouse replenishment and distribution'
      : `${index % 2 === 0 ? 'North' : 'South'} record ${index + 1}`,
}))

export function findReferenceRecord(value: string) {
  return records.find((record) => record.value === value)
}

export function createReferenceSearch() {
  const [options, setOptions] = createSignal(records.slice(0, pageSize))
  const [pending, setPending] = createSignal(false)
  const [hasMore, setHasMore] = createSignal(true)
  let activeQuery = ''
  let response: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(response))

  function request(query: string | undefined, offset: number, limit: number) {
    clearTimeout(response)
    setPending(true)
    response = setTimeout(() => {
      activeQuery = query ?? activeQuery
      const page = referencePage(records, activeQuery, offset, limit)
      setOptions((previous) =>
        offset ? [...previous, ...page.options] : page.options,
      )
      setHasMore(page.hasMore)
      setPending(false)
    }, 600)
  }

  return {
    pageSize,
    get options() {
      return options()
    },
    get pending() {
      return pending()
    },
    get hasMore() {
      return hasMore()
    },
    onSearch: (query, { limit }) => request(query, 0, limit),
    onLoadMore: ({ offset, limit }) => request(undefined, offset, limit),
  } satisfies Pick<
    ReferenceSelectProps,
    'pageSize' | 'options' | 'pending' | 'hasMore' | 'onSearch' | 'onLoadMore'
  >
}

export function ReferenceSelectExample() {
  const [value, setValue] = createSignal<ReferenceSelectOption | null>(null)
  const [values, setValues] = createSignal<readonly ReferenceSelectOption[]>([])
  const search = createReferenceSearch()
  const multipleSearch = createReferenceSearch()
  return (
    <FormGrid>
      <Field>
        <Label>Record</Label>
        <ReferenceSelect
          {...search}
          name="recordId"
          value={value()}
          onValueChange={setValue}
        />
        <HelpText>
          Type 3 or more characters of a record name to search. Scroll to the
          end to load more results.
        </HelpText>
      </Field>
      <Field>
        <Label>Records</Label>
        <ReferenceSelect
          {...multipleSearch}
          name="recordIds"
          multiple
          value={values()}
          onValueChange={setValues}
        />
      </Field>
    </FormGrid>
  )
}
