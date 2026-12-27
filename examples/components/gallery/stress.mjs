import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { launchBrowser, loadPage } from '../../shared/browser/runner.mjs'

const repeats = 8
const actionLabel = 'mount'

function installCapture() {
  window.galleryStressAction = 'mount'
  function record(kind, detail) {
    return window.recordGalleryStress({
      kind,
      action: window.galleryStressAction,
      ...detail,
    })
  }
  window.reportSmokeSolidDiagnostic = ({
    code,
    severity,
    message,
    ownerPath,
    loc,
  }) =>
    record('solid', {
      code,
      severity,
      message,
      ownerPath: ownerPath ?? [],
      loc: loc ?? null,
    })
  for (const level of ['warn', 'error']) {
    const original = console[level]
    console[level] = (...args) => {
      void record('console', {
        severity: level,
        message: args.map(String).join(' '),
      })
      original.apply(console, args)
    }
  }
  window.addEventListener('error', (event) => {
    if (event instanceof ErrorEvent)
      void record('window-error', { severity: 'error', message: event.message })
  })
  window.addEventListener('unhandledrejection', (event) => {
    void record('unhandled-rejection', {
      severity: 'error',
      message: String(event.reason),
    })
  })
}

async function exercise({ id, preset, round, presets }) {
  const { flush } = window.galleryStress
  const stage = document.querySelector('.gallery-example-host')
  const counts = {}
  const key = (target, name) =>
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
      }),
    )
  const pointer = (target, type, options = {}) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerType: 'mouse',
        isPrimary: true,
        pointerId: 1,
        ...options,
      }),
    )
  const click = (target) => {
    pointer(target, 'pointerdown', { buttons: 1 })
    target.focus({ preventScroll: true })
    pointer(target, 'pointerup')
    target.click()
  }
  function action(label, run) {
    window.galleryStressAction = label
    counts[label] = (counts[label] ?? 0) + 1
    run()
    flush()
  }
  function label(target) {
    return (
      target.getAttribute('aria-label') ||
      target.getAttribute('title') ||
      target.labels?.[0]?.textContent ||
      target.textContent ||
      target.getAttribute('placeholder') ||
      target.getAttribute('data-slot') ||
      target.getAttribute('type') ||
      target.tagName
    )
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 120)
  }
  function available(target) {
    return (
      target instanceof HTMLElement &&
      target.isConnected &&
      !target.matches(':disabled, [aria-disabled="true"]') &&
      !target.closest('[inert], [hidden], [aria-hidden="true"]') &&
      target.getClientRects().length > 0
    )
  }
  function changeQuery(next) {
    const url = new URL(location.href)
    for (const [name, value] of Object.entries(next))
      url.searchParams.set(name, value)
    history.replaceState(null, '', url)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }
  function edit(target) {
    if (target.readOnly) return
    target.focus({ preventScroll: true })
    const type = target.type
    if (target instanceof HTMLSelectElement) {
      const enabled = [...target.options].filter((option) => !option.disabled)
      if (!enabled.length) return
      const current = enabled.findIndex((option) => option.selected)
      target.value = enabled[(current + 1) % enabled.length].value
    } else if (type === 'file') {
      const transfer = new DataTransfer()
      transfer.items.add(
        new File(['example'], `sample-${round}.txt`, {
          type: 'text/plain',
          lastModified: 0,
        }),
      )
      target.files = transfer.files
    } else if (type === 'number' || type === 'range') {
      try {
        target.stepUp()
      } catch {
        target.value = String((round % 2) + 1)
      }
    } else {
      const sample = {
        date: '2026-11-29',
        'datetime-local': '2026-11-29T12:30',
        email: 'demo@example.test',
        time: '12:30',
        url: 'https://example.test',
      }
      const text = sample[type] ?? (round % 2 ? 'Orbit' : 'A')
      if (target.isContentEditable) target.textContent = text
      else target.value = text
    }
    target.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    flush()
    target.dispatchEvent(new Event('change', { bubbles: true }))
  }
  function visitControls(root, selector, run) {
    const visited = new Set()
    for (const target of root.querySelectorAll(selector)) {
      if (!available(target)) continue
      const name = label(target)
      const signature = [
        target.getAttribute('data-slot'),
        target.getAttribute('role'),
        target.type,
        target.closest('td') ? name.replace(/\d+/g, '#') : name,
      ].join('/')
      if (visited.has(signature)) continue
      visited.add(signature)
      run(target, name)
    }
  }
  const interactive =
    'button, select, textarea, input:not([type="hidden"]), [contenteditable="true"], [role="button"], [role="slider"], [role="tab"], [role="treeitem"], [role="option"], [role^="menuitem"], [role="checkbox"], [role="radio"], [role="switch"], [tabindex="0"], a[href^="#"]'
  const popup =
    '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-slot="popover-content"]'
  const dismiss = () => {
    if (document.activeElement) key(document.activeElement, 'Escape')
  }
  const edits =
    'input:not([type="button"], [type="checkbox"], [type="radio"], [type="submit"], [type="reset"]), textarea, select, [contenteditable="true"]'

  if (window.galleryStressControl) {
    action('change controlled value from outside', () => {
      document.querySelector('.gallery-stage').focus({ preventScroll: true })
      window.galleryStressControl(true)
    })
    action('restore controlled value from outside', () =>
      window.galleryStressControl(false),
    )
  }

  visitControls(stage, interactive, (target, name) => {
    if (target.matches(edits)) {
      action(`edit ${name}`, () => edit(target))
    } else {
      action(`activate ${name}`, () => click(target))
    }
    for (const panel of document.querySelectorAll(popup)) {
      if (!available(panel)) continue
      if (
        panel.matches(
          '[role="dialog"], [role="alertdialog"], [data-slot="popover-content"]',
        )
      )
        visitControls(panel, edits, (field, fieldName) =>
          action(`edit ${fieldName} in ${name}`, () => edit(field)),
        )
      const choices = [
        ...panel.querySelectorAll(
          '[role="option"], [role^="menuitem"], [role="gridcell"] button, [role="gridcell"][tabindex]',
        ),
      ].filter(available)
      if (choices.length) {
        const choice = choices[(round - 1) % choices.length]
        action(`choose in ${name}`, () => click(choice))
      }
    }
    if (available(target)) {
      action(`keyboard ${name}`, () => {
        target.focus({ preventScroll: true })
        for (const arrow of [
          'ArrowDown',
          'ArrowRight',
          'ArrowLeft',
          'ArrowUp',
        ]) {
          key(document.activeElement ?? target, arrow)
          flush()
        }
      })
    }
    action(`dismiss ${name}`, dismiss)
    if (new URLSearchParams(location.search).get('gallery') !== id)
      action('return to entry', () =>
        changeQuery({ gallery: id, state: 'normal' }),
      )
  })
  for (const input of stage.querySelectorAll('input[type="file"]')) {
    if (input.disabled || available(input)) continue
    action(`choose file for ${label(input)}`, () => edit(input))
  }
  visitControls(
    stage,
    '[aria-haspopup], [data-slot="context-menu-trigger"], [data-slot="hover-card-trigger"], [data-slot="tooltip-trigger"]',
    (target, name) => {
      action(`hover ${name}`, () => {
        pointer(target, 'pointerenter')
        target.dispatchEvent(new MouseEvent('mouseenter'))
      })
      if (target.matches('[data-slot="context-menu-trigger"]'))
        action(`context menu ${name}`, () =>
          target.dispatchEvent(
            new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
          ),
        )
    },
  )
  visitControls(
    stage,
    '[draggable="true"], [data-slot="resizable-handle"], [role="separator"][tabindex], canvas',
    (target, name) => {
      action(`drag ${name}`, () => {
        const bounds = target.getBoundingClientRect()
        const point = {
          clientX: bounds.left + bounds.width / 2,
          clientY: bounds.top + bounds.height / 2,
        }
        pointer(target, 'pointerdown', { ...point, buttons: 1 })
        pointer(target, 'pointermove', {
          ...point,
          clientX: point.clientX + 24,
          buttons: 1,
        })
        pointer(target, 'pointerup', { ...point, clientX: point.clientX + 24 })
      })
    },
  )
  for (const name of ['Example state', 'Preview width']) {
    const group = document.querySelector(`[role="group"][aria-label="${name}"]`)
    if (group)
      for (const target of group.querySelectorAll('button')) {
        if (!available(target)) continue
        action(`gallery ${label(target)}`, () => click(target))
        await Promise.resolve()
      }
  }
  action('change direction', () => {
    document.documentElement.dir = 'rtl'
  })
  await new Promise(requestAnimationFrame)
  action('restore direction', () => {
    document.documentElement.dir = 'ltr'
  })
  action('change preset', () =>
    changeQuery({
      preset: presets[(presets.indexOf(preset) + 1) % presets.length],
    }),
  )
  await new Promise(requestAnimationFrame)
  action('restore preset and width', () =>
    changeQuery({ preset, state: 'normal', viewport: 'full' }),
  )
  await new Promise(requestAnimationFrame)
  await window.recordGalleryStress()
  return counts
}

