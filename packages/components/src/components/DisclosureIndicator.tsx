import { useThemeDecoration } from '../internal/themePreset'
import { Show, createUniqueId } from 'solid-js'
import { trianglePath } from '../internal/triangle'
import { styledClasses, type ClassValue } from '../internal/classes'
import { PopupCaret } from './PopupCaret'

const glyphLines = {
  plus: 'M4 9H14M9 4V14',
  minus: 'M4 9H14',
  chevron: 'M4 4 9 9 4 14',
}

const glyphFills = {
  plus: 'M6 0H12V6H18V12H12V18H6V12H0V6H6Z',
  minus: 'M0 6H18V12H0Z',
}

type DisclosureGlyphProps = {
  class?: ClassValue
  shape?: keyof typeof glyphLines
}

/** The surrounding control owns interaction and state. */
export function DisclosureIndicator(props: DisclosureGlyphProps) {
  return (
    <PopupCaret class="ui-disclosure-caret">
      <DisclosureGlyph {...props} />
    </PopupCaret>
  )
}

export function DisclosureGlyph(props: DisclosureGlyphProps) {
  const decorationPattern = createUniqueId()
  const decorated = useThemeDecoration()
  const line = () => glyphLines[props.shape ?? 'chevron']
  const symbol = () =>
    props.shape === 'plus' || props.shape === 'minus' ? props.shape : undefined
  const decorationPath = () => {
    const shape = symbol()
    return shape
      ? glyphFills[shape]
      : 'M-2.150625 -2.64375 14.150625 9 -2.150625 20.64375Z'
  }
  return (
    <svg
      class={styledClasses('ui-disclosure-indicator', props.class)}
      data-shape={props.shape}
      width="8"
      height="12"
      viewBox={symbol() ? '0 0 18 18' : '0 0 12 18'}
      aria-hidden="true"
      {...{ focusable: 'false' }}
    >
      <Show
        when={decorated()}
        fallback={
          <path
            class="ui-disclosure-chevron"
            d={line()}
            fill="none"
            vector-effect="non-scaling-stroke"
          />
        }
      >
        <defs>
          <pattern
            id={decorationPattern}
            width="0.3em"
            height="0.3em"
            patternUnits="userSpaceOnUse"
          >
            <rect
              width="100%"
              height="100%"
              fill="var(--ui-canvas-surface, white)"
              stroke="none"
            />
            <circle
              cx="0.75"
              cy="0.75"
              r="0.75"
              fill-opacity="var(--ui-decoration-dot-opacity, 50%)"
              stroke="none"
            />
          </pattern>
        </defs>
        <path
          class="ui-disclosure-decoration"
          d={decorationPath()}
          fill={`url(#${decorationPattern})`}
          stroke-opacity="var(--ui-decoration-border-opacity, 100%)"
          vector-effect="non-scaling-stroke"
        />
        <g transform={symbol() ? undefined : 'translate(0.4375 0)'}>
          <path
            class="ui-disclosure-arrow"
            d={symbol() ? line() : trianglePath}
            vector-effect="non-scaling-stroke"
          />
        </g>
      </Show>
    </svg>
  )
}
