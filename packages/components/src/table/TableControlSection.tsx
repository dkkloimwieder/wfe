import { CollapsibleSection } from '../components/CollapsibleSection'
import type { JSX } from '@solidjs/web'

export function TableControlSection(props: {
  title: string
  summary?: string
  defaultOpen?: boolean
  children: JSX.Element
}) {
  return (
    <CollapsibleSection
      class="table-control-section"
      contentClass="table-control-content"
      defaultOpen={props.defaultOpen}
      title={props.title}
      count={props.summary}
    >
      {props.children}
    </CollapsibleSection>
  )
}
