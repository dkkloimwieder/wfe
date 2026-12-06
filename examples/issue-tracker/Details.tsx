import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  AlertDialog,
  AttachmentList,
  Avatar,
  Badge,
  Breadcrumbs,
  Button,
  ButtonLink,
  DropdownMenu,
  EmptyState,
  Field,
  FileInput,
  FormActions,
  FormGrid,
  Input,
  Label,
  Sheet,
  SummaryList,
  Tabs,
} from '@wfe/components'
import {
  ActivityList,
  DashboardGrid,
  DashboardPanel,
} from '@wfe/components/layout'
import { ReadOnlyTable } from '@wfe/components/table'
import type { NativeColumnDef } from '@wfe/components/table'
import {
  Markdown,
  MarkdownInput,
  Picker,
  Refusal,
  TrackerBadge,
  formatDate,
  useDraftImages,
} from './controls'
import { assigneeChoices, DocumentForm, IssueForm, issueChoice } from './Forms'
import { useTable } from './IssueLists'
import {
  currentUser,
  dateFields,
  personName,
  statusCodes,
  statuses,
} from './store'
import type { DateField, Issue, Tracker, TrackerDocument } from './store'

type OpenIssue = (id: string, origin?: HTMLElement) => void
type OpenDocument = (id: string, origin?: HTMLElement) => void

export function TrackerSheet(props: {
  title: string
  description: string
  onClose: () => void
  restoreFocus: () => HTMLElement | undefined
  editing?: boolean
  actions?: JSX.Element
  children: JSX.Element
}) {
  const [confirm, setConfirm] = createSignal(false)
  let closeButton: HTMLButtonElement | undefined
  function leave() {
    if (props.editing) setConfirm(true)
    else props.onClose()
  }
  return (
    <>
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) leave()
        }}
      >
        <Sheet.Portal>
          <Sheet.Overlay />
          <Sheet.Content
            class="tracker-sheet"
            size="wide"
            initialFocus={() => closeButton}
            restoreFocus={props.restoreFocus}
          >
            <DashboardPanel>
              <Sheet.Title>{props.title}</Sheet.Title>
              <Sheet.Description>{props.description}</Sheet.Description>
              <FormActions>
                {props.actions}
                <Sheet.CloseButton
                  aria-label="Close"
                  ref={(node) => {
                    closeButton = node
                  }}
                >
                  Close
                </Sheet.CloseButton>
              </FormActions>
            </DashboardPanel>
            {props.children}
          </Sheet.Content>
        </Sheet.Portal>
      </Sheet>
      <AlertDialog open={confirm()}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay />
          <AlertDialog.Content
            onEscapeKeyDown={(event) => event.preventDefault()}
          >
            <AlertDialog.Title>Leave this draft?</AlertDialog.Title>
            <AlertDialog.Description>
              Leaving discards the unsaved edits.
            </AlertDialog.Description>
            <FormActions>
              <AlertDialog.Cancel onClick={() => setConfirm(false)}>
                Keep editing
              </AlertDialog.Cancel>
              <AlertDialog.Action
                onClick={() => {
                  setConfirm(false)
                  props.onClose()
                }}
              >
                Leave draft
              </AlertDialog.Action>
            </FormActions>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog>
    </>
  )
}

const tabs = [
  'Description',
  'Acceptance',
  'Children',
  'Dependencies',
  'Documents',
  'Files',
  'Comments',
]
const pickActions = [
  'Assign',
  'Set parent',
  'Add blocker',
  'Link document',
] as const
type PickAction = (typeof pickActions)[number]

