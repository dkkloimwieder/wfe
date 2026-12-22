import {
  For,
  Show,
  createMemo,
  createSignal,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import { createRovingScope } from '@solid-primitives/focus'
import { FieldContext } from '../internal/fieldContext'
import { createCompoundFieldTarget } from '../internal/compoundField'
import { IconButton } from '../internal/Button'
import { iconPipette } from '../icons'
import {
  fromHsv,
  parseColor,
  sameColor,
  writeColor,
  type Color,
  type ColorFormat,
} from '../internal/color'
import { Button, Input } from './NativeFields'
import { Icon } from './Icon'
import { Slider } from './Slider'
import { ToggleGroup } from './Toggle'
import { ColorPickerArea } from './ColorPickerArea'
import { ColorPickerChannels } from './ColorPickerChannels'
import {
  createColorPickerState,
  PopupColorState,
  type ColorPickerProps,
  type ColorPickerState,
} from './colorPickerState'

export function ColorSwatch(props: {
  color: Color
  name: string
  outside?: string
}) {
  return (
    <span
      class="ui-color-swatch"
      role="img"
      aria-label={props.name}
      data-out-of-gamut={props.outside}
      style={{ '--ui-picker-color': writeColor(props.color, 'oklch') }}
    />
  )
}

function Presets(props: { state: ColorPickerState }) {
  const s = props.state
  const [list, setList] = createSignal<HTMLDivElement>()
  const entries = createMemo(() =>
    (s.props.presets ?? []).flatMap((preset) => {
      const parsed = parseColor(
        typeof preset === 'string' ? preset : preset.value,
      )
      if (!parsed) return []
      const color = s.effective(parsed)
      return [
        {
          color,
          name: typeof preset === 'string' ? s.name(color) : preset.label,
        },
      ]
    }),
  )
  const selected = createMemo(() =>
    entries().findIndex(({ color }) => sameColor(color, s.color())),
  )
  createRovingScope(list, {
    selector: '[role="option"]',
    loop: true,
    initialActive: (items) =>
      items.find((e) => e.getAttribute('aria-selected') === 'true'),
  })
  return (
    <div
      ref={setList}
      class="ui-color-presets"
      role="listbox"
      aria-label={s.label('presets')}
      aria-readonly={s.readonly() ? 'true' : undefined}
      data-out-of-gamut={s.out()}
    >
      <For each={entries()}>
        {(entry, index) => (
          <Button
            role="option"
            kind="embedded"
            aria-label={entry.name}
            title={entry.name}
            disabled={s.disabled()}
            aria-selected={selected() === index() ? 'true' : 'false'}
            tabindex={untrack(() =>
              (selected() < 0 ? index() === 0 : index() === selected())
                ? 0
                : -1,
            )}
            data-out-of-gamut={s.out()}
            onClick={(event) => s.pick(entry.color, 'preset', event)}
          >
            <ColorSwatch
              color={entry.color}
              name={entry.name}
              outside={s.out()}
            />
          </Button>
        )}
      </For>
    </div>
  )
}

function EyeDropperButton(props: { state: ColorPickerState }) {
  type Dropper = new () => {
    open: (options: { signal: AbortSignal }) => Promise<{ sRGBHex: string }>
  }
  let api: Dropper | undefined
  let active: AbortController | undefined
  const [available, setAvailable] = createSignal(false)
  const [failed, setFailed] = createSignal(false)
  onSettled(() => {
    api = (window as Window & { EyeDropper?: Dropper }).EyeDropper
    setAvailable(typeof api === 'function')
    return () => active?.abort()
  })
  async function pick(event: MouseEvent) {
    if (!api || active || props.state.locked()) return
    const controller = new AbortController()
    active = controller
    setFailed(false)
    try {
      const result = await new api().open({ signal: controller.signal })
      const color = parseColor(result.sRGBHex)
      if (!controller.signal.aborted && color)
        props.state.pick(color, 'eyedropper', event)
    } catch (error) {
      const cancelled =
        error &&
        typeof error === 'object' &&
        'name' in error &&
        error.name === 'AbortError'
      if (!controller.signal.aborted && !cancelled) setFailed(true)
    } finally {
      active = undefined
    }
  }
  return (
    <Show when={available()}>
      <IconButton
        aria-label={props.state.label('eyedropper')}
        disabled={props.state.disabled()}
        aria-disabled={props.state.readonly() ? 'true' : undefined}
        onClick={(event) => {
          void pick(event)
        }}
        data-out-of-gamut={props.state.out()}
      >
        <Icon glyph={iconPipette} />
      </IconButton>
      <Show when={failed()}>
        <span role="status">{props.state.label('eyedropperError')}</span>
      </Show>
    </Show>
  )
}

function ColorBar(props: {
  state: ColorPickerState
  channel: 'hue' | 'alpha'
}) {
  const s = props.state
  const alpha = props.channel === 'alpha'
  let pending: ReturnType<typeof s.change>
  return (
    <Slider
      class={alpha ? 'ui-color-alpha' : 'ui-color-hue'}
      aria-label={s.label(props.channel)}
      data-out-of-gamut={s.out()}
      decoration={s.props.decoration}
      disabled={s.disabled()}
      readonly={s.readonly()}
      min={0}
      max={alpha ? 100 : 360}
      value={alpha ? s.color().alpha * 100 : s.hue()}
      getValueText={(n) => `${n}${alpha ? '%' : '°'}`}
      onValueChange={(n, event) => {
        const details = {
          reason:
            event.type === 'keydown' ? ('key' as const) : ('drag' as const),
          event,
        }
        if (alpha) pending = s.change({ ...s.color(), alpha: n / 100 }, details)
        else if (s.format() === 'oklch')
          pending = s.change({ ...s.color(), h: n }, details, { okHue: n })
        else {
          const hsv = { ...s.hsv(), h: n }
          pending = s.change(fromHsv(hsv, s.color().alpha), details, { hsv })
        }
      }}
      onValueCommit={(_, event) => {
        s.commit(pending, event)
        pending = undefined
      }}
      onPointerUp={s.clearExcursion}
      onPointerCancel={s.clearExcursion}
      onLostPointerCapture={s.clearExcursion}
    />
  )
}

function ColorText(props: { state: ColorPickerState }) {
  const s = props.state
  const [draft, setDraft] = createSignal(s.text)
  let dirty = false
  function finish(event: Event) {
    if (dirty) {
      const color = parseColor(draft())
      if (color) s.pick(color, 'input', event)
    }
    dirty = false
    setDraft(s.text())
  }
  return (
    <Input
      aria-label={s.label('input')}
      value={draft()}
      spellcheck={false}
      autocomplete="off"
      decoration={s.props.decoration}
      disabled={s.disabled()}
      readonly={s.readonly()}
      data-out-of-gamut={s.out()}
      onValueChange={(value) => {
        dirty = true
        setDraft(value)
      }}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.isComposing) return
        if (event.key === 'Enter') {
          event.preventDefault()
          finish(event)
        }
        if (event.key === 'Escape') {
          dirty = false
          setDraft(s.text())
        }
      }}
    />
  )
}

