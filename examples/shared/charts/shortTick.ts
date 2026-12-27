/** The most characters of a name on an axis. */
export const longestTick = 18
/** Cuts a long name for an axis. The tooltip keeps the full name. */
export const short = (name: string, most = longestTick) =>
  name.length > most ? name.slice(0, most - 1) + '…' : name
