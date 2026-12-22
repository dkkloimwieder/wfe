export function fixtureId(group: number, number: number) {
  return `019af000-0000-7000-8${String(group).padStart(3, '0')}-${String(number).padStart(12, '0')}`
}

function inventoryAccount(
  id: string,
  number: number,
  role: string,
  canRead: boolean,
) {
  const name = 'D K'
  return {
    id,
    userId: fixtureId(6, number),
    name,
    role,
    canRead,
    label: `${name} · ${role}`,
  }
}

export const inventoryAccounts = [
  inventoryAccount('operator', 1, 'Warehouse operator', true),
  inventoryAccount('restricted', 2, 'Supervisor', false),
] as const
export const users = inventoryAccounts.map(({ userId, label }) => ({
  value: userId,
  label,
}))
