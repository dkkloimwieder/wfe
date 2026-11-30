const set = (field, args) => ({
  method: 'act',
  targetId: `form/project/field/${field}`,
  action: 'set',
  args,
})
const action = (name, action) => ({
  method: 'act',
  targetId: `form/project/action/${name}`,
  action,
})
const preview = action('preview', 'run')
const save = action('save', 'submit')
const batch = (...calls) => ({
  method: 'actBatch',
  steps: calls.map(({ targetId, action, args }, index) => ({
    id: String(index),
    targetId,
    action,
    args,
    dependsOn: index ? [String(index - 1)] : [],
  })),
})
const plans = {
  'rename-draft': set('name', 'North'),
  'activate-draft': set('active', true),
  'deactivate-draft': set('active', false),
  'preview-existing': preview,
  'preview-edited': batch(set('name', 'Inland'), preview),
  'save-existing': save,
  'save-edits': batch(set('name', 'Beacon'), set('active', true), save),
  'missing-name': save,
  'edit-two-fields': batch(set('name', 'Summit'), set('active', true)),
  'preview-and-save': batch(set('name', 'Orchard'), preview, save),
}

export default function oracle({ task, turn }) {
  return turn === 0 ? plans[task.id] : null
}
