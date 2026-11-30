/** Keep fixture disposal synchronous. Callers own cleanup and flushing. */
export function createFixtureDisposal<Args extends unknown[]>(
  dispose: (...args: Args) => void,
): (...args: Args) => void {
  return dispose
}
