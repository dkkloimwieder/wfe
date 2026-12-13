import { createSignal, Show } from 'solid-js'
import { DropdownMenu, InlineAlert } from '@wfe/components'
import {
  AccountMenu,
  AccountMenuChoices,
} from '../../shared/navigation/AccountMenu'
import { WorkspaceBreadcrumbs } from '../../shared/navigation/WorkspaceBreadcrumbs'
import { demoSettings } from '../../shared/settings/demoSettings'
import { useDemoSetting } from '../../shared/settings/useDemoSetting'
import { BlocksAppShell, createBlockAppRoute } from './BlocksAppShell'
import { BlocksAppCatalog, catalogSections } from './BlocksAppCatalog'
import {
  billingSections,
  billingTableSection,
  BlocksBilling,
} from './BlocksBilling'
import { BlocksCreateTenant } from './BlocksCreateTenant'
import { DashboardContent, dashboardTableSections } from './BlocksDashboard'
import { dashboardGroups } from './BlocksDashboardSidebar'
import { BlocksIntegrations, integrationSections } from './BlocksIntegrations'
import {
  BlocksIssueTracker,
  supportSections,
  supportTableSections,
} from './BlocksIssueTracker'
import { RecordsContent, recordGroups } from './BlocksRecordsSidebar'
import { BlocksTenantAdmin, tenantTableSections } from './BlocksTenantAdmin'
import { BlocksTenantSettings, settingsSections } from './BlocksTenantSettings'
import { BlocksUserAccount } from './BlocksUserAccount'
import { accessSections, BlocksUserDetail } from './BlocksUserDetail'
import { BlocksUserHome } from './BlocksUserHome'
import { BlocksUserInvitation } from './BlocksUserInvitation'
import { BlocksUserNotifications } from './BlocksUserNotifications'
import { BlocksUserPreferences } from './BlocksUserPreferences'
import { BlocksUserSupport } from './BlocksUserSupport'
import { choicesFor, tabNames, tenants, userMember } from './blocksData'
import type { Tenant } from './blocksData'
import {
  accountSections,
  accountTableSections,
  homeSections,
  preferenceSections,
  userRoles,
} from './blocksUserData'
import { createApplicationAccess } from './blocksParts'
import type { GalleryAppearance } from './galleryAppearance'

const platformDashboard = 'Platform dashboard'
const groups = [
  { title: 'Tenant', icon: 'people', family: 'tenant', sections: tabNames },
  {
    title: 'Tenant settings',
    icon: 'controls',
    family: 'settings',
    sections: settingsSections,
  },
  {
    title: 'Services',
    icon: 'navigation',
    family: 'services',
    sections: [...billingSections, ...integrationSections],
  },
  ...recordGroups
    .filter((group) => group.title !== 'Support')
    .map((group) => ({ ...group, family: 'records' as const })),
  {
    title: 'Support',
    icon: 'people',
    family: 'support',
    sections: supportSections,
  },
  ...dashboardGroups.map((group) => ({
    ...group,
    family: 'dashboard' as const,
    sections:
      group.title === 'Overview'
        ? [platformDashboard, ...group.sections]
        : group.sections,
  })),
  {
    title: 'Applications',
    icon: 'grid',
    family: 'catalog',
    sections: catalogSections,
  },
  {
    title: 'Platform',
    icon: 'key',
    family: 'access',
    sections: [...accessSections, 'Create tenant'],
  },
] as const

