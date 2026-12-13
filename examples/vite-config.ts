import { vendorTransforms } from '../scripts/vendor-transforms.mjs'
import { fileURLToPath } from 'node:url'
import componentPackage from '../packages/components/package.json' with { type: 'json' }
import { isAbsolute, resolve, sep } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { defineConfig, normalizePath } from 'vite'
import solid from '@solidjs/vite-plugin'
import { cssAbsent, cssProvenance } from '../scripts/css-provenance.mjs'
import type { PluginOption } from 'vite'

const dependencies = Object.keys(componentPackage.dependencies)
const hydrationImportFrame =
  /\n\d+ +\|[^\n]*hy\.loading\[key\] = import\(entryUrl\)[^\n]*\n +\| +\^/

const repository = fileURLToPath(new URL('../', import.meta.url)).replace(
  /[\\/]$/,
  '',
)

export function exampleConfig(
  url: string,
  extra: PluginOption[] = [],
  options: { css?: 'shared' | 'none' } = {},
) {
  const provenance =
    options.css === 'none'
      ? cssAbsent()
      : cssProvenance(repository, Boolean(process.env.BENCH_DISTRIBUTION))
  return defineConfig({
    root: fileURLToPath(new URL('.', url)),
    cacheDir: fileURLToPath(new URL('.vite/', url)),
    plugins: [
      ...extra,
      provenance,
      vendorTransforms(),
      solid({
        performanceTracks: process.env.BENCH_TRACE
          ? { minMs: 1, rich: false }
          : false,
      }),
      {
        name: 'solid-web-hydration-warning',
        apply: 'serve',
        configResolved({ cacheDir, logger }) {
          const solidWeb = normalizePath(
            resolve(cacheDir, 'deps/@solidjs_web.js'),
          )
          const warn = logger.warn.bind(logger)
          logger.warn = (message, options) => {
            const plain = stripVTControlCharacters(message)
            // Solid resolves entryUrl from the page's hydration manifest at runtime.
            if (
              plain.includes(`\n${solidWeb}\n`) &&
              plain.includes('Plugin: vite:import-analysis') &&
              plain.includes(
                'The above dynamic import cannot be analyzed by Vite.',
              ) &&
              hydrationImportFrame.test(plain)
            )
              return
            warn(message, options)
          }
        },
      },
      {
        name: 'example-module-inventory',
        generateBundle(_options, bundle) {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== 'chunk') continue
            for (const id of Object.keys(chunk.modules)) {
              if (isAbsolute(id) && !id.startsWith(repository + sep)) {
                throw new Error(
                  `Example module escapes the wfe repository: ${id}`,
                )
              }
            }
          }
          this.emitFile({
            type: 'asset',
            fileName: 'modules.json',
            source: JSON.stringify(
              Object.values(bundle).flatMap((item) =>
                item.type === 'chunk' ? Object.keys(item.modules) : [],
              ),
              null,
              2,
            ),
          })
        },
      },
    ],
    optimizeDeps: {
      include: [
        'solid-js',
        '@solidjs/web',
        'zod',
        ...dependencies
          .filter((name) => !name.startsWith('@types/'))
          .map((name) => `@wfe/components > ${name}`),
      ],
    },
    resolve: {
      conditions: process.env.BENCH_DISTRIBUTION
        ? ['module', 'browser', 'development|production']
        : ['wfe-source', 'module', 'browser', 'development|production'],
      dedupe: ['solid-js', '@solidjs/web', '@solidjs/signals'],
    },
    server: { fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] } },
    build: {
      outDir: process.env.BENCH_DEVELOPMENT
        ? '.dist-dev'
        : process.env.BENCH_DISTRIBUTION
          ? '.dist-package'
          : '.dist',
      target: 'esnext',
      minify: process.env.BENCH_PROFILE ? false : undefined,
      sourcemap: Boolean(process.env.BENCH_PROFILE),
    },
  })
}
