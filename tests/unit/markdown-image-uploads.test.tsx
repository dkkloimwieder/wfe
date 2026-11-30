import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@solidjs/testing-library'
import { AttachmentList } from '@wfe/components'
import { LocaleProvider } from '@wfe/components/locale'
import { finishMarkdownImageUpload } from '@wfe/components/markdown'
import {
  MarkdownEditor,
  type MarkdownDraftState,
  type MarkdownImageUpload,
} from '@wfe/components/markdown-editor'
import { createSignal, flush, Show } from 'solid-js'
import { expect, onTestFinished, test, vi } from 'vitest'
import '../../packages/components/src/markdown-editor/EditorSurface'

function transfer(target: HTMLElement, type: 'paste' | 'drop', files: File[]) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(
    event,
    type === 'paste' ? 'clipboardData' : 'dataTransfer',
    {
      value: { files, types: ['Files'] },
    },
  )
  fireEvent(target, event)
  flush()
  return event.defaultPrevented
}

function choose(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  fireEvent.change(input)
  flush()
}

function image(name: string, contents = 'a') {
  return new File([contents], name, { type: 'image/png' })
}

const idle = { marked: false, pendingUploads: 0, failedUploads: 0 }

test('a restored marker needs Retry or Remove after its upload finishes', async () => {
  const [value, setValue] = createSignal('Draft ')
  const changes = vi.fn((next: string) => {
    setValue(next)
  })
  const drafts = vi.fn()
  const start = vi.fn<(file: File, upload: MarkdownImageUpload) => void>()
  const result = render(() => (
    <MarkdownEditor
      defaultMode="markdown"
      label="Draft"
      value={value()}
      onValueChange={changes}
      onDraftChange={drafts}
      onImageUpload={start}
    />
  ))
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'Draft',
  })
  editor.setSelectionRange(value().length, value().length)
  const picker =
    result.container.querySelector<HTMLInputElement>('input[type=file]')!
  choose(picker, [image('finished.png')])
  const marked = value()
  const [, upload] = start.mock.calls[0]!
  const url = '/files/finished.png?x=1&y=2'
  const settled = finishMarkdownImageUpload(marked, upload.id, url)
  flush(() => expect(upload.complete({ url })).toBe(true))
  expect(value()).toBe(settled)
  changes.mockClear()

  flush(() => setValue(marked))
  await Promise.resolve()
  expect(editor.value).toBe(marked)
  expect(changes).not.toHaveBeenCalled()
  expect(
    screen.getByText('The image uploaded. Retry to restore it in the draft.'),
  ).toBeTruthy()
  expect(drafts).toHaveBeenLastCalledWith({ ...idle, failedUploads: 1 })

  flush(() => setValue(settled))
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  expect(drafts).toHaveBeenLastCalledWith(idle)
  expect(changes).not.toHaveBeenCalled()

  fireEvent.input(editor, {
    target: { value: marked },
    inputType: 'insertFromPaste',
  })
  flush()
  expect(drafts).toHaveBeenLastCalledWith({ ...idle, failedUploads: 1 })
  changes.mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  flush()
  expect(changes).toHaveBeenCalledExactlyOnceWith(settled, { origin: 'upload' })
  expect(start).toHaveBeenCalledTimes(1)
  expect(drafts).toHaveBeenLastCalledWith(idle)

  flush(() => setValue(marked))
  fireEvent.click(screen.getByRole('button', { name: 'Remove image' }))
  flush()
  expect(value()).toBe('Draft ')
  expect(drafts).toHaveBeenLastCalledWith(idle)
})

