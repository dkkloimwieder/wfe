import { Show } from 'solid-js'
import { Button } from '../internal/Button'
import { getElementDirection } from '../internal/locale'
import { DisclosureIndicator } from '../components/DisclosureIndicator'
import type { TableTreeRows } from './engine/types'

/** Keep the toolbar the same for the native and composable tables. */
export function treeRowControls(tree: TableTreeRows) {
  return (
    <>
      <Button onClick={() => tree.toggleAllExpanded(true)}>Expand all</Button>
      <Button onClick={() => tree.toggleAllExpanded(false)}>
        Collapse all
      </Button>
    </>
  )
}

export const TreeRowCell: TableTreeRows['Cell'] = (props) => {
  const expanded = () => props.tree.getIsExpanded(props.id)
  return (
    <div
      class="table-tree-cell"
      style={{ '--ui-tree-depth': props.tree.getLevel(props.id) - 1 }}
    >
      <Show
        when={props.tree.getCanExpand(props.id)}
        fallback={<span class="table-tree-spacer" aria-hidden="true" />}
      >
        <Button
          kind="embedded"
          class="sub-table-toggle ui-disclosure-trigger"
          aria-expanded={expanded() ? 'true' : 'false'}
          aria-label={(expanded() ? 'Collapse ' : 'Expand ') + props.label}
          onClick={(event) => {
            event.stopPropagation()
            props.tree.toggleExpanded(props.id)
          }}
          onKeyDown={(event) => {
            if (
              event.defaultPrevented ||
              event.isComposing ||
              (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
            )
              return
            event.preventDefault()
            event.stopPropagation()
            const rtl = getElementDirection(event.currentTarget) === 'rtl'
            props.tree.toggleExpanded(
              props.id,
              event.key === (rtl ? 'ArrowLeft' : 'ArrowRight'),
            )
          }}
        >
          <DisclosureIndicator />
        </Button>
      </Show>
      <span class="table-tree-value">{props.children}</span>
    </div>
  )
}
