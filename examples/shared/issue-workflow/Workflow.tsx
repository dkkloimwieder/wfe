import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import type { SummaryListItem } from '@wfe/components'
import type { JSX } from '@solidjs/web'
import {
  AlertDialog,
  Button,
  CommandPalette,
  createCommandShortcut,
  Dialog,
  ContextMenu,
  DropdownMenu,
  Field,
  FieldError,
  FormActions,
  FormGrid,
  FormFieldColumns,
  FormSection,
  SummaryList,
  Icon,
  IconButton,
  Input,
  Label,
  Popover,
  SwitchField,
} from '@wfe/components'
import {
  iconEllipsis,
  iconPencil,
  iconPlus,
  iconX,
} from '@wfe/components/icons'
import type { SelectChoice } from '@wfe/components'
import { SidebarContextSwitcher } from '@wfe/components/layout'
import { Markdown, MarkdownInput, Refusal } from './TextControls'
import '../appearance/record-workflow.css'

type Choice = Pick<SelectChoice, 'value' | 'label'>

export type ChangeResult = { ok: true } | { ok: false; message: string }

export function CurrentPerson(props: {
  people: readonly { id: string; name: string }[]
  value: string
  onChange: (id: string) => void
  compact?: boolean
}) {
  const options = props.people.map((person) => ({ ...person, kind: 'Person' }))
  return (
    <SidebarContextSwitcher
      label="Change current user"
      searchLabel="Find a person"
      value={options.find(({ id }) => id === props.value)!}
      options={options}
      compact={props.compact}
      onValueChange={({ id }) => props.onChange(id)}
    />
  )
}

export function ChoiceMenu(props: {
  label: string
  choices: readonly Choice[]
  value?: string
  children: JSX.Element
  onChange: (value: string) => void
  variant?: 'ghost'
}) {
  const showsValue = () => props.value !== undefined
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        kind={showsValue() && props.variant === 'ghost' ? 'embedded' : 'text'}
        class={showsValue() ? 'record-value-trigger' : undefined}
        aria-label={props.label}
        aria-description={
          showsValue()
            ? props.choices.find(({ value }) => value === props.value)?.label
            : undefined
        }
        variant={props.variant}
        data-ui-text={showsValue() ? 'value' : undefined}
      >
        {props.children}
        <Show when={!showsValue()}>
          {' '}
          <DropdownMenu.Icon />
        </Show>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content data-ui-text="value">
          <Show
            when={showsValue()}
            fallback={
              <For each={props.choices}>
                {({ value, label }) => (
                  <DropdownMenu.Item onSelect={() => props.onChange(value)}>
                    {label}
                  </DropdownMenu.Item>
                )}
              </For>
            }
          >
            <DropdownMenu.RadioGroup
              value={props.value ?? ''}
              onChange={props.onChange}
            >
              <For each={props.choices}>
                {({ value, label }) => (
                  <DropdownMenu.RadioItem value={value} closeOnSelect>
                    {label}
                  </DropdownMenu.RadioItem>
                )}
              </For>
            </DropdownMenu.RadioGroup>
          </Show>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  )
}

export function PropertyPicker(props: {
  label: string
  choices: readonly Choice[]
  value: string
  save: (value: string) => ChangeResult
  display?: JSX.Element
}) {
  const [message, setMessage] = createSignal('')
  return (
    <>
      <ChoiceMenu
        label={props.label}
        choices={props.choices}
        value={props.value}
        variant="ghost"
        onChange={(value) => {
          const result = props.save(value)
          setMessage(result.ok ? '' : result.message)
        }}
      >
        {props.display ?? (
          <span class="ui-truncate">
            {props.choices.find(({ value }) => value === props.value)?.label ??
              'None'}
          </span>
        )}
      </ChoiceMenu>
      <Refusal message={message()} />
    </>
  )
}

export function RecordLayout(props: { children: JSX.Element }) {
  return (
    <article class="record-layout" data-form-panels="">
      {props.children}
    </article>
  )
}

export function IssueRecordLayout(props: {
  header: JSX.Element
  properties: JSX.Element
  children: JSX.Element
}) {
  return (
    <article class="record-layout record-issue" data-form-panels="">
      {props.header}
      <div class="record-issue-regions">
        <RecordProperties>{props.properties}</RecordProperties>
        <div class="record-body">{props.children}</div>
      </div>
    </article>
  )
}

