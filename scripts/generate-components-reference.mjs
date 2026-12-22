import assert from 'node:assert/strict'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { format, resolveConfig } from 'prettier'
import {
  API,
  NodeBuilderFlags,
  SignatureKind,
  SymbolFlags,
  TypeFlags,
} from 'typescript/unstable/sync'
import { packages } from '../tests/consumers/packages.mjs'
import { parseSource } from './lib/source-syntax.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const packageNames = packages.map(({ name }) => name)
const metadataPath = 'packages/components/reference'
const catalogPath = 'examples/components/gallery/catalog.ts'
const galleryDirectory = 'examples/components/gallery'
const controlsDirectory = 'examples/shared/controls'
const recipes = `${controlsDirectory}/Recipes.tsx`
const gallerySources = {
  accordion: `${controlsDirectory}/AccordionControls.tsx`,
  attachments: `${galleryDirectory}/AttachmentExamples.tsx`,
  avatar: `${galleryDirectory}/AvatarExample.tsx`,
  booleans: 'examples/components/BooleanControls.tsx',
  breadcrumbs: `${controlsDirectory}/BreadcrumbControls.tsx`,
  buttons: recipes,
  'calendar-ranges': `${galleryDirectory}/RangeCalendarExample.tsx`,
  'chart-bars': 'examples/shared/charts/BarCharts.tsx',
  'chart-descriptions': 'examples/shared/charts/DescriptionExample.tsx',
  choices: `${galleryDirectory}/MatchingChoices.tsx`,
  collapsible: `${controlsDirectory}/CollapsibleControls.tsx`,
  colors: `${galleryDirectory}/ColorExample.tsx`,
  commands: `${galleryDirectory}/CommandRecipe.tsx`,
  'context-menu': `${galleryDirectory}/ContextMenuExample.tsx`,
  'dashboard-layout': `${galleryDirectory}/DashboardLayoutExample.tsx`,
  dates: recipes,
  dialogs: recipes,
  display: 'examples/components/DisplayControls.tsx',
  'display-table': `${galleryDirectory}/DisplayTableExample.tsx`,
  'drag-and-drop': 'examples/shared/drag-and-drop/DragExample.tsx',
  entry: `${galleryDirectory}/EntryExample.tsx`,
  'event-calendar': `${galleryDirectory}/EventCalendarExample.tsx`,
  fields: recipes,
  files: `${controlsDirectory}/FileControls.tsx`,
  'form-actions': `${galleryDirectory}/FormActionsExample.tsx`,
  gantt: `${galleryDirectory}/GanttExample.tsx`,
  'hover-card': `${galleryDirectory}/HoverCardExample.tsx`,
  'image-crop': `${galleryDirectory}/AttachmentExamples.tsx`,
  icons: `${galleryDirectory}/IconsExample.tsx`,
  kanban: 'examples/shared/drag-and-drop/BoardExample.tsx',
  'task-board': `${galleryDirectory}/TaskBoardExample.tsx`,
  'locale-direction': `${galleryDirectory}/LocaleExample.tsx`,
  'log-viewport': `${galleryDirectory}/LogViewportExample.tsx`,
  markdown: `${galleryDirectory}/MarkdownExample.tsx`,
  'markdown-editor': `${galleryDirectory}/MarkdownEditorExample.tsx`,
  meter: `${galleryDirectory}/FlowExamples.tsx`,
  numbers: `${controlsDirectory}/NumberControls.tsx`,
  'one-time-code': `${galleryDirectory}/OneTimeCodeExample.tsx`,
  overlays: 'examples/components/OverlayControls.tsx',
  'reference-select': `${galleryDirectory}/ReferenceSelectExample.tsx`,
  'repeated-fields': `${galleryDirectory}/RepeatedFieldsExample.tsx`,
  resizable: `${controlsDirectory}/ResizableControls.tsx`,
  'sidebar-links': `${galleryDirectory}/FlowExamples.tsx`,
  sliders: `${galleryDirectory}/SliderExample.tsx`,
  'step-list': `${galleryDirectory}/FlowExamples.tsx`,
  'summary-list': `${galleryDirectory}/FlowExamples.tsx`,
  spreadsheet: `${galleryDirectory}/SpreadsheetExample.tsx`,
  table: recipes,
  tabs: `${controlsDirectory}/TabsControls.tsx`,
  themes: `${galleryDirectory}/ThemeReview.tsx`,
  'toast-provider': `${galleryDirectory}/ToastProviderExample.tsx`,
  toggles: `${galleryDirectory}/ToggleExample.tsx`,
  tree: `${controlsDirectory}/TreeExample.tsx`,
  'week-scheduler': `${galleryDirectory}/WeekSchedulerExample.tsx`,
  workflow: 'examples/shared/diagrams/DiagramExamples.tsx',
}
const outputs = ['docs/components.md', 'packages/components/manifest.json']
const read = (path) => readFileSync(join(root, path), 'utf8')
const compare = (left, right) => (left < right ? -1 : Number(left !== right))

