/*
 * Portions of this file are based on code from react-spectrum.
 * Apache License Version 2.0, Copyright 2020 Adobe.
 *
 * Credits to the React Spectrum team:
 * https://github.com/adobe/react-spectrum/blob/bfce84fee12a027d9cbc38b43e1747e3e4b4b169/packages/@react-stately/selection/src/useMultipleSelectionState.ts
 */

import { access, type MaybeAccessor } from '@solid-primitives/utils'
import { createMemo, createSignal, merge } from 'solid-js'

import { createControllableSelectionSignal } from './create-controllable-selection-signal.ts'
import {
  type MultipleSelection,
  type MultipleSelectionState,
  Selection,
  type SelectionBehavior,
} from './types.ts'
import { convertSelection, isSameSelection } from './utils.ts'

export interface CreateMultipleSelectionStateProps extends MultipleSelection {
  /** How multiple selection should behave in the collection. */
  selectionBehavior?: MaybeAccessor<SelectionBehavior | undefined>

  /** Whether onSelectionChange should fire even if the new set of keys is the same as the last. */
  allowDuplicateSelectionEvents?: MaybeAccessor<boolean | undefined>
}

/**
 * Manages state for multiple selection and focus in a collection.
 */
export function createMultipleSelectionState(
  props: CreateMultipleSelectionStateProps,
): Omit<MultipleSelectionState, 'focusedKey' | 'setFocusedKey'> {
  const mergedProps = merge(
    {
      selectionMode: 'none',
      selectionBehavior: 'toggle',
    } as const,
    props,
  )

  const [isFocused, setFocused] = createSignal(false)

  const selectedKeysProp = createMemo(() => {
    const selection = access(mergedProps.selectedKeys)

    if (selection != null) {
      return convertSelection(selection)
    }

    return selection
  })

  const defaultSelectedKeys = createMemo(() => {
    const defaultSelection = access(mergedProps.defaultSelectedKeys)

    if (defaultSelection != null) {
      return convertSelection(defaultSelection)
    }

    return new Selection()
  })

  const [selectedKeys, _setSelectedKeys] = createControllableSelectionSignal({
    value: selectedKeysProp,
    defaultValue: defaultSelectedKeys,
    onChange: (value) => mergedProps.onSelectionChange?.(value),
  })

  const [requestedBehavior, requestBehavior] = createSignal<{
    value: SelectionBehavior
  }>()
  const behavior = createMemo<{
    request: ReturnType<typeof requestedBehavior>
    configured: SelectionBehavior
    value: SelectionBehavior
  }>((previous) => {
    const configured = access(mergedProps.selectionBehavior) ?? 'toggle'
    const request = requestedBehavior()
    const selection = selectedKeys()
    const value =
      configured === 'replace' && selection.size === 0
        ? configured
        : previous?.configured !== configured
          ? configured
          : request === previous.request
            ? previous.value
            : (request?.value ?? configured)
    return previous &&
      previous.request === request &&
      previous.configured === configured &&
      previous.value === value
      ? previous
      : { request, configured, value }
  })
  const selectionBehavior = createMemo(() => behavior().value)
  function setSelectionBehavior(value: SelectionBehavior) {
    requestBehavior({ value })
  }

  const selectionMode = () => access(mergedProps.selectionMode)!
  const disallowEmptySelection = () =>
    access(mergedProps.disallowEmptySelection) ?? false

  const setSelectedKeys = (keys: Set<string>) => {
    if (
      access(mergedProps.allowDuplicateSelectionEvents) ||
      !isSameSelection(keys, selectedKeys())
    ) {
      _setSelectedKeys(keys)
    }
  }

  return {
    selectionMode,
    disallowEmptySelection,
    selectionBehavior,
    setSelectionBehavior,
    isFocused,
    setFocused,
    selectedKeys,
    setSelectedKeys,
  }
}