export function RecordHeader(props: {
  number: string
  title: JSX.Element
  children?: JSX.Element
}) {
  return (
    <header class="record-header">
      <div class="record-number" data-ui-text="system">
        {props.number}
      </div>
      {props.title}
      {props.children}
    </header>
  )
}

export function RecordMenu(props: {
  label: string
  items: readonly { label: string; run: () => void }[]
  icon?: 'add'
  triggerRef?: (node: HTMLButtonElement) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        as={IconButton}
        variant="ghost"
        aria-label={props.label}
        ref={props.triggerRef}
      >
        <Icon glyph={props.icon === 'add' ? iconPlus : iconEllipsis} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <For each={props.items}>
            {(item) => (
              <DropdownMenu.Item onSelect={item.run}>
                {item.label}
              </DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  )
}

export function RecordAdd(props: { label: string; onClick: () => void }) {
  return (
    <IconButton
      variant="ghost"
      aria-label={props.label}
      onClick={props.onClick}
    >
      <Icon glyph={iconPlus} />
    </IconButton>
  )
}

export function RecordEdit(props: {
  label: string
  onClick: () => void
  disabled?: boolean
  ref?: (node: HTMLButtonElement) => void
}) {
  return (
    <IconButton
      ref={props.ref}
      class="record-row-action"
      variant="ghost"
      aria-label={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <Icon glyph={iconPencil} />
    </IconButton>
  )
}

export function RecordRemove(props: {
  label: string
  description: string
  action?: 'Unlink'
  onConfirm: () => void
}) {
  return (
    <AlertDialog>
      <AlertDialog.Trigger
        as={IconButton}
        class="record-row-action"
        variant="ghost"
        aria-label={props.label}
      >
        <Icon glyph={iconX} />
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay />
        <AlertDialog.Content>
          <AlertDialog.Title>{props.label}?</AlertDialog.Title>
          <AlertDialog.Description>{props.description}</AlertDialog.Description>
          <FormActions>
            <AlertDialog.Cancel />
            <AlertDialog.Action onClick={props.onConfirm}>
              {props.action ?? 'Remove'}
            </AlertDialog.Action>
          </FormActions>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog>
  )
}

export function RecordList(props: { label: string; children: JSX.Element }) {
  return (
    <ul class="record-list" aria-label={props.label} role="list">
      {props.children}
    </ul>
  )
}

export function RecordRow(props: {
  link: JSX.Element
  status?: JSX.Element
  assignee?: string
  remove?: JSX.Element
  state?: string
}) {
  return (
    <li class="record-row" data-state={props.state}>
      <div class="record-row-link">{props.link}</div>
      <Show when={props.status} keyed>
        {(status) => <div class="record-row-status">{status}</div>}
      </Show>
      <Show when={props.assignee}>
        <div class="record-row-assignee" title={props.assignee}>
          {props.assignee}
        </div>
      </Show>
      <div class="record-row-actions">{props.remove}</div>
    </li>
  )
}

export function RecordSection(props: {
  label: string
  action?: JSX.Element
  level?: 3 | 4
  class?: string
  children: JSX.Element
}) {
  return (
    <FormSection
      as="section"
      framed
      label={props.label}
      class={props.class}
      headingLevel={props.level ?? 3}
      headerAction={props.action}
    >
      {props.children}
    </FormSection>
  )
}

export function RecordProperties(props: { children: JSX.Element }) {
  return (
    <RecordSection label="Properties" class="record-properties">
      {props.children}
    </RecordSection>
  )
}

export function RecordPropertyColumns(props: {
  items: readonly SummaryListItem[]
}) {
  const columns = createMemo(() => {
    const items = props.items
    const middle = Math.ceil(items.length / 2)
    return [items.slice(0, middle), items.slice(middle)] as const
  })
  return (
    <FormFieldColumns columns={columns()}>
      {(column: () => readonly SummaryListItem[]) => (
        <SummaryList framedValues items={column()} />
      )}
    </FormFieldColumns>
  )
}

export function TextProperty(props: {
  label: string
  value: string
  save: (value: string) => ChangeResult
}) {
  const [open, setOpen] = createSignal(false)
  return (
    <Popover open={open()} onOpenChange={setOpen}>
      <Popover.Trigger
        kind="embedded"
        class="record-value-trigger"
        variant="ghost"
        aria-label={props.label}
        aria-description={props.value || 'Not set'}
        data-ui-text="value"
      >
        <span class="ui-truncate">{props.value || 'Not set'}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content onOpenAutoFocus={(event) => event.preventDefault()}>
          <Popover.Title class="sr-only">Edit {props.label}</Popover.Title>
          <TextDraft
            label={props.label}
            value={props.value}
            onSave={props.save}
            onClose={() => setOpen(false)}
            optional
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  )
}

type MarkdownSupport = Pick<
  Parameters<typeof MarkdownInput>[0],
  'imageSource' | 'onImageUpload'
> & {
  save?: () => void
}

function TextDraft(props: {
  label: string
  value: string
  markdown?: boolean
  optional?: boolean
  images?: (
    setText: (rewrite: (text: string) => string) => void,
  ) => MarkdownSupport
  onSave: (value: string) => ChangeResult
  onClose: () => void
}) {
  const [value, setValue] = createSignal(untrack(() => props.value))
  const [valid, setValid] = createSignal(true)
  const [message, setMessage] = createSignal('')
  // Field errors show after the field loses focus or after a save attempt.
  const [checked, setChecked] = createSignal(false)
  const missing = () =>
    !props.markdown && !props.optional && !value().trim()
      ? `Enter a ${props.label.toLowerCase()}.`
      : undefined
  const error = () => (checked() ? missing() : undefined)
  let input: HTMLInputElement | undefined
  const images = untrack(() => props.images?.(setValue))
  return (
    <FormGrid
      as="form"
      novalidate
      aria-label={`Edit ${props.label.toLowerCase()}`}
      tabindex={props.markdown ? -1 : undefined}
      ref={(node) => {
        if (untrack(() => props.markdown)) {
          queueMicrotask(() => {
            if (node.isConnected) node.focus({ preventScroll: true })
          })
        }
      }}
      onSubmit={(event) => {
        event.preventDefault()
        setChecked(true)
        if (missing()) {
          input?.focus()
          return
        }
        if (!valid()) return
        const result = props.onSave(value())
        if (!result.ok) {
          setMessage(result.message)
          return
        }
        images?.save?.()
        props.onClose()
      }}
      primary={{
        type: 'submit',
        disabled: !valid(),
        children: `Save ${props.label.toLowerCase()}`,
      }}
      footer={
        <Button type="button" onClick={props.onClose}>
          Cancel
        </Button>
      }
    >
      <Show
        when={props.markdown}
        fallback={
          <Field required={!props.optional} invalid={Boolean(error())}>
            <Label>{props.label}</Label>
            <Input
              ref={(node) => {
                input = node
                queueMicrotask(() => {
                  if (node.isConnected) node.focus({ preventScroll: true })
                })
              }}
              required={!props.optional}
              value={value()}
              onValueChange={setValue}
              onBlur={() => setChecked(true)}
            />
            <FieldError>{error()}</FieldError>
          </Field>
        }
      >
        <MarkdownInput
          label={props.label}
          value={value()}
          onValueChange={setValue}
          onValidityChange={setValid}
          imageSource={images?.imageSource}
          onImageUpload={images?.onImageUpload}
        />
      </Show>
      <Refusal message={message()} />
    </FormGrid>
  )
}

export function InlineText(props: {
  label: string
  value: string
  save: (value: string) => ChangeResult
  markdown?: boolean
  title?: boolean
  imageSource?: (path: string) => string | undefined
  draftImages?: (
    setText: (rewrite: (text: string) => string) => void,
  ) => MarkdownSupport
}) {
  const [editing, setEditing] = createSignal(false)
  let edit: HTMLButtonElement | undefined
  let restoreEdit = false
  function startEditing() {
    restoreEdit = Boolean(edit?.contains(document.activeElement))
    setEditing(true)
  }
  const pencil = () => (
    <RecordEdit
      ref={(node) => {
        edit = node
        if (restoreEdit) {
          restoreEdit = false
          queueMicrotask(() => node.isConnected && node.focus())
        }
      }}
      label={`Edit ${props.label.toLowerCase()}`}
      onClick={startEditing}
    />
  )
  const content = () => (
    <Show
      when={editing()}
      fallback={
        <div
          class="record-text"
          onClick={(event) => {
            if (
              event.target instanceof Element &&
              !event.target.closest(
                'a, button, input, label, [role="button"]',
              ) &&
              !window.getSelection()?.toString()
            )
              startEditing()
          }}
        >
          <Show
            when={props.title}
            fallback={
              <Show when={props.value}>
                <Markdown value={props.value} imageSource={props.imageSource} />
              </Show>
            }
          >
            <div class="example-actions">
              <h2>{props.value}</h2>
              {pencil()}
            </div>
          </Show>
        </div>
      }
    >
      <TextDraft
        label={props.label}
        value={props.value}
        markdown={props.markdown}
        images={props.draftImages}
        onSave={props.save}
        onClose={() => setEditing(false)}
      />
    </Show>
  )
  return (
    <Show
      when={props.title}
      fallback={
        <RecordSection
          class="record-editable"
          label={props.label}
          action={<Show when={!editing()}>{pencil()}</Show>}
        >
          {content()}
        </RecordSection>
      }
    >
      <div class="record-editable">{content()}</div>
    </Show>
  )
}

export type RecordActionGroup = {
  label: string
  choices: readonly Choice[]
  run: (value: string) => void
}

export function ActionPalette(props: {
  groups: readonly RecordActionGroup[]
  label: string
  menuItems?: readonly { label: string; run: () => void }[]
}) {
  const [open, setOpen] = createSignal(false)
  let trigger: HTMLButtonElement | undefined
  createCommandShortcut({
    when: (event) => {
      const dialog =
        event.target instanceof Element
          ? event.target.closest('[role="dialog"], [role="alertdialog"]')
          : null
      return Boolean(
        trigger?.isConnected && dialog === trigger.closest('[role="dialog"]'),
      )
    },
    onTrigger: () => setOpen(true),
  })
  return (
    <>
      <Show
        when={props.menuItems}
        fallback={
          <Button
            ref={(node) => {
              trigger = node
            }}
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            Commands
          </Button>
        }
      >
        {(items) => (
          <RecordMenu
            label="More"
            triggerRef={(node) => {
              trigger = node
            }}
            items={[
              ...items(),
              { label: 'Commands', run: () => setOpen(true) },
            ]}
          />
        )}
      </Show>
      <CommandPalette
        title={props.label}
        label="Find an action"
        open={open()}
        onOpenChange={setOpen}
        items={props.groups.flatMap(({ label, choices, run }) =>
          choices.map(({ label: choice, value }) => ({
            id: label + ':' + value,
            label: `${label}: ${choice}`,
            onSelect: () => run(value),
          })),
        )}
      />
    </>
  )
}

export function ActionChoices(props: {
  groups: readonly RecordActionGroup[]
  context?: boolean
}) {
  const Menu = props.context ? ContextMenu : DropdownMenu
  return (
    <For each={props.groups}>
      {(group) => (
        <Menu.Sub>
          <Menu.SubTrigger>{group.label}</Menu.SubTrigger>
          <Menu.Portal>
            <Menu.SubContent>
              <For each={group.choices}>
                {({ value, label }) => (
                  <Menu.Item onSelect={() => group.run(value)}>
                    {label}
                  </Menu.Item>
                )}
              </For>
            </Menu.SubContent>
          </Menu.Portal>
        </Menu.Sub>
      )}
    </For>
  )
}

export function RecordContext(props: {
  selector: string
  id: (element: Element) => string | undefined
  groups: (id: string) => readonly RecordActionGroup[]
  onOpen?: (id: string, origin?: HTMLElement) => void
  children: JSX.Element
}) {
  const [target, setTarget] = createSignal<string>()
  let origin: HTMLElement | undefined
  function find(event: Event) {
    const entry =
      event.target instanceof Element && event.target.closest(props.selector)
    origin =
      entry instanceof HTMLElement
        ? (entry.querySelector<HTMLElement>('a[href], button[aria-haspopup]') ??
          entry)
        : undefined
    setTarget(entry ? props.id(entry) : undefined)
    return entry
  }
  return (
    <ContextMenu>
      <ContextMenu.Trigger
        class="record-context"
        tabindex={-1}
        aria-label="Record actions"
        onContextMenu={(event) => {
          if (!find(event)) event.preventDefault()
        }}
        onKeyDown={(event) => {
          if (
            (event.key === 'ContextMenu' ||
              (event.shiftKey && event.key === 'F10')) &&
            !find(event)
          )
            event.preventDefault()
        }}
        onPointerDown={(event) => {
          find(event)
        }}
      >
        {props.children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content>
          <Show when={target()}>
            {(id) => (
              <>
                <Show when={props.onOpen}>
                  <ContextMenu.Item
                    onSelect={() => props.onOpen?.(id(), origin)}
                  >
                    Open
                  </ContextMenu.Item>
                </Show>
                <ActionChoices context groups={props.groups(id())} />
              </>
            )}
          </Show>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu>
  )
}

type CreateDraft = {
  chips?: readonly (RecordActionGroup & { value: string })[]
  images?: Pick<MarkdownSupport, 'imageSource' | 'onImageUpload'>
  save: (
    title: string,
    description: string,
  ) => { ok: true; id: string } | { ok: false; message: string }
}

export function CreateDialog(props: {
  label: string
  submitLabel: string
  descriptionLabel?: string
  draft: () => CreateDraft
  onClose: () => void
  onCreated: (id: string) => void
}) {
  const [more, setMore] = createSignal(false)
  const [version, setVersion] = createSignal(1)
  const [notice, setNotice] = createSignal('')
  let titleInput: HTMLInputElement | undefined

  function Fields() {
    const [title, setTitle] = createSignal('')
    const [description, setDescription] = createSignal('')
    const [message, setMessage] = createSignal('')
    const [valid, setValid] = createSignal(true)
    // The title error shows after the field loses focus or after a submit.
    const [checked, setChecked] = createSignal(false)
    const missing = () => (title().trim() ? undefined : 'Enter a title.')
    const titleError = () => (checked() ? missing() : undefined)
    const draft = props.draft()
    return (
      <FormGrid
        as="form"
        novalidate
        aria-label={props.label}
        onSubmit={(event) => {
          event.preventDefault()
          setChecked(true)
          if (missing()) {
            titleInput?.focus()
            return
          }
          if (!valid()) return
          const result = draft.save(title(), description())
          if (!result.ok) {
            setMessage(result.message)
            return
          }
          if (more()) {
            setNotice(`Created ${title()}.`)
            setVersion((value) => value + 1)
            queueMicrotask(() => titleInput?.focus())
          } else props.onCreated(result.id)
        }}
        primary={{
          type: 'submit',
          disabled: !valid(),
          children: props.submitLabel,
        }}
        footer={
          <Dialog.CloseButton aria-label="Cancel">Cancel</Dialog.CloseButton>
        }
      >
        <Field required invalid={Boolean(titleError())}>
          <Label>Title</Label>
          <Input
            ref={(node) => {
              titleInput = node
            }}
            required
            value={title()}
            onValueChange={setTitle}
            onBlur={() => setChecked(true)}
          />
          <FieldError>{titleError()}</FieldError>
        </Field>
        <MarkdownInput
          label={props.descriptionLabel ?? 'Description'}
          value={description()}
          onValueChange={setDescription}
          onValidityChange={setValid}
          imageSource={draft.images?.imageSource}
          onImageUpload={draft.images?.onImageUpload}
        />
        <Show when={draft.chips?.length}>
          <div class="example-actions">
            <For each={draft.chips}>
              {(chip) => (
                <ChoiceMenu
                  label={chip.label}
                  choices={chip.choices}
                  value={chip.value}
                  onChange={chip.run}
                  variant="ghost"
                >
                  <span class="ui-truncate">
                    {
                      chip.choices.find(({ value }) => value === chip.value)
                        ?.label
                    }
                  </span>
                </ChoiceMenu>
              )}
            </For>
          </div>
        </Show>
        <SwitchField
          label="Create more"
          checked={more()}
          onCheckedChange={setMore}
        />
        <p role="status" class="sr-only">
          {notice()}
        </p>
        <Refusal message={message()} />
      </FormGrid>
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>{props.label}</Dialog.Title>
          <Show when={version()} keyed>
            {(_version) => <Fields />}
          </Show>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  )
}