function packageEntries() {
  return packageNames.flatMap((directory) => {
    const path = `packages/${directory}`
    const { name, exports } = JSON.parse(read(`${path}/package.json`))
    return Object.entries(exports).map(([key, conditions]) => ({
      path: name + (key === '.' ? '' : key.slice(1)),
      ...(conditions.types && {
        declaration: `${path}/${conditions.types.slice(2)}`,
      }),
    }))
  })
}

function galleryEntries() {
  const { body } = parseSource(catalogPath, read(catalogPath))
  const entries = body.find(
    (node) => node.declaration?.declarations?.[0]?.id.name === 'entries',
  ).declaration.declarations[0].init.expression.elements
  const labels = new Map(
    entries.map(({ properties }) => {
      const { id, label } = Object.fromEntries(
        properties.map(({ key, value }) => [key.name, value.value]),
      )
      return [id, label]
    }),
  )
  return new Map(
    Object.entries(gallerySources).map(([galleryId, href]) => {
      const label = labels.get(galleryId)
      assert.ok(label, `Unknown gallery entry: ${galleryId}`)
      assert.ok(existsSync(join(root, href)), `Missing gallery source: ${href}`)
      return [galleryId, { galleryId, label, href }]
    }),
  )
}

function metadataFiles() {
  return readdirSync(join(root, metadataPath))
    .filter((file) => file.endsWith('.json') && file !== 'exclusions.json')
    .sort(compare)
    .map((file) => ({
      name: file.slice(0, -5),
      ...JSON.parse(read(`${metadataPath}/${file}`)),
    }))
}

function typeOnlyExports(path, source) {
  return new Set(
    parseSource(path, source).body.flatMap((node) =>
      node.type === 'ExportNamedDeclaration'
        ? node.specifiers
            .filter(
              (specifier) =>
                node.exportKind === 'type' || specifier.exportKind === 'type',
            )
            .map(({ exported }) => exported.name ?? exported.value)
        : [],
    ),
  )
}

