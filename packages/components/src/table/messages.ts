import { resolveMessages } from '../internal/messages'
import type { nativeAggregations } from './engine/aggregations'
import type { NativeAggregateChoice } from './engine/types'
import {
  controlsPaneMessages,
  displayMessages,
  viewsMessages,
  rowSelectionMessages,
  columnFiltersMessages,
  searchMessages,
  groupingMessages,
  columnVisibilityMessages,
  cellSelectionMessages,
  formattingMessages,
  toolbarCommandsMessages,
  rowControlsMessages,
  detailsMessages,
  loadMoreMessages,
  paginationMessages,
  resizeMessages,
  columnOrderMessages,
  sortMessages,
  headerNameMessages,
} from './messageDefaults'

/** Application-owned translations. Formatting locale is a separate concern. */
export interface TableMessages {
  workspace: string
  controls: string
  closeControls: string
  showControls?: string
  hideControls?: string
  readOnlyTable: string
  readOnlyRecords: string
  clearFilters?: string
  savedViews?: string
  viewActions?: string
  currentView?: string
  saveView?: string
  saveViewAs?: string
  resetView?: string
  renameView?: string
  deleteView?: string
  setDefaultView?: string
  clearDefaultView?: string
  defaultView?: string
  systemView?: string
  unsavedView?: string
  viewName?: string
  cancelViewAction?: string
  nameViewPrompt?: string
  viewWorking?: string
  retryViews?: string
  viewLoadError?: string
  viewWriteError?: string
  viewStateError?: string
  viewNameError?: string
  controlsPlacement?: string
  controlsLeft?: string
  controlsTop?: string
  controlsRight?: string
  deleteViewPrompt?: (name: string) => string
  rowSelection?: string
  selectPageRows?: string
  refresh: string
  refreshHelp: string
  filters: string
  columnFilters: string
  search: string
  clearSearch: string
  grouping: string
  displayColumns: string
  visibleColumns: string
  selection: string
  selectionHelp: string
  selectionKeyboardHelp: string
  rangeEditHelp?: string
  selectRows: string
  selectColumns: string
  selectAll: string
  clearSelection: string
  formatting: string
  actions: string
  configuration: string
  details: string
  noMatches: string
  noRecords: string
  loadingMoreRows?: string
  alignLeft: string
  alignCenter: string
  alignRight: string
  pages: string
  pageSize: string
  previousPage: string
  nextPage: string
  groupRecords: string
  addGrouping: string
  addSummary?: string
  chooseColumn: string
  expandAllGroups: string
  collapseAllGroups: string
  clearGrouping: string
  groupingLevels: string
  recordOrder: string
  groupAscending: string
  groupDescending: string
  expand: string
  collapse: string
  remove: string
  columnSummaries: string
  summaryHelp: string
  groupAggregateLabel?: (choice: NativeAggregateChoice) => string
  /** Labels for built-in aggregates that are available only as fixed summaries. */
  groupFixedAggregateLabel?: (
    aggregate: Exclude<keyof typeof nativeAggregations, NativeAggregateChoice>,
  ) => string
  emptyGroup: string
  yes: string
  no: string
  either: string
  searchValues: string
  containsPlaceholder: string
  contains: string
  equals: string
  startsWith: string
  notContains: string
  between: string
  hasAny: string
  hasAll: string
  is: string
  hasNone: string
  isNot: string
  isEmpty: string
  isNotEmpty: string
  enterText: string
  anyValue: string
  minimum: string
  maximum: string
  invalidNumber: string
  filterActive: string
  formatBooleanSymbol: string
  formatBooleanText: string
  formatDatetime: string
  formatDatetimeIso: string
  formatDateIso: string
  formatDate: string
  formatDateShort: string
  formatDateLong: string
  formatNumberPlain: string
  formatNumberGrouped: string
  formatNumberDecimal: string
  moveHelp: string
  moveFirst: string
  moveLeft: string
  moveRight: string
  moveLast: string
  resizeHelp: string
  renameHeader: string
  results: (title: string) => string
  recordCount: (count: number, total: number) => string
  pageRecordCount: (count: number, total: number | undefined) => string
  pageStatus?: (page: number, pages: number) => string
  selectRow?: (id: string) => string
  rowActions?: (id: string) => string
  selectionCount: (rows: number, columns: number) => string
  selectionSummary: (rows: number, columns: number) => string
  activeFilters: (count: number) => string
  groupingCount: (count: number) => string
  visibleCount: (count: number) => string
  alignment: (label: string) => string
  clearFilter: (label: string) => string
  dateStart: (label: string) => string
  dateEnd: (label: string) => string
  clearDateStart: (label: string) => string
  clearDateEnd: (label: string) => string
  groupToggle: (label: string, expanded: boolean) => string
  groupRecordsCount: (count: number) => string
  groupLevel: (level: number, label: string) => string
  moveGroupUp: (label: string) => string
  moveGroupDown: (label: string) => string
  orderGroups: (label: string) => string
  summaryOrder: (label: string, direction: 'asc' | 'desc') => string
  expandLevel: (label: string) => string
  collapseLevel: (label: string) => string
  removeGrouping: (label: string) => string
  removeSummary?: (label: string) => string
  columnSummary: (label: string) => string
  booleanHelp: (state: string) => string
  filterMatch: (label: string) => string
  numberMinimum: (label: string) => string
  numberMaximum: (label: string) => string
  filter: (label: string) => string
  filterTitle: (label: string, active: boolean) => string
  closeFilter: (label: string) => string
  moveColumn: (label: string) => string
  resizeColumn: (label: string) => string
  pixelSize: (size: number) => string
  sortBy: (label: string) => string
  sortHeader: (label: string) => string
  renameColumnHeader: (label: string) => string
  headerName: (label: string) => string
  rowDetails: (id: string, expanded: boolean) => string
}

