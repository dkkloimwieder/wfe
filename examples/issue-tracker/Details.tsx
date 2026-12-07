import { createSignal, For, Show, untrack } from 'solid-js'
import {
  Badge,
  Button,
  ButtonLink,
  DateTimePicker,
  DropdownMenu,
  Field,
  FileInput,
  FormGrid,
  Input,
  Label,
  SummaryList,
} from '@wfe/components'
import { ActivityList } from '@wfe/components/layout'
import {
  Picker,
  TrackerBadge,
  priorityChoices,
  statusChoices,
  typeChoices,
  useDraftImages,
} from './controls'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { RecordLink } from '../shared/issue-workflow/RecordTable'
import type { RecordAction } from '../shared/issue-workflow/RecordTable'
import {
  Markdown,
  MarkdownInput,
  Refusal,
} from '../shared/issue-workflow/TextControls'
import {
  assigneeChoices,
  issueActionGroups,
  issueChoice,
  issueLabel,
  milestoneChoices,
  milestonesFor,
  noChoice,
} from './issueActions'
import { dateFields, personName, statuses } from './store'
import type {
  DateField,
  Issue,
  IssueType,
  Priority,
  Status,
  Tracker,
  TrackerDocument,
} from './store'
import {
  ActionPalette,
  InlineText,
  IssueRecordLayout,
  PropertyPicker,
  RecordAdd,
  RecordEdit,
  RecordHeader,
  RecordLayout,
  RecordList,
  RecordMenu,
  RecordProperties,
  RecordRemove,
  RecordRow,
  TextProperty,
} from '../shared/issue-workflow/Workflow'

type IssueProps = { store: Tracker; issue: Issue }
const attributeDateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function DateProperty(props: IssueProps & { field: DateField }) {
  const [message, setMessage] = createSignal('')
  return (
    <>
      <DateTimePicker
        label={dateFields[props.field]}
        value={props.issue[props.field] || undefined}
        triggerText={
          props.issue[props.field]
            ? attributeDateFormat.format(new Date(props.issue[props.field]))
            : 'Not set'
        }
        timeZone="browser"
        timeView="clock"
        onValueChange={(value) => {
          const result = props.store.editIssue(
            props.issue.id,
            props.issue.revision,
            {
              [props.field]: value ?? '',
            },
          )
          setMessage(result.ok ? '' : result.message)
        }}
      />
      <Refusal message={message()} />
    </>
  )
}

