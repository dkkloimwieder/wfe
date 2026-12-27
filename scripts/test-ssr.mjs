import { themePresets } from '@wfe/components/theme'
import { Show } from 'solid-js'
import { EntryPanel, DashboardShell } from '@wfe/components/layout'
import {
  Theme,
  LocaleProvider,
  StatusTile,
  TileRow,
  NumberInput,
  ColorPicker,
  ContextMenu,
  Slider,
  RangeSlider,
  Toggle,
  ToggleGroup,
  RangeCalendar,
  DateRangePicker,
} from '@wfe/components'
import { GridView } from '@wfe/generator'
import { LogViewport } from '@wfe/components/log-viewport'
import { MarkdownView } from '@wfe/components/markdown'
import { MarkdownEditor } from '@wfe/components/markdown-editor'
import { AttachmentList } from '@wfe/components/attachment-list'
import { ImageCrop } from '@wfe/components/image-crop'
import { FileInput } from '@wfe/components/file-input'
import { OneTimeCodeInput } from '@wfe/components/one-time-code-input'
import { Avatar } from '@wfe/components/avatar'
import { HoverCard } from '@wfe/components/hover-card'
import { Sheet } from '@wfe/components/sheet'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createComponent, renderToString } from '@solidjs/web'
import { defineShell, ShellView } from '@wfe/shell'
import { Toast } from '@wfe/components'
import { Resizable } from '@wfe/components/resizable'
import {
  createTable as createNativeTable,
  nativeAggregations,
  TableWorkspace,
} from '@wfe/components/table'
import { createTableCore, DisplayTable } from '@wfe/components/table/core'
import { treeRows } from '@wfe/components/table/tree-rows'

const treeOutput = await renderToString(() => {
  const table = createTableCore({
    source: { ids: () => ['Office', 'Desk'], get: (name) => ({ name }) },
    columns: [{ id: 'name', accessorKey: 'name', header: 'Name' }],
    treeRows: treeRows((row) => (row.name === 'Office' ? ['Desk'] : undefined)),
  })
  return createComponent(DisplayTable, { table, caption: 'Supplies' })
})
const treeGrid = JSDOM.fragment(treeOutput).querySelector('[role="treegrid"]')
assert.ok(treeGrid?.querySelector('[aria-level="1"][aria-expanded="false"]'))
assert.ok(treeGrid.querySelector('button[aria-label="Expand Office"]'))
assert.equal(treeGrid.querySelector('[aria-level="2"]'), null)

const sheetOutput = await renderToString(() =>
  createComponent(Sheet, {
    defaultOpen: true,
    get children() {
      return createComponent(Sheet.Content, {
        side: 'bottom',
        swipeToDismiss: true,
        snapPoints: [0.4, 1],
        defaultSnap: 0.4,
        get children() {
          return createComponent(Sheet.Title, { children: 'Record details' })
        },
      })
    },
  }),
)
const sheet = JSDOM.fragment(sheetOutput).querySelector(
  '[data-slot="sheet-content"]',
)
assert.equal(sheet?.dataset.sheetSnap, '0.4')
assert.equal(sheet?.style.getPropertyValue('--_ui-sheet-snap-size'), '40dvh')
assert.match(
  sheetOutput,
  /<button(?=[^>]*data-slot="sheet-handle")(?=[^>]*aria-label="Resize sheet")[^>]*><svg/,
)
assert.doesNotMatch(sheetOutput, /data-sheet-dragging/)

const attachmentsOutput = await renderToString(() =>
  createComponent(AttachmentList, {
    items: [
      {
        id: 'photo',
        file: new File(['preview'], 'preview.png', { type: 'image/png' }),
        state: 'done',
      },
    ],
  }),
)
assert.match(attachmentsOutput, /preview\.png/)
assert.doesNotMatch(attachmentsOutput, /blob:/)
const cropOutput = await renderToString(() =>
  createComponent(ImageCrop, { src: '/photo.webp', alt: 'Portrait' }),
)
assert.match(cropOutput, /src="\/photo\.webp"/)
assert.match(cropOutput, /alt="Portrait"/)
assert.doesNotMatch(cropOutput, /data-slot="image-crop-area"/)

const logOutput = await renderToString(() =>
  createComponent(LogViewport, {
    label: 'Server log',
    announce: true,
    entries: Array.from({ length: 50_000 }, (_, index) => index + 1),
    getKey: (entry) => entry,
    estimateSize: 24,
    children: (entry) => `Build line ${entry}`,
  }),
)
assert.match(logOutput, /role="log"/)
assert.match(logOutput, /aria-live="polite"/)
assert.match(logOutput, /Build line 1\b/)
assert.ok((logOutput.match(/data-slot="log-viewport-row"/g) ?? []).length < 100)

const markdownOutput = await renderToString(() =>
  createComponent(MarkdownView, {
    value:
      '# Agenda\n\n[Jump](#agenda)\n\n- [x] Read the agenda\n\n' +
      '![Draft](/draft.webp)\n\n![Approved](/approved.webp)\n\n' +
      '<aside>Literal HTML</aside>',
    anchors: true,
    allowImage: (src) => src === '/approved.webp',
    onValueChange: () => assert.fail('SSR must not request a Markdown edit'),
  }),
)
const markdownHeading = markdownOutput.match(/<h1\b[^>]*\bid="([^"]+)"/)?.[1]
assert.ok(markdownHeading?.startsWith('wfe-md-'))
assert.ok(markdownOutput.includes(`href="#${markdownHeading}"`))
assert.match(
  markdownOutput,
  /<input\b(?=[^>]*type="checkbox")(?=[^>]*\bchecked)[^>]*>/,
)
assert.match(markdownOutput, /href="\/draft\.webp"/)
assert.match(markdownOutput, /<img\b[^>]*src="\/approved\.webp"/)
assert.match(markdownOutput, /&lt;aside>Literal HTML/)
assert.doesNotMatch(markdownOutput, /<aside>|src="\/draft\.webp"/)

const editorOutput = await renderToString(() =>
  createComponent(MarkdownEditor, {
    label: 'Server review',
    value: '# Review\n\n<aside>Literal HTML</aside>',
    name: 'review',
    onValueChange: () => assert.fail('SSR must not request a Markdown edit'),
    onDraftChange: () => assert.fail('SSR must not report a draft'),
    onImageUpload: () => assert.fail('SSR must not request a file upload'),
    imageAccept: 'image/png',
    controlsRef: () => assert.fail('SSR must not connect the client handle'),
  }),
)
assert.match(
  editorOutput,
  /<pre(?=[^>]*role="textbox")(?=[^>]*aria-label="Server review")(?=[^>]*aria-readonly="true")[^>]*>/,
)
assert.match(editorOutput, /&lt;aside>Literal HTML/)
assert.match(
  editorOutput,
  /<input(?=[^>]*type="hidden")(?=[^>]*name="review")[^>]*>/,
)
assert.match(
  editorOutput,
  /<input(?=[^>]*type="file")(?=[^>]*accept="image\/png")[^>]*>/,
)
assert.doesNotMatch(editorOutput, /<aside>|<style|ProseMirror|contenteditable=/)

