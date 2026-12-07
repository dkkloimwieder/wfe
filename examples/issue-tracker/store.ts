import { createSignal, onCleanup } from 'solid-js'

export const statuses = {
  backlog: {
    label: 'Backlog',
    contentRequired: false,
    closed: false,
    completed: false,
  },
  ready: {
    label: 'Ready',
    contentRequired: true,
    closed: false,
    completed: false,
  },
  in_progress: {
    label: 'In progress',
    contentRequired: true,
    closed: false,
    completed: false,
  },
  review: {
    label: 'Review',
    contentRequired: true,
    closed: false,
    completed: false,
  },
  done: { label: 'Done', contentRequired: true, closed: true, completed: true },
  cancelled: {
    label: 'Cancelled',
    contentRequired: false,
    closed: true,
    completed: false,
  },
} as const
export const types = {
  epic: 'Epic',
  milestone: 'Milestone',
  feature: 'Feature',
  task: 'Task',
  bug: 'Bug',
} as const
export const priorities = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
  low: 'Low',
} as const
export type Status = keyof typeof statuses
export type IssueType = keyof typeof types
export type Priority = keyof typeof priorities
export const statusCodes = Object.keys(statuses) as Status[]
export const openStatuses = statusCodes.filter((code) => !statuses[code].closed)
const typeCodes = Object.keys(types) as IssueType[]
const priorityOrder = Object.keys(priorities) as Priority[]

export const people = [
  { id: 'alex', name: 'Alex Chen' },
  { id: 'jordan', name: 'Jordan Lee' },
  { id: 'sam', name: 'Sam Rivera' },
] as const
type Person = (typeof people)[number]
export const personName = (id: string) =>
  people.find((person) => person.id === id)?.name
export const dateFields = {
  scheduledStart: 'Scheduled start',
  scheduledEnd: 'Scheduled end',
  actualStart: 'Actual start',
  actualEnd: 'Actual end',
} as const
export type DateField = keyof typeof dateFields

export type IssueFields = Record<DateField, string> & {
  title: string
  type: IssueType
  priority: Priority
  description: string
  acceptance: string
  assignee: string
  parent: string
  app: string
}
type Stamps = {
  revision: number
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
}
export type Issue = IssueFields &
  Stamps & { id: string; number: string; status: Status }
export type DocumentFields = { title: string; body: string; archived: boolean }
export type TrackerDocument = DocumentFields & Stamps & { id: string }
type IssueComment = Stamps & { id: string; issue: string; body: string }
type Attachment = {
  id: string
  owner: string
  file: File
  url: string
  path: string
  state: 'done'
}
type Dependency = { blocker: string; blocked: string }
type DocumentLink = { issue: string; document: string }

export type Filters = {
  status?: string
  type?: string
  priority?: string
  assignee?: string
  app?: string
  unassigned?: boolean
  includeClosed?: boolean
  blocked?: boolean
  ready?: boolean
  noMilestone?: boolean
  createdBy?: string
  blocks?: string
  blockedBy?: string
}
export type Order = 'manual' | 'priority'
export type IssueRow = Issue & {
  position: number
  parentNumber: string
  openChildren: number
  doneChildren: number
  cancelledChildren: number
  unsatisfied: number
  blockerProgress: string
}
export type IssueChange = {
  id: string
  issue: string
  time: string
  person: string
  field: string
  oldValue: string
  newValue: string
}
type Change = Pick<IssueChange, 'issue' | 'field' | 'oldValue' | 'newValue'>
const change = (
  issue: string,
  field: string,
  oldValue: string,
  newValue: string,
): Change => ({ issue, field, oldValue, newValue })
const issueFields = {
  title: 'Title',
  description: 'Description',
  acceptance: 'Acceptance criteria',
  status: 'Status',
  type: 'Type',
  priority: 'Priority',
  assignee: 'Assignee',
  parent: 'Parent',
  app: 'App',
  ...dateFields,
} satisfies Record<keyof IssueFields | 'status', string>
const seedTime = '2026-12-05T14:00:00.000Z'
function stamps(
  now = new Date().toISOString(),
  person: string = people[0].id,
): Stamps {
  return {
    revision: 1,
    createdAt: now,
    updatedAt: now,
    createdBy: person,
    updatedBy: person,
  }
}
function updateStamps(record: Stamps, person: string) {
  return {
    revision: record.revision + 1,
    updatedAt: new Date().toISOString(),
    updatedBy: person,
  }
}
export function issueDefaults(parent?: Issue): IssueFields {
  return {
    title: '',
    type: 'task',
    priority: 'normal',
    description: '',
    acceptance: '',
    assignee: '',
    parent: parent?.id ?? '',
    app: parent?.app ?? '',
    scheduledStart: '',
    scheduledEnd: '',
    actualStart: '',
    actualEnd: '',
  }
}
const numberFor = (index: number) => 'ISS' + String(index).padStart(6, '0')
const seedId = (index: number) =>
  '019af000-0000-7000-8000-' + String(index).padStart(12, '0')
