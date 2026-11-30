import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For } from 'solid-js'
import { expect, test, vi } from 'vitest'
import { LocaleProvider } from '@wfe/components/locale'
import { MarkdownView, type MarkdownTaskChange } from '@wfe/components/markdown'
import {
  excerpt,
  parse,
  walk,
} from '../../packages/components/src/markdown/parse'
import type { TaskItem } from '../../packages/components/src/markdown/types'
import { resolveUrl } from '../../packages/components/src/markdown/urls'
import examples from './fixtures/commonmark/examples.json'

test('renders every CommonMark 0.31.2 example without an error or a display limit', () => {
  const { container } = render(() => (
    <For each={examples}>
      {(example) => <MarkdownView value={example.markdown} />}
    </For>
  ))
  expect(examples).toHaveLength(652)
  expect(
    container.querySelectorAll('[data-slot="markdown-view"]'),
  ).toHaveLength(examples.length)
  expect(container.querySelector('.ui-inline-alert')).toBeNull()
})

test('records task marker offsets and requests one character change against the current source', () => {
  const source =
    '👩\r\n\r\n- [X] Parent\r\n  - [ ] **Nested**\r\n\r\n> 1. [x] Quoted\r\n\r\n`[x] fake`'
  const markers = Array.from(walk(parse(source).tree)).flatMap((node) => {
    if (node.type !== 'listItem') return []
    return [(node as TaskItem).data?.marker]
  })
  expect(markers).toEqual([
    source.indexOf('[X]') + 1,
    source.indexOf('[ ]') + 1,
    source.indexOf('[x]') + 1,
  ])

  const [value, setValue] = createSignal(source)
  let accept = false
  const request = vi.fn((next: string, _change: MarkdownTaskChange) => {
    if (!accept) return false as const
    setValue(next)
    return undefined
  })
  const { container } = render(() => (
    <MarkdownView value={value()} onValueChange={request} />
  ))
  const paragraph = container.querySelector('p')
  const quote = container.querySelector('blockquote')
  const list = container.querySelector('ul')
  const nested = screen.getByRole<HTMLInputElement>('checkbox', {
    name: 'Nested',
  })
  nested.click()
  flush()
  expect(nested.checked).toBe(false)
  const before = source.replace('[ ]', '[x]')
  expect(request.mock.calls).toEqual([
    [before, { origin: 'task', offset: markers[1], checked: true }],
  ])

  accept = true
  const prefix = '# New heading\n\n'
  setValue(prefix + source)
  flush()
  expect(container.querySelector('p')).toBe(paragraph)
  expect(container.querySelector('blockquote')).toBe(quote)
  expect(container.querySelector('ul')).toBe(list)
  nested.click()
  flush()
  expect(nested.checked).toBe(true)
  expect(request.mock.lastCall).toEqual([
    prefix + before,
    {
      origin: 'task',
      offset: prefix.length + source.indexOf('[ ]') + 1,
      checked: true,
    },
  ])
  expect(screen.getByRole('checkbox', { name: 'Nested' })).toBe(nested)
  expect(container.querySelector('ul')).toBe(list)

  const unusual = '\uFEFF- [\t] Tab\n\n- [\n] Line break\n\n- [\r\n] Wrapped'
  setValue(unusual)
  flush()
  screen.getByRole('checkbox', { name: 'Tab' }).click()
  flush()
  expect(request.mock.lastCall).toEqual([
    unusual.replace('\t', 'x'),
    { origin: 'task', offset: unusual.indexOf('\t'), checked: true },
  ])
  screen.getByRole('checkbox', { name: 'Line break' }).click()
  flush()
  expect(request.mock.lastCall).toEqual([
    unusual.replace('\t', 'x').replace('[\n]', '[x]'),
    { origin: 'task', offset: unusual.indexOf('[\n]') + 1, checked: true },
  ])
  const wrapped = screen.getByRole('checkbox', { name: 'Wrapped' })
  expect(wrapped.getAttribute('aria-readonly')).toBe('true')
  request.mockClear()
  wrapped.click()
  flush()
  expect(request).not.toHaveBeenCalled()
})