const calendarRangeOutput = await renderToString(() =>
  createComponent(RangeCalendar, {
    label: 'Server range',
    value: { start: '2026-01-05', end: '2026-01-10' },
    numberOfMonths: 2,
    onValueChange: () => {},
  }),
)
const codeOutput = await renderToString(() =>
  createComponent(OneTimeCodeInput, {
    label: 'Server code',
    name: 'code',
    length: 4,
    defaultValue: '147',
    groups: [2, 2],
    description: 'Use the message code.',
    error: 'The code expired.',
    invalid: true,
  }),
)
assert.equal((codeOutput.match(/<input\b/g) ?? []).length, 1)
assert.equal((codeOutput.match(/class="ui-code-cell-face"/g) ?? []).length, 4)
assert.match(codeOutput, /autocomplete="one-time-code"/)
assert.match(codeOutput, /inputmode="numeric"/)
assert.match(codeOutput, /value="147"/)
assert.match(codeOutput, /for="([^"]+)".*<input\b[^>]*id="\1"/s)
assert.match(
  codeOutput,
  /aria-describedby="code-description-[^" ]+ code-error-[^" ]+"/,
)
assert.match(codeOutput, /The code expired\./)
const avatarOutput = await renderToString(() =>
  createComponent(Avatar, { name: 'Nadia Chen', src: '/profile.webp' }),
)
assert.match(avatarOutput, /role="img" aria-label="Nadia Chen"/)
assert.match(avatarOutput, /class="ui-avatar-fallback"[^>]*>.*NC/s)
assert.match(
  avatarOutput,
  /<img[^>]*src="\/profile\.webp"[^>]*alt(?:="")?(?=\s|>)/,
)
assert.doesNotMatch(avatarOutput, /data-loaded/)
const hoverCardOutput = await renderToString(() =>
  createComponent(HoverCard, {
    href: '/people/nadia',
    label: 'Person preview',
    children: 'Nadia Chen',
    content: 'Software researcher',
  }),
)
assert.match(hoverCardOutput, /<a[^>]*href="\/people\/nadia"/)
assert.match(hoverCardOutput, /aria-expanded="false"/)
assert.doesNotMatch(hoverCardOutput, /role="dialog"/)
assert.equal((calendarRangeOutput.match(/role="grid"/g) ?? []).length, 2)
assert.equal(
  (calendarRangeOutput.match(/aria-selected="true"/g) ?? []).length,
  6,
)
const rangePickerOutput = await renderToString(() =>
  createComponent(DateRangePicker, {
    label: 'Server booking',
    name: 'booking',
    value: { start: '2026-01-05', end: '2026-01-10' },
    onValueChange: () => {},
  }),
)
assert.doesNotMatch(rangePickerOutput, /role="dialog"/)
assert.match(rangePickerOutput, /value="2026-01-05"/)
assert.match(rangePickerOutput, /value="2026-01-10"/)

const toggleOutput = await renderToString(() =>
  createComponent(Toggle, {
    pressed: true,
    name: 'pin',
    children: 'Server pin',
    onPressedChange: () => {},
  }),
)
assert.match(toggleOutput, /aria-pressed="true"/)
assert.match(toggleOutput, /name="pin"/)
const toggleGroupOutput = await renderToString(() =>
  createComponent(ToggleGroup, {
    multiple: true,
    value: ['bold', 'italic'],
    items: [
      { value: 'bold', label: 'Bold' },
      { value: 'italic', label: 'Italic' },
    ],
    'aria-label': 'Server formats',
    onValueChange: () => {},
  }),
)
assert.equal((toggleGroupOutput.match(/aria-pressed="true"/g) ?? []).length, 2)
assert.match(toggleGroupOutput, /Server formats/)

const sliderOutput = await renderToString(() =>
  createComponent(Slider, {
    'aria-label': 'Server volume',
    value: 30,
    name: 'volume',
    onValueChange: () => {},
  }),
)
assert.match(sliderOutput, /role="slider"/)
assert.match(sliderOutput, /aria-valuenow="30"/)
assert.match(sliderOutput, /name="volume"/)
const rangeSliderOutput = await renderToString(() =>
  createComponent(RangeSlider, {
    'aria-label': 'Server range',
    value: [20, 80],
    thumbLabels: ['Minimum', 'Maximum'],
    onValueChange: () => {},
  }),
)
assert.equal((rangeSliderOutput.match(/role="slider"/g) ?? []).length, 2)
assert.match(rangeSliderOutput, /aria-valuemin="20"/)
assert.match(rangeSliderOutput, /aria-valuemax="80"/)

const contextOutput = await renderToString(() =>
  createComponent(ContextMenu, {
    get children() {
      return createComponent(ContextMenu.Trigger, {
        id: 'server-context-record',
        'aria-label': 'Server record actions',
        children: 'Server record',
      })
    },
  }),
)
assert.match(contextOutput, /id="server-context-record"/)
assert.match(contextOutput, /aria-haspopup="menu"/)
assert.match(contextOutput, /Server record actions/)
assert.match(contextOutput, /Server record/)

const colorOutput = await renderToString(() =>
  createComponent(ColorPicker, {
    label: 'Accent',
    name: 'accent',
    value: '#336699',
    onValueChange: () => {},
  }),
)
assert.match(colorOutput, /name="accent"/)
assert.match(colorOutput, /value="#336699"/)
assert.match(colorOutput, /Choose Accent color/)

const nativeOutput = await renderToString(() => {
  const table = createNativeTable({
    source: { ids: () => ['a'], get: () => ({ name: 'Native Ada' }) },
    columns: [{ id: 'name', accessorKey: 'name' }],
  })
  return String(table.createRowView('a').getVisibleCells()[0].getValue())
})
assert.equal(nativeOutput, 'Native Ada')
const nativeFeatures = await renderToString(() => {
  const records = {
    a: { color: 'red', score: 20 },
    b: { color: 'blue', score: 10 },
    c: { color: 'red', score: 30 },
  }
  const table = createNativeTable({
    source: { ids: () => ['a', 'b', 'c'], get: (id) => records[id] },
    columns: [
      { id: 'color', accessorKey: 'color' },
      {
        id: 'score',
        accessorKey: 'score',
        filterFn: (value, minimum) => value >= minimum,
        sortFn: (a, b) => a - b,
      },
    ],
    initialState: {
      globalFilter: 'red',
      columnFilters: [{ id: 'score', value: 15 }],
      sorting: [{ id: 'score', desc: true }],
    },
  })
  const score = table.getColumn('score')
  return `${table.getRowIds()}|${[...score.getFacetedUniqueValues().keys()]}|${score.getFacetedMinMaxValues()}`
})
assert.equal(nativeFeatures, 'c,a|20,30|20,30')
const nativeGroups = await renderToString(() => {
  const records = {
    a: { region: 'east', amount: 20 },
    b: { region: 'east', amount: 30 },
    c: { region: 'west', amount: 10 },
  }
  const table = createNativeTable({
    source: { ids: () => Object.keys(records), get: (id) => records[id] },
    columns: [
      { id: 'region', accessorKey: 'region' },
      {
        id: 'amount',
        accessorKey: 'amount',
        aggregationFn: nativeAggregations.sum,
      },
    ],
    initialState: { grouping: ['region'] },
  })
  return (
    table
      .getRootGroupKeys()
      .map((key) =>
        table
          .createGroupView(key)
          .getVisibleCells()
          .map((cell) => cell.getValue())
          .join(':'),
      )
      .join('|') + `|${table.getTotalValue('amount')}`
  )
})
assert.equal(nativeGroups, 'east:50|west:10|60')
const manualOutput = await renderToString(() => {
  const table = createNativeTable({
    source: { ids: () => ['partial'], get: () => ({ amount: 10 }) },
    columns: [
      {
        id: 'amount',
        accessorKey: 'amount',
        aggregationFn: nativeAggregations.sum,
      },
    ],
    manualProcessing: true,
    initialState: { globalFilter: 'missing', grouping: ['amount'] },
  })
  return `${table.getRowIds()}|${table.getRootGroupKeys().length}|${table.getTotalValue('amount')}`
})
assert.equal(manualOutput, 'partial|0|undefined')
console.log('Solid package imports and server cell rendering passed.')

