import {
  decorationAngles,
  limitDecorationShift,
  resolveDecorationGeometry,
} from './decorationGeometry'
import type {
  DecorationGeometry,
  DecorationSamples,
} from './decorationGeometry'
import { decoratedChoiceRow, decoratedSelectors } from './decoratedSelectors'

// A menu's positioner owns its backing, so the menu itself is not sampled.
// A slider thumb has an untilted ring that still needs room to fit.
const selector = [
  ...decoratedSelectors.map((item) =>
    item === '[data-ui-section-decoration]' ? `${item}:not(.ui-menu)` : item,
  ),
  '.ui-slider-thumb',
].join(', ')
const fitSides = ['top', 'right', 'bottom', 'left'] as const
const fitBudget = 6
const fitSlice = 16
const unfitted: DecorationFit = [0, 0, 0, 0]
// Layout changes that can move a ring beside another layer.
const layoutAttributes = [
  'open',
  'class',
  'hidden',
  'aria-expanded',
  'aria-hidden',
  'data-state',
  'style',
]

const ownerSelector = '[data-ui-theme-owner]'
type ResizeHandler = (entry: ResizeObserverEntry) => void
type Paint = () => void

const observers = new WeakMap<
  Document,
  ReturnType<typeof createDecorationObserver>
>()

function createDecorationObserver(document: Document) {
  const handlers = new Map<Element, ResizeHandler>()
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) handlers.get(entry.target)?.(entry)
  })
  let paints = new Set<Paint>()
  let frame: number | undefined
  let owners = 0
  return {
    retain() {
      owners++
    },
    release() {
      if (--owners !== 0) return
      observer.disconnect()
      observers.delete(document)
    },
    observe(node: Element, handler: ResizeHandler) {
      if (handlers.has(node)) observer.unobserve(node)
      observer.observe(node, { box: 'border-box' })
      handlers.set(node, handler)
    },
    unobserve(node: Element, handler: ResizeHandler) {
      // The new theme can claim a moved node before its old theme releases it.
      if (handlers.get(node) !== handler) return
      handlers.delete(node)
      observer.unobserve(node)
    },
    schedule(paint: Paint) {
      paints.add(paint)
      if (frame !== undefined) return
      // A transformed backing can change scrollable overflow.
      frame = requestAnimationFrame(() => {
        frame = undefined
        const scheduled = paints
        paints = new Set()
        for (const flush of scheduled) flush()
      })
    },
    cancel(paint: Paint) {
      paints.delete(paint)
      if (!paints.size && frame !== undefined) {
        cancelAnimationFrame(frame)
        frame = undefined
      }
    },
  }
}

function observedSize(
  entry: ResizeObserverEntry,
): readonly [number, number] | undefined {
  const border = entry.borderBoxSize?.[0]
  const content = entry.contentBoxSize?.[0]
  if (!border || entry.borderBoxSize.length !== 1 || !content) return
  // Inline elements can report an empty ResizeObserver box.
  if (border.inlineSize === 0 && border.blockSize === 0) return
  const horizontal = content.inlineSize === entry.contentRect.width
  const vertical = content.inlineSize === entry.contentRect.height
  if (horizontal === vertical && border.inlineSize !== border.blockSize) return
  return vertical && !horizontal
    ? [border.blockSize, border.inlineSize]
    : [border.inlineSize, border.blockSize]
}

