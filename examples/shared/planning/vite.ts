import { mergeConfig } from 'vite'
import { exampleConfig } from '../../vite-config.ts'

export function planningConfig(url: string, port: number) {
  const api = process.env.PLANNING_API
  return mergeConfig(exampleConfig(url), {
    define: { __PLANNING_LIVE__: JSON.stringify(Boolean(api)) },
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      proxy: api ? { '/api': api } : undefined,
    },
  })
}
