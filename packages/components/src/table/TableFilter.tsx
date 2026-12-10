import { Show, createUniqueId, untrack, useContext } from 'solid-js'
import { Checkbox } from '../components/Checkbox'
import { SelectField } from '../components/Select'
import {
  columnFiltersMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import {
  TableFilterFrame,
  TableTextFilter,
  type TableTextFilterProps,
} from './TableTextFilter'
import { TableFilterPane } from './TableFilterPane'

export type TableFilterProps = TableTextFilterProps & {
  kind?: 'text' | 'boolean'
  choices?: ReadonlyArray<{ value: string; label: string; disabled?: boolean }>
}

export function TableFilter(props: TableFilterProps) {
  const inPane = useContext(TableFilterPane)
  const messages = resolveTableMessageGroup(
    columnFiltersMessages,
    () => props.messages,
  )
  const stateLabel = () =>
    props.value === 'true'
      ? messages.yes
      : props.value === 'false'
        ? messages.no
        : messages.either
  const stateHelp = createUniqueId()
  if (inPane && untrack(() => props.kind) === 'boolean') {
    return (
      <TableFilterFrame
        {...props}
        renderControl={(id, ref) => (
          <SelectField
            id={id}
            label={props.label}
            value={props.value}
            placeholder={messages.anyValue}
            choices={[
              { value: 'true', label: messages.yes },
              { value: 'false', label: messages.no },
            ]}
            disabled={props.disabled}
            ref={ref}
            onValueChange={props.onValueChange}
          />
        )}
      />
    )
  }
  return (
    <Show
      when={props.kind !== 'boolean'}
      fallback={
        <TableFilterFrame
          {...props}
          clearable={false}
          renderControl={(id, ref) => (
            <Checkbox
              class="table-boolean-filter"
              checked={props.value === 'true'}
              indeterminate={!props.value}
              disabled={props.disabled}
              onChange={() => {
                if (!props.disabled) {
                  const value = untrack(() => props.value)
                  props.onValueChange(
                    value === '' ? 'true' : value === 'true' ? 'false' : '',
                  )
                }
              }}
            >
              <Checkbox.Input
                id={id}
                aria-label={props.label}
                aria-describedby={stateHelp}
                aria-checked={
                  !props.value
                    ? 'mixed'
                    : props.value === 'true'
                      ? 'true'
                      : 'false'
                }
                ref={(node) => {
                  untrack(() => props.inputRef)?.(node)
                  ref(node)
                }}
              />
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <span id={stateHelp} class="sr-only">
                {messages.booleanHelp(stateLabel())}
              </span>
            </Checkbox>
          )}
        />
      }
    >
      <Show when={props.choices} fallback={<TableTextFilter {...props} />}>
        {(choices) => (
          <TableFilterFrame
            {...props}
            renderControl={(id, ref) => (
              <SelectField
                id={id}
                label={props.label}
                value={props.value}
                placeholder={messages.anyValue}
                choices={[
                  { value: '', label: messages.anyValue },
                  ...choices().filter((choice) => choice.value !== ''),
                ]}
                disabled={props.disabled}
                ref={ref}
                onValueChange={props.onValueChange}
              />
            )}
          />
        )}
      </Show>
    </Show>
  )
}