function MilestoneProperty(props: IssueProps) {
  const choices = () => milestoneChoices(props.store, props.issue.id)
  const selected = () => milestonesFor(props.store, props.issue.id)
  const [message, setMessage] = createSignal('')
  return (
    <>
      <DropdownMenu>
        <DropdownMenu.Trigger
          class="record-value-trigger"
          variant="ghost"
          data-ui-text="value"
          aria-label="Milestone"
          aria-description={
            selected().map(issueLabel).join(', ') || 'No milestone'
          }
        >
          {selected().map(issueLabel).join(', ') || 'No milestone'}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <For
              each={choices()}
              fallback={
                <DropdownMenu.Item disabled>No milestones</DropdownMenu.Item>
              }
            >
              {({ value, label }) => (
                <DropdownMenu.CheckboxItem
                  checked={selected().some(({ id }) => id === value)}
                  onChange={(checked) => {
                    const ids = selected().map(({ id }) => id)
                    const result = props.store.editIssue(
                      props.issue.id,
                      props.issue.revision,
                      {},
                      checked
                        ? [...ids, value]
                        : ids.filter((id) => id !== value),
                    )
                    setMessage(result.ok ? '' : result.message)
                  }}
                >
                  <DropdownMenu.ItemIndicator>
                    <span aria-hidden="true">✓</span>
                  </DropdownMenu.ItemIndicator>
                  {label}
                </DropdownMenu.CheckboxItem>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu>
      <Refusal message={message()} />
    </>
  )
}

function IssueProperties(props: IssueProps) {
  const edit = (patch: Parameters<Tracker['editIssue']>[2]) =>
    props.store.editIssue(props.issue.id, props.issue.revision, patch)
  return (
    <SummaryList
      items={[
        {
          label: 'Status',
          value: (
            <PropertyPicker
              label="Status"
              choices={statusChoices}
              value={props.issue.status}
              display={<TrackerBadge kind="status" code={props.issue.status} />}
              save={(status) => edit({ status: status as Status })}
            />
          ),
        },
        {
          label: 'Assignee',
          value: (
            <PropertyPicker
              label="Assignee"
              choices={assigneeChoices}
              value={props.issue.assignee}
              save={(assignee) => edit({ assignee })}
            />
          ),
        },
        {
          label: 'Priority',
          value: (
            <PropertyPicker
              label="Priority"
              choices={priorityChoices}
              value={props.issue.priority}
              display={
                <TrackerBadge kind="priority" code={props.issue.priority} />
              }
              save={(priority) => edit({ priority: priority as Priority })}
            />
          ),
        },
        {
          label: 'Type',
          value: (
            <PropertyPicker
              label="Type"
              choices={typeChoices}
              value={props.issue.type}
              save={(type) => edit({ type: type as IssueType })}
            />
          ),
        },
        { label: 'Milestone', value: <MilestoneProperty {...props} /> },
        {
          label: 'Parent',
          value: (
            <PropertyPicker
              label="Parent"
              choices={[
                noChoice('No parent'),
                ...props.store
                  .issues()
                  .filter(({ id }) => id !== props.issue.id)
                  .map(issueChoice),
              ]}
              value={props.issue.parent}
              save={(parent) => edit({ parent })}
            />
          ),
        },
        ...Object.entries(dateFields).map(([key, label]) => ({
          label,
          value: <DateProperty {...props} field={key as DateField} />,
        })),
        {
          label: 'App',
          value: (
            <TextProperty
              label="App"
              value={props.issue.app}
              save={(app) => edit({ app })}
            />
          ),
        },
      ]}
    />
  )
}

export function IssueDetail(
  props: IssueProps & {
    onIssue: RecordAction
    onDocument: RecordAction
    onChild: (id: string) => void
    onDependencyView: (
      section: 'issues' | 'board',
      filter: 'blocks' | 'blockedBy',
      id: string,
    ) => void
    onActivity: (id: string) => void
    onPage?: () => void
  },
) {
  const id = () => props.issue.id
  const [message, setMessage] = createSignal('')
  const imageSource = (path: string) => props.store.imageSource(path, [id()])
  const edit = (patch: Parameters<Tracker['editIssue']>[2]) =>
    props.store.editIssue(id(), props.issue.revision, patch)
  return (
    <IssueRecordLayout
      header={
        <RecordHeader
          number={props.issue.number}
          title={
            <InlineText
              label="Title"
              title
              value={props.issue.title}
              save={(title) => edit({ title })}
            />
          }
        >
          <ActionPalette
            label="Issue commands"
            groups={issueActionGroups(props.store, [id()], setMessage)}
            menuItems={[
              ...(props.onPage
                ? [{ label: 'Open page', run: props.onPage }]
                : []),
              { label: 'View activity', run: () => props.onActivity(id()) },
            ]}
          />
        </RecordHeader>
      }
      properties={<IssueProperties store={props.store} issue={props.issue} />}
    >
      <Refusal message={message()} />
      <InlineText
        label="Description"
        markdown
        value={props.issue.description}
        imageSource={imageSource}
        draftImages={() => {
          const images = useDraftImages(props.store, () => [id()])
          return { ...images, save: () => images.save(id()) }
        }}
        save={(description) => edit({ description })}
      />
      <InlineText
        label="Acceptance criteria"
        markdown
        value={props.issue.acceptance}
        imageSource={imageSource}
        draftImages={() => {
          const images = useDraftImages(props.store, () => [id()])
          return { ...images, save: () => images.save(id()) }
        }}
        save={(acceptance) => edit({ acceptance })}
      />
      <section aria-label="Sub-issues">
        <div class="record-section-heading">
          <h3>Sub-issues</h3>
          <RecordAdd
            label="Add sub-issue"
            onClick={() => props.onChild(id())}
          />
        </div>
        <Show
          when={
            statuses[props.issue.status].closed &&
            props.store
              .children(id())
              .some(({ status }) => !statuses[status].closed)
          }
        >
          <Badge tone="warning">
            This closed issue still has open children.
          </Badge>
        </Show>
        <Show when={props.store.children(id()).length}>
          <RecordList label="Sub-issues">
            <For each={props.store.children(id())}>
              {(child) => (
                <RecordRow
                  link={
                    <RecordLink
                      path="issues"
                      id={child.id}
                      label={child.title}
                      text={issueLabel(child)}
                      onOpen={props.onIssue}
                    />
                  }
                  status={<TrackerBadge kind="status" code={child.status} />}
                  assignee={personName(child.assignee) ?? 'Unassigned'}
                  remove={
                    <RecordRemove
                      label={`Remove sub-issue ${child.title}`}
                      description="The issue will stay in the tracker without this parent."
                      onConfirm={() => {
                        const result = props.store.editIssue(
                          child.id,
                          child.revision,
                          { parent: '' },
                        )
                        setMessage(result.ok ? '' : result.message)
                      }}
                    />
                  }
                />
              )}
            </For>
          </RecordList>
        </Show>
      </section>
      <Dependencies {...props} />
      <IssueAttachments
        store={props.store}
        id={id()}
        onDocument={props.onDocument}
      />
      <Comments store={props.store} id={id()} />
    </IssueRecordLayout>
  )
}

function Dependencies(
  props: IssueProps &
    Pick<Parameters<typeof IssueDetail>[0], 'onIssue' | 'onDependencyView'>,
) {
  const [direction, setDirection] = createSignal<'incoming' | 'outgoing'>()
  const [candidate, setCandidate] = createSignal('')
  const [message, setMessage] = createSignal('')
  const id = () => props.issue.id
  const groups = [
    {
      label: 'Blocked by',
      filter: 'blocks',
      entries: () => props.store.blockers(id()),
    },
    {
      label: 'Blocks',
      filter: 'blockedBy',
      entries: () => props.store.blocked(id()),
    },
  ] as const
  function close() {
    setDirection(undefined)
    setMessage('')
    setCandidate('')
  }
  return (
    <section aria-label="Dependencies">
      <div class="record-section-heading">
        <h3>Dependencies</h3>
        <RecordMenu
          label="Add dependency"
          icon="add"
          items={[
            { label: 'Add blocker', run: () => setDirection('incoming') },
            { label: 'Add blocked issue', run: () => setDirection('outgoing') },
          ]}
        />
      </div>
      <For each={groups}>
        {({ label, filter, entries }) => (
          <Show when={entries().length}>
            <section aria-label={label}>
              <div class="record-section-heading">
                <h4>{label}</h4>
                <RecordMenu
                  label={`${label} options`}
                  items={[
                    {
                      label: 'View in Issues',
                      run: () => props.onDependencyView('issues', filter, id()),
                    },
                    {
                      label: 'View on board',
                      run: () => props.onDependencyView('board', filter, id()),
                    },
                  ]}
                />
              </div>
              <RecordList label={label}>
                <For each={entries()}>
                  {(record) => (
                    <RecordRow
                      link={
                        <RecordLink
                          path="issues"
                          id={record.id}
                          label={record.title}
                          text={issueLabel(record)}
                          onOpen={props.onIssue}
                        />
                      }
                      status={
                        <>
                          <TrackerBadge kind="status" code={record.status} />
                          <Show
                            when={
                              filter === 'blocks' &&
                              statuses[record.status].completed
                            }
                          >
                            <Badge tone="success">Satisfied</Badge>
                          </Show>
                        </>
                      }
                      assignee={personName(record.assignee) ?? 'Unassigned'}
                      remove={
                        <RecordRemove
                          label={`Remove dependency for ${record.title}`}
                          description="The two issues will stay in the tracker. This removes the dependency between them."
                          onConfirm={() =>
                            filter === 'blocks'
                              ? props.store.removeBlocker(record.id, id())
                              : props.store.removeBlocker(id(), record.id)
                          }
                        />
                      }
                    />
                  )}
                </For>
              </RecordList>
            </section>
          </Show>
        )}
      </For>
      <Show when={direction()}>
        {(adding) => (
          <FormGrid
            as="form"
            onSubmit={(event) => {
              event.preventDefault()
              const result =
                adding() === 'incoming'
                  ? props.store.addBlocker(candidate(), id())
                  : props.store.addBlocker(id(), candidate())
              if (result.ok) close()
              else setMessage(result.message)
            }}
            footer={
              <>
                <Button type="submit" disabled={!candidate()}>
                  Add dependency
                </Button>
                <Button type="button" onClick={close}>
                  Cancel
                </Button>
              </>
            }
          >
            <Picker
              label={adding() === 'incoming' ? 'Blocker' : 'Blocked issue'}
              value={candidate()}
              choices={props.store
                .issues()
                .filter((issue) => issue.id !== id())
                .map(issueChoice)}
              onChange={setCandidate}
            />
            <Refusal message={message()} />
          </FormGrid>
        )}
      </Show>
    </section>
  )
}

function IssueAttachments(props: {
  store: Tracker
  id: string
  onDocument: RecordAction
}) {
  const [document, setDocument] = createSignal('')
  const [message, setMessage] = createSignal('')
  const [linking, setLinking] = createSignal(false)
  const [uploading, setUploading] = createSignal(false)
  const [selected, setSelected] = createSignal<File[]>([])
  const files = () => props.store.filesFor(props.id)
  const documents = () => props.store.documentsFor(props.id)
  return (
    <section aria-label="Attachments">
      <div class="record-section-heading">
        <h3>Attachments</h3>
        <RecordMenu
          label="Add attachment"
          icon="add"
          items={[
            {
              label: 'Link document',
              run: () => {
                setUploading(false)
                setLinking(true)
              },
            },
            {
              label: 'Upload',
              run: () => {
                setLinking(false)
                setUploading(true)
              },
            },
          ]}
        />
      </div>
      <Show when={documents().length || files().length}>
        <RecordList label="Issue attachments">
          <For each={documents()}>
            {(doc) => (
              <RecordRow
                link={
                  <RecordLink
                    path="documents"
                    id={doc.id}
                    label={doc.title}
                    text={doc.title}
                    onOpen={props.onDocument}
                  />
                }
                status={doc.archived ? <Badge>Archived</Badge> : undefined}
                remove={
                  <RecordRemove
                    label={`Unlink ${doc.title}`}
                    description="The document will stay in the tracker without this link."
                    action="Unlink"
                    onConfirm={() =>
                      props.store.unlinkDocument(props.id, doc.id)
                    }
                  />
                }
              />
            )}
          </For>
          <For each={files()}>
            {(entry) => (
              <RecordRow
                link={
                  <ButtonLink
                    href={entry.url}
                    download={entry.file.name}
                    variant="ghost"
                    aria-label={`Download ${entry.file.name}`}
                  >
                    {entry.file.name}
                  </ButtonLink>
                }
                remove={
                  <RecordRemove
                    label={`Remove ${entry.file.name}`}
                    description="This removes the file from the issue."
                    onConfirm={() => props.store.detach(entry.id)}
                  />
                }
              />
            )}
          </For>
        </RecordList>
      </Show>
      <For each={files()}>
        {(entry) => (
          <Show when={props.store.imageSource(entry.path, [props.id])}>
            <Field>
              <Label>Markdown for {entry.file.name}</Label>
              <Input readonly value={`![Attached image](${entry.path})`} />
            </Field>
          </Show>
        )}
      </For>
      <Show when={linking()}>
        <FormGrid
          as="form"
          onSubmit={(event) => {
            event.preventDefault()
            const result = props.store.linkDocument(props.id, document())
            setMessage(result.ok ? '' : result.message)
            if (result.ok) {
              setLinking(false)
              setDocument('')
            }
          }}
          footer={
            <>
              <Button type="submit" disabled={!document()}>
                Add document
              </Button>
              <Button type="button" onClick={() => setLinking(false)}>
                Cancel
              </Button>
            </>
          }
        >
          <Picker
            label="Document"
            value={document()}
            onChange={setDocument}
            choices={props.store
              .documents()
              .filter(({ archived }) => !archived)
              .map(({ id, title }) => ({ value: id, label: title }))}
          />
          <Refusal message={message()} />
        </FormGrid>
      </Show>
      <Show when={uploading()}>
        <FormGrid
          footer={
            <>
              <Button
                disabled={!selected().length}
                onClick={() => {
                  for (const file of selected())
                    props.store.attach(props.id, file)
                  setSelected([])
                  setUploading(false)
                }}
              >
                Attach files
              </Button>
              <Button
                onClick={() => {
                  setSelected([])
                  setUploading(false)
                }}
              >
                Cancel
              </Button>
            </>
          }
        >
          <FileInput
            label="Choose files"
            files={selected()}
            onFilesChange={setSelected}
            multiple
          />
        </FormGrid>
      </Show>
    </section>
  )
}

function Comments(props: { store: Tracker; id: string }) {
  const [target, setTarget] = createSignal<string>()
  const entries = () => props.store.commentsFor(props.id)
  const imageSource = (path: string) =>
    props.store.imageSource(path, [props.id])
  return (
    <section aria-label="Comments">
      <div class="record-section-heading">
        <h3>Comments</h3>
        <RecordAdd label="Add comment" onClick={() => setTarget('new')} />
      </div>
      <Show when={entries().length}>
        <ActivityList
          items={entries().map((entry) => ({
            dateTime: entry.createdAt,
            actor: personName(entry.createdBy) ?? entry.createdBy,
            time: formatDate(entry.createdAt),
            text: (
              <>
                <Markdown value={entry.body} imageSource={imageSource} />
                <Show when={entry.revision > 1}>
                  <p>
                    Edited by {personName(entry.updatedBy)} ·{' '}
                    {formatDate(entry.updatedAt)}
                  </p>
                </Show>
                <RecordEdit
                  label="Edit comment"
                  onClick={() => setTarget(entry.id)}
                />
              </>
            ),
          }))}
        />
      </Show>
      <Show when={target()} keyed>
        {(key) => {
          const previous = untrack(() => entries().find(({ id }) => id === key))
          const [body, setBody] = createSignal(previous?.body ?? '')
          const [valid, setValid] = createSignal(true)
          const [message, setMessage] = createSignal('')
          const images = useDraftImages(props.store, () => [props.id])
          return (
            <FormGrid
              as="form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!valid()) return
                const result = props.store.saveComment(
                  props.id,
                  body(),
                  previous,
                )
                if (!result.ok) {
                  setMessage(result.message)
                  return
                }
                images.save(props.id)
                setTarget(undefined)
              }}
              footer={
                <>
                  <Button type="submit" tone="primary" disabled={!valid()}>
                    {previous ? 'Save comment' : 'Post comment'}
                  </Button>
                  <Button type="button" onClick={() => setTarget(undefined)}>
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
              <Refusal message={message()} />
            </FormGrid>
          )
        }}
      </Show>
    </section>
  )
}

export function DocumentDetail(props: {
  store: Tracker
  document: TrackerDocument
  onIssue: RecordAction
  onPage?: () => void
}) {
  const linked = () => props.store.issuesFor(props.document.id)
  const owners = () => [props.document.id, ...linked().map(({ id }) => id)]
  const save = (patch: Partial<TrackerDocument>) => {
    const { title, body, archived } = { ...props.document, ...patch }
    return props.store.saveDocument({ title, body, archived }, props.document)
  }
  return (
    <RecordLayout>
      <RecordHeader
        number="Document"
        title={
          <InlineText
            label="Title"
            title
            value={props.document.title}
            save={(title) => save({ title })}
          />
        }
      >
        <Show when={props.onPage}>
          {(open) => (
            <RecordMenu
              label="More"
              items={[{ label: 'Open page', run: open() }]}
            />
          )}
        </Show>
      </RecordHeader>
      <RecordProperties>
        <SummaryList
          items={[
            {
              label: 'State',
              value: (
                <PropertyPicker
                  label="State"
                  value={props.document.archived ? 'archived' : 'active'}
                  choices={[
                    { value: 'active', label: 'Active' },
                    { value: 'archived', label: 'Archived' },
                  ]}
                  save={(state) => save({ archived: state === 'archived' })}
                />
              ),
            },
            { label: 'Updated', value: formatDate(props.document.updatedAt) },
          ]}
        />
      </RecordProperties>
      <InlineText
        label="Document body"
        markdown
        value={props.document.body}
        imageSource={(path) => props.store.imageSource(path, owners())}
        draftImages={() => {
          const images = useDraftImages(props.store, owners)
          return { ...images, save: () => images.save(props.document.id) }
        }}
        save={(body) => save({ body })}
      />
      <Show when={linked().length}>
        <section aria-label="Linked issues">
          <h3>Linked issues</h3>
          <For each={linked()}>
            {(issue) => (
              <RecordLink
                path="issues"
                id={issue.id}
                label={issue.title}
                text={issueLabel(issue)}
                onOpen={props.onIssue}
              />
            )}
          </For>
        </section>
      </Show>
    </RecordLayout>
  )
}