test('visible pending uploads disable the mode buttons while the application can change mode', async () => {
  const [mode, setMode] = createSignal<'markdown' | 'rich'>('markdown')
  const uploads: MarkdownImageUpload[] = []
  const drafts = vi.fn()
  const retry = vi.fn<(upload: MarkdownImageUpload) => void>()
  const changeMode = vi.fn((next: 'markdown' | 'rich') => {
    setMode(next)
  })
  const result = render(() => (
    <MarkdownEditor
      label="Draft"
      mode={mode()}
      onModeChange={changeMode}
      onDraftChange={drafts}
      onImageUpload={(_, upload) => uploads.push(upload)}
    />
  ))
  const rich = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Rich text',
  })
  const markdown = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Markdown',
  })
  const picker =
    result.container.querySelector<HTMLInputElement>('input[type=file]')!
  expect(rich.disabled).toBe(false)
  choose(picker, [image('first.png'), image('second.png')])
  expect(rich.disabled).toBe(true)
  expect(markdown.disabled).toBe(true)
  expect(drafts).toHaveBeenLastCalledWith({ ...idle, pendingUploads: 2 })
  const description = rich.getAttribute('aria-describedby')!
  expect(document.getElementById(description)?.textContent).toBe(
    'Wait for image uploads to finish before switching modes.',
  )
  fireEvent.click(rich)
  expect(changeMode).not.toHaveBeenCalled()

  flush(() => setMode('rich'))
  await waitFor(() => expect(rich.getAttribute('aria-pressed')).toBe('true'))
  expect(markdown.disabled).toBe(true)
  flush(() => setMode('markdown'))
  const source = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'Draft',
  })
  const remaining = finishMarkdownImageUpload(
    source.value,
    uploads[1]!.id,
    null,
  )
  fireEvent.input(source, {
    target: { value: remaining },
    inputType: 'deleteContentForward',
  })
  flush()
  expect(rich.disabled).toBe(true)
  expect(drafts).toHaveBeenLastCalledWith({ ...idle, pendingUploads: 1 })

  flush(() => uploads[0]!.complete({ error: 'Upload failed.', retry }))
  expect(rich.disabled).toBe(false)
  expect(markdown.disabled).toBe(false)
  expect(rich.getAttribute('aria-describedby')).toBeNull()
  expect(drafts).toHaveBeenLastCalledWith({ ...idle, failedUploads: 1 })

  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  flush()
  expect(retry).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id: uploads[0]!.id }),
  )
  expect(rich.disabled).toBe(true)
  expect(markdown.disabled).toBe(true)
  expect(drafts).toHaveBeenLastCalledWith({ ...idle, pendingUploads: 1 })

  fireEvent.click(screen.getByRole('button', { name: 'Remove image' }))
  flush()
  expect(screen.queryByText('Uploading image')).toBeNull()
  expect(rich.disabled).toBe(false)
  expect(markdown.disabled).toBe(false)
  expect(drafts).toHaveBeenLastCalledWith(idle)
  fireEvent.click(rich)
  expect(changeMode).toHaveBeenCalledExactlyOnceWith('rich')
})

