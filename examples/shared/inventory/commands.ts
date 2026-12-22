export const commands = ['Move', 'Status', 'Adjust', 'Split', 'Merge'] as const
export type Command = 'inventory.open' | (typeof commands)[number]
export const commandLabel = (command: Command) =>
  command === 'inventory.open' ? 'Open inventory' : command
export const commandTitle = (command: Command) =>
  command === 'Status' ? 'Status change' : commandLabel(command)
