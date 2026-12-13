/*
 * Extracted from the vendored Kobalte Select and Combobox bases.
 * Portions are based on code from react-spectrum.
 * Apache License Version 2.0, Copyright 2020 Adobe.
 *
 * Credits to the React Spectrum team:
 * https://github.com/adobe/react-spectrum/blob/5c1920e50d4b2b80c826ca91aff55c97350bf9f9/packages/@react-aria/select/src/useSelect.ts
 * https://github.com/adobe/react-spectrum/blob/ba727bdc0c4a57626131e84d9c9b661d0b65b754/packages/@react-stately/combobox/src/useComboBoxState.ts
 * https://github.com/adobe/react-spectrum/blob/ba727bdc0c4a57626131e84d9c9b661d0b65b754/packages/@react-aria/combobox/src/useComboBox.ts
 */

type ChoiceOptionProps<Option> = {
  optionValue?:
    | keyof Exclude<Option, null>
    | ((option: Exclude<Option, null>) => string | number)
  value?: readonly Option[]
  defaultValue?: readonly Option[]
}

export function createChoiceOptionMapping<Option>(
  props: ChoiceOptionProps<Option>,
  options: () => readonly Option[],
) {
  function getOptionValue(option: Option): string {
    const optionValue = props.optionValue
    if (optionValue == null) return String(option)

    const item = option as Exclude<Option, null>
    return String(
      typeof optionValue === 'function' ? optionValue(item) : item[optionValue],
    )
  }

  function toKeys(value: readonly Option[] | undefined) {
    // A controlled empty value can be null. Preserve both absence values.
    return value == null ? value : value.map(getOptionValue)
  }

  function getOptionsFromValues(values: ReadonlySet<string>): Option[] {
    return [...values]
      .map(
        (value) =>
          options().find((option) => getOptionValue(option) === value) ??
          props.value?.find((option) => getOptionValue(option) === value),
      )
      .filter((option) => option != null)
  }

  return {
    getOptionValue,
    getOptionsFromValues,
    selectedKeys: () => toKeys(props.value),
    defaultSelectedKeys: () => toKeys(props.defaultValue),
  }
}
