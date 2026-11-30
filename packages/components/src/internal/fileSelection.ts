import { createContext } from 'solid-js'

type FileSelection = {
  target: () => HTMLElement | undefined
  choose: (files: File[], event: Event) => void
}

export const FileSelectionContext = createContext<FileSelection | null>(null)
