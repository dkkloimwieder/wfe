import { resolveMessages } from '../internal/messages'
import type { nativeAggregations } from './engine/aggregations'
import type { TableMessages } from './messages'

export const controlsPaneMessages: Pick<
  Required<TableMessages>,
  | 'workspace'
  | 'controls'
  | 'closeControls'
  | 'showControls'
  | 'hideControls'
  | 'controlsPlacement'
  | 'controlsLeft'
  | 'controlsTop'
  | 'controlsRight'
> = {
  workspace: 'Table workspace',
  controls: 'Table controls',
  closeControls: 'Close table controls',
  showControls: 'Show controls',
  hideControls: 'Hide controls',
  controlsPlacement: 'Controls placement',
  controlsLeft: 'Left',
  controlsTop: 'Top',
  controlsRight: 'Right',
}

export const displayMessages: Pick<
  Required<TableMessages>,
  'readOnlyTable' | 'readOnlyRecords' | 'noMatches' | 'noRecords' | 'results'
> = {
  readOnlyTable: 'Read-only table',
  readOnlyRecords: 'Read-only records',
  noMatches: 'No records match your search or filters.',
  noRecords: 'No records yet.',
  results: (title) => `${title} results`,
}

export const viewsMessages: Pick<
  Required<TableMessages>,
  | 'savedViews'
  | 'viewActions'
  | 'currentView'
  | 'saveView'
  | 'saveViewAs'
  | 'resetView'
  | 'renameView'
  | 'deleteView'
  | 'setDefaultView'
  | 'clearDefaultView'
  | 'defaultView'
  | 'systemView'
  | 'unsavedView'
  | 'viewName'
  | 'cancelViewAction'
  | 'nameViewPrompt'
  | 'viewWorking'
  | 'retryViews'
  | 'viewLoadError'
  | 'viewWriteError'
  | 'viewStateError'
  | 'viewNameError'
  | 'deleteViewPrompt'
> = {
  savedViews: 'Saved view',
  viewActions: 'View actions',
  currentView: 'Current view',
  saveView: 'Save view',
  saveViewAs: 'Save as',
  resetView: 'Reset view',
  renameView: 'Rename view',
  deleteView: 'Delete view',
  setDefaultView: 'Set as default',
  clearDefaultView: 'Clear default',
  defaultView: 'Default',
  systemView: 'System view',
  unsavedView: 'Unsaved changes',
  viewName: 'View name',
  cancelViewAction: 'Cancel',
  nameViewPrompt: 'Enter a name for this view.',
  viewWorking: 'Working with saved views.',
  retryViews: 'Retry loading views',
  viewLoadError: 'Could not load saved views.',
  viewWriteError: 'Could not update saved views. Try again.',
  viewStateError: 'The current table settings cannot be saved.',
  viewNameError: 'Enter a unique view name with up to 80 characters.',
  deleteViewPrompt: (name) =>
    `Delete “${name}”? You can keep using the current table settings.`,
}

export const rowSelectionMessages: Pick<
  Required<TableMessages>,
  'rowSelection' | 'selectPageRows' | 'selectRow'
> = {
  rowSelection: 'Row selection',
  selectPageRows: 'Select rows on this page',
  selectRow: (id) => `Select row ${id}`,
}

export const textFilterMessages: Pick<
  Required<TableMessages>,
  'searchValues' | 'containsPlaceholder' | 'clearFilter'
> = {
  searchValues: 'Search values…',
  containsPlaceholder: 'Contains…',
  clearFilter: (label) => `Clear ${label} filter`,
}

