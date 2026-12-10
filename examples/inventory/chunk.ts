export type ChunkResult<T> = { loaded: true; module: T } | { loaded: false }

export function createChunk<T>(
  load: () => Promise<T>,
  retry: () => Promise<T>,
) {
  let ready: ChunkResult<T> | undefined
  let pending: Promise<ChunkResult<T>> | undefined

  return (attempt: number) => {
    if (ready) return ready
    pending ??= (attempt === 0 ? load() : retry()).then<
      ChunkResult<T>,
      ChunkResult<T>
    >(
      (module) => {
        ready = { loaded: true, module }
        pending = undefined
        return ready
      },
      () => {
        pending = undefined
        return { loaded: false }
      },
    )
    return pending
  }
}
