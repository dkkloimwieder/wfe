import { hydrate, render } from '@solidjs/web'
import { App } from './app'

const target = document.getElementById('app')!
if (target.hasChildNodes()) hydrate(() => <App />, target)
else render(() => <App />, target)
