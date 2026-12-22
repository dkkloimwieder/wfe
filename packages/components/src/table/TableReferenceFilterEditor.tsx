import { createEffect, createSignal, Show } from 'solid-js'
import { InlineAlert } from '../components/Display'
import {
  ReferenceSelect,
  type ReferenceSelectOption,
} from '../components/ReferenceSelect'
import { defaultReferencePageSize } from '../internal/referencePaging'
import type { TableReferenceFilterConfig } from './referenceFilter'

export function TableReferenceFilterEditor(props: {
  label: string
  clearLabel: string
  placeholder: string
  search: TableReferenceFilterConfig['search']
  value: readonly ReferenceSelectOption[]
  onValueChange: (value: ReferenceSelectOption[]) => void
  disabled?: boolean
}) {
  const [options, setOptions] = createSignal<readonly ReferenceSelectOption[]>(
    [],
  )
  const [pending, setPending] = createSignal(false)
  const [hasMore, setHasMore] = createSignal(false)
  const [failed, setFailed] = createSignal(false)
  let request: AbortController | undefined
  let query = ''
  const [started, setStarted] = createSignal(false)

  async function load(
    search: TableReferenceFilterConfig['search'],
    nextQuery: string,
    { offset, limit }: { offset: number; limit: number },
  ) {
    request?.abort()
    const controller = new AbortController()
    request = controller
    const signal = controller.signal
    query = nextQuery
    if (offset === 0) setOptions([])
    setPending(true)
    setFailed(false)
    await Promise.resolve()
    if (signal.aborted) return
    try {
      const page = await search(nextQuery, { offset, limit, signal })
      if (signal.aborted) return
      setOptions((current) =>
        offset === 0 ? page.options : [...current, ...page.options],
      )
      setHasMore(!!page.hasMore && page.options.length > 0)
    } catch {
      if (signal.aborted) return
      setFailed(true)
      setHasMore(false)
    } finally {
      if (!signal.aborted) setPending(false)
    }
  }

  createEffect(
    () => (started() ? props.search : undefined),
    (search) => {
      if (!search) return
      void load(search, '', { offset: 0, limit: defaultReferencePageSize })
      return () => request?.abort()
    },
  )
  return (
    <>
      <ReferenceSelect
        multiple
        aria-label={props.label}
        clearLabel={props.clearLabel}
        placeholder={props.placeholder}
        disabled={props.disabled}
        minSearchLength={0}
        options={options()}
        value={props.value}
        pending={pending()}
        hasMore={hasMore()}
        onValueChange={props.onValueChange}
        onOpenChange={(open) => {
          if (open) setStarted(true)
        }}
        onSearch={(value, { limit }) =>
          void load(props.search, value, { offset: 0, limit })
        }
        onLoadMore={(page) => void load(props.search, query, page)}
      />
      <Show when={failed()}>
        <InlineAlert tone="error">
          Search failed. Edit the search to try again.
        </InlineAlert>
      </Show>
    </>
  )
}
