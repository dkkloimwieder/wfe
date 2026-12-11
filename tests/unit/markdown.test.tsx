import { render, fireEvent, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { expect, test, vi } from 'vitest'
import { MarkdownView } from '@wfe/components/markdown'
import {
  Field,
  HelpText,
  Label,
} from '../../packages/components/src/components/NativeFields'
import { LocaleProvider } from '@wfe/components/locale'
import {
  MarkdownEditor,
  type MarkdownEditorHandle,
} from '@wfe/components/markdown-editor'
import '../../packages/components/src/markdown-editor/EditorSurface'

test('MarkdownView reports a task edit and renders the accepted text', () => {
  const source = '- [ ] Nested'
  const [value, setValue] = createSignal(source)
  const change = vi.fn((next: string) => {
    setValue(next)
  })
  const h = render(() => (
    <MarkdownView value={value()} onValueChange={change} />
  ))
  const task = h.getByRole<HTMLInputElement>('checkbox', { name: 'Nested' })
  task.click()
  flush()
  expect(change).toHaveBeenCalledExactlyOnceWith('- [x] Nested', {
    origin: 'task',
    offset: source.indexOf('[ ]') + 1,
    checked: true,
  })
  expect(task.checked).toBe(true)
})

test('MarkdownView displays raw HTML as text and honors link restrictions', () => {
  const h = render(() => (
    <MarkdownView
      value={'<img src="/pixel">\n\n[Private](/private) [Open](/open)'}
      allowLink={({ href }) => href !== '/private'}
    />
  ))
  expect(h.container.querySelector('img')).toBeNull()
  expect(h.queryByRole('link', { name: 'Private' })).toBeNull()
  expect(h.getByRole('link', { name: 'Open' }).getAttribute('href')).toBe(
    '/open',
  )
})

// Preload the client module so this case observes the mounted controls.

test('uses field labels, accepted form text, native reset, and one rich view per editor', async () => {
  const [value, setValue] = createSignal('Accepted\r\n\r\n- [ ] Review')
  const reload = vi.fn()
  const draft = vi.fn()
  let handle: MarkdownEditorHandle | undefined
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  try {
    const result = render(() => (
      <LocaleProvider
        markdownEditorMessages={{ toolbar: 'Compose', task: 'Check item' }}
      >
        <form aria-label="Notes">
          <Field invalid>
            <Label>Notes</Label>
            <HelpText>Keep this brief.</HelpText>
            <MarkdownEditor
              name="notes"
              value={value()}
              onValueChange={(next) => {
                reload(next)
                if (next.startsWith('decline')) return false
                setValue(next)
                return undefined
              }}
              controlsRef={(controls) => {
                handle = controls
              }}
              onDraftChange={draft}
            />
          </Field>
          <MarkdownEditor
            name="other"
            label="Other"
            defaultValue="Initial"
            defaultMode="markdown"
          />
          <button type="reset">Reset</button>
        </form>
      </LocaleProvider>
    ))
    await screen.findByRole('checkbox', { name: 'Review' })
    const rich = screen.getByRole('textbox', { name: 'Notes' })
    expect(rich.getAttribute('aria-invalid')).toBe('true')
    expect(
      document.getElementById(rich.getAttribute('aria-describedby') ?? '')
        ?.textContent,
    ).toBe('Keep this brief.')
    expect(typeof handle?.focusMarked).toBe('function')
    expect(screen.getAllByRole('toolbar', { name: 'Compose' })).toHaveLength(2)
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Notes' })
    expect(new FormData(form).get('notes')).toBe('Accepted\r\n\r\n- [ ] Review')
    fireEvent.click(screen.getAllByRole('button', { name: 'Markdown' })[0]!)
    flush()
    const text = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: 'Notes',
    })
    fireEvent.input(text, { target: { value: 'decline this' } })
    expect(text.value).toBe('Accepted\n\n- [ ] Review')
    fireEvent.input(text, { target: { value: 'Now accepted' } })
    expect(new FormData(form).get('notes')).toBe('Now accepted')
    const other = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: 'Other',
    })
    fireEvent.input(other, { target: { value: 'Changed' } })
    expect(new FormData(form).get('other')).toBe('Changed')
    form.reset()
    flush()
    expect(new FormData(form).get('other')).toBe('Initial')
    expect(other.value).toBe('Initial')
    expect(text.value).toBe('Now accepted')
    expect(reload).toHaveBeenCalledTimes(2)
    expect(draft).not.toHaveBeenCalled()

    const selectionListeners = add.mock.calls.filter(
      ([name]) => name === 'selectionchange',
    )
    expect(selectionListeners).toHaveLength(2)
    result.unmount()
    flush()
    for (const [name, listener] of selectionListeners) {
      expect(
        remove.mock.calls.some(
          ([type, callback]) => type === name && callback === listener,
        ),
      ).toBe(true)
    }
    expect(result.container.querySelector('[contenteditable]')).toBeNull()
  } finally {
    add.mockRestore()
    remove.mockRestore()
  }
})
