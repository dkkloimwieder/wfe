import { expect } from '@playwright/test'

function roleColor(control, role) {
  return control.evaluate((element, role) => {
    const sample = document.createElement('span')
    sample.hidden = true
    sample.style.color = `var(--ui-${role})`
    element.append(sample)
    const color = getComputedStyle(sample).color
    sample.remove()
    return color
  }, role)
}

export async function expectLaserFrame(frame, role) {
  await expect(frame).toHaveCSS('border-color', await roleColor(frame, role))
  await expect(frame).toHaveCSS('border-style', 'solid')
  await expect(frame).not.toHaveCSS('border-width', '0px')
  await expect(frame).toHaveCSS('outline-style', 'none')
  await expect(frame).toHaveCSS('outline-width', '0px')

  return frame.evaluate((element) => {
    const shadow = getComputedStyle(element).boxShadow
    const layers = shadow.split(/,(?![^()]*\))/)
    const blurs = layers.map((layer) =>
      Number([...layer.matchAll(/(-?[\d.]+)px/g)][2]?.[1]),
    )
    if (
      layers.length !== 3 ||
      blurs[0] !== 0 ||
      !(blurs[1] > 0 && blurs[2] > blurs[1]) ||
      layers.some((layer) => layer.includes('inset'))
    ) {
      throw new Error(
        `Expected an outward rim and two halos, received ${shadow}`,
      )
    }
    return shadow
  })
}

// A resting Laser frame is a plain line in the role color with no glow.
export async function expectLaserRest(frame, role = 'border') {
  await expect(frame).toHaveCSS('border-color', await roleColor(frame, role))
  await expect(frame).toHaveCSS('border-style', 'solid')
  await expect(frame).toHaveCSS('outline-style', 'none')
  return frame.evaluate((element) => {
    const shadow = getComputedStyle(element).boxShadow
    const visible = shadow
      .split(/,(?![^()]*\))/)
      .filter((layer) => !/\/ 0\)|rgba\([^)]*, 0\)|transparent/.test(layer))
    if (shadow !== 'none' && visible.length > 0)
      throw new Error(`Expected no resting glow, received ${shadow}`)
    return shadow
  })
}

export async function expectLaserIcon(
  button,
  role,
  glyph = button.locator('svg'),
) {
  await expect(button).toHaveCSS('outline-style', 'none')
  await expect(button).toHaveCSS('outline-width', '0px')
  await expect(button).toHaveCSS('border-color', 'rgba(0, 0, 0, 0)')
  await expect(button).toHaveCSS('box-shadow', 'none')
  await expect(glyph).toHaveCSS('color', await roleColor(glyph, role))
  await expect(glyph).toHaveCSS(
    'filter',
    role === 'text' ? 'none' : /drop-shadow\(.*drop-shadow\(/,
  )
}

export async function expectLaserLabel(link, role) {
  await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(link).toHaveCSS('background-image', 'none')
  await expect(link).toHaveCSS('outline-style', 'none')
  const label = link.locator('.ui-action-label')
  await expect(label).toHaveCSS('color', await roleColor(label, role))
  await expect(label).not.toHaveCSS('text-shadow', 'none')
  return label
}