/** One geometry owner per Theme. Resize keeps the existing random samples. */
export function decorateActions(root: HTMLDivElement) {
  type State = {
    samples: DecorationSamples
    width?: number
    height?: number
    sectionHeight?: number
    fit?: DecorationFit
  }
  const nodes = new Map<HTMLElement, State>()
  const pending = new Set<HTMLElement>()
  // Rings to fit in the next frame, after their angles are written.
  const fitting = new Set<HTMLElement>()
  let fitAll = false
  let fitTimer: ReturnType<typeof setTimeout> | undefined
  let options = resolveDecorationGeometry()
  let alive = true
  const owns = (node: HTMLElement) =>
    root.contains(node) && node.closest(ownerSelector) === root
  const sample = (): DecorationSamples => [
    (Math.random() < 0.5 ? -1 : 1) * (0.125 + Math.random() * 0.875),
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
  ]
  const paint = (node: HTMLElement, state: State) => {
    if (node instanceof HTMLFieldSetElement) {
      node.style.setProperty(
        '--ui-section-decoration-height',
        `${state.sectionHeight}px`,
      )
    }
    const angles = limitDecorationShift(
      state.width ?? 0,
      state.height ?? 0,
      decorationAngles(
        state.width ?? 0,
        state.height ?? 0,
        state.samples,
        options,
      ),
    )
    node.style.setProperty('--ui-action-angle', `${angles[0].toFixed(4)}deg`)
    node.style.setProperty('--ui-action-taper', `${angles[1].toFixed(4)}deg`)
    node.style.setProperty('--ui-action-taper-y', `${angles[2].toFixed(4)}deg`)
  }
  const document = root.ownerDocument
  const resize =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : (observers.get(document) ?? createDecorationObserver(document))
  if (resize) {
    resize.retain()
    observers.set(document, resize)
  }
  const writeFit = (node: HTMLElement, state: State, fit: DecorationFit) => {
    const last = state.fit ?? unfitted
    if (fit.every((value, index) => value === last[index])) return
    state.fit = fit
    fitSides.forEach((side, index) =>
      node.style.setProperty(`--_ui-decoration-fit-${side}`, `${fit[index]}px`),
    )
  }
  const apply = (targets: HTMLElement[]) => {
    const owned = targets.filter((node) => nodes.has(node) && owns(node))
    if (!owned.length) return
    const fits = fitDecorations(
      owned,
      (node) => nodes.get(node)?.fit ?? unfitted,
    )
    for (const [node, { fit, face }] of fits) {
      writeFit(node, nodes.get(node)!, fit)
      if (node.style.getPropertyValue('--_ui-decoration-face') !== face)
        node.style.setProperty('--_ui-decoration-face', face)
    }
  }
  // Rings waiting for a full fit, nearest the middle of the view first.
  let backlog: HTMLElement[] = []
  const fit = () => {
    // Hovered, focused and resized rings fit in this frame.
    apply([...fitting])
    fitting.clear()
    if (fitAll) {
      fitAll = false
      const view = document.defaultView
      const middle = [(view?.innerWidth ?? 0) / 2, (view?.innerHeight ?? 0) / 2]
      backlog = [...nodes.keys()]
        .map((node) => {
          const box = node.getBoundingClientRect()
          const x = Math.max(
            0,
            Math.abs(box.left + box.width / 2 - middle[0]!) - box.width / 2,
          )
          const y = Math.max(
            0,
            Math.abs(box.top + box.height / 2 - middle[1]!) - box.height / 2,
          )
          // Rings far outside the view fit when scrolling shows them.
          const far = !box.width || x > middle[0]! + 64 || y > middle[1]! + 64
          return [node, far ? Infinity : x * x + y * y] as const
        })
        .filter(([, distance]) => distance !== Infinity)
        .sort((a, b) => a[1] - b[1])
        .map(([node]) => node)
    }
    // A full fit takes a few milliseconds of each frame until it ends.
    const start = performance.now()
    while (backlog.length && performance.now() - start < fitBudget)
      apply(backlog.splice(0, fitSlice))
    if (backlog.length) resize?.schedule(flush)
  }
  const flush = () => {
    for (const node of pending) {
      const state = nodes.get(node)
      if (state && owns(node)) paint(node, state)
      fitting.add(node)
    }
    pending.clear()
    if (alive) fit()
  }
  const schedule = (node: HTMLElement) => {
    pending.add(node)
    resize?.schedule(flush)
  }
  // Layout, scroll and content changes can move another layer beside a
  // ring. One later frame fits every ring in view again.
  const refit = (delay = 100) => {
    if (!alive || !resize) return
    if (fitTimer !== undefined) clearTimeout(fitTimer)
    fitTimer = setTimeout(() => {
      fitTimer = undefined
      if (!alive) return
      fitAll = true
      resize.schedule(flush)
    }, delay)
  }
  const fitNode = (node: HTMLElement) => {
    fitting.add(node)
    resize?.schedule(flush)
  }
  const measure = (
    node: HTMLElement,
    state: State,
    entry?: ResizeObserverEntry,
  ) => {
    const size = entry && observedSize(entry)
    // Offset dimensions snap both edges separately. A fractional border-box
    // size cannot tell which integer size those edges produce.
    const width = size && Number.isInteger(size[0]) ? size[0] : node.offsetWidth
    const height =
      size && Number.isInteger(size[1]) ? size[1] : node.offsetHeight
    // The fieldset backing covers the padding box, including the legend.
    const sectionHeight =
      node instanceof HTMLFieldSetElement ? node.clientHeight : undefined
    if (
      width === state.width &&
      height === state.height &&
      sectionHeight === state.sectionHeight
    )
      return false
    state.width = width
    state.height = height
    state.sectionHeight = sectionHeight
    return true
  }
  const resized = (entry: ResizeObserverEntry) => {
    const node = entry.target as HTMLElement
    const state = nodes.get(node)
    if (state && owns(node) && measure(node, state, entry)) {
      schedule(node)
      refit()
    }
  }
  const pin = (node: Element) => {
    if (!(node instanceof HTMLElement) || !owns(node) || nodes.has(node)) return
    const state: State = { samples: sample() }
    nodes.set(node, state)
    if (resize) resize.observe(node, resized)
    else {
      measure(node, state)
      paint(node, state)
    }
  }
  const scan = (node: Element) => {
    if (node.closest(ownerSelector) !== root) return
    if (node.matches(selector)) pin(node)
    if (node.firstElementChild) node.querySelectorAll(selector).forEach(pin)
  }
  const unpin = (node: Element) => {
    if (!(node instanceof HTMLElement) || !nodes.has(node) || owns(node)) return
    resize?.unobserve(node, resized)
    pending.delete(node)
    nodes.delete(node)
  }
  scan(root)
  const observer = new MutationObserver((records) => {
    if (!alive) return
    // The theme writes the ring geometry into the style of each ring owner.
    if (
      records.some(
        (record) =>
          record.type === 'childList' ||
          record.attributeName !== 'style' ||
          !nodes.has(record.target as HTMLElement),
      )
    )
      refit()
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (!(node instanceof Element) || !nodes.size) continue
        unpin(node)
        if (node.firstElementChild) node.querySelectorAll('*').forEach(unpin)
      }
      for (const node of record.addedNodes)
        if (node instanceof Element) scan(node)
    }
  })
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributeFilter: layoutAttributes,
  })
  const enter = (event: PointerEvent) => {
    if (!alive || !(event.target instanceof Element)) return
    const node = event.target.closest(selector)
    if (!(node instanceof HTMLElement) || !owns(node)) return
    if (
      event.relatedTarget instanceof Node &&
      node.contains(event.relatedTarget)
    )
      return
    pin(node)
    if (
      node.matches(`.ui-button:is(
        [aria-pressed='true'],
        [aria-selected='true'],
        [aria-current='page'],
        [data-ui-active='true']
      )`)
    )
      return fitNode(node)
    const state = nodes.get(node)!
    if (!options.randomizeOnHover && resize) return fitNode(node)
    if (options.randomizeOnHover) state.samples = sample()
    // ResizeObserver owns geometry. Hover must not synchronously flush layout.
    if (!resize) {
      measure(node, state)
      paint(node, state)
    } else if (state.width || state.height) {
      schedule(node)
    }
  }
  root.addEventListener('pointerover', enter)
  const focus = (event: FocusEvent) => {
    if (!alive || !(event.target instanceof Element)) return
    const node = event.target.closest(selector)
    if (node instanceof HTMLElement && owns(node)) {
      pin(node)
      fitNode(node)
    }
  }
  root.addEventListener('focusin', focus)
  const scrolled = () => refit(0)
  const view = document.defaultView
  document.addEventListener('scrollend', scrolled, {
    capture: true,
    passive: true,
  })
  view?.addEventListener('resize', scrolled, { passive: true })
  return {
    configure(next: Partial<DecorationGeometry>) {
      if (!alive) return
      options = resolveDecorationGeometry(next)
      for (const [node, state] of nodes) {
        if (!owns(node)) continue
        if (!resize) paint(node, state)
        else if (state.width || state.height) schedule(node)
      }
    },
    dispose() {
      if (!alive) return
      alive = false
      observer.disconnect()
      resize?.cancel(flush)
      pending.clear()
      root.removeEventListener('pointerover', enter)
      root.removeEventListener('focusin', focus)
      document.removeEventListener('scrollend', scrolled, { capture: true })
      view?.removeEventListener('resize', scrolled)
      if (fitTimer !== undefined) clearTimeout(fitTimer)
      fitting.clear()
      backlog = []
      for (const node of nodes.keys()) {
        resize?.unobserve(node, resized)
        node.style.removeProperty('--ui-action-angle')
        node.style.removeProperty('--ui-action-taper')
        node.style.removeProperty('--ui-action-taper-y')
        for (const side of fitSides)
          node.style.removeProperty(`--_ui-decoration-fit-${side}`)
        node.style.removeProperty('--_ui-decoration-face')
        node.style.removeProperty('--ui-section-decoration-height')
      }
      nodes.clear()
      resize?.release()
    },
  }
}

