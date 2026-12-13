/** Elements with a randomized backing. styles/decoration.css transforms the same list. */
export const decoratedSelectors = [
  '.ui-button',
  ':is(.ui-menu-item, .popup-option, .ui-tree-item, .ui-dashboard-navigation a[href], .ui-dashboard-menu a[href], .ui-sidebar-link):not(:has(.ui-action-label, [data-slot$="-item-label"]))',
  '.ui-breadcrumbs-link',
  '.ui-context-trigger',
  '[data-ui-action]',
  '[data-ui-control-surface]',
  '.ui-time-clock-face',
  '.ui-gantt-bar',
  '.ui-badge:is([role="button"], [tabindex])',
  '.ui-event-calendar-event',
  '.ui-action-label',
  ':is(.ui-menu-item, .popup-option) [data-slot$="-item-label"]',
  '.ui-entry-panel-surface',
  '[data-ui-section-decoration]',
  '[data-popper-positioner]:has(> .ui-menu[data-ui-section-decoration])',
] as const
