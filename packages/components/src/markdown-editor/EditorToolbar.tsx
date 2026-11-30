import { createSignal, For, Show } from 'solid-js'
import { DropdownMenu } from '../components/DropdownMenu'
import { FormActions } from '../components/FormLayout'
import { Icon } from '../components/Icon'
import { IconButton } from '../internal/Button'
import { getElementDirection } from '../internal/locale'
import {
  iconBold,
  iconItalic,
  iconList,
  iconListOrdered,
  iconListChecks,
  iconCode,
  iconImagePlus,
  iconListIndentIncrease,
  iconListIndentDecrease,
} from '../icons'
import type { LinkPolicy } from '../markdown/urls'
import { LinkEditor } from './LinkEditor'
import type { createLinkEditor } from './LinkEditor'
import type { Formatting, TableCommand } from './rich-commands'
import type { MarkdownEditorMessages } from './types'
import type { TextDirection } from '../internal/locale'

const beforeLink = [
  {
    command: 'bold',
    glyph: iconBold,
    shortcut: 'Control+B Meta+B',
    toggle: true,
  },
  {
    command: 'italic',
    glyph: iconItalic,
    shortcut: 'Control+I Meta+I',
    toggle: true,
  },
] as const

const afterLink = [
  { command: 'bullet', glyph: iconList, toggle: true },
  { command: 'numbered', glyph: iconListOrdered, toggle: true },
  { command: 'checklist', glyph: iconListChecks, toggle: true },
  {
    command: 'code',
    glyph: iconCode,
    shortcut: 'Control+E Meta+E',
    toggle: true,
  },
  {
    command: 'indent',
    glyph: iconListIndentIncrease,
    shortcut: 'Control+] Meta+]',
  },
  {
    command: 'outdent',
    glyph: iconListIndentDecrease,
    shortcut: 'Control+[ Meta+[',
  },
] as const

const headings = ['h1', 'h2', 'h3', 'text'] as const
const tableCommands: readonly TableCommand[] = [
  'row-before',
  'row-after',
  'row-remove',
  'column-before',
  'column-after',
  'column-remove',
]

type ToolbarProps = {
  messages: MarkdownEditorMessages
  link: ReturnType<typeof createLinkEditor>
  policy: LinkPolicy
  disabled: boolean
  table: boolean
  addImages?: () => void
  imagesDisabled: boolean
  editImage: boolean
  pressed: ReadonlySet<Formatting>
  dir?: TextDirection
  format: (command: Formatting) => void
  formatTable: (command: TableCommand) => void
  refocus: () => void
}

function preserveSelection(event: PointerEvent) {
  if (event.pointerType === 'mouse') event.preventDefault()
}

export function EditorToolbar(props: ToolbarProps) {
  const [item, setItem] = createSignal('bold')
  function tabIndex(name: string) {
    const current = item()
    const available =
      (current !== 'image' || props.addImages) &&
      (current !== 'edit-image' || props.editImage) &&
      (current !== 'table' || props.table)
    return name === (available ? current : 'bold') ? 0 : -1
  }
  function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLDivElement }) {
    if (
      event.defaultPrevented ||
      !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
    )
      return
    const toolbar = event.currentTarget
    const buttons = Array.from(
      toolbar.querySelectorAll<HTMLButtonElement>(
        'button[data-format]:not(:disabled)',
      ),
    )
    const at = buttons.indexOf(event.target as HTMLButtonElement)
    if (at < 0) return
    event.preventDefault()
    const step =
      (event.key === 'ArrowRight') !== (getElementDirection(toolbar) === 'rtl')
        ? 1
        : -1
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (at + step + buttons.length) % buttons.length
    buttons[index]?.focus()
  }
  function FormatButton(
    item: (typeof beforeLink)[number] | (typeof afterLink)[number],
  ) {
    return (
      <IconButton
        aria-label={props.messages.formatting[item.command]}
        title={props.messages.formatting[item.command]}
        aria-keyshortcuts={'shortcut' in item ? item.shortcut : undefined}
        aria-pressed={
          'toggle' in item
            ? props.pressed.has(item.command)
              ? 'true'
              : 'false'
            : undefined
        }
        data-format={item.command}
        tabindex={tabIndex(item.command)}
        disabled={props.disabled}
        onPointerDown={preserveSelection}
        onClick={() => props.format(item.command)}
      >
        <Icon glyph={item.glyph} />
      </IconButton>
    )
  }

  return (
    <FormActions
      role="toolbar"
      aria-label={props.messages.toolbar}
      onKeyDown={onKeyDown}
      onFocusIn={(event) => {
        const name = (event.target as HTMLElement).dataset.format
        if (name) setItem(name)
      }}
    >
      <For each={beforeLink}>{(item) => <FormatButton {...item} />}</For>
      <LinkEditor
        editor={props.link}
        policy={props.policy}
        messages={props.messages}
        disabled={props.disabled}
        tabIndex={tabIndex('link')}
        refocus={props.refocus}
        preserveSelection={preserveSelection}
      />
      <DropdownMenu placement="bottom-start" dir={props.dir}>
        <DropdownMenu.Trigger
          data-format="heading"
          tabindex={tabIndex('heading')}
          disabled={props.disabled}
        >
          {props.messages.heading}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              props.refocus()
            }}
          >
            <For each={headings}>
              {(command) => (
                <DropdownMenu.Item onSelect={() => props.format(command)}>
                  {props.messages.formatting[command]}
                </DropdownMenu.Item>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu>
      <For each={afterLink}>{(item) => <FormatButton {...item} />}</For>
      <DropdownMenu placement="bottom-start" dir={props.dir}>
        <DropdownMenu.Trigger
          data-format="table"
          tabindex={tabIndex('table')}
          disabled={props.disabled || !props.table}
        >
          {props.messages.table}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              props.refocus()
            }}
          >
            <For each={tableCommands}>
              {(command) => (
                <DropdownMenu.Item onSelect={() => props.formatTable(command)}>
                  {props.messages.tableCommands[command]}
                </DropdownMenu.Item>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu>
      <Show when={props.addImages}>
        <IconButton
          aria-label={props.messages.addImages}
          title={props.messages.addImages}
          disabled={props.imagesDisabled}
          data-format="image"
          tabindex={tabIndex('image')}
          onPointerDown={preserveSelection}
          onClick={() => props.addImages?.()}
        >
          <Icon glyph={iconImagePlus} />
        </IconButton>
      </Show>
      <Show when={props.editImage}>
        <IconButton
          aria-label={props.messages.editImage}
          title={props.messages.editImage}
          disabled={props.disabled}
          data-format="edit-image"
          tabindex={tabIndex('edit-image')}
          onPointerDown={preserveSelection}
          onClick={() => props.link.open(true)}
        >
          <Icon glyph={iconImagePlus} />
        </IconButton>
      </Show>
    </FormActions>
  )
}
