import { documentRule, limits, reservedNames } from './spec'
import type { Rule, ScreenDocument } from './spec'

const messages = {
  type: 'The value has the wrong type.',
  required: 'Add the required key.',
  unknown_key: 'Remove the unknown key.',
  version: 'Use a supported screen version.',
  value: 'Use a value that meets the rule.',
  duplicate_name: 'Use a unique name or choice value.',
  limit: 'The document exceeds a size limit.',
  pollution_key: 'Remove the reserved key.',
  missing_binding: 'Choose a name from the application catalog.',
  incompatible_binding: 'Choose a binding that supports this field.',
  duplicate_submit: 'Use one submit action per form.',
} as const

export type ScreenError = Readonly<{
  path: string
  code: keyof typeof messages
  message: string
  expected: string | number | readonly string[]
}>
export type ScreenResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly ScreenError[] }

export function addError(
  errors: ScreenError[],
  path: string,
  code: ScreenError['code'],
  expected: ScreenError['expected'],
) {
  errors.push({ path, code, message: messages[code], expected })
}

export const pointer = (path: string, key: string | number) =>
  path + '/' + String(key).replaceAll('~', '~0').replaceAll('/', '~1')

export const isReserved = (key: string) =>
  reservedNames.some((name) => name === key)

export function withinLength(value: string, max: number) {
  if (value.length <= max) return true
  let index = 0
  for (let count = 0; index < value.length; count++) {
    if (count === max) return false
    index += value.codePointAt(index)! > 0xffff ? 2 : 1
  }
  return true
}

type JsonObject = { readonly [key: string]: Json }
type Json =
  JsonObject | readonly Json[] | string | number | boolean | null | undefined

function isJsonArray(value: Json): value is readonly Json[] {
  return Array.isArray(value)
}

function isObject(value: Json): value is JsonObject {
  return value !== null && typeof value === 'object' && !isJsonArray(value)
}

/** Enumerate own keys without building a second list before applying limits. */
function* ownKeys(record: object) {
  for (const key in record) if (Object.hasOwn(record, key)) yield key
}

// Work on a bounded snapshot of parsed JSON. Own data descriptors also keep
// JavaScript callers from accidentally running a getter during validation.
function copyJson(input: unknown, errors: ScreenError[]): Json {
  let remaining = limits.nodes as number
  function copy(value: unknown, path: string, depth: number): Json {
    if (remaining-- === 0) {
      addError(errors, path, 'limit', limits.nodes)
      return
    }
    if (depth > limits.depth) {
      addError(errors, path, 'limit', limits.depth)
      return
    }
    if (typeof value === 'string' && !withinLength(value, limits.string)) {
      addError(errors, path, 'limit', limits.string)
      return
    }
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    )
      return value
    if (!value || typeof value !== 'object') {
      addError(errors, path, 'type', 'JSON data')
      return
    }

    function property(key: string, at: string) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) {
        addError(errors, at, 'type', 'An own JSON data property')
        return
      }
      return copy(descriptor.value, at, depth + 1)
    }

    if (Array.isArray(value)) {
      const cap = documentRule.properties.form.properties.fields.maxItems
      if (value.length > cap) addError(errors, path, 'limit', cap)
      const result: Json[] = []
      for (let i = 0; i < Math.min(value.length, cap) && remaining >= 0; i++)
        result.push(property(String(i), pointer(path, i)))
      if (value.length > cap) return Object.freeze(result)
      for (const key of ownKeys(value)) {
        if (/^(?:0|[1-9][0-9]*)$/.test(key) && Number(key) < value.length)
          continue
        const at = withinLength(key, limits.string) ? pointer(path, key) : path
        addError(
          errors,
          at,
          isReserved(key) ? 'pollution_key' : 'type',
          'An array index',
        )
        break
      }
      return Object.freeze(result)
    }
    const prototype: unknown = Object.getPrototypeOf(value)
    if (prototype !== null && prototype !== Object.prototype) {
      addError(errors, path, 'type', 'A JSON object')
      return
    }
    const result = Object.create(null) as Record<string, Json>
    let count = 0
    for (const key of ownKeys(value)) {
      if (++count > limits.properties) {
        addError(errors, path, 'limit', limits.properties)
        break
      }
      if (remaining < 0) break
      if (!withinLength(key, limits.string)) {
        addError(errors, path, 'limit', limits.string)
        continue
      }
      const at = pointer(path, key)
      if (isReserved(key))
        addError(errors, at, 'pollution_key', 'A non-reserved key')
      else result[key] = property(key, at)
    }
    return Object.freeze(result)
  }
  return copy(input, '', 0)
}

type ObjectRule = Extract<Rule, { type: 'object' }>

function offers(rule: Rule, value: Json) {
  if ('const' in rule) return rule.const === value
  return 'enum' in rule && rule.enum.some((name) => name === value)
}

function checkObject(
  rule: ObjectRule,
  value: JsonObject,
  path: string,
  errors: ScreenError[],
) {
  for (const key of rule.required)
    if (!Object.hasOwn(value, key))
      addError(errors, pointer(path, key), 'required', key)
  for (const key of Object.keys(value)) {
    const at = pointer(path, key)
    if (!Object.hasOwn(rule.properties, key))
      addError(errors, at, 'unknown_key', Object.keys(rule.properties))
    else check(rule.properties[key]!, value[key], at, errors)
  }
}

