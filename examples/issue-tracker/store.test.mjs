import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRoot, flush } from 'solid-js'
import { createTracker, issueDefaults } from './store.ts'

test('tracker commands see earlier accepted commands before Solid publishes', () => {
  createRoot((dispose) => {
    try {
      const store = createTracker()
      const [
        epic,
        opening,
        adjustment,
        schema,
        implementation,
        verification,
        ,
        milestone,
      ] = store.issues()
      const document = store.documents()[1]

      assert.equal(
        store.editIssue(opening.id, opening.revision, { parent: adjustment.id })
          .ok,
        true,
      )
      assert.deepEqual(
        store.editIssue(adjustment.id, adjustment.revision, {
          parent: opening.id,
        }),
        { ok: false, message: 'This parent would create a hierarchy cycle.' },
      )

      const opened = store.open({ ...issueDefaults(), title: 'New issue' })
      assert.equal(opened.ok, true)
      assert.equal(store.move(adjustment.id, opening.id, 'before').ok, true)

      assert.equal(store.addBlocker(schema.id, epic.id).ok, true)
      assert.deepEqual(store.addBlocker(schema.id, epic.id), {
        ok: false,
        message: 'This dependency already exists.',
      })
      assert.equal(store.addBlocker(implementation.id, milestone.id).ok, true)
      assert.equal(store.addBlocker(verification.id, milestone.id).ok, true)

      assert.equal(store.linkDocument(epic.id, document.id).ok, true)
      assert.deepEqual(store.linkDocument(epic.id, document.id), {
        ok: false,
        message: 'This document is already linked.',
      })

      flush()
      assert.deepEqual(
        store.ancestors(opening.id).map(({ id }) => id),
        [epic.id, adjustment.id],
      )
      const rows = store.list({ includeClosed: true }, 'manual')
      assert.equal(rows.length, 9)
      assert.deepEqual(
        new Set(rows.map(({ id }) => id)),
        new Set(store.issues().map(({ id }) => id)),
      )
      assert.deepEqual(
        rows.map(({ position }) => position),
        [1, 2, 3, 4, 5, 6, 7, 8, 9],
      )
      assert.deepEqual(
        rows.slice(1, 3).map(({ id }) => id),
        [adjustment.id, opening.id],
      )
      assert.equal(rows.at(-1).id, opened.value.id)
      assert.deepEqual(
        store.blockers(epic.id).map(({ id }) => id),
        [schema.id],
      )
      assert.deepEqual(
        store.blockers(milestone.id).map(({ id }) => id),
        [adjustment.id, opening.id, implementation.id, verification.id],
      )
      assert.equal(
        rows.find(({ id }) => id === milestone.id).blockerProgress,
        'Ready Feature 1 · Ready Task 2 · Review Feature 1',
      )
      assert.equal(
        store.documentsFor(epic.id).filter(({ id }) => id === document.id)
          .length,
        1,
      )
    } finally {
      dispose()
    }
  })
})

test('milestone edits use dependency validation and apply with the issue in one write', () => {
  createRoot((dispose) => {
    try {
      const store = createTracker()
      const [epic, opening, , , , , , milestone] = store.issues()
      assert.equal(store.addBlocker(milestone.id, epic.id).ok, true)
      assert.deepEqual(
        store.editIssue(epic.id, epic.revision, { title: 'Rejected draft' }, [
          milestone.id,
        ]),
        { ok: false, message: 'This dependency would create a cycle.' },
      )
      flush()
      assert.equal(store.issue(epic.id), epic)
      const edited = store.editIssue(
        opening.id,
        opening.revision,
        { title: 'New title' },
        [],
      )
      assert.ok(edited.ok)
      flush()
      assert.equal(store.issue(opening.id).title, 'New title')
      assert.ok(
        !store.blocked(opening.id).some(({ id }) => id === milestone.id),
      )
      const created = store.open(
        { ...issueDefaults(), title: 'New milestone task' },
        [milestone.id],
      )
      assert.ok(created.ok)
      flush()
      assert.ok(
        store.blocked(created.value.id).some(({ id }) => id === milestone.id),
      )
    } finally {
      dispose()
    }
  })
})

