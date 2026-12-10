import { ControlsPane, type ControlsPaneProps } from './controls-pane'
import { workspaceViews } from './views'
import { TableViewControls } from './TableViewControls'
import { TableViewPlacement } from './TableViewPlacement'
import { SelectField } from '../components/Select'
import type { TableWorkspaceViewsOptions } from './tableViewState'

export { TableControlSection } from './TableControlSection'
export type { TableControlsHandle } from './controls-pane'

export type TableWorkspaceProps = ControlsPaneProps & {
  views?: TableWorkspaceViewsOptions
}

/** Independent controls and results. The application assigns the workspace height. */
export function TableWorkspace(props: TableWorkspaceProps) {
  return (
    <ControlsPane
      {...props}
      bindViews={workspaceViews(
        () => props.views,
        TableViewControls,
        TableViewPlacement,
        SelectField,
      )}
    />
  )
}