/** Per-side distances that pull a ring inward: top, right, bottom, left. */
export type DecorationFit = [number, number, number, number]

const sides = ['top', 'right', 'bottom', 'left'] as const

// A shown action or field ring rises above its neighbors. Panels and
// sections stay in place.
const staying =
  '[data-ui-section-decoration], .ui-entry-panel-surface, [data-popper-positioner], .ui-slider-thumb, .ui-sidebar-group-panel'
const reservedClearance = `${decoratedChoiceRow}, .ui-form-repeat-surface`
const layers = new WeakMap<HTMLElement, string>()
const faces = new WeakMap<HTMLElement, string>()
// While the theme measures a ring, the ring takes pointer input at full size
// and rises as it does when it shows.
const probe = (node: HTMLElement) => {
  if (!node.matches(staying)) {
    layers.set(node, node.style.zIndex)
    // The layer of a hovered or focused action in states.css.
    node.style.zIndex = '2'
  }
  node.style.setProperty('--_ui-decoration-events', 'auto')
  faces.set(node, node.style.getPropertyValue('--_ui-decoration-face'))
  node.style.setProperty('--_ui-decoration-face', 'none')
  for (const side of sides)
    node.style.setProperty(`--_ui-decoration-fit-${side}`, '0px')
}
const release = (node: HTMLElement, fit: DecorationFit) => {
  const layer = layers.get(node)
  if (layer !== undefined) {
    node.style.zIndex = layer
    layers.delete(node)
  }
  node.style.removeProperty('--_ui-decoration-events')
  const face = faces.get(node)
  faces.delete(node)
  if (face) node.style.setProperty('--_ui-decoration-face', face)
  else node.style.removeProperty('--_ui-decoration-face')
  sides.forEach((side, index) =>
    node.style.setProperty(`--_ui-decoration-fit-${side}`, `${fit[index]}px`),
  )
}

