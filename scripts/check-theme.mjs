import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = join(root, 'packages/components/src')

/** Style sheets that may name a preset. Everything else reads tokens only. */
export const presetSheets = ['tokens.css']
// Sketchy decoration has a preset-specific ring. Keep that selector in its
// own sheet so it follows the decoration scope and cascade.
const sketchyDecoration =
  /^\s*(?::scope(?:\[data-ui-preset='default'\]|:not\(\[data-ui-preset='default'\]\))|:where\(:scope\[data-ui-preset='default'\]\))(?:\s*\{)?\s*$/

/** Forced-color keywords are deliberate fallbacks, not drift. */
const systemColors =
  /^(Canvas|CanvasText|LinkText|VisitedText|ActiveText|ButtonFace|ButtonText|ButtonBorder|Field|FieldText|Highlight|HighlightText|SelectedItem|SelectedItemText|Mark|MarkText|GrayText|AccentColor|AccentColorText)$/

const systemColorWord =
  /\b(Canvas|CanvasText|ButtonFace|ButtonText|Highlight|HighlightText|GrayText|LinkText)\b/

/** Every `var(--token, literal)` fallback, keyed by token, then by fallback text. */
export function collectFallbacks(files) {
  const tokens = new Map()
  for (const [file, text] of files) {
    for (const match of text.matchAll(/var\(\s*(--[\w-]+)\s*,/g)) {
      let index = match.index + match[0].length
      let depth = 1
      const start = index
      while (index < text.length && depth > 0) {
        if (text[index] === '(') depth++
        else if (text[index] === ')') depth--
        index++
      }
      const fallback = text
        .slice(start, index - 1)
        .replace(/\s+/g, ' ')
        .trim()
      if (fallback.includes('var(') || systemColors.test(fallback)) continue
      const line = text.slice(0, match.index).split('\n').length
      if (!tokens.has(match[1])) tokens.set(match[1], new Map())
      const values = tokens.get(match[1])
      if (!values.has(fallback)) values.set(fallback, [])
      values.get(fallback).push(`${file}:${line}`)
    }
  }
  return tokens
}

const actionDecorationOverride =
  /^(?:--ui-action-decoration-(?:transform|inset)|--_ui-action-decoration-opacity)\s*:/
const disclosureColor = /^--_?ui-(?:disclosure|triangle)[\w-]*color\s*:/
const disclosureSelector =
  /\.(?:ui-disclosure-(?:indicator|arrow|chevron|decoration)|ui-choice-icon)\b/
const disclosureTrigger =
  /(?:^|[\s,])\.(?:ui-disclosure-trigger|ui-tree-toggle|sub-table-toggle|ui-dashboard-divider-toggle)(?![\w-])/
const choiceRow =
  /\.(?:popup-option|ui-menu-item|ui-command-option|ui-tree-item|ui-sidebar-link|ui-action-label)(?![\w-])|\[data-context-option\b|\[role\s*=\s*['"]?(?:option|menuitem(?:checkbox|radio)?|treeitem)\b|\[data-slot\s*\$?=\s*['"]?(?:(?:select|combobox|dropdown-menu|context-menu)-item\b|-item-label\b)|\.ui-dashboard-(?:navigation|menu)(?:\s*&)?(?:\s*>\s*|\s+)(?::is\(\s*)?a\b/
const choicePaint =
  /^(?:outline[\w-]*|border[\w-]*|background[\w-]*|box-shadow|text-shadow|text-decoration[\w-]*|filter|mask[\w-]*|--_?ui-(?:choice-row|choice-label|choice-selected|action-ring|action-decoration)[\w-]*)\s*:/
const choicePaintSheets = new Set([
  'packages/components/src/styles/states.css',
  'packages/components/src/styles/decoration.css',
])

function inspectStateStyles(file, text) {
  const name = file.split('/').pop()
  const css = text.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, ' '),
  )
  const problems = []
  const selectors = []
  for (const match of css.matchAll(/([^{};]*)([{};]|$)/g)) {
    const [, fragment, end] = match
    const rule = fragment.trim()
    if (end === '{') {
      selectors.push(rule)
      continue
    }
    let owner
    if (
      !choicePaintSheets.has(file) &&
      choicePaint.test(rule) &&
      choiceRow.test(selectors.join(' '))
    ) {
      owner = 'states.css or decoration.css'
    }
    if (name !== 'decoration.css' && actionDecorationOverride.test(rule)) {
      owner = 'decoration.css'
    }
    if (
      name !== 'disclosure.css' &&
      (disclosureColor.test(rule) ||
        (/^(?:color|fill|stroke)\s*:/.test(rule) &&
          (selectors.some((selector) => disclosureSelector.test(selector)) ||
            disclosureTrigger.test(selectors.at(-1) ?? '') ||
            (/^&(?::|\[)/.test(selectors.at(-1) ?? '') &&
              selectors.some((selector) => disclosureTrigger.test(selector))))))
    ) {
      owner = 'disclosure.css'
    }
    if (owner) {
      const offset = match.index + fragment.length - fragment.trimStart().length
      problems.push({
        kind: 'shared-state',
        message: `${rule.split(':')[0].trim()} belongs in ${owner}`,
        at: [`${file}:${css.slice(0, offset).split('\n').length}`],
      })
    }
    if (end === '}') selectors.pop()
  }
  return problems
}

export function inspectTheme(files, scripts = []) {
  const problems = []
  for (const [token, values] of collectFallbacks(files)) {
    if (values.size > 1)
      problems.push({
        kind: 'fallback',
        message: `${token} has ${values.size} literal fallbacks: ${[...values.keys()].join(' | ')}`,
        at: [...values.values()].map((locations) => locations[0]),
      })
  }
  for (const [file, text] of files) {
    problems.push(...inspectStateStyles(file, text))
    text.split('\n').forEach((line, index) => {
      // Forced-color rules may need !important to win over author paint.
      if (/!important/.test(line) && !systemColorWord.test(line))
        problems.push({
          kind: 'important',
          message: '!important declaration',
          at: [`${file}:${index + 1}`],
        })
      if (
        /data-ui-preset/.test(line) &&
        !presetSheets.includes(file.split('/').pop()) &&
        !(
          file === 'packages/components/src/styles/decoration.css' &&
          sketchyDecoration.test(line)
        )
      )
        problems.push({
          kind: 'preset-selector',
          message: 'preset selector outside the token sheet',
          at: [`${file}:${index + 1}`],
        })
    })
  }
  for (const [file, text] of scripts) {
    text.split('\n').forEach((line, index) => {
      if (/useThemePreset\(/.test(line))
        problems.push({
          kind: 'preset-test',
          message: 'component reads the preset',
          at: [`${file}:${index + 1}`],
        })
    })
  }
  return problems
}

function read(directory, pattern) {
  const entries = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      if (['vendor', 'theme'].includes(entry.name)) continue
      entries.push(...read(path, pattern))
    } else if (pattern.test(entry.name))
      entries.push([relative(root, path), readFileSync(path, 'utf8')])
  }
  return entries
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const strict = process.argv.includes('--strict')
  const problems = inspectTheme(read(source, /\.css$/), read(source, /\.tsx?$/))
  const counts = Object.groupBy(problems, ({ kind }) => kind)
  console.log(
    `Theme check: ${problems.length} findings (${
      Object.entries(counts)
        .map(([kind, list]) => `${kind} ${list.length}`)
        .join(', ') || 'none'
    })`,
  )
  for (const problem of problems)
    console.log(
      `  ${problem.kind}: ${problem.message} at ${problem.at.join(', ')}`,
    )
  if (strict && problems.length) process.exit(1)
}