const { createForm } = await import('@wfe/form')
let formCallbacks = 0
const formOutput = await renderToString(() => {
  const form = createForm({
    values: () => ({ title: 'Server record', quantity: 0, enabled: false }),
    defaults: () => ({ title: 'Server record', quantity: 0, enabled: false }),
    onValuesChange: () => {
      formCallbacks++
    },
    validate: () => {
      formCallbacks++
      return {}
    },
    onSubmit: () => {
      formCallbacks++
      return { ok: true }
    },
  })
  return `${form.values.title}|${form.values.quantity}|${form.values.enabled}|${form.phase}|${form.pending}|${form.dirty}`
})
assert.equal(formOutput, 'Server record|0|false|idle|false|false')
assert.equal(formCallbacks, 0)
console.log('Form package import and initial server state passed.')

const { createAgentRegistry } = await import('@wfe/agent')
const { AgentFormView } = await import('@wfe/generator/agent')
const registry = createAgentRegistry({ journalLimit: 2 })
const serverAgent = await renderToString(() => {
  registry.register({
    id: 'server',
    kind: 'form',
    read: () => assert.fail('A server registry must not read live targets'),
    actions: () => assert.fail('A server registry must not read action rules'),
  })
  const form = createForm({
    values: () => ({ title: 'Server draft' }),
    defaults: () => ({ title: 'Server draft' }),
    onValuesChange: () => assert.fail('SSR must not change a draft'),
    validate: () => assert.fail('SSR must not validate a draft'),
    onSubmit: () => assert.fail('SSR must not submit a draft'),
  })
  return createComponent(AgentFormView, {
    description: {
      id: 'server-draft',
      fields: [{ field: 'title', label: 'Server title', control: 'text' }],
    },
    bindings: { form },
    registry: {
      ...registry,
      register: () => assert.fail('The generator must not register during SSR'),
    },
  })
})
assert.match(serverAgent, /Server title/)
assert.match(serverAgent, /Server draft/)
assert.deepEqual(registry.snapshot(), { revision: 0, targets: [] })
assert.deepEqual(registry.journal(), [])
assert.equal(registry.act('server', 'submit').code, 'unknown-target')
console.log('The agent form rendered while its registry stayed inert.')

const { ScreenView } = await import('@wfe/generator/screen')
const screenDocument = {
  version: 1,
  id: 'server-screen',
  view: 'summary',
  form: {
    source: 'project',
    fields: [{ name: 'title', type: 'text', label: 'Screen title' }],
    actions: [{ name: 'save', label: 'Save', binding: 'saveProject' }],
  },
}
let screenMounts = 0
const screenCatalog = {
  fieldTypes: ['text'],
  sources: {
    project: {
      fields: { title: { type: 'text', value: 'Server project' } },
      validate: () => assert.fail('SSR must not validate form values'),
    },
  },
  actions: {
    saveProject: {
      kind: 'submit',
      run: () => assert.fail('SSR must not run a screen action'),
    },
  },
  views: {
    summary: () => {
      screenMounts++
      return 'Server summary'
    },
  },
}
const screenProps = {
  document: screenDocument,
  catalog: screenCatalog,
  agent: {
    registry: {
      ...registry,
      register: () => assert.fail('A JSON screen must not register during SSR'),
    },
  },
}
const serverScreen = await renderToString(() =>
  createComponent(ScreenView, screenProps),
)
assert.match(serverScreen, /Server project/)
assert.match(serverScreen, /Screen title/)
assert.match(serverScreen, /Server summary/)
assert.equal(screenMounts, 1)
const serverInvalidScreen = await renderToString(() =>
  createComponent(ScreenView, {
    ...screenProps,
    document: { ...screenDocument, version: 2 },
  }),
)
assert.match(serverInvalidScreen, /This screen could not be displayed/)
assert.doesNotMatch(
  serverInvalidScreen,
  /\/version|\[version\]|<form|Server summary/,
)
assert.equal(screenMounts, 1)
console.log(
  'JSON screen server output and the generic validation report passed.',
)

const toastWarnings = []
const originalWarn = console.warn
let toastOutput
try {
  console.warn = (...args) => {
    toastWarnings.push(args.map(String).join(' '))
    originalWarn(...args)
  }
  toastOutput = await renderToString(() =>
    Toast({ open: true, persistent: true, children: 'Server notification' }),
  )
} finally {
  console.warn = originalWarn
}
assert.match(toastOutput, /ui-toast/)
assert.match(toastOutput, /Server notification/)
assert.deepEqual(
  toastWarnings,
  [],
  'Toast server rendering and disposal remain pure',
)
console.log('Toast server rendering and disposal passed.')

const { FormView, TableView, LayoutView } = await import('@wfe/generator')
const generatorWarnings = []
let generatorOutput
try {
  console.warn = (...args) => generatorWarnings.push(args.map(String).join(' '))
  generatorOutput = await renderToString(() => {
    const form = createForm({
      values: () => ({ title: 'Generated record' }),
      defaults: () => ({ title: 'Generated record' }),
      onValuesChange() {},
      validate: () => ({}),
      onSubmit: () => ({ ok: true }),
    })
    const table = createNativeTable({
      source: { ids: () => ['one'], get: () => ({ title: 'Generated row' }) },
      columns: [{ id: 'title', accessorKey: 'title' }],
    })
    return LayoutView({
      description: {
        id: 'generated',
        panels: [
          { id: 'editor', view: 'editor' },
          { id: 'records', view: 'records' },
        ],
      },
      bindings: {
        views: {
          editor: () =>
            FormView({
              description: {
                id: 'editor',
                fields: [
                  { field: 'title', label: 'Record title', control: 'text' },
                ],
              },
              bindings: { form },
            }),
          records: () =>
            TableView({
              description: {
                id: 'records',
                columns: { title: { label: 'Heading' } },
              },
              bindings: { table },
            }),
        },
      },
    })
  })
} finally {
  console.warn = originalWarn
}
assert.match(generatorOutput, /Generated record/)
assert.match(generatorOutput, /Generated row/)
assert.match(generatorOutput, /Record title/)
assert.deepEqual(generatorWarnings, [])
console.log('Generator public server rendering and disposal passed.')

const { Command, CommandPalette } = await import('@wfe/components')
let commandRequests = 0
const commandItems = [
  {
    id: 'report',
    label: 'Open server report',
    group: 'Documents',
    href: '/reports',
  },
  { id: 'disabled', label: 'Unavailable server action', disabled: true },
  { id: 'create', label: 'Create server record' },
]
const commandOutput = await renderToString(() =>
  createComponent(Command, {
    label: 'Server commands',
    items: commandItems,
    onSelect() {
      commandRequests++
    },
    onQueryChange() {
      commandRequests++
    },
  }),
)
const commandInput = commandOutput.match(
  /<input\b[^>]*role="combobox"[^>]*>/,
)?.[0]
assert.ok(
  commandInput,
  'Command renders its accessible search input on the server',
)
const commandInputId = commandInput.match(/\bid="([^"]+)"/)?.[1]
const commandListId = commandInput.match(/aria-controls="([^"]+)"/)?.[1]
const commandActiveId = commandInput.match(
  /aria-activedescendant="([^"]+)"/,
)?.[1]
assert.ok(commandInputId && commandListId && commandActiveId)
assert.ok(commandOutput.includes(`for="${commandInputId}"`))
assert.ok(commandOutput.includes(`id="${commandListId}"`))
assert.ok(commandOutput.includes(`id="${commandActiveId}"`))
assert.match(commandOutput, /role="listbox"/)
assert.match(commandOutput, /aria-selected="true"/)
assert.match(commandOutput, /aria-disabled="true"/)
assert.match(commandOutput, /href="\/reports"/)
for (const [, references] of commandOutput.matchAll(
  /aria-(?:labelledby|describedby)="([^"]+)"/g,
))
  for (const reference of references.split(/\s+/))
    assert.ok(
      commandOutput.includes(`id="${reference}"`),
      `Server command reference ${reference} resolves`,
    )
