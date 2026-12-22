import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onSettled,
  Show,
} from 'solid-js'
import { createBlobUrl } from '../internal/blobUrl'
import { styledClasses, type ClassValue } from '../internal/classes'
import { createPointerGesture } from '../internal/columnPointer'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import { iconMoveDiagonal2 } from '../icons'
import { Icon } from './Icon'
import { Button } from './NativeFields'

export type CropRectangle = Readonly<{
  x: number
  y: number
  width: number
  height: number
}>

export type ImageCropProps = {
  src: string | Blob
  alt: string
  value?: CropRectangle
  defaultValue?: CropRectangle
  onChange?: (value: CropRectangle) => boolean | void
  aspectRatio?: number
  label?: string
  instructions?: string
  areaLabel?: string
  resizeLabel?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  class?: ClassValue
  crossOrigin?: 'anonymous' | 'use-credentials'
  imageRef?: (image: HTMLImageElement) => void
}

export type CropImageOptions = { type?: string; quality?: number }

type Size = { width: number; height: number }
type ResizeAxis = 'x' | 'y'

function describeRectangle(rect: CropRectangle) {
  return `${Math.round(rect.width)} × ${Math.round(rect.height)} pixels at ${Math.round(rect.x)}, ${Math.round(rect.y)}`
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))
}

function sizeWithin(
  size: Size,
  limit: Size,
  ratio?: number,
  axis?: ResizeAxis,
) {
  if (!ratio) {
    return {
      width: clamp(size.width, 1, limit.width),
      height: clamp(size.height, 1, limit.height),
    }
  }
  const maximum = Math.min(limit.width, limit.height * ratio)
  const minimum = Math.min(maximum, Math.max(1, ratio))
  const desired =
    axis === 'x'
      ? size.width
      : axis === 'y'
        ? size.height * ratio
        : Math.min(size.width, size.height * ratio)
  const width = clamp(desired, minimum, maximum)
  return { width, height: width / ratio }
}

function within(rect: CropRectangle | undefined, size: Size, ratio?: number) {
  const dimensions = sizeWithin(rect ?? size, size, ratio)
  return {
    ...dimensions,
    x: clamp(
      rect?.x ?? (size.width - dimensions.width) / 2,
      0,
      size.width - dimensions.width,
    ),
    y: clamp(
      rect?.y ?? (size.height - dimensions.height) / 2,
      0,
      size.height - dimensions.height,
    ),
  }
}

function same(a: CropRectangle, b: CropRectangle) {
  return (
    a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
  )
}

type Gesture = {
  pointerId: number
  mode: 'move' | 'resize'
  origin: { x: number; y: number }
  scale: { x: number; y: number }
  rect: CropRectangle
  lastRequest: CropRectangle
}

const keyboardInstructions =
  'Arrow keys move the crop area. Hold Shift and press an arrow key to resize. The resize button also uses the arrow keys.'

