// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  cropImage,
  CropImageOptions,
  CropRectangle,
  ImageCrop,
  ImageCropProps,
} from '@wfe/components/image-crop'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    cropImage: typeof cropImage
    CropImageOptions: CropImageOptions
    CropRectangle: CropRectangle
    ImageCrop: typeof ImageCrop
    ImageCropProps: ImageCropProps
  }>
>
