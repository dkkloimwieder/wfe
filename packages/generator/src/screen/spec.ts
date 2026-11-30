type ScalarRule =
  | {
      readonly type: 'string'
      readonly minLength?: number
      readonly maxLength?: number
      readonly pattern?: string
      readonly not?: { readonly enum: readonly string[] }
    }
  | { readonly type: 'number' | 'boolean' }
  | { readonly const: string | number }
  | { readonly enum: readonly string[] }

type ArrayRule = {
  readonly type: 'array'
  readonly items: Rule
  readonly maxItems: number
}
type ObjectRule = {
  readonly type: 'object'
  readonly properties: Readonly<Record<string, Rule>>
  readonly required: readonly string[]
  readonly additionalProperties: false
}
export type Rule =
  | ScalarRule
  | ArrayRule
  | ObjectRule
  | { readonly oneOf: readonly ObjectRule[] }

function object<
  const P extends Record<string, Rule>,
  const K extends keyof P & string,
>(properties: P, ...required: K[]) {
  return {
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  } as const
}

function array<const R extends Rule>(items: R, maxItems: number) {
  return { type: 'array', items, maxItems } as const
}

export const reservedNames = ['__proto__', 'constructor', 'prototype'] as const
export const limits = {
  depth: 8,
  nodes: 10_000,
  properties: 32,
  string: 512,
  bindingNames: 16,
} as const
const name = {
  type: 'string',
  pattern: '^[A-Za-z0-9][A-Za-z0-9_.~/-]*$',
  maxLength: 64,
  not: { enum: reservedNames },
} as const
const text = { type: 'string', maxLength: limits.string } as const
const label = { ...text, minLength: 1, pattern: '\\S' } as const
const boolean = { type: 'boolean' } as const
const number = { type: 'number' } as const

const field = { name, label, required: boolean, help: text }
const date = { ...text, pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' } as const
const time = {
  ...text,
  pattern: '^(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?$',
} as const
const datetime = {
  ...text,
  pattern:
    '^[0-9]{4}-[0-9]{2}-[0-9]{2}T(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](?:\\.[0-9]{1,3})?Z$',
} as const
const choice = object(
  { value: label, label, disabled: boolean },
  'value',
  'label',
)
const fields = {
  oneOf: [
    object(
      {
        ...field,
        type: { enum: ['text', 'textarea', 'password', 'checkbox', 'switch'] },
      },
      'name',
      'label',
      'type',
    ),
    object(
      {
        ...field,
        type: { const: 'number' },
        min: number,
        max: number,
        empty: { enum: ['reject', 'null', 'undefined'] },
      },
      'name',
      'label',
      'type',
    ),
    object(
      { ...field, type: { const: 'select' }, choices: array(choice, 32) },
      'name',
      'label',
      'type',
      'choices',
    ),
    object(
      { ...field, type: { const: 'date' }, min: date, max: date },
      'name',
      'label',
      'type',
    ),
    object(
      { ...field, type: { const: 'time' }, min: time, max: time },
      'name',
      'label',
      'type',
    ),
    object(
      { ...field, type: { const: 'datetime' }, min: datetime, max: datetime },
      'name',
      'label',
      'type',
    ),
    object(
      { ...field, type: { const: 'custom' }, renderer: name },
      'name',
      'label',
      'type',
      'renderer',
    ),
  ],
} as const satisfies Rule

export const documentRule = object(
  {
    version: { const: 1 },
    id: name,
    view: name,
    form: object(
      {
        title: label,
        source: name,
        fields: array(fields, 64),
        actions: array(
          object({ name, label, binding: name }, 'name', 'label', 'binding'),
          16,
        ),
      },
      'source',
      'fields',
      'actions',
    ),
  },
  'version',
  'id',
  'form',
)

type Value<R extends Rule> = R extends { readonly const: infer V }
  ? V
  : R extends { readonly enum: readonly (infer V)[] }
    ? V
    : R extends { readonly oneOf: readonly (infer V extends Rule)[] }
      ? Value<V>
      : R extends {
            readonly type: 'array'
            readonly items: infer I extends Rule
          }
        ? readonly Value<I>[]
        : R extends {
              readonly type: 'object'
              readonly properties: infer P extends Record<string, Rule>
              readonly required: readonly (infer K)[]
            }
          ? {
              readonly [A in keyof P as A extends K ? A : never]: Value<P[A]>
            } & {
              readonly [A in keyof P as A extends K ? never : A]?: Value<P[A]>
            }
          : R extends { readonly type: 'string' }
            ? string
            : R extends { readonly type: 'number' }
              ? number
              : R extends { readonly type: 'boolean' }
                ? boolean
                : never

/** Version 1 of the JSON screen format. */
export type ScreenDocument = Value<typeof documentRule>

export const screenSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'wfe screen version 1',
  description:
    'The generator also checks unique names, bound order, and application bindings.',
  ...documentRule,
}
