/** Find the drafts that their controls cannot report as accepted values. */
export function invalidInputs(
  scope: HTMLElement | undefined,
  include?: (input: HTMLInputElement) => boolean,
) {
  const form = scope?.closest('form')
  return Array.from(
    scope?.querySelectorAll<HTMLInputElement>('input[data-ui-invalid-input]') ??
      [],
  ).filter(
    (input) =>
      input.isConnected &&
      !input.matches(':disabled') &&
      !input.readOnly &&
      input.form === form &&
      (include?.(input) ?? true),
  )
}
/** Find the first of these drafts. */
export const invalidInput = (...scope: Parameters<typeof invalidInputs>) =>
  invalidInputs(...scope)[0]
