import { createSignal } from 'solid-js'
import { Button, CheckboxField, OneTimeCodeInput } from '@wfe/components'
import type { GalleryState } from './catalog'

export function OneTimeCodeExample(props: { state?: GalleryState }) {
  const [code, setCode] = createSignal('')
  const [accept, setAccept] = createSignal(true)
  const [clear, setClear] = createSignal(false)
  const [error, setError] = createSignal('')
  const [result, setResult] = createSignal('')
  const [submitted, setSubmitted] = createSignal('')
  return (
    <section class="example-stack" aria-label="One-time-code review">
      <form
        class="example-stack"
        onSubmit={(event) => {
          event.preventDefault()
          const value = new FormData(event.currentTarget).get('code')
          setSubmitted(typeof value === 'string' ? value : '')
        }}
      >
        <OneTimeCodeInput
          label="Verification code"
          description="Paste 123-456 to verify or 654-321 to try a wrong code."
          name="code"
          length={6}
          groups={[3, 3]}
          value={code()}
          disabled={props.state === 'disabled'}
          readOnly={props.state === 'readonly'}
          invalid={Boolean(error()) || props.state === 'invalid'}
          error={error() || 'Enter the code from your message.'}
          onChange={(value) => {
            if (!accept()) {
              setResult('Edit rejected')
              return false
            }
            setError('')
            setResult('')
            setCode(value)
            return true
          }}
          onComplete={(value) => {
            if (value === '123456') {
              setResult('Code accepted')
              return
            }
            setError('Wrong code. Try again.')
            if (clear()) setCode('')
          }}
        />
        <Button type="submit">Submit code</Button>
        <output aria-label="Submitted code">{submitted()}</output>
        <output aria-label="Code result">{result()}</output>
      </form>
      <CheckboxField
        label="Accept edits"
        checked={accept()}
        onCheckedChange={setAccept}
      />
      <CheckboxField
        label="Clear wrong code"
        checked={clear()}
        onCheckedChange={setClear}
      />
      <OneTimeCodeInput
        label="Backup code"
        length={5}
        type="alphanumeric"
        defaultValue="A4K9Z"
      />
      <OneTimeCodeInput
        label="Expired code"
        length={4}
        defaultValue="1234"
        disabled
      />
      <OneTimeCodeInput
        label="Saved code"
        length={4}
        defaultValue="9412"
        readOnly
      />
    </section>
  )
}