test.each(['markdown', 'rich'] as const)(
  'image upload completion preserves %s undo and redo',
  async (mode) => {
    if (mode === 'rich') {
      // jsdom omits range geometry, which ProseMirror uses after a paste.
      const geometry = {
        getClientRects: () => [],
        getBoundingClientRect: () => new DOMRect(),
      }
      for (const [method, value] of Object.entries(geometry)) {
        if (method in Range.prototype) continue
        Object.defineProperty(Range.prototype, method, {
          configurable: true,
          value,
        })
        onTestFinished(() => {
          Reflect.deleteProperty(Range.prototype, method)
        })
      }
    }
    const initial =
      'First\r\n\r\n*  Keep _this_ spelling\r\n\r\n~~~txt\r\nlast\r\n~~~\r\n'
    const [value, setValue] = createSignal(initial)
    const uploads: MarkdownImageUpload[] = []
    const changes: string[] = []
    const drafts = vi.fn()
    const result = render(() => (
      <MarkdownEditor
        defaultMode={mode}
        label="Draft"
        value={value()}
        onValueChange={(next) => {
          changes.push(next)
          setValue(next)
        }}
        onDraftChange={drafts}
        onImageUpload={(_, upload) => uploads.push(upload)}
      />
    ))
    const editor = await screen.findByRole('textbox', { name: 'Draft' })
    const picker =
      result.container.querySelector<HTMLInputElement>('input[type=file]')!
    const rich = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Rich text',
    })
    const markdown = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Markdown',
    })
    const history = (redo = false) => {
      fireEvent.keyDown(editor, { key: 'z', ctrlKey: true, shiftKey: redo })
      flush()
    }
    choose(picker, [image('first.png')])
    const marked = value()
    expect(marked).toContain('#wfe-upload-')
    if (editor instanceof HTMLTextAreaElement) {
      fireEvent.input(editor, {
        target: { value: editor.value.replace('First', 'Edited First') },
        inputType: 'insertText',
      })
    } else {
      fireEvent.paste(editor, {
        clipboardData: {
          getData: (type: string) => (type === 'text/plain' ? 'Edited ' : ''),
        },
      })
    }
    flush()
    const edited = value()
    expect(edited).toContain('Edited')
    const first = uploads[0]!
    const firstUrl = '/files/first.png?x=1&y=2'
    const settled = finishMarkdownImageUpload(marked, first.id, firstUrl)
    const settledEdit = finishMarkdownImageUpload(edited, first.id, firstUrl)
    const unchanged = initial.slice(initial.indexOf('\r\n'))
    expect(settledEdit.endsWith(unchanged)).toBe(true)
    flush(() => expect(first.complete({ url: firstUrl })).toBe(true))
    expect(value()).toBe(settledEdit)
    history()
    expect(value()).toBe(settled)
    history()
    expect(value()).toBe(initial)
    history(true)
    expect(value()).toBe(settled)
    history(true)
    expect(value()).toBe(settledEdit)

    choose(picker, [image('second.png')])
    const second = uploads[1]!
    const secondUrl = '/files/second.png'
    const secondResult = finishMarkdownImageUpload(
      value(),
      second.id,
      secondUrl,
    )
    expect(secondResult).toContain('![second.png]')
    history()
    expect(value()).toBe(settledEdit)
    expect(rich.disabled).toBe(false)
    expect(markdown.disabled).toBe(false)
    expect(drafts).toHaveBeenLastCalledWith(idle)
    history(true)
    expect(rich.disabled).toBe(true)
    expect(markdown.disabled).toBe(true)
    expect(drafts).toHaveBeenLastCalledWith({ ...idle, pendingUploads: 1 })
    history()
    expect(value()).toBe(settledEdit)
    changes.length = 0
    flush(() => expect(second.complete({ url: secondUrl })).toBe(false))
    expect(value()).toBe(settledEdit)
    history(true)
    expect(value()).toBe(secondResult)
    expect(changes).toEqual([secondResult])
    history()
    expect(value()).toBe(settledEdit)
  },
)

