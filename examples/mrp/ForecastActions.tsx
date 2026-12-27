import { createMemo, createSignal, For, Show } from 'solid-js'
import { Button, Field, IconButton, Input, Label } from '@wfe/components/fields'
import { DatePicker } from '@wfe/components/calendar'
import { DropdownMenu } from '@wfe/components/dropdown-menu'
import { Icon } from '@wfe/components/icon'
import { iconEllipsis } from '@wfe/components/icons'
import { Dialog } from '@wfe/components/dialog'
import { FileInput } from '@wfe/components/file-input'
import { FormActions, FormGrid } from '@wfe/components/form-layout'
import {
  ReferenceSelect,
  type ReferenceSelectOption,
} from '@wfe/components/reference-select'
import { SelectField } from '@wfe/components/select'
import { referencePage } from '../shared/controls/referencePage'
import { ActionDialog, Errors, submit } from '../shared/planning/Actions'
import { createAction, request } from '../shared/planning/api'
import { catalog, sites } from '../shared/planning/references'
import { choices } from '../shared/workspace/values'
import { type Forecast, query, scenarios } from './forecast'

function Cancel() {
  return <Dialog.CloseButton aria-label="Cancel">Cancel</Dialog.CloseButton>
}
function AddItem(props: { grid: Forecast; close: () => void }) {
  const [item, setItem] = createSignal<ReferenceSelectOption | null>(null)
  const [term, setTerm] = createSignal('')
  const [count, setCount] = createSignal(20)
  const options = createMemo(() => {
    const rows = props.grid.sheet().rows
    return catalog.item
      .filter((i) => i.stock_uom_id && !rows.has(i.number))
      .map((i) => ({
        label: i.name ? i.number + ' · ' + i.name : i.number,
        value: i.id,
      }))
  })
  const page = createMemo(() => referencePage(options(), term(), 0, count()))
  return (
    <FormGrid>
      <Field>
        <Label>Item</Label>
        <ReferenceSelect
          value={item()}
          onValueChange={setItem}
          options={page().options}
          hasMore={page().hasMore}
          pending={false}
          pageSize={20}
          onSearch={(q, { limit }) => {
            setTerm(q)
            setCount(limit)
          }}
          onLoadMore={({ offset, limit }) => setCount(offset + limit)}
        />
      </Field>
      <FormActions
        primary={{
          children: 'Add item',
          disabled: !item(),
          onClick: () => {
            const choice = item()
            if (choice) {
              props.grid.addItem(choice.value)
              props.close()
            }
          },
        }}
      >
        <Cancel />
      </FormActions>
    </FormGrid>
  )
}
function AddWeek(props: { grid: Forecast; close: () => void }) {
  const [day, setDay] = createSignal<string>()
  return (
    <form
      ref={submit(() => {
        const date = day()
        if (date) {
          props.grid.addWeek(date)
          props.close()
        }
      })}
    >
      <FormGrid>
        <Field>
          <Label>Bucket date</Label>
          <DatePicker
            label="Bucket date"
            dateFormat="yyyy/MM/dd"
            required
            value={day()}
            onValueChange={setDay}
          />
        </Field>
        <FormActions
          primary={{
            type: 'submit',
            children: 'Add week',
            disabled: !day() || props.grid.sheet().days.includes(day() ?? ''),
          }}
        >
          <Cancel />
        </FormActions>
      </FormGrid>
    </form>
  )
}
function NewScenario(props: { grid: Forecast; close: () => void }) {
  const [name, setName] = createSignal('')
  return (
    <form
      ref={submit(() => {
        props.grid.copy(name().trim())
        props.close()
      })}
    >
      <FormGrid>
        <Field>
          <Label>Scenario name</Label>
          <Input required value={name()} onValueChange={setName} />
        </Field>
        <FormActions
          primary={{
            type: 'submit',
            children: 'Copy forecast',
            disabled:
              !name().trim() ||
              scenarios.includes(name().trim()) ||
              name().trim() === props.grid.sheet().scenario,
          }}
        >
          <Cancel />
        </FormActions>
      </FormGrid>
    </form>
  )
}
const csv = 'demand-forecast.csv'
export function ForecastActions(props: { grid: Forecast }) {
  const grid = props.grid
  const { site } = grid
  const scenario = () => grid.sheet().scenario
  const commands = [
    'Add item',
    'Add week',
    'New scenario',
    'Download CSV',
    'Upload CSV',
  ] as const
  const [command, setCommand] = createSignal<(typeof commands)[number]>()
  const download = createAction()
  function exportCsv() {
    void download.perform(
      async () => (await request(csv + '?' + query(site, scenario()))).blob(),
      (blob) => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = csv
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      },
    )
  }
  return (
    <>
      <SelectField
        label="Site"
        value={site}
        choices={sites}
        onValueChange={(s) =>
          location.assign('/forecasts?' + query(s, scenario()))
        }
      />
      <SelectField
        label="Scenario"
        value={scenario()}
        choices={choices([...new Set([...scenarios, scenario()])])}
        onValueChange={(s) => location.assign('/forecasts?' + query(site, s))}
      />
      <DropdownMenu placement="bottom-start">
        <DropdownMenu.Trigger
          as={IconButton}
          aria-label="Actions"
          title="Actions"
        >
          <Icon glyph={iconEllipsis} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <For each={commands}>
              {(name) => (
                <DropdownMenu.Item
                  disabled={
                    name === 'Download CSV' && (download.busy() || grid.dirty())
                  }
                  onSelect={() =>
                    name === 'Download CSV' ? exportCsv() : setCommand(name)
                  }
                >
                  <DropdownMenu.ItemLabel>{name}</DropdownMenu.ItemLabel>
                </DropdownMenu.Item>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu>
      <Errors error={download.error()} />
      <Show when={command()} keyed>
        {(name) => (
          <ActionDialog label={name} onDismiss={() => setCommand(undefined)}>
            {(action) => {
              if (name === 'Add item')
                return <AddItem grid={grid} close={action.close} />
              if (name === 'Add week')
                return <AddWeek grid={grid} close={action.close} />
              if (name === 'New scenario')
                return <NewScenario grid={grid} close={action.close} />
              const [files, setFiles] = createSignal<File[]>([])
              function upload() {
                const file = files()[0]
                if (file)
                  void action.perform(() => request(csv, file), grid.reload)
              }
              return (
                <FormGrid>
                  <Show
                    when={grid.dirty()}
                    fallback={
                      <FileInput
                        label="Forecast file"
                        accept=".csv,text/csv"
                        files={files()}
                        onFilesChange={setFiles}
                      />
                    }
                  >
                    Save or undo your changes before uploading a file.
                  </Show>
                  <Errors error={action.error()} />
                  <FormActions
                    primary={{
                      children: 'Upload',
                      disabled:
                        !files().length || action.busy() || grid.dirty(),
                      onClick: upload,
                    }}
                  >
                    <Cancel />
                  </FormActions>
                </FormGrid>
              )
            }}
          </ActionDialog>
        )}
      </Show>
      <Button
        variant="filled"
        tone="primary"
        disabled={!grid.dirty() || grid.save.busy()}
        onClick={grid.submit}
      >
        Save
      </Button>
    </>
  )
}
