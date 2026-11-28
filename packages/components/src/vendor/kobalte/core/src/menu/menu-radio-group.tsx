/*
 * Portions of this file are based on code from react-spectrum.
 * Apache License Version 2.0, Copyright 2020 Adobe.
 *
 * Credits to the React Spectrum team:
 * https://github.com/adobe/react-spectrum/blob/70e7caf1946c423bc9aa9cb0e50dbdbe953d239b/packages/@react-aria/radio/src/useRadioGroup.ts
 * https://github.com/adobe/react-spectrum/blob/70e7caf1946c423bc9aa9cb0e50dbdbe953d239b/packages/@react-stately/radio/src/useRadioGroupState.ts
 */

import {
  createEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  untrack,
  type Accessor,
  type Ref,
} from 'solid-js'

import { useMenuContext, type MenuContextValue } from './menu-context.tsx'
import { MenuGroup } from './menu-group.tsx'
import { MenuRadioGroupContext } from './menu-radio-group-context.tsx'
import { useMenuRootContext } from './menu-root-context.tsx'
import type {
  MenuGroupCommonProps,
  MenuGroupRenderProps,
} from './menu-group.tsx'
import type { MenuRadioGroupContextValue } from './menu-radio-group-context.tsx'
import type { Component } from 'solid-js'
import type { ElementOf, PolymorphicProps } from '../polymorphic/index.tsx'
import type { ValidComponent } from '@solidjs/web'

export interface MenuRadioGroupOptions<TValue = string> {
  /** The controlled value of the item radio to check. */
  value?: TValue

  /**
   * The value of the item radio that should be checked when initially rendered.
   * Useful when you do not need to control the state of the menu radio group.
   */
  defaultValue?: TValue

  /** Event handler called when the value changes. */
  onChange?: (value: TValue) => void

  /** Whether the menu radio group is disabled. */
  disabled?: boolean
}

export interface MenuRadioGroupCommonProps<
  T extends HTMLElement = HTMLElement,
> extends MenuGroupCommonProps<T> {
  id: string
}

export interface MenuRadioGroupRenderProps
  extends MenuRadioGroupCommonProps, MenuGroupRenderProps {}

export type MenuRadioGroupProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
  TValue = string,
> = MenuRadioGroupOptions<TValue> &
  Partial<MenuRadioGroupCommonProps<ElementOf<T>>>

// Use element positions within each open menu. Generated IDs differ on each mount.
function pathWithin(element: Element | undefined, root: Element | undefined) {
  if (!element || !root) return undefined
  const positions: number[] = []
  while (element !== root) {
    const parent: Element | null = element.parentElement
    if (!parent) return undefined
    positions.unshift(Array.prototype.indexOf.call(parent.children, element))
    element = parent
  }
  return positions.join('.')
}

function menuPath(menu: MenuContextValue): string | undefined {
  const parent = menu.parentMenuContext()
  if (!parent) return ''
  const prefix = menuPath(parent)
  const position = pathWithin(menu.triggerRef(), parent.contentRef())
  if (prefix !== undefined && position !== undefined)
    return prefix + '/' + position
  return undefined
}

/**
 * A container used to group multiple `Menu.RadioItem`s and manage the selection.
 */
export function MenuRadioGroup<
  TValue = string,
  T extends ValidComponent = 'div',
>(props: PolymorphicProps<T, MenuRadioGroupProps<T, TValue>>) {
  const rootContext = useMenuRootContext()
  const menu = useMenuContext()

  const defaultId = untrack(() =>
    rootContext.generateId(`radiogroup-${createUniqueId()}`),
  )

  const mergedProps = merge(
    {
      id: defaultId,
    },
    props as MenuRadioGroupProps<T, TValue> & { ref?: Ref<HTMLElement> },
  )

  const others = omit(
    mergedProps,
    'ref',
    'value',
    'defaultValue',
    'onChange',
    'disabled',
  )

  const [element, setElement] = createSignal<HTMLElement | undefined>(
    undefined,
    {
      ownedWrite: true,
    },
  )
  const [choices, setChoices] = createSignal<Accessor<TValue>[]>([], {
    ownedWrite: true,
  })
  const [local, setLocal] = createSignal<{ value: TValue }>()
  const initial = untrack(() => mergedProps.defaultValue)
  const ref = untrack(() => mergedProps.ref)
  let discardAnonymousValue: VoidFunction | undefined

  onCleanup(() => {
    if (!discardAnonymousValue) return
    // Replacing a group inside an open menu is different from closing its menu.
    let ancestor: MenuContextValue | undefined = menu
    while (ancestor?.isOpen()) ancestor = ancestor.parentMenuContext()
    if (!ancestor) discardAnonymousValue()
  })

  const identity = () => {
    if (props.id) return { id: props.id }
    const node = element()
    const position = pathWithin(node, menu.contentRef())
    const prefix = menuPath(menu)
    const options = choices()
    if (
      !node ||
      position === undefined ||
      prefix === undefined ||
      !options.length
    )
      return undefined
    const label =
      node.getAttribute('aria-label') ??
      node.ownerDocument.getElementById(
        node.getAttribute('aria-labelledby') ?? '',
      )?.textContent ??
      ''
    return {
      path: prefix + ':' + position,
      label,
      initial,
      choices: options.map((read) => read()),
    }
  }

  createEffect(
    () =>
      mergedProps.value === undefined && local() === undefined
        ? identity()
        : undefined,
    (group) => {
      if (!group) return
      // The Menu.Group label registers after its node and choices settle.
      let canceled = false
      queueMicrotask(() =>
        untrack(() => {
          if (
            canceled ||
            local() !== undefined ||
            mergedProps.value !== undefined
          )
            return
          const current = identity()
          const saved = current && rootContext.radioValues.read(current)
          if (saved) {
            if ('path' in saved.group) discardAnonymousValue = saved.discard
            setLocal({ value: saved.value as TValue })
          }
        }),
      )
      return () => {
        canceled = true
      }
    },
  )

  const selected = () => {
    if (mergedProps.value !== undefined) return mergedProps.value
    const current = local()
    return current ? current.value : initial
  }

  const context: MenuRadioGroupContextValue<TValue> = {
    register: (value) => {
      setChoices((current) => [...current, value])
      return () =>
        setChoices((current) => current.filter((item) => item !== value))
    },
    isDisabled: () => mergedProps.disabled,
    isSelectedValue: (value: TValue) => value === selected(),
    setSelectedValue: (value: TValue) => {
      if (Object.is(value, selected())) return
      if (mergedProps.value === undefined) {
        setLocal({ value })
        const group = identity()
        if (group) {
          const saved = rootContext.radioValues.write(group, value)
          discardAnonymousValue = 'path' in group ? saved.discard : undefined
        }
      }
      mergedProps.onChange?.(value)
    },
  }

  return (
    <MenuRadioGroupContext value={context}>
      <MenuGroup<
        Component<Omit<MenuRadioGroupRenderProps, keyof MenuGroupRenderProps>>
      >
        {...others}
        ref={[setElement, ref]}
      />
    </MenuRadioGroupContext>
  )
}
