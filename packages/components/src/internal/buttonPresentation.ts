import { styledClasses } from './classes'
import { merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { colorRoles } from '../theme/tokens'
import type { ColorRole } from '../theme/tokens'

export const BUTTON_TONES = colorRoles
export const BUTTON_VARIANTS = [
  'outline',
  'filled',
  'inverted',
  'ghost',
] as const
export type ButtonTone = ColorRole
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number]
export function isButtonTone(value: unknown): value is ButtonTone {
  return BUTTON_TONES.some((tone) => tone === value)
}
export function isButtonVariant(value: unknown): value is ButtonVariant {
  return BUTTON_VARIANTS.some((variant) => variant === value)
}
export type ButtonKind = 'text' | 'icon' | 'embedded'

export type ButtonAppearanceProps = {
  /** Use the action minimum, a square icon face, or embedded control sizing. */
  kind?: ButtonKind
  class?: JSX.ButtonHTMLAttributes<HTMLButtonElement>['class']
  variant?: ButtonVariant
  tone?: ButtonTone
}

type PresentationAttributes = ButtonAppearanceProps & {
  'data-ui-button-kind'?: ButtonKind
  'data-variant'?: ButtonVariant
  'data-tone'?: ButtonTone | 'default'
}

export function buttonAttributes<T extends PresentationAttributes>(props: T) {
  // Preserve presentation when an overlay delegates to Button through `as`.
  return merge(omit(props, 'kind', 'variant', 'tone'), {
    get 'data-ui-button-kind'() {
      return props.kind ?? props['data-ui-button-kind'] ?? 'text'
    },
    get class() {
      return styledClasses('ui-button', props.class)
    },
    get 'data-variant'() {
      return props.variant ?? props['data-variant'] ?? 'outline'
    },
    get 'data-tone'() {
      return props.tone ?? props['data-tone'] ?? 'default'
    },
  })
}