assert.equal(typeof globalThis.document, 'undefined')
const closedCommandPalette = await renderToString(() =>
  createComponent(CommandPalette, {
    title: 'Server palette',
    label: 'Server palette commands',
    items: commandItems,
    trigger: 'Open server palette',
    open: false,
    shortcut: true,
    onOpenChange() {
      commandRequests++
    },
    onSelect() {
      commandRequests++
    },
  }),
)
assert.match(closedCommandPalette, /Open server palette/)
assert.doesNotMatch(closedCommandPalette, /role="dialog"|role="combobox"/)
assert.equal(commandRequests, 0)
console.log(
  'Command server markup has complete associations; closed palette shortcuts need no DOM.',
)

const { DatePicker, TimePicker, DateTimePicker } =
  await import('@wfe/components')
let dateRequests = 0
const scopedDates = await renderToString(() =>
  createComponent(LocaleProvider, {
    locale: 'de-DE',
    dir: 'rtl',
    get children() {
      return createComponent(DatePicker, {
        label: 'Localized server date',
        value: '2026-11-29',
        onValueChange() {},
      })
    },
  }),
)
assert.match(scopedDates, /dir="rtl"[^>]*data-slot="date-picker-root"/)
assert.match(scopedDates, /value="29\.11\.2026"/)

const scopedNumber = await renderToString(() =>
  createComponent(LocaleProvider, {
    locale: 'de-DE',
    dir: 'rtl',
    get children() {
      return createComponent(NumberInput, {
        'aria-label': 'Server amount',
        name: 'server-amount',
        value: 1234.5,
        format: { style: 'currency', currency: 'EUR' },
        min: 0,
        step: 0.1,
        steppers: true,
        onValueChange() {},
      })
    },
  }),
)
assert.match(scopedNumber, /role="spinbutton"/)
assert.match(scopedNumber, /aria-valuenow="1234.5"/)
assert.ok(
  scopedNumber.includes(
    new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
    }).format(1234.5),
  ),
)
assert.match(scopedNumber, /name="server-amount"[^>]+value="1234.5"/)

const datesOutput = await renderToString(() =>
  DatePicker({
    label: 'Server date',
    value: '2024-02-29',
    dateFormat: 'dd/MM/yyyy',
    onValueChange() {
      dateRequests++
    },
  }),
)
assert.match(datesOutput, /29\/02\/2024/)
const timeOutput = await renderToString(() =>
  TimePicker({
    label: 'Server time',
    name: 'time',
    value: '14:30:15',
    timeFormat: 'hh:mm:ss a',
    locale: 'en-US',
    onValueChange() {
      dateRequests++
    },
  }),
)
assert.match(timeOutput, /02:30:15 PM/)
assert.match(timeOutput, /14:30:15/)
const explicitDateTime = await renderToString(() =>
  DateTimePicker({
    label: 'Server appointment',
    value: '2024-02-29T02:15:16.123Z',
    timeZone: 'America/New_York',
    name: 'appointment',
    onValueChange() {
      dateRequests++
    },
  }),
)
assert.match(explicitDateTime, /2024-02-28 21:15/)
assert.equal((explicitDateTime.match(/type="text"/g) ?? []).length, 1)
assert.match(explicitDateTime, /2024-02-29T02:15:16.123Z/)
const browserDateTime = await renderToString(() =>
  DateTimePicker({
    label: 'Browser appointment',
    value: '2024-02-29T02:15Z',
    onValueChange() {
      dateRequests++
    },
  }),
)
assert.match(browserDateTime, /Browser timezone pending/)
assert.doesNotMatch(browserDateTime, /02:15/)
assert.equal(dateRequests, 0)
console.log(
  'Date and datetime server rendering stay deterministic and do not request changes.',
)

const { ValueDisplay, formatDisplayValue } = await import('@wfe/components')
const displayDate = await renderToString(() =>
  ValueDisplay({
    value: '2024-02-29',
    format: 'date',
    dateFormat: 'dd/MM/yyyy',
    timeZone: 'America/New_York',
  }),
)
assert.match(displayDate, /29\/02\/2024/)
const displayUtc = await renderToString(() =>
  ValueDisplay({ value: '2024-02-29T02:15Z', format: 'datetime' }),
)
assert.match(displayUtc, /2024-02-29 02:15/)
const displayBrowser = await renderToString(() =>
  ValueDisplay({
    value: '2024-02-29T02:15Z',
    format: 'datetime',
    timeZone: 'browser',
  }),
)
assert.doesNotMatch(displayBrowser, /02:15|2024/)
assert.equal(
  formatDisplayValue('2024-02-29T09:15-05:30', 'datetime-iso'),
  '2024-02-29T14:45:00.000Z',
)
console.log(
  'Read-only date and datetime presentation stay deterministic during server rendering.',
)

let resizeCallbacks = 0
const closedPane = await renderToString(() =>
  Resizable({
    primaryLabel: 'Filters',
    primary: 'Retained primary',
    children: 'Results',
    defaultCollapsed: true,
    defaultSize: 46,
    onCollapsedChange: () => resizeCallbacks++,
    onSizeChange: () => resizeCallbacks++,
  }),
)
assert.match(closedPane, /aria-valuenow="0"/)
assert.match(closedPane, /hidden(?:="")?/)
assert.match(closedPane, /Retained primary/)
assert.match(closedPane, /Results/)
assert.equal(resizeCallbacks, 0)
console.log(
  'Initially closed resizable panes retain server content without callback requests.',
)

let fileCallbacks = 0
const fileOutput = await renderToString(() =>
  FileInput({
    label: 'Attachments',
    files: [],
    required: true,
    onFilesChange: () => fileCallbacks++,
  }),
)
assert.match(fileOutput, /type="file"/)
assert.match(fileOutput, /No files selected/)
assert.match(fileOutput, /Choose file/)
assert.equal(fileCallbacks, 0)
console.log(
  'File selection server rendering stays empty and does not request changes.',
)

const translatedFile = await renderToString(() =>
  createComponent(FileInput, {
    label: 'Attachment',
    files: [],
    messages: { noFiles: 'Sin archivos', chooseFile: 'Elegir archivo' },
    onFilesChange: () => fileCallbacks++,
  }),
)
assert.match(translatedFile, /Sin archivos/)
assert.match(translatedFile, /Elegir archivo/)
let numberCallbacks = 0
const translatedNumber = await renderToString(() =>
  createComponent(NumberInput, {
    'aria-label': 'Amount',
    allowEmpty: false,
    messages: { requiredError: 'Número obligatorio' },
    onValueChange: () => numberCallbacks++,
    onValidityChange: () => numberCallbacks++,
  }),
)
assert.match(translatedNumber, /Número obligatorio/)
assert.equal(fileCallbacks, 0)
assert.equal(numberCallbacks, 0)
console.log(
  'File and number message overrides render without application callbacks.',
)

let contextViews = 0,
  footerViews = 0
const workspaceOutput = await renderToString(() =>
  LayoutView({
    description: {
      id: 'organization',
      title: 'ACME',
      panels: [],
      context: [{ id: 'context', view: 'context' }],
      footer: [{ id: 'footer', view: 'footer' }],
    },
    bindings: {
      views: {
        context: () => {
          contextViews++
          return 'Project menu'
        },
        footer: () => {
          footerViews++
          return 'Ready'
        },
      },
    },
  }),
)
assert.match(workspaceOutput, /Project menu/)
assert.match(workspaceOutput, /<footer\b/)
assert.equal(contextViews, 1)
assert.equal(footerViews, 1)
for (const present of [true, false]) {
  const output = await renderToString(() =>
    LayoutView({
      description: {
        id: 'empty-footer',
        panels: [],
        ...(present ? { footer: [] } : {}),
      },
      bindings: { views: {} },
    }),
  )
  assert.equal(/<footer\b/.test(output), present)
}
console.log(
  'Workspace regions render once and keep empty footers distinct from absent footers.',
)

