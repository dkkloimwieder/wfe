import { createMemo, createSignal, For, lazy, Loading, Show } from 'solid-js'
import {
  Badge,
  Button,
  ButtonLink,
  CollapsibleSection,
  EmptyState,
  Field,
  FileInput,
  FormActions,
  FormGrid,
  FormFieldColumns,
  formatDisplayValue,
  InlineAlert,
  Label,
  Meter,
  Popover,
  SelectField,
  SummaryList,
  SwitchField,
} from '@wfe/components'
import {
  ActionPalette,
  InlineText,
  IssueRecordLayout,
  RecordSection,
  RecordPropertyColumns,
  PropertyPicker,
  RecordAdd,
  RecordEdit,
  RecordHeader,
  RecordList,
  RecordRemove,
  RecordRow,
  TextProperty,
} from '../../shared/issue-workflow/Workflow'
import { LoadingArea } from '../../shared/loading/LoadingArea'
import { TrackerSheet } from '../../shared/issue-workflow/TrackerSheet'
import { MarkdownView } from '@wfe/components/markdown'
import type {
  MarkdownDraftState,
  MarkdownImageUpload,
} from '@wfe/components/markdown-editor'
import {
  issueImageAccept,
  issueImageMaxFileSize,
  type IssueImageUploads,
} from './issueImageUploads'
import { ActivityList } from '@wfe/components/layout'
import {
  blockCellText,
  BlockDate,
  BlockStatus,
  BlockTable,
  createBlockTable,
} from './blocksParts'
import {
  buildTicketDetail,
  choicesFor,
  ticketAssignees,
  ticketIsResolved,
  ticketLogLevels,
  ticketPriorities,
  ticketSlaState,
  ticketStatuses,
} from './blocksData'
import type { Ticket, TicketAttachment, TicketStatus } from './blocksData'

type TicketDetail = ReturnType<typeof buildTicketDetail>
export type TicketActivityChange = Partial<
  Omit<TicketDetail, 'logs' | 'history'>
> & {
  description?: string
  acceptance?: string
  removedAttachments?: readonly string[]
  messageEdits?: Readonly<Record<number, string>>
  noteEdits?: Readonly<Record<number, string>>
}
export type TicketPatch = Partial<
  Pick<Ticket, 'assignee' | 'status' | 'priority' | 'subject' | 'application'>
>

const statusChoices = [
  { value: 'keep', label: 'Keep current status' },
  ...choicesFor(ticketStatuses),
]
const logChoices = choicesFor(['All levels', ...ticketLogLevels])
const MarkdownEditor = lazy(() =>
  import('@wfe/components/markdown-editor').then(({ MarkdownEditor }) => ({
    default: MarkdownEditor,
  })),
)
const cleanDraft: MarkdownDraftState = {
  marked: false,
  pendingUploads: 0,
  failedUploads: 0,
}
const draftBlocked = (draft: MarkdownDraftState) =>
  draft.marked || draft.pendingUploads > 0 || draft.failedUploads > 0
type EditTarget = `message-${number}` | `note-${number}`

const replyModes = ['Public reply', 'Internal note'] as const
type ReplyMode = (typeof replyModes)[number]
type ReplyDraft = {
  text: string
  files: File[]
  status?: TicketStatus
  canned: string
}
const emptyDraft: ReplyDraft = { text: '', files: [], canned: 'none' }
const replyKinds = choicesFor(replyModes)
const cannedResponses = [
  { value: 'none', label: 'No canned response' },
  {
    value:
      'Thanks for the report. I will review the request and follow up here.',
    label: 'Acknowledge request',
  },
  {
    value:
      'Can you share the time of the last attempt and the steps you followed?',
    label: 'Ask for more details',
  },
  {
    value:
      'We updated the settings for your workspace. Please try the request again.',
    label: 'Ask customer to retry',
  },
]
const formatTime = (time: string) =>
  formatDisplayValue(time, 'datetime', {
    dateFormat: 'MM/dd/yyyy',
    timeFormat: 'HH:mm',
  })

