/** Find the first draft that a control cannot report as an accepted value. */
export function invalidInput(
  scope: HTMLElement | undefined,
  include?: (input: HTMLInputElement) => boolean,
) {
  const form = scope?.closest('form')
  return Array.from(
    scope?.querySelectorAll<HTMLInputElement>('input[data-ui-invalid-input]') ??
      [],
  ).find(
    (input) =>
      input.isConnected &&
      !input.matches(':disabled') &&
      !input.readOnly &&
      input.form === form &&
      (include?.(input) ?? true),
  )
}