const childColumns: readonly NativeColumnDef<Issue>[] = [
  { id: 'number', accessorKey: 'number', header: 'Number' },
  { id: 'title', accessorKey: 'title', header: 'Title' },
  { id: 'status', accessorKey: 'status', header: 'Status' },
]
function ChildTable(props: { store: Tracker; id: string; onIssue: OpenIssue }) {
  const [expanded, setExpanded] = createSignal<Record<string, boolean>>({})
  const table = useTable(() => props.store.children(props.id), childColumns)
  const rowDetails = {
    expanded: (id: string) => Boolean(expanded()[id]),
    canExpand: (id: string) => props.store.children(id).length > 0,
    onExpandedChange: (id: string, next: boolean) =>
      setExpanded((previous) => ({ ...previous, [id]: next })),
    render: (id: string) => (
      <ChildTable store={props.store} id={id} onIssue={props.onIssue} />
    ),
  }
  return (
    <ReadOnlyTable
      class="tracker-child-table"
      table={table}
      title="Children"
      minWidth="25rem"
      columnWidths={{ number: '7rem', title: '18rem', status: '8.5rem' }}
      controlsEnabled={false}
      clientPagination={{ pageSizes: [10, 25, 50] }}
      footerEnabled
      rowDetails={rowDetails}
      emptyResults={() => <EmptyState>No children</EmptyState>}
      renderCell={(cell) => {
        if (cell.column.id === 'title')
          return (
            <Button
              variant="ghost"
              onClick={(event) =>
                props.onIssue(cell.row.id, event.currentTarget)
              }
            >
              {String(cell.getValue())}
            </Button>
          )
        if (cell.column.id === 'status')
          return <TrackerBadge kind="status" code={String(cell.getValue())} />
        return <>{String(cell.getValue())}</>
      }}
    />
  )
}
function IssueButton(props: { record: Issue; onIssue: OpenIssue }) {
  return (
    <Button
      variant="ghost"
      onClick={(event) => props.onIssue(props.record.id, event.currentTarget)}
    >
      {props.record.number} · {props.record.title}
    </Button>
  )
}
function plainClick(event: MouseEvent) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

function IssueFiles(props: { store: Tracker; id: string }) {
  const [selected, setSelected] = createSignal<File[]>([])
  const files = () => props.store.filesFor(props.id)
  return (
    <FormGrid>
      <AttachmentList
        label="Issue attachments"
        items={files()}
        onRemove={(entry) => props.store.detach(String(entry.id))}
      />
      <For each={files()}>
        {(entry) => (
          <FormGrid>
            <FormActions>
              <ButtonLink href={entry.url} download={entry.file.name}>
                Download {entry.file.name}
              </ButtonLink>
            </FormActions>
            <Show when={props.store.imageSource(entry.path, [props.id])}>
              <Field>
                <Label>Markdown for {entry.file.name}</Label>
                <Input readonly value={`![Attached image](${entry.path})`} />
              </Field>
            </Show>
          </FormGrid>
        )}
      </For>
      <FileInput
        label="Choose files"
        files={selected()}
        onFilesChange={setSelected}
        multiple
      />
      <FormActions>
        <Button
          disabled={!selected().length}
          onClick={() => {
            for (const file of selected()) props.store.attach(props.id, file)
            setSelected([])
          }}
        >
          Attach files
        </Button>
      </FormActions>
    </FormGrid>
  )
}

function CommentForm(props: {
  store: Tracker
  issue: string
  initial: string
  onSave: (body: string) => boolean
  onCancel: () => void
  add: boolean
}) {
  const [body, setBody] = createSignal(untrack(() => props.initial))
  const [valid, setValid] = createSignal(true)
  const images = useDraftImages(props.store, () => [props.issue])
  return (
    <FormGrid
      as="form"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid() && props.onSave(body())) images.save(props.issue)
      }}
      footer={
        <>
          <Button type="submit" tone="primary" disabled={!valid()}>
            {props.add ? 'Post comment' : 'Save comment'}
          </Button>
          <Button type="button" onClick={props.onCancel}>
            Cancel
          </Button>
        </>
      }
    >
      <MarkdownInput
        label="Comment"
        value={body()}
        onValueChange={setBody}
        imageSource={images.imageSource}
        onImageUpload={images.onImageUpload}
        onValidityChange={setValid}
      />
    </FormGrid>
  )
}

