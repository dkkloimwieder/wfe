import { For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Icon } from '@wfe/components'
import { iconCircleUser } from '@wfe/components/icons'
import { DropdownMenu } from '@wfe/components/dropdown-menu'

export function AccountMenu(props: {
  name: string
  role?: string
  sidebar?: boolean
  compact?: boolean
  triggerRef?: (node: HTMLButtonElement) => void
  children: JSX.Element
}) {
  const identity = () =>
    props.role ? `${props.name} · ${props.role}` : props.name
  return (
    <DropdownMenu placement={props.sidebar ? 'bottom-start' : 'bottom-end'}>
      <DropdownMenu.Trigger
        aria-label={`Account menu for ${identity()}`}
        kind={props.compact ? 'icon' : props.sidebar ? 'embedded' : 'text'}
        variant={props.sidebar ? 'ghost' : undefined}
        ref={props.triggerRef}
      >
        <Show when={!props.compact} fallback={<Icon glyph={iconCircleUser} />}>
          <span>{identity()}</span>
          <DropdownMenu.Icon />
        </Show>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>{props.children}</DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  )
}

export function AccountMenuChoices(props: {
  label: string
  value: string
  choices: readonly { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <DropdownMenu.RadioGroup value={props.value} onChange={props.onChange}>
      <DropdownMenu.GroupLabel>{props.label}</DropdownMenu.GroupLabel>
      <For each={props.choices}>
        {(choice) => (
          <DropdownMenu.RadioItem value={choice.value} closeOnSelect>
            <DropdownMenu.ItemLabel>{choice.label}</DropdownMenu.ItemLabel>
            <DropdownMenu.ItemIndicator>
              <Icon name="check" />
            </DropdownMenu.ItemIndicator>
          </DropdownMenu.RadioItem>
        )}
      </For>
    </DropdownMenu.RadioGroup>
  )
}