test('image upload anchors survive typing, undo, mode changes and outside edits', async () => {
  const [value, setValue] = createSignal('Before\n\nAfter')
  const [mode, setMode] = createSignal<'markdown' | 'rich'>('markdown')
  const pending: MarkdownImageUpload[] = []
  const drafts: MarkdownDraftState[] = []
  const accepted = [image('first.png'), image('second.png')]
  const files: File[] = []
  const result = render(() => (
    <LocaleProvider
      fileInputMessages={{
        typeError: 'Wrong image type.',
        sizeError: 'Too large.',
      }}
      markdownEditorMessages={{
        uploadingImage: 'Sending',
        retryImage: 'Try again',
      }}
    >
      <form aria-label="Draft">
        <MarkdownEditor
          mode={mode()}
          label="Draft text"
          name="text"
          value={value()}
          onValueChange={(next) => {
            setValue(next)
          }}
          onDraftChange={(draft) => drafts.push(draft)}
          imageAccept="image/png"
          imageMaxFileSize={2}
          onImageUpload={(file, upload) => {
            files.push(file)
            pending.push(upload)
          }}
        />
      </form>
    </LocaleProvider>
  ))
  const source = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'Draft text',
  })
  source.setSelectionRange(6, 6)
  transfer(source, 'paste', [
    ...accepted,
    new File(['x'], 'notes.txt', { type: 'text/plain' }),
    image('large.png', 'abc'),
  ])
  expect(files).toEqual(accepted)
  expect(screen.getByText(/Wrong image type/)).toBeTruthy()
  expect(screen.getByText(/Too large/)).toBeTruthy()
  expect(screen.getAllByText('Sending')).toHaveLength(2)
  expect(drafts.at(-1)).toEqual({ ...idle, pendingUploads: 2 })
  const form = screen.getByRole<HTMLFormElement>('form', { name: 'Draft' })
  const selected = value()
  expect(new FormData(form).get('text')).toBe(selected)
  expect(selected).toContain('[first.png](#wfe-upload-')
  expect(selected).not.toMatch(/!\[|(?:data|blob):/)
  fireEvent.input(source, {
    target: { value: 'Edit ' + selected },
    inputType: 'insertText',
  })
  expect(value()).toBe('Edit ' + selected)
  fireEvent.keyDown(source, { key: 'z', ctrlKey: true })
  expect(value()).toBe(selected)
  flush(() => setMode('rich'))
  await waitFor(() =>
    expect(result.container.querySelector('.ProseMirror')).toBeTruthy(),
  )
  flush(() => setValue('Outside\n\n' + value() + '\n\nTail'))
  expect(
    result.container.querySelectorAll('[data-slot="markdown-image-anchor"]'),
  ).toHaveLength(2)
  flush(() =>
    expect(pending[0]!.complete({ url: '/files/first.png' })).toBe(true),
  )
  expect(value()).toContain('Outside\n\nBefore![first.png](</files/first.png>)')
  expect(value()).toContain('\n\nAfter\n\nTail')

  let attempt: MarkdownImageUpload | undefined
  flush(() =>
    pending[1]!.complete({
      error: 'Store rejected this file.',
      retry: (next) => {
        attempt = next
      },
    }),
  )
  expect(screen.getByText('Store rejected this file.')).toBeTruthy()
  expect(drafts.at(-1)).toEqual({ ...idle, failedUploads: 1 })
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  flush()
  expect(attempt?.id).toBe(pending[1]?.id)
  expect(drafts.at(-1)).toEqual({ ...idle, pendingUploads: 1 })
  expect(pending[1]!.complete({ url: '/stale' })).toBe(false)
  flush(() =>
    expect(attempt!.complete({ url: 'data:image/png;base64,AA' })).toBe(false),
  )
  expect(
    screen.getByText('The upload returned an invalid image address.'),
  ).toBeTruthy()
  expect(value()).not.toContain('data:')
  fireEvent.click(screen.getByRole('button', { name: 'Remove image' }))
  expect(value()).not.toContain('second.png')
  expect(drafts.at(-1)).toEqual(idle)
})

