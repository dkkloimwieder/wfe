// Measures where one line of value text sits in each input frame on a variants page.
// The text center is midway between the top of the glyphs and the baseline.
// The baseline is the last row with a fifth of the densest row's ink, so thin
// descenders do not move it. The offset is text center minus box center.

const frameSelector = [
  '.ui-field-value',
  '.ui-input-affix',
  '.choice-control',
  '.ui-control-frame',
  '.popup-trigger',
  'select.ui-native-select',
  'input.ui-input',
].join(', ')
const measuredStates = ['rest', 'disabled', 'read-only']

function markFrames({ selector, states }) {
  const frames = []
  for (const cell of document.querySelectorAll(
    '[data-variant-row] [data-preset][data-variant-state]',
  )) {
    if (!states.includes(cell.dataset.variantState)) continue
    const group = cell.querySelector('.ui-input-group')
    // An input group joins controls. Each part centers its own text.
    const candidates = group
      ? Array.from(group.children)
      : [
          Array.from(cell.querySelectorAll(selector)).find(
            (node) => !node.parentElement.closest(selector),
          ),
        ]
    // A slider shows no value text in a field frame.
    if (cell.querySelector('[role="slider"]')) continue
    for (const frame of candidates) {
      if (!frame) continue
      const bounds = frame.getBoundingClientRect()
      // A multi-line textarea keeps its first line at the top.
      if (frame.querySelector('textarea') || frame.matches('textarea')) continue
      if (bounds.height < 20 || bounds.height > 48) continue
      const index = frames.length
      frame.dataset.centerFrame = String(index)
      frames.push({
        index,
        kind: cell.closest('[data-variant-row]').dataset.variantRow,
        preset: cell.dataset.preset,
        state: cell.dataset.variantState,
      })
    }
  }
  return frames
}

function frameBoxes() {
  return Array.from(
    document.querySelectorAll('[data-center-frame]'),
    (frame) => {
      const bounds = frame.getBoundingClientRect()
      const style = getComputedStyle(frame)
      const scroller = frame.closest('.variant-states')
      const clip = scroller.getBoundingClientRect()
      const clipLeft = clip.left + scroller.clientLeft
      const clipTop = clip.top + scroller.clientTop
      return {
        index: Number(frame.dataset.centerFrame),
        top: Math.ceil(
          Math.max(bounds.top + parseFloat(style.borderTopWidth), clipTop) +
            scrollY,
        ),
        bottom: Math.floor(
          Math.min(
            bounds.bottom - parseFloat(style.borderBottomWidth),
            clipTop + scroller.clientHeight,
          ) + scrollY,
        ),
        left: Math.ceil(Math.max(bounds.left, clipLeft) + scrollX),
        right: Math.floor(
          Math.min(bounds.right, clipLeft + scroller.clientWidth) + scrollX,
        ),
        center: bounds.top + scrollY + bounds.height / 2,
      }
    },
  )
}

async function inkOffsets({ image, boxes }) {
  const blob = await (await fetch(`data:image/png;base64,${image}`)).blob()
  const bitmap = await createImageBitmap(blob)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  const results = []
  for (const { index, top, bottom, left, right, center } of boxes) {
    if (top < 0 || bottom > canvas.height)
      throw new Error(`Field box ${index} is outside the capture`)
    if (right - left < 4 || bottom - top < 4) continue
    const width = right - left
    const height = bottom - top
    const { data } = context.getImageData(left, top, width, height)
    const rows = []
    for (let y = 0; y < height; y++) {
      let ink = 0
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4
        if (data[at] - data[at + 1] >= 96 && data[at + 2] - data[at + 1] >= 96)
          ink++
      }
      rows.push(ink)
    }
    const densest = Math.max(...rows)
    // An empty frame has no text to center.
    if (densest < 2) continue
    // A stray pixel is not a glyph top. A thin glyph still counts.
    const first = rows.findIndex(
      (ink) => ink >= Math.min(densest, Math.max(3, 0.1 * densest)),
    )
    const baseline = rows.findLastIndex((ink) => ink >= 0.2 * densest)
    const inkCenter = top + (first + baseline + 1) / 2
    results.push({
      index,
      offset: Math.round((inkCenter - center) * 100) / 100,
    })
  }
  return results
}

/** Returns the text center offset of each single-line frame on the open variants page. */
export async function measureTextCentering(page) {
  await page.mouse.move(0, 0)
  const viewport = page.viewportSize()
  const frames = await page.evaluate(markFrames, {
    selector: frameSelector,
    states: measuredStates,
  })
  // Capture only the specimens that contain a measured frame. Open popups
  // elsewhere in the matrix can reflow while they position themselves.
  // Keep the same grid columns and styles inside each measured frame.
  const captureStyle = await page.addStyleTag({
    content: `
      html, .variant-states { scrollbar-width: none; }
      .variant-live,
      .variant-sample:not(:has([data-center-frame])),
      .variant-sample [data-popper-positioner]:not(:has([data-center-frame])) {
        display: none;
      }
      [data-center-frame],
      [data-center-frame] *,
      [data-center-frame]::placeholder,
      [data-center-frame] ::placeholder {
        -webkit-text-fill-color: magenta !important;
      }
      [data-center-frame] .ui-value-symbol { color: magenta !important; }
    `,
  })
  try {
    // Size the viewport before reading any boxes. Chromium changes the
    // scrollbar layout when it captures past the viewport on its own.
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    )
    await page.setViewportSize({ width: viewport.width, height })
    const offsets = await captureTextCentering(page)
    return offsets.map(({ index, offset }) => ({ ...frames[index], offset }))
  } finally {
    await page.setViewportSize(viewport)
    await captureStyle.evaluate((style) => style.remove())
    await page.evaluate(() => {
      for (const frame of document.querySelectorAll('[data-center-frame]'))
        delete frame.dataset.centerFrame
    })
  }
}

async function captureTextCentering(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    window.scrollTo(0, 0)
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
  })
  // Read only the tinted glyphs from a capture in document coordinates.
  // The tint leaves the field geometry, font, and line height in place.
  const boxes = await page.evaluate(frameBoxes)
  const image = await page.screenshot({ scale: 'css' })
  const after = await page.evaluate(frameBoxes)
  const moved = boxes.findIndex(({ top, bottom, center }, index) => {
    const frame = after[index]
    return (
      frame.top !== top || frame.bottom !== bottom || frame.center !== center
    )
  })
  if (moved !== -1)
    throw new Error(
      `Field box moved during capture: ${JSON.stringify(boxes[moved])} → ${JSON.stringify(after[moved])}`,
    )
  return page.evaluate(inkOffsets, {
    image: image.toString('base64'),
    boxes: boxes.map((box, index) => ({
      ...box,
      left: Math.min(box.left, after[index].left),
      right: Math.max(box.right, after[index].right),
    })),
  })
}
