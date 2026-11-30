import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { screenSchema } from '../packages/generator/src/screen/spec.ts'

const file = new URL(
  '../packages/generator/screen.schema.json',
  import.meta.url,
)

async function formatSchema() {
  return format(JSON.stringify(screenSchema), {
    ...(await resolveConfig(file.pathname)),
    parser: 'json',
  })
}

export async function checkScreenSchema() {
  if ((await readFile(file, 'utf8')) !== (await formatSchema()))
    throw new Error(
      'Run node scripts/generate-screen-schema.mjs to regenerate the schema.',
    )
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  if (process.argv.includes('--check')) await checkScreenSchema()
  else await writeFile(file, await formatSchema())
}