test('updates references in place and uses scoped direction and messages', () => {
  const initial =
    '# Café\n\n[Jump](#Caf%C3%A9) [Release][r]\n\n| A | B |\n| :- | -: |\n| `a\\|b` |\n\n[r]: /one'
  const [value, setValue] = createSignal(initial)
  const [name, setName] = createSignal('Tabelle')
  const { container } = render(() => (
    <LocaleProvider dir="rtl" markdownMessages={{ tableLabel: name() }}>
      <LocaleProvider markdownMessages={{ imageLabel: 'Bild' }}>
        <MarkdownView value={value()} anchors />
      </LocaleProvider>
    </LocaleProvider>
  ))
  expect(container.firstElementChild?.getAttribute('dir')).toBe('rtl')
  const title = screen.getByRole('heading', { name: 'Café' })
  expect(title.id).toMatch(/^wfe-md-/)
  expect(
    decodeURIComponent(
      screen.getByRole('link', { name: 'Jump' }).getAttribute('href')!,
    ),
  ).toBe('#' + title.id)
  const link = screen.getByRole('link', { name: 'Release' })
  const tableRegion = screen.getByRole('region', { name: 'Tabelle' })
  expect(tableRegion.querySelector('code')?.textContent).toBe('a|b')
  expect(tableRegion.querySelectorAll('tbody td')).toHaveLength(2)
  expect(tableRegion.querySelector('th')?.getAttribute('scope')).toBe('col')
  expect(
    tableRegion.querySelector('th')?.getAttribute('data-column-alignment'),
  ).toBe('left')

  setName('Daten')
  setValue(initial.replace('/one', '/two'))
  flush()
  expect(screen.getByRole('region', { name: 'Daten' })).toBe(tableRegion)
  expect(screen.getByRole('link', { name: 'Release' })).toBe(link)
  expect(link.getAttribute('href')).toBe('/two')

  setValue(initial.replace('\n\n[r]: /one', ''))
  flush()
  expect(screen.queryByRole('link', { name: 'Release' })).toBeNull()
  expect(container.textContent).toContain('[Release][r]')
  expect(screen.getByRole('heading', { name: 'Café' })).toBe(title)
})

test('ignores form reset as a task request and releases reactive readers on disposal', () => {
  vi.useFakeTimers()
  const [value, setValue] = createSignal('- [x] Review\n\n[Help](/help)')
  const allowLink = vi.fn(() => true)
  const request = vi.fn()
  const { container, unmount } = render(() => (
    <form>
      <MarkdownView
        value={value()}
        allowLink={allowLink}
        onValueChange={request}
      />
      <MarkdownView value="- [x] Read only" />
      <MarkdownView value="- [x] Disabled" disabled onValueChange={request} />
    </form>
  ))
  try {
    const form = container.querySelector('form')!
    const review = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Review',
    })
    const readOnly = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Read only',
    })
    const disabled = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Disabled',
    })
    expect(readOnly.getAttribute('aria-readonly')).toBe('true')
    expect(disabled.disabled).toBe(true)
    expect(Array.from(new FormData(form))).toEqual([])
    readOnly.click()
    disabled.click()
    form.reset()
    vi.runAllTimers()
    flush()
    expect(request).not.toHaveBeenCalled()
    expect(review.checked).toBe(true)
    expect(readOnly.checked).toBe(true)
    expect(allowLink).toHaveBeenCalled()
    allowLink.mockClear()

    unmount()
    setValue('[Other](/other)')
    form.reset()
    vi.runAllTimers()
    flush()
    expect(allowLink).not.toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()
    expect(container.querySelector('[data-slot="markdown-view"]')).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})

