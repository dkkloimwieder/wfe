import assert from 'node:assert/strict'

const text = (node) => node?.textContent?.trim().replaceAll(/\s+/g, ' ')
const find = (root, selector, label) => {
  const node = Array.from(root.querySelectorAll(selector)).find(
    (item) => text(item) === label,
  )
  assert.ok(node, `Expected ${selector} named "${label}"`)
  return node
}
const button = (root, label) => find(root, 'button', label)
const labeled = (root, label, selector) => {
  const node = Array.from(root.querySelectorAll(selector)).find((item) => {
    const ids = (item.getAttribute('aria-labelledby') ?? '').trim().split(/\s+/)
    const referenced = ids
      .map((id) => text(item.ownerDocument.getElementById(id)))
      .filter(Boolean)
      .join(' ')
    if (referenced) return referenced === label
    if (item.hasAttribute('aria-label'))
      return item.getAttribute('aria-label') === label
    return (
      Array.from(item.labels ?? [])
        .map(text)
        .join(' ') === label
    )
  })
  assert.ok(node, `Expected a labeled ${selector} for "${label}"`)
  return node
}
const output = (root, label, expected) => {
  assert.equal(text(labeled(root, label, 'output')), expected)
}

function edit(control, value, type = 'input') {
  const { Event } = control.ownerDocument.defaultView
  control.value = value
  control.dispatchEvent(new Event(type, { bubbles: true }))
}

export const behavior = {
  async 'draft-name'({ root, settle }) {
    const name = labeled(root, 'Project name', 'input')
    assert.equal(name.value, '')
    output(root, 'Saved name', '')
    edit(name, 'North')
    await settle()
    output(root, 'Saved name', '')
    button(root, 'Save draft').click()
    await settle()
    output(root, 'Saved name', 'North')
  },
  async 'reserved-name'({ root, settle }) {
    const name = labeled(root, 'Project name', 'input')
    assert.equal(name.value, 'North')
    edit(name, 'Reserved')
    await settle()
    assert.equal(name.value, 'North')
    output(root, 'Accepted name', 'North')
    edit(name, 'South')
    await settle()
    assert.equal(name.value, 'South')
    output(root, 'Accepted name', 'South')
  },
  async 'required-name'({ root, settle }) {
    const name = labeled(root, 'Project name', 'input')
    const submit = button(root, 'Save project')
    assert.equal(name.value, '')
    submit.click()
    await settle()
    assert.equal(name.getAttribute('aria-invalid'), 'true')
    assert.match(text(root), /Enter a project name\./)
    edit(name, 'North')
    await settle()
    submit.click()
    await settle()
    output(root, 'Saved project', 'North')
  },
  async 'billing-plan'({ root, settle }) {
    const plan = labeled(root, 'Billing plan', 'select')
    assert.equal(plan.value, 'team')
    assert.deepEqual(
      Array.from(plan.options, ({ value, label }) => [value, label]),
      [
        ['team', 'Team'],
        ['individual', 'Individual'],
      ],
    )
    output(root, 'Selected plan', 'Team')
    edit(plan, 'individual', 'change')
    await settle()
    output(root, 'Selected plan', 'Individual')
  },
  async 'active-project'({ root, settle }) {
    const active = labeled(root, 'Active', '[role="switch"]')
    assert.equal(active.checked, false)
    output(root, 'Project status', 'Inactive')
    active.click()
    await settle()
    assert.equal(active.checked, true)
    output(root, 'Project status', 'Active')
  },
  async 'project-notes'({ root, settle }) {
    const notes = labeled(root, 'Project notes', 'textarea')
    assert.equal(notes.value, '')
    output(root, 'Character count', '0')
    edit(notes, 'One\nTwo')
    await settle()
    output(root, 'Character count', '7')
  },
  'project-table'({ root }) {
    assert.match(text(root), /Projects/)
    const table = root.querySelector('table')
    assert.ok(table)
    const headers = Array.from(table.querySelectorAll('th'), text)
    for (const label of ['Project', 'Owner']) {
      assert.ok(
        headers.some((header) => header.startsWith(label)),
        `Missing column ${label}`,
      )
    }
    assert.deepEqual(
      Array.from(table.querySelectorAll('tbody tr'), (row) =>
        Array.from(row.querySelectorAll('td'), text),
      ),
      [
        ['North', 'Ada'],
        ['South', 'Lin'],
      ],
    )
  },
  'invalid-screen'({ root }) {
    const alert = root.querySelector('[role="alert"]')
    assert.ok(alert)
    assert.equal(alert.getAttribute('data-tone'), 'error')
    assert.match(text(alert), /This screen could not be displayed\./)
    assert.match(
      text(alert),
      /\/form\/actions\/0\/binding.*\bmissing_binding\b/,
    )
    assert.equal(root.querySelector('form'), null)
  },
  async 'custom-view'({ root, settle }) {
    const name = labeled(root, 'Project name', 'input')
    assert.equal(name.value, 'North')
    button(root, 'Show status').click()
    await settle()
    output(root, 'View status', 'Ready')
  },
  async 'project-tabs'({ root, settle }) {
    const list = root.querySelector(
      '[role="tablist"][aria-label="Project views"]',
    )
    assert.ok(list)
    const summary = find(list, '[role="tab"]', 'Summary')
    const activity = find(list, '[role="tab"]', 'Activity')
    assert.equal(summary.getAttribute('aria-selected'), 'true')
    find(root, '[role="tabpanel"]:not([hidden])', 'Project summary')
    activity.click()
    await settle()
    assert.equal(activity.getAttribute('aria-selected'), 'true')
    find(root, '[role="tabpanel"]:not([hidden])', 'Recent changes')
  },
}
