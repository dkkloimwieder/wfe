import { createMemo, For } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { IconName } from '@wfe/components'
import type { DashboardNavigation } from '@wfe/components/layout'
import { BlockNavigation, BlockShell, blockSectionHash } from './blocksParts'
import type { GalleryAppearance } from './galleryAppearance'

type SectionGroup<Family extends string> = {
  title: string
  icon: IconName
  family: Family
  sections: readonly string[]
}

function readSection<Family extends string>(
  groups: readonly SectionGroup<Family>[],
  hash: string,
) {
  for (const group of groups) {
    const section = group.sections.find(
      (name) => blockSectionHash(group.title, name) === hash,
    )
    if (section) return { family: group.family, section }
  }
  return undefined
}

function firstSection<Family extends string>(
  groups: readonly SectionGroup<Family>[],
) {
  const first = groups[0]!
  return { family: first.family, section: first.sections[0]! }
}

export function createBlockAppRoute<Family extends string>(
  appearance: GalleryAppearance,
  groups: Accessor<readonly SectionGroup<Family>[]>,
) {
  const hash = createMemo(() => appearance.url().hash)
  const route = createMemo(
    () => readSection(groups(), hash()) ?? firstSection(groups()),
    {
      equals: (left, right) =>
        left.family === right.family && left.section === right.section,
    },
  )
  const active = (family: Family) => route().family === family
  const section = (family: Family) =>
    active(family) ? route().section : undefined

  function navigate(
    group: SectionGroup<Family>,
    name: string,
    replace = false,
  ) {
    const url = new URL(appearance.url())
    url.hash = blockSectionHash(group.title, name)
    if (url.href === window.location.href) return
    if (replace) window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
    appearance.setUrl(url)
  }

  function select(family: Family, name: string) {
    if (section(family) === name) return
    const group = groups().find(
      (item) => item.family === family && item.sections.includes(name),
    )
    if (group) navigate(group, name)
  }

  function revealRole(
    previous: readonly SectionGroup<Family>[],
    allowed: readonly SectionGroup<Family>[],
  ) {
    const currentHash = hash()
    if (readSection(allowed, currentHash)) return false
    const current = readSection(previous, currentHash) ?? firstSection(previous)
    const group = allowed.find(
      (item) =>
        item.family === current.family &&
        item.sections.includes(current.section),
    )
    const first = allowed[0]!
    if (!group) navigate(first, first.sections[0]!, true)
    else if (
      currentHash ||
      group !== first ||
      current.section !== first.sections[0]
    )
      navigate(group, current.section, true)
    return !group
  }

  return { groups, route, active, section, select, revealRole }
}

export function BlocksAppShell<Family extends string>(props: {
  router: ReturnType<typeof createBlockAppRoute<Family>>
  title: string
  breadcrumbs?: JSX.Element
  header?: JSX.Element
  fillTable: boolean
  navigationLabel: string
  navigationStart?: (controls: DashboardNavigation) => JSX.Element
  defaultOpen?: (group: SectionGroup<Family>) => boolean
  children: JSX.Element
}) {
  return (
    <BlockShell
      title={props.title}
      breadcrumbs={props.breadcrumbs}
      header={props.header}
      fillTable={props.fillTable}
      navigationLabel={props.navigationLabel}
      navigation={(controls) => (
        <>
          {props.navigationStart?.(controls)}
          <For each={props.router.groups()}>
            {(group) => (
              <BlockNavigation
                title={group.title}
                icon={group.icon}
                sections={group.sections}
                value={props.router.section(group.family)}
                onChange={(name) => props.router.select(group.family, name)}
                controls={controls}
                defaultOpen={props.defaultOpen?.(group)}
              />
            )}
          </For>
        </>
      )}
    >
      {props.children}
    </BlockShell>
  )
}