// Sample points sit this far inside the outer ring edge, on its border, so a
// tilted corner does not cross a clipping edge.
const edge = 0.5
// Each round pulls a blocked side inward past the layer that blocks it.
const rounds = 24

type Ring = {
  node: HTMLElement
  box: DOMRect
  // Layout pixels to view pixels, for a ring inside a scaled diagram or view.
  scaleX: number
  scaleY: number
  width: number
  height: number
  // The ring box at full size, relative to the border box. Negative is outward.
  inset: DecorationFit
  matrix: DOMMatrix
  reach: number
}

const px = (value: string) => parseFloat(value) || 0

/**
 * The used ring inset on one side, relative to the padding box. A fieldset
 * positions its ring inside an anonymous content box that is only as tall as
 * the content, so its bottom comes from the ring top and height instead.
 */
function ringSide(
  node: Element,
  face: CSSStyleDeclaration,
  layer: CSSStyleDeclaration,
  side: (typeof sides)[number],
) {
  if (side !== 'bottom' || node.tagName !== 'FIELDSET')
    return px(layer.getPropertyValue(side))
  const extra =
    layer.boxSizing === 'border-box'
      ? 0
      : px(layer.paddingTop) +
        px(layer.paddingBottom) +
        px(layer.borderTopWidth) +
        px(layer.borderBottomWidth)
  return (
    (node as HTMLElement).offsetHeight -
    px(face.borderTopWidth) -
    px(face.borderBottomWidth) -
    px(layer.top) -
    px(layer.height) -
    extra
  )
}

