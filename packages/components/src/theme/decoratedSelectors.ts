/** Elements with a randomized backing. styles/decoration.css transforms the same list. */
export const decoratedSelectors = [
  '.ui-button',
  '.ui-dashboard-navigation a[href]',
  '.ui-dashboard-menu a[href]',
  'summary',
  '.ui-breadcrumbs-link',
  '.ui-context-trigger',
  '.choice-toggle',
  '[data-ui-action]',
  '[data-ui-control-surface]',
  '.popup-option',
  '.ui-menu-item',
  '.ui-entry-panel-surface',
  '[data-ui-section-decoration]',
  '[data-popper-positioner]:has(> .ui-menu[data-ui-section-decoration])',
] as const
