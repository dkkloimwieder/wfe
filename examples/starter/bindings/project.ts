import type { CreateCatalog } from '../Preview'

const createProjectCatalog: CreateCatalog = (report) => ({
  fieldTypes: ['text', 'number', 'select', 'switch'],
  sources: {
    projectDraft: {
      fields: {
        name: { type: 'text', value: '' },
        seats: { type: 'number', value: 1 },
        plan: { type: 'select', value: 'team' },
        active: { type: 'switch', value: false },
      },
      validate: (values) =>
        typeof values.name === 'string' && values.name.trim()
          ? {}
          : { fields: { name: 'Enter a project name.' } },
    },
  },
  actions: {
    saveProject: {
      kind: 'submit',
      run(values) {
        report(`Saved ${String(values.name)}.`)
        return { ok: true }
      },
    },
    resetProject: {
      kind: 'action',
      run(_, { reset }) {
        reset()
        report('Draft reset.')
      },
    },
  },
})

export default createProjectCatalog