function readRing(node: HTMLElement, current: DecorationFit): Ring | undefined {
  const layer = getComputedStyle(node, '::before')
  if (
    layer.content === 'none' ||
    layer.display === 'none' ||
    layer.position !== 'absolute'
  )
    return
  const face = getComputedStyle(node)
  const box = node.getBoundingClientRect()
  const width = node.offsetWidth
  const height = node.offsetHeight
  if (box.width < 2 || box.height < 2 || !width || !height) return
  // The used insets include the current fit. The full ring removes it.
  const inset = sides.map(
    (side, index) =>
      px(face.getPropertyValue(`border-${side}-width`)) +
      ringSide(node, face, layer, side) -
      current[index]!,
  ) as DecorationFit
  const matrix = new DOMMatrix(
    layer.transform === 'none' ? undefined : layer.transform,
  )
  // A tilted corner travels at most this far past the untilted ring.
  const scaleX = box.width / width
  const scaleY = box.height / height
  const reach =
    (Math.max(0, ...inset.map((value) => -value)) +
      Math.ceil(Math.hypot(width, height) * 0.1) +
      2) *
    Math.max(1, scaleX, scaleY)
  return { node, box, scaleX, scaleY, width, height, inset, matrix, reach }
}

/**
 * The point on the tilted ring at local ring coordinates x and y, for a ring
 * pulled inward by fit. The transform origin is the ring center.
 */
function project(ring: Ring, fit: DecorationFit, x: number, y: number) {
  const { box, inset, matrix, scaleX, scaleY } = ring
  const left = inset[3] + fit[3]
  const top = inset[0] + fit[0]
  const width = ring.width - inset[1] - inset[3] - fit[1] - fit[3]
  const height = ring.height - inset[0] - inset[2] - fit[0] - fit[2]
  const point = matrix.transformPoint({ x: x - width / 2, y: y - height / 2 })
  return {
    x: box.left + (left + width / 2 + point.x / point.w) * scaleX,
    y: box.top + (top + height / 2 + point.y / point.w) * scaleY,
    width,
    height,
  }
}

/** Whether an element paints a surface or an image over what lies below. */
function paints(element: Element) {
  if (/^(img|svg|canvas|video|iframe)$/i.test(element.tagName)) return true
  const style = getComputedStyle(element)
  if (style.backgroundImage !== 'none') return true
  const color = style.backgroundColor
  return !(color === 'transparent' || /[,/]\s*0\)$/.test(color))
}