const properties = [
  {
    key: 'status',
    label: 'Status',
    action: 'Status',
    choices: choicesFor(ticketStatuses),
  },
  {
    key: 'assignee',
    label: 'Assignee',
    action: 'Assign',
    choices: choicesFor(ticketAssignees),
  },
  {
    key: 'priority',
    label: 'Priority',
    action: 'Priority',
    choices: choicesFor(ticketPriorities),
  },
] as const
export const ticketProperty = (key: string) =>
  properties.find((entry) => entry.key === key)
export const ticketActionGroups = (run: (patch: TicketPatch) => void) =>
  properties.map(({ key, action, choices }) => ({
    label: action,
    choices,
    run: (value: string) => run({ [key]: value }),
  }))

export type TicketRecord = {
  original?: Ticket
  ticket: Ticket
  changes?: TicketActivityChange
  person: string
  now: string
  onChange: (
    patch: TicketPatch,
    activity?: (time: string) => TicketActivityChange,
  ) => void
  images: IssueImageUploads
}

export function defaultDescription(original: Ticket) {
  return `${buildTicketDetail(original).messages[0]?.text ?? ''}

The report came in through ${original.channel} for ${original.application}. Use the customer’s account and the ticket history to trace what happened.`
}

export function defaultAcceptance(original: Ticket) {
  return `Record the outcome for ${original.application} and send ${original.contact} a reply with the next step.`
}

function TicketSummary(props: TicketRecord) {
  return (
    <RecordPropertyColumns
      items={[
        ...properties.map(({ key, label, choices }) => ({
          label,
          value: (
            <PropertyPicker
              label={label}
              choices={choices}
              value={props.ticket[key]}
              display={
                key === 'assignee' ? undefined : (
                  <BlockStatus value={props.ticket[key]} />
                )
              }
              save={(value) => {
                props.onChange({ [key]: value })
                return { ok: true }
              }}
            />
          ),
        })),
        {
          label: 'Customer',
          value: (
            <>
              {props.ticket.customer} / {props.ticket.contact}
            </>
          ),
        },
        { label: 'Contact email', value: <>{props.ticket.email}</> },
        { label: 'Tenant', value: <>{props.ticket.tenant}</> },
        {
          label: 'App',
          value: (
            <TextProperty
              label="App"
              value={props.ticket.application}
              save={(application) => {
                props.onChange({ application })
                return { ok: true }
              }}
            />
          ),
        },
        { label: 'Channel', value: <>{props.ticket.channel}</> },
        {
          label: 'Created',
          value: <BlockDate value={props.ticket.created} time />,
        },
        {
          label: 'First response',
          value: (
            <BlockDate
              value={props.ticket.firstResponse}
              time
              empty="Not set"
            />
          ),
        },
        {
          label: 'SLA due',
          value: (
            <>
              <BlockDate value={props.ticket.slaDue} time />{' '}
              <BlockStatus value={ticketSlaState(props.ticket, props.now)} />
            </>
          ),
        },
        { label: 'Tags', value: <BlockStatus value={props.ticket.tag} /> },
      ]}
    />
  )
}

export function TicketSheet(
  props: Parameters<typeof TicketDetailView>[0] & {
    onClose: () => void
    onPage: () => void
    restoreFocus: () => HTMLElement | undefined
  },
) {
  return (
    <TrackerSheet
      title={props.ticket.subject}
      description={props.ticket.id}
      onClose={props.onClose}
      restoreFocus={props.restoreFocus}
    >
      <TicketDetailView {...props} />
    </TrackerSheet>
  )
}

function TicketFileDetails(props: { file: TicketAttachment }) {
  return (
    <Popover>
      <Popover.Trigger kind="embedded" variant="ghost">
        <span class="ui-truncate">{props.file.name}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content>
          <Popover.Title>{props.file.name}</Popover.Title>
          <SummaryList
            items={[
              { label: 'Type', value: props.file.type },
              {
                label: 'Size (KB)',
                value: (props.file.size / 1024).toFixed(1),
              },
              { label: 'Uploaded by', value: props.file.uploader },
              { label: 'Date', value: <BlockDate value={props.file.date} /> },
              {
                label: 'Visibility',
                value: props.file.internal ? 'Internal' : 'Public',
              },
            ]}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  )
}

