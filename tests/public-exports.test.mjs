import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { test } from 'node:test'

import * as components from '@wfe/components'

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
