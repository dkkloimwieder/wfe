import {
  accentColors,
  defaultDecorations,
  primaryColors,
  decorationColors,
  secondaryColors,
} from '../../shared/appearance/appearance'
import type { Decorations } from '../../shared/appearance/appearance'
import {
  previewScheme,
  schemeIndex,
} from '../../shared/settings/demoAppearance'
import { isThemePreset } from '../../shared/settings/settingsRecord'
import {
  defaultPrimaryChoice,
  defaultsForPreset,
  schemeForPreset,
  states,
} from '../../shared/appearance/galleryConfig'
import type {
  GalleryConfig,
  GalleryState,
} from '../../shared/appearance/galleryConfig'
export {
  states,
  layersForPreset,
  schemeForPreset,
  galleryPrimaryColor,
  galleryThemeOptions,
  defaults,
} from '../../shared/appearance/galleryConfig'
export type {
  GalleryConfig,
  GalleryState,
} from '../../shared/appearance/galleryConfig'
export const entries = [
  {
    id: 'blocks-tenant-admin',
    label: 'Tenant administration',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-records',
    label: 'Records workspace',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-dashboard',
    label: 'Platform dashboard',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-tenant-admin-sidebar',
    label: 'Tenant administration (sidebar)',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-records-sidebar',
    label: 'Records workspace (sidebar)',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-dashboard-sidebar',
    label: 'Platform dashboard (sidebar)',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-tenant-settings',
    label: 'Tenant settings',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-billing',
    label: 'Billing and usage',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-app-catalog',
    label: 'Application catalog',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-detail',
    label: 'User access',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-create-tenant',
    label: 'Create tenant',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-integrations',
    label: 'Integrations and webhooks',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-issue-tracker',
    label: 'Issue tracker',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-admin-app',
    label: 'Admin application',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-app',
    label: 'User application',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-home',
    label: 'Member home',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-support',
    label: 'Customer support portal',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-account',
    label: 'Account',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-preferences',
    label: 'Preferences',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-notifications',
    label: 'Notifications inbox',
    group: 'Blocks',
    states: ['normal'],
  },
  {
    id: 'blocks-user-invitation',
    label: 'Invitation and onboarding',
    group: 'Blocks',
    states: ['normal'],
  },
  { id: 'tree', label: 'Tree', group: 'Navigation', states: ['normal'] },
  {
    id: 'workflow',
    label: 'Workflow diagrams',
    group: 'Diagrams',
    states: ['normal'],
  },
  {
    id: 'erd',
    label: 'Entity relationships',
    group: 'Diagrams',
    states: ['normal'],
  },
  {
    id: 'chart-bars',
    label: 'Bar charts',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-lines',
    label: 'Line and area charts',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-parts',
    label: 'Parts of a whole',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-distribution',
    label: 'Distributions',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-relation',
    label: 'Scatter and relation',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-radial',
    label: 'Polar coordinates',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-flow',
    label: 'Flow',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-maps',
    label: 'Maps and floor plans',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-large-data',
    label: 'Large data and zoom',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'chart-descriptions',
    label: 'Chart descriptions',
    group: 'Charts',
    states: ['normal'],
  },
  {
    id: 'calendar-ranges',
    label: 'Calendar ranges',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly'],
  },
  {
    id: 'toggles',
    label: 'Toggles and groups',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly'],
  },
  {
    id: 'one-time-code',
    label: 'One-time-code input',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly', 'invalid'],
  },
  {
    id: 'sliders',
    label: 'Sliders and ranges',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly', 'invalid'],
  },
  {
    id: 'context-menu',
    label: 'Context menus',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'commands',
    label: 'Commands and search',
    group: 'Navigation',
    states: ['normal'],
  },
  {
    id: 'themes',
    label: 'Theme boundaries',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'event-calendar',
    label: 'Event calendar',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'week-scheduler',
    label: 'Week scheduler',
    group: 'Components',
    states: ['normal'],
  },
  { id: 'gantt', label: 'Gantt', group: 'Components', states: ['normal'] },
  {
    id: 'drag-and-drop',
    label: 'Drag and drop',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'kanban',
    label: 'Issue board',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'task-board',
    label: 'Task board',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'decoration-geometry',
    label: 'Decoration geometry',
    group: 'Components',
    states: ['normal'],
  },
  { id: 'icons', label: 'Icons', group: 'Components', states: ['normal'] },
  {
    id: 'input-decoration',
    label: 'Input decoration',
    group: 'Forms',
    states: ['normal'],
  },
  {
    id: 'form-actions',
    label: 'Form actions',
    group: 'Forms',
    states: ['normal'],
  },
  {
    id: 'repeated-fields',
    label: 'Decimal and repeated fields',
    group: 'Forms',
    states: ['normal'],
  },
  {
    id: 'column-controls',
    label: 'Column controls and row actions',
    group: 'Tables',
    states: ['normal'],
  },
  {
    id: 'contexts',
    label: 'Context switcher',
    group: 'Navigation',
    states: ['normal'],
  },
  { id: 'entry', label: 'Entry panel', group: 'Layout', states: ['normal'] },
  {
    id: 'page-background',
    label: 'Page background',
    group: 'Layout',
    states: ['normal'],
  },
  {
    id: 'dashboard-layout',
    label: 'Dashboard layout',
    group: 'Layout',
    states: ['normal'],
  },
  {
    id: 'everything',
    label: 'Everything form',
    group: 'Forms',
    states: ['normal'],
  },
  { id: 'fields', label: 'Fields', group: 'Forms', states },
  {
    id: 'buttons',
    label: 'Buttons',
    group: 'Components',
    states: ['normal', 'disabled'],
  },
  { id: 'choices', label: 'Select and combobox', group: 'Forms', states },
  {
    id: 'reference-select',
    label: 'Reference select',
    group: 'Forms',
    states: ['normal'],
  },
  {
    id: 'booleans',
    label: 'Checkbox, switch and radio',
    group: 'Forms',
    states,
  },
  {
    id: 'numbers',
    label: 'Numbers',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly'],
  },
  {
    id: 'locale-direction',
    label: 'Locale and direction',
    group: 'Forms',
    states,
  },
  { id: 'colors', label: 'Color picker', group: 'Forms', states: ['normal'] },
  { id: 'dates', label: 'Date, time and datetime', group: 'Forms', states },
  {
    id: 'files',
    label: 'File selection',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly'],
  },
  {
    id: 'attachments',
    label: 'Attachment previews',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly', 'invalid'],
  },
  {
    id: 'image-crop',
    label: 'Image crop',
    group: 'Forms',
    states: ['normal', 'disabled', 'readonly', 'invalid'],
  },
  {
    id: 'tabs',
    label: 'Tabs',
    group: 'Navigation',
    states: ['normal', 'disabled'],
  },
  {
    id: 'breadcrumbs',
    label: 'Breadcrumbs',
    group: 'Navigation',
    states: ['normal'],
  },
  { id: 'step-list', label: 'Steps', group: 'Navigation', states: ['normal'] },
  {
    id: 'sidebar-links',
    label: 'Sidebar links',
    group: 'Navigation',
    states: ['normal'],
  },
  {
    id: 'collapsible',
    label: 'Collapsible',
    group: 'Layout',
    states: ['normal'],
  },
  { id: 'accordion', label: 'Accordion', group: 'Layout', states: ['normal'] },
  {
    id: 'resizable',
    label: 'Resizable panes',
    group: 'Layout',
    states: ['normal', 'disabled'],
  },
  {
    id: 'overlays',
    label: 'Popover, menu and tooltip',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'dialogs',
    label: 'Dialogs and confirmations',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'display',
    label: 'Display and status',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'toast-provider',
    label: 'Toast notifications',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'avatar',
    label: 'Avatar',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'hover-card',
    label: 'Hover card',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'meter',
    label: 'Usage meter',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'log-viewport',
    label: 'Message and log viewport',
    group: 'Components',
    states: ['normal', 'disabled', 'readonly', 'invalid'],
  },
  {
    id: 'markdown',
    label: 'Markdown viewer',
    group: 'Components',
    states: ['normal', 'disabled', 'readonly', 'invalid'],
  },

  {
    id: 'markdown-editor',
    label: 'Markdown editor',
    group: 'Components',
    states: ['normal', 'disabled', 'readonly', 'invalid'],
  },
  {
    id: 'summary-list',
    label: 'Summary list',
    group: 'Components',
    states: ['normal'],
  },
  {
    id: 'pagination',
    label: 'Pagination and header actions',
    group: 'Tables',
    states: ['normal'],
  },
  {
    id: 'table-load-more',
    label: 'Load more rows on scroll',
    group: 'Tables',
    states: ['normal'],
  },
  { id: 'table', label: 'Table', group: 'Tables', states: ['normal'] },
  {
    id: 'spreadsheet',
    label: 'Spreadsheet',
    group: 'Tables',
    states: ['normal'],
  },
  {
    id: 'table-many-columns',
    label: 'Table with many columns',
    group: 'Tables',
    states: ['normal'],
  },
  {
    id: 'display-table',
    label: 'Display-only table',
    group: 'Tables',
    states: ['normal'],
  },
  {
    id: 'subtables',
    label: 'Sub-tables',
    group: 'Tables',
    states: ['normal'],
  },
] as const
export type GalleryId = (typeof entries)[number]['id']
export type GalleryRoute = GalleryConfig & {
  id: GalleryId
  viewport: 'full' | 'tablet' | 'phone'
}
export function isBlockApp(
  id: GalleryId,
): id is 'blocks-admin-app' | 'blocks-user-app' {
  return id === 'blocks-admin-app' || id === 'blocks-user-app'
}
export const entryFor = (id: string | null) =>
  entries.find((entry) => entry.id === id) ??
  entries.find((entry) => entry.id === 'fields')!