/** English defaults; partial overrides fall back per property. */
export const tableMessages: Readonly<Required<TableMessages>> = {
  workspace: controlsPaneMessages.workspace,
  controls: controlsPaneMessages.controls,
  closeControls: controlsPaneMessages.closeControls,
  showControls: controlsPaneMessages.showControls,
  hideControls: controlsPaneMessages.hideControls,
  readOnlyTable: displayMessages.readOnlyTable,
  readOnlyRecords: displayMessages.readOnlyRecords,
  clearFilters: columnFiltersMessages.clearFilters,
  savedViews: viewsMessages.savedViews,
  viewActions: viewsMessages.viewActions,
  currentView: viewsMessages.currentView,
  saveView: viewsMessages.saveView,
  saveViewAs: viewsMessages.saveViewAs,
  resetView: viewsMessages.resetView,
  renameView: viewsMessages.renameView,
  deleteView: viewsMessages.deleteView,
  setDefaultView: viewsMessages.setDefaultView,
  clearDefaultView: viewsMessages.clearDefaultView,
  defaultView: viewsMessages.defaultView,
  systemView: viewsMessages.systemView,
  unsavedView: viewsMessages.unsavedView,
  viewName: viewsMessages.viewName,
  cancelViewAction: viewsMessages.cancelViewAction,
  nameViewPrompt: viewsMessages.nameViewPrompt,
  viewWorking: viewsMessages.viewWorking,
  retryViews: viewsMessages.retryViews,
  viewLoadError: viewsMessages.viewLoadError,
  viewWriteError: viewsMessages.viewWriteError,
  viewStateError: viewsMessages.viewStateError,
  viewNameError: viewsMessages.viewNameError,
  controlsPlacement: controlsPaneMessages.controlsPlacement,
  controlsLeft: controlsPaneMessages.controlsLeft,
  controlsTop: controlsPaneMessages.controlsTop,
  controlsRight: controlsPaneMessages.controlsRight,
  deleteViewPrompt: viewsMessages.deleteViewPrompt,
  rowSelection: rowSelectionMessages.rowSelection,
  selectPageRows: rowSelectionMessages.selectPageRows,
  refresh: columnFiltersMessages.refresh,
  refreshHelp: columnFiltersMessages.refreshHelp,
  filters: columnFiltersMessages.filters,
  columnFilters: columnFiltersMessages.columnFilters,
  search: searchMessages.search,
  clearSearch: searchMessages.clearSearch,
  grouping: groupingMessages.grouping,
  displayColumns: columnVisibilityMessages.displayColumns,
  visibleColumns: columnVisibilityMessages.visibleColumns,
  selection: cellSelectionMessages.selection,
  selectionHelp: cellSelectionMessages.selectionHelp,
  selectionKeyboardHelp: cellSelectionMessages.selectionKeyboardHelp,
  rangeEditHelp: cellSelectionMessages.rangeEditHelp,
  selectRows: cellSelectionMessages.selectRows,
  selectColumns: cellSelectionMessages.selectColumns,
  selectAll: cellSelectionMessages.selectAll,
  clearSelection: cellSelectionMessages.clearSelection,
  formatting: formattingMessages.formatting,
  actions: toolbarCommandsMessages.actions,
  configuration: toolbarCommandsMessages.configuration,
  details: detailsMessages.details,
  noMatches: displayMessages.noMatches,
  noRecords: displayMessages.noRecords,
  loadingMoreRows: loadMoreMessages.loadingMoreRows,
  alignLeft: formattingMessages.alignLeft,
  alignCenter: formattingMessages.alignCenter,
  alignRight: formattingMessages.alignRight,
  pages: paginationMessages.pages,
  pageSize: paginationMessages.pageSize,
  previousPage: paginationMessages.previousPage,
  nextPage: paginationMessages.nextPage,
  groupRecords: groupingMessages.groupRecords,
  addGrouping: groupingMessages.addGrouping,
  addSummary: groupingMessages.addSummary,
  chooseColumn: groupingMessages.chooseColumn,
  expandAllGroups: groupingMessages.expandAllGroups,
  collapseAllGroups: groupingMessages.collapseAllGroups,
  clearGrouping: groupingMessages.clearGrouping,
  groupingLevels: groupingMessages.groupingLevels,
  recordOrder: groupingMessages.recordOrder,
  groupAscending: groupingMessages.groupAscending,
  groupDescending: groupingMessages.groupDescending,
  expand: groupingMessages.expand,
  collapse: groupingMessages.collapse,
  remove: groupingMessages.remove,
  columnSummaries: groupingMessages.columnSummaries,
  summaryHelp: groupingMessages.summaryHelp,
  groupAggregateLabel: groupingMessages.groupAggregateLabel,
  groupFixedAggregateLabel: groupingMessages.groupFixedAggregateLabel,
  emptyGroup: groupingMessages.emptyGroup,
  yes: columnFiltersMessages.yes,
  no: columnFiltersMessages.no,
  either: columnFiltersMessages.either,
  searchValues: columnFiltersMessages.searchValues,
  containsPlaceholder: columnFiltersMessages.containsPlaceholder,
  contains: columnFiltersMessages.contains,
  equals: columnFiltersMessages.equals,
  startsWith: columnFiltersMessages.startsWith,
  notContains: columnFiltersMessages.notContains,
  between: columnFiltersMessages.between,
  hasAny: columnFiltersMessages.hasAny,
  hasAll: columnFiltersMessages.hasAll,
  is: columnFiltersMessages.is,
  hasNone: columnFiltersMessages.hasNone,
  isNot: columnFiltersMessages.isNot,
  isEmpty: columnFiltersMessages.isEmpty,
  isNotEmpty: columnFiltersMessages.isNotEmpty,
  enterText: columnFiltersMessages.enterText,
  anyValue: columnFiltersMessages.anyValue,
  minimum: columnFiltersMessages.minimum,
  maximum: columnFiltersMessages.maximum,
  invalidNumber: columnFiltersMessages.invalidNumber,
  filterActive: columnFiltersMessages.filterActive,
  formatBooleanSymbol: formattingMessages.formatBooleanSymbol,
  formatBooleanText: formattingMessages.formatBooleanText,
  formatDatetime: formattingMessages.formatDatetime,
  formatDatetimeIso: formattingMessages.formatDatetimeIso,
  formatDateIso: formattingMessages.formatDateIso,
  formatDate: formattingMessages.formatDate,
  formatDateShort: formattingMessages.formatDateShort,
  formatDateLong: formattingMessages.formatDateLong,
  formatNumberPlain: formattingMessages.formatNumberPlain,
  formatNumberGrouped: formattingMessages.formatNumberGrouped,
  formatNumberDecimal: formattingMessages.formatNumberDecimal,
  moveHelp: columnOrderMessages.moveHelp,
  moveFirst: columnOrderMessages.moveFirst,
  moveLeft: columnOrderMessages.moveLeft,
  moveRight: columnOrderMessages.moveRight,
  moveLast: columnOrderMessages.moveLast,
  resizeHelp: resizeMessages.resizeHelp,
  renameHeader: headerNameMessages.renameHeader,
  results: displayMessages.results,
  recordCount: paginationMessages.recordCount,
  pageRecordCount: paginationMessages.pageRecordCount,
  pageStatus: paginationMessages.pageStatus,
  selectRow: rowSelectionMessages.selectRow,
  rowActions: rowControlsMessages.rowActions,
  selectionCount: cellSelectionMessages.selectionCount,
  selectionSummary: cellSelectionMessages.selectionSummary,
  activeFilters: columnFiltersMessages.activeFilters,
  groupingCount: groupingMessages.groupingCount,
  visibleCount: columnVisibilityMessages.visibleCount,
  alignment: formattingMessages.alignment,
  clearFilter: columnFiltersMessages.clearFilter,
  dateStart: columnFiltersMessages.dateStart,
  dateEnd: columnFiltersMessages.dateEnd,
  clearDateStart: columnFiltersMessages.clearDateStart,
  clearDateEnd: columnFiltersMessages.clearDateEnd,
  groupToggle: groupingMessages.groupToggle,
  groupRecordsCount: groupingMessages.groupRecordsCount,
  groupLevel: groupingMessages.groupLevel,
  moveGroupUp: groupingMessages.moveGroupUp,
  moveGroupDown: groupingMessages.moveGroupDown,
  orderGroups: groupingMessages.orderGroups,
  summaryOrder: groupingMessages.summaryOrder,
  expandLevel: groupingMessages.expandLevel,
  collapseLevel: groupingMessages.collapseLevel,
  removeGrouping: groupingMessages.removeGrouping,
  removeSummary: groupingMessages.removeSummary,
  columnSummary: groupingMessages.columnSummary,
  booleanHelp: columnFiltersMessages.booleanHelp,
  filterMatch: columnFiltersMessages.filterMatch,
  numberMinimum: columnFiltersMessages.numberMinimum,
  numberMaximum: columnFiltersMessages.numberMaximum,
  filter: columnFiltersMessages.filter,
  filterTitle: columnFiltersMessages.filterTitle,
  closeFilter: columnFiltersMessages.closeFilter,
  moveColumn: columnOrderMessages.moveColumn,
  resizeColumn: resizeMessages.resizeColumn,
  pixelSize: resizeMessages.pixelSize,
  sortBy: sortMessages.sortBy,
  sortHeader: sortMessages.sortHeader,
  renameColumnHeader: headerNameMessages.renameColumnHeader,
  headerName: headerNameMessages.headerName,
  rowDetails: detailsMessages.rowDetails,
}

export const resolveTableMessages = (
  overrides: () => Partial<TableMessages> | undefined,
): Readonly<Required<TableMessages>> =>
  resolveMessages<Required<TableMessages>>(tableMessages, overrides)
