export function fixEnvironment(target, { seed, clock, viewport }) {
  const instant = Date.parse(clock)
  let state = seed >>> 0
  target.Date = new Proxy(target.Date, {
    apply: (Date) => new Date(instant).toString(),
    construct: (Date, args, newTarget) =>
      Reflect.construct(Date, args.length ? args : [instant], newTarget),
    get: (Date, key) =>
      key === 'now' ? () => instant : Reflect.get(Date, key),
  })
  target.Math.random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const offline = () => {
    throw new Error('The benchmark fixture is offline.')
  }
  target.fetch = offline
  if (target.window === target) {
    target.innerWidth = viewport.width
    target.innerHeight = viewport.height
    target.outerWidth = viewport.width
    target.outerHeight = viewport.height
    target.matchMedia = (media) => {
      const breakpoint = /^\(width < (\d+(?:\.\d+)?)rem\)$/.exec(media)
      const result = new target.EventTarget()
      return Object.assign(result, {
        media,
        matches: Boolean(
          breakpoint && viewport.width < Number(breakpoint[1]) * 16,
        ),
        onchange: null,
        addListener(listener) {
          result.addEventListener('change', listener)
        },
        removeListener(listener) {
          result.removeEventListener('change', listener)
        },
      })
    }
    target.XMLHttpRequest = offline
    target.WebSocket = offline
    target.EventSource = offline
  }
}
