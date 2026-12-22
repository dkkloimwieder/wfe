import { useThemeDecoration } from '../internal/themePreset'
import { IconGraphic } from '../internal/IconGraphic'
import type { IconDefinition } from '../icons/types'
import { trianglePath, triangleTransform } from '../internal/triangle'
import type { ClassValue } from '../internal/classes'

const paths = {
  form: 'M3 1h10v14H3zM5 4h6M5 8h6M5 12h3',
  grid: 'M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z',
  navigation: 'M2 4h12M2 8h8M2 12h5',
  layout: 'M1 2h14v12H1zM1 5h14M5 5v9',
  check: 'm2 8 4 4 8-9',
  view: 'M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Zm5 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  people:
    'M6 1a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5ZM1 14v-2a5 5 0 0 1 10 0v2M11 2a2.5 2.5 0 0 1 0 5m2 2a4 4 0 0 1 2 3v2',
  key: 'M5 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6Zm2 5 7 7m-3-3 2-2m-4 0 2-2',
  minus: 'M3 8h10',
  plus: 'M3 8h10M8 3v10',
  cross: 'M3 3l10 10M13 3 3 13',
  'chevron-down': trianglePath,
  'chevron-right': trianglePath,
  'chevron-left': trianglePath,
  refresh:
    'M3 6a5.4 5.4 0 0 1 10 0M13 2v4H9M13 10a5.4 5.4 0 0 1-10 0M3 14v-4h4',
  controls: 'M2 4h3m3 0h6M2 12h7m3 0h2M5 2v4h3V2zM9 10v4h3v-4z',
  filter: 'M2 3h12L9 8v5l-2 1V8Z',
  calendar: 'M3 3h10v11H3zM5 1v4m6-4v4M3 6h10',
} as const

// Undecorated presets draw these on the 16px grid with 1px lines on pixel
// centers, so the glyph needs no scaling and every straight edge is sharp.
const plainPaths: Partial<Record<keyof typeof paths, string>> = {
  form: 'M3.5 1.5h9v13h-9zM5.5 4.5h5M5.5 7.5h5M5.5 10.5h3',
  grid: 'M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z',
  navigation: 'M2.5 3.5h11M2.5 7.5h11M2.5 11.5h11',
  layout: 'M1.5 2.5h13v11h-13zM1.5 5.5h13M5.5 5.5v8',
  refresh:
    'M2.5 8a5.5 5.5 0 0 1 5.5-5.5 6 6 0 0 1 4.5 1.8l1 1.2M13.5 1.5v4h-4M13.5 8a5.5 5.5 0 0 1-5.5 5.5 6 6 0 0 1-4.5-1.8l-1-1.2M6.5 10.5h-4v4',
  controls:
    'M1.5 4.5h3M8.5 4.5h6M1.5 11.5h7M12.5 11.5h2M4.5 2.5h4v4h-4zM8.5 9.5h4v4h-4z',
  check: 'M2.5 8.5 6 12l7.5-8',
  view: 'M1.5 8s2.5-4.5 6.5-4.5 6.5 4.5 6.5 4.5-2.5 4.5-6.5 4.5S1.5 8 1.5 8ZM8 6a2 2 0 1 0 0 4 2 2 0 1 0 0-4Z',
  people:
    'M6 1.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5ZM1.5 14.5v-2a4.5 4.5 0 0 1 9 0v2M10.5 1.7a2.5 2.5 0 0 1 0 4.6M12.5 9a4 4 0 0 1 2 3.5v2',
  key: 'M5 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM7.5 7.5l6 6M11.5 11.5l2-2M9.5 9.5l2-2',
  minus: 'M3 8.5h10',
  plus: 'M3 8.5h10M8.5 3v10',
  cross: 'M3.5 3.5l9 9M12.5 3.5l-9 9',
  filter: 'M2.5 3.5h11L9.5 8v4.5l-3 1.5V8Z',
  calendar: 'M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3',
}
const plainChevron = 'M6.5 4.5 10 8l-3.5 3.5'
export type IconName = keyof typeof paths
// Snap only axis-aligned glyphs; curves and diagonals retain edge smoothing.
const pixelAligned = new Set<IconName>([
  'form',
  'grid',
  'navigation',
  'layout',
  'minus',
  'controls',
  'calendar',
])
export type IconProps = { class?: ClassValue } & (
  { name: IconName; glyph?: never } | { glyph: IconDefinition; name?: never }
)

/** Decorative glyph. The surrounding control supplies its accessible name. */
export function Icon(props: IconProps) {
  const decorated = useThemeDecoration()
  const glyph = () => props.glyph
  const plainPath = () =>
    !decorated() && props.name ? plainPaths[props.name] : undefined
  const plainDirection = () => !decorated() && direction() !== undefined
  const direction = () =>
    props.name === 'chevron-down'
      ? 'down'
      : props.name === 'chevron-left'
        ? 'left'
        : props.name === 'chevron-right'
          ? 'right'
          : undefined
  return (
    <IconGraphic
      class={props.class}
      glyph={glyph()}
      fallback={
        <path
          d={
            plainDirection()
              ? plainChevron
              : (plainPath() ?? paths[props.name!])
          }
          stroke-width={plainPath() || plainDirection() ? 1 : undefined}
          class={
            direction()
              ? plainDirection()
                ? 'ui-direction-chevron'
                : 'ui-direction-triangle'
              : undefined
          }
          transform={
            plainDirection()
              ? direction() === 'down'
                ? 'rotate(90 8 8)'
                : direction() === 'left'
                  ? 'rotate(180 8 8)'
                  : undefined
              : direction()
                ? triangleTransform(direction()!)
                : undefined
          }
          vector-effect={direction() ? 'non-scaling-stroke' : undefined}
          shape-rendering={
            decorated() && pixelAligned.has(props.name!) ? 'crispEdges' : 'auto'
          }
        />
      }
    />
  )
}