test('history captures accepted changes with the current person and leaves refused changes out', () => {
  createRoot((dispose) => {
    try {
      const store = createTracker()
      const [epic, opening, , schema, , , , milestone] = store.issues()
      const [document] = store.documents()
      const baseline = store.history().length
      store.setCurrentUser('jordan')
      const created = store.open(
        {
          ...issueDefaults(),
          title: 'History example',
          parent: epic.id,
          assignee: 'alex',
        },
        [milestone.id],
      )
      assert.ok(created.ok)
      const { id, revision } = created.value
      assert.deepEqual(store.editIssue(id, revision, { status: 'ready' }), {
        ok: false,
        message: 'This status requires a description and acceptance criteria.',
      })
      const edited = store.editIssue(
        id,
        revision,
        {
          status: 'ready',
          description: 'Record each change.',
          acceptance: 'One row per field.',
          priority: 'high',
          assignee: 'sam',
          parent: opening.id,
        },
        [],
      )
      assert.ok(edited.ok)
      assert.equal(store.editIssue(id, revision, { title: 'Stale' }).ok, false)
      assert.equal(
        store.editIssue(id, edited.value.revision, { priority: 'high' }).ok,
        true,
      )
      assert.equal(store.addBlocker(schema.id, id).ok, true)
      assert.equal(store.addBlocker(schema.id, id).ok, false)
      store.removeBlocker(schema.id, id)
      store.removeBlocker(schema.id, id)
      assert.equal(store.linkDocument(id, document.id).ok, true)
      store.unlinkDocument(id, document.id)
      const file = store.attach(id, new File(['content'], 'notes.txt'))
      assert.equal(store.detach(file.id), true)
      const draft = store.attach('draft', new File(['image'], 'draft.png'))
      const discarded = store.attach(
        'discard',
        new File(['image'], 'discard.png'),
      )
      store.transferFiles('draft', id)
      store.discardFiles('discard')
      assert.ok(store.saveComment(id, 'A comment').ok)
      assert.equal(store.move(id, epic.id, 'before').ok, true)
      flush()
      assert.equal(store.issue(id).createdBy, 'jordan')
      assert.equal(store.issue(id).updatedBy, 'jordan')
      const added = store.history().slice(0, store.history().length - baseline)
      assert.ok(
        added.every(
          ({ time, person }) =>
            Number.isFinite(Date.parse(time)) && person === 'jordan',
        ),
      )
      assert.equal(new Set(added.map(({ id }) => id)).size, added.length)
      assert.deepEqual(
        added
          .filter((row) => row.issue === id)
          .reverse()
          .map(({ field, oldValue, newValue }) => [field, oldValue, newValue]),
        [
          ['Created', '', 'History example'],
          ['Assignee', '', 'Alex Chen'],
          ['Parent', '', 'ISS000001 · Inventory operations'],
          ['Milestone', '', 'ISS000008 · Inventory MVP'],
          ['Description', '', 'Record each change.'],
          ['Acceptance criteria', '', 'One row per field.'],
          ['Status', 'Backlog', 'Ready'],
          ['Priority', 'Normal', 'High'],
          ['Assignee', 'Alex Chen', 'Sam Rivera'],
          [
            'Parent',
            'ISS000001 · Inventory operations',
            'ISS000002 · Open inventory',
          ],
          ['Milestone', 'ISS000008 · Inventory MVP', ''],
          ['Blocked by', '', 'ISS000004 · Establish schema and seeds'],
          ['Blocked by', 'ISS000004 · Establish schema and seeds', ''],
          ['Linked document', '', document.title],
          ['Linked document', document.title, ''],
          ['Attachment', '', 'notes.txt'],
          ['Attachment', 'notes.txt', ''],
          ['Attachment', '', 'draft.png'],
          ['Comment', '', 'A comment'],
          ['Position', '9', '1'],
        ],
      )
      assert.equal(store.filesFor(id)[0].id, draft.id)
      assert.equal(store.detach(discarded.id), false)
      assert.equal(
        added.filter((row) => row.issue === schema.id && row.field === 'Blocks')
          .length,
        2,
      )
    } finally {
      dispose()
    }
  })
})
