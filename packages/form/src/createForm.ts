import {
  createEffect,
  createMemo,
  createSignal,
  latest,
  onCleanup,
  onFlush,
  untrack,
} from 'solid-js'
import type {
  FormBindings,
  FormContract,
  FormErrors,
  FormOutcome,
  FormPhase,
  FormShape,
  FormSnapshot,
  FormValueObservation,
} from './types'
import {
  copyValues,
  copySnapshot,
  sameValues,
  copyErrors,
  hasErrors,
} from './formValues'
type Attempt<T> = {
  id: number
  snapshot: FormSnapshot<T>
  controller: AbortController
  promise: Promise<FormOutcome>
  resolve: (outcome: FormOutcome) => void
}
/** Create inside a Solid owner. Applications own accepted values and callbacks. */
export function createForm<T extends object & FormShape<T>>(
  bindings: FormBindings<T>,
): FormContract<T> {
  const values = createMemo(() => copyValues(bindings.values()), {
    equals: sameValues,
  })
  const emptyErrors: FormErrors<T> = Object.freeze({})
  const [phase, setPhase] = createSignal<FormPhase>((): FormPhase => {
    values()
    return 'idle'
  })
  const [errors, setErrors] = createSignal<FormErrors<T>>(() => {
    values()
    return emptyErrors
  })
  const [failure, setFailure] = createSignal<unknown>(() => {
    values()
    return undefined
  })
  let alive = true
  let sequence = 0
  let active: Attempt<T> | undefined
  let awaitingValues = false
  let requestRevision = 0
  let draftObservers: Set<() => void> | undefined
  const requests: Array<() => void> = []
  let queuedSubmission: Attempt<T> | undefined
  function cancelQueued(status: 'cancelled' | 'disposed' = 'cancelled') {
    queuedSubmission?.resolve({ status })
    queuedSubmission?.controller.abort()
    queuedSubmission = undefined
  }
  function drain() {
    if (!alive || awaitingValues) return
    requests.shift()?.()
  }
  function discardRequests() {
    requests.length = 0
    const observers = draftObservers
    draftObservers = undefined
    for (const discard of observers ?? []) discard()
  }
  function requestValues(
    request: () => void | ((values: Readonly<T>) => void),
    discard?: () => void,
  ) {
    if (discard) (draftObservers ??= new Set()).add(discard)
    requests.push(() => {
      try {
        synchronize()
      } catch (error) {
        if (discard && draftObservers?.delete(discard)) discard()
        throw error
      }
      awaitingValues = true
      const revision = ++requestRevision
      let complete: ReturnType<typeof request>
      try {
        complete = request()
      } catch (error) {
        if (discard && draftObservers?.delete(discard)) discard()
        throw error
      } finally {
        onFlush(() => {
          if (!alive || revision !== requestRevision) return
          try {
            synchronize()
            if (discard) draftObservers?.delete(discard)
            complete?.(accepted)
            awaitingValues = false
            drain()
          } catch (error) {
            // A queued callback has no synchronous caller left to receive it.
            // Fail its queued submission and leave the form available for retry.
            awaitingValues = false
            requestRevision++
            discardRequests()
            cancel()
            queuedSubmission?.resolve({ status: 'error', error })
            queuedSubmission?.controller.abort()
            queuedSubmission = undefined
            setFailure(() => error)
            setPhase('error')
          }
        })
      }
    })
    drain()
  }
  let accepted = untrack(values)
  function clear() {
    setPhase('idle')
    setErrors(emptyErrors)
    setFailure(undefined)
  }
  function cancel(status: 'cancelled' | 'disposed' = 'cancelled') {
    if (alive) clear()
    abortAttempt(status)
  }
  function abortAttempt(status: 'cancelled' | 'disposed') {
    const run = active
    active = undefined
    if (run) {
      run.resolve({ status })
      run.controller.abort()
    }
  }
  function accept(next: Readonly<T>) {
    if (sameValues(next, accepted)) return
    accepted = next
    abortAttempt('cancelled')
  }
  function synchronize() {
    // Copy inside latest so store fields, as well as signal values, see accepted
    // application writes from this event. Requests alone never imply acceptance.
    accept(untrack(() => latest(() => copyValues(bindings.values()))))
  }
  createEffect(values, accept, { defer: true })
  onCleanup(() => {
    alive = false
    cancel('disposed')
    cancelQueued('disposed')
    discardRequests()
  })
  function current(run: Attempt<T>) {
    if (!alive || active !== run) return false
    synchronize()
    return active === run
  }
  function finish(run: Attempt<T>, outcome: FormOutcome) {
    if (!current(run)) return
    active = undefined
    run.resolve(outcome)
  }
  function publishErrors(value: FormErrors<T>) {
    setErrors(copyErrors(value))
  }
  async function execute(run: Attempt<T>) {
    const context = Object.freeze({
      attempt: run.id,
      signal: run.controller.signal,
    })
    try {
      const issues = await bindings.validate(run.snapshot, context)
      if (!current(run)) return
      if (hasErrors(issues)) {
        publishErrors(issues)
        setPhase('invalid')
        finish(run, { status: 'invalid' })
        return
      }
      setPhase('submitting')
      const reply = await bindings.onSubmit(run.snapshot, context)
      if (!current(run)) return
      if (reply.ok) {
        setPhase('success')
        finish(run, { status: 'success' })
      } else {
        publishErrors(reply.errors)
        setPhase('rejected')
        finish(run, { status: 'rejected' })
      }
    } catch (error) {
      if (!current(run)) return
      setFailure(() => error)
      setPhase('error')
      finish(run, { status: 'error', error })
    }
  }
  function setValue<K extends keyof T>(
    field: K,
    value: T[K],
    observation?: FormValueObservation<T, K>,
  ) {
    if (!alive) {
      observation?.complete()
      return
    }
    const discard = observation && (() => observation.complete())
    requestValues(() => {
      const previous = accepted
      if (observation?.before?.(previous) === false) {
        if (discard && draftObservers?.delete(discard)) discard()
        return
      }
      const next = observation?.update ? observation.update(previous) : value
      bindings.onValuesChange(copyValues<T>({ ...previous, [field]: next }))
      return observation && ((after) => observation.complete([previous, after]))
    }, discard)
  }
  const contract: FormContract<T> = {
    get values() {
      return bindings.values()
    },
    get errors() {
      return errors()
    },
    get failure() {
      return failure()
    },
    get phase() {
      return phase()
    },
    get pending() {
      return phase() === 'validating' || phase() === 'submitting'
    },
    get dirty() {
      return !sameValues(bindings.values(), bindings.defaults())
    },
    setValue,
    setValueObserved: setValue,
    reset() {
      if (!alive) return
      cancel()
      cancelQueued()
      requestValues(() => {
        bindings.onValuesChange(
          untrack(() => latest(() => copyValues(bindings.defaults()))),
        )
      })
    },
    cancel() {
      if (alive) {
        cancel()
        cancelQueued()
      }
    },
    submit() {
      if (!alive) return Promise.resolve({ status: 'disposed' })
      if (queuedSubmission) return queuedSubmission.promise
      synchronize()
      if (active) return active.promise
      let resolve!: Attempt<T>['resolve']
      const promise = new Promise<FormOutcome>((done) => {
        resolve = done
      })
      const run: Attempt<T> = {
        id: ++sequence,
        snapshot: copySnapshot(accepted),
        controller: new AbortController(),
        promise,
        resolve,
      }
      const start = () => {
        if (!alive) return
        synchronize()
        run.snapshot = copySnapshot(accepted)
        active = run
        setErrors(emptyErrors)
        setFailure(undefined)
        setPhase('validating')
        void execute(run)
      }
      if (awaitingValues) {
        queuedSubmission = run
        requests.push(() => {
          if (queuedSubmission === run) {
            start()
            queuedSubmission = undefined
          }
          drain()
        })
      } else start()
      return promise
    },
  }
  return contract
}
