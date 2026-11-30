import { omit } from 'solid-js'
import { LocaleContext } from '../internal/locale'
import type { LocalePreferences } from '../internal/locale'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import { Root } from '../internal/controls/dialog'
import type { DialogRootProps } from '../internal/controls/dialog'
import { DialogScope, createDialogScope } from './dialogScope'
import type { DialogFamily } from './dialogScope'

export function renderDialogRoot(
  props: DialogRootProps & LocalePreferences,
  family: DialogFamily,
) {
  const scope = createDialogScope(family, props)
  const attributes = omit(props, 'dir', 'locale')
  warnMixedControlProps(scope.name, props, ['open', 'defaultOpen'])
  return (
    <DialogScope value={scope}>
      <LocaleContext value={scope.reading}>
        <Root {...attributes} />
      </LocaleContext>
    </DialogScope>
  )
}
