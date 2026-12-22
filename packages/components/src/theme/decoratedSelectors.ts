export const decoratedChoiceRow =
  ':is(.ui-menu-item, .popup-option, .ui-tree-item, .ui-dashboard-navigation a[href], .ui-dashboard-menu a[href], .ui-sidebar-link)'

/** Elements with a randomized backing. styles/decoration.css transforms the same list. */
export const decoratedSelectors = [
  ".ui-button:not([data-ui-action='header'])",
  decoratedChoiceRow,
  '.ui-breadcrumbs-link',
  '.ui-context-trigger',
  "[data-ui-action]:not([data-ui-action='header'])",
  '[data-ui-control-surface]',
  '.ui-gantt-bar',
  '.ui-badge:is([role="button"], [tabindex])',
  '.ui-event-calendar-event',
  '.ui-entry-panel-surface',
  '[data-ui-section-decoration]',
  '[data-popper-positioner]:has(> .ui-menu[data-ui-section-decoration])',
] as const