/** Select a rectangle in the image's original coordinate system. */
export function ImageCrop(props: ImageCropProps) {
  warnMixedControlProps('ImageCrop', props, ['value', 'defaultValue'])
  const instructionsId = createUniqueId()
  const dimensionsId = createUniqueId()
  const objectUrl = createBlobUrl(() =>
    typeof props.src === 'string' ? undefined : props.src,
  )
  const source = () => (typeof props.src === 'string' ? props.src : objectUrl())
  const [local, setLocal] = createSignal<CropRectangle | undefined>(
    () => props.defaultValue,
  )
  const [loaded, setLoaded] = createSignal<{ src: string; size: Size }>()
  const size = () => {
    const result = loaded()
    return result?.src === source() ? result?.size : undefined
  }
  const locked = () =>
    Boolean(
      props.disabled ||
      props.readonly ||
      (props.value !== undefined && !props.onChange),
    )
  const ratio = () => {
    const value = props.aspectRatio
    return value && Number.isFinite(value) && value > 0 ? value : undefined
  }
  const rectangle = createMemo(
    () => {
      const image = size()
      return image ? within(props.value ?? local(), image, ratio()) : undefined
    },
    {
      equals: (old, next) =>
        old === next || Boolean(old && next && same(old, next)),
    },
  )
  const pointer = createPointerGesture<Gesture>({
    disabled: locked,
    cleanup() {},
  })
  createEffect(() => [source(), ratio()], pointer.cancel)
  let image: HTMLImageElement | undefined
  function load() {
    if (!image || image.naturalWidth <= 0 || image.naturalHeight <= 0) return
    const src = image.getAttribute('src')
    if (src)
      setLoaded({
        src,
        size: { width: image.naturalWidth, height: image.naturalHeight },
      })
  }
  onSettled(() => {
    if (image?.complete) load()
  })

  const [announcement, setAnnouncement] = createSignal('')
  let keyboardRequest: CropRectangle | undefined
  createEffect(rectangle, (next) => {
    const requested = keyboardRequest
    keyboardRequest = undefined
    if (next && requested && same(next, requested))
      setAnnouncement(describeRectangle(next))
  })

  function request(next: CropRectangle, keyboard = false) {
    const current = rectangle()
    if (!current || locked() || same(current, next)) return
    keyboardRequest = undefined
    if (props.onChange?.(next) === false) return
    if (keyboard) keyboardRequest = next
    if (props.value === undefined) setLocal(next)
  }

  function adjust(
    rect: CropRectangle,
    dx: number,
    dy: number,
    mode: Gesture['mode'],
    axis: ResizeAxis,
  ) {
    const image = size()
    if (!image) return rect
    if (mode === 'move')
      return within({ ...rect, x: rect.x + dx, y: rect.y + dy }, image, ratio())
    return {
      ...rect,
      ...sizeWithin(
        { width: rect.width + dx, height: rect.height + dy },
        { width: image.width - rect.x, height: image.height - rect.y },
        ratio(),
        axis,
      ),
    }
  }

  function start(
    event: PointerEvent,
    target: HTMLElement,
    mode: Gesture['mode'],
  ) {
    if (event.defaultPrevented || !pointer.canStart(event)) return
    const rect = rectangle()
    const natural = size()
    const displayed = image?.getBoundingClientRect()
    if (!rect || !natural || !displayed?.width || !displayed.height) return
    pointer.start(event, target, () => ({
      pointerId: event.pointerId,
      mode,
      origin: { x: event.clientX, y: event.clientY },
      scale: {
        x: natural.width / displayed.width,
        y: natural.height / displayed.height,
      },
      rect,
      lastRequest: rect,
    }))
  }

  function move(event: PointerEvent) {
    const drag = pointer.current
    if (!drag || !pointer.matches(event) || locked()) return
    const dx = Math.round((event.clientX - drag.origin.x) * drag.scale.x)
    const dy = Math.round((event.clientY - drag.origin.y) * drag.scale.y)
    const next = adjust(
      drag.rect,
      dx,
      dy,
      drag.mode,
      Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y',
    )
    if (same(drag.lastRequest, next)) return
    drag.lastRequest = next
    request(next)
  }

  function finish(event: PointerEvent) {
    if (!pointer.matches(event)) return
    move(event)
    pointer.finish()
  }

  function keydown(event: KeyboardEvent, resize: boolean) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      locked()
    )
      return
    const rect = rectangle()
    if (!rect) return
    const dx =
      event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (!dx && !dy) return
    event.preventDefault()
    event.stopPropagation()
    request(
      adjust(
        rect,
        dx,
        dy,
        resize || event.shiftKey ? 'resize' : 'move',
        dx ? 'x' : 'y',
      ),
      true,
    )
  }

  const position = () => {
    const frame = size()
    const rect = rectangle()
    if (!frame || !rect) return undefined
    return {
      left: `${(rect.x / frame.width) * 100}%`,
      top: `${(rect.y / frame.height) * 100}%`,
      width: `${(rect.width / frame.width) * 100}%`,
      height: `${(rect.height / frame.height) * 100}%`,
    }
  }

  const dimensions = () => {
    const rect = rectangle()
    if (!rect) return ''
    return describeRectangle(rect)
  }

  return (
    <section
      data-ui=""
      data-slot="image-crop"
      data-ui-control-surface=""
      class={styledClasses('ui-file-input ui-image-crop', props.class)}
      role="group"
      aria-label={
        props['aria-labelledby'] ? undefined : (props.label ?? 'Image crop')
      }
      aria-labelledby={props['aria-labelledby']}
      aria-describedby={props['aria-describedby']}
      data-disabled={props.disabled ? '' : undefined}
      data-readonly={props.readonly ? '' : undefined}
      data-invalid={props.invalid ? '' : undefined}
    >
      <p id={instructionsId} class="ui-help">
        {props.instructions ?? keyboardInstructions}
      </p>
      <div class="ui-image-crop-stage">
        <img
          ref={(node) => {
            image = node
            props.imageRef?.(node)
          }}
          crossorigin={props.crossOrigin}
          src={source()}
          alt={props.alt}
          draggable={false}
          onLoad={load}
          onError={() => setLoaded(undefined)}
        />
        <Show when={rectangle()}>
          <div
            class="ui-image-crop-area"
            data-slot="image-crop-area"
            role="group"
            aria-label={props.areaLabel ?? 'Crop area'}
            aria-describedby={`${instructionsId} ${dimensionsId}`}
            aria-disabled={locked() ? 'true' : undefined}
            tabindex={locked() ? -1 : 0}
            style={position()}
            onPointerDown={(event) => start(event, event.currentTarget, 'move')}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={pointer.cancelPointer}
            onLostPointerCapture={pointer.cancelPointer}
            onKeyDown={(event) => keydown(event, false)}
          >
            <Button
              kind="icon"
              type="button"
              class="ui-icon-button ui-image-crop-handle"
              data-slot="image-crop-resize"
              aria-label={props.resizeLabel ?? 'Resize crop'}
              aria-describedby={`${instructionsId} ${dimensionsId}`}
              disabled={locked()}
              onPointerDown={(event) =>
                start(event, event.currentTarget, 'resize')
              }
              onKeyDown={(event) => keydown(event, true)}
            >
              <Icon glyph={iconMoveDiagonal2} />
            </Button>
          </div>
        </Show>
      </div>
      <output
        id={dimensionsId}
        class="ui-help"
        aria-live="off"
        data-slot="image-crop-dimensions"
      >
        {dimensions()}
      </output>
      <span
        class="sr-only"
        aria-live="polite"
        aria-atomic="true"
        data-slot="image-crop-announcement"
      >
        {announcement()}
      </span>
    </section>
  )
}

