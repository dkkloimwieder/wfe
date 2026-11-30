import { createEffect, createSignal } from 'solid-js'
import { Button, FormActions, LogViewport } from '@wfe/components'
import type { GalleryState } from './catalog'

type Message = { id: number; sender: string; text: string }

function message(id: number): Message {
  return {
    id,
    sender: id % 2 ? 'Samira' : 'Alex',
    text:
      id % 3
        ? `Update ${id}. I reviewed the plan.`
        : `Update ${id}. The new schedule includes a review with the support team and time for changes before handoff.`,
  }
}

function Messages(props: { state?: GalleryState }) {
  const [messages, setMessages] = createSignal(
    Array.from({ length: 30 }, (_, index) => message(30 + index)),
  )
  const [follow, setFollow] = createSignal(true)
  let next = 60
  let older = 29
  function loadHistory() {
    if (older < 0) return
    const history = Array.from({ length: 10 }, (_, index) =>
      message(older - 9 + index),
    )
    older -= 10
    setMessages((current) => [...history, ...current])
  }
  return (
    <section class="example-stack" aria-label="Project chat">
      <h3>Project chat</h3>
      <form
        class="example-stack"
        onSubmit={(event) => {
          event.preventDefault()
          setMessages((current) => [...current, message(next++)])
        }}
      >
        <LogViewport
          label="Project messages"
          entries={messages()}
          getKey={(entry) => entry.id}
          estimateSize={48}
          follow={follow()}
          onFollowChange={(value) => {
            setFollow(value)
          }}
          onReachStart={loadHistory}
          announce
          disabled={props.state === 'disabled'}
          readonly={props.state === 'readonly'}
          invalid={props.state === 'invalid'}
        >
          {(entry) => (
            <div data-message={entry.id}>
              <strong>{entry.sender}</strong> {entry.text}
            </div>
          )}
        </LogViewport>
        <FormActions>
          <Button type="button" onClick={loadHistory}>
            Load older messages
          </Button>
          <Button type="submit">Add message</Button>
        </FormActions>
      </form>
    </section>
  )
}

function Stream() {
  const [entries, setEntries] = createSignal(
    Array.from({ length: 50_000 }, (_, index) => index + 1),
  )
  const [running, setRunning] = createSignal(false)
  let next = 50_001
  function append() {
    setEntries((current) => [...current.slice(-50_255), next++])
  }
  createEffect(running, (active) => {
    if (!active) return
    const timer = setInterval(append, 750)
    return () => clearInterval(timer)
  })
  return (
    <section class="example-stack" aria-label="Streaming log">
      <h3>Streaming log</h3>
      <output aria-label="Log entry count" aria-live="off">
        {entries().length} entries
      </output>
      <LogViewport
        label="Build output"
        entries={entries()}
        getKey={(line) => line}
        estimateSize={24}
      >
        {(line) => (
          <span>
            {line}{' '}
            {line % 9
              ? 'Build step complete'
              : 'Test output saved to the workspace and copied to the report'}
          </span>
        )}
      </LogViewport>
      <FormActions>
        <Button onClick={() => setRunning(!running())}>
          {running() ? 'Pause stream' : 'Resume stream'}
        </Button>
        <Button onClick={append}>Append log line</Button>
      </FormActions>
    </section>
  )
}

function RejectedFollow() {
  const [accept, setAccept] = createSignal(false)
  const [follow, setFollow] = createSignal(false)
  const [result, setResult] = createSignal('')
  return (
    <section class="example-stack" aria-label="Follow requests">
      <h3>Follow requests</h3>
      <LogViewport
        label="Audit entries"
        entries={Array.from({ length: 24 }, (_, index) => index + 1)}
        getKey={(line) => line}
        estimateSize={24}
        follow={follow()}
        onFollowChange={(value) => {
          setResult(
            accept() ? 'Follow request accepted' : 'Follow request rejected',
          )
          if (!accept()) return false
          setFollow(value)
          return true
        }}
        jumpLabel="Jump to latest audit entry"
      >
        {(line) => <span>Audit entry {line}</span>}
      </LogViewport>
      <FormActions>
        <Button onClick={() => setAccept(!accept())}>
          {accept() ? 'Reject follow requests' : 'Accept follow requests'}
        </Button>
      </FormActions>
      <output aria-label="Follow request result">{result()}</output>
    </section>
  )
}

export function LogViewportExample(props: { state?: GalleryState }) {
  return (
    <div class="example-stack">
      <Messages state={props.state} />
      <Stream />
      <RejectedFollow />
    </div>
  )
}
