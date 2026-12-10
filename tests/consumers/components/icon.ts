// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type { Icon, IconName, IconProps } from '@wfe/components/icon'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    Icon: typeof Icon
    IconName: IconName
    IconProps: IconProps
  }>
>