export async function runGalleryStress({
  configurePage,
  base = process.env.BENCH_URL,
  output = process.env.BENCH_STRESS_REPORT,
  pattern = process.env.BENCH_ENTRY_PATTERN,
  phase = process.env.BENCH_STRESS_PHASE ?? 'all',
} = {}) {
  if (!base || !output)
    throw new Error('Set BENCH_URL and BENCH_STRESS_REPORT for gallery stress')
  if (!['all', 'first', 'repeat'].includes(phase))
    throw new Error(`Unknown gallery stress phase "${phase}"`)
  const filter = pattern && new RegExp(pattern)
  const path = resolve(output)
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, '')
  const save = (event) => appendFile(path, JSON.stringify(event) + '\n')
  const browser = await launchBrowser()
  let failed = false
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    })
    let visit
    let action = actionLabel
    await page.exposeBinding('recordGalleryStress', (_, event) => {
      if (event) visit.records.push(event)
    })
    await page.addInitScript(installCapture)
    await configurePage?.(page)
    page.on('console', (message) => {
      const severity = message.type() === 'warning' ? 'warn' : message.type()
      if (severity === 'warn' || severity === 'error')
        visit.records.push({
          kind: 'browser-console',
          severity,
          action,
          message: message.text(),
        })
    })
    page.on('pageerror', (error) => {
      visit.records.push({
        kind: 'page-error',
        severity: 'error',
        action,
        message: error.message,
      })
    })
    page.on('requestfailed', (request) => {
      visit.records.push({
        kind: 'request-failure',
        severity: 'error',
        action,
        message: request.failure()?.errorText,
        url: request.url(),
        resource: request.resourceType(),
      })
    })
    page.on('response', (response) => {
      if (response.status() >= 400)
        visit.records.push({
          kind: 'http-error',
          severity: 'error',
          action,
          message: String(response.status()),
          url: response.url(),
        })
    })
    const report = {}
    const ready = async () => {
      await page.waitForFunction(() => window.galleryStress)
      await page.locator('.gallery-example-host .gallery-preview').waitFor()
      await page
        .getByRole('status')
        .filter({ hasText: 'Loading example' })
        .waitFor({ state: 'hidden' })
    }
    async function start(id, preset, pass) {
      visit = { id, preset, pass, actions: {}, records: [] }
      action = actionLabel
      const url = new URL(base)
      url.searchParams.set('galleryStress', '')
      url.searchParams.set('gallery', id)
      url.searchParams.set('preset', preset)
      const priorRetries = report.networkChangeRetryCount ?? 0
      try {
        await loadPage(page, url.href, {
          report,
          caseName: [pass, id, preset].join(' '),
          ready,
          waitUntil: 'domcontentloaded',
        })
      } finally {
        visit.retries = report.networkChangeRetries?.slice(priorRetries) ?? []
      }
    }
    async function finish() {
      await save(visit)
      failed ||= Boolean(visit.failure || visit.records.length)
      console.log(
        `${visit.pass} ${visit.id} ${visit.preset} ${visit.records.length} findings`,
      )
    }
    try {
      await start('', reviewPresetIds[0], 'catalog')
    } catch (error) {
      visit.failure = error.message
      await finish()
      throw error
    }
    const entries = await page.evaluate(() => window.galleryStress.entries)
    await finish()
    const selected = entries.filter((id) => !filter || filter.test(id))
    if (!selected.length) throw new Error(`No gallery entries match ${pattern}`)
    await save({ entries, selected, phase })
    async function run(id, preset, pass, rounds, attempt = 1) {
      try {
        await start(id, preset, pass)
        for (let round = 1; round <= rounds; round++) {
          action = `exercise round ${round}`
          const counts = await page.evaluate(exercise, {
            id,
            preset,
            round,
            presets: reviewPresetIds,
          })
          for (const [name, count] of Object.entries(counts))
            visit.actions[name] = (visit.actions[name] ?? 0) + count
        }
        for (let round = 1; round <= rounds; round++) {
          action = `remount round ${round}`
          await page.evaluate((label) => {
            window.galleryStressAction = label
            window.galleryStress.remount()
          }, action)
          await ready()
          visit.actions.remount = (visit.actions.remount ?? 0) + 1
        }
        action = 'dispose'
        await page.evaluate(async () => {
          window.galleryStressAction = 'dispose'
          window.galleryFixture.stop()
          await window.recordGalleryStress()
        })
      } catch (error) {
        visit.failure = error.message
      }
      visit.attempt = attempt
      const interruptedModule = visit.records.some(
        (record) =>
          record.kind === 'request-failure' &&
          record.action !== actionLabel &&
          record.resource === 'script' &&
          record.message?.includes('net::ERR_NETWORK_CHANGED'),
      )
      await finish()
      if (interruptedModule && attempt < 3)
        await run(id, preset, pass, rounds, attempt + 1)
    }
    if (phase !== 'repeat')
      for (const id of selected)
        for (const preset of reviewPresetIds) await run(id, preset, 'first', 1)
    if (phase !== 'first')
      for (const id of selected)
        await run(
          id,
          reviewPresetIds[entries.indexOf(id) % reviewPresetIds.length],
          'repeat',
          repeats,
        )
  } finally {
    await browser.close()
  }
  if (failed) process.exitCode = 1
}
