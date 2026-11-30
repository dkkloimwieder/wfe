/*
 * Portions of this file are based on code from react-spectrum.
 * Apache License Version 2.0, Copyright 2020 Adobe.
 *
 * Credits to the React Spectrum team:
 * https://github.com/adobe/react-spectrum/blob/bfce84fee12a027d9cbc38b43e1747e3e4b4b169/packages/@react-stately/list/src/useListState.ts
 */

import { access } from '@solid-primitives/utils'
import { type Accessor, createMemo, createSignal } from 'solid-js'

import {
  type Collection,
  type CollectionBase,
  type CollectionNode,
  createCollection,
} from '../primitives/index.ts'
import {
  type CreateMultipleSelectionStateProps,
  createMultipleSelectionState,
  SelectionManager,
} from '../selection/index.ts'
import { ListCollection } from './list-collection.ts'

export interface CreateListStateProps
  extends CollectionBase, CreateMultipleSelectionStateProps {
  /** Filter function to generate a filtered list of nodes. */
  filter?: (nodes: Iterable<CollectionNode>) => Iterable<CollectionNode>
  getDefaultFocusedKey?: (
    collection: Collection<CollectionNode>,
  ) => string | undefined
  /** A change clears the requested focus in the same update. */
  getFocusResetKey?: () => object | undefined
}

export interface ListState {
  /** A collection of items in the list. */
  collection: Accessor<Collection<CollectionNode>>

  /** A selection manager to read and update multiple selection state. */
  selectionManager: Accessor<SelectionManager>
}

/**
 * Provides state management for list-like components.
 * Handles building a collection of items from props, and manages multiple selection state.
 */
export function createListState(
  props: CreateListStateProps,
  selectionState = createMultipleSelectionState(props),
): ListState {
  const factory = (nodes: Iterable<CollectionNode>) => {
    return props.filter
      ? new ListCollection(props.filter(nodes))
      : new ListCollection(nodes)
  }

  const collection = createCollection(
    {
      dataSource: () => access(props.dataSource),
      getKey: () => access(props.getKey),
      getTextValue: () => access(props.getTextValue),
      getDisabled: () => access(props.getDisabled),
      getSectionChildren: () => access(props.getSectionChildren),
      factory,
    },
    [() => props.filter],
  )

  const [requestedFocus, setRequestedFocus] = createSignal<{ key?: string }>()
  const focus = createMemo<{
    request: ReturnType<typeof requestedFocus>
    reset: object | undefined
    defaultKey: string | undefined
    key: string | undefined
  }>((previous) => {
    const items = collection()
    const defaultKey = props.getDefaultFocusedKey?.(items)
    const request = requestedFocus()
    const reset = props.getFocusResetKey?.()
    let key = previous?.request === request ? previous?.key : request?.key

    // Discard removed keys so reinserting an item does not restore old focus.
    if (
      key == null ||
      previous?.reset !== reset ||
      !items.getItem(key) ||
      (previous?.defaultKey !== defaultKey && !selectionState.isFocused())
    )
      key = defaultKey

    if (
      previous &&
      previous.request === request &&
      previous.reset === reset &&
      previous.defaultKey === defaultKey &&
      previous.key === key
    )
      return previous
    return { request, reset, defaultKey, key }
  })
  const focusedKey = createMemo(() => focus().key)
  const selectionManager = new SelectionManager(collection, {
    ...selectionState,
    focusedKey,
    setFocusedKey: (key) => setRequestedFocus({ key }),
  })

  return {
    collection,
    selectionManager: () => selectionManager,
  }
}
