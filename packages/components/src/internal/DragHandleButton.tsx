import { omit } from 'solid-js'
import { IconGraphic } from './IconGraphic'
import { iconGripHorizontal, iconGripVertical } from '../icons/controls'
import { IconButton, type ButtonProps } from './Button'
import { styledClasses } from './classes'

type DragHandleButtonProps = Omit<ButtonProps, 'kind' | 'type'> & {
  label: string
  dragging?: boolean
  orientation?: 'horizontal' | 'vertical'
}

export function DragHandleButton(props: DragHandleButtonProps) {
  const attributes = omit(props, 'label', 'dragging', 'orientation', 'children')
  return (
    <IconButton
      {...attributes}
      tone={props.tone ?? 'neutral'}
      type="button"
      aria-label={props.label}
      class={styledClasses('ui-dnd-handle', props.class)}
      data-dragging={props.dragging ? '' : undefined}
    >
      {props.children ?? (
        <IconGraphic
          glyph={
            props.orientation === 'horizontal'
              ? iconGripHorizontal
              : iconGripVertical
          }
        />
      )}
    </IconButton>
  )
}
