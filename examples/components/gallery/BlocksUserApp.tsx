import { createSignal } from 'solid-js'
import { DropdownMenu } from '@wfe/components'
import { useDemoSetting } from '../../shared/settings/useDemoSetting'
import { BlocksAppShell, createBlockAppRoute } from './BlocksAppShell'
import { BlocksUserAccount } from './BlocksUserAccount'
import { BlocksUserHome } from './BlocksUserHome'
import { BlocksUserNotifications } from './BlocksUserNotifications'
import { BlocksUserPreferences } from './BlocksUserPreferences'
import { BlocksUserSupport } from './BlocksUserSupport'
import { userMember } from './blocksData'
import {
  accountSections,
  accountTableSections,
  homeSections,
  preferenceSections,
} from './blocksUserData'
import type { GalleryAppearance } from './galleryAppearance'

const groups = [
  { title: 'Home', icon: 'grid', family: 'home', sections: homeSections },
  {
    title: 'Support',
    icon: 'people',
    family: 'support',
    sections: ['My tickets'],
  },
  {
    title: 'Notifications',
    icon: 'navigation',
    family: 'notifications',
    sections: ['Notifications inbox'],
  },
  {
    title: 'Account',
    icon: 'people',
    family: 'account',
    sections: accountSections,
  },
  {
    title: 'Preferences',
    icon: 'controls',
    family: 'preferences',
    sections: preferenceSections,
  },
] as const

export function BlocksUserApp(props: { appearance: GalleryAppearance }) {
  const profile = useDemoSetting('profile', userMember)
  const router = createBlockAppRoute(props.appearance, () => groups)
  const { route, active, section, select } = router
  const [requestedTicket, setRequestedTicket] = createSignal<{ id: string }>()

  return (
    <BlocksAppShell
      router={router}
      title={route().section}
      fillTable={
        active('home') ||
        active('support') ||
        active('notifications') ||
        (active('account') && accountTableSections.includes(route().section)) ||
        section('preferences') === 'Saved table views'
      }
      navigationLabel="User navigation"
      header={
        <DropdownMenu placement="bottom-end">
          <DropdownMenu.Trigger
            aria-label={`Account menu for ${profile().name}`}
          >
            {profile().name}
            <DropdownMenu.Icon />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content>
              <DropdownMenu.Item
                closeOnSelect
                onSelect={() => select('account', accountSections[0])}
              >
                Account
              </DropdownMenu.Item>
              <DropdownMenu.Item
                closeOnSelect
                onSelect={() => select('preferences', preferenceSections[0])}
              >
                Preferences
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu>
      }
    >
      <BlocksUserHome
        contentOnly
        visible={active('home')}
        section={section('home')}
        onSupport={() => select('support', 'My tickets')}
      />
      <BlocksUserSupport
        contentOnly
        visible={active('support')}
        requestedTicket={requestedTicket()}
      />
      <BlocksUserNotifications
        contentOnly
        visible={active('notifications')}
        onOpenTicket={(id) => {
          setRequestedTicket({ id })
          select('support', 'My tickets')
        }}
        onOpenSecurity={() => select('account', accountSections[1])}
      />
      <BlocksUserAccount
        contentOnly
        visible={active('account')}
        section={section('account')}
      />
      <BlocksUserPreferences
        contentOnly
        visible={active('preferences')}
        section={section('preferences')}
      />
    </BlocksAppShell>
  )
}
