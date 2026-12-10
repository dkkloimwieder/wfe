import assert from 'node:assert/strict'
import { access, readFile, readdir } from 'node:fs/promises'
import { test } from 'node:test'
import { createRoot } from 'solid-js'
import { createTable, nativeAggregations } from '@wfe/components/table'
import * as components from '@wfe/components'
import * as dropdownMenu from '@wfe/components/dropdown-menu'
import * as markdown from '@wfe/components/markdown'

test('JSX packages keep ordered exports and separate module graphs', async () => {
  for (const [name, count] of [
    ['components', 84], // Includes the table core and opt-in feature entries.
    ['generator', 5], // The agent bridge and JSON screens use opt-in imports.
    ['shell', 1],
  ]) {
    const root = new URL(`../packages/${name}/`, import.meta.url)
    const manifest = JSON.parse(
      await readFile(new URL('package.json', root), 'utf8'),
    )
    // The stylesheet and authoring manifest are assets with no JSX variants.
    const entries = Object.entries(manifest.exports).filter(
      ([key]) => !/\.(css|json)$/.test(key),
    )
    assert.equal(entries.length, count)
    for (const [key, entry] of entries) {
      assert.deepEqual(
        Object.keys(entry),
        ['types', 'wfe-source', 'solid', 'node', 'default'],
        `${name}${key}`,
      )
      const path = entry['wfe-source']
        .replace('./src/', '')
        .replace(/\.tsx?$/, '')
      assert.deepEqual(entry, {
        types: `./dist/${path}.d.ts`,
        'wfe-source': entry['wfe-source'],
        solid: `./dist/${path}.jsx`,
        node: `./dist/server/${path}.js`,
        default: `./dist/${path}.js`,
      })
      for (const target of Object.values(entry))
        await access(new URL(target, root))
    }
    if (name === 'components') {
      assert.deepEqual(manifest.exports['./styles.css'], {
        default: './dist/styles/styles.css',
      })
      assert.equal(manifest.exports['./manifest.json'], './manifest.json')
      assert.ok(manifest.files.includes('manifest.json'))
    }
    const dist = new URL('dist/', root)
    const files = await readdir(dist, { recursive: true })
    assert.ok(!files.includes('client') && !files.includes('source'))
    for (const file of files.filter((path) => /\.jsx?$/.test(path))) {
      const extension = file.endsWith('.jsx') ? '.jsx' : '.js'
      const url = new URL(file, dist)
      const code = await readFile(url, 'utf8')
      for (const [, dependency] of code.matchAll(
        /\b(?:from\s*|import\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g,
      )) {
        assert.ok(
          dependency.endsWith(extension),
          `${name}/${file} imports ${dependency}`,
        )
        const target = new URL(dependency, url)
        assert.ok(
          target.href.startsWith(dist.href),
          `Import escapes dist: ${target}`,
        )
        assert.equal(
          target.href.startsWith(new URL('server/', dist).href),
          file.startsWith('server/'),
        )
        await access(target)
      }
    }
  }
})

test('component outputs retain style assets and vendor license text', async () => {
  const root = new URL('../packages/components/', import.meta.url)
  const source = new URL('src/', root)
  const assets = (await readdir(source, { recursive: true })).filter(
    (path) =>
      (path.startsWith('styles/') && /\.css$|LICENSE/.test(path)) ||
      (path.startsWith('vendor/') && /\/LICENSE[^/]*$/.test(path)),
  )
  for (const directory of ['dist/', 'dist/server/']) {
    for (const file of assets) {
      assert.deepEqual(
        await readFile(new URL(directory + file, root)),
        await readFile(new URL(file, source)),
        directory + file,
      )
    }
  }
})

test('all public source, client, server, style, and type targets exist', async () => {
  const manifest = JSON.parse(
    await readFile(
      new URL('../packages/components/package.json', import.meta.url),
      'utf8',
    ),
  )
  for (const entry of Object.values(manifest.exports)) {
    for (const file of typeof entry === 'string'
      ? [entry]
      : Object.values(entry)) {
      await access(new URL('../packages/components/' + file, import.meta.url))
    }
  }
  for (const name of [
    'Icon',
    'Input',
    'NumberInput',
    'OneTimeCodeInput',
    'LogViewport',
    'AttachmentList',
    'ImageCrop',
    'cropImage',
    'Avatar',
    'HoverCard',
    'FormGrid',
    'FieldGroup',
    'Calendar',
    'DatePicker',
    'DateTimePicker',
    'Checkbox',
    'Collapsible',
    'Select',
    'Combobox',
    'Dialog',
    'Popover',
    'Table',
    'ReadOnlyTable',
    'TableDateFilter',
    'TableColumnFilter',
    'TableWorkspace',
    'TableControlSection',
    'DashboardShell',
    'DashboardGrid',
    'DashboardPanel',
    'StatusTile',
    'TileRow',
  ]) {
    assert.equal(typeof components[name], 'function', name)
  }
})

async function inspectComponentGraph(entry, inspect, dynamic = false) {
  const dist = new URL('../packages/components/dist/', import.meta.url)
  const queue = [new URL(entry, dist).href]
  const seen = new Set(queue)
  for (const href of queue) {
    const code = await readFile(new URL(href), 'utf8')
    inspect(href, code)
    const imports = dynamic
      ? /\b(?:from|import(?:\s*\()?)\s*['"](\.[^'"]+\.jsx?)['"]/g
      : /\b(?:from|import)\s*['"](\.[^'"]+\.jsx?)['"]/g
    for (const [, dependency] of code.matchAll(imports)) {
      const next = new URL(dependency, href).href
      if (!seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen.size
}

test('the root entry module graph excludes Markdown and the Markdown editor', async () => {
  for (const entry of ['index.js', 'index.jsx', 'server/index.js']) {
    const size = await inspectComponentGraph(
      entry,
      (href) => {
        assert.doesNotMatch(new URL(href).pathname, /\/markdown(?:-editor)?\//)
      },
      true,
    )
    assert.ok(size > 100, `${entry} reaches its components`)
  }
})

test('dashboard and table features avoid the drag engine and compatibility preset', async () => {
  for (const path of [
    'layout/Dashboard',
    'layout/SidebarGroup',
    'layout/SidebarLink',
    'table/core',
    'table/column-order',
    'table/column-filters',
    'table/controls-pane',
    'table/views',
  ]) {
    for (const entry of [
      path + '.js',
      path + '.jsx',
      'server/' + path + '.js',
    ]) {
      await inspectComponentGraph(entry, (href) => {
        assert.doesNotMatch(
          new URL(href).pathname,
          /\/(?:dnd|dnd-kit)\/|\/table\/ReadOnlyTable\.jsx?$/,
        )
      })
    }
  }
})

test('the Markdown entry excludes the editor and the Markdown printer', async () => {
  assert.deepEqual(Object.keys(markdown), [
    'MarkdownView',
    'finishMarkdownImageUpload',
  ])
  assert.ok(!Object.hasOwn(components, 'MarkdownView'))
  assert.ok(!Object.hasOwn(components, 'MarkdownEditor'))
  for (const entry of [
    'markdown/index.js',
    'markdown/index.jsx',
    'server/markdown/index.js',
  ]) {
    await inspectComponentGraph(
      entry,
      (href, code) => {
        assert.doesNotMatch(
          code,
          /['"](?:prosemirror-[^'"]+|mdast-util-to-markdown|mdast-util-gfm-(?:table|task-list-item))['"]/,
          href,
        )
        assert.doesNotMatch(new URL(href).pathname, /\/markdown-editor\//)
      },
      true,
    )
  }
})

test('the Markdown editor loads separately and the server entry does not load ProseMirror', async () => {
  const editor = await import('@wfe/components/markdown-editor')
  assert.deepEqual(Object.keys(editor), ['MarkdownEditor'])
  await inspectComponentGraph(
    'server/markdown-editor/index.js',
    (href, code) => {
      assert.doesNotMatch(code, /['"]prosemirror-/i, href)
    },
  )
  let hasRichRuntime = false
  await inspectComponentGraph(
    'markdown-editor/index.js',
    (_href, code) => {
      hasRichRuntime ||= code.includes('prosemirror-view')
    },
    true,
  )
  assert.ok(hasRichRuntime)
})

test('the public table entry reads application records without an adapter', () => {
  createRoot((dispose) => {
    const rows = {
      a: { name: 'Ada', amount: 2 },
      b: { name: 'Grace', amount: 3 },
    }
    const table = createTable({
      source: { ids: () => ['a', 'b'], get: (id) => rows[id] },
      columns: [
        { id: 'name', accessorKey: 'name' },
        {
          id: 'amount',
          accessorKey: 'amount',
          aggregationFn: nativeAggregations.sum,
        },
      ],
    })
    assert.deepEqual(table.getSourceIds(), ['a', 'b'])
    assert.equal(
      table.createRowView('a').getVisibleCells()[0].getValue(),
      'Ada',
    )
    dispose()
  })
})

test('form package exposes its built entry and declarations', async () => {
  const { createForm } = await import('@wfe/form')
  assert.equal(typeof createForm, 'function')
  const manifest = JSON.parse(
    await readFile(
      new URL('../packages/form/package.json', import.meta.url),
      'utf8',
    ),
  )
  for (const file of Object.values(manifest.exports['.'])) {
    await access(new URL('../packages/form/' + file, import.meta.url))
  }
})

test('private generator exposes declarations and a valid package entry', async () => {
  const generator = await import('@wfe/generator')
  for (const name of [
    'FormView',
    'TableView',
    'LayoutView',
    'GridView',
    'createFormView',
    'checkboxField',
    'customField',
    'dateField',
    'dateTimeField',
    'decimalField',
    'numberField',
    'passwordField',
    'referenceField',
    'repeatField',
    'selectField',
    'switchField',
    'textField',
    'textareaField',
    'timeField',
  ])
    assert.equal(typeof generator[name], 'function', name)
  for (const name of [
    'AgentFormView',
    'ScreenView',
    'validateScreenShape',
    'resolveScreenBindings',
  ])
    assert.equal(name in generator, false)
  const screen = await import('@wfe/generator/screen')
  assert.deepEqual(Object.keys(screen).sort(), [
    'ScreenView',
    'resolveScreenBindings',
    'validateScreenShape',
  ])
  const { default: schema } = await import(
    '@wfe/generator/screen.schema.json',
    { with: { type: 'json' } }
  )
  assert.equal(schema.properties.version.const, 1)
  const { AgentFormView } = await import('@wfe/generator/agent')
  assert.equal(typeof AgentFormView, 'function')
  const manifest = JSON.parse(
    await readFile(
      new URL('../packages/generator/package.json', import.meta.url),
      'utf8',
    ),
  )
  assert.equal(manifest.private, true)
  for (const file of Object.values(manifest.exports['.']))
    await access(new URL('../packages/generator/' + file, import.meta.url))
})

test('named dropdown menu parts share the compound implementations', () => {
  for (const part of [
    'Arrow',
    'Group',
    'ItemIndicator',
    'ItemLabel',
    'RadioGroup',
    'Sub',
  ]) {
    const named = dropdownMenu[`DropdownMenu${part}`]
    assert.equal(typeof named, 'function', part)
    assert.equal(named, dropdownMenu.DropdownMenu[part], part)
  }
})

test('the standalone agent registry has its own build entry and types', async () => {
  const { createAgentRegistry } = await import('@wfe/agent')
  assert.equal(typeof createAgentRegistry, 'function')
  const root = new URL('../packages/agent/', import.meta.url)
  const manifest = JSON.parse(
    await readFile(new URL('package.json', root), 'utf8'),
  )
  assert.deepEqual(Object.keys(manifest.exports), ['.'])
  for (const target of Object.values(manifest.exports['.']))
    await access(new URL(target, root))
})

test('private shell exposes metadata guards and all package delivery targets', async () => {
  const shell = await import('@wfe/shell')
  for (const name of ['defineShell', 'ShellView'])
    assert.equal(typeof shell[name], 'function')
  const manifest = JSON.parse(
    await readFile(
      new URL('../packages/shell/package.json', import.meta.url),
      'utf8',
    ),
  )
  assert.equal(manifest.private, true)
  for (const file of Object.values(manifest.exports['.']))
    await access(new URL('../packages/shell/' + file, import.meta.url))
})

test('drag, sortable and board subpaths expose owned generic APIs', async () => {
  const dnd = await import('@wfe/components/dnd')
  const sortable = await import('@wfe/components/sortable')
  const kanban = await import('@wfe/components/kanban')
  for (const name of [
    'createDragDrop',
    'createDraggable',
    'createDroppable',
    'DragDropFeedback',
    'DragPreview',
    'DragHandle',
    'DropIndicator',
  ])
    assert.equal(typeof dnd[name], 'function', name)
  for (const name of [
    'createSortable',
    'createSortableItem',
    'createSortableTarget',
    'createSortableContainer',
    'moveSortableItem',
  ])
    assert.equal(typeof sortable[name], 'function', name)
  for (const name of ['KanbanBoard', 'KanbanColumn', 'KanbanItem'])
    assert.equal(typeof kanban[name], 'function', name)
  assert.equal('DragDropManager' in dnd, false)
  assert.equal('Draggable' in dnd, false)
})
