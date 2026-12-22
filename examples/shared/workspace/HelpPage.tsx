import { DEV, onSettled } from 'solid-js'
import { DashboardPanel } from '@wfe/components/dashboard'
import { MarkdownView } from '@wfe/components/markdown'
import { plainClick } from './Help'

export function HelpPage(props: {
  text: string
  section: string
  navigate: (path: string) => void
}) {
  let article!: HTMLElement
  onSettled(() => {
    // MarkdownView namespaces IDs per instance. Match the public fragment locally.
    const heading = [
      ...article.querySelectorAll<HTMLElement>('[data-markdown-anchor]'),
    ].find((node) => node.dataset.markdownAnchor === props.section)
    if (heading) heading.scrollIntoView({ block: 'start', behavior: 'instant' })
    article.style.visibility = 'visible'
    if (DEV && props.section && !heading)
      throw new Error('Missing help section: ' + props.section)
  })
  return (
    <DashboardPanel class="workspace-help-panel">
      <article
        ref={article}
        data-section={props.section || undefined}
        style={{ visibility: 'hidden' }}
        onClick={(event) => {
          if (!plainClick(event) || !(event.target instanceof Element)) return
          const link = event.target.closest('a')
          if (!link || link.origin !== location.origin) return
          event.preventDefault()
          props.navigate(link.pathname + link.hash)
        }}
      >
        <MarkdownView value={props.text} readonly anchors />
      </article>
    </DashboardPanel>
  )
}