export type ColorPickerPanelProps = ColorPickerProps

/** The inline panel and the popup use the same controls and accepted value. */
export function ColorPickerPanel(props: ColorPickerPanelProps) {
  const popup = useContext(PopupColorState)
  const s = popup ?? createColorPickerState(props)
  const target = createCompoundFieldTarget(props, false)
  const choices = createMemo(() =>
    s.choices().map((value) => ({ value, label: s.label(value) })),
  )
  return (
    <FieldContext value={null}>
      <div
        data-ui=""
        data-slot="color-picker-panel"
        role="group"
        id={props.id}
        ref={popup ? undefined : s.bindHost}
        aria-label={props.label}
        aria-describedby={props['aria-describedby']}
        {...target}
        data-format={s.format()}
        aria-invalid={s.invalid() ? 'true' : undefined}
        data-invalid={s.invalid() ? '' : undefined}
        data-readonly={s.readonly() ? '' : undefined}
        data-disabled={s.disabled() ? '' : undefined}
        data-out-of-gamut={s.out()}
        class="ui-color-panel"
        style={{
          '--ui-picker-color': writeColor(s.color(), 'oklch'),
          '--ui-color-opaque': writeColor({ ...s.color(), alpha: 1 }, 'oklch'),
        }}
      >
        <ColorPickerArea state={s} />
        <div class="ui-color-tools">
          <EyeDropperButton state={s} />
          <div class="ui-color-bars">
            <ColorBar state={s} channel="hue" />
            <Show when={props.alpha !== false}>
              <ColorBar state={s} channel="alpha" />
            </Show>
          </div>
          <ColorSwatch
            color={s.color()}
            name={s.name(s.color())}
            outside={s.out()}
          />
        </div>
        <Show when={choices().length > 1}>
          <ToggleGroup
            class="ui-color-formats"
            aria-label={s.label('format')}
            items={choices()}
            value={s.format()}
            disabled={s.disabled()}
            readonly={s.readonly()}
            allowEmpty={false}
            data-out-of-gamut={s.out()}
            onValueChange={(value, event) => {
              if (value) s.chooseFormat(value as ColorFormat, event)
            }}
          />
        </Show>
        <ColorText state={s} />
        <Show when={s.format() !== 'hex' && props.channelInputs !== false}>
          <ColorPickerChannels state={s} />
        </Show>
        <Show when={props.presets?.length}>
          <Presets state={s} />
        </Show>
        <Show when={props.name}>
          <input
            type="hidden"
            name={props.name}
            form={props.form}
            value={s.text()}
            disabled={s.disabled()}
          />
        </Show>
      </div>
    </FieldContext>
  )
}