const { Table: SelectionTable, createTableSelection } =
  await import('@wfe/components/table')
let selectionCopyReads = 0
const selectionOutput = await renderToString(() => {
  const table = createNativeTable({
    source: { ids: () => ['a', 'b'], get: (id) => ({ name: id }) },
    columns: [{ id: 'name', accessorKey: 'name' }],
  })
  const selection = createTableSelection({
    rows: () => table.getRowIds(),
    columns: () => ['name'],
    getText: ({ row }) => {
      selectionCopyReads++
      return row
    },
    defaultValue: {
      anchor: { row: 'a', column: 'name' },
      focus: { row: 'b', column: 'name' },
    },
  })
  return SelectionTable({
    table,
    selection,
    accessibleLabel: 'Selected server records',
  })
})
assert.equal(selectionCopyReads, 0)
assert.match(selectionOutput, /Selected server records/)
assert.match(
  selectionOutput.replace(/<!--[\s\S]*?-->/g, ''),
  /2 rows by 1 columns selected/,
)
assert.equal((selectionOutput.match(/aria-live="polite"/g) ?? []).length, 1)
assert.equal(selectionOutput.includes('data-native-cell-selection'), false)
console.log(
  'SSR table selection renders one status without DOM effects or copy reads',
)

let shellRequests = 0
const shellDescription = defineShell({
  id: 'server-shell',
  title: 'Workspace',
  audiences: [{ id: 'work', label: 'Work' }],
  routes: [{ id: 'records', label: 'Records & reports', view: 'records' }],
})
const shellOutput = await renderToString(() =>
  createComponent(ShellView, {
    description: shellDescription,
    bindings: {
      audience: () => 'work',
      route: () => 'records',
      href: () => '#records',
      views: { records: () => 'Page content' },
      onNavigate: () => {
        shellRequests++
      },
      onAudienceChange: () => {
        shellRequests++
      },
    },
  }),
)
assert.match(shellOutput, /Records &amp; reports/)
assert.match(shellOutput, /Page content/)
assert.match(shellOutput, /href="#records"/)
assert.match(shellOutput, /aria-current="page"/)
assert.equal(shellRequests, 0)
console.log(
  'Described shell renders public metadata and page content without navigation requests.',
)

const reusedShellDescription = defineShell({
  ...shellDescription,
  id: 'shared shell metadata',
})
const reusedShellOutput = await renderToString(() =>
  [0, 1].map(() =>
    createComponent(ShellView, {
      description: reusedShellDescription,
      bindings: {
        audience: () => 'work',
        route: () => 'records',
        href: () => '#records',
        views: { records: () => 'Repeated page' },
        onNavigate() {
          shellRequests++
        },
        onAudienceChange() {
          shellRequests++
        },
      },
    }),
  ),
)
const reusedIds = [...reusedShellOutput.matchAll(/\sid="([^"]*)"/g)].map(
  (match) => match[1],
)
assert.ok(reusedIds.length > 0)
assert.equal(new Set(reusedIds).size, reusedIds.length)
assert.ok(reusedIds.every((id) => id.length > 0 && !/\s/.test(id)))
assert.equal((reusedShellOutput.match(/Repeated page/g) ?? []).length, 2)
for (const [, target] of reusedShellOutput.matchAll(/aria-controls="([^"]+)"/g))
  for (const id of target.split(/\s+/)) assert.ok(reusedIds.includes(id))
assert.equal(reusedShellDescription.id, 'shared shell metadata')
assert.equal(shellRequests, 0)

let gridRequests = 0
const gridOutput = await renderToString(() =>
  createComponent(GridView, {
    description: {
      id: 'grid',
      title: 'Access & review',
      rows: [{ id: 'a /[]', label: 'Alpha & review' }],
      columns: [{ id: 'view', label: 'View', readOnly: true }],
    },
    bindings: {
      value: () => true,
      onValueChange: () => {
        gridRequests++
      },
    },
  }),
)
assert.match(gridOutput, /<caption[^>]*>Access &amp; review<\/caption>/)
assert.match(gridOutput, /scope="row"/)
assert.match(gridOutput, /scope="col"/)
assert.match(
  gridOutput,
  /aria-labelledby="[^"]+-row-61-20-2f-5b-5d [^"]+-column-76-69-65-77"/,
)
assert.match(gridOutput, /type="checkbox"/)
assert.match(gridOutput, /checked/)
assert.equal(gridRequests, 0)

const tileOutput = await renderToString(() =>
  createComponent(TileRow, {
    children: createComponent(StatusTile, {
      label: 'Available & ready',
      value: 1250,
      format: 'number-grouped',
      state: 'ok',
      detail: 'Full detail & context',
    }),
  }),
)
assert.match(tileOutput, /ui-dashboard-grid/)
assert.match(tileOutput, /ui-status-tile/)
assert.match(tileOutput, /Available &amp; ready/)
assert.match(tileOutput, /1,250/)
assert.match(tileOutput, /data-state="ok"/)
assert.match(tileOutput, /data-tone="success"/)
assert.match(tileOutput, /Full detail &amp; context/)

let labelRequests = 0
const unlabeledOutput = await renderToString(() => {
  const values = () => ({ name: 'Raw value' })
  const form = createForm({
    values,
    defaults: values,
    onValuesChange: () => {
      labelRequests++
    },
    validate: () => ({}),
    onSubmit: () => {
      labelRequests++
      return { ok: true }
    },
  })
  return createComponent(FormView, {
    description: {
      id: 'unlabeled',
      fields: [{ field: 'name', control: 'text' }],
      submit: { id: 'save' },
      actions: [{ id: 'clear' }],
    },
    bindings: {
      form,
      actions: {
        clear: {
          run: () => {
            labelRequests++
          },
        },
      },
    },
  })
})
assert.match(unlabeledOutput, />name<\/label>/)
assert.match(unlabeledOutput, />save<\/button>/)
assert.match(unlabeledOutput, />clear<\/button>/)
assert.match(unlabeledOutput, /value="Raw value"/)
assert.equal(labelRequests, 0)

let formatRequests = 0
const formattedOutput = await renderToString(() => {
  const values = { code: '0123456789abcdef', active: false, day: '2024-02-29' }
  const form = createForm({
    values: () => values,
    defaults: () => values,
    onValuesChange() {
      formatRequests++
    },
    validate: () => ({}),
    onSubmit() {
      formatRequests++
      return { ok: true }
    },
  })
  return createComponent(FormView, {
    description: {
      id: 'formatted-ssr',
      fields: [
        {
          field: 'code',
          control: 'text',
          format: 'short-hash',
          help: 'Full identifier',
        },
        { field: 'active', control: 'checkbox', format: 'boolean-symbol' },
        {
          field: 'day',
          control: 'text',
          format: 'date',
          formatOptions: { dateFormat: 'dd/MM/yyyy' },
        },
      ],
    },
    bindings: { form, readOnly: () => true },
  })
})
assert.equal((formattedOutput.match(/<output /g) ?? []).length, 3)
assert.match(formattedOutput, /aria-live="off"/)
assert.match(formattedOutput, /aria-describedby="[^"]+"/)
assert.match(formattedOutput, /title="0123456789abcdef"/)
assert.match(formattedOutput, /01234567</)
assert.match(formattedOutput, /aria-label="No"/)
assert.match(formattedOutput, /29\/02\/2024/)
assert.equal(formatRequests, 0)
console.log(
  'Generated read-only formats render named outputs without change or submit requests.',
)

