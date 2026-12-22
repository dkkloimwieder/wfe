import { createEffect, createSignal, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Button } from '@wfe/components/fields'
import { FormActions } from '@wfe/components/form-layout'
import { InlineAlert } from '@wfe/components/display'
import { createChunk } from './chunk'
import type { ChunkResult } from './chunk'

let retryId = 0

function manifestFile(manifest: unknown, key: string): string | undefined {
  if (typeof manifest !== 'object' || manifest === null) return undefined
  const entry = (manifest as Record<string, unknown>)[key]
  if (
    typeof entry === 'object' &&
    entry !== null &&
    'file' in entry &&
    typeof entry.file === 'string'
  ) {
    return entry.file
  }
  return undefined
}

async function retryImport(file: string): Promise<unknown> {
  let url: URL
  if (import.meta.env.DEV) {
    url = new URL(file, import.meta.url)
  } else {
    const base = new URL(import.meta.env.BASE_URL, location.href)
    const response = await fetch(new URL('inventory-chunks.json', base), {
      cache: 'no-cache',
    })
    if (!response.ok) throw new Error('Inventory chunks are unavailable.')
    const manifest: unknown = await response.json()
    const entry = manifestFile(manifest, 'index.html')
    const script = document.querySelector<HTMLScriptElement>(
      'script[type="module"][src]',
    )
    if (entry === undefined || script?.src !== new URL(entry, base).href) {
      throw new Error('An updated inventory page is available.')
    }
    const chunk = manifestFile(manifest, file)
    if (chunk === undefined) throw new Error('Inventory chunk is unavailable.')
    url = new URL(chunk, base)
  }
  // A failed module URL can stay in the browser's module map.
  url.searchParams.set('retry', String(++retryId))
  return import(/* @vite-ignore */ url.href)
}

export function inventoryChunk<
  Name extends string,
  Module extends Record<Name, (...args: never[]) => unknown>,
>(descriptor: {
  file: string
  load: () => Promise<Module>
  exports: readonly Name[]
}) {
  function isExpectedModule(value: unknown): value is Pick<Module, Name> {
    return (
      typeof value === 'object' &&
      value !== null &&
      descriptor.exports.every(
        (name) =>
          Object.hasOwn(value, name) &&
          typeof Reflect.get(value, name) === 'function',
      )
    )
  }
  return createChunk<Pick<Module, Name>>(descriptor.load, async () => {
    const module = await retryImport(descriptor.file)
    if (!isExpectedModule(module))
      throw new Error('Inventory chunk exports do not match the current page.')
    return module
  })
}

export function ChunkLoading(props: { label: string }) {
  return (
    <InlineAlert announce="polite" aria-label={`${props.label} loading`}>
      Loading {props.label}
    </InlineAlert>
  )
}

export function ChunkBoundary<T>(props: {
  source: ReturnType<typeof createChunk<T>>
  label: string
  cancel?: () => void
  reloadOnRetry?: boolean
  children: (module: T) => JSX.Element
}) {
  const [attempt, setAttempt] = createSignal(0)
  const initial = props.source(0)
  const [result, setResult] = createSignal<ChunkResult<T> | undefined>(
    'then' in initial ? undefined : initial,
  )
  createEffect(attempt, (count) => {
    const next = count === 0 ? initial : props.source(count)
    if (!('then' in next)) {
      setResult(next)
      return
    }

    setResult(undefined)
    let active = true
    void next.then((value) => {
      if (active) setResult(value)
    })
    return () => {
      active = false
    }
  })

  return (
    <Show
      when={result()}
      keyed
      fallback={
        <div class="inventory-chunk example-actions">
          <ChunkLoading label={props.label} />
          <Show when={props.cancel}>
            <Button onClick={props.cancel}>Cancel</Button>
          </Show>
        </div>
      }
    >
      {(current) =>
        current.loaded ? (
          props.children(current.module)
        ) : (
          <div class="inventory-chunk example-stack">
            <InlineAlert announce="assertive" tone="error">
              Could not load {props.label}.
            </InlineAlert>
            <FormActions>
              <Button
                onClick={() => {
                  if (props.reloadOnRetry) location.reload()
                  else setAttempt((value) => value + 1)
                }}
              >
                Retry
              </Button>
              <Show when={props.cancel}>
                <Button onClick={props.cancel}>Cancel</Button>
              </Show>
              <Show when={attempt() > 0}>
                <Button onClick={() => location.reload()}>Reload page</Button>
              </Show>
            </FormActions>
          </div>
        )
      }
    </Show>
  )
}