function fitRing(ring: Ring, document: Document): DecorationFit {
  const { node, inset, box, scaleX, scaleY } = ring
  const view = document.defaultView!
  const scroller = document.scrollingElement
  // The document cannot scroll before its origin. It can scroll on toward
  // its far edges only while it has more content there.
  const scrolls = (axis: 'Width' | 'Height') =>
    !!scroller && scroller[`scroll${axis}`] > scroller[`client${axis}`]
  const owned = (hit: Element | null) =>
    !!hit && (hit === node || node.contains(hit))
  /**
   * How far, in view pixels, the side must move inward for the point at x
   * and y to show the ring. Zero means that the point shows it.
   */
  // The nearest ancestor that clips its content away from x and y.
  // The nearest ancestor that clips its content away from x and y, with how
  // far the point lies past each of its clip edges. An ancestor clips each
  // axis on its own, at its padding box plus any clip margin.
  const clipper = (x: number, y: number) => {
    for (
      let parent = node.parentElement;
      parent && parent !== document.documentElement;
      parent = parent.parentElement
    ) {
      const style = view.getComputedStyle(parent)
      const clipX = style.overflowX !== 'visible'
      const clipY = style.overflowY !== 'visible'
      if (!clipX && !clipY) continue
      const margin =
        style.overflowX === 'clip' || style.overflowY === 'clip'
          ? px(style.overflowClipMargin.split(' ').pop() ?? '')
          : 0
      const edges = parent.getBoundingClientRect()
      const left = edges.left + parent.clientLeft
      const top = edges.top + parent.clientTop
      const gap = [
        clipY ? top - margin - y : -Infinity,
        clipX ? x - (left + parent.clientWidth + margin) : -Infinity,
        clipY ? y - (top + parent.clientHeight + margin) : -Infinity,
        clipX ? left - margin - x : -Infinity,
      ]
      if (gap[0]! > 0 || gap[1]! >= 0 || gap[2]! >= 0 || gap[3]! > 0)
        return { parent, gap }
    }
    return undefined
  }
  const shortfall = (side: number, x: number, y: number) => {
    // The root client box leaves out the root scroll bars.
    const right = document.documentElement.clientWidth || view.innerWidth
    const bottom = document.documentElement.clientHeight || view.innerHeight
    const outside = Math.max(1, [-y, x - right + 1, y - bottom + 1, -x][side]!)
    // Where the control itself is clipped, covered or out of the view, the
    // ring beside it has nothing to show and keeps its size.
    const faceX = Math.min(Math.max(x, box.left + 1), box.right - 1)
    const faceY = Math.min(Math.max(y, box.top + 1), box.bottom - 1)
    if (faceX < 0 || faceY < 0 || faceX >= right || faceY >= bottom) return 0
    if (x < 0 || y < 0) return outside
    if (x >= right || y >= bottom)
      return (x >= right && !scrolls('Width')) ||
        (y >= bottom && !scrolls('Height'))
        ? outside
        : 0
    const face = document.elementFromPoint(faceX, faceY)
    if (!owned(face)) return 0
    // Hit testing can reach a little past a clipping edge, so the clip
    // edges are measured.
    const clip = clipper(x, y)
    if (clip) return Math.max(1, clip.gap[side]!)
    const hit = document.elementFromPoint(x, y)
    if (owned(hit)) return 0
    if (!hit) return outside
    // A layer above the ring hides it only where it paints. A ring that the
    // hit test does not reach at all is clipped.
    const layers = document.elementsFromPoint(x, y)
    const index = layers.indexOf(node)
    const cover = (index < 0 ? [] : layers.slice(0, index)).find(
      (layer) => !node.contains(layer) && paints(layer),
    )
    if (index >= 0 && !cover) return 0
    const blocker = cover ?? hit
    const edges = blocker.getBoundingClientRect()
    if (blocker.contains(node)) return outside
    // Another layer covers its border box. It blocks this side only when it
    // reaches past the face on this side and not across to the other side.
    const past = [
      edges.top < box.top,
      edges.right > box.right,
      edges.bottom > box.bottom,
      edges.left < box.left,
    ]
    if (!past[side] || past[(side + 2) % 4]) return 0
    const gap = [
      edges.bottom - y,
      x - edges.left,
      y - edges.top,
      edges.right - x,
    ]
    return Math.max(1, gap[side]!)
  }
  const fit: DecorationFit = [0, 0, 0, 0]
  // A side pulled in this far brings the tilted ring edge to the face.
  const reach = [0, 0, 0, 0]
  for (const [x, y] of [
    [0, 0],
    [ring.width - inset[1] - inset[3], 0],
    [0, ring.height - inset[0] - inset[2]],
    [ring.width - inset[1] - inset[3], ring.height - inset[0] - inset[2]],
  ] as const) {
    const point = project(ring, fit, x, y)
    reach[0] = Math.max(reach[0]!, (box.top - point.y) / scaleY)
    reach[1] = Math.max(reach[1]!, (point.x - box.right) / scaleX)
    reach[2] = Math.max(reach[2]!, (point.y - box.bottom) / scaleY)
    reach[3] = Math.max(reach[3]!, (box.left - point.x) / scaleX)
  }
  const limit = reach.map((value) => Math.max(0, Math.ceil(value)))
  for (let round = 0; round < rounds; round++) {
    const need = [0, 0, 0, 0]
    const { width, height } = project(ring, fit, 0, 0)
    if (width < 2 || height < 2) break
    const miss = (side: number, x: number, y: number) => {
      const point = project(ring, fit, x, y)
      return shortfall(side, point.x, point.y)
    }
    const note = (side: number, value: number) => {
      need[side] = Math.max(need[side]!, value)
    }
    const spans = (length: number) => (length > 96 ? [0.25, 0.5, 0.75] : [0.5])
    for (const share of spans(width)) {
      note(0, miss(0, width * share, edge))
      note(2, miss(2, width * share, height - edge))
    }
    for (const share of spans(height)) {
      note(1, miss(1, width - edge, height * share))
      note(3, miss(3, edge, height * share))
    }
    // A blocked corner belongs to the side whose band is blocked beside it.
    // The band points sit level with the face edge.
    const corners = [
      [0, 3, edge, edge],
      [0, 1, width - edge, edge],
      [2, 1, width - edge, height - edge],
      [2, 3, edge, height - edge],
    ] as const
    for (const [vertical, horizontal, x, y] of corners) {
      if (need[vertical] && need[horizontal]) continue
      if (!miss(vertical, x, y)) continue
      const level = Math.max(edge, -(inset[vertical] + fit[vertical]))
      const side = Math.max(edge, -(inset[horizontal] + fit[horizontal]))
      const besideY = vertical === 0 ? level : height - level
      const besideX = horizontal === 3 ? side : width - side
      const sideMiss = miss(horizontal, x, besideY)
      const levelMiss = miss(vertical, besideX, y)
      note(horizontal, sideMiss)
      note(vertical, levelMiss)
      if (sideMiss || levelMiss) continue
      // Otherwise the nearer side gives way, or the other side when a layer
      // spans the nearer side.
      const [nearer, farther] =
        level >= side ? [vertical, horizontal] : [horizontal, vertical]
      const value = miss(nearer, x, y)
      if (value) note(nearer, value)
      else note(farther, miss(farther, x, y))
    }
    let moved = false
    for (let index = 0; index < 4; index++) {
      if (!need[index] || fit[index]! >= limit[index]!) continue
      const scale = index % 2 ? scaleX : scaleY
      fit[index] = Math.min(
        limit[index]!,
        fit[index]! + Math.max(1, Math.ceil(need[index]! / scale)),
      )
      moved = true
    }
    if (!moved) break
  }
  return fit
}