export function TicketDetailView(
  props: TicketRecord & {
    onActivity: () => void
    onPage?: () => void
    uploadFails: boolean
    onUploadFails: (fails: boolean) => void
  },
) {
  const initial = createMemo(() =>
    props.original
      ? buildTicketDetail(props.original)
      : { messages: [], notes: [], attachments: [], logs: [] },
  )

  const [replyKind, setReplyKind] = createSignal<ReplyMode>('Public reply')
  const [drafts, setDrafts] = createSignal<Record<ReplyMode, ReplyDraft>>({
    'Public reply': emptyDraft,
    'Internal note': emptyDraft,
  })
  const draft = () => drafts()[replyKind()]
  function updateDraft(patch: Partial<ReplyDraft>) {
    const kind = replyKind()
    setDrafts((current) => ({
      ...current,
      [kind]: { ...current[kind], ...patch },
    }))
  }
  const [uploading, setUploading] = createSignal(false)
  const [uploadFiles, setUploadFiles] = createSignal<File[]>([])
  const [logLevel, setLogLevel] = createSignal('All levels')
  const [notice, setNotice] = createSignal('')
  const [writing, setWriting] = createSignal(false)
  const [replyState, setReplyState] = createSignal(cleanDraft)
  const [editTarget, setEditTarget] = createSignal<EditTarget>()
  const [editText, setEditText] = createSignal('')
  const [editState, setEditState] = createSignal(cleanDraft)
  const images = () => props.images.items(props.ticket.id)
  const internal = () => replyKind() === 'Internal note'
  function stopEditing() {
    setEditTarget(undefined)
    setEditText('')
    setEditState(cleanDraft)
  }
  function startEdit(target: EditTarget, text: string) {
    setEditText(text)
    setEditState(cleanDraft)
    setEditTarget(target)
  }

  function saveEdit(target: EditTarget, text: string) {
    const [kind, index] = target.split('-')
    props.onChange({}, () =>
      kind === 'message'
        ? { messageEdits: { [Number(index)]: text } }
        : { noteEdits: { [Number(index)]: text } },
    )
  }

  function sendEditImage(file: File, upload: MarkdownImageUpload) {
    props.images.send(props.ticket.id, file, upload, (rewrite) =>
      setEditText(rewrite),
    )
  }

  function sendReplyImage(file: File, upload: MarkdownImageUpload) {
    const kind = replyKind()
    props.images.send(props.ticket.id, file, upload, (rewrite) => {
      setDrafts((current) => ({
        ...current,
        [kind]: { ...current[kind], text: rewrite(current[kind].text) },
      }))
    })
  }

  function Entry(entry: {
    target: EditTarget
    label: string
    text: string
    files?: readonly string[]
  }) {
    return (
      <Show
        when={editTarget() === entry.target}
        fallback={
          <>
            <MarkdownView
              value={entry.text}
              allowImage={props.images.allowImage}
              imageSource={props.images.imageSource}
              onValueChange={(next) => saveEdit(entry.target, next)}
              readonly={closed()}
            />
            <Show when={entry.files?.length}>
              <p>Attachments: {entry.files?.join(', ')}</p>
            </Show>
            <Show when={!closed()}>
              <RecordEdit
                label={`Edit ${entry.label.toLowerCase()}`}
                disabled={Boolean(editTarget())}
                onClick={() => startEdit(entry.target, entry.text)}
              />
            </Show>
          </>
        }
      >
        <FormGrid
          as="form"
          onSubmit={(event) => {
            event.preventDefault()
            if (closed() || draftBlocked(editState())) return
            saveEdit(entry.target, editText())
            stopEditing()
          }}
          footer={
            <FormActions>
              <Button
                type="submit"
                tone="primary"
                disabled={closed() || draftBlocked(editState())}
              >
                Save {entry.label.toLowerCase()}
              </Button>
              <Button type="button" onClick={() => stopEditing()}>
                Cancel
              </Button>
            </FormActions>
          }
        >
          <Loading
            fallback={<LoadingArea size="small" label="Loading editor" />}
          >
            <MarkdownEditor
              label={entry.label}
              value={editText()}
              onValueChange={(next) => {
                setEditText(next)
              }}
              onDraftChange={setEditState}
              onImageUpload={sendEditImage}
              imageAccept={issueImageAccept}
              imageMaxFileSize={issueImageMaxFileSize}
              allowImage={props.images.allowImage}
              imageSource={props.images.imageSource}
              readonly={closed()}
              compact
            />
          </Loading>
        </FormGrid>
      </Show>
    )
  }

  const closed = () => props.ticket.status === 'Closed'
  const replyLabel = () => (internal() ? 'Add internal note' : 'Send reply')
  const submitLabel = () => {
    const status = draft().status
    if (status && !internal()) return `Send and set ${status}`
    if (status) return `Add note and set ${status}`
    return replyLabel()
  }
  function describeFiles(
    files: readonly File[],
    time: string,
    internal: boolean,
  ) {
    return files.map((file): TicketAttachment => ({
      id: crypto.randomUUID(),
      name: file.name,
      type: file.type || 'Unknown',
      size: file.size,
      date: time,
      uploader: props.person,
      internal,
    }))
  }

  function send() {
    const { status, files, text: draftText } = draft()
    const text = draftText.trim()
    if (!text || closed() || draftBlocked(replyState())) return
    const isPrivate = internal()
    props.onChange(status ? { status } : {}, (time) => {
      const attachments = describeFiles(files, time, isPrivate)
      const entry = {
        author: props.person,
        time,
        text,
        files: attachments.map(({ name }) => name),
      }
      return {
        attachments,
        ...(isPrivate
          ? { notes: [entry] }
          : { messages: [{ ...entry, channel: props.ticket.channel }] }),
      }
    })
    updateDraft({ ...emptyDraft, status: undefined })
    setReplyState(cleanDraft)
    setWriting(false)
    setNotice(isPrivate ? 'Internal note added.' : 'Public reply sent.')
  }

  const attachments = createMemo(() =>
    [...initial().attachments, ...(props.changes?.attachments ?? [])].filter(
      ({ id }) => !props.changes?.removedAttachments?.includes(id),
    ),
  )
  const logs = createMemo(() =>
    initial().logs.filter(
      ({ level }) => logLevel() === 'All levels' || level === logLevel(),
    ),
  )
  const logTable = createBlockTable(logs, [
    { id: 'time', header: 'Time (UTC)', accessorKey: 'time' },
    { id: 'level', header: 'Level', accessorKey: 'level' },
    { id: 'source', header: 'Source', accessorKey: 'source' },
    { id: 'message', header: 'Message', accessorKey: 'message' },
  ])
  const conversation = createMemo(() => [
    ...initial().messages.slice(1),
    ...(props.changes?.messages ?? []),
  ])
  const notes = createMemo(() => [
    ...initial().notes,
    ...(props.changes?.notes ?? []),
  ])
  const feedback = () =>
    ticketIsResolved(props.ticket.status) ? props.ticket.feedback : undefined

  function ReplyComposer() {
    return (
      <FormGrid
        as="form"
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
        footer={
          <Button
            tone="primary"
            type="submit"
            disabled={!draft().text.trim() || draftBlocked(replyState())}
          >
            {submitLabel()}
          </Button>
        }
      >
        <FormFieldColumns
          columns={internal() ? ['type'] : ['type', 'response']}
        >
          {(column: () => string) => (
            <Show
              when={column() === 'type'}
              fallback={
                <SelectField
                  label="Canned response"
                  choices={cannedResponses}
                  value={draft().canned}
                  onValueChange={(value) => {
                    updateDraft(
                      value === 'none'
                        ? { canned: value }
                        : { canned: value, text: value },
                    )
                    if (value !== 'none') setWriting(true)
                  }}
                />
              }
            >
              <SelectField
                label="Reply type"
                choices={replyKinds}
                value={replyKind()}
                onValueChange={(value) => {
                  if (!draftBlocked(replyState()))
                    setReplyKind(value as ReplyMode)
                }}
              />
            </Show>
          )}
        </FormFieldColumns>
        <Show when={internal()}>
          <InlineAlert tone="warning">
            This note is visible only to support staff.
          </InlineAlert>
        </Show>
        <Field required>
          <Label>{internal() ? 'Internal note' : 'Public reply'}</Label>
          <Loading
            fallback={<LoadingArea size="small" label="Loading editor" />}
          >
            <MarkdownEditor
              value={draft().text}
              onValueChange={(text) => updateDraft({ text })}
              onDraftChange={setReplyState}
              onImageUpload={sendReplyImage}
              imageAccept={issueImageAccept}
              imageMaxFileSize={issueImageMaxFileSize}
              allowImage={props.images.allowImage}
              imageSource={props.images.imageSource}
              compact
            />
          </Loading>
        </Field>
        <SwitchField
          label="Fail image uploads"
          checked={props.uploadFails}
          onCheckedChange={props.onUploadFails}
        />
        <FileInput
          label={internal() ? 'Note attachments' : 'Reply attachments'}
          files={draft().files}
          onFilesChange={(files) => updateDraft({ files })}
          multiple
        />
        <SelectField
          label="Status on send"
          choices={statusChoices}
          value={draft().status ?? 'keep'}
          onValueChange={(value) =>
            updateDraft({
              status: ticketStatuses.find((status) => status === value),
            })
          }
        />
      </FormGrid>
    )
  }

  return (
    <IssueRecordLayout
      header={
        <RecordHeader
          number={props.ticket.id}
          title={
            <InlineText
              label="Title"
              title
              value={props.ticket.subject}
              save={(subject) => {
                props.onChange({ subject: subject.trim() })
                return { ok: true }
              }}
            />
          }
        >
          <ActionPalette
            label="Issue commands"
            groups={ticketActionGroups(props.onChange)}
            menuItems={[
              ...(props.onPage
                ? [{ label: 'Open page', run: props.onPage }]
                : []),
              { label: 'View activity', run: props.onActivity },
            ]}
          />
        </RecordHeader>
      }
      properties={<TicketSummary {...props} />}
    >
      <InlineText
        label="Description"
        markdown
        value={
          props.changes?.description ??
          (props.original ? defaultDescription(props.original) : '')
        }
        imageSource={props.images.imageSource}
        draftImages={(setText) => ({
          imageSource: props.images.imageSource,
          onImageUpload: (file, upload) =>
            props.images.send(props.ticket.id, file, upload, setText),
        })}
        save={(description) => {
          props.onChange({}, () => ({ description }))
          return { ok: true }
        }}
      />
      <InlineText
        label="Acceptance criteria"
        markdown
        value={
          props.changes?.acceptance ??
          (props.original ? defaultAcceptance(props.original) : '')
        }
        save={(acceptance) => {
          props.onChange({}, () => ({ acceptance }))
          return { ok: true }
        }}
      />
      <Show when={!closed() || images().length || attachments().length}>
        <RecordSection
          label="Attachments"
          action={
            <Show when={!closed()}>
              <RecordAdd
                label="Add attachment"
                onClick={() => setUploading((value) => !value)}
              />
            </Show>
          }
        >
          <Show when={images().length || attachments().length}>
            <RecordList label="Ticket attachments">
              <For each={images()}>
                {(item) => (
                  <RecordRow
                    state={item.state}
                    link={
                      <Show
                        when={props.images.downloadUrl(item.id)}
                        fallback={
                          <span class="ui-truncate" title={item.file.name}>
                            {item.file.name}
                          </span>
                        }
                      >
                        {(url) => (
                          <ButtonLink
                            href={url()}
                            download={item.file.name}
                            variant="ghost"
                          >
                            <span class="ui-truncate">{item.file.name}</span>
                          </ButtonLink>
                        )}
                      </Show>
                    }
                    status={
                      item.state === 'error' ? (
                        <Badge tone="error" title={item.message}>
                          {item.message}
                        </Badge>
                      ) : item.state === 'uploading' ? (
                        <Badge>Uploading</Badge>
                      ) : undefined
                    }
                    remove={
                      <Show when={!closed() && item.state === 'done'}>
                        <RecordRemove
                          label={`Remove ${item.file.name}`}
                          description="This removes the image from the issue."
                          onConfirm={() => props.images.remove(item.id)}
                        />
                      </Show>
                    }
                  />
                )}
              </For>
              <For each={attachments()}>
                {(file) => (
                  <RecordRow
                    link={<TicketFileDetails file={file} />}
                    remove={
                      <Show when={!closed()}>
                        <RecordRemove
                          label={`Remove ${file.name}`}
                          description="This removes the file from the issue."
                          onConfirm={() =>
                            props.onChange({}, () => ({
                              removedAttachments: [file.id],
                            }))
                          }
                        />
                      </Show>
                    }
                  />
                )}
              </For>
            </RecordList>
          </Show>
          <Show when={!closed() && uploading()}>
            <FormGrid
              footer={
                <>
                  <Button
                    disabled={!uploadFiles().length}
                    onClick={() => {
                      props.onChange({}, (time) => ({
                        attachments: describeFiles(uploadFiles(), time, true),
                      }))
                      setUploadFiles([])
                      setUploading(false)
                      setNotice('Internal attachments added.')
                    }}
                  >
                    Add internal attachments
                  </Button>
                  <Button
                    onClick={() => {
                      setUploadFiles([])
                      setUploading(false)
                    }}
                  >
                    Cancel
                  </Button>
                </>
              }
            >
              <FileInput
                label="Internal attachments"
                files={uploadFiles()}
                onFilesChange={setUploadFiles}
                multiple
              />
            </FormGrid>
          </Show>
        </RecordSection>
      </Show>
      <Show when={!closed() || conversation().length || notes().length}>
        <RecordSection
          label="Comments"
          action={
            <Show when={!closed()}>
              <RecordAdd
                label="Add comment"
                onClick={() => setWriting((value) => !value)}
              />
            </Show>
          }
        >
          <Show when={conversation().length}>
            <ActivityList
              items={conversation().map(
                ({ author, channel, time, text, files }, index) => ({
                  actor: `${author} · ${channel}`,
                  time: formatTime(time),
                  dateTime: time,
                  text: (
                    <Entry
                      target={`message-${index}`}
                      label="Comment"
                      text={props.changes?.messageEdits?.[index] ?? text}
                      files={files}
                    />
                  ),
                  tone: author === props.ticket.contact ? 'neutral' : 'success',
                }),
              )}
            />
          </Show>
          <Show when={notes().length}>
            <h4>Internal notes</h4>
            <ActivityList
              items={notes().map(({ author, time, text, files }, index) => ({
                actor: author,
                time: formatTime(time),
                dateTime: time,
                text: (
                  <Entry
                    target={`note-${index}`}
                    label="Note"
                    text={props.changes?.noteEdits?.[index] ?? text}
                    files={files}
                  />
                ),
                tone: 'warning',
              }))}
            />
          </Show>
          <Show when={!closed() && writing()}>
            <ReplyComposer />
          </Show>
          <Show when={notice()}>
            <InlineAlert tone="success" announce="polite">
              {notice()}
            </InlineAlert>
          </Show>
        </RecordSection>
      </Show>
      <Show when={initial().logs.length}>
        <CollapsibleSection title="Logs">
          <BlockTable
            layout="short"
            table={logTable}
            title="Ticket logs"
            minWidth="34rem"
            columnWidths={{
              time: '9rem',
              level: '6rem',
              source: '8rem',
            }}
            controls={{
              filtering: false,
              search: false,
              sorting: false,
            }}
            extraFilters={
              <SelectField
                label="Log level"
                choices={logChoices}
                value={logLevel()}
                onValueChange={setLogLevel}
              />
            }
            filtersActive={logLevel() !== 'All levels'}
            onClearFilters={() => setLogLevel('All levels')}
            filterMode="live"
            pageSizes={false}
            footerEnabled={false}
            emptyResults={() => (
              <EmptyState>No log entries match this level.</EmptyState>
            )}
            renderCell={(cell) => {
              const value = blockCellText(cell.getValue())
              if (cell.column.id === 'time')
                return <BlockDate value={value} time />
              if (cell.column.id === 'level')
                return <BlockStatus value={value} />
              return value
            }}
          />
        </CollapsibleSection>
      </Show>
      <Show when={feedback()}>
        <CollapsibleSection title="Feedback">
          <FormGrid>
            <Show when={feedback()}>
              {(entry) => (
                <>
                  <Meter label="Rating" value={entry().rating} max={5} />
                  <SummaryList
                    items={[
                      { label: 'Comment', value: entry().comment },
                      {
                        label: 'Received',
                        value: <BlockDate value={entry().date} />,
                      },
                    ]}
                  />
                </>
              )}
            </Show>
          </FormGrid>
        </CollapsibleSection>
      </Show>
    </IssueRecordLayout>
  )
}
