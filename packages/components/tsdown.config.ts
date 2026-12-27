import { cp, mkdir, readdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { defineConfig } from 'tsdown'
import solid from '@solidjs/vite-plugin'

async function copyAssets(outDir: string) {
  await cp('src/styles', resolve(outDir, 'styles'), {
    recursive: true,
    filter: (path) => !/\.tsx?$/.test(path),
  })
  await mkdir(resolve(outDir, 'tree'), { recursive: true })
  await cp('src/tree/LICENSE', resolve(outDir, 'tree/LICENSE'))
  await cp('src/tree/provenance.json', resolve(outDir, 'tree/provenance.json'))
  await mkdir(resolve(outDir, 'diagram'), { recursive: true })
  await cp('src/diagram/LICENSE', resolve(outDir, 'diagram/LICENSE'))
  for (const file of await readdir('src/vendor', { recursive: true })) {
    if (!/\/LICENSE[^/]*$/.test(file)) continue
    const destination = resolve(outDir, 'vendor', file)
    await mkdir(dirname(destination), { recursive: true })
    await cp(resolve('src/vendor', file), destination)
  }
}

const shared = {
  entry: [
    './src/components/Icon.tsx',
    './src/components/FormLayout.tsx',
    './src/components/SummaryList.tsx',
    './src/components/DateTimePicker.tsx',
    './src/components/TimePicker.tsx',
    './src/utils/valueFormat.ts',
    './src/tree/Tree.tsx',
    './src/slider/index.ts',
    './src/toggle/index.ts',
    './src/locale/index.tsx',
    './src/markdown/index.ts',
    './src/markdown-editor/index.ts',
    './src/calendar/index.ts',
    './src/context-menu/index.ts',
    './src/chart/index.ts',
    './src/chart/canvas.ts',
    './src/chart/statistics.ts',
    './src/chart/hierarchy.ts',
    './src/chart/flow.ts',
    './src/chart/spatial.ts',
    './src/chart/geo.ts',
    './src/diagram/index.ts',
    './src/gantt/index.ts',
    './src/event-calendar/index.ts',
    './src/dnd/index.ts',
    './src/sortable/index.ts',
    './src/kanban/index.tsx',
    './src/icons/index.ts',
    './src/search/index.ts',
    './src/theme/index.ts',
    './src/components/FileInput.tsx',
    './src/components/Resizable.tsx',
    './src/components/Accordion.tsx',
    './src/components/AlertDialog.tsx',
    './src/components/Avatar.tsx',
    './src/components/Checkbox.tsx',
    './src/components/Combobox.tsx',
    './src/components/ReferenceSelect.tsx',
    './src/command/index.ts',
    './src/components/Collapsible.tsx',
    './src/components/Dialog.tsx',
    './src/components/Display.tsx',
    './src/components/DropdownMenu.tsx',
    './src/components/HoverCard.tsx',
    './src/components/NativeFields.tsx',
    './src/components/LogViewport.tsx',
    './src/components/AttachmentList.tsx',
    './src/components/ImageCrop.tsx',
    './src/components/NumberInput.tsx',
    './src/components/DecimalInput.tsx',
    './src/components/OneTimeCodeInput.tsx',
    './src/components/Popover.tsx',
    './src/components/RadioGroup.tsx',
    './src/components/Select.tsx',
    './src/components/Sheet.tsx',
    './src/components/Switch.tsx',
    './src/components/Toast.tsx',
    './src/components/Tooltip.tsx',
    './src/components/Tabs.tsx',
    './src/components/Breadcrumbs.tsx',
    './src/index.ts',
    './src/layout/index.ts',
    './src/layout/Dashboard.tsx',
    './src/layout/SidebarGroup.tsx',
    './src/layout/SidebarLink.tsx',
    './src/styles/density.ts',
    './src/table/index.ts',
    './src/table/core.ts',
    './src/table/sort.tsx',
    './src/table/controls-pane.tsx',
    './src/table/column-filters.tsx',
    './src/table/search.tsx',
    './src/table/grouping.tsx',
    './src/table/tree-rows.tsx',
    './src/table/column-visibility.tsx',
    './src/table/column-order.tsx',
    './src/table/resize.tsx',
    './src/table/formatting.tsx',
    './src/table/client-pagination.tsx',
    './src/table/load-more.tsx',
    './src/table/views.tsx',
    './src/table/export.ts',
    './src/table/toolbar-commands.tsx',
    './src/table/row-controls.tsx',
    './src/table/details.tsx',
    './src/table/editing.ts',
    './src/table/row-selection.tsx',
    './src/table/cell-selection.tsx',
    './src/table/virtual-body.ts',
    './src/utils/nativeEvents.ts',
    './src/virtual/index.ts',
  ],
  format: ['esm'] as const,
  unbundle: true,
  sourcemap: false,
  clean: false,
  minify: false,
  fixedExtension: false,
  exports: false,
}

export default defineConfig([
  // tsdown cleans once before any config writes; only the client owns cleanup.
  {
    ...shared,
    plugins: [solid()],
    outDir: 'dist',
    clean: true,
    dts: true,
    hooks: { 'build:done': () => copyAssets('dist') },
  },
  {
    ...shared,
    outDir: 'dist',
    dts: false,
    inputOptions: { transform: { jsx: 'preserve' } },
    outExtensions: () => ({ js: '.jsx' }),
  },
  {
    ...shared,
    plugins: [solid({ solid: { generate: 'ssr', hydratable: true } })],
    outDir: 'dist/server',
    dts: false,
    hooks: { 'build:done': () => copyAssets('dist/server') },
  },
])
