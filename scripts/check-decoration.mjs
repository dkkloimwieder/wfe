/**
 * Finds Sketchy decoration that does not paint in full. Run it on demand after
 * a style change. The standard checks and gates do not run it.
 *
 * The theme shrinks a ring that a clipping edge or another layer would cut, so
 * a clipped ring causes no error. This check hovers or focuses the outermost
 * controls of each kind and reads how far the theme pulled each ring inward.
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from '@playwright/test'
import {
  loadPage,
  openSourcePreview,
} from '../examples/shared/browser/runner.mjs'
import { decoratedSelectors } from '../packages/components/src/theme/decoratedSelectors.ts'

const { values: options } = parseArgs({
  options: {
    app: { type: 'string', multiple: true },
    page: { type: 'string', multiple: true },
    scheme: { type: 'string', default: 'light' },
    state: { type: 'string', default: 'hover' },
    popups: { type: 'boolean', default: false },
    workers: { type: 'string', default: '3' },
    help: { type: 'boolean', default: false },
  },
})
if (options.help) {
  console.log(`Usage: node scripts/check-decoration.mjs [options]
  --app gallery|inventory|tracker  Check one app. Repeat for more. Default: all.
  --page <gallery id or path>      Check one page. Repeat for more.
  --scheme light|dark              Default: light.
  --state hover|focus              Default: hover.
  --popups                         Open each menu, dialog and sheet and check inside.
  --workers <count>                Pages to check at the same time. Default: 3.`)
  process.exit()
}
if (!['light', 'dark'].includes(options.scheme))
  throw new Error('Use --scheme light or --scheme dark.')
if (!['hover', 'focus'].includes(options.state))
  throw new Error('Use --state hover or --state focus.')
const workers = Number(options.workers)
if (!Number.isInteger(workers) || workers < 1)
  throw new Error('Use a positive whole number for --workers.')

const config = (name) =>
  fileURLToPath(new URL(`../examples/${name}/vite.config.ts`, import.meta.url))
const catalog = await readFile(
  new URL('../examples/components/gallery/catalog.ts', import.meta.url),
  'utf8',
)
const apps = {
  gallery: {
    configFile: config('components'),
    url: process.env.GALLERY_URL || 'http://127.0.0.1:7792',
    title: 'Component gallery',
    pages: [...catalog.matchAll(/^ {4}id: '([a-z0-9-]+)'/gm)].map((m) => m[1]),
    path: (id) =>
      `/?gallery=${id}&preset=default&scheme=${options.scheme === 'dark' ? 2 : 1}`,
  },
  inventory: {
    configFile: config('inventory'),
    url: process.env.INVENTORY_URL || 'http://127.0.0.1:7810',
    title: 'Inventory | WAMN Industries',
    pages: [
      '/inventory',
      '/transactions',
      '/inventory/INV-0902',
      '/transaction/TX-0902',
      '/operator/adjust',
      '/open-inventory',
    ],
    path: (path) => path,
  },
  tracker: {
    configFile: config('issue-tracker'),
    url: process.env.TRACKER_URL || 'http://127.0.0.1:7808',
    title: 'Issue tracker',
    pages: ['/issues', '/board', '/milestones', '/documents', '/activity'],
    path: (path) => path,
  },
}
const names = options.app ?? Object.keys(apps)
for (const name of names)
  if (!apps[name]) throw new Error(`Unknown app: ${name}`)

/** Runs in the page. */
function installProbe(selector) {
  const sides = ['top', 'right', 'bottom', 'left']
  // A pull of one pixel comes from the random tilt and does not look cut.
  const tolerance = 1
  const reach = 12
  const name = (node) =>
    node
      ? [node.tagName.toLowerCase(), ...[...node.classList].slice(0, 3)].join(
          '.',
        )
      : ''
  const ring = (node) => {
    const style = getComputedStyle(node, '::before')
    return style.content !== 'none' &&
      style.display !== 'none' &&
      style.position === 'absolute'
      ? style
      : undefined
  }
  // A control beside an edge that can still scroll shows its ring after scrolling.
  const scrollable = (node, side) => {
    const box = node.getBoundingClientRect()
    for (let area = node.parentElement; area; area = area.parentElement) {
      const style = getComputedStyle(area)
      const vertical = side % 2 === 0
      const root = area === document.scrollingElement
      if (
        !root &&
        !/auto|scroll/.test(vertical ? style.overflowY : style.overflowX)
      )
        continue
      const edge = root
        ? { top: 0, right: innerWidth, bottom: innerHeight, left: 0 }
        : area.getBoundingClientRect()
      const near =
        Math.abs(box[sides[side]] - edge[sides[side]]) < reach ||
        (side === 0 || side === 3
          ? box[sides[side]] < edge[sides[side]]
          : box[sides[side]] > edge[sides[side]])
      const rest = [
        area.scrollTop,
        area.scrollWidth - area.clientWidth - area.scrollLeft,
        area.scrollHeight - area.clientHeight - area.scrollTop,
        area.scrollLeft,
      ][side]
      if (near && rest > 1) return true
    }
    return false
  }
  let next = 0
  window.decorationProbe = {
    /** The outermost visible controls of each kind inside the scope. */
    targets(scope) {
      const kinds = new Map()
      const roots = scope
        ? [...document.querySelectorAll(scope)].filter(
            (node) => node.getClientRects().length,
          )
        : [document]
      for (const root of roots)
        for (const node of root.querySelectorAll(selector)) {
          const box = node.getBoundingClientRect()
          const x = box.x + box.width / 2
          const y = box.y + box.height / 2
          if (
            box.width < 2 ||
            box.height < 2 ||
            x < 0 ||
            y < 0 ||
            x > innerWidth ||
            y > innerHeight ||
            !ring(node)
          )
            continue
          const hit = document.elementFromPoint(x, y)
          if (!hit || !node.contains(hit)) continue
          node.dataset.decorationProbe ??= String(++next)
          const kind = `${name(node)} in ${name(node.parentElement)}`
          if (!kinds.has(kind)) kinds.set(kind, [])
          kinds
            .get(kind)
            .push({ kind, id: node.dataset.decorationProbe, x, y, box })
        }
      return [...kinds.values()].flatMap((items) => {
        const pick = (better) =>
          items.reduce((a, b) => (better(b.box, a.box) ? b : a))
        return [
          ...new Set([
            pick((a, b) => a.top < b.top),
            pick((a, b) => a.bottom > b.bottom),
            pick((a, b) => a.left < b.left),
            pick((a, b) => a.right > b.right),
          ]),
        ].map(({ kind, id, x, y }) => ({ kind, id, x, y }))
      })
    },
    focus(id) {
      const node = document.querySelector(`[data-decoration-probe="${id}"]`)
      const target = node?.matches('button, a, input, select, textarea')
        ? node
        : (node?.querySelector('input, button, select, textarea, [tabindex]') ??
          node)
      target?.focus({ focusVisible: true, preventScroll: true })
    },
    /** How far each side of a visible ring is cut, or undefined without a ring. */
    read(id) {
      const node = document.querySelector(`[data-decoration-probe="${id}"]`)
      const style = node && ring(node)
      if (!style || Number(style.opacity) < 0.05) return
      const box = node.getBoundingClientRect()
      const cut = sides.map(
        (side) =>
          parseFloat(
            node.style.getPropertyValue(`--_ui-decoration-fit-${side}`),
          ) || 0,
      )
      let clip
      // Choice rows keep their full ring, so their clip edges are measured.
      for (let area = node; area; area = area.parentElement) {
        if (area === document.documentElement) break
        const own = getComputedStyle(area)
        const clipX = own.overflowX !== 'visible'
        const clipY = own.overflowY !== 'visible'
        if (!clipX && !clipY) continue
        const margin =
          own.overflowX === 'clip' && own.overflowY === 'clip'
            ? parseFloat(own.overflowClipMargin.split(' ').pop()) || 0
            : 0
        const outer = area.getBoundingClientRect()
        const left = outer.left + area.clientLeft - margin
        const top = outer.top + area.clientTop - margin
        const right = left + area.clientWidth + 2 * margin
        const bottom = top + area.clientHeight + 2 * margin
        const size = 6
        const past = [
          clipY ? top - box.top + size : 0,
          clipX ? box.right + size - right : 0,
          clipY ? box.bottom + size - bottom : 0,
          clipX ? left - box.left + size : 0,
        ]
        past.forEach((value, side) => {
          if (value > cut[side] + 0.5) {
            cut[side] = Math.round(value * 10) / 10
            clip ??= name(area)
          }
        })
      }
      const bad = cut.map((value, side) =>
        value > tolerance && !scrollable(node, side) ? value : 0,
      )
      return {
        cut: bad,
        clip,
        text: (node.innerText || node.getAttribute('aria-label') || '')
          .replace(/\s+/g, ' ')
          .slice(0, 32),
      }
    },
  }
}

