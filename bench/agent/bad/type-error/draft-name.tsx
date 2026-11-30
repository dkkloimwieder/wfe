import { Input } from '@wfe/components/fields'

const title: string = 123

export default function TypeError() {
  return <Input aria-label="Project name" value={title} />
}
