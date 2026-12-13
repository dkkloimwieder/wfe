import { For, Show } from 'solid-js'
import { Dynamic } from '@solidjs/web'
import { Breadcrumbs } from '@wfe/components/breadcrumbs'

export function WorkspaceBreadcrumbs(props: {
  label: string
  items: readonly { label: string; href?: string }[]
  title: string
  titleAs?: 'h1' | 'h2'
  titleRef?: (node: HTMLHeadingElement) => void
  onNavigate?: (href: string) => void
}) {
  return (
    <Breadcrumbs aria-label={props.label} separator="/">
      <Breadcrumbs.List>
        <For each={props.items}>
          {(item, index) => (
            <Breadcrumbs.Item>
              <Show when={index() > 0}>
                <Breadcrumbs.Separator />
              </Show>
              <Show when={item.href} fallback={<span>{item.label}</span>}>
                {(href) => (
                  <Breadcrumbs.Link
                    href={href()}
                    onClick={(event) => {
                      if (
                        !props.onNavigate ||
                        event.button ||
                        event.ctrlKey ||
                        event.metaKey ||
                        event.shiftKey ||
                        event.altKey
                      )
                        return
                      event.preventDefault()
                      props.onNavigate(href())
                    }}
                  >
                    {item.label}
                  </Breadcrumbs.Link>
                )}
              </Show>
            </Breadcrumbs.Item>
          )}
        </For>
        <Breadcrumbs.Item>
          <Breadcrumbs.Separator />
          <Dynamic
            component={props.titleAs ?? 'h1'}
            class="ui-dashboard-title"
            ref={props.titleRef}
            tabindex={-1}
          >
            <Breadcrumbs.Current>{props.title}</Breadcrumbs.Current>
          </Dynamic>
        </Breadcrumbs.Item>
      </Breadcrumbs.List>
    </Breadcrumbs>
  )
}
