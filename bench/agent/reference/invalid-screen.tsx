import { For } from 'solid-js'
import { InlineAlert } from '@wfe/components/display'
import { ScreenView } from '@wfe/generator/screen'
import type {
  ScreenBindingCatalog,
  ScreenDocument,
} from '@wfe/generator/screen'

const document = {
  version: 1,
  id: 'project',
  form: {
    source: 'project',
    fields: [{ name: 'name', type: 'text', label: 'Project name' }],
    actions: [{ name: 'save', label: 'Save project', binding: 'saveMissing' }],
  },
} as const satisfies ScreenDocument

const catalog = {
  fieldTypes: ['text'],
  sources: { project: { fields: { name: { type: 'text', value: '' } } } },
} satisfies ScreenBindingCatalog

export default function InvalidScreen() {
  return (
    <ScreenView
      document={document}
      catalog={catalog}
      fallback={(props) => (
        <InlineAlert tone="error" announce="assertive">
          This screen could not be displayed.
          <ul>
            <For each={props.errors}>
              {(error) => (
                <li>
                  {error.path} [{error.code}]
                </li>
              )}
            </For>
          </ul>
        </InlineAlert>
      )}
    />
  )
}