/**
 * The ring outline with a hole where the control face lies, as a clip path in
 * the ring's own coordinates before its tilt. A raised ring paints above its
 * neighbors and never over its own face.
 */
function decorationFaceClip(ring: Ring, fit: DecorationFit) {
  const { matrix: m, inset } = ring
  const left = inset[3] + fit[3]
  const top = inset[0] + fit[0]
  const width = ring.width - inset[1] - inset[3] - fit[1] - fit[3]
  const height = ring.height - inset[0] - inset[2] - fit[0] - fit[2]
  // The tilt maps the ring plane to the view by this homography.
  const [a, b, c, d, e, f, g, h, i] = [
    m.m11,
    m.m21,
    m.m41,
    m.m12,
    m.m22,
    m.m42,
    m.m14,
    m.m24,
    m.m44,
  ]
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
  if (!det) return 'none'
  const inverse = [
    e * i - f * h,
    c * h - b * i,
    b * f - c * e,
    f * g - d * i,
    a * i - c * g,
    c * d - a * f,
    d * h - e * g,
    b * g - a * h,
    a * e - b * d,
  ]
  const round = (value: number) => Math.round(value * 100) / 100
  const corner = (x: number, y: number) => {
    // The face corner relative to the ring center.
    const u = x - left - width / 2
    const v = y - top - height / 2
    const w = inverse[6]! * u + inverse[7]! * v + inverse[8]!
    const px = (inverse[0]! * u + inverse[1]! * v + inverse[2]!) / w
    const py = (inverse[3]! * u + inverse[4]! * v + inverse[5]!) / w
    return `${round(px + width / 2)}px ${round(py + height / 2)}px`
  }
  // Leave room for antialiasing where the tilted clip meets the face border.
  const clearance = 1
  const face = [
    corner(-clearance, -clearance),
    corner(ring.width + clearance, -clearance),
    corner(ring.width + clearance, ring.height + clearance),
    corner(-clearance, ring.height + clearance),
  ]
  return `polygon(evenodd, 0 0, ${round(width)}px 0, ${round(width)}px ${round(height)}px, 0 ${round(height)}px, 0 0, ${face.join(', ')}, ${face[0]})`
}