const repeatedServerRows = [{ key: 'first', name: 'First', quantity: 0 }]
let repeatedServerRequests = 0
const repeatedServerOutput = await renderToString(() => {
  const initial = { entries: repeatedServerRows }
  const form = createForm({
    values: () => initial,
    defaults: () => initial,
    onValuesChange() {
      repeatedServerRequests++
    },
    validate() {
      repeatedServerRequests++
      return {}
    },
    onSubmit() {
      repeatedServerRequests++
      return { ok: true }
    },
  })
  return `${form.values.entries[0].name}: ${form.values.entries[0].quantity}`
})
assert.equal(repeatedServerOutput, 'First: 0')
assert.equal(repeatedServerRequests, 0)
assert.equal(Object.isFrozen(repeatedServerRows), false)
assert.equal(Object.isFrozen(repeatedServerRows[0]), false)
console.log(
  'Repeated form records render without callbacks or freezing application rows.',
)

let repeatedViewRequests = 0
const repeatedViewOutput = await renderToString(() => {
  const values = {
    entries: [
      { key: 'first', name: 'First', quantity: 0 },
      { key: 'second', name: 'Second', quantity: null },
    ],
  }
  const form = createForm({
    values: () => values,
    defaults: () => values,
    onValuesChange() {
      repeatedViewRequests++
    },
    validate: () => ({}),
    onSubmit() {
      repeatedViewRequests++
      return { ok: true }
    },
  })
  return createComponent(FormView, {
    description: {
      id: 'repeated-view-ssr',
      fields: [
        {
          field: 'entries',
          control: 'repeat',
          fields: [
            { field: 'name', control: 'text' },
            { field: 'quantity', control: 'number', empty: 'null' },
          ],
        },
      ],
      submit: { id: 'save' },
    },
    bindings: {
      form,
      repeated: {
        entries: {
          rowKey: (row) => row.key,
          createRow() {
            repeatedViewRequests++
            return { key: 'new', name: '', quantity: null }
          },
        },
      },
    },
  })
})
assert.equal((repeatedViewOutput.match(/<fieldset /g) ?? []).length, 3)
assert.match(repeatedViewOutput, /value="First"/)
assert.match(repeatedViewOutput, /value="Second"/)
assert.match(repeatedViewOutput, /data-generator-row="first"/)
assert.match(repeatedViewOutput, /Add row/)
const repeatedViewIds = [...repeatedViewOutput.matchAll(/\bid="([^"]+)"/g)].map(
  (match) => match[1],
)
assert.equal(new Set(repeatedViewIds).size, repeatedViewIds.length)
assert.equal(repeatedViewRequests, 0)
console.log(
  'Generated repeated groups render shared controls without factories or change callbacks.',
)

let recordViewCallbacks = 0
const { DetailView, DeleteView } = await import('@wfe/generator')
const detailOutput = await renderToString(() =>
  createComponent(DetailView, {
    description: {
      id: 'detail-ssr',
      fields: [
        { field: 'key', format: 'short-hash' },
        { field: 'active', format: 'boolean-symbol' },
      ],
      actions: [{ id: 'open' }],
    },
    bindings: {
      record: () => ({ key: '0123456789abcdef', active: true }),
      actions: {
        open: {
          run() {
            recordViewCallbacks++
          },
        },
      },
    },
  }),
)
assert.match(detailOutput, /01234567/)
assert.match(detailOutput, /aria-label="0123456789abcdef"/)
assert.match(detailOutput, /aria-label="Yes"/)
assert.doesNotMatch(detailOutput, /<form|<input/)
const deleteOutput = await renderToString(() =>
  createComponent(DeleteView, {
    description: {
      id: 'delete-ssr',
      title: 'Delete record?',
      confirmation: 'Delete this record?',
    },
    bindings: {
      recordKey: () => 'first',
      onConfirm() {
        recordViewCallbacks++
      },
    },
  }),
)
assert.match(deleteOutput, /Delete/)
assert.doesNotMatch(deleteOutput, /role="alertdialog"/)
assert.equal(recordViewCallbacks, 0)
console.log(
  'Generated detail and delete views render without invoking application actions.',
)

await assert.rejects(
  async () =>
    await renderToString(() =>
      createComponent(DetailView, {
        description: { id: 'missing-record-ssr', fields: [] },
        bindings: { record: () => undefined },
      }),
    ),
  /detail view requires one record/,
)
for (const invalidKey of ['', Infinity]) {
  await assert.rejects(
    async () =>
      await renderToString(() =>
        createComponent(DeleteView, {
          description: {
            id: 'invalid-key-ssr',
            title: 'Delete?',
            confirmation: 'Delete this record?',
          },
          bindings: {
            recordKey: () => invalidKey,
            onConfirm() {
              recordViewCallbacks++
            },
          },
        }),
      ),
    /nonempty string or finite number key/,
  )
}
assert.equal(recordViewCallbacks, 0)

const themeOutput = await renderToString(() =>
  createComponent(Theme, { mode: 'dark', children: 'Themed record' }),
)
assert.ok(themeOutput.includes('ui-theme'))
assert.ok(themeOutput.includes('data-ui-mode="dark"'))
assert.ok(themeOutput.includes('data-ui-tokens'))
assert.equal((themeOutput.match(/data-ui-theme-owner/g) ?? []).length, 1)
assert.equal((themeOutput.match(/data-ui-portal-root/g) ?? []).length, 1)
assert.ok(themeOutput.includes('Themed record'))
assert.ok(themeOutput.includes('data-ui-density="default"'))
for (const density of ['compact', 'comfortable']) {
  const output = await renderToString(() =>
    createComponent(Theme, { density, children: 'Explicit density' }),
  )
  assert.ok(output.includes(`data-ui-density="${density}"`))
}

for (const preset of themePresets.filter((preset) => preset !== 'default')) {
  const output = await renderToString(() =>
    createComponent(Theme, { preset, children: 'Plain themed record' }),
  )
  assert.ok(output.includes(`data-ui-preset="${preset}"`))
  assert.equal((output.match(/data-ui-theme-owner/g) ?? []).length, 1)
  assert.equal((output.match(/data-ui-portal-root/g) ?? []).length, 1)
  assert.ok(output.includes('Plain themed record'))
}

const embeddedShell = await renderToString(() =>
  createComponent(DashboardShell, {
    mainAs: 'section',
    mainLabel: 'Embedded content',
    children: 'Nested example',
  }),
)
assert.ok(!embeddedShell.includes('data-ui-density='))
assert.ok(!embeddedShell.includes('data-ui-responsive-ready'))
assert.ok(!embeddedShell.includes('data-navigation-drawer'))
assert.match(
  embeddedShell,
  /<section[^>]*class="ui-dashboard-main"[^>]*aria-label="Embedded content"/,
)
assert.doesNotMatch(embeddedShell, /<main[\s>]/)

const entryOutput = await renderToString(() =>
  createComponent(EntryPanel, { children: 'Entry content' }),
)
assert.match(entryOutput, /ui-entry-panel-surface/)
assert.match(entryOutput, /Entry content/)
assert.doesNotMatch(entryOutput, /<form|<main/)

const omittedControls = await renderToString(() =>
  createComponent(TableWorkspace, {
    controlsEnabled: false,
    get controls() {
      throw new Error('Disabled table controls must not mount')
    },
    children: 'Table results',
  }),
)
assert.ok(omittedControls.includes('Table results'))
assert.ok(!omittedControls.includes('table-controls-toggle'))
assert.ok(!omittedControls.includes('<aside'))

const omittedFrames = await renderToString(() =>
  createComponent(TableWorkspace, {
    headerEnabled: false,
    footerEnabled: false,
    get controls() {
      throw new Error('Headerless controls must not mount')
    },
    get resultsHeader() {
      throw new Error('Disabled table title must not mount')
    },
    get controlsHeader() {
      throw new Error('Disabled header actions must not mount')
    },
    get footer() {
      throw new Error('Disabled table footer must not mount')
    },
    get footerActions() {
      throw new Error('Disabled footer actions must not mount')
    },
    children: 'Table results without frames',
  }),
)
assert.ok(omittedFrames.includes('Table results without frames'))
assert.doesNotMatch(omittedFrames, /<header|<footer|<aside/)