/** Encode a rectangle from a loaded image or Blob with a browser canvas. */
export async function cropImage(
  source: HTMLImageElement | Blob,
  rect: CropRectangle,
  options: CropImageOptions = {},
): Promise<Blob> {
  const image = 'naturalWidth' in source ? source : undefined
  const bitmap =
    'naturalWidth' in source ? undefined : await createImageBitmap(source)
  try {
    const width = image?.naturalWidth ?? bitmap!.width
    const height = image?.naturalHeight ?? bitmap!.height
    if (
      ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
      rect.x < 0 ||
      rect.y < 0 ||
      rect.width <= 0 ||
      rect.height <= 0 ||
      rect.x + rect.width > width ||
      rect.y + rect.height > height
    )
      throw new RangeError('Crop rectangle must fit inside the loaded image')

    const canvas = (image?.ownerDocument ?? document).createElement('canvas')
    canvas.width = Math.max(1, Math.round(rect.width))
    canvas.height = Math.max(1, Math.round(rect.height))
    const context = canvas.getContext('2d')
    if (!context)
      throw new Error('The browser could not create a canvas context')
    context.drawImage(
      image ?? bitmap!,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      canvas.width,
      canvas.height,
    )
    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else
            reject(new Error('The browser could not encode the cropped image'))
        },
        options.type,
        options.quality,
      )
    })
  } finally {
    bitmap?.close()
  }
}