const integer = (value: unknown, max: number) =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= max
export function galleryOverrides(url: URL) {
  const preset = url.searchParams.get('preset')
  return {
    preset: isThemePreset(preset) ? preset : undefined,
    scheme: previewScheme(url.searchParams.get('scheme')),
  }
}

export function readRoute(
  url: URL,
  fallback?: Pick<GalleryRoute, 'preset' | 'scheme'>,
): GalleryRoute {
  const id = entryFor(
    url.searchParams.get('gallery') ?? url.searchParams.get('galleryPreview'),
  ).id
  const choice = (key: string, max: number) => {
    const raw = url.searchParams.get(key)
    if (raw === null || !/^\d+$/.test(raw)) return undefined
    const n = Number(raw)
    return integer(n, max) ? n : undefined
  }
  const number = (key: string, fallback: number, max: number) =>
    choice(key, max) ?? fallback
  const override = galleryOverrides(url)
  const preset = override.preset ?? fallback?.preset ?? 'default'
  const presetConfig = defaultsForPreset(preset)
  const layers = presetConfig.layers
  const state = url.searchParams.get('state') as GalleryState
  const viewport = url.searchParams.get('viewport')
  return {
    id,
    preset,
    decorations: {
      secondary: number(
        'secondary',
        presetConfig.decorations.secondary,
        secondaryColors.length - 1,
      ),
      dots: number('dots', defaultDecorations.dots, 100),
      border: number('border', defaultDecorations.border, 100),
      inside: number('inside', defaultDecorations.inside, 100),
      dotColor:
        decorationColors.find(
          (value) => value === url.searchParams.get('dotColor'),
        ) ?? 'neutral',
      borderColor:
        decorationColors.find(
          (value) => value === url.searchParams.get('borderColor'),
        ) ?? 'neutral',
    },
    scheme: override.scheme
      ? schemeIndex[override.scheme]
      : (fallback?.scheme ?? schemeForPreset(preset)),
    primary:
      choice('primary', primaryColors.length - 1) ??
      defaultPrimaryChoice(preset),
    accent: number('accent', presetConfig.accent, accentColors.length - 1),
    layers: {
      canvas: number('canvas', layers.canvas, 2) as 0 | 1 | 2,
      pane: number('pane', layers.pane, 2) as 0 | 1 | 2,
      content: number('content', layers.content, 2) as 0 | 1 | 2,
    },
    state: (entryFor(id).states as readonly string[]).includes(state)
      ? state
      : 'normal',
    viewport: viewport === 'phone' || viewport === 'tablet' ? viewport : 'full',
  }
}
export function galleryUrl(
  base: URL,
  route: GalleryRoute,
  appearance: { preset?: GalleryRoute['preset']; scheme?: number },
) {
  const url = new URL(base)
  url.search = ''
  const currentId =
    base.searchParams.get('gallery') ?? base.searchParams.get('galleryPreview')
  if (!isBlockApp(route.id) || route.id !== currentId) url.hash = ''
  url.searchParams.set('gallery', route.id)
  setGalleryRouteOptions(url.searchParams, route, appearance)
  return url
}

export function setGalleryRouteOptions(
  params: URLSearchParams,
  route: Omit<GalleryRoute, 'id'>,
  appearance: { preset?: GalleryRoute['preset']; scheme?: number },
) {
  if (appearance.preset) params.set('preset', appearance.preset)
  if (appearance.scheme !== undefined)
    params.set('scheme', String(appearance.scheme))
  const presetConfig = defaultsForPreset(route.preset)
  const layers = presetConfig.layers
  for (const [key, value, fallback] of [
    ...Object.entries(presetConfig.decorations).map(
      ([key, fallback]) =>
        [key, route.decorations[key as keyof Decorations], fallback] as const,
    ),
    ['primary', route.primary, defaultPrimaryChoice(route.preset)],
    ['accent', route.accent, presetConfig.accent],
    ['canvas', route.layers.canvas, layers.canvas],
    ['pane', route.layers.pane, layers.pane],
    ['content', route.layers.content, layers.content],
    ['state', route.state, 'normal'],
    ['viewport', route.viewport, 'full'],
  ] as const)
    if (value !== undefined && value !== fallback)
      params.set(key, String(value))
}