// Shared Field associations must exist in server markup before hydration.
const {
  Field,
  Label,
  HelpText,
  FieldError,
  Checkbox,
  Switch,
  RadioGroup,
  Select,
  Combobox,
} = await import('@wfe/components')
for (const Choice of [Select, Combobox]) {
  for (const multiple of [false, true]) {
    let requests = 0
    const output = await renderToString(() =>
      createComponent(Choice, {
        options: ['Alpha', 'Beta'],
        value: multiple ? ['Beta'] : 'Beta',
        multiple,
        name: 'server-choice',
        onValueChange: () => requests++,
        get children() {
          return createComponent(Choice.HiddenSelect, {})
        },
      }),
    )
    const option = output.match(/<option\b[^>]*value="Beta"[^>]*>/)?.[0]
    assert.ok(option, 'Accepted option exists before hydration')
    assert.match(
      option,
      /\sselected(?:[\s=>])/,
      'Accepted option is selected on the server',
    )
    assert.equal(requests, 0)
  }
}
for (const family of ['checkbox', 'switch', 'radio', 'select', 'combobox']) {
  const target = `compound-ssr-${family}`
  const label = `${target}-label`
  const help = `${target}-help`
  const error = `${target}-error`
  let constructions = 0
  let changes = 0
  const changed = () => {
    changes++
  }
  function CountedTarget(props) {
    constructions++
    return createComponent(props.component, props.attributes)
  }
  const targetControl = (component, attributes) =>
    createComponent(CountedTarget, { component, attributes })
  const output = await renderToString(() =>
    createComponent(Field, {
      disabled: true,
      readonly: true,
      required: true,
      invalid: true,
      get children() {
        const control =
          family === 'checkbox'
            ? createComponent(Checkbox, {
                checked: true,
                onChange: changed,
                get children() {
                  return targetControl(Checkbox.Input, { id: target })
                },
              })
            : family === 'switch'
              ? createComponent(Switch, {
                  checked: true,
                  onChange: changed,
                  get children() {
                    return targetControl(Switch.Input, { id: target })
                  },
                })
              : family === 'radio'
                ? createComponent(RadioGroup, {
                    id: target,
                    value: 'Alpha',
                    onChange: changed,
                    get children() {
                      return createComponent(RadioGroup.Item, {
                        value: 'Alpha',
                        get children() {
                          return targetControl(RadioGroup.ItemInput, {})
                        },
                      })
                    },
                  })
                : family === 'select'
                  ? createComponent(Select, {
                      options: ['Alpha'],
                      value: 'Alpha',
                      onChange: changed,
                      get children() {
                        return targetControl(Select.Trigger, {
                          id: target,
                          children: 'Alpha',
                        })
                      },
                    })
                  : createComponent(Combobox, {
                      options: ['Alpha'],
                      value: 'Alpha',
                      onChange: changed,
                      get children() {
                        return targetControl(Combobox.Input, { id: target })
                      },
                    })
        return [
          createComponent(Label, { id: label, children: 'Compound label' }),
          control,
          createComponent(HelpText, { id: help, children: 'Compound help' }),
          createComponent(FieldError, {
            id: error,
            children: 'Compound error',
          }),
        ]
      },
    }),
  )
  assert.equal(
    constructions,
    1,
    `${family} constructs its native target component once`,
  )
  assert.equal(
    changes,
    0,
    `${family} does not request a change during server rendering`,
  )
  const tag = output.match(new RegExp(`<[^>]* id="${target}"[^>]*>`))?.[0]
  assert.ok(tag, `${family} renders its target`)
  assert.match(tag, /aria-invalid="true"/)
  assert.ok(
    tag.includes(help) && tag.includes(error),
    `${family} renders both description associations`,
  )
  assert.ok(tag.includes(label), `${family} includes the Field label`)
  if (family !== 'radio')
    assert.ok(
      output.includes(`for="${target}"`),
      `${family} labels its actual control`,
    )
  else
    assert.ok(
      !output.includes(`for="${target}"`),
      'Radio group uses its accessible group name',
    )
}

for (const customId of [undefined, 'deferred-custom-input']) {
  let constructions = 0
  let changes = 0
  const fieldId = customId ? 'deferred-custom-field' : 'deferred-default-field'
  const target = customId ?? `${fieldId}-control`
  function CountedInput() {
    constructions++
    return createComponent(Checkbox.Input, {})
  }
  function DeferredChoice() {
    return createComponent(Checkbox, {
      checked: true,
      onChange: () => {
        changes++
      },
      get children() {
        return createComponent(CountedInput, {})
      },
    })
  }
  const output = await renderToString(() =>
    createComponent(Field, {
      id: fieldId,
      controlId: customId,
      invalid: true,
      get children() {
        return [
          createComponent(Label, { children: 'Deferred choice' }),
          createComponent(Show, {
            when: true,
            get children() {
              return createComponent(DeferredChoice, {})
            },
          }),
          createComponent(HelpText, {
            id: `${fieldId}-help`,
            children: 'Help',
          }),
          createComponent(FieldError, {
            id: `${fieldId}-error`,
            children: 'Error',
          }),
        ]
      },
    }),
  )
  const input = output.match(
    new RegExp(`<input[^>]* id="${target}"[^>]*>`),
  )?.[0]
  assert.ok(input, 'Deferred target inherits the Field target ID')
  assert.ok(
    output.includes(`for="${target}"`),
    'Deferred control has an associated Field label',
  )
  assert.ok(
    input.includes(`${fieldId}-help`) && input.includes(`${fieldId}-error`),
    'Deferred control retains description associations',
  )
  const ids = [...output.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])
  assert.equal(
    new Set(ids).size,
    ids.length,
    'Deferred composition emits unique IDs',
  )
  assert.equal(constructions, 1, 'Deferred native target is constructed once')
  assert.equal(
    changes,
    0,
    'Deferred construction does not emit change requests',
  )
}

const translatedViews = await import('@wfe/generator')
const detailMessagesOutput = await renderToString(() =>
  createComponent(translatedViews.DetailView, {
    description: {
      id: 'translated-detail',
      fields: [{ field: 'name', label: 'Person' }],
    },
    messages: { loading: 'Cargando' },
    bindings: {
      record: () => ({ name: 'Ada' }),
      status: () => ({ loading: true }),
    },
  }),
)
assert.match(detailMessagesOutput, /Cargando/)
assert.match(detailMessagesOutput, /Person/)
const deleteMessagesOutput = await renderToString(() =>
  createComponent(translatedViews.DeleteView, {
    description: {
      id: 'translated-delete',
      title: 'Application title',
      confirmation: 'Application confirmation',
    },
    messages: { delete: 'Eliminar' },
    bindings: {
      recordKey: () => 'a',
      onConfirm: () => {
        throw new Error('SSR must not confirm')
      },
    },
  }),
)
assert.match(deleteMessagesOutput, /Eliminar/)
const shellMessagesOutput = await renderToString(() =>
  createComponent(ShellView, {
    messages: {
      audience: 'Audiencia',
      breadcrumbs: 'Ruta',
      navigationLabel: 'Menú',
    },
    description: {
      id: 'translated-shell',
      audiences: [{ id: 'a', label: 'Application audience' }],
      routes: [{ id: 'home', label: 'Application home', view: 'page' }],
    },
    bindings: {
      audience: () => 'a',
      route: () => 'home',
      href: () => '/home',
      views: { page: () => 'Page' },
      onAudienceChange: () => {
        throw new Error('SSR must not change audience')
      },
      onNavigate: () => {
        throw new Error('SSR must not navigate')
      },
    },
  }),
)
assert.match(shellMessagesOutput, /Audiencia/)
assert.match(shellMessagesOutput, /Ruta/)
assert.match(shellMessagesOutput, /Menú/)

