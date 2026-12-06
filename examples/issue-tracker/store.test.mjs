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