test('a detached image upload can finish against the application draft and releases owned resources', () => {
  const [value, setValue] = createSignal('')
  const [mounted, setMounted] = createSignal(true)
  const file = image('screen [1].png')
  let upload: MarkdownImageUpload | undefined
  const add = vi.spyOn(HTMLElement.prototype, 'addEventListener')
  const remove = vi.spyOn(HTMLElement.prototype, 'removeEventListener')
  const createObjectURL = vi.fn(() => 'blob:http://localhost/preview')
  const revokeObjectURL = vi.fn()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createObjectURL
      static revokeObjectURL = revokeObjectURL
    },
  )
  try {
    const result = render(() => (
      <Show when={mounted()}>
        <MarkdownEditor
          value={value()}
          onValueChange={(next) => {
            setValue(next)
          }}
          defaultMode="markdown"
          label="Draft"
          onImageUpload={(selected, request) => {
            expect(selected).toBe(file)
            upload = request
          }}
        />
        <AttachmentList items={[{ id: 'file', file, state: 'done' }]} />
      </Show>
    ))
    const root = result.container.querySelector('[data-slot="markdown-editor"]')
    const input =
      result.container.querySelector<HTMLInputElement>('input[type=file]')!
    choose(input, [file])
    expect(upload).toBeTruthy()
    expect(value()).toContain('#wfe-upload-')
    expect(createObjectURL).toHaveBeenCalledExactlyOnceWith(file)
    const shadowListeners = add.mock.calls.filter(
      (args, index) => add.mock.contexts[index] === root && args[2] === true,
    )
    expect(shadowListeners.map(([name]) => name).sort()).toEqual([
      'dragleave',
      'dragover',
      'drop',
      'paste',
    ])
    flush(() => setMounted(false))
    for (const args of shadowListeners)
      expect(remove).toHaveBeenCalledWith(...args)
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(
      'blob:http://localhost/preview',
    )
    expect(upload!.complete({ url: '/files/screen.png' })).toBe(false)
    const draft = value()
    const rewritten = finishMarkdownImageUpload(
      'Outside ' + draft,
      upload!.id,
      '/files/screen.png?a=1&b=2',
    )
    expect(rewritten).toBe(
      'Outside ![screen &#91;1&#93;.png](</files/screen.png?a=1&amp;b=2>)',
    )
    expect(
      finishMarkdownImageUpload(
        draft,
        upload!.id,
        'blob:http://localhost/preview',
      ),
    ).toBe(draft)
    expect(
      finishMarkdownImageUpload('Deleted', upload!.id, '/files/screen.png'),
    ).toBe('Deleted')
  } finally {
    vi.unstubAllGlobals()
    add.mockRestore()
    remove.mockRestore()
  }
})

test('image uploads do not start in locked editors and undo can remove an active marker', async () => {
  const [readonly, setReadonly] = createSignal(true)
  const [disabled, setDisabled] = createSignal(false)
  let upload: MarkdownImageUpload | undefined
  const changes = vi.fn()
  const result = render(() => (
    <MarkdownEditor
      defaultMode="markdown"
      defaultValue="Draft"
      label="Draft"
      readonly={readonly()}
      disabled={disabled()}
      onDraftChange={changes}
      onImageUpload={(_, request) => {
        upload = request
      }}
    />
  ))
  const source = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'Draft',
  })
  const root = result.container.querySelector<HTMLElement>(
    '[data-slot="markdown-editor"]',
  )!
  const file = image('drop.png')
  transfer(source, 'drop', [file])
  expect(upload).toBeUndefined()
  flush(() => {
    setDisabled(true)
    setReadonly(false)
  })
  const picker = root.querySelector<HTMLInputElement>('input[type=file]')!
  choose(picker, [file])
  expect(upload).toBeUndefined()
  flush(() => setDisabled(false))
  expect(picker.disabled).toBe(false)
  expect(source.disabled).toBe(false)
  expect(source.readOnly).toBe(false)
  expect(source.value).toBe('Draft')
  source.setSelectionRange(5, 5)
  expect(transfer(source, 'drop', [file])).toBe(true)
  expect(upload, root.textContent).toBeTruthy()
  expect(within(root).getByText('Uploading image')).toBeTruthy()
  fireEvent.keyDown(source, { key: 'z', ctrlKey: true })
  expect(source.value).toBe('Draft')
  expect(changes).toHaveBeenLastCalledWith(idle)
  flush(() => expect(upload!.complete({ url: '/files/drop.png' })).toBe(false))
  expect(source.value).toBe('Draft')
  fireEvent.keyDown(source, { key: 'z', shiftKey: true, ctrlKey: true })
  await waitFor(() =>
    expect(source.value).toBe('Draft![drop.png](</files/drop.png>)'),
  )
  fireEvent.input(source, {
    target: { value: source.value + ' ![bad](blob:http://localhost/file)' },
  })
  expect(source.value).toBe('Draft![drop.png](</files/drop.png>)')
})
