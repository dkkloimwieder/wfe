import { Button } from '../components/NativeFields'

export interface ChartZoomControlsProps {
  zoom: {
    zoomIn: () => void
    zoomOut: () => void
    reset: () => void
    isZoomed: () => boolean
  }
  label?: string
}

/** Shared chart navigation actions. The chart surface also accepts keys. */
export function ChartZoomControls(props: ChartZoomControlsProps) {
  return (
    <div
      data-ui=""
      class="ui-action-bar"
      data-size="normal"
      role="group"
      aria-label={props.label ?? 'Chart navigation'}
    >
      <Button
        kind="icon"
        aria-label="Zoom in"
        onClick={() => props.zoom.zoomIn()}
      >
        +
      </Button>
      <Button
        kind="icon"
        aria-label="Zoom out"
        onClick={() => props.zoom.zoomOut()}
        disabled={!props.zoom.isZoomed()}
      >
        −
      </Button>
      <Button
        onClick={() => props.zoom.reset()}
        disabled={!props.zoom.isZoomed()}
      >
        Reset
      </Button>
    </div>
  )
}
