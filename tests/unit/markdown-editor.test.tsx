import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { expect, test, vi } from 'vitest'
import {
  Field,
  HelpText,
  Label,
} from '../../packages/components/src/components/NativeFields'
import { LocaleProvider } from '@wfe/components/locale'
import { MarkdownEditor } from '@wfe/components/markdown-editor'
import type { MarkdownEditorHandle } from '@wfe/components/markdown-editor'
import {
  cleanClipboardHtml,
  clipboardTransaction,
} from '../../packages/components/src/markdown-editor/rich-clipboard'
import { createRichState } from '../../packages/components/src/markdown-editor/rich-state'
import { openRich } from '../../packages/components/src/markdown-editor/rich-source'
import { resolveUrl } from '../../packages/components/src/markdown/urls'
// Preload the client module so this case observes the mounted controls.
import '../../packages/components/src/markdown-editor/EditorSurface'

test('cleans pasted content, applies the viewer URL policy, and limits rich inputs', () => {
  const unsafe = [
    'javascript:alert(1)',
    'java%73cript:alert(1)',
    'data:text/html,danger',
    '//example.test/image',
    'https://user:pass@example.test',
    '/a%250a',
    'not-a-scheme：loaded',
    'https://example.test/%7f',
    '/bad%foo',
  ]
  for (const url of unsafe) expect(resolveUrl(url), url).toBeUndefined()
  expect(
    resolveUrl('../ok', { baseUrl: 'https://example.test/a/b' })?.href,
  ).toBe('https://example.test/ok')
  expect(resolveUrl('mailto:writer@example.test')?.kind).toBe('mail')
  const fragment = cleanClipboardHtml(
    '<p id="outside" style="color:red">A <em>note</em> <a href="javascript:alert(1)">bad</a> ' +
      '<a href="/safe" target="_blank" onclick="alert(1)">good</a><img src="/request">' +
      '<script>active</script><svg><a href="/foreign">foreign</a></svg></p>',
    document,
  )!
  expect(fragment.textContent).toBe('A note bad good')
  expect(fragment.querySelectorAll('a[href]')).toHaveLength(1)
  expect(fragment.querySelector('a[href]')?.getAttribute('href')).toBe('/safe')
  expect(
    fragment.querySelector(
      '[id], [style], [onclick], [target], img, script, svg',
    ),
  ).toBeNull()
  expect(
    cleanClipboardHtml('<a href="/reject">label</a>', document, {
      allowLink: () => false,
    })?.querySelector('a[href]'),
  ).toBeNull()
  const { state } = createRichState('', () => false)
  expect(
    clipboardTransaction(state, { html: 'x'.repeat(262145) }, document),
  ).toBeNull()
  expect(
    clipboardTransaction(state, { html: '<strong>bold</strong>' }, document)
      ?.doc.firstChild?.firstChild?.marks[0]?.type.name,
  ).toBe('strong')
  expect(
    clipboardTransaction(
      state,
      { text: '**literal**', literal: true },
      document,
    )?.doc.textContent,
  ).toBe('**literal**')
  expect(openRich('x'.repeat(16385)).limit).toBe('line')
})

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

test('reports a marked draft across modes until the application discards it', async () => {
  const original = '| A |\n| - |\n| x |'
  const [value, setValue] = createSignal(original)
  const onDraftChange = vi.fn()
  let handle: MarkdownEditorHandle | undefined
  const { container } = render(() => (
    <MarkdownEditor
      label="Draft"
      value={value()}
      onValueChange={(next) => {
        setValue(next)
      }}
      onDraftChange={onDraftChange}
      controlsRef={(controls) => {
        handle = controls
      }}
    />
  ))
  await screen.findByRole('columnheader', { name: 'A' })
  const edit = screen.getByRole('textbox', { name: 'Draft' })
  fireEvent.keyDown(edit, { key: 'Enter', shiftKey: true })
  flush()
  expect(container.querySelector('[data-markdown-unsaved]')).not.toBeNull()
  expect(onDraftChange.mock.calls).toEqual([
    [{ marked: true, pendingUploads: 0, failedUploads: 0 }],
  ])
  expect(value()).toBe(original)
  fireEvent.click(screen.getByRole('button', { name: 'Markdown' }))
  setValue(original + '\n\nAn outside update.')
  flush()
  expect(
    screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Draft' }).value,
  ).toBe(value())
  expect(onDraftChange.mock.calls).toEqual([
    [{ marked: true, pendingUploads: 0, failedUploads: 0 }],
  ])
  handle?.discardMarked()
  flush()
  expect(onDraftChange.mock.calls).toEqual([
    [{ marked: true, pendingUploads: 0, failedUploads: 0 }],
    [{ marked: false, pendingUploads: 0, failedUploads: 0 }],
  ])
  expect(container.querySelector('[data-markdown-unsaved]')).toBeNull()
  expect(value()).toBe(original + '\n\nAn outside update.')
})
