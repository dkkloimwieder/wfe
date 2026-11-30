import { For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { IconDefinition } from '../icons/types'
import { styledClasses, type ClassValue } from './classes'

export function IconGraphic(props: {
  class?: ClassValue
  glyph?: IconDefinition
  fallback?: JSX.Element
}) {
  return (
    <svg
      class={styledClasses('ui-icon', props.class)}
      width="16"
      height="16"
      viewBox={props.glyph?.viewBox ?? '0 0 16 16'}
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      aria-hidden="true"
      {...{ focusable: 'false' }}
    >
      <Show when={props.glyph} fallback={props.fallback} keyed>
        {(glyph) => <For each={glyph.nodes}>{renderIconNode}</For>}
      </Show>
    </svg>
  )
}

function renderIconNode(node: IconDefinition['nodes'][number]) {
  switch (node[0]) {
    case 'path':
      return <path {...node[1]} vector-effect="non-scaling-stroke" />
    case 'circle':
      return <circle {...node[1]} vector-effect="non-scaling-stroke" />
    case 'rect':
      return <rect {...node[1]} vector-effect="non-scaling-stroke" />
    case 'line':
      return <line {...node[1]} vector-effect="non-scaling-stroke" />
    case 'ellipse':
      return <ellipse {...node[1]} vector-effect="non-scaling-stroke" />
    case 'polyline':
      return <polyline {...node[1]} vector-effect="non-scaling-stroke" />
    case 'polygon':
      return <polygon {...node[1]} vector-effect="non-scaling-stroke" />
  }
}