export function IssueDetail(props: {
  store: Tracker
  issue: Issue
  onIssue: OpenIssue
  onDocument: OpenDocument
  onChild: (issue: Issue) => void
  onDependencyView: (
    section: 'issues' | 'board',
    filter: 'blocks' | 'blockedBy',
    id: string,
  ) => void
  onClose: () => void
  restoreFocus: () => HTMLElement | undefined
}) {
  const [tab, setTab] = createSignal('Description')
  const [editing, setEditing] = createSignal(false)
  const [comment, setComment] = createSignal<string>()
  const [action, setAction] = createSignal<PickAction>()
  const [value, setValue] = createSignal('')
  const [message, setMessage] = createSignal('')
  const id = () => props.issue.id
  const imageSource = (path: string) => props.store.imageSource(path, [id()])
  const childCounts = createMemo(() => {
    const children = props.store.children(id())
    return {
      open: children.filter((child) => !statuses[child.status].closed).length,
      done: children.filter((child) => statuses[child.status].completed).length,
      cancelled: children.filter((child) => child.status === 'cancelled')
        .length,
    }
  })
  const choices = createMemo(() => {
    switch (action()) {
      case 'Assign':
        return assigneeChoices
      case 'Set parent':
        return [
          { value: '', label: 'No parent' },
          ...props.store.issues().map(issueChoice),
        ]
      case 'Add blocker':
        return props.store.issues().map(issueChoice)
      case 'Link document':
        return props.store
          .documents()
          .filter((doc) => !doc.archived)
          .map((doc) => ({ value: doc.id, label: doc.title }))
      default:
        return []
    }
  })
  function selectAction(next: PickAction) {
    setMessage('')
    setAction(next)
    setValue(
      {
        Assign: props.issue.assignee,
        'Set parent': props.issue.parent,
        'Add blocker': '',
        'Link document': '',
      }[next],
    )
    if (next === 'Add blocker') setTab('Dependencies')
    if (next === 'Link document') setTab('Documents')
  }
  function finish(result: { ok: true } | { ok: false; message: string }) {
    setMessage(result.ok ? '' : result.message)
    if (result.ok) setAction(undefined)
    return result.ok
  }
  const edit = (patch: Parameters<Tracker['editIssue']>[2]) =>
    props.store.editIssue(id(), props.issue.revision, patch)
  function saveAction(event: SubmitEvent) {
    event.preventDefault()
    switch (action()) {
      case 'Assign':
        finish(edit({ assignee: value() }))
        break
      case 'Set parent':
        finish(edit({ parent: value() }))
        break
      case 'Add blocker':
        finish(props.store.addBlocker(value(), id()))
        break
      case 'Link document':
        finish(props.store.linkDocument(id(), value()))
        break
    }
  }
  function openComment() {
    setMessage('')
    setAction(undefined)
    setTab('Comments')
    setComment('new')
  }
  const dirty = () => editing() || comment() !== undefined
  function switchTab(next: string) {
    if (comment() !== undefined) return
    setMessage('')
    setTab(next)
  }
  const dependencyGroups = [
    { label: 'Blocked by', filter: 'blocks', read: props.store.blockers },
    { label: 'Blocks', filter: 'blockedBy', read: props.store.blocked },
  ] as const
  return (
    <TrackerSheet
      title={props.issue.title}
      description={`${props.issue.number}${props.issue.app ? ' · ' + props.issue.app : ''}`}
      onClose={props.onClose}
      restoreFocus={props.restoreFocus}
      editing={dirty()}
      actions={
        <>
          <TrackerBadge kind="status" code={props.issue.status} />
          <TrackerBadge kind="type" code={props.issue.type} />
          <TrackerBadge kind="priority" code={props.issue.priority} />
          <Show when={!dirty()}>
            <Button
              onClick={() => {
                setAction(undefined)
                setMessage('')
                setEditing(true)
              }}
            >
              Edit
            </Button>
            <DropdownMenu>
              <DropdownMenu.Trigger>
                Issue actions <DropdownMenu.Icon />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content>
                  <DropdownMenu.Sub>
                    <DropdownMenu.SubTrigger>
                      Change status
                    </DropdownMenu.SubTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.SubContent>
                        <For each={statusCodes}>
                          {(status) => (
                            <DropdownMenu.Item
                              disabled={status === props.issue.status}
                              onSelect={() => finish(edit({ status }))}
                            >
                              {statuses[status].label}
                            </DropdownMenu.Item>
                          )}
                        </For>
                      </DropdownMenu.SubContent>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Sub>
                  <For each={pickActions}>
                    {(next) => (
                      <DropdownMenu.Item onSelect={() => selectAction(next)}>
                        {next}
                      </DropdownMenu.Item>
                    )}
                  </For>
                  <DropdownMenu.Item
                    onSelect={() => finish(edit({ assignee: currentUser.id }))}
                  >
                    Assign to me
                  </DropdownMenu.Item>
                  <DropdownMenu.Item onSelect={openComment}>
                    Comment
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => props.onChild(props.issue)}
                  >
                    Add child
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu>
          </Show>
        </>
      }
    >
      <DashboardGrid minPanelWidth="23rem" class="tracker-detail">
        <DashboardPanel>
          <Show
            when={editing()}
            fallback={
              <>
                <Breadcrumbs aria-label="Issue ancestors">
                  <Breadcrumbs.List>
                    <For each={props.store.ancestors(id())}>
                      {(parent) => (
                        <Breadcrumbs.Item>
                          <Breadcrumbs.Link
                            href={`/issues/${parent.id}`}
                            onClick={(event) => {
                              if (!plainClick(event)) return
                              event.preventDefault()
                              props.onIssue(parent.id)
                            }}
                          >
                            {parent.number} · {parent.title}
                          </Breadcrumbs.Link>
                          <Breadcrumbs.Separator />
                        </Breadcrumbs.Item>
                      )}
                    </For>
                    <Breadcrumbs.Item>
                      <Breadcrumbs.Current>
                        {props.issue.number}
                      </Breadcrumbs.Current>
                    </Breadcrumbs.Item>
                  </Breadcrumbs.List>
                </Breadcrumbs>
                <Refusal message={message()} />
                <Show when={action()} keyed>
                  {(next) => (
                    <FormGrid
                      as="form"
                      onSubmit={saveAction}
                      footer={
                        <>
                          <Button
                            type="submit"
                            tone="primary"
                            disabled={
                              (next === 'Add blocker' ||
                                next === 'Link document') &&
                              !value()
                            }
                          >
                            {next === 'Add blocker' || next === 'Link document'
                              ? next
                              : 'Apply'}
                          </Button>
                          <Button
                            type="button"
                            onClick={() => {
                              setAction(undefined)
                              setMessage('')
                            }}
                          >
                            Cancel
                          </Button>
                        </>
                      }
                    >
                      <Picker
                        label={
                          next === 'Add blocker'
                            ? 'Blocker'
                            : next === 'Link document'
                              ? 'Document'
                              : next === 'Set parent'
                                ? 'Parent'
                                : 'Assignee'
                        }
                        choices={choices()}
                        value={value()}
                        onChange={setValue}
                      />
                    </FormGrid>
                  )}
                </Show>
                <Tabs
                  value={tab()}
                  onValueChange={switchTab}
                  panelMount="active"
                >
                  <Tabs.List aria-label="Issue detail">
                    <For each={tabs}>
                      {(name) => (
                        <Tabs.Trigger value={name}>{name}</Tabs.Trigger>
                      )}
                    </For>
                  </Tabs.List>
                  <Tabs.Content value="Description">
                    <Show
                      when={props.issue.description}
                      fallback={<EmptyState>No description</EmptyState>}
                    >
                      <Markdown
                        value={props.issue.description}
                        imageSource={imageSource}
                      />
                    </Show>
                  </Tabs.Content>
                  <Tabs.Content value="Acceptance">
                    <Show
                      when={props.issue.acceptance}
                      fallback={<EmptyState>No acceptance criteria</EmptyState>}
                    >
                      <Markdown
                        value={props.issue.acceptance}
                        imageSource={imageSource}
                      />
                    </Show>
                  </Tabs.Content>
                  <Tabs.Content value="Children">
                    <FormGrid>
                      <div data-ui-text="value">
                        {childCounts().open} open · {childCounts().done} done ·{' '}
                        {childCounts().cancelled} cancelled
                      </div>
                      <Show
                        when={
                          statuses[props.issue.status].closed &&
                          childCounts().open
                        }
                      >
                        <Badge tone="warning">
                          This closed issue still has open children.
                        </Badge>
                      </Show>
                      <ChildTable
                        store={props.store}
                        id={id()}
                        onIssue={props.onIssue}
                      />
                    </FormGrid>
                  </Tabs.Content>
                  <Tabs.Content value="Dependencies">
                    <FormGrid>
                      <For each={dependencyGroups}>
                        {(group) => (
                          <DashboardPanel
                            title={group.label}
                            titleAs="h3"
                            headerEnd={
                              <Show when={group.read(id()).length}>
                                <FormActions>
                                  <Button
                                    onClick={() =>
                                      props.onDependencyView(
                                        'issues',
                                        group.filter,
                                        id(),
                                      )
                                    }
                                  >
                                    View in Issues
                                  </Button>
                                  <Button
                                    onClick={() =>
                                      props.onDependencyView(
                                        'board',
                                        group.filter,
                                        id(),
                                      )
                                    }
                                  >
                                    View on Board
                                  </Button>
                                </FormActions>
                              </Show>
                            }
                          >
                            <For
                              each={group.read(id())}
                              fallback={
                                <EmptyState>No dependencies</EmptyState>
                              }
                            >
                              {(record) => (
                                <FormActions>
                                  <IssueButton
                                    record={record}
                                    onIssue={props.onIssue}
                                  />
                                  <TrackerBadge
                                    kind="type"
                                    code={record.type}
                                  />
                                  <TrackerBadge
                                    kind="status"
                                    code={record.status}
                                  />
                                  <Show
                                    when={
                                      group.filter === 'blocks' &&
                                      statuses[record.status].completed
                                    }
                                  >
                                    <Badge tone="success">Satisfied</Badge>
                                  </Show>
                                  <Button
                                    variant="ghost"
                                    aria-label={`Remove dependency for ${record.title}`}
                                    onClick={() => {
                                      if (group.filter === 'blocks')
                                        props.store.removeBlocker(
                                          record.id,
                                          id(),
                                        )
                                      else
                                        props.store.removeBlocker(
                                          id(),
                                          record.id,
                                        )
                                    }}
                                  >
                                    Remove
                                  </Button>
                                </FormActions>
                              )}
                            </For>
                          </DashboardPanel>
                        )}
                      </For>
                    </FormGrid>
                  </Tabs.Content>
                  <Tabs.Content value="Documents">
                    <For
                      each={props.store.documentsFor(id())}
                      fallback={<EmptyState>No linked documents</EmptyState>}
                    >
                      {(doc) => (
                        <FormActions>
                          <Button
                            variant="ghost"
                            onClick={(event) =>
                              props.onDocument(doc.id, event.currentTarget)
                            }
                          >
                            {doc.title}
                          </Button>
                          <Show when={doc.archived}>
                            <Badge>Archived</Badge>
                          </Show>
                          <Button
                            variant="ghost"
                            aria-label={`Unlink ${doc.title}`}
                            onClick={() =>
                              props.store.unlinkDocument(id(), doc.id)
                            }
                          >
                            Unlink
                          </Button>
                        </FormActions>
                      )}
                    </For>
                  </Tabs.Content>
                  <Tabs.Content value="Files">
                    <IssueFiles store={props.store} id={id()} />
                  </Tabs.Content>
                  <Tabs.Content value="Comments">
                    <FormGrid>
                      <ActivityList
                        items={props.store.commentsFor(id()).map((entry) => ({
                          dateTime: entry.createdAt,
                          actor: personName(entry.createdBy) ?? entry.createdBy,
                          time: formatDate(entry.createdAt),
                          text: (
                            <>
                              <Markdown
                                value={entry.body}
                                imageSource={imageSource}
                              />
                              <Show when={entry.revision > 1}>
                                <p>
                                  Edited by {personName(entry.updatedBy)} ·{' '}
                                  {formatDate(entry.updatedAt)}
                                </p>
                              </Show>
                              <Button
                                variant="ghost"
                                disabled={dirty()}
                                onClick={() => {
                                  setMessage('')
                                  setComment(entry.id)
                                }}
                              >
                                Edit comment
                              </Button>
                            </>
                          ),
                        }))}
                      />
                      <Show
                        when={comment()}
                        keyed
                        fallback={
                          <Button onClick={openComment}>Add comment</Button>
                        }
                      >
                        {(key) => {
                          const previous = untrack(() =>
                            props.store
                              .commentsFor(id())
                              .find((entry) => entry.id === key),
                          )
                          return (
                            <CommentForm
                              store={props.store}
                              issue={id()}
                              add={!previous}
                              initial={previous?.body ?? ''}
                              onCancel={() => {
                                setComment(undefined)
                                setMessage('')
                              }}
                              onSave={(body) => {
                                const saved = finish(
                                  props.store.saveComment(id(), body, previous),
                                )
                                if (saved) setComment(undefined)
                                return saved
                              }}
                            />
                          )
                        }}
                      </Show>
                    </FormGrid>
                  </Tabs.Content>
                </Tabs>
              </>
            }
          >
            <IssueForm
              store={props.store}
              record={props.issue}
              onSaved={() => setEditing(false)}
              onCancel={() => setEditing(false)}
            />
          </Show>
        </DashboardPanel>
        <DashboardPanel title="Issue summary" titleAs="h3">
          <SummaryList
            items={[
              {
                label: 'Assignee',
                value: (
                  <Show
                    when={personName(props.issue.assignee)}
                    fallback="Unassigned"
                  >
                    {(name) => (
                      <span class="example-actions">
                        <Avatar size="small" name={name()} alt="" />
                        {name()}
                      </span>
                    )}
                  </Show>
                ),
              },
              ...Object.entries(dateFields).map(([key, label]) => ({
                label,
                value: formatDate(props.issue[key as DateField]),
              })),
            ]}
          />
        </DashboardPanel>
      </DashboardGrid>
    </TrackerSheet>
  )
}

