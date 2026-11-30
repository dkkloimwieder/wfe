import { Button, FormActions } from '@wfe/components'
import { MarkdownView } from '@wfe/components/markdown'
import { createSignal } from 'solid-js'
import catDrawing from '../../shared/appearance/cat-drawing.svg?no-inline'
import type { GalleryState } from './catalog'

const sample =
  `# Release notes

Read the [review checklist](#review-checklist) before sending the update.

## Review checklist

- [x] Check the change summary
- [ ] Confirm the final wording

| Area | Status |
| :--- | ---: |
| Docs | **Ready** |
| Build | ~~Waiting~~ Passed |

> Keep a copy of the release summary.

` +
  '```sh\npnpm build\n```' +
  `

![A drawing of a cat](${catDrawing})

<aside>Raw HTML stays visible as text.</aside>
`

const recipe = '- [ ] Check the draft\n- [ ] Approve the release'

export function MarkdownExample(props: { state?: GalleryState }) {
  const [value, setValue] = createSignal(sample)
  const [draft, setDraft] = createSignal(recipe)
  const [result, setResult] = createSignal('')
  return (
    <div class="example-stack">
      <section class="example-stack" aria-label="Release notes sample">
        <MarkdownView
          value={value()}
          onValueChange={(next) => {
            setValue(next)
          }}
          allowImage={(src) => src === catDrawing}
          anchors
          headingOffset={1}
          disabled={props.state === 'disabled'}
          readonly={props.state === 'readonly'}
          invalid={props.state === 'invalid'}
        />
      </section>
      <section class="example-stack" aria-labelledby="markdown-checklist-title">
        <h3 id="markdown-checklist-title">Checklist approval</h3>
        <form
          class="example-stack"
          onReset={() => {
            setDraft(recipe)
            setResult('')
          }}
        >
          <MarkdownView
            value={draft()}
            onValueChange={(next, change) => {
              if (change.offset === recipe.lastIndexOf('[ ]') + 1) {
                setResult('The release needs a reviewer.')
                return false
              }
              setDraft(next)
              setResult('The draft checklist changed.')
              return undefined
            }}
          />
          <FormActions>
            <Button type="reset">Reset checklist</Button>
          </FormActions>
          <output aria-label="Checklist result">{result()}</output>
        </form>
      </section>
      <section class="example-stack" aria-labelledby="markdown-readonly-title">
        <h3 id="markdown-readonly-title">Read-only checklist</h3>
        <MarkdownView value="- [x] Archive the release notes" />
      </section>
    </div>
  )
}
