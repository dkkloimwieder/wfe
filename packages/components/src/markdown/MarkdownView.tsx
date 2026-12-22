import { createMemo, createUniqueId, For, Show } from 'solid-js'
import { Dynamic } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { MarkdownTask } from './MarkdownTask'
import { InlineAlert, Separator } from '../components/Display'
import { styledClasses } from '../internal/classes'
import { FieldContext } from '../internal/fieldContext'
import { useLocaleScope } from '../internal/locale'
import { resolveMessages } from '../internal/messages'
import {
  definitions,
  excerpt,
  labelOf,
  isSingleTaskMarker,
  parse,
  sourceOf,
  tableWidth,
  walk,
} from './parse'
import { displayImage, projectBlocks } from './presentation'
import type { Block, BlockProjection } from './presentation'
import type {
  MarkdownContent,
  MarkdownMessages,
  MarkdownNodeOf,
  MarkdownViewProps,
  TaskItem,
} from './types'
import { headingSlug, resolveUrl } from './urls'

const headings = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const
const defaultMessages: MarkdownMessages = {
  displayLimit: (limit) => `Markdown reached a display limit (${limit}).`,
  tableLabel: 'Markdown table',
  imageLabel: 'Image',
  taskLabel: 'Task',
}

/** Render CommonMark and GFM without interpreting raw HTML. */
export function MarkdownView(props: MarkdownViewProps): JSX.Element {
  const namespace = 'wfe-md-' + createUniqueId()
  const locale = useLocaleScope()
  const messages = resolveMessages(defaultMessages, locale.markdownMessages)
  const document = createMemo(() => parse(props.value))
  const refs = createMemo(() => definitions(document().tree))
  const projection = createMemo<BlockProjection>((previous) =>
    projectBlocks(
      props.value,
      document().tree.children,
      previous?.entries ?? [],
    ),
  )
  const anchors = createMemo(() => {
    const byBlock = new Map<Block, Map<number, { id: string; slug: string }>>()
    const bySlug = new Map<string, string>()
    if (!props.anchors) return { byBlock, bySlug }
    const suffixes = new Map<string, number>()
    let unnamed = 0
    for (const block of projection().entries) {
      for (const node of walk(block.node)) {
        if (node.type !== 'heading') continue
        const slug = headingSlug(labelOf(node)) || 'section-' + ++unnamed
        let unique = slug
        let suffix = suffixes.get(slug) ?? 2
        while (bySlug.has(unique)) unique = slug + '-' + suffix++
        suffixes.set(slug, suffix)
        const id = namespace + '-' + unique
        bySlug.set(unique, id)
        let offsets = byBlock.get(block)
        if (!offsets) {
          offsets = new Map()
          byBlock.set(block, offsets)
        }
        offsets.set(node.position?.start.offset ?? 0, { id, slug: unique })
      }
    }
    return { byBlock, bySlug }
  })
  const policy = () => ({
    baseUrl: props.baseUrl,
    allowLink: props.allowLink,
    fragment: (slug: string) => anchors().bySlug.get(slug.toLowerCase()),
  })

  function Link(linkProps: {
    url: string
    title?: string
    children: JSX.Element
  }): JSX.Element {
    const link = createMemo(() => resolveUrl(linkProps.url, policy()))
    return (
      <Dynamic
        component={link() ? 'a' : 'span'}
        href={link()?.href}
        title={link() ? linkProps.title : undefined}
      >
        {linkProps.children}
      </Dynamic>
    )
  }

  function Image(imageProps: {
    url: string
    title?: string
    alt?: string
    inLink: boolean
  }): JSX.Element {
    const src = createMemo(() => displayImage(imageProps.url, props))
    const label = () => imageProps.alt || messages.imageLabel
    return (
      <Show
        when={src()}
        fallback={
          imageProps.inLink ? (
            <span>{label()}</span>
          ) : (
            <Link url={imageProps.url} title={imageProps.title}>
              {label()}
            </Link>
          )
        }
      >
        {(allowed) => (
          <img
            src={allowed()}
            alt={imageProps.alt ?? ''}
            title={imageProps.title}
            loading="lazy"
            referrerpolicy="no-referrer"
          />
        )}
      </Show>
    )
  }

  function renderTask(node: TaskItem, block: Block): JSX.Element {
    const label = labelOf(node.children[0] ?? node).trim()
    const relative = (node.data?.marker ?? -1) - block.offset
    const marker = () => {
      const start = projection().positions.get(block)
      return start === undefined ? -1 : start + relative
    }
    const checked = () => /[xX]/.test(props.value[marker()] ?? '')
    const editableMarker = () => isSingleTaskMarker(props.value, marker())
    const readonly = () =>
      props.readonly || !props.onValueChange || !editableMarker()
    function request(next: boolean) {
      if (props.disabled || readonly() || next === checked()) return
      const offset = marker()
      const value = props.value
      props.onValueChange?.(
        value.slice(0, offset) + (next ? 'x' : ' ') + value.slice(offset + 1),
        { origin: 'task', checked: next, offset },
      )
    }
    // A native label forwards pointer activation to the input. Listen there
    // so the shared form reset path never requests a Markdown edit.
    return (
      <MarkdownTask
        label={label || messages.taskLabel}
        checked={checked()}
        readonly={readonly()}
        disabled={props.disabled}
        invalid={props.invalid}
        onInputChange={(input) => request(input.checked)}
      />
    )
  }

  function renderListItem(
    list: MarkdownNodeOf<'list'>,
    item: MarkdownNodeOf<'listItem'>,
    block: Block,
  ): JSX.Element {
    const task = typeof item.checked === 'boolean'
    const firstParagraph = task
      ? item.children.findIndex((child) => child.type === 'paragraph')
      : -1
    return (
      <li data-task={task ? '' : undefined}>
        {task && firstParagraph < 0 ? renderTask(item, block) : null}
        {item.children.map((child, index) => {
          if (child.type !== 'paragraph') return renderNode(child, block)
          const leading =
            index === firstParagraph ? renderTask(item, block) : null
          const text = inline(child.children, block)
          return list.spread || item.spread ? (
            <p>
              {leading}
              {text}
            </p>
          ) : (
            [leading, text]
          )
        })}
      </li>
    )
  }

  function inline(
    nodes: readonly MarkdownContent[],
    block: Block,
    inLink = false,
  ): JSX.Element[] {
    return nodes.map((node) => renderNode(node, block, true, inLink))
  }

  function tableCells(
    row: MarkdownNodeOf<'tableRow'> | undefined,
    table: MarkdownNodeOf<'table'>,
    header: boolean,
    block: Block,
  ): JSX.Element[] {
    const width = tableWidth(table)
    return Array.from({ length: width }, (_, index) => {
      const content = inline(row?.children[index]?.children ?? [], block)
      return (
        <Dynamic
          component={header ? 'th' : 'td'}
          data-ui-text="prose"
          scope={header ? 'col' : undefined}
          data-column-alignment={table.align?.[index] ?? undefined}
        >
          {index === 0 && width === 2 ? (
            <span class="ui-markdown-table-label">{content}</span>
          ) : (
            content
          )}
        </Dynamic>
      )
    })
  }

  function heading(depth: number): (typeof headings)[number] {
    const offset = props.headingOffset ?? 0
    const extra = Number.isFinite(offset) ? Math.max(0, Math.trunc(offset)) : 0
    return headings[Math.min(5, depth - 1 + extra)]!
  }

  function literal(node: MarkdownContent, block: Block): string {
    const start = projection().positions.get(block)
    return start === undefined
      ? ''
      : sourceOf(props.value, node, start - block.offset)
  }

  function renderNode(
    node: MarkdownContent,
    block: Block,
    inlineHtml = false,
    inLink = false,
  ): JSX.Element {
    switch (node.type) {
      case 'text':
        return node.value
      case 'paragraph':
        return <p>{inline(node.children, block)}</p>
      case 'heading': {
        const anchor = () =>
          anchors()
            .byBlock.get(block)
            ?.get(node.position?.start.offset ?? 0)
        return (
          <Dynamic
            component={heading(node.depth)}
            data-ui-text="prose"
            id={anchor()?.id}
            data-markdown-anchor={anchor()?.slug}
          >
            {inline(node.children, block)}
          </Dynamic>
        )
      }
      case 'blockquote':
        return (
          <blockquote>
            {node.children.map((child) => renderNode(child, block))}
          </blockquote>
        )
      case 'thematicBreak':
        return <Separator />
      case 'code':
        return (
          <pre>
            <code>{node.value}</code>
          </pre>
        )
      case 'inlineCode':
        return <code>{node.value}</code>
      case 'break':
        return <br />
      case 'emphasis':
        return <em>{inline(node.children, block, inLink)}</em>
      case 'strong':
        return <strong>{inline(node.children, block, inLink)}</strong>
      case 'delete':
        return <del>{inline(node.children, block, inLink)}</del>
      case 'definition':
        return null
      case 'html':
        return inlineHtml ? (
          <>{literal(node, block)}</>
        ) : (
          <pre>
            <code>{literal(node, block)}</code>
          </pre>
        )
      case 'link': {
        const text = inline(node.children, block, true)
        return inLink ? (
          text
        ) : (
          <Link url={node.url} title={node.title ?? undefined}>
            {text}
          </Link>
        )
      }
      case 'image':
        return (
          <Image
            url={node.url}
            title={node.title ?? undefined}
            alt={node.alt ?? undefined}
            inLink={inLink}
          />
        )
      case 'linkReference': {
        const ref = () => refs().get(node.identifier)
        const text = inline(node.children, block, true)
        return inLink ? (
          text
        ) : (
          <Link url={ref()?.url ?? ''} title={ref()?.title ?? undefined}>
            {text}
          </Link>
        )
      }
      case 'imageReference': {
        const ref = () => refs().get(node.identifier)
        return (
          <Image
            url={ref()?.url ?? ''}
            title={ref()?.title ?? undefined}
            alt={node.alt ?? undefined}
            inLink={inLink}
          />
        )
      }
      case 'list':
        return (
          <Dynamic
            component={node.ordered ? 'ol' : 'ul'}
            start={node.ordered ? (node.start ?? undefined) : undefined}
          >
            {node.children.map((item) => renderListItem(node, item, block))}
          </Dynamic>
        )
      case 'table':
        return (
          <div
            class="table-scroll"
            tabindex={0}
            role="region"
            aria-label={messages.tableLabel}
          >
            <table class="ui-table" data-cell-wrap="anywhere">
              <thead>
                <tr>{tableCells(node.children[0], node, true, block)}</tr>
              </thead>
              <tbody>
                {node.children.slice(1).map((row) => (
                  <tr>{tableCells(row, node, false, block)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      default:
        return <>{literal(node, block)}</>
    }
  }

  return (
    <div
      class={styledClasses('ui-markdown-view', props.class)}
      data-slot="markdown-view"
      data-ui=""
      data-ui-text="prose"
      dir={props.dir ?? locale.dir()}
    >
      <FieldContext value={null}>
        <Show
          when={document().limit}
          fallback={
            <For each={projection().entries}>
              {(block) => renderNode(block.node, block)}
            </For>
          }
        >
          {(limit) => (
            <>
              <InlineAlert tone="warning" announce="polite">
                {messages.displayLimit(limit())}
              </InlineAlert>
              <pre>{excerpt(props.value)}</pre>
            </>
          )}
        </Show>
      </FieldContext>
    </div>
  )
}
