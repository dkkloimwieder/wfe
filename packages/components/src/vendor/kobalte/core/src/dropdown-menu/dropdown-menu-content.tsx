import { MenuContent } from '../menu/index.ts'
import type {
  MenuContentCommonProps,
  MenuContentOptions,
  MenuContentRenderProps,
} from '../menu/index.ts'
import type { ValidComponent } from '@solidjs/web'
import type { ElementOf, PolymorphicProps } from '../polymorphic/index.tsx'

export interface DropdownMenuContentOptions extends MenuContentOptions {}

export interface DropdownMenuContentCommonProps<
  T extends HTMLElement = HTMLElement,
> extends MenuContentCommonProps<T> {}

export interface DropdownMenuContentRenderProps
  extends DropdownMenuContentCommonProps, MenuContentRenderProps {}

export type DropdownMenuContentProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = DropdownMenuContentOptions &
  Partial<DropdownMenuContentCommonProps<ElementOf<T>>>

/**
 * Contains the content to be rendered when the dropdown menu is open.
 */
export function DropdownMenuContent<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, DropdownMenuContentProps<T>>,
) {
  return <MenuContent {...props} />
}
