import { render } from '@solidjs/web'
import { App } from './App'
import '@wfe/components/styles.css'
import '../shared/appearance/blocks.css'
import '../shared/appearance/gallery-layout.css'
import '../shared/appearance/style.css'
import './style.css'

render(() => <App />, document.getElementById('root')!)