export const columnFiltersMessages: Pick<
  Required<TableMessages>,
  | 'clearFilters'
  | 'refresh'
  | 'refreshHelp'
  | 'filters'
  | 'columnFilters'
  | 'yes'
  | 'no'
  | 'either'
  | 'searchValues'
  | 'containsPlaceholder'
  | 'contains'
  | 'equals'
  | 'startsWith'
  | 'notContains'
  | 'between'
  | 'hasAny'
  | 'hasAll'
  | 'is'
  | 'hasNone'
  | 'isNot'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'enterText'
  | 'anyValue'
  | 'minimum'
  | 'maximum'
  | 'invalidNumber'
  | 'filterActive'
  | 'activeFilters'
  | 'clearFilter'
  | 'dateStart'
  | 'dateEnd'
  | 'clearDateStart'
  | 'clearDateEnd'
  | 'booleanHelp'
  | 'filterMatch'
  | 'numberMinimum'
  | 'numberMaximum'
  | 'filter'
  | 'filterTitle'
  | 'closeFilter'
> = {
  ...textFilterMessages,
  clearFilters: 'Clear filters',
  refresh: 'Refresh results',
  refreshHelp: 'Apply filters and refresh results',
  filters: 'Filters',
  columnFilters: 'Column filters',
  yes: 'Yes',
  no: 'No',
  either: 'Either',
  contains: 'Contains',
  equals: 'Equals',
  startsWith: 'Starts with',
  notContains: 'Does not contain',
  between: 'Between',
  hasAny: 'Has any',
  hasAll: 'Has all',
  is: 'Is',
  hasNone: 'Has none',
  isNot: 'Is not',
  isEmpty: 'Is empty',
  isNotEmpty: 'Is not empty',
  enterText: 'Enter text…',
  anyValue: 'Any',
  minimum: 'Minimum',
  maximum: 'Maximum',
  invalidNumber: 'Enter a valid number.',
  filterActive: 'Filter active',
  activeFilters: (count) => `${count} active`,
  dateStart: (label) => `${label} start`,
  dateEnd: (label) => `${label} end`,
  clearDateStart: (label) => `Clear ${label} start`,
  clearDateEnd: (label) => `Clear ${label} end`,
  booleanHelp: (state) => `${state}. Press Space to cycle Yes, No, and Either.`,
  filterMatch: (label) => `${label} match`,
  numberMinimum: (label) => `${label} minimum`,
  numberMaximum: (label) => `${label} maximum`,
  filter: (label) => `Filter ${label}`,
  filterTitle: (label, active) => `Filter ${label}${active ? ' (active)' : ''}`,
  closeFilter: (label) => `Close ${label} filter`,
}

export const searchMessages: Pick<
  Required<TableMessages>,
  'search' | 'clearSearch'
> = {
  search: 'Search all columns',
  clearSearch: 'Clear search',
}

const aggregateLabels = {
  none: 'None',
  sum: 'Sum',
  min: 'Min',
  max: 'Max',
  mean: 'Mean',
  median: 'Median',
  earliest: 'Earliest',
  latest: 'Latest',
  range: 'Range',
  distinct: 'Distinct count',
  count: 'Count',
  filled: 'Filled count',
  empty: 'Empty count',
  first: 'First',
  last: 'Last',
  span: 'Span',
} as const satisfies Record<keyof typeof nativeAggregations | 'none', string>

export const groupingMessages: Pick<
  Required<TableMessages>,
  | 'grouping'
  | 'groupRecords'
  | 'addGrouping'
  | 'addSummary'
  | 'chooseColumn'
  | 'expandAllGroups'
  | 'collapseAllGroups'
  | 'clearGrouping'
  | 'groupingLevels'
  | 'recordOrder'
  | 'groupAscending'
  | 'groupDescending'
  | 'expand'
  | 'collapse'
  | 'remove'
  | 'columnSummaries'
  | 'summaryHelp'
  | 'groupAggregateLabel'
  | 'groupFixedAggregateLabel'
  | 'emptyGroup'
  | 'groupingCount'
  | 'groupToggle'
  | 'groupRecordsCount'
  | 'groupLevel'
  | 'moveGroupUp'
  | 'moveGroupDown'
  | 'orderGroups'
  | 'summaryOrder'
  | 'expandLevel'
  | 'collapseLevel'
  | 'removeGrouping'
  | 'removeSummary'
  | 'columnSummary'