function declarationIndex(entries, callback) {
  const declarations = entries.flatMap(({ declaration }) =>
    declaration ? [join(root, declaration)] : [],
  )
  for (const declaration of declarations)
    assert.ok(
      existsSync(declaration),
      `Build the packages first. Missing ${relative(root, declaration)}`,
    )
  const directory = mkdtempSync(join(root, '.wfe-reference-'))
  const config = join(directory, 'tsconfig.json')
  const api = new API({ cwd: root })
  try {
    writeFileSync(
      config,
      JSON.stringify({
        extends: '../tsconfig.json',
        files: declarations,
        include: [],
      }),
    )
    const snapshot = api.updateSnapshot({ openProjects: [config] })
    const { program, checker } = snapshot.getProject(config)
    const modules = new Map()
    for (const { path, declaration } of entries) {
      if (!declaration) continue
      const file = program.getSourceFile(join(root, declaration))
      const symbol = checker.getSymbolAtLocation(file)
      const members = new Map()
      const types = typeOnlyExports(declaration, file.text)
      for (const exported of checker.getExportsOfModule(symbol)) {
        if (types.has(exported.name)) continue
        const target =
          exported.flags & SymbolFlags.Alias
            ? checker.getAliasedSymbol(exported)
            : exported
        if (target.flags & SymbolFlags.Value)
          members.set(exported.name, checker.getTypeOfSymbol(target))
      }
      modules.set(path, members)
    }
    return callback(checker, modules)
  } finally {
    api.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

const calls = (checker, type) =>
  checker.getSignaturesOfType(type, SignatureKind.Call)

function isComponent(checker, type) {
  return calls(checker, type).some(
    (signature) =>
      checker.typeToString(checker.getReturnTypeOfSignature(signature)) ===
      'Element',
  )
}

function ownProp(symbol) {
  return symbol.declarations.some(({ path }) => {
    const source = relative(root, path)
    return /^packages\/[^/]+\/dist\//.test(source)
  })
}

const commonProps = new Set([
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
  'children',
  'class',
  'disabled',
  'id',
  'name',
  'onBlur',
  'onChange',
  'onClick',
  'onFocus',
  'onInput',
  'placeholder',
  'readonly',
  'required',
  'type',
  'value',
  'defaultValue',
])

const typeFlags =
  NodeBuilderFlags.NoTruncation |
  NodeBuilderFlags.UseAliasDefinedOutsideCurrentScope

function componentProps(checker, type, defaults) {
  const parameters = calls(checker, type).flatMap((signature) => {
    const parameter = checker.getParameterType(signature, 0)
    if (!parameter) return []
    return parameter.flags & TypeFlags.Union
      ? parameter.getTypes()
      : [parameter]
  })
  const variants = parameters.map(
    (parameter) =>
      new Map(
        checker
          .getPropertiesOfType(parameter)
          .filter(
            (symbol) =>
              ownProp(symbol) ||
              Object.hasOwn(defaults, symbol.name) ||
              commonProps.has(symbol.name),
          )
          .map((symbol) => [symbol.name, symbol]),
      ),
  )
  const names = [
    ...new Set(variants.flatMap((variant) => [...variant.keys()])),
  ].sort(compare)
  for (const name of Object.keys(defaults))
    assert.ok(names.includes(name), `Default for unknown prop ${name}`)

  return names.map((name) => {
    const members = variants.flatMap((variant) =>
      variant.has(name) ? [variant.get(name)] : [],
    )
    const required =
      members.length === variants.length &&
      members.every((member) => !(member.flags & SymbolFlags.Optional))
    const types = [
      ...new Set(
        members.map((member) => {
          const declared = checker.typeToString(
            checker.getTypeOfSymbol(member),
            undefined,
            typeFlags,
          )
          return required ? declared : declared.replace(/ \| undefined$/, '')
        }),
      ),
    ]
    const meaningful = types.filter(
      (type) => type !== 'never' && (required || type !== 'undefined'),
    )
    const resultType =
      meaningful.length > 1
        ? meaningful
            .map((type) => (type.includes('=>') ? `(${type})` : type))
            .join(' | ')
        : (meaningful[0] ?? types[0])
    return {
      name,
      type: resultType,
      required,
      ...(Object.hasOwn(defaults, name) && { default: defaults[name] }),
    }
  })
}

function describeComponent(checker, type, defaults = {}) {
  const props = componentProps(checker, type, defaults)
  const callbacks = props.filter(({ name }) => /^on[A-Z]/.test(name))
  const controlled = props.flatMap(({ name: initial, type }) => {
    const key = /^default([A-Z])(.*)$/.exec(initial)
    if (!key || /^(?:never|undefined)$/.test(type)) return []
    const value = key[1].toLowerCase() + key[2]
    if (!props.some(({ name }) => name === value)) return []
    return [
      {
        value,
        default: initial,
        callbacks: callbacks
          .filter(({ name }) =>
            [
              `on${key[1]}${key[2]}Change`,
              ...(['value', 'checked'].includes(value) &&
              callbacks.some(
                (callback) =>
                  callback.name === 'onChange' &&
                  !callback.type.includes('EventHandler'),
              )
                ? ['onChange']
                : []),
            ].includes(name),
          )
          .map(({ name }) => name),
      },
    ]
  })
  return { props, callbacks, controlled }
}

function componentNames(checker, modules) {
  return [...modules]
    .filter(
      ([path]) =>
        path === '@wfe/components' || path.startsWith('@wfe/components/'),
    )
    .flatMap(([path, members]) =>
      [...members]
        .filter(([, type]) => isComponent(checker, type))
        .map(([name]) => `${path}#${name}`),
    )
    .sort(compare)
}

function describeFamilies(checker, modules, galleries, definitions) {
  return definitions.map(
    ({
      name,
      importPath,
      purpose,
      members,
      gallery,
      example,
      requiredParts = [],
      defaults = {},
      state = [],
      slots = [],
      actions = [],
      sharedPartPaths = [],
      ...rest
    }) => {
      assert.ok(purpose?.trim(), `${name}: missing composition purpose`)
      assert.ok(
        galleries.has(gallery) || rest.exampleLink,
        `${name}: unknown gallery entry ${gallery}`,
      )
      const exported = modules.get(importPath)
      assert.ok(exported, `${name}: unknown import path ${importPath}`)
      const apis = members.map((member) => {
        const type = exported.get(member)
        assert.ok(type, `${importPath} does not export ${member}`)
        if (!isComponent(checker, type)) {
          return {
            name: member,
            type: checker.typeToString(type, undefined, typeFlags),
          }
        }
        const parts = checker.getPropertiesOfType(type).flatMap((symbol) => {
          const part = checker.getTypeOfSymbol(symbol)
          if (!isComponent(checker, part) || symbol.name === 'Root') return []
          return [
            {
              name: `${member}.${symbol.name}`,
              ...describeComponent(
                checker,
                part,
                defaults[`${member}.${symbol.name}`],
              ),
            },
          ]
        })
        return {
          name: member,
          ...describeComponent(checker, type, defaults[member]),
          parts,
        }
      })
      const identities = members.map((member) => [member, exported.get(member)])
      const parts = members.flatMap((member) =>
        checker
          .getPropertiesOfType(exported.get(member))
          .map((part) => [
            `${member}.${part.name}`,
            checker.getTypeOfSymbol(part),
          ]),
      )
      const aliases = []
      const packageName = importPath.split('/').slice(0, 2).join('/')
      for (const [path, membersInModule] of modules) {
        // An alias shares the type of the original declaration, including named
        // exports of compound parts. Keep its path because names can repeat.
        if (path !== packageName && !path.startsWith(`${packageName}/`))
          continue
        // Unrelated compound parts can share a type, such as popup arrows.
        const candidates =
          path === importPath ||
          path === packageName ||
          sharedPartPaths.includes(path)
            ? [...identities, ...parts]
            : identities
        for (const [member, type] of membersInModule) {
          if (path === importPath && members.includes(member)) continue
          const original = candidates.find(([, other]) => other?.id === type.id)
          if (original && isComponent(checker, type))
            aliases.push({ importPath: path, name: member, of: original[0] })
        }
      }
      const reference = rest.exampleLink
        ? { label: 'Example', href: rest.exampleLink.replace(/^\.\.\//, '') }
        : galleries.get(gallery)
      return {
        name,
        importPath,
        purpose,
        api: apis,
        aliases,
        example,
        requiredParts,
        state,
        slots,
        actions,
        gallery: reference,
        ...(rest.notes && { notes: rest.notes }),
      }
    },
  )
}

export function buildReference() {
  const entries = packageEntries()
  const gallery = galleryEntries()
  const definitions = metadataFiles()
  const exclusions = JSON.parse(read(`${metadataPath}/exclusions.json`))
  return declarationIndex(entries, (checker, modules) => {
    const families = describeFamilies(checker, modules, gallery, definitions)
    const components = componentNames(checker, modules)
    return {
      manifest: {
        version: 1,
        entryPoints: entries.map(({ path }) => path),
        families,
        exclusions,
      },
      components,
    }
  })
}

function code(text) {
  // TypeScript can use backticks in template literal types.
  return text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``
}

function renderApi(api) {
  if (api.type) return [`- ${code(api.name)} has type ${code(api.type)}.`]
  const sections = [api, ...(api.parts ?? [])]
  return sections.map(({ name, props, controlled }) => {
    const fields = props.map((prop) => {
      const optional = prop.required ? '' : '?'
      const initial =
        prop.default === undefined
          ? ''
          : ` (default ${code(JSON.stringify(prop.default))})`
      return `${code(`${prop.name}${optional}: ${prop.type}`)}${initial}`
    })
    const pairs = controlled.map(({ value, default: initial, callbacks }) =>
      [value, initial, ...callbacks].map(code).join(' / '),
    )
    const propList = fields.length ? ` accepts ${fields.join(', ')}.` : ''
    const statePairs = pairs.length
      ? ` Controlled and uncontrolled pairs include ${pairs.join(', ')}.`
      : ''
    return `- ${code(name)}${propList}${statePairs}`
  })
}

function renderMarkdown(manifest) {
  return [
    '<!-- Generated by scripts/generate-components-reference.mjs. -->',
    '# Component reference',
    'Use these compositions with Solid and the built wfe packages. Import `@wfe/components/styles.css` once in the application.',
    'A question mark marks an optional prop. Defaults appear where the implementation supplies one. Inherited Solid HTML props follow the element that each component renders.',
    'Callbacks appear with the props that declare them. For union props, read the package declaration for constraints among props.',
    'Action descriptions name the callback for each interaction. A controlled component sends a request. The application accepts it by updating the controlled prop.',
    'Slots appear when their parts render. Dialog, Sheet, and the other context-only roots carry slots on their parts.',
    `The package ships manifest format ${manifest.version}. Import \`@wfe/components/manifest.json\` with the JSON import attribute. [JSON manifest](../packages/components/manifest.json)`,
    'To open an entry in a running gallery, append `?gallery=<id>` to the gallery URL.',
    [
      '| Family | Import path | Purpose |',
      '| --- | --- | --- |',
      ...manifest.families.map(
        ({ name, importPath, purpose }) =>
          `| [${name}](#${name.toLowerCase()}) | ${code(importPath)} | ${purpose.replaceAll('|', '\\|')} |`,
      ),
    ].join('\n'),
    ...manifest.families.flatMap((family) => [
      `## ${family.name}`,
      family.gallery.galleryId
        ? `${code(family.importPath)}. Gallery ID ${code(family.gallery.galleryId)}. [${family.gallery.label} preview source](../${family.gallery.href})`
        : `${code(family.importPath)}. [${family.gallery.label}](../${family.gallery.href})`,
      ...(family.notes ? [family.notes] : []),
      [
        family.requiredParts.length
          ? `Required parts include ${family.requiredParts.map(code).join(', ')}.`
          : '',
        family.slots.length
          ? `Slots include ${family.slots.map(code).join(', ')}.`
          : '',
        family.state.length
          ? `State attributes include ${family.state.map(code).join(', ')}.`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      `\`\`\`tsx\n${family.example.trim()}\n\`\`\``,
      family.api.flatMap(renderApi).join('\n'),
      ...(family.aliases.length
        ? [
            `Aliases include ${family.aliases.map(({ importPath, name }) => code(`${importPath}#${name}`)).join(', ')}.`,
          ]
        : []),
      ...(family.actions.length
        ? [
            family.actions
              .map(
                ({ name, argument, reports }) =>
                  `- ${code(name)} accepts ${code(argument)}. ${code(reports)} reports the change.`,
              )
              .join('\n'),
          ]
        : []),
    ]),
    ...(manifest.exclusions.length
      ? [
          '## Exclusions',
          manifest.exclusions
            .map(({ export: name, reason }) => `- ${code(name)}. ${reason}`)
            .join('\n'),
        ]
      : []),
  ]
    .filter(Boolean)
    .join('\n\n')
}

export async function generateReference({ check = false } = {}) {
  const { manifest } = buildReference()
  const config = await resolveConfig(join(root, outputs[0]))
  for (const family of manifest.families) {
    family.example = (
      await format(family.example, { ...config, parser: 'typescript' })
    ).trim()
  }
  const contents = [renderMarkdown(manifest), JSON.stringify(manifest)]
  for (const [index, path] of outputs.entries()) {
    const fresh = await format(contents[index], { ...config, filepath: path })
    if (check)
      assert.equal(
        existsSync(join(root, path)) && read(path) === fresh,
        true,
        `${path} is stale. Run node scripts/generate-components-reference.mjs.`,
      )
    else writeFileSync(join(root, path), fresh)
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  await generateReference({ check: process.argv.includes('--check') })
