import { createEffect, DEV } from 'solid-js'
import { isServer } from '@solidjs/web'

type ControlPair = readonly [controlled: string, initial: string]

/** Report each distinct client-side problem once per mounted control. */
export function warnControlIssues(
  component: string,
  issues: () => readonly string[],
) {
  if (DEV && !isServer) {
    const warned = new Set<string>()
    createEffect(
      issues,
      (messages) => {
        for (const message of messages) {
          if (warned.has(message)) continue
          warned.add(message)
          console.warn(`[wfe] ${component}: ${message}`)
        }
      },
      { transparent: true },
    )
  }
}

export function warnMixedControlProps(
  component: string,
  props: object,
  ...pairs: ControlPair[]
) {
  if (DEV && !isServer) {
    const warned = new Set<string>()
    createEffect(
      () =>
        pairs.filter(
          ([controlled, initial]) =>
            Reflect.get(props, controlled) !== undefined &&
            Reflect.get(props, initial) !== undefined,
        ),
      (conflicts) => {
        for (const [controlled, initial] of conflicts) {
          if (warned.has(controlled)) continue
          warned.add(controlled)
          console.warn(
            `[wfe] ${component}: Both ${controlled} and ${initial} are set. Pass ${controlled} for controlled state or ${initial} for local state.`,
          )
        }
      },
      // This client-only effect must leave the server's hydration IDs intact.
      { transparent: true },
    )
  }
}

type Composition = {
  parts?: readonly (readonly [slot: string, part: string])[]
  uniqueParts?: readonly (readonly [slot: string, part: string])[]
  name?:
    | true
    | 'text'
    | { slot: string; label: string; part?: string; ignoreLabelSlot?: string }
  title?: string
}

function textName(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
  if (node instanceof Element) {
    if (node.matches('[hidden], [aria-hidden="true"]')) return ''
    if (node instanceof HTMLImageElement) return node.alt
  }
  return Array.from(node.childNodes, textName).join(' ')
}

function hasName(node: Element, ownText: boolean, ignoreLabelSlot?: string) {
  if (
    node.matches('input[type="hidden"], input[type="image"][alt]:not([alt=""])')
  )
    return true
  if (node.getAttribute('aria-label')?.trim()) return true
  const references = node.getAttribute('aria-labelledby')?.trim().split(/\s+/)
  const tree = node.getRootNode()
  if (tree instanceof Document || tree instanceof ShadowRoot) {
    if (
      references?.some((id) => {
        const label = tree.getElementById(id)
        return (
          label &&
          (label !== node || ownText) &&
          (!ignoreLabelSlot ||
            label.getAttribute('data-slot') !== ignoreLabelSlot)
        )
      })
    )
      return true
  }
  if (
    'labels' in node &&
    (node.labels as NodeListOf<HTMLLabelElement> | null)?.length
  )
    return true
  return ownText && Boolean(textName(node).trim())
}

function* partNodes(root: Element, slot: string) {
  const rootSlot = root.getAttribute('data-slot')
  for (const part of root.querySelectorAll(`[data-slot="${slot}"]`)) {
    let ancestor = part.parentElement
    while (
      ancestor &&
      ancestor !== root &&
      ancestor.getAttribute('data-slot') !== rootSlot
    )
      ancestor = ancestor.parentElement
    if (ancestor === root) yield part
  }
}

function partNode(root: Element, slot: string) {
  return partNodes(root, slot).next().value
}

/** Schedule DOM checks after labels and deferred parts attach. */
export function inspectComposition(
  component: string | ((node: Element) => string),
  rules: Composition,
) {
  if (DEV && !isServer) {
    let warned = false
    return (node: Element) => {
      // A ref can run before a cloned template joins the page's document.
      queueMicrotask(() => {
        node.ownerDocument.defaultView?.requestAnimationFrame(() => {
          if (warned || !node.isConnected) return
          const name =
            typeof component === 'function' ? component(node) : component
          const missing = rules.parts?.find(([slot]) => !partNode(node, slot))
          if (missing) {
            warned = true
            console.warn(
              `[wfe] ${name}: A required part is missing. Add ${missing[1]} to the composition.`,
            )
            return
          }
          const duplicate = rules.uniqueParts?.find(([slot]) => {
            const parts = partNodes(node, slot)
            parts.next()
            return !parts.next().done
          })
          if (duplicate) {
            warned = true
            console.warn(`[wfe] ${name}: Use only one ${duplicate[1]} part.`)
            return
          }
          if (rules.title && !hasName(node, false)) {
            warned = true
            console.warn(
              `[wfe] ${name}: Content has no accessible name. Add ${rules.title} inside Content, or set Content's aria-label or aria-labelledby.`,
            )
            return
          }
          const target =
            typeof rules.name === 'object'
              ? partNode(node, rules.name.slot)
              : node
          if (
            rules.name &&
            target &&
            !hasName(
              target,
              rules.name === 'text',
              typeof rules.name === 'object'
                ? rules.name.ignoreLabelSlot
                : undefined,
            )
          ) {
            const fix =
              typeof rules.name === 'object'
                ? `Add ${rules.name.label}, or set aria-label or aria-labelledby on ${rules.name.part ?? name}.`
                : 'Add a label, aria-label, or aria-labelledby.'
            warned = true
            console.warn(
              `[wfe] ${name}: The control has no accessible name. ${fix}`,
            )
          }
        })
      })
    }
  }
  return undefined
}
