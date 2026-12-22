export const commands = ['Move', 'Status', 'Adjust', 'Split', 'Merge'] as const
export type Command = 'inventory.open' | (typeof commands)[number]
export const commandLabel = (command: Command) =>
  command === 'inventory.open' ? 'Open inventory' : command
export const commandTitle = (command: Command) =>
  command === 'Status' ? 'Status change' : commandLabel(command)

export const operatorPages = commands.map((command) => {
  const action = command.toLowerCase()
  return {
    id: `operator-${action}` as const,
    href: `/operator/${action}`,
    label: commandTitle(command),
    command,
  }
})

const inventoryPages = [
  { id: 'inventory', label: 'Inventory', href: '/' },
  { id: 'transactions', label: 'Transactions', href: '/transactions' },
  { id: 'open-inventory', label: 'Open inventory', href: '/open-inventory' },
  {
    id: 'open-inventory-variant',
    label: 'Open inventory variant',
    href: '/open-inventory-variant',
  },
] as const
export const pages = [...inventoryPages, ...operatorPages]
export const navigationGroups = [
  { label: 'Inventory', icon: 'navigation', pages: inventoryPages },
  { label: 'Operator', icon: 'form', pages: operatorPages },
] as const
export type Route =
  | { type: (typeof pages)[number]['id'] | 'missing' }
  | { type: 'record' | 'transaction'; id: string }
export function parseRoute(pathname: string): Route {
  const path = pathname.replace(/\/$/, '')
  if (path === '' || path === '/inventory') return { type: 'inventory' }
  const page = pages.find(({ href }) => href === path)
  if (page) return { type: page.id }
  const match = /^\/(inventory|transaction)\/([a-z0-9-]+)$/i.exec(path)
  if (match)
    return {
      type: match[1] === 'inventory' ? 'record' : 'transaction',
      id: match[2]!.toUpperCase(),
    }
  return { type: 'missing' }
}

export type Navigate = (path: string) => void
