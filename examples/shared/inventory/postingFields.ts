import type { Command } from './commands.ts'

export const postingCommands = [
  'inventory.open',
  'Adjust',
  'Move',
  'Status',
  'Split',
  'Merge',
] as const satisfies readonly Command[]

const commands = {
  'inventory.open': { quantity: 'Quantity' },
  Adjust: { quantity: 'Target quantity', operatorReasonRequired: true },
  Move: { destination: 'location' },
  Status: { destination: 'status', operatorReasonRequired: true },
  Split: { destination: 'location', quantity: 'Split quantity' },
  Merge: { destination: 'inventory' },
} as const satisfies Record<
  Command,
  {
    destination?: 'location' | 'status' | 'inventory'
    quantity?: string
    operatorReasonRequired?: boolean
  }
>

export function postingCommand(command: Command): {
  destination?: 'location' | 'status' | 'inventory'
  quantity?: string
  operatorReasonRequired?: boolean
} {
  return commands[command]
}

const openLineFields = [
  { field: 'item', label: 'Item', control: 'reference', required: true },
  {
    field: 'location',
    label: 'Location',
    control: 'reference',
    required: true,
  },
  { field: 'revision', label: 'Revision', control: 'select' },
  { field: 'type', label: 'Type', control: 'select', required: true },
  { field: 'status', label: 'Status', control: 'select', required: true },
  {
    field: 'quantity',
    label: 'Quantity',
    control: 'decimal',
    empty: 'blank',
    min: '0',
    maxFractionDigits: 4,
    required: true,
  },
] as const

const openPageLineFields = [
  ...openLineFields,
  { field: 'lot', label: 'Lot', control: 'text' },
  { field: 'note', label: 'Note', control: 'text' },
] as const

const inventoryLineFields = [
  { field: 'id', label: 'Inventory number', control: 'text' },
  { field: 'now', label: 'Quantity now', control: 'text', align: 'end' },
] as const

export function postingLineFields(command: Command, page: boolean) {
  if (command === 'inventory.open')
    return page ? openPageLineFields : openLineFields
  const { quantity } = postingCommand(command)
  if (!quantity) return inventoryLineFields
  return [
    ...inventoryLineFields,
    {
      field: 'quantity',
      control: 'decimal',
      empty: 'blank',
      min: '0',
      maxFractionDigits: 4,
      required: true,
      label: quantity,
    },
  ] as const
}

export type PostingLineFields = ReturnType<typeof postingLineFields>

export function postingDestinationField(command: Command) {
  const { destination } = postingCommand(command)
  if (destination === 'location')
    return {
      field: 'destination',
      control: 'reference',
      label: command === 'Split' ? 'Target location' : 'Destination location',
      required: true,
    } as const
  if (destination)
    return {
      field: 'destination',
      control: 'select',
      label:
        command === 'Status' ? 'Destination status' : 'Destination inventory',
      required: true,
    } as const
  return undefined
}

export function postingHeaderColumns(command: Command, page: boolean) {
  const destination = postingDestinationField(command)
  return [
    [
      {
        field: 'businessTime',
        label: 'Transaction date',
        control: 'datetime',
        compact: page,
        required: true,
      },
      { field: 'reason', label: 'Reason', control: 'select', required: true },
      ...(destination ? [destination] : []),
    ],
    [{ field: 'memo', label: 'Memo', control: 'custom' }],
  ] as const
}
