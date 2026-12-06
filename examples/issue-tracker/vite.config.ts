import { mergeConfig } from 'vite'
import { exampleConfig } from '../vite-config.ts'

export default mergeConfig(exampleConfig(import.meta.url), {
  server: { host: '127.0.0.1', port: 7808, strictPort: true },
})