function seedIssue(
  index: number,
  fields: Pick<Issue, 'title' | 'status' | 'type'> & Partial<IssueFields>,
): Issue {
  return {
    ...issueDefaults(),
    ...stamps(seedTime),
    id: seedId(index),
    number: numberFor(index),
    app: 'inventory',
    ...fields,
  }
}
const seedIssues = [
  seedIssue(1, {
    title: 'Inventory operations',
    type: 'epic',
    status: 'in_progress',
    priority: 'high',
    assignee: 'alex',
    description:
      'The warehouse team needs one place to see how much stock a location holds.\n\nFollow each product from the first stock count through later adjustments and depletion. Keep the record and its history in sync.',
    acceptance:
      '- The app opens inventory and records adjustments.\n- Stock changes appear in the history.',
  }),
  seedIssue(2, {
    title: 'Open inventory',
    type: 'feature',
    status: 'review',
    parent: seedId(1),
    assignee: 'jordan',
    description:
      'A warehouse operator opens an inventory record when a location first receives a product.\n\nUse the existing product and location records. If that pair already holds inventory, keep the original record.',
    acceptance:
      '- Opening with valid master data creates one record.\n- A duplicate opening is refused.',
  }),
  seedIssue(3, {
    title: 'Adjust inventory',
    type: 'feature',
    status: 'ready',
    parent: seedId(1),
    assignee: 'sam',
    description:
      'Operators adjust stock when a count changes or an item leaves the warehouse.\n\nRecord the quantity and reason for each change. The current quantity determines when the inventory becomes depleted.',
    acceptance:
      '- Each accepted adjustment lists the reason and new quantity.\n- Zero stock marks inventory as depleted.',
  }),
  seedIssue(4, {
    title: 'Establish schema and seeds',
    type: 'task',
    status: 'in_progress',
    parent: seedId(1),
    priority: 'high',
    assignee: 'jordan',
    description:
      'The stock workflow needs records for inventory, products, and locations.\n\nSeed enough data to open stock at more than one location. Use those records in the opening and adjustment examples.',
    acceptance: '- The sample products and locations can open inventory.',
  }),
  seedIssue(5, {
    title: 'Implement adjustment',
    type: 'task',
    status: 'ready',
    parent: seedId(3),
    priority: 'high',
    description:
      'An adjustment changes the quantity on an existing inventory record.\n\nStore the reason and the resulting quantity with the adjustment so that staff can trace the change later.',
    acceptance:
      '- Accepted adjustments update quantity and create a history entry.\n- Negative stock is refused.',
  }),
  seedIssue(6, {
    title: 'Verify adjustment journey',
    type: 'task',
    status: 'ready',
    parent: seedId(3),
    assignee: 'alex',
    description:
      'Open a stock record with a positive quantity and then adjust it to zero.\n\nReview the final record and its history to make sure that both actions are visible.',
    acceptance:
      '- The record shows zero quantity and depleted status.\n- History shows the opening and each adjustment.',
  }),
  seedIssue(7, {
    title: 'Depleted inventory keeps the wrong status',
    type: 'bug',
    status: 'backlog',
    parent: seedId(3),
    priority: 'urgent',
    description:
      'An adjustment to zero leaves the inventory status active.\n\nThis makes an empty location look as if it still holds stock. Update the status when the new quantity is zero.',
    acceptance:
      'An adjustment to zero sets the status to Depleted and records the change in history.',
  }),
  seedIssue(8, {
    title: 'Inventory MVP',
    type: 'milestone',
    status: 'ready',
    priority: 'high',
    assignee: 'alex',
    scheduledEnd: '2026-12-15T14:00:00.000Z',
    description:
      'The first milestone covers the basic stock workflow for the warehouse team.\n\nIt includes opening a record, adjusting its quantity, and verifying the result and its history.',
    acceptance:
      '- Open inventory and Adjust inventory are accepted.\n- The adjustment journey covers depletion.',
  }),
]
const seedDocuments: TrackerDocument[] = [
  {
    id: seedId(101),
    title: 'Identity and master data',
    body: 'Use the product and location together to identify inventory.\n\nUse the existing product and location records when you open stock. This keeps each count tied to its source records.\n\n## Acceptance criteria\n\nEach product and location pair identifies one inventory record. Opening stock requires an existing product and location.',
  },
  {
    id: seedId(102),
    title: 'Inventory command contracts',
    body: 'Open creates the inventory record for one product and location.\n\nAdjust changes an existing record. It records the change, the reason, and the resulting quantity.\n\n## Acceptance criteria\n\nThe app records each accepted adjustment and refuses any change that takes the quantity below zero.',
  },
  {
    id: seedId(103),
    title: 'History and verification',
    body: 'The verification journey follows an inventory record from opening to depletion.\n\nStart with a positive quantity and adjust it to zero. Review the history after the adjustment.\n\n## Acceptance criteria\n\nThe inventory shows zero quantity and Depleted status. History shows both the opening and the adjustment.',
  },
].map((entry) => ({ ...entry, ...stamps(seedTime), archived: false }))

