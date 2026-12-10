import { mergeConfig } from 'vite'
import type { Plugin } from 'vite'
import { exampleConfig } from '../vite-config.ts'
import { sessionKey, sessionValue } from './session.ts'

const appChunkName = 'inventory'
const appModules =
  /[\\/](?:examples[\\/]inventory[\\/](?:App|Records|Operator)\.tsx|packages[\\/]components[\\/]src[\\/](?:table[\\/].+|internal[\\/]sheetGesture\.ts))$/
const postingModule = /[\\/]examples[\\/]inventory[\\/]PostingSheet\.tsx$/

function preloadInventory(): Plugin {
  let base: string
  return {
    name: 'inventory-session-preload',
    apply: 'build',
    configResolved(config) {
      base = config.base || './'
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle, chunk }) {
        const appFile = chunk?.dynamicImports.find((file) => {
          const output = bundle?.[file]
          return output?.type === 'chunk' && output.name === appChunkName
        })
        if (!appFile) throw new Error('Missing inventory app chunk')

        const href = JSON.stringify(base + appFile).replaceAll('<', '\\u003c')
        return [
          {
            tag: 'script',
            injectTo: 'head-prepend',
            children: `
      try {
        if (sessionStorage.getItem(${JSON.stringify(sessionKey)}) === ${JSON.stringify(sessionValue)}) {
          const link = document.createElement('link')
          link.rel = 'modulepreload'
          link.crossOrigin = 'anonymous'
          link.href = ${href}
          document.head.append(link)
        }
      } catch {}
    `,
          },
        ]
      },
    },
  }
}

export default mergeConfig(exampleConfig(import.meta.url), {
  plugins: [preloadInventory()],
  build: {
    manifest: 'inventory-chunks.json',
    rolldownOptions: {
      output: {
        codeSplitting: {
          minSize: 20_000,
          groups: [
            {
              name: 'shell',
              tags: ['$initial'],
              priority: 2,
              // Barrels can reach table code that the shell never uses.
              includeDependenciesRecursively: false,
            },
            {
              name: appChunkName,
              test: appModules,
              priority: 1,
            },
            { name: 'posting', test: postingModule },
          ],
        },
      },
    },
  },
  server: { host: '127.0.0.1', port: 7810, strictPort: true },
})
