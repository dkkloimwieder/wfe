import { useLocale } from '../internal/locale'
import {
  inspectComposition,
  warnMixedControlProps,
} from '../internal/controlDiagnostics'
import {
  createContext,
  createEffect,
  omit,
  Show,
  useContext,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styledClasses, type ClassValue } from '../internal/classes'
import { TabsRoot as Root } from '../vendor/kobalte/core/src/tabs/tabs-root'
import { TabsList as List } from '../vendor/kobalte/core/src/tabs/tabs-list'
import { TabsTrigger as Trigger } from '../vendor/kobalte/core/src/tabs/tabs-trigger'
import { TabsContent as Content } from '../vendor/kobalte/core/src/tabs/tabs-content'

export type TabsPanelMount = 'retain' | 'active'
export type TabsRootProps = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  'onChange' | 'id' | 'dir'
> & {
  id?: string
  dir?: 'ltr' | 'rtl'
  onValueChange?: (value: string) => void
  orientation?: 'horizontal' | 'vertical'
  activationMode?: 'automatic' | 'manual'
  disabled?: boolean
  panelMount?: TabsPanelMount
  /** Let the active panel use the available space in a bounded container. */
  fill?: boolean
} & (
    | { value: string; defaultValue?: never }
    | { value?: never; defaultValue: string }
  )
export type TabsListProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** Actions shown at the end of the tab row, outside the tab list. */
  end?: JSX.Element
}
export type TabsTriggerProps = Omit<
  JSX.ButtonHTMLAttributes<HTMLButtonElement>,
  'id' | 'value' | 'disabled' | 'type'
> & { id?: never; value: string; disabled?: boolean; type?: 'button' }
export type TabsContentProps = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  'id' | 'hidden' | 'inert'
> & {
  id?: never
  value: string
  class?: ClassValue
  padding?: 'default' | 'none'
}
const MountContext = createContext<() => TabsPanelMount>()

export function TabsRoot(props: TabsRootProps) {
  warnMixedControlProps('Tabs', props, ['value', 'defaultValue'])
  const composition = inspectComposition('Tabs', {
    parts: [
      ['tabs-list', 'Tabs.List'],
      ['tabs-trigger', 'Tabs.Trigger'],
    ],
  })
  const locale = useLocale()
  const controlled = untrack(() => props.value !== undefined)
  if (!untrack(() => props.value ?? props.defaultValue))
    throw new Error('Tabs requires a nonempty value or defaultValue')
  createEffect(
    () => props.value,
    (value) => {
      if ((value !== undefined) !== controlled)
        throw new Error('Tabs cannot change control mode')
      if (controlled && !value)
        throw new Error('Tabs requires a nonempty value')
    },
  )
  const attributes = omit(props, 'class', 'panelMount', 'onValueChange', 'fill')
  return (
    <MountContext value={() => props.panelMount ?? 'retain'}>
      <Root
        data-slot="tabs-root"
        {...attributes}
        dir={props.dir ?? locale.dir()}
        ref={[untrack(() => props.ref), composition]}
        data-ui=""
        data-fill={props.fill ? '' : undefined}
        class={styledClasses('ui-tabs', props.class)}
        onChange={(next) => {
          props.onValueChange?.(next)
        }}
      />
    </MountContext>
  )
}
export function TabsList(props: TabsListProps) {
  const list = () => (
    <List
      data-slot="tabs-list"
      {...omit(props, 'end')}
      class={styledClasses('ui-tabs-list', props.class)}
    />
  )
  return (
    <Show when={props.end} fallback={list()}>
      <div class="ui-tabs-header">
        {list()}
        <div class="ui-tabs-end">{props.end}</div>
      </div>
    </Show>
  )
}
export function TabsTrigger(props: TabsTriggerProps) {
  return (
    <Trigger
      data-slot="tabs-trigger"
      {...props}
      class={styledClasses('ui-button ui-tabs-trigger', props.class)}
      data-variant="outline"
      data-tone="default"
    />
  )
}
export function TabsContent(props: TabsContentProps) {
  const mount = useContext(MountContext)
  if (!mount) throw new Error('Tabs.Content requires Tabs.Root')
  return (
    <Content
      data-slot="tabs-content"
      {...omit(props, 'padding')}
      forceMount={mount() === 'retain'}
      data-padding={props.padding === 'none' ? 'none' : undefined}
      class={styledClasses('ui-tabs-content', props.class)}
    />
  )
}
export const Tabs = Object.assign(TabsRoot, {
  Root: TabsRoot,
  List: TabsList,
  Trigger: TabsTrigger,
  Content: TabsContent,
})