/**
 * Pulls each ring inward until every sample point just inside its tilted
 * outer edge shows the ring itself. A clipping ancestor, a cell, a band, a
 * scroll area or a later layer then never cuts or covers it. Rings that could
 * touch are probed in separate passes, so one ring never blocks another.
 */
export function fitDecorations(
  nodes: Iterable<HTMLElement>,
  current: (node: HTMLElement) => DecorationFit,
): Map<HTMLElement, { fit: DecorationFit; face: string }> {
  const result = new Map<HTMLElement, { fit: DecorationFit; face: string }>()
  const first = nodes[Symbol.iterator]().next()
  if (first.done) return result
  const document = first.value.ownerDocument
  if (typeof document.elementFromPoint !== 'function') return result
  const view = document.defaultView!
  const rings: Ring[] = []
  for (const node of nodes) {
    if (!node.isConnected) continue
    const ring = readRing(node, current(node))
    if (!ring) continue
    const { box, reach } = ring
    // Measure only rings that the view shows. Scrolling measures the rest.
    if (
      box.right + reach < 0 ||
      box.bottom + reach < 0 ||
      box.left - reach > view.innerWidth ||
      box.top - reach > view.innerHeight
    )
      continue
    rings.push(ring)
  }
  // Rings whose reach overlaps go to separate passes.
  const passes: Ring[][] = []
  const near = (a: Ring, b: Ring) => {
    const gap = a.reach + b.reach
    return (
      a.box.left - gap < b.box.right &&
      b.box.left - gap < a.box.right &&
      a.box.top - gap < b.box.bottom &&
      b.box.top - gap < a.box.bottom
    )
  }
  for (const ring of rings) {
    const pass = passes.find((items) => !items.some((item) => near(item, ring)))
    if (pass) pass.push(ring)
    else passes.push([ring])
  }
  for (const pass of passes) {
    for (const { node } of pass) probe(node)
    try {
      for (const ring of pass) {
        // A control that another layer covers, such as content under a modal
        // backdrop, keeps its fit until it shows again.
        const { box, node } = ring
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        )
        if (!hit || (hit !== node && !node.contains(hit))) continue
        // Choice lists and inline repeat sections reserve space for the full ring.
        const fit = node.matches(reservedClearance)
          ? unfitted
          : fitRing(ring, document)
        result.set(node, { fit, face: decorationFaceClip(ring, fit) })
      }
    } finally {
      for (const { node } of pass) release(node, current(node))
    }
  }
  return result
}
