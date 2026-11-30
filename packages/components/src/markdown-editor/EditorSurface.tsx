import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onSettled,
  untrack,
} from 'solid-js'
import { Portal } from '@solidjs/web'
import { FieldContext } from '../internal/fieldContext'
import { displayImage } from '../markdown/presentation'
import { MarkdownTask } from '../markdown/MarkdownTask'
import { richAttribute } from './rich-attributes'
import { richResult } from './rich-plugins'
import { mountRich } from './rich-runtime'
import type { RichOptions, RichSession } from './rich-runtime'
import { createRichState, richStatus } from './rich-state'
import type { RichState, RichStatus } from './rich-state'
import { layoutTasks } from './rich-tasks'
import type { TaskLayout } from './rich-tasks'
import type {
  MarkdownEditorChange,
  MarkdownEditorMessages,
  MarkdownEditorProps,
} from './types'

type SurfaceProps = Pick<
  MarkdownEditorProps,
  'baseUrl' | 'allowLink' | 'allowImage' | 'imageSource' | 'dir' | 'compact'
> & {
  inputId?: string
  label?: string
  labelledBy?: string
  describedBy?: string
  invalid: boolean
  readonly: boolean
  disabled: boolean
  value: string
  messages: MarkdownEditorMessages
  reportDraft: (marked: boolean) => void
  request: (next: string, origin: MarkdownEditorChange['origin']) => string
  openLink: () => boolean
  connect: (surface: { session: RichSession; status: () => RichStatus }) => void
}

type UserUpdate = { model: RichState; tasks: TaskLayout | undefined }

export default function EditorSurface(props: SurfaceProps) {
  let host: HTMLDivElement | undefined
  let session: RichSession | undefined
  const [user, setUser] = createSignal<UserUpdate>()
  const revision = createMemo(
    (previous: { model: RichState; user?: UserUpdate } | undefined) => {
      const value = props.value
      const update = user()
      const base =
        update !== previous?.user
          ? (update?.model ?? previous?.model)
          : previous?.model
      const next =
        base &&
        (base.accepted === value ||
          session?.isPublishing() ||
          session?.isComposing())
          ? base
          : createRichState(value, props.openLink, base)
      return { model: next, user: update }
    },
  )
  const model = () => revision().model
  const status = createMemo(() => richStatus(model()))
  const documentModel = createMemo(() => model().state.doc)
  const imageSources = createMemo(
    () => {
      const sources = new Map<string, string | undefined>()
      documentModel().descendants((node) => {
        if (node.type.name !== 'image') return
        const url = richAttribute(node, 'url')
        if (!sources.has(url)) sources.set(url, displayImage(url, props))
      })
      return sources
    },
    {
      equals: (previous, next) =>
        previous.size === next.size &&
        [...previous].every(
          ([url, source]) => next.has(url) && next.get(url) === source,
        ),
    },
  )
  const presentation = createMemo(() => ({
    baseUrl: props.baseUrl,
    allowLink: props.allowLink,
    imageSources: imageSources(),
    emptyLink: props.messages.emptyLink,
    image: props.messages.image,
    locked: props.messages.locked,
    lockedReasons: props.messages.lockedReasons,
  }))
  const options = createMemo((): RichOptions => ({
    presentation: presentation(),
    readonly: props.readonly,
    disabled: props.disabled,
    attributes: {
      class: 'ui-markdown-rich ui-textarea md-rich',
      role: 'textbox',
      'data-ui': '',
      'aria-multiline': 'true',
      'data-ui-text': 'prose',
      ...(props.inputId ? { id: props.inputId } : {}),
      ...(props.label ? { 'aria-label': props.label } : {}),
      ...(props.labelledBy ? { 'aria-labelledby': props.labelledBy } : {}),
      ...(props.describedBy ? { 'aria-describedby': props.describedBy } : {}),
      ...(props.invalid ? { 'aria-invalid': 'true' } : {}),
      ...(props.compact ? { 'data-compact': '' } : {}),
      ...(props.dir ? { dir: props.dir } : {}),
    },
  }))

  const projected = createMemo(
    (
      previous:
        { doc: RichState['state']['doc']; tasks: TaskLayout } | undefined,
    ) => {
      const current = model()
      const doc = current.state.doc
      if (previous?.doc === doc) return previous
      const change = user()
      if (change?.model === current && change.tasks)
        return { doc, tasks: change.tasks }
      return { doc, tasks: layoutTasks(document, doc, previous?.tasks) }
    },
  )
  const keys = createMemo(() => [...projected().tasks.keys()], {
    equals: (before, after) =>
      before.length === after.length &&
      before.every((key, index) => key === after[index]),
  })

  onSettled(() => {
    if (!host) return
    const view = mountRich(
      host,
      untrack(model),
      untrack(projected).tasks,
      untrack(options),
      props.openLink,
      () => untrack(() => props.value),
      props.request,
      (model, tasks) => {
        setUser({ model, tasks })
        props.reportDraft(Boolean(richResult(model.state).issue))
      },
    )
    session = view
    props.connect({ session: view, status })
    return () => {
      session = undefined
      view.destroy()
    }
  })

  createEffect(
    () => [model(), projected().tasks, options()] as const,
    ([next, tasks, nextOptions]) => {
      session?.synchronize(next, tasks, nextOptions)
    },
  )
  return (
    <>
      <div
        ref={(node) => {
          host = node
        }}
      />
      <FieldContext value={null}>
        <For each={keys()}>
          {(key) => {
            const task = () => projected().tasks.get(key)
            return (
              <Portal mount={task()?.host}>
                <MarkdownTask
                  label={task()?.label || props.messages.task}
                  checked={task()?.checked ?? false}
                  readonly={props.readonly || Boolean(status().limit)}
                  disabled={props.disabled}
                  invalid={props.invalid}
                  onInputChange={(input) => {
                    const accepted = task()?.checked ?? false
                    const checked = input.checked
                    if (checked === accepted) return
                    // The value callback can settle the owner before this event ends.
                    // Keep the bound checkbox at its accepted value until that request returns.
                    input.checked = accepted
                    session?.setTask(key, checked)
                  }}
                />
              </Portal>
            )
          }}
        </For>
      </FieldContext>
    </>
  )
}
