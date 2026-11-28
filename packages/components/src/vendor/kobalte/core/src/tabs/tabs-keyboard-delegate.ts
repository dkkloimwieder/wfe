/*
 * Portions of this file are based on code from react-spectrum.
 * Apache License Version 2.0, Copyright 2020 Adobe.
 *
 * Credits to the React Spectrum team:
 * https://github.com/adobe/react-spectrum/blob/6b51339cca0b8344507d3c8e81e7ad05d6e75f9b/packages/@react-aria/tabs/src/TabsKeyboardDelegate.ts
 */

import type { Orientation } from '../../../utils/src/index.ts'
import type { Accessor } from 'solid-js'

import type { Direction } from '../i18n/index.tsx'
import type { Collection, CollectionNode } from '../primitives/index.ts'
import type { KeyboardDelegate } from '../selection/index.ts'

export class TabsKeyboardDelegate implements KeyboardDelegate {
  private collection: Accessor<Collection<CollectionNode>>
  private direction: Accessor<Direction>
  private orientation: Accessor<Orientation>

  constructor(
    collection: Accessor<Collection<CollectionNode>>,
    direction: Accessor<Direction>,
    orientation: Accessor<Orientation>,
    private isItemReachable?: (item: CollectionNode) => boolean,
  ) {
    this.collection = collection
    this.direction = direction
    this.orientation = orientation
  }

  private canFocus(item: CollectionNode | undefined) {
    return (
      item != null && !item.disabled && this.isItemReachable?.(item) !== false
    )
  }

  private flipDirection() {
    return this.direction() === 'rtl' && this.orientation() === 'horizontal'
  }

  getKeyLeftOf(key: string) {
    if (this.flipDirection()) {
      return this.getNextKey(key)
    }
    if (this.orientation() === 'horizontal') {
      return this.getPreviousKey(key)
    }

    return undefined
  }

  getKeyRightOf(key: string) {
    if (this.flipDirection()) {
      return this.getPreviousKey(key)
    }
    if (this.orientation() === 'horizontal') {
      return this.getNextKey(key)
    }

    return undefined
  }

  getKeyAbove(key: string) {
    if (this.orientation() === 'vertical') {
      return this.getPreviousKey(key)
    }

    return undefined
  }

  getKeyBelow(key: string) {
    if (this.orientation() === 'vertical') {
      return this.getNextKey(key)
    }

    return undefined
  }

  getFirstKey() {
    let key = this.collection().getFirstKey()

    if (key == null) {
      return
    }

    const item = this.collection().getItem(key)

    if (!this.canFocus(item)) {
      key = this.getNextKey(key)
    }

    return key
  }

  getLastKey() {
    let key = this.collection().getLastKey()

    if (key == null) {
      return
    }

    const item = this.collection().getItem(key)

    if (!this.canFocus(item)) {
      key = this.getPreviousKey(key)
    }

    return key
  }

  getNextKey(key: string) {
    let nextKey: string | undefined = key
    let nextItem: CollectionNode | undefined

    const visited = new Set<string>()
    do {
      nextKey =
        this.collection().getKeyAfter(nextKey) ??
        this.collection().getFirstKey()

      if (nextKey == null) {
        return
      }

      if (visited.has(nextKey)) return undefined
      visited.add(nextKey)
      nextItem = this.collection().getItem(nextKey)

      if (nextItem == null) {
        return
      }
    } while (!this.canFocus(nextItem))

    return nextKey
  }

  getPreviousKey(key: string) {
    let previousKey: string | undefined = key
    let previousItem: CollectionNode | undefined

    const visited = new Set<string>()
    do {
      previousKey =
        this.collection().getKeyBefore(previousKey) ??
        this.collection().getLastKey()

      if (previousKey == null) {
        return
      }

      if (visited.has(previousKey)) return undefined
      visited.add(previousKey)
      previousItem = this.collection().getItem(previousKey)

      if (previousItem == null) {
        return
      }
    } while (!this.canFocus(previousItem))

    return previousKey
  }
}