// Node exports must render registrations without constructing browser managers.
const {
  createDragDrop,
  createDraggable,
  createDroppable,
  DragHandle,
  DragDropFeedback,
  DragPreview,
} = await import('@wfe/components/dnd')
const { createSortable } = await import('@wfe/components/sortable')
const { KanbanBoard, KanbanColumn, KanbanItem } =
  await import('@wfe/components/kanban')
const dragWarnings = []
let dragOutput
try {
  console.warn = (...args) => dragWarnings.push(args.map(String).join(' '))
  dragOutput = await renderToString(() => {
    const forbiddenRequest = () => {
      throw new Error('SSR must not dispatch a move')
    }
    const scope = createDragDrop({ onDrop: forbiddenRequest })
    const source = createDraggable(scope, {
      id: 'source',
      label: 'Server source',
      data: null,
    })
    createDroppable(scope, { id: 'target', label: 'Server target', data: null })
    assert.equal(scope.operation(), null)
    assert.equal(scope.requestDrop('source', 'target'), false)
    const sortable = createSortable({
      containers: [{ id: 'lane', items: ['record'] }],
      onMove: forbiddenRequest,
    })
    return [
      createComponent(DragHandle, {
        drag: source,
        label: 'Move server source',
      }),
      createComponent(DragDropFeedback, {
        scope,
        instructionsId: 'server-drag-help',
      }),
      createComponent(DragPreview, { scope }),
      createComponent(KanbanBoard, {
        'aria-label': 'Server board',
        get children() {
          return createComponent(KanbanColumn, {
            id: 'lane',
            title: 'Server lane',
            sortable,
            get children() {
              return createComponent(KanbanItem, {
                id: 'record',
                label: 'Server record',
                sortable,
                children: 'Server record content',
              })
            },
          })
        },
      }),
    ]
  })
} finally {
  console.warn = originalWarn
}
assert.deepEqual(dragWarnings, [])
assert.match(dragOutput, /Move server source/)
assert.match(dragOutput, /Server lane/)
assert.match(dragOutput, /Server record content/)
assert.match(dragOutput, /server-drag-help/)
assert.doesNotMatch(dragOutput, /ui-dnd-preview/)

const { Gantt } = await import('@wfe/components/gantt')
const ganttWarnings = []
let ganttOutput
try {
  console.warn = (...args) => ganttWarnings.push(args.map(String).join(' '))
  ganttOutput = await renderToString(() =>
    createComponent(Gantt, {
      label: 'Server schedule',
      rows: [{ id: 'team', label: 'Server team' }],
      intervals: [
        {
          id: 'task',
          rowId: 'team',
          label: 'Server interval',
          start: new Date('2026-10-03T00:00:00Z'),
          end: new Date('2026-10-04T00:00:00Z'),
        },
      ],
      range: {
        start: new Date('2026-10-01T00:00:00Z'),
        end: new Date('2026-10-08T00:00:00Z'),
      },
      timeZone: 'UTC',
      onSelectionChange: () =>
        assert.fail('SSR must not request Gantt selection'),
      onChange: () => assert.fail('SSR must not request Gantt edits'),
    }),
  )
} finally {
  console.warn = originalWarn
}
assert.deepEqual(ganttWarnings, [])
assert.match(ganttOutput, /Server schedule/)
assert.match(ganttOutput, /Server team/)
assert.match(ganttOutput, /data-interval="task"/)
assert.match(ganttOutput, /Server interval/)
assert.doesNotMatch(ganttOutput, /ui-dnd-preview/)

const { EventCalendar } = await import('@wfe/components/event-calendar')
const eventCalendarWarnings = []
let eventCalendarOutput
try {
  console.warn = (...args) =>
    eventCalendarWarnings.push(args.map(String).join(' '))
  const record = {
    id: 'pilot',
    label: 'Pilot rollout',
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-13',
  }
  eventCalendarOutput = await renderToString(() =>
    createComponent(EventCalendar, {
      now: new Date('2026-11-12T01:00Z'),
      defaultDate: '2026-11-12',
      timeZone: 'America/New_York',
      locale: 'en-US',
      events: [
        record,
        { ...record },
        { ...record, id: 'training', label: 'Training' },
      ],
      onRangeChange: () =>
        assert.fail('Server rendering must not report a range'),
    }),
  )
} finally {
  console.warn = originalWarn
}
assert.deepEqual(eventCalendarWarnings, [])
assert.match(eventCalendarOutput, /role="grid" aria-label="November 2026"/)
assert.equal((eventCalendarOutput.match(/role="gridcell"/g) ?? []).length, 42)
const calendarMarkup = JSDOM.fragment(eventCalendarOutput)
const currentCalendarDates = calendarMarkup.querySelectorAll(
  '[aria-current="date"]',
)
assert.equal(currentCalendarDates.length, 1)
assert.equal(currentCalendarDates[0].getAttribute('role'), 'gridcell')
assert.equal(currentCalendarDates[0].dataset.calendarDay, '2026-11-11')
assert.equal(currentCalendarDates[0].querySelector('button'), null)
assert.match(
  eventCalendarOutput,
  /aria-label="1 more event on Thursday, November 12, 2026"/,
)
assert.match(eventCalendarOutput, /data-event-id="pilot"/)
assert.doesNotMatch(eventCalendarOutput, /role="dialog"/)

const editableCalendarOutput = await renderToString(() =>
  createComponent(EventCalendar, {
    now: new Date('2026-11-12T08:00Z'),
    events: [
      {
        id: 'server-edit',
        label: 'Server edit',
        allDay: true,
        start: '2026-11-12',
        end: '2026-11-13',
      },
    ],
    selection: null,
    onSelectionChange: () => assert.fail('SSR must not request a selection'),
    onCreate: () => assert.fail('SSR must not request event creation'),
    onChange: () => assert.fail('SSR must not request an event edit'),
    canEdit: () => assert.fail('SSR must not propose an event edit'),
  }),
)
assert.match(editableCalendarOutput, /data-slot="event-calendar-edit-handle"/)
assert.doesNotMatch(
  editableCalendarOutput,
  /data-calendar-preview|data-calendar-selected|role="menu"/,
)

for (const [zone, date, instant, slotCount] of [
  ['UTC', '2026-11-12', '2026-11-12T09:30Z', 48],
  ['America/New_York', '2026-11-01', '2026-11-01T06:30Z', 50],
  ['Australia/Lord_Howe', '2026-10-04', '2026-10-03T15:45Z', 47],
]) {
  for (const view of ['month', 'week', 'day', 'agenda']) {
    const start = new Date(instant)
    const markup = await renderToString(() =>
      createComponent(EventCalendar, {
        label: 'Zone schedule',
        defaultView: view,
        defaultDate: date,
        timeZone: zone,
        locale: 'en-US',
        now: start,
        events: [
          {
            id: 'ssr',
            label: 'Server booking',
            allDay: false,
            start,
            end: new Date(+start + 30 * 60_000),
          },
        ],
        onRangeChange: () =>
          assert.fail('Server rendering must not report a range'),
      }),
    )
    assert.match(markup, new RegExp(`data-view="${view}"`))
    assert.match(markup, /data-event-id="ssr"/)
    assert.doesNotMatch(markup, /role="dialog"/)
    if (view === 'week' || view === 'day') {
      const slots = markup.match(/data-slot="event-calendar-time-slot"/g) ?? []
      assert.equal(
        slots.length,
        view === 'week' ? 6 * 48 + slotCount : slotCount,
      )
      assert.match(markup, /data-slot="event-calendar-now-indicator"/)
    }
    if (view === 'agenda') {
      assert.match(markup, /role="list"/)
      assert.match(markup, /aria-setsize="1"/)
    }
  }
}