const contentRequired =
  'This status requires a description and acceptance criteria.'
const staleRevision = 'This record changed after you opened it.'
const byteLength = (value: string) => new TextEncoder().encode(value).length
const imageTypes = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
])
const filePath = '/issue-attachments/'
const isSame = <T extends object>(record: T, changes: Partial<T>) =>
  (Object.keys(changes) as (keyof T)[]).every((key) =>
    Object.is(record[key], changes[key]),
  )

type Result<T> =
  { ok: true; value: T } | { ok: false; message: string; stale?: true }
const success = <T>(value: T): Result<T> => ({ ok: true, value })
const refusal = (message: string): { ok: false; message: string } => ({
  ok: false,
  message,
})
const stale = () =>
  ({ ok: false, message: staleRevision, stale: true }) as const

function reached(start: string, next: (id: string) => readonly string[]) {
  const visited = new Set<string>()
  const pending = [start]
  for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
    if (visited.has(id)) continue
    visited.add(id)
    pending.push(...next(id))
  }
  return visited
}

export function createTracker() {
  let actor: Person = people[0]
  const [currentUser, publishUser] = createSignal<Person>(actor)
  const createStamps = () => stamps(undefined, actor.id)
  let changeSequence = seedIssues.length

  let committed = {
    issues: seedIssues,
    history: seedIssues
      .map((record, index): IssueChange => ({
        ...change(record.id, 'Created', '', record.title),
        id: String(index + 1),
        time: record.createdAt,
        person: record.createdBy,
      }))
      .reverse(),
    order: seedIssues.map(({ id }) => id),
    dependencies: [
      [4, 5],
      [5, 6],
      [7, 6],
      [2, 8],
      [3, 8],
    ].map(([blocker, blocked]) => ({
      blocker: seedId(blocker!),
      blocked: seedId(blocked!),
    })) satisfies Dependency[],
    documents: seedDocuments,
    documentLinks: [
      [1, 101],
      [2, 101],
      [3, 102],
      [5, 102],
      [6, 103],
      [8, 103],
    ].map(([issue, document]) => ({
      issue: seedId(issue!),
      document: seedId(document!),
    })) satisfies DocumentLink[],
    files: [] as Attachment[],
    comments: [
      {
        ...stamps(seedTime),
        id: seedId(201),
        issue: seedId(7),
        body: 'The defect appeared during review of the depletion journey.',
        createdBy: 'sam',
        updatedBy: 'sam',
      },
    ] satisfies IssueComment[],
  }
  type Snapshot = typeof committed
  const [snapshot, publish] = createSignal(committed)
  function commit(changes: Partial<Snapshot>, entries: readonly Change[] = []) {
    const time = new Date().toISOString()
    const history = entries.length
      ? [
          ...entries
            .map((entry): IssueChange => ({
              ...entry,
              time,
              person: actor.id,
              id: String(++changeSequence),
            }))
            .reverse(),
          ...committed.history,
        ]
      : committed.history
    // Solid publishes on its own schedule. The next command sees this write now.
    committed = { ...committed, ...changes, history }
    publish(committed)
  }
  const objectUrls = new Set<string>()
  onCleanup(() => {
    for (const url of objectUrls) URL.revokeObjectURL(url)
  })
  let sequence = seedIssues.length
  const issue = (state: Snapshot, id: string) =>
    state.issues.find((item) => item.id === id)
  const document = (state: Snapshot, id: string) =>
    state.documents.find((item) => item.id === id)
  const children = (state: Snapshot, id: string) =>
    state.order
      .map((entry) => issue(state, entry)!)
      .filter((item) => item.parent === id)
  function connected(
    state: Snapshot,
    id: string,
    from: keyof Dependency,
    to: keyof Dependency,
  ) {
    const ids = new Set(
      state.dependencies
        .filter((edge) => edge[from] === id)
        .map((edge) => edge[to]),
    )
    return state.order
      .filter((entry) => ids.has(entry))
      .map((entry) => issue(state, entry)!)
  }
  const blockers = (state: Snapshot, id: string) =>
    connected(state, id, 'blocked', 'blocker')
  const blocked = (state: Snapshot, id: string) =>
    connected(state, id, 'blocker', 'blocked')
  function ancestors(state: Snapshot, id: string) {
    const path: Issue[] = []
    const seen = new Set([id])
    for (
      let parent = issue(state, issue(state, id)?.parent ?? '');
      parent && !seen.has(parent.id);
      parent = issue(state, parent.parent)
    ) {
      seen.add(parent.id)
      path.unshift(parent)
    }
    return path
  }
  function validateParent(id: string, parent: string): string | undefined {
    if (!parent) return undefined
    const record = issue(committed, parent)
    if (!record) return 'Choose an existing parent.'
    const path = [...ancestors(committed, parent), record]
    if (path.some((item) => item.id === id))
      return 'This parent would create a hierarchy cycle.'
    const height = (id: string): number =>
      1 +
      Math.max(0, ...children(committed, id).map((child) => height(child.id)))
    if (path.length + height(id) > 16)
      return 'The hierarchy cannot exceed 16 levels.'
    return undefined
  }
  function validateFields(
    fields: IssueFields,
    status: Status,
  ): string | undefined {
    if (!fields.title.trim() || byteLength(fields.title) > 512)
      return 'Enter an issue title of up to 512 bytes.'
    if (
      statuses[status].contentRequired &&
      (!fields.description.trim() || !fields.acceptance.trim())
    )
      return contentRequired
    if (
      byteLength(fields.description) > 65536 ||
      byteLength(fields.acceptance) > 65536
    )
      return 'Description and acceptance criteria each have a 64 KiB limit.'
    if (
      fields.app &&
      (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.app) || fields.app.length > 40)
    )
      return 'Use up to 40 lowercase letters and digits for the app name. Separate words with single hyphens.'
    if (fields.assignee && !personName(fields.assignee))
      return 'Choose an existing assignee.'
    for (const [start, end] of [
      [fields.scheduledStart, fields.scheduledEnd],
      [fields.actualStart, fields.actualEnd],
    ] as const) {
      if (
        [start, end].some(
          (value) => value && !Number.isFinite(Date.parse(value)),
        )
      )
        return 'Enter valid dates and times.'
      if (start && end && Date.parse(end) < Date.parse(start))
        return 'An end date cannot be before its start date.'
    }
    return undefined
  }
  function createsDependencyCycle(
    dependencies: readonly Dependency[],
    blocker: string,
    target: string,
  ) {
    return reached(target, (id) =>
      dependencies
        .filter((edge) => edge.blocker === id)
        .map((edge) => edge.blocked),
    ).has(blocker)
  }
  function milestoneChanges(id: string, ids: readonly string[]) {
    const dependencies = committed.dependencies.filter(
      (edge) =>
        edge.blocker !== id ||
        issue(committed, edge.blocked)?.type !== 'milestone' ||
        ids.includes(edge.blocked),
    )
    let changed = dependencies.length !== committed.dependencies.length
    for (const target of new Set(ids)) {
      if (target === id || issue(committed, target)?.type !== 'milestone')
        return refusal('Choose another issue of type Milestone.')
      if (
        dependencies.some(
          (edge) => edge.blocker === id && edge.blocked === target,
        )
      )
        continue
      if (createsDependencyCycle(dependencies, id, target))
        return refusal('This dependency would create a cycle.')
      dependencies.push({ blocker: id, blocked: target })
      changed = true
    }
    return success(changed ? dependencies : undefined)
  }
  const issueName = (id: string) => {
    const record = issue(committed, id)
    return record ? `${record.number} · ${record.title}` : id
  }
  function dependencyHistory(
    blocker: string,
    target: string,
    added: boolean,
    blockerName = issueName(blocker),
  ) {
    const milestone = issue(committed, target)?.type === 'milestone'
    const entry = (id: string, field: string, related: string) =>
      change(id, field, added ? '' : related, added ? related : '')
    return [
      entry(blocker, milestone ? 'Milestone' : 'Blocks', issueName(target)),
      entry(target, 'Blocked by', blockerName),
    ]
  }
  function milestoneHistory(
    id: string,
    next: readonly Dependency[] | undefined,
    name?: string,
  ) {
    if (!next) return []
    const previous = committed.dependencies
    return [
      ...previous
        .filter((edge) => edge.blocker === id && !next.includes(edge))
        .flatMap((edge) => dependencyHistory(id, edge.blocked, false)),
      ...next
        .filter((edge) => edge.blocker === id && !previous.includes(edge))
        .flatMap((edge) => dependencyHistory(id, edge.blocked, true, name)),
    ]
  }
  function issueHistory(previous: Issue, next: Issue) {
    const display = (key: keyof typeof issueFields, record: Issue) => {
      switch (key) {
        case 'status':
          return statuses[record.status].label
        case 'type':
          return types[record.type]
        case 'priority':
          return priorities[record.priority]
        case 'assignee':
          return personName(record.assignee) ?? ''
        case 'parent':
          return issueName(record.parent)
        default:
          return record[key]
      }
    }
    return (Object.keys(issueFields) as (keyof typeof issueFields)[])
      .filter((key) => previous[key] !== next[key])
      .map((key) =>
        change(
          next.id,
          issueFields[key],
          display(key, previous),
          display(key, next),
        ),
      )
  }
  function attachmentHistory(owner: string, name: string, added: boolean) {
    const ids = issue(committed, owner)
      ? [owner]
      : committed.documentLinks
          .filter((link) => link.document === owner)
          .map((link) => link.issue)
    return ids.map((id) =>
      change(id, 'Attachment', added ? '' : name, added ? name : ''),
    )
  }
  function open(fields: IssueFields, milestones: readonly string[] = []) {
    const id = crypto.randomUUID()
    const message =
      validateFields(fields, 'backlog') ?? validateParent(id, fields.parent)
    if (message) return refusal(message)
    const dependencies = milestoneChanges(id, milestones)
    if (!dependencies.ok) return dependencies
    const record: Issue = {
      ...fields,
      ...createStamps(),
      id,
      number: numberFor(++sequence),
      status: 'backlog',
    }
    commit(
      {
        issues: [...committed.issues, record],
        order: [...committed.order, id],
        ...(dependencies.value && { dependencies: dependencies.value }),
      },
      [
        change(id, 'Created', '', record.title),
        ...issueHistory({ ...record, ...issueDefaults() }, record).filter(
          ({ field }) => field !== 'Title',
        ),
        ...milestoneHistory(
          id,
          dependencies.value,
          `${record.number} · ${record.title}`,
        ),
      ],
    )
    return success(record)
  }
  function editIssue(
    id: string,
    revision: number,
    patch: Partial<IssueFields> & { status?: Status },
    milestones?: readonly string[],
  ) {
    const previous = issue(committed, id)
    if (!previous) return refusal('The issue could not be found.')
    if (previous.revision !== revision) return stale()
    const next = { ...previous, ...patch }
    const message =
      validateFields(next, next.status) ??
      (next.parent !== previous.parent
        ? validateParent(id, next.parent)
        : undefined)
    if (message) return refusal(message)
    const dependencies = milestones && milestoneChanges(id, milestones)
    if (dependencies && !dependencies.ok) return dependencies
    if (isSame(previous, patch) && !dependencies?.value)
      return success(previous)
    const record = { ...next, ...updateStamps(previous, actor.id) }
    commit(
      {
        issues: committed.issues.map((item) =>
          item.id === id ? record : item,
        ),
        ...(dependencies?.value && { dependencies: dependencies.value }),
      },
      [
        ...issueHistory(previous, record),
        ...milestoneHistory(id, dependencies?.value),
      ],
    )
    return success(record)
  }
  function move(id: string, target: string, side: 'before' | 'after') {
    if (id === target)
      return refusal('Choose another issue as the move target.')
    const previous = committed.order
    if (!previous.includes(id) || !previous.includes(target))
      return refusal('The issue or move target could not be found.')
    const next = previous.filter((key) => key !== id)
    next.splice(next.indexOf(target) + Number(side === 'after'), 0, id)
    if (next.some((key, index) => key !== previous[index]))
      commit({ order: next }, [
        change(
          id,
          'Position',
          String(previous.indexOf(id) + 1),
          String(next.indexOf(id) + 1),
        ),
      ])
    return success(undefined)
  }
  function addBlocker(blocker: string, target: string) {
    if (!issue(committed, blocker) || !issue(committed, target))
      return refusal('Choose an existing issue.')
    if (blocker === target) return refusal('An issue cannot block itself.')
    const edges = committed.dependencies
    if (
      edges.some((edge) => edge.blocker === blocker && edge.blocked === target)
    )
      return refusal('This dependency already exists.')
    if (createsDependencyCycle(edges, blocker, target))
      return refusal('This dependency would create a cycle.')
    commit(
      { dependencies: [...edges, { blocker, blocked: target }] },
      dependencyHistory(blocker, target, true),
    )
    return success(undefined)
  }
  function saveDocument(
    fields: DocumentFields,
    expected?: Pick<TrackerDocument, 'id' | 'revision'>,
  ) {
    const previous = expected && document(committed, expected.id)
    if (expected && !previous)
      return refusal('The document could not be found.')
    if (previous && previous.revision !== expected?.revision) return stale()
    if (!fields.title.trim() || byteLength(fields.title) > 512)
      return refusal('Enter a document title of up to 512 bytes.')
    if (byteLength(fields.body) > 131072)
      return refusal('The document body has a 128 KiB limit.')
    if (previous && isSame(previous, fields)) return success(previous)
    const record = previous
      ? { ...previous, ...fields, ...updateStamps(previous, actor.id) }
      : { ...fields, ...createStamps(), id: crypto.randomUUID() }
    commit(
      {
        documents: previous
          ? committed.documents.map((item) =>
              item.id === previous.id ? record : item,
            )
          : [...committed.documents, record],
      },
      previous
        ? committed.documentLinks
            .filter((link) => link.document === record.id)
            .flatMap(({ issue }) =>
              [
                change(issue, 'Document title', previous.title, record.title),
                change(issue, 'Document body', previous.body, record.body),
                change(
                  issue,
                  'Document state',
                  previous.archived ? 'Archived' : 'Active',
                  record.archived ? 'Archived' : 'Active',
                ),
              ].filter(({ oldValue, newValue }) => oldValue !== newValue),
            )
        : [],
    )
    return success(record)
  }
  function linkDocument(issueId: string, documentId: string) {
    if (!issue(committed, issueId) || !document(committed, documentId))
      return refusal('Choose an existing issue and document.')
    if (
      committed.documentLinks.some(
        (link) => link.issue === issueId && link.document === documentId,
      )
    )
      return refusal('This document is already linked.')
    commit(
      {
        documentLinks: [
          ...committed.documentLinks,
          { issue: issueId, document: documentId },
        ],
      },
      [
        change(
          issueId,
          'Linked document',
          '',
          document(committed, documentId)!.title,
        ),
      ],
    )
    return success(undefined)
  }
  function saveComment(
    issueId: string,
    body: string,
    expected?: Pick<IssueComment, 'id' | 'revision'>,
  ) {
    if (!issue(committed, issueId))
      return refusal('The issue could not be found.')
    const previous =
      expected &&
      committed.comments.find(
        ({ id, issue }) => id === expected.id && issue === issueId,
      )
    if (expected && !previous) return refusal('The comment could not be found.')
    if (previous && previous.revision !== expected?.revision) return stale()
    if (!body.trim() || byteLength(body) > 16384)
      return refusal('Enter a comment of up to 16 KiB.')
    if (previous?.body === body) return success(previous)
    const record = previous
      ? { ...previous, body, ...updateStamps(previous, actor.id) }
      : { ...createStamps(), id: crypto.randomUUID(), issue: issueId, body }
    commit(
      {
        comments: previous
          ? committed.comments.map((item) =>
              item.id === previous.id ? record : item,
            )
          : [...committed.comments, record],
      },
      [change(issueId, 'Comment', previous?.body ?? '', body)],
    )
    return success(record)
  }
  function attach(owner: string, file: File) {
    const url = URL.createObjectURL(file)
    objectUrls.add(url)
    const id = crypto.randomUUID()
    const entry: Attachment = {
      id,
      owner,
      file,
      url,
      path: filePath + id,
      state: 'done',
    }
    commit(
      { files: [...committed.files, entry] },
      attachmentHistory(owner, file.name, true),
    )
    return entry
  }
  function detach(id: string) {
    const file = committed.files.find((item) => item.id === id)
    if (!file) return false
    commit(
      { files: committed.files.filter((item) => item.id !== id) },
      attachmentHistory(file.owner, file.file.name, false),
    )
    objectUrls.delete(file.url)
    URL.revokeObjectURL(file.url)
    return true
  }
  function transferFiles(draft: string, owner: string) {
    const files = committed.files.filter((file) => file.owner === draft)
    if (!files.length || draft === owner) return
    commit(
      {
        files: committed.files.map((file) =>
          file.owner === draft ? { ...file, owner } : file,
        ),
      },
      files.flatMap(({ file }) => [
        ...attachmentHistory(draft, file.name, false),
        ...attachmentHistory(owner, file.name, true),
      ]),
    )
  }
  function discardFiles(draft: string) {
    for (const file of committed.files) {
      if (file.owner === draft) detach(file.id)
    }
  }
  function imageSource(
    path: string,
    owners: readonly string[],
  ): string | undefined {
    if (!path.startsWith(filePath)) return undefined
    const file = snapshot().files.find(
      (item) => item.path === path && owners.includes(item.owner),
    )
    return file && imageTypes.has(file.file.type) ? file.url : undefined
  }
  function list(filters: Filters, sort: Order, search = ''): IssueRow[] {
    const state = snapshot()
    const query = search.trim().toLowerCase()
    const rows = state.order.flatMap((id, index): IssueRow[] => {
      const record = issue(state, id)!
      if (
        (!filters.includeClosed && statuses[record.status].closed) ||
        (filters.status && record.status !== filters.status) ||
        (filters.type && record.type !== filters.type) ||
        (filters.priority && record.priority !== filters.priority) ||
        (filters.assignee && record.assignee !== filters.assignee) ||
        (filters.app && record.app !== filters.app) ||
        (filters.createdBy && record.createdBy !== filters.createdBy) ||
        (filters.noMilestone &&
          blocked(state, id).some(({ type }) => type === 'milestone')) ||
        (filters.unassigned && record.assignee) ||
        (filters.blocks &&
          !blocked(state, id).some((item) => item.id === filters.blocks)) ||
        (filters.blockedBy &&
          !blockers(state, id).some((item) => item.id === filters.blockedBy)) ||
        (query &&
          !record.title.toLowerCase().includes(query) &&
          !record.number.toLowerCase().includes(query))
      )
        return []
      const childRows = children(state, id)
      const prerequisites = blockers(state, id)
      const pending = prerequisites.filter(
        (item) => !statuses[item.status].completed,
      ).length
      if (
        (filters.blocked && !pending) ||
        (filters.ready &&
          (record.status !== 'ready' || childRows.length || pending))
      )
        return []
      const progress =
        record.type === 'milestone'
          ? statusCodes.flatMap((status) =>
              typeCodes.flatMap((type) => {
                const count = prerequisites.filter(
                  (item) => item.status === status && item.type === type,
                ).length
                return count
                  ? [`${statuses[status].label} ${types[type]} ${count}`]
                  : []
              }),
            )
          : []
      return [
        {
          ...record,
          position: index + 1,
          parentNumber: issue(state, record.parent)?.number ?? '',
          openChildren: childRows.filter(
            (item) => !statuses[item.status].closed,
          ).length,
          doneChildren: childRows.filter(
            (item) => statuses[item.status].completed,
          ).length,
          cancelledChildren: childRows.filter(
            (item) => item.status === 'cancelled',
          ).length,
          unsatisfied: pending,
          blockerProgress: progress.join(' · '),
        },
      ]
    })
    return sort === 'priority'
      ? rows.sort(
          (first, second) =>
            priorityOrder.indexOf(first.priority) -
              priorityOrder.indexOf(second.priority) ||
            first.position - second.position,
        )
      : rows
  }
  return {
    currentUser,
    setCurrentUser: (id: string) => {
      const person = people.find((person) => person.id === id)
      if (!person) return
      actor = person
      publishUser(person)
    },
    history: () => snapshot().history,
    issues: () => snapshot().issues,
    issue: (id: string) => issue(snapshot(), id),
    open,
    editIssue,
    move,
    list,
    children: (id: string) => children(snapshot(), id),
    ancestors: (id: string) => ancestors(snapshot(), id),
    blockers: (id: string) => blockers(snapshot(), id),
    blocked: (id: string) => blocked(snapshot(), id),
    addBlocker,
    removeBlocker: (blocker: string, target: string) => {
      const dependencies = committed.dependencies.filter(
        (edge) => edge.blocker !== blocker || edge.blocked !== target,
      )
      if (dependencies.length === committed.dependencies.length) return
      commit({ dependencies }, dependencyHistory(blocker, target, false))
    },
    documents: () => snapshot().documents,
    document: (id: string) => document(snapshot(), id),
    saveDocument,
    linkDocument,
    unlinkDocument: (id: string, documentId: string) => {
      const documentLinks = committed.documentLinks.filter(
        (link) => link.issue !== id || link.document !== documentId,
      )
      if (documentLinks.length === committed.documentLinks.length) return
      commit({ documentLinks }, [
        change(
          id,
          'Linked document',
          document(committed, documentId)!.title,
          '',
        ),
      ])
    },
    documentsFor: (id: string) => {
      const state = snapshot()
      return state.documentLinks
        .filter((link) => link.issue === id)
        .map((link) => document(state, link.document)!)
    },
    issuesFor: (id: string) => {
      const state = snapshot()
      return state.documentLinks
        .filter((link) => link.document === id)
        .map((link) => issue(state, link.issue)!)
    },
    commentsFor: (id: string) =>
      snapshot().comments.filter((item) => item.issue === id),
    saveComment,
    attach,
    detach,
    transferFiles,
    discardFiles,
    imageSource,
    filesFor: (id: string) =>
      snapshot().files.filter((item) => item.owner === id),
  }
}
export type Tracker = ReturnType<typeof createTracker>
