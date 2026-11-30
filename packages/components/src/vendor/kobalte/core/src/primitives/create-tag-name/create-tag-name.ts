/*
 * Portions of this file are based on code from ariakit.
 * MIT Licensed, Copyright (c) Diego Haz.
 *
 * Credits to the ariakit team:
 * https://github.com/ariakit/ariakit/blob/8a13899ff807bbf39f3d89d2d5964042ba4d5287/packages/ariakit-react-utils/src/hooks.ts
 */

import { createMemo, type Accessor, type Component } from 'solid-js'

/**
 * Returns the tag name by parsing an element ref.
 * @example
 * function Component(props) {
 *   const [ref, setRef] = createSignal<HTMLDivElement>();
 *   const tagName = createTagName(ref, () => "button"); // div
 *   return <div ref={setRef} {...props} />;
 * }
 */
export function createTagName(
  ref: Accessor<HTMLElement | undefined>,
  fallback?: Accessor<string | Component | undefined>,
) {
  return createMemo(
    () => ref()?.tagName.toLowerCase() || stringOrUndefined(fallback?.()),
  )
}

function stringOrUndefined(value: any) {
  return typeof value === 'string' ? value : undefined
}