> = {
  grouping: 'Grouping',
  groupRecords: 'Group records',
  addGrouping: 'Add grouping',
  addSummary: 'Add summary',
  chooseColumn: 'Choose a column',
  expandAllGroups: 'Expand all groups',
  collapseAllGroups: 'Collapse all groups',
  clearGrouping: 'Clear grouping',
  groupingLevels: 'Grouping levels',
  recordOrder: 'Record order',
  groupAscending: 'Group value: ascending',
  groupDescending: 'Group value: descending',
  expand: 'Expand',
  collapse: 'Collapse',
  remove: 'Remove',
  columnSummaries: 'Column summaries',
  summaryHelp:
    'Summaries use filtered records, including collapsed rows. First and last follow the table sort order. Range shows both endpoints. Span shows their difference.',
  groupAggregateLabel: (choice) => aggregateLabels[choice],
  groupFixedAggregateLabel: (aggregate) => aggregateLabels[aggregate],
  emptyGroup: '(none)',
  groupingCount: (count) => `${count} ${count === 1 ? 'level' : 'levels'}`,
  groupToggle: (label, expanded) =>
    `${expanded ? 'Collapse' : 'Expand'} ${label}`,
  groupRecordsCount: (count) => `${count} ${count === 1 ? 'row' : 'rows'}`,
  groupLevel: (level, label) => `${level}. ${label}`,
  moveGroupUp: (label) => `Move ${label} up`,
  moveGroupDown: (label) => `Move ${label} down`,
  orderGroups: (label) => `Order ${label} groups`,
  summaryOrder: (label, direction) =>
    `${label} summary: ${direction === 'asc' ? 'ascending' : 'descending'}`,
  expandLevel: (label) => `Expand ${label} level`,
  collapseLevel: (label) => `Collapse ${label} level`,
  removeGrouping: (label) => `Remove ${label} grouping`,
  removeSummary: (label) => `Remove ${label} summary`,
  columnSummary: (label) => `${label} summary`,
}

export const columnVisibilityMessages: Pick<
  Required<TableMessages>,
  'displayColumns' | 'visibleColumns' | 'visibleCount'
> = {
  displayColumns: 'Display columns',
  visibleColumns: 'Visible columns',
  visibleCount: (count) => `${count} visible`,
}

export const cellSelectionMessages: Pick<
  Required<TableMessages>,
  | 'selection'
  | 'selectionHelp'
  | 'selectionKeyboardHelp'
  | 'rangeEditHelp'
  | 'selectRows'
  | 'selectColumns'
  | 'selectAll'
  | 'clearSelection'
  | 'selectionCount'
  | 'selectionSummary'
> = {
  selection: 'Selection',
  selectionHelp:
    'Drag cells or use Shift and arrow keys to extend the selection.',
  selectionKeyboardHelp:
    'Drag cells or use Shift with arrow keys. Shift Space selects rows. Control or Command Space selects columns. Copy uses the normal shortcut.',
  rangeEditHelp:
    'Press Enter or type to edit the focused cell. Enter saves and Escape cancels. Delete clears the selection. Cut and paste use the normal shortcuts.',
  selectRows: 'Select rows',
  selectColumns: 'Select columns',
  selectAll: 'Select all',
  clearSelection: 'Clear selection',
  selectionCount: (rows, columns) =>
    `${rows} rows by ${columns} columns selected`,
  selectionSummary: (rows, columns) => `${rows} × ${columns} selected`,
}

export const formattingMessages: Pick<
  Required<TableMessages>,
  | 'formatting'
  | 'alignLeft'
  | 'alignCenter'
  | 'alignRight'
  | 'formatBooleanSymbol'
  | 'formatBooleanText'
  | 'formatDatetime'
  | 'formatDatetimeIso'
  | 'formatDateIso'
  | 'formatDate'
  | 'formatDateShort'
  | 'formatDateLong'
  | 'formatNumberPlain'
  | 'formatNumberGrouped'
  | 'formatNumberDecimal'
  | 'alignment'
