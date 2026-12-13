import { createSignal, onCleanup } from 'solid-js'
import { Field, FormGrid, HelpText, Label } from '@wfe/components'
import {
  ReferenceSelect,
  type ReferenceSelectOption,
} from '@wfe/components/reference-select'

const pageSize = 20
const records = Array.from({ length: 60 }, (_, index) => ({
  value: String(index + 1),
  label: `${index % 2 === 0 ? 'North' : 'South'} record ${index + 1}`,
}))

export function findReferenceRecord(value: string) {
  return records.find((record) => record.value === value)
}

export function createReferenceSearch() {
  const [options, setOptions] = createSignal(records.slice(0, pageSize))
  const [pending, setPending] = createSignal(false)
  const [hasMore, setHasMore] = createSignal(true)
  let matches = records
  let response: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(response))

  function request(query: string | undefined, offset: number) {
    clearTimeout(response)
    setPending(true)
    response = setTimeout(() => {
      if (query !== undefined) {
        const text = query.trim().toLowerCase()
        matches = records.filter((record) =>
          record.label.toLowerCase().includes(text),
        )
      }
      const page = matches.slice(offset, offset + pageSize)
      setOptions((previous) => (offset ? [...previous, ...page] : page))
      setHasMore(offset + page.length < matches.length)
      setPending(false)
    }, 600)
  }

  return {
    get options() {
      return options()
    },
    get pending() {
      return pending()
    },
    get hasMore() {
      return hasMore()
    },
    onSearch: (query: string) => request(query, 0),
    onLoadMore: () => request(undefined, options().length),
  }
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
          name="recordId"
          options={search.options}
          value={value()}
          onValueChange={setValue}
          pending={search.pending}
          hasMore={search.hasMore}
          onSearch={search.onSearch}
          onLoadMore={search.onLoadMore}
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
