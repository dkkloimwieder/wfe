import { uiDensity, uiScope } from '@wfe/components/density'

function configure(
  id: string,
  density: 'compact' | 'comfortable',
  theme?: 'dark',
) {
  const node = document.getElementById(id)!
  const scope = uiScope(density, theme)
  node.setAttribute('data-ui', '')
  node.setAttribute('data-ui-density', scope['data-ui-density'])
  if (theme) {
    node.setAttribute('data-ui-tokens', '')
    node.setAttribute('data-ui-mode', theme)
  } else {
    node.removeAttribute('data-ui-tokens')
    node.removeAttribute('data-ui-mode')
  }
  for (const [key, value] of Object.entries(scope.style))
    node.style.setProperty(key, value)
}

function outsideStyles() {
  return Object.fromEntries(
    [
      '#unrelated',
      '#outside-button',
      '#outside-input',
      '#outside-table',
      '#outside-table td',
    ].map((selector) => {
      const style = getComputedStyle(document.querySelector(selector)!)
      return [
        selector,
        {
          color: style.color,
          fontSize: style.fontSize,
          fontFamily: style.fontFamily,
          backgroundColor: style.backgroundColor,
          borderTopWidth: style.borderTopWidth,
          boxSizing: style.boxSizing,
          padding: style.padding,
          margin: style.margin,
        },
      ]
    }),
  )
}

const baseline = outsideStyles()
configure('light', 'compact')
configure('dark', 'compact', 'dark')
configure('comfortable', 'comfortable')
await import('@wfe/components/styles.css')
window.styleFixture = {
  baseline,
  outsideStyles,
  configure,
  rowHeight: (density: 'compact' | 'comfortable') =>
    uiDensity(density).rowHeight,
}

declare global {
  interface Window {
    styleFixture: {
      baseline: ReturnType<typeof outsideStyles>
      outsideStyles: typeof outsideStyles
      configure: typeof configure
      rowHeight: (density: 'compact' | 'comfortable') => number
    }
  }
}