export function DocumentDetail(props: {
  store: Tracker
  document: TrackerDocument
  onIssue: OpenIssue
  onClose: () => void
  restoreFocus: () => HTMLElement | undefined
}) {
  const [editing, setEditing] = createSignal(false)
  const linked = () => props.store.issuesFor(props.document.id)
  return (
    <TrackerSheet
      title={props.document.title}
      description={`Updated ${formatDate(props.document.updatedAt)}`}
      editing={editing()}
      onClose={props.onClose}
      restoreFocus={props.restoreFocus}
      actions={
        <>
          <Show when={props.document.archived}>
            <Badge>Archived</Badge>
          </Show>
          <Show when={!editing()}>
            <Button onClick={() => setEditing(true)}>Edit document</Button>
          </Show>
        </>
      }
    >
      <DashboardGrid minPanelWidth="23rem" class="tracker-detail">
        <DashboardPanel>
          <Show
            when={editing()}
            fallback={
              <Show
                when={props.document.body}
                fallback={<EmptyState>No document body</EmptyState>}
              >
                <Markdown
                  value={props.document.body}
                  imageSource={(path) =>
                    props.store.imageSource(path, [
                      props.document.id,
                      ...linked().map(({ id }) => id),
                    ])
                  }
                />
              </Show>
            }
          >
            <DocumentForm
              store={props.store}
              record={props.document}
              onSaved={() => setEditing(false)}
              onCancel={() => setEditing(false)}
            />
          </Show>
        </DashboardPanel>
        <DashboardPanel title="Linked issues" titleAs="h3">
          <For
            each={linked()}
            fallback={<EmptyState>No linked issues</EmptyState>}
          >
            {(record) => (
              <IssueButton record={record} onIssue={props.onIssue} />
            )}
          </For>
        </DashboardPanel>
      </DashboardGrid>
    </TrackerSheet>
  )
}
