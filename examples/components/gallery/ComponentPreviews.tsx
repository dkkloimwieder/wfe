import { LocaleExample } from './LocaleExample'
import { RangeCalendarExample } from './RangeCalendarExample'
import {
  MeterExample,
  SidebarLinkExample,
  StepListExample,
  SummaryListExample,
} from './FlowExamples'
import { ToggleExample } from './ToggleExample'
import { OneTimeCodeExample } from './OneTimeCodeExample'
import { LogViewportExample } from './LogViewportExample'
import { AttachmentListExample, ImageCropExample } from './AttachmentExamples'
import { AvatarExample } from './AvatarExample'
import { HoverCardExample } from './HoverCardExample'
import { SliderExample } from './SliderExample'
import { ColorExample } from './ColorExample'
import { ContextMenuExample } from './ContextMenuExample'
import { CommandRecipe } from './CommandRecipe'
import { DecorationGeometryExample } from './DecorationGeometryExample'
import { InputDecorationExample } from './InputDecorationExample'
import { ColumnControlsApp } from '../../shared/controls/ColumnControlsApp'
import { FormActionsExample } from './FormActionsExample'
import { RepeatedFieldsExample } from './RepeatedFieldsExample'
import { ContextControls } from '../../shared/controls/ContextControls'
import { PaginationExample } from './PaginationExample'
import { DisplayTableExample } from './DisplayTableExample'
import { TableLoadMoreExample } from './TableLoadMoreExample'
import { TreeTableExample } from './TreeTableExample'
import { EntryExample } from './EntryExample'
import { DashboardLayoutExample } from './DashboardLayoutExample'
import { SubTables } from '../../shared/controls/SubTables'
import { EverythingForm } from '../../shared/controls/EverythingForm'
import { createEffect, onCleanup, untrack } from 'solid-js'
import { Dynamic } from '@solidjs/web'
import { FileControls, fileLifecycle } from '../../shared/controls/FileControls'
import {
  NumberExamples,
  numberLifecycle,
} from '../../shared/controls/NumberControls'
import { TabsControls, tabsLifecycle } from '../../shared/controls/TabsControls'
import {
  BreadcrumbControls,
  breadcrumbLifecycle,
} from '../../shared/controls/BreadcrumbControls'
import {
  CollapsibleControls,
  collapsibleLifecycle,
} from '../../shared/controls/CollapsibleControls'
import {
  AccordionControls,
  accordionLifecycle,
} from '../../shared/controls/AccordionControls'
import {
  ResizableControls,
  resizableLifecycle,
} from '../../shared/controls/ResizableControls'
import { MatchingChoices } from './MatchingChoices'
import { ReferenceSelectExample } from './ReferenceSelectExample'
import { BooleanControls } from '../BooleanControls'
import { OverlayControls } from '../OverlayControls'
import { DisplayControls } from '../DisplayControls'
import { ToastProviderExample } from './ToastProviderExample'
import {
  Fields,
  Buttons,
  Dates,
  Dialogs,
  TableExample,
} from '../../shared/controls/Recipes'
import { entryFor } from './catalog'
import { lazyComponentViews } from './LazyComponentPreviews'
import type { GalleryId, GalleryState } from './catalog'
import type { blockViews } from './BlocksPreviews'
import type { ThemeMode, ThemePreset } from '@wfe/components'

const TaskBoardExample = lazyComponentViews['task-board']
const EventCalendarExample = lazyComponentViews['event-calendar']

const views = {
  ...lazyComponentViews,
  'calendar-ranges': RangeCalendarExample,
  sliders: SliderExample,
  toggles: ToggleExample,
  'one-time-code': OneTimeCodeExample,
  avatar: AvatarExample,
  'hover-card': HoverCardExample,
  'context-menu': ContextMenuExample,
  commands: CommandRecipe,
  'task-board': () => (
    <div class="gallery-example-fill">
      <TaskBoardExample />
    </div>
  ),
  'input-decoration': InputDecorationExample,
  'form-actions': FormActionsExample,
  'repeated-fields': RepeatedFieldsExample,
  'column-controls': () => (
    <div class="gallery-table">
      <ColumnControlsApp />
    </div>
  ),
  contexts: ContextControls,
  pagination: PaginationExample,
  'table-load-more': TableLoadMoreExample,
  entry: EntryExample,
  'dashboard-layout': DashboardLayoutExample,
  everything: EverythingForm,
  fields: Fields,
  buttons: Buttons,
  dates: Dates,
  dialogs: () => <Dialogs sheetOptions />,
  table: () => (
    <TableExample>
      <TreeTableExample />
    </TableExample>
  ),
  spreadsheet: lazyComponentViews.spreadsheet,
  'table-many-columns': () => <TableExample manyColumns />,
  'display-table': DisplayTableExample,
  subtables: SubTables,
  files: FileControls,
  attachments: AttachmentListExample,
  'image-crop': ImageCropExample,
  numbers: NumberExamples,
  colors: ColorExample,
  tabs: TabsControls,
  breadcrumbs: BreadcrumbControls,
  'step-list': StepListExample,
  'sidebar-links': SidebarLinkExample,
  collapsible: CollapsibleControls,
  accordion: AccordionControls,
  resizable: ResizableControls,
  choices: MatchingChoices,
  'reference-select': ReferenceSelectExample,
  booleans: BooleanControls,
  overlays: OverlayControls,
  display: DisplayControls,
  'toast-provider': ToastProviderExample,
  meter: MeterExample,
  'summary-list': SummaryListExample,
  'locale-direction': LocaleExample,
  'log-viewport': LogViewportExample,
}
export type ComponentPreviewId = Exclude<
  GalleryId,
  keyof typeof blockViews | 'page-background'
