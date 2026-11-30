import { generateHydrationScript, renderToString } from '@solidjs/web'
import { App } from './app'

const markup = renderToString(() => <App />)
process.stdout.write(
  `${generateHydrationScript()}<div id="app">${markup}</div>`,
)
