import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'
import { Avatar } from '@wfe/components/avatar'

afterEach(cleanup)

test('shows initials during loading and after errors and keeps the image for the same source', () => {
  const view = render(() => {
    const [src, setSrc] = createSignal('/portrait.png')
    const [name, setName] = createSignal('Ada Lovelace')
    return (
      <>
        <Avatar name={name()} src={src()} />
        <button onClick={() => setName('Ada Byron')}>Rename</button>
        <button onClick={() => setSrc('/other.png')}>Change photo</button>
      </>
    )
  })
  const avatar = view.getByRole('img', { name: 'Ada Lovelace' })
  const image = avatar.querySelector('img')!
  const fallback = avatar.querySelector('.ui-avatar-fallback')!
  expect(image.hasAttribute('data-loaded')).toBe(false)
  expect(fallback.textContent).toBe('AL')
  expect(fallback.hasAttribute('hidden')).toBe(false)
  fireEvent.load(image)
  flush()
  expect(image.hasAttribute('data-loaded')).toBe(true)
  expect(fallback.hasAttribute('hidden')).toBe(true)
  fireEvent.click(view.getByRole('button', { name: 'Rename' }))
  flush()
  expect(view.getByRole('img', { name: 'Ada Byron' })).toBe(avatar)
  expect(avatar.querySelector('img')).toBe(image)
  fireEvent.error(image)
  flush()
  expect(image.hasAttribute('data-loaded')).toBe(false)
  expect(fallback.hasAttribute('hidden')).toBe(false)
  expect(fallback.textContent).toBe('AB')
  fireEvent.click(view.getByRole('button', { name: 'Change photo' }))
  flush()
  const replacement = avatar.querySelector('img')!
  expect(replacement).not.toBe(image)
  expect(replacement.hasAttribute('data-loaded')).toBe(false)
  fireEvent.load(image)
  flush()
  expect(replacement.hasAttribute('data-loaded')).toBe(false)
  view.unmount()
  fireEvent.load(replacement)
  flush()
  expect(replacement.hasAttribute('data-loaded')).toBe(false)
})

test('uses the supplied fallback and supports a decorative avatar beside a name', () => {
  const view = render(() => (
    <>
      <Avatar
        alt="Research team"
        fallback={<span>Team</span>}
        shape="circle"
        size="small"
      />
      <Avatar name="Nadia Chen" alt="" />
    </>
  ))
  const team = view.getByRole('img', { name: 'Research team' })
  expect(team.textContent).toBe('Team')
  expect(team.getAttribute('data-shape')).toBe('circle')
  expect(team.getAttribute('data-size')).toBe('small')
  expect(view.queryByRole('img', { name: 'Nadia Chen' })).toBeNull()
  expect(
    view
      .getByText('NC')
      .closest('[data-slot="avatar"]')
      ?.getAttribute('aria-hidden'),
  ).toBe('true')
})