function check(rule: Rule, value: Json, path: string, errors: ScreenError[]) {
  if (value === undefined) return // The snapshot already reports this value.
  if ('oneOf' in rule) {
    if (!isObject(value)) {
      addError(errors, path, 'type', 'object')
      return
    }
    const variant = rule.oneOf.find((branch) =>
      offers(branch.properties.type!, value.type),
    )
    if (variant) checkObject(variant, value, path, errors)
    else {
      const types = rule.oneOf.flatMap((branch) => {
        const type = branch.properties.type!
        return 'enum' in type
          ? [...type.enum]
          : 'const' in type
            ? [String(type.const)]
            : []
      })
      checkObject(
        {
          ...rule.oneOf[0]!,
          properties: { ...rule.oneOf[0]!.properties, type: { enum: types } },
        },
        value,
        path,
        errors,
      )
    }
  } else if ('const' in rule) {
    if (value !== rule.const)
      addError(
        errors,
        path,
        path === '/version' ? 'version' : 'value',
        rule.const,
      )
  } else if ('enum' in rule) {
    if (!offers(rule, value)) addError(errors, path, 'value', rule.enum)
  } else if (rule.type === 'object') {
    if (isObject(value)) checkObject(rule, value, path, errors)
    else addError(errors, path, 'type', 'object')
  } else if (rule.type === 'array') {
    if (!isJsonArray(value)) addError(errors, path, 'type', 'array')
    else {
      if (value.length > rule.maxItems)
        addError(errors, path, 'limit', rule.maxItems)
      value
        .slice(0, rule.maxItems)
        .forEach((entry, index) =>
          check(rule.items, entry, pointer(path, index), errors),
        )
    }
  } else if (typeof value !== rule.type) {
    addError(errors, path, 'type', rule.type)
  } else if (rule.type === 'string' && typeof value === 'string') {
    if (rule.maxLength && !withinLength(value, rule.maxLength))
      addError(errors, path, 'limit', rule.maxLength)
    else if (rule.not?.enum.includes(value))
      addError(errors, path, 'value', 'A non-reserved name')
    else if (
      (rule.minLength && value.length < rule.minLength) ||
      (rule.pattern && !new RegExp(rule.pattern).test(value))
    )
      addError(
        errors,
        path,
        'value',
        rule.pattern ?? `At least ${rule.minLength} characters`,
      )
  }
}

function unique(
  entries: Json,
  key: string,
  path: string,
  errors: ScreenError[],
) {
  if (!isJsonArray(entries)) return
  const seen = new Set<string>()
  entries.forEach((entry: Json, index) => {
    if (!isObject(entry) || typeof entry[key] !== 'string') return
    const name = entry[key]
    if (seen.has(name))
      addError(
        errors,
        pointer(pointer(path, index), key),
        'duplicate_name',
        'A unique value',
      )
    seen.add(name)
  })
}

export function boundValue(type: Json, value: string | number) {
  if (typeof value === 'number') return value
  if (type === 'time')
    return Date.parse(
      `1970-01-01T${value.length === 5 ? value + ':00' : value}Z`,
    )
  if (type === 'date' || type === 'datetime') {
    const stamp = Date.parse(value)
    if (
      !Number.isFinite(stamp) ||
      new Date(stamp).toISOString().slice(0, 10) !== value.slice(0, 10)
    )
      return NaN
    return stamp
  }
  return NaN
}

function checkForm(form: Json, errors: ScreenError[]) {
  if (!isObject(form)) return
  unique(form.fields, 'name', '/form/fields', errors)
  unique(form.actions, 'name', '/form/actions', errors)
  if (!isJsonArray(form.fields)) return
  form.fields.forEach((entry: Json, index) => {
    if (!isObject(entry)) return
    const path = pointer('/form/fields', index)
    unique(entry.choices, 'value', pointer(path, 'choices'), errors)
    const min = entry.min
    const max = entry.max
    const lower =
      typeof min === 'string' || typeof min === 'number'
        ? boundValue(entry.type, min)
        : undefined
    const upper =
      typeof max === 'string' || typeof max === 'number'
        ? boundValue(entry.type, max)
        : undefined
    if (Number.isNaN(lower))
      addError(errors, pointer(path, 'min'), 'value', 'A valid lower bound')
    if (Number.isNaN(upper))
      addError(errors, pointer(path, 'max'), 'value', 'A valid upper bound')
    if (lower !== undefined && upper !== undefined && lower > upper)
      addError(
        errors,
        pointer(path, 'max'),
        'value',
        'At least the lower bound',
      )
  })
}

declare const checked: unique symbol
export type CheckedScreen = ScreenDocument & { readonly [checked]: true }

/** Pass 1. Validate and copy a parsed JSON document without calling app code. */
export function validateScreenShape(
  input: unknown,
): ScreenResult<CheckedScreen> {
  const errors: ScreenError[] = []
  const value = copyJson(input, errors)
  check(documentRule, value, '', errors)
  if (isObject(value)) checkForm(value.form, errors)
  return errors.length
    ? { ok: false, errors }
    : { ok: true, value: value as CheckedScreen }
}
