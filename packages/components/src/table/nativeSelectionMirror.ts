/**
 * A DOM range enables the browser Copy command. Logical IDs still own copy text.
 * The range selects a hidden copy of the cell text, so a cell range never
 * selects the visible row text between its cells.
 */
export function nativeSelectionMirror(
  table: HTMLTableElement,
  interactive: string,
) {
  const document = table.ownerDocument,
    window = document.defaultView!
  let range: Range | undefined
  let holder: HTMLElement | undefined
  let menuFrame = 0
  function textHolder() {
    if (!holder?.isConnected) {
      holder = document.createElement('span')
      holder.className = 'table-selection-text'
      holder.setAttribute('aria-hidden', 'true')
      document.body.append(holder)
    }
    return holder
  }
  function owns() {
    const selection = document.getSelection()
    if (
      !range ||
      !selection ||
      selection.isCollapsed ||
      selection.rangeCount !== 1
    )
      return false
    const current = selection.getRangeAt(0)
    return (
      current.compareBoundaryPoints(0, range) === 0 &&
      current.compareBoundaryPoints(2, range) === 0
    )
  }
  function resetMenuPosition() {
    if (!menuFrame) return
    window.cancelAnimationFrame(menuFrame)
    menuFrame = 0
    holder?.removeAttribute('style')
  }
  function release() {
    resetMenuPosition()
    if (owns()) document.getSelection()?.removeAllRanges()
    range = undefined
    if (holder) holder.textContent = ''
    table.removeAttribute('data-native-cell-selection')
  }
  function changed() {
    if (range && !owns()) release()
  }
  function focus(event: FocusEvent) {
    const target = event.target
    if (!(target instanceof Element) || target === table) return
    if (target.closest('table') !== table || target.closest(interactive))
      release()
  }
  document.addEventListener('selectionchange', changed)
  document.addEventListener('focusin', focus, true)
  return {
    owns,
    release,
    holds(node: Node) {
      return Boolean(holder?.contains(node))
    },
    placeUnderPointer(x: number, y: number) {
      if (!holder || !owns()) return
      resetMenuPosition()
      // The native menu hit-tests the pointer after the contextmenu event.
      holder.style.left = `${x - 1}px`
      holder.style.top = `${y - 1}px`
      holder.style.pointerEvents = 'auto'
      menuFrame = window.requestAnimationFrame(resetMenuPosition)
    },
    sync(cells: readonly HTMLTableCellElement[]) {
      const active = document.activeElement
      const selection = document.getSelection()
      if (
        !active ||
        active.closest('table') !== table ||
        active.closest(interactive)
      ) {
        release()
        return
      }
      // Never replace another selection, including native text outside this table.
      if (!selection || (!selection.isCollapsed && !owns())) {
        changed()
        return
      }
      if (cells.length === 0) {
        release()
        return
      }
      const copy = textHolder()
      // The copy event reads the whole logical range, including unmounted rows.
      const rows: string[][] = []
      let row: Element | null = null
      for (const cell of cells) {
        if (cell.parentElement !== row) {
          row = cell.parentElement
          rows.push([])
        }
        rows[rows.length - 1]!.push(cell.textContent?.trim() ?? '')
      }
      const text = rows.map((values) => values.join('\t')).join('\n')
      const content = document.createTextNode(text.trim() ? text : '\u00a0')
      copy.replaceChildren(content)
      const next = document.createRange()
      next.selectNodeContents(content)
      range = next.cloneRange()
      selection.removeAllRanges()
      selection.addRange(next)
      table.setAttribute('data-native-cell-selection', '')
    },
    dispose() {
      release()
      holder?.remove()
      document.removeEventListener('selectionchange', changed)
      document.removeEventListener('focusin', focus, true)
    },
  }
}
