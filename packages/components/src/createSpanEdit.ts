import { createMemo, createSignal, latest, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

export type SpanEditKind = 'move' | 'resize-start' | 'resize-end'

export interface SpanEditOptions<TSession, TPoint, TChange> {
  destination: Accessor<TPoint | undefined>
  /** Snap increment in the adapter's coordinate units. Defaults to one. */
  snapStep?: number
  /** Snapshot accepted data and geometry. A changed revision invalidates the edit. */
  revision?: Accessor<unknown>
  propose: (
    session: TSession,
    point: TPoint,
    step: number,
  ) => TChange | undefined
  samePoint?: (a: TPoint, b: TPoint) => boolean
  canEdit?: (change: TChange) => boolean
  onChange: (change: TChange) => void
}

export interface SpanEdit<TSession, TPoint, TChange> {
  session: Accessor<TSession | undefined>
  step: Accessor<number>
  preview: Accessor<TChange | undefined>
  begin(session: TSession): void
  commit(point: TPoint | undefined): TChange | undefined
  cancel(): void
}

type ActiveSpanEdit<TSession, TPoint, TChange> = {
  session: TSession
  revision: unknown
  step: number
  last?: { point: TPoint; change: TChange | undefined }
}

/** One transient move or resize. Callers convert their own dates and coordinates. */
export function createSpanEdit<TSession, TPoint, TChange>(
  options: SpanEditOptions<TSession, TPoint, TChange>,
): SpanEdit<TSession, TPoint, TChange> {
  const [active, setActive] = createSignal<
    ActiveSpanEdit<TSession, TPoint, TChange> | undefined
  >(undefined, { ownedWrite: true })
  const step = () => spanEditStep(options.snapStep, 1)

  function propose(
    current: ActiveSpanEdit<TSession, TPoint, TChange>,
    point: TPoint,
  ) {
    if (current.revision !== options.revision?.() || current.step !== step())
      return
    if (
      current.last &&
      (options.samePoint ?? Object.is)(current.last.point, point)
    )
      return current.last.change
    const change = options.propose(current.session, point, current.step)
    const accepted =
      change !== undefined && options.canEdit?.(change) !== false
        ? change
        : undefined
    current.last = { point, change: accepted }
    return accepted
  }

  const preview = createMemo(() => {
    const current = active()
    if (!current) return
    const point = options.destination()
    return point === undefined ? undefined : propose(current, point)
  })

  function cancel() {
    setActive(undefined)
  }

  return {
    session: () => active()?.session,
    step,
    preview,
    begin(current) {
      setActive({
        session: current,
        revision: untrack(() => options.revision?.()),
        step: untrack(step),
      })
    },
    commit(point) {
      return untrack(() => {
        const current = latest(active)
        let change: TChange | undefined
        try {
          if (current !== undefined && point !== undefined)
            change = propose(current, point)
        } finally {
          cancel()
        }
        if (change !== undefined) options.onChange(change)
        return change
      })
    },
    cancel,
  }
}

/** A positive whole step in the caller's coordinate units. */
export function spanEditStep(step: number | undefined, fallback: number) {
  return step !== undefined && Number.isFinite(step) && step > 0
    ? Math.max(1, Math.round(step))
    : fallback
}

export function snapSpanValue(value: number, step: number) {
  return Math.round(value / step) * step
}

/** Move preserves the length. Resize shifts just the requested endpoint. */
export function editSpanEndpoints(
  start: number,
  end: number,
  kind: SpanEditKind,
  delta: number,
) {
  return {
    start: kind === 'resize-end' ? start : start + delta,
    end: kind === 'resize-start' ? end : end + delta,
  }
}