> = {
  formatting: 'Formatting',
  alignLeft: 'Left',
  alignCenter: 'Center',
  alignRight: 'Right',
  formatBooleanSymbol: 'Check / cross',
  formatBooleanText: 'Yes / No',
  formatDatetime: 'Date and time',
  formatDatetimeIso: 'UTC ISO timestamp',
  formatDateIso: 'YYYY-MM-DD',
  formatDate: 'Configured date',
  formatDateShort: 'Short date',
  formatDateLong: 'Long date',
  formatNumberPlain: 'Plain number',
  formatNumberGrouped: 'Grouped number',
  formatNumberDecimal: 'Two decimal places',
  alignment: (label) => `${label} alignment`,
}

export const toolbarCommandsMessages: Pick<
  Required<TableMessages>,
  'actions' | 'configuration'
> = {
  actions: 'Actions',
  configuration: 'Configuration',
}

export const rowControlsMessages: Pick<
  Required<TableMessages>,
  'rowActions'
> = {
  rowActions: (id) => `Actions for row ${id}`,
}

export const detailsMessages: Pick<
  Required<TableMessages>,
  'details' | 'rowDetails'
> = {
  details: 'Details',
  rowDetails: (id, expanded) =>
    `${expanded ? 'Collapse' : 'Expand'} details for row ${id}`,
}

export const loadMoreMessages: Pick<
  Required<TableMessages>,
  'loadingMoreRows'
> = {
  loadingMoreRows: 'Loading more rows…',
}

export const paginationMessages: Pick<
  Required<TableMessages>,
  | 'pages'
  | 'pageSize'
  | 'previousPage'
  | 'nextPage'
  | 'recordCount'
  | 'pageRecordCount'
  | 'pageStatus'
> = {
  pages: 'Table pages',
  pageSize: 'Page size',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  recordCount: (count, total) => `${count}/${total} records`,
  pageRecordCount: (count, total) =>
    `${count}${total === undefined ? '' : `/${total}`}`,
  pageStatus: (page, pages) => `Page ${page} of ${pages}`,
}

export const resizeMessages: Pick<
  Required<TableMessages>,
  'resizeHelp' | 'resizeColumn' | 'pixelSize'
> = {
  resizeHelp:
    'Drag to resize the column. Left and Right change width by 10 pixels, or 50 with Shift. Home and End select the limits. Escape ends a drag at the current width.',
  resizeColumn: (label) => `Resize ${label} column`,
  pixelSize: (size) => `${size} pixels`,
}

export const columnOrderMessages: Pick<
  Required<TableMessages>,
  | 'moveHelp'
  | 'moveFirst'
  | 'moveLeft'
  | 'moveRight'
  | 'moveLast'
  | 'moveColumn'
> = {
  moveHelp:
    'Drag to move the column. Left and Right move one place. Home and End move to the first and last available places. Escape cancels a drag. Activate for move buttons.',
  moveFirst: 'Move first',
  moveLeft: 'Move left',
  moveRight: 'Move right',
  moveLast: 'Move last',
  moveColumn: (label) => `Move ${label} column`,
}

export const sortMessages: Pick<
  Required<TableMessages>,
  'sortBy' | 'sortHeader'
> = {
  sortBy: (label) => `Sort by ${label}`,
  sortHeader: (label) => `Sort ${label}`,
}

export const headerNameMessages: Pick<
  Required<TableMessages>,
  'renameHeader' | 'renameColumnHeader' | 'headerName'
> = {
  renameHeader: 'Rename header',
  renameColumnHeader: (label) => `Rename ${label} header`,
  headerName: (label) => `Header name for ${label}`,
}

export function resolveTableMessageGroup<T extends Partial<TableMessages>>(
  defaults: T,
  overrides: () => Partial<TableMessages> | undefined,
) {
  return resolveMessages<T>(
    defaults,
    () => overrides() as Partial<T> | undefined,
  )
}
