import {
  createContext,
  createMemo,
  DEV,
  lazy,
  createSignal,
  Show,
  useContext,
} from 'solid-js'
import { Icon } from '@wfe/components/icon'
import { iconCircleQuestionMark } from '@wfe/components/icons'
import { DashboardPanel } from '@wfe/components/dashboard'
import { InlineAlert } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'
import { FormActions } from '@wfe/components/form-layout'
import { DropdownMenu } from '@wfe/components/dropdown-menu'
import { Tooltip } from '@wfe/components/tooltip'
import { demoSettings } from '../settings/demoSettings'
import { useDemoSetting } from '../settings/useDemoSetting'
import { HelpPage } from './HelpPage'
import './help.css'

export type HelpTarget = `${string}#${string}`
type Navigate = (path: string) => void

function HelpFailure(props: { label: string; retry: () => void }) {
  return (
    <DashboardPanel class="workspace-help-panel">
      <InlineAlert announce="assertive" tone="error">
        Could not load help: {props.label}.
      </InlineAlert>
      <FormActions>
        <Button onClick={props.retry}>Retry</Button>
      </FormActions>
    </DashboardPanel>
  )
}

export function helpPages(
  labels: readonly string[],
  files: Record<string, string>,
) {
  return labels.map((label) => {
    const name = label.toLowerCase()
    const path = Object.keys(files).find((key) => key.endsWith(`/${name}.md`))
    const url = path && files[path]
    if (!url) throw new Error('Missing help page: ' + label)
    const load = () => {
      return lazy(async () => {
        try {
          const response = await fetch(url)
          if (!response.ok) throw new Error(response.statusText)
          const text = await response.text()
          return {
            default: (props: { section: string; navigate: Navigate }) => (
              <HelpPage {...props} text={text} />
            ),
          }
        } catch {
          return {
            default: () => (
              <HelpFailure
                label={label}
                retry={() => setPage({ Page: load() })}
              />
            ),
          }
        }
      })
    }
    const [component, setPage] = createSignal({ Page: load() })
    return {
      label,
      id: 'help-' + name,
      href: '/help/' + name,
      accessibleLabel: 'Help: ' + label,
      component,
    }
  })
}

export function createHelp(pages: ReturnType<typeof helpPages>) {
  const enabled = useDemoSetting('showHelp', false)
  const group = { label: 'Help', icon: 'form' as const, pages }
  function route(path: string) {
    const page = pages.find((p) => p.href === path)
    if (!page) return
    const section = location.hash.slice(1)
    return {
      active: page.id,
      title: page.label,
      fill: false,
      section,
      parent: { id: 'help', label: 'Help', href: '/help/overview' },
      render: (navigate: Navigate) => (
        <Show when={page.component().Page} keyed>
          {(Page) => <Page section={section} navigate={navigate} />}
        </Show>
      ),
    }
  }
  return {
    enabled,
    group,
    route,
    menu: () => <HelpMenuItem enabled={enabled()} />,
  }
}

type Help = ReturnType<typeof createHelp>
export const HelpContext = createContext<{ help: Help; navigate: Navigate }>()

function HelpMenuItem(props: { enabled: boolean }) {
  return (
    <DropdownMenu.CheckboxItem
      checked={props.enabled}
      onChange={(value) => void demoSettings.set('showHelp', value)}
    >
      <DropdownMenu.ItemLabel>Show help</DropdownMenu.ItemLabel>
      <DropdownMenu.ItemIndicator>
        <Icon name="check" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.CheckboxItem>
  )
}

export function plainClick(event: MouseEvent) {
  return (
    !event.defaultPrevented &&
    !event.button &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

export function HelpLink(props: { title: string; to: HelpTarget }) {
  const { help, navigate } = useContext(HelpContext)
  const destination = createMemo(() => {
    const href = '/help/' + props.to
    const path = href.split('#')[0]
    const page = help.group.pages.find((entry) => entry.href === path)
    if (!page && DEV) throw new Error('Missing help page: ' + path)
    return { href, page }
  })
  const label = () => 'Help: ' + props.title
  function prepare() {
    void destination().page?.component().Page.preload()
  }
  return (
    <span class="workspace-help-slot">
      <Show when={help.enabled()}>
        <Tooltip.Root>
          <Tooltip.Trigger
            as="a"
            kind="icon"
            variant="ghost"
            href={destination().href}
            aria-label={label()}
            onPointerEnter={prepare}
            onFocus={prepare}
            onClick={(event) => {
              if (!plainClick(event)) return
              event.preventDefault()
              navigate(destination().href)
            }}
          >
            <Icon glyph={iconCircleQuestionMark} />
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>{label()}</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Show>
    </span>
  )
}