const popupTriggers =
  '[aria-haspopup]:not([aria-haspopup="false"], :disabled, [aria-disabled="true"])'
const popups =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], .ui-popover'

const findings = new Map()
const failures = []
let controls = 0

async function probe(page, label, scope) {
  const targets = await page.evaluate(
    (value) => window.decorationProbe.targets(value),
    scope,
  )
  for (const target of targets) {
    if (options.state === 'focus')
      await page.evaluate((id) => window.decorationProbe.focus(id), target.id)
    else await page.mouse.move(target.x, target.y)
    // The theme fits the ring in the next frames.
    await page.waitForTimeout(90)
    const result = await page.evaluate(
      (id) => window.decorationProbe.read(id),
      target.id,
    )
    if (!result) continue
    controls++
    if (!result.cut.some(Boolean)) continue
    const found = findings.get(target.kind)
    if (found) {
      found.pages.add(label)
      if (Math.max(...result.cut) > Math.max(...found.cut))
        Object.assign(found, result)
    } else findings.set(target.kind, { ...result, pages: new Set([label]) })
  }
}

async function probePopups(page, label) {
  const triggers = page.locator(popupTriggers).filter({ visible: true })
  const count = Math.min(await triggers.count(), 8)
  for (let index = 0; index < count; index++) {
    const trigger = triggers.nth(index)
    const opened = await trigger
      .click({ timeout: 1500 })
      .then(() => true)
      .catch(() => false)
    if (!opened) continue
    // Let the opening motion end before the rings are measured.
    await page.waitForTimeout(500)
    await probe(page, `${label} (popup ${index + 1})`, popups)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
  }
}