const userGroups = [
  {
    title: 'Integrations',
    icon: 'navigation',
    family: 'services',
    sections: integrationSections,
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
  {
    title: 'Onboarding',
    icon: 'form',
    family: 'onboarding',
    sections: ['Invitation and onboarding'],
  },
] as const

const customerWorkspace = {
  title: 'Workspace',
  icon: 'navigation',
  family: 'workspace',
  sections: ['My tickets', 'Notifications inbox'],
} as const

const memberHome = {
  title: 'Member home',
  icon: 'grid',
  family: 'home',
  sections: homeSections,
} as const

const roleGroups = {
  'Platform administrator': groups,
  'Tenant administrator': groups.filter(
    ({ family }) => family !== 'dashboard' && family !== 'access',
  ),
  Member: [memberHome, customerWorkspace, ...userGroups],
  Customer: [customerWorkspace, ...userGroups],
} as const

type Role = (typeof userRoles)[number]
const organizationChoices = tenants.map(({ id, name }) => ({
  value: id,
  label: name,
}))
const roleChoices = choicesFor(userRoles)
type Family = (typeof roleGroups)[Role][number]['family']
const userFamilies = new Set<Family>(
  roleGroups.Member.filter(({ family }) => family !== 'services').map(
    ({ family }) => family,
  ),
)

export function BlocksAdminApp(props: { appearance: GalleryAppearance }) {
  const [tenant, setTenant] = createSignal<Tenant>(tenants[0])
  const [requestedTicket, setRequestedTicket] = createSignal<{ id: string }>()
  let accountTrigger: HTMLButtonElement | undefined
  let shownRole: Role = 'Platform administrator'
  const access = createApplicationAccess()
  const profile = useDemoSetting('profile', userMember)
  const role = useDemoSetting('role', 'Platform administrator', revealRoleRoute)
  const [roleFailure, setRoleFailure] = createSignal('')
  const router = createBlockAppRoute<Family>(
    props.appearance,
    () => roleGroups[role()],
  )
  const { route, active, section, select } = router
  const integrationSection = () =>
    integrationSections.find((name) => name === section('services'))
  const billingSection = () =>
    billingSections.find((name) => name === section('services'))
  const accessSection = () =>
    accessSections.find((name) => name === section('access'))
  const title = () => {
    if (active('home')) return 'Member home'
    if (integrationSection()) return 'Integrations and webhooks'
    return route().section
  }

  function revealRoleRoute(next: Role) {
    if (next === shownRole) return
    const previous = shownRole
    shownRole = next
    if (router.revealRole(roleGroups[previous], roleGroups[next])) {
      accountTrigger
        ?.closest('.blocks-page')
        ?.querySelector(':scope > .ui-dashboard-navigation')
        ?.scrollTo({ top: 0 })
    }
  }

  async function viewAs(value: string) {
    const next = userRoles.find((role) => role === value)
    if (!next) return
    try {
      await demoSettings.set('role', next)
      setRoleFailure('')
    } catch {
      setRoleFailure('Could not save the demo role.')
    }
  }

  return (
    <BlocksAppShell
      router={router}
      title={title()}
      breadcrumbs={
        <WorkspaceBreadcrumbs
          label="Admin location"
          items={[{ label: tenant().name }, { label: 'Admin application' }]}
          title={title()}
          titleAs="h2"
        />
      }
      header={
        <AccountMenu
          name={profile().name}
          role={role()}
          triggerRef={(node) => {
            accountTrigger = node
          }}
        >
          <AccountMenuChoices
            label="Organization"
            value={tenant().id}
            choices={organizationChoices}
            onChange={(value) => {
              const next = tenants.find(({ id }) => id === value)
              if (next) setTenant(next)
            }}
          />
          <DropdownMenu.Separator />
          <AccountMenuChoices
            label="View as"
            value={role()}
            choices={roleChoices}
            onChange={(value) => void viewAs(value)}
          />
        </AccountMenu>
      }
      fillTable={
        active('records') ||
        supportTableSections.some((name) => name === section('support')) ||
        billingSection() === billingTableSection ||
        accessSection() !== undefined ||
        section('workspace') === 'My tickets' ||
        section('workspace') === 'Notifications inbox' ||
        section('preferences') === 'Saved table views' ||
        (active('account') && accountTableSections.includes(route().section)) ||
        active('home') ||
        integrationSection() !== undefined ||
        (active('tenant') && tenantTableSections.includes(route().section)) ||
        (active('dashboard') &&
          dashboardTableSections.includes(route().section))
      }
      navigationLabel="Admin navigation"
      defaultOpen={(group) =>
        group.family === 'tenant' ||
        group.title === 'Integrations' ||
        userFamilies.has(group.family)
      }
    >
      <Show when={roleFailure()}>
        <InlineAlert announce="assertive" tone="error">
          {roleFailure()}
        </InlineAlert>
      </Show>
      <BlocksTenantAdmin
        contentOnly
        visible={active('tenant')}
        section={section('tenant')}
        tenant={tenant()}
        access={access}
      />
      <BlocksTenantSettings
        contentOnly
        visible={active('settings')}
        section={section('settings')}
        tenant={tenant()}
      />
      <BlocksBilling
        contentOnly
        visible={billingSection() !== undefined}
        section={billingSection()}
        tenant={tenant()}
      />
      <BlocksIntegrations
        contentOnly
        visible={integrationSection() !== undefined}
        section={integrationSection()}
      />
      <RecordsContent
        visible={active('records')}
        section={section('records')}
      />
      <BlocksIssueTracker
        contentOnly
        visible={active('support')}
        section={section('support')}
        onActivityLocation={props.appearance.setUrl}
      />
      <DashboardContent
        visible={active('dashboard')}
        section={
          route().section === platformDashboard
            ? undefined
            : section('dashboard')
        }
        tenant={tenant()}
      />
      <BlocksAppCatalog
        contentOnly
        visible={active('catalog')}
        section={section('catalog')}
        tenant={tenant()}
        access={access}
      />
      <BlocksUserDetail
        contentOnly
        visible={accessSection() !== undefined}
        section={accessSection()}
      />
      <BlocksCreateTenant
        contentOnly
        visible={section('access') === 'Create tenant'}
      />
      <BlocksUserHome
        contentOnly
        visible={active('home')}
        section={section('home')}
        tenant={tenant()}
        availableApps={access.forTenant(tenant().id)}
        onSupport={() => select('workspace', 'My tickets')}
      />
      <BlocksUserSupport
        contentOnly
        visible={section('workspace') === 'My tickets'}
        tenant={tenant()}
        requestedTicket={requestedTicket()}
      />
      <BlocksUserNotifications
        contentOnly
        visible={section('workspace') === 'Notifications inbox'}
        tenant={tenant()}
        onOpenTicket={(id) => {
          setRequestedTicket({ id })
          select('workspace', 'My tickets')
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
      <BlocksUserInvitation
        contentOnly
        visible={active('onboarding')}
        tenant={tenant()}
      />
    </BlocksAppShell>
  )
}
