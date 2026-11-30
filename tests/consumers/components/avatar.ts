// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type { Avatar, AvatarProps } from '@wfe/components/avatar'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    Avatar: typeof Avatar
    AvatarProps: AvatarProps
  }>
>