const queue = []
for (const name of names) {
  const pages = options.page
    ? apps[name].pages.filter((id) => options.page.includes(id))
    : apps[name].pages
  for (const id of pages) queue.push({ name, id })
}
if (!queue.length) throw new Error('No page matches --page.')

const started = Date.now()
const servers = {}
let browser
try {
  for (const name of new Set(queue.map((item) => item.name)))
    servers[name] = await openSourcePreview(apps[name])
  browser = await chromium.launch()
  // The pages share one context, so its cache keeps the dev server fast.
  const context = await browser.newContext({
    viewport: { width: 1440, height: 950 },
    colorScheme: options.scheme,
    reducedMotion: 'no-preference',
  })
  await context.addInitScript((scheme) => {
    const key = 'wfe.settings.demo.anonymous'
    const save = (name, value) =>
      localStorage.setItem(
        `${key}.${name}`,
        JSON.stringify({ version: 1, value }),
      )
    save('theme', 'default')
    save('scheme', scheme)
    sessionStorage.setItem('inventory-demo-signed-in', 'yes')
  }, options.scheme)
  await context.addInitScript(
    installProbe,
    [...decoratedSelectors, '.ui-slider-thumb', '.ui-kanban-item'].join(', '),
  )
  const report = {}
  const check = async ({ name, id }) => {
    const label = `${name}:${id}`
    const page = await context.newPage()
    page.setDefaultTimeout(20_000)
    try {
      await loadPage(
        page,
        new URL(apps[name].path(id), servers[name].url).href,
        {
          report,
          caseName: label,
          ready: () =>
            page.waitForFunction(
              () =>
                document.querySelector('[data-ui-decoration]') &&
                !/loading example/i.test(document.body.innerText),
            ),
        },
      )
      await page.waitForTimeout(900)
      await probe(page, label)
      if (options.popups) await probePopups(page, label)
    } catch (error) {
      failures.push(`${label}: ${error.message.split('\n')[0]}`)
    } finally {
      await page.close()
    }
  }
  const total = queue.length
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (queue.length) await check(queue.shift())
    }),
  )
  for (const [kind, { cut, clip, text, pages }] of findings) {
    const [top, right, bottom, left] = cut
    const list = [...pages]
    console.log(
      `CUT ${kind} "${text}"\n    top ${top}px, right ${right}px, bottom ${bottom}px, left ${left}px${clip ? `, clipped by ${clip}` : ''}\n    ${list.slice(0, 5).join(', ')}${list.length > 5 ? ` and ${list.length - 5} more` : ''}`,
    )
  }
  for (const failure of failures) console.log(`FAILED ${failure}`)
  console.log(
    `${total} pages, ${controls} rings (${options.scheme}, ${options.state}${options.popups ? ', popups' : ''}), ${findings.size} kinds cut, ${failures.length} pages failed, ${Math.round((Date.now() - started) / 1000)} s`,
  )
  if (findings.size || failures.length || !controls) process.exitCode = 1
} finally {
  await browser?.close()
  for (const server of Object.values(servers)) await server.close?.()
}