// URL and raw HTML cases from the approved Markdown prototype.
const denied = [
  'javascript:alert(1)',
  'JaVaScRiPt:prompt(1)',
  'jav&#97;script:alert(1)',
  'jav&#x61;script:alert(1)',
  'javascript&#58;alert(1)',
  'javascript&#x3a;alert(1)',
  'javascript&colon;alert(1)',
  'java&Tab;script:alert(1)',
  'java&NewLine;script:alert(1)',
  'java&#10;script:alert(1)',
  ' javascript:alert(1)',
  '\tjavascript:alert(1)',
  'java\rscript:alert(1)',
  'java\nscript:alert(1)',
  'java\u0000script:alert(1)',
  'javascript:alert(1)',
  'javascript:alert(1)',
  'java​script:alert(1)',
  'java‮script:alert(1)',
  'javascript：alert(1)',
  'javascript\\:alert(1)',
  'java%73cript%3Aalert(1)',
  'javascript%253aalert(1)',
  'javascript%25253aalert(1)',
  '//example.test/pixel',
  '///example.test/pixel',
  '/\\example.test/pixel',
  '\\example.test/pixel',
  '%2f%2fexample.test/pixel',
  '/%2fexample.test/pixel',
  '%252f%252fexample.test/pixel',
  'a%2fb',
  'https:example.test/pixel',
  'https:///example.test/pixel',
  'https://',
  'https://example.test@evil.test/pixel',
  'https://@evil.test/pixel',
  'https://example.test＠evil.test/pixel',
  'https://%2565xample.test/pixel',
  'bad%ZZpath',
  'tEl:123',
  'vbscript:MsgBox(1)',
  'xmpp:person@example.test',
  'ftp://example.test/file',
  'file:///tmp/image.png',
  'blob:https://example.test/guest',
  'intent:example',
  'data:text/html,<script>alert(1)</script>',
  'data:image/svg+xml,<svg/>',
  'data:image/png;base64,AA',
  'mailto:a@example.test?subject=test',
  'mailto:a@example.test,b@example.test',
  'mailto:a@example.test%0d%0aBcc:b@example.test',
  'mailto:a%2540b@example.test',
  '/one%0Dtwo',
  '/one%C2%85two',
  '/one%E2%80%AE',
  'https://example.test/%ZZ',
  'https://example.test/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
]

const allowed = [
  ['https://example.test/docs', 'https://example.test/docs'],
  ['HTTP://example.test/docs', 'http://example.test/docs'],
  ['/help?one=two#three', '/help?one=two#three'],
  ['./orders', './orders'],
  ['../orders', '../orders'],
  ['?filter=alpha', '?filter=alpha'],
  ['mailto:ops@example.test', 'mailto:ops@example.test'],
  ['https://éxample.test/', 'https://xn--xample-9ua.test/'],
]

const raw = [
  '<script>window.markdownTrialRan=1</script>',
  '<p onclick="window.markdownTrialRan=1">trigger</p>',
  '<img src="/pixel" onerror="window.markdownTrialRan=1">',
  '<IMG SRC=/pixel oNeRrOr="window.markdownTrialRan=1">',
  '<svg xmlns="http://www.w3.org/2000/svg" onload="window.markdownTrialRan=1"><image href="/pixel"></image></svg>',
  '<math><mtext><img src="/pixel"></mtext></math>',
  '<iframe src="/trap/iframe" srcdoc="<script>window.markdownTrialRan=1</script>"></iframe>',
  '<object data="/trap/object"></object><embed src="/trap/embed">',
  '<base href="https://example.test/"><meta http-equiv="refresh" content="0;url=/trap/refresh">',
  '<style>p { background-image: url(/trap/css); }</style>',
  '<p style="background-image: url(/trap/inline)">style</p>',
  '<form id="location" action="/trap/form"><input name="elements"><button>send</button></form>',
  '<!-- <img src="/pixel"> -->',
  '<!DOCTYPE html>',
  '<?xml suspicious="true" ?>',
  '<![CDATA[<img src="/pixel">]]>',
  '<img src="/pixel" onerror="',
  '<img/src="/pixel">',
  '<details><summary>Expand</summary>detail</details>',
  'Inline <img src="/pixel"> and <script>window.markdownTrialRan=1</script> text.',
  '<a id="constructor" name="__proto__" href="javascript:alert(1)">label</a>',
]

