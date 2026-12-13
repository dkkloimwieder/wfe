import { For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Icon } from '@wfe/components'
import { DropdownMenu } from '@wfe/components/dropdown-menu'

export function AccountMenu(props: {
  name: string
  role?: string
  triggerRef?: (node: HTMLButtonElement) => void
  children: JSX.Element
}) {
  const identity = () =>
    props.role ? `${props.name} · ${props.role}` : props.name
  return (
    <DropdownMenu placement="bottom-end">
      <DropdownMenu.Trigger
        aria-label={`Account menu for ${identity()}`}
        ref={props.triggerRef}
      >
        <span>{identity()}</span>
        <DropdownMenu.Icon />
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