>

declare global {
  interface Window {
    galleryStressControl?: (alternate: boolean) => void
  }
}

export function ComponentPreview(props: {
  id: ComponentPreviewId
  state: GalleryState
  preset: ThemePreset
  mode: ThemeMode
  showCleanReview: boolean
  outlinedClean: boolean
  onNavigate?: (id: GalleryId) => void
}) {
  // The gallery remounts this owner when the example ID changes.
  const id = untrack(() => props.id)
  if (id === 'themes')
    return <lazyComponentViews.themes showClean={props.showCleanReview} />
  if (id === 'decoration-geometry')
    return <DecorationGeometryExample preset={props.preset} mode={props.mode} />
  const entry = entryFor(id)
  const lifecycle = (
    {
      files: fileLifecycle,
      numbers: numberLifecycle,
      tabs: tabsLifecycle,
      resizable: resizableLifecycle,
      breadcrumbs: breadcrumbLifecycle,
      collapsible: collapsibleLifecycle,
      accordion: accordionLifecycle,
    } as Partial<Record<GalleryId, object>>
  )[entry.id]
  const previousLifecycle = lifecycle ? { ...lifecycle } : undefined
  const fixtureKey = (
    {
      choices: 'choiceFixture',
      booleans: 'booleanFixture',
      overlays: 'overlayFixture',
      display: 'displayFixture',
    } as Partial<Record<GalleryId, string>>
  )[entry.id]
  const previousFixture: unknown = fixtureKey
    ? Reflect.get(window, fixtureKey)
    : undefined
  const stressControls: Partial<
    Record<GalleryId, (alternate: boolean) => void>
  > = {
    accordion: (alternate) =>
      accordionLifecycle.configure({
        value: [alternate ? 'preferences' : 'contact'],
      }),
    booleans: (alternate) =>
      window.booleanFixture.configure({
        checked: alternate,
        switched: alternate,
      }),
    choices: (alternate) =>
      window.choiceFixture.configure({ query: alternate ? 'Gamma' : 'Alpha' }),
    collapsible: (alternate) =>
      collapsibleLifecycle.configure({ open: alternate }),
    display: (alternate) =>
      window.displayFixture.configure({
        open: alternate,
        value: alternate ? 30 : 60,
      }),
    numbers: (alternate) =>
      numberLifecycle.configure({ value: alternate ? 123.5 : 21 }),
    overlays: (alternate) =>
      window.overlayFixture.configure({ popover: alternate }),
    resizable: (alternate) =>
      resizableLifecycle.configure({ size: alternate ? 40 : 35 }),
    tabs: (alternate) =>
      tabsLifecycle.configure({
        value: alternate ? 'notes' : 'details',
        activeValue: alternate ? 'summary' : 'draft',
        dir: alternate ? 'rtl' : 'ltr',
      }),
  }
  if (new URLSearchParams(location.search).has('galleryStress')) {
    window.galleryStressControl = stressControls[id]
    onCleanup(() => {
      delete window.galleryStressControl
    })
  }
  function applyState(state: GalleryState) {
    const disabled = state === 'disabled',
      readonly = state === 'readonly',
      invalid = state === 'invalid'
    switch (entry.id) {
      case 'choices':
        window.choiceFixture.configure({
          disabled,
          readOnly: readonly,
          invalid,
        })
        break
      case 'booleans':
        window.booleanFixture.configure({
          disabled,
          readOnly: readonly,
          invalid,
        })
        break
      case 'files':
        fileLifecycle.configure({ disabled, readonly })
        break
      case 'numbers':
        numberLifecycle.configure({ disabled, readonly })
        break
      case 'tabs':
        tabsLifecycle.configure({ disabled })
        break
      case 'resizable':
        resizableLifecycle.configure({ disabled, resizable: !disabled })
        break
    }
  }
  let alive = true
  let revision = 0
  createEffect(
    () => props.state,
    (state) => {
      const current = ++revision
      queueMicrotask(() => {
        if (alive && current === revision) applyState(state)
      })
    },
  )
  onCleanup(() => {
    alive = false
    revision++
    if (lifecycle && previousLifecycle)
      Object.assign(lifecycle, previousLifecycle)
    if (fixtureKey) {
      if (previousFixture === undefined)
        Reflect.deleteProperty(window, fixtureKey)
      else Reflect.set(window, fixtureKey, previousFixture)
    }
  })
  if (id === 'gantt')
    return (
      <div class="gallery-example-fill">
        <lazyComponentViews.gantt outlinedClean={props.outlinedClean} />
      </div>
    )
  if (id === 'event-calendar')
    return <EventCalendarExample outlinedClean={props.outlinedClean} />
  if (id === 'kanban')
    return (
      <div class="gallery-example-fill">
        <lazyComponentViews.kanban outlinedClean />
      </div>
    )
  return (
    <Dynamic
      component={views[id]}
      state={props.state}
      onNavigate={props.onNavigate}
      embedded
    />
  )
}