test('keeps raw HTML inert and applies the destination policy before links and image loads', () => {
  for (const url of denied) expect(resolveUrl(url), url).toBeUndefined()
  for (const [url, href] of allowed)
    expect(resolveUrl(url!), url).toMatchObject({ href })
  expect(
    resolveUrl('path', { baseUrl: 'https://base.test/issue/' })?.href,
  ).toBe('https://base.test/issue/path')
  expect(resolveUrl('path', { baseUrl: 'data:text/html,' })?.href).toBe('path')
  expect(resolveUrl('#unknown')).toBeUndefined()

  const source = [
    raw.join('\n\n'),
    '[Unsafe](java&colon;script:alert(1)) [Private](/private) [Open](/open)',
    '![Approved](/pixel) ![Remote](https://example.test/pixel) ![Data](data:image/png,AA) ![Blob](blob:https://example.test/a)',
    '[![Inside](/other)](/outer)',
    '~~Old~~ and www.example.test.',
  ].join('\n\n')
  const { container } = render(() => (
    <MarkdownView
      value={source}
      allowLink={({ href }) => href !== '/private'}
      allowImage={(src) => src === '/pixel'}
    />
  ))
  expect(
    container.querySelector(
      'aside, script, svg, iframe, style, object, math, base, form',
    ),
  ).toBeNull()
  expect(container.querySelector('a a')).toBeNull()
  expect(container.textContent).toContain('<script>')
  expect(container.querySelector('del')?.textContent).toBe('Old')
  expect(container.querySelectorAll('img')).toHaveLength(1)
  const image = screen.getByRole('img', { name: 'Approved' })
  expect(image.getAttribute('src')).toBe('/pixel')
  expect(image.getAttribute('referrerpolicy')).toBe('no-referrer')
  expect(
    screen.getByRole('link', { name: 'Remote' }).getAttribute('href'),
  ).toBe('https://example.test/pixel')
  expect(
    screen.getByRole('link', { name: 'Inside' }).getAttribute('href'),
  ).toBe('/outer')
  expect(screen.getByRole('link', { name: 'www.example.test' })).toBeDefined()
  expect(
    screen.queryByRole('link', { name: /^(Unsafe|Private|Data|Blob)$/ }),
  ).toBeNull()
})

test('bounds source, line, delimiter, depth and padded table size and shows a UTF-8 excerpt', () => {
  const full = ('a'.repeat(16381) + '\n\n\n').repeat(16)
  const cases = [
    ['exact source', full, undefined],
    ['above source', full + 'a', 'source'],
    [
      'above source by UTF-8 bytes',
      ('é'.repeat(8191) + '\n\n\n').repeat(16),
      'source',
    ],
    ['exact line', 'a'.repeat(16384), undefined],
    ['above line', 'a'.repeat(16385), 'line'],
    ['above line by UTF-8 bytes', 'é'.repeat(8193), 'line'],
    ['tree count', 'a\n\n'.repeat(5300), 'tree'],
    ['tree depth', '> '.repeat(63) + 'inner', 'tree'],
    ['deep list', '- '.repeat(100) + 'inner', 'shape'],
    ['many delimiters', '[a '.repeat(1600), 'shape'],
    [
      'padded GFM table cells',
      '| Name '.repeat(100) +
        '|\n' +
        '| --- '.repeat(100) +
        '|\n' +
        '| x |\n'.repeat(110),
      'tree',
    ],
    [
      'document delimiter count',
      ('a &a'.repeat(500) + '\n').repeat(50),
      'shape',
    ],
  ] as const
  for (const [name, source, kind] of cases)
    expect(parse(source).limit, name).toBe(kind)
  const cut = 'a'.repeat(8191)
  expect(excerpt(cut + '👩' + 'z')).toBe(cut)
  expect(Buffer.byteLength(excerpt('é'.repeat(5000)))).toBe(8192)

  const { container } = render(() => (
    <LocaleProvider
      markdownMessages={{ displayLimit: (limit) => 'Preview: ' + limit }}
    >
      <MarkdownView value={cut + '👩' + 'z'.repeat(16000)} />
    </LocaleProvider>
  ))
  expect(screen.getByRole('status').textContent).toBe('Preview: line')
  expect(container.querySelector('pre')?.textContent).toBe(cut)
})
