/** Elements with a randomized backing. styles/decoration.css transforms the same list. */
export const decoratedSelectors = [
  '.ui-button',
  '.ui-dashboard-navigation a[href]',
  '.ui-dashboard-menu a[href]',
  '.ui-entry-panel-surface',
  '[data-ui-section-decoration]',
  '[data-popper-positioner]:has(> .ui-menu[data-ui-section-decoration])',
] as const
