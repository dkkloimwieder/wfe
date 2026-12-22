import { createSignal, onCleanup } from 'solid-js'
import { z } from 'zod'
import { reasonText } from './format'
import { items } from './references'

const rowError = z.object({
  row: z.number().optional(),
  line: z.number().optional(),
  field: z.string().optional(),
  table: z.string().optional(),
  message: z.string(),
})
const failure = z.object({
  message: z.string(),
  errors: z.array(rowError).optional(),
})
export class ServiceError extends Error {
  readonly status: number
  readonly rows: z.infer<typeof rowError>[]
  constructor(
    status: number,
    message: string,
    rows: z.infer<typeof rowError>[] = [],
  ) {
    super(message)
    this.status = status
    this.rows = rows
  }
}
export function message(text: string) {
  return reasonText(text, items).replace(/\b[a-z]+(?:_[a-z]+)+\b/g, (s) =>
    s.replaceAll('_', ' '),
  )
}
export async function request(path: string, body?: unknown) {
  const csv = body instanceof File
  const response = await fetch(
    '/api/' + path,
    body === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          headers: { 'Content-Type': csv ? 'text/csv' : 'application/json' },
          body: csv ? body : JSON.stringify(body),
        },
  )
  if (!response.ok) {
    const error = failure.safeParse(
      await response.json().catch(() => null),
    ).data
    throw new ServiceError(
      response.status,
      error?.message ?? 'The planning service did not answer.',
      error?.errors,
    )
  }
  return response
}
export async function send<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
) {
  const result = schema.safeParse(await (await request(path, body)).json())
  if (!result.success)
    throw new Error(
      'The planning service returned an incomplete result. Reload the page to check the records.',
    )
  return result.data
}
export function createAction() {
  const [error, setError] = createSignal<ServiceError>()
  const [busy, setBusy] = createSignal(false)
  let active = true
  let pending = false
  onCleanup(() => {
    active = false
  })
  async function perform<T>(work: () => Promise<T>, accept: (data: T) => void) {
    if (pending) return
    pending = true
    setBusy(true)
    setError(undefined)
    try {
      const data = await work()
      if (active) accept(data)
    } catch (e) {
      if (active)
        setError(
          e instanceof ServiceError
            ? e
            : new ServiceError(
                0,
                e instanceof Error ? e.message : 'The request failed.',
              ),
        )
    } finally {
      pending = false
      if (active) setBusy(false)
    }
  }
  return { error, busy, perform, clear: () => setError(undefined) }
}
