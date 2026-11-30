import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'
import { artifactPath } from '../../../scripts/artifacts.mjs'
import { loadPage } from '../../shared/browser/runner.mjs'

const expectSolidDiagnostics = Boolean(process.env.BENCH_DEVELOPMENT)

async function paste(editable, contents) {
  await editable.evaluate((node, data) => {
    const clipboardData = new DataTransfer()
    for (const [type, value] of Object.entries(data))
      clipboardData.setData(type, value)
    node.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    )
  }, contents)
}

export async function markdownEditorCases({ url, record, reviewPage }) {
  await record(
    'gallery: markdown editor keeps accepted text and supports rich editing',
    () =>
      reviewPage(async (page) => {
        const requests = []
        await page.route('**/editor-paste-probe*', (route) => {
          requests.push(route.request().url())
          return route.abort()
        })
        await page.addInitScript(() => {
          window.editorFindings = []
          window.reportSmokeSolidDiagnostic = ({
            code,
            severity,
            message,
            ownerPath,
          }) => {
            window.editorFindings.push({ code, severity, message, ownerPath })
          }
          window.addEventListener(
            'error',
            (event) => {
              if (event instanceof ErrorEvent)
                window.editorFindings.push(event.message)
            },
            true,
          )
        })
        const editorUrl = `${url}?gallery=markdown-editor`
        await page.setViewportSize({ width: 390, height: 844 })

        const sample = page.getByRole('region', {
          name: 'Markdown editing sample',
        })
        const sampleEditor = sample.getByRole('textbox', {
          name: 'Release draft',
        })
        const sampleBody = sample.locator('.ProseMirror')
        await loadPage(page, editorUrl + '&viewport=phone', {
          ready: () => sampleBody.waitFor(),
        })
        expect(
          await page.evaluate(() => window.componentDiagnosticsActive),
        ).toBe(expectSolidDiagnostics)
        await expect(sampleEditor).toHaveAttribute('contenteditable', 'true')
        expect(
          await sample.evaluate((node) => node.scrollWidth <= node.clientWidth),
        ).toBe(true)
        const image = sampleEditor.getByRole('img', {
          name: 'A drawing of a cat',
        })
        await image.scrollIntoViewIfNeeded()
        await expect
          .poll(() => image.evaluate((node) => node.naturalWidth))
          .toBeGreaterThan(0)
        await image.click()
        await sample
          .getByRole('button', { name: 'Edit image', exact: true })
          .click()
        await page
          .getByRole('textbox', { name: 'Image description' })
          .fill('Cat illustration')
        await page.getByRole('button', { name: 'Apply', exact: true }).click()
        await expect(
          sampleEditor.getByRole('img', { name: 'Cat illustration' }),
        ).toBeVisible()

        const comments = page.getByRole('region', {
          name: 'Compact comment form',
        })
        const rich = comments.getByRole('textbox', { name: 'Comment' })
        const form = comments.locator('form')
        const accepted = form.locator('[name="comment"]')
        await expect(rich).toHaveAttribute('contenteditable', 'true')
        await rich.focus()
        await page.keyboard.type('- ')
        await expect(rich.locator('li')).toHaveCount(1)
        await comments
          .getByRole('button', { name: 'Checklist', exact: true })
          .click()
        await page.keyboard.type('Release note')
        const check = rich.getByRole('checkbox', { name: 'Release note' })
        await check.press('Space')
        await expect(check).toBeChecked()
        await expect(accepted).toHaveValue('- [x] Release note')

        await rich.press('End')
        await page.keyboard.press('Shift+Home')
        await page.keyboard.press('Control+k')
        await page
          .getByRole('textbox', { name: 'Address', exact: true })
          .fill('/release')
        await page.getByRole('button', { name: 'Apply', exact: true }).click()
        await expect(
          rich.getByRole('link', { name: 'Release note' }),
        ).toHaveAttribute('href', '/release')
        const beforePaste = await accepted.inputValue()
        await rich.press('Control+End')
        await paste(rich, {
          'text/html':
            '<p><b>Clean paste</b><img src="/editor-paste-probe"><script>bad()</script></p>',
        })
        await expect(
          rich.locator('strong', { hasText: 'Clean paste' }),
        ).toHaveCount(1)
        await expect(rich.locator('img[src], script, style')).toHaveCount(0)
        await rich.press('Control+z')
        await expect(accepted).toHaveValue(beforePaste)

        await comments
          .getByRole('button', { name: 'Markdown', exact: true })
          .click()
        await expect(comments.locator('textarea')).toBeFocused()
        await expect(comments.locator('textarea')).toHaveValue(beforePaste)
        await comments
          .getByRole('button', { name: 'Rich text', exact: true })
          .click()
        await expect(rich).toBeFocused()
        await rich.press('End')
        const cdp = await page.context().newCDPSession(page)
        try {
          await cdp.send('Input.imeSetComposition', {
            text: '漢',
            selectionStart: 1,
            selectionEnd: 1,
          })
          await expect(accepted).toHaveValue(beforePaste)
          await cdp.send('Input.insertText', { text: '漢' })
          await expect(accepted).toHaveValue(/漢/)
        } finally {
          await cdp.detach()
        }
        await comments
          .getByRole('button', { name: 'Post comment', exact: true })
          .click()
        await expect(comments.getByLabel('Posted comment')).toHaveText(/漢/)
        await comments
          .getByRole('button', { name: 'Reset comment', exact: true })
          .click()
        await expect(accepted).toHaveValue('')

        await comments
          .getByRole('button', { name: 'Comment in a dialog', exact: true })
          .click()
        const dialog = page.getByRole('dialog', { name: 'New comment' })
        const dialogEditor = dialog.getByRole('textbox', { name: 'Comment' })
        await expect(dialogEditor).toHaveAttribute('contenteditable', 'true')
        await dialogEditor.focus()
        await page.keyboard.type('Dialog note')
        await expect(dialog.locator('[name="comment"]')).toHaveValue(
          'Dialog note',
        )
        await dialog.getByRole('button', { name: 'Done', exact: true }).click()
        await expect(dialog).toHaveCount(0)

        const description = page.getByRole('region', {
          name: 'In-place description',
        })
        await description
          .getByRole('button', { name: 'Edit description', exact: true })
          .click()
        const desc = description.getByRole('textbox', { name: 'Description' })
        const descValue = description.locator('[name="description"]')
        const result = description.getByLabel('Description result')
        await expect(desc).toHaveAttribute('contenteditable', 'true')
        await desc.press('Control+End')
        await page.keyboard.type('!')
        await expect(result).toHaveText('Accepted the update.')
        await description
          .getByRole('button', { name: 'Reject next edit' })
          .click()
        await desc.press('Control+End')
        await page.keyboard.type('?')
        await expect(result).toHaveText(
          'The description kept its previous text.',
        )
        await expect(descValue).toHaveValue('First line\n\nSecond line.!')
        await desc.press('Control+End')
        await desc.press('Enter')
        await paste(desc, { 'text/markdown': '| A |\n| - |\n| x |\n\nLater' })
        await desc.getByRole('columnheader', { name: 'A', exact: true }).click()
        await page.keyboard.press('Home')
        await page.keyboard.press('Shift+Enter')
        const marked = desc.locator('[data-markdown-unsaved]')
        await expect(
          marked.locator('br:not(.ProseMirror-trailingBreak)'),
        ).toHaveCount(1)
        await description
          .getByRole('button', { name: 'Markdown', exact: true })
          .click()
        await expect(
          description.getByText(/Rich text keeps a marked edit/),
        ).toBeVisible()
        await description
          .getByRole('button', { name: 'Close', exact: true })
          .click()
        await description
          .getByRole('button', { name: 'Go back', exact: true })
          .click()
        await expect(desc).toBeFocused()
        await expect(marked).toHaveCount(1)
        expect(
          await marked.evaluate((node) =>
            node.contains(window.getSelection()?.anchorNode),
          ),
        ).toBe(true)
        await description
          .getByRole('button', { name: 'Close', exact: true })
          .click()
        await description
          .getByRole('button', { name: 'Discard marked edit', exact: true })
          .click()
        await expect(
          description.getByRole('button', {
            name: 'Edit description',
            exact: true,
          }),
        ).toBeVisible()
        await expect(description.getByText('Second line.!')).toBeVisible()
        expect(
          await page.evaluate(() =>
            window.dispatchEvent(
              new Event('beforeunload', { cancelable: true }),
            ),
          ),
        ).toBe(true)

        await sample.getByRole('button', { name: 'Right to left' }).click()
        expect(
          await sampleBody.evaluate((node) => getComputedStyle(node).direction),
        ).toBe('rtl')
        const toolbar = sample.getByRole('toolbar', {
          name: 'Markdown formatting',
        })
        const bold = toolbar.getByRole('button', { name: 'Bold', exact: true })
        await bold.focus()
        await bold.press('ArrowLeft')
        await expect(
          toolbar.getByRole('button', { name: 'Italic', exact: true }),
        ).toBeFocused()
        assert.deepEqual(requests, [])
        assert.deepEqual(await page.evaluate(() => window.editorFindings), [])

        const shots = process.env.BENCH_MARKDOWN_EDITOR_SCREENSHOTS
        if (!shots) return
        for (const [preset, scheme] of [
          ['default', 1],
          ['vanilla', 1],
          ['laser', 2],
          ['clean', 1],
        ]) {
          for (const [layout, width] of [
            ['desktop', 1280],
            ['phone', 390],
          ]) {
            await page.setViewportSize({ width, height: 900 })
            await loadPage(
              page,
              `${editorUrl}&preset=${preset}&scheme=${scheme}&viewport=${layout}`,
              { ready: () => sampleBody.waitFor() },
            )
            await expect(sampleBody).toHaveAttribute('contenteditable', 'true')
            const image = sampleBody.getByRole('img', {
              name: 'A drawing of a cat',
            })
            await image.scrollIntoViewIfNeeded()
            await expect
              .poll(() => image.evaluate((node) => node.naturalWidth))
              .toBeGreaterThan(0)
            const file = `markdown-editor-${preset}-${layout}.png`
            await sample.screenshot({
              path: await artifactPath(file, join(shots, file)),
            })
            if (preset === 'default' && layout === 'desktop') {
              await sample
                .getByRole('button', { name: 'Markdown', exact: true })
                .click()
              const source = 'markdown-editor-sketchy-textarea.png'
              await sample.screenshot({
                path: await artifactPath(source, join(shots, source)),
              })
            }
            assert.deepEqual(
              await page.evaluate(() => window.editorFindings),
              [],
            )
          }
        }
      }),
  )
  await record('gallery: markdown editor image uploads', () =>
    reviewPage(async (page) => {
      const checkDiagnostics = await uploadDiagnostics(page)
      const sample = page.getByRole('region', {
        name: 'Markdown editing sample',
      })
      const rich = sample.locator('.ProseMirror')
      const value = sample.locator('[name="release-draft"]')
      const toolbar = sample.getByRole('toolbar')
      const attachments = sample.getByRole('group', { name: 'Release images' })
      await loadPage(page, `${url}?gallery=markdown-editor`, {
        ready: () => rich.waitFor(),
      })
      await rich.press('Control+Home')
      const original = await value.inputValue()
      await page.keyboard.insertText('Draft ')
      await expect(value).not.toHaveValue(original)
      const edited = await value.inputValue()
      await rich.press('Control+Home')
      await transferImages(rich, 'paste', ['pasted.png'])
      await expect(
        rich.locator('[data-slot="markdown-image-anchor"]'),
      ).toHaveText('pasted.png')
      await expect(value).toHaveValue(/\[pasted\.png\]\(#wfe-upload-/)
      const pasted = rich.getByRole('img', { name: 'pasted.png' })
      await expect(pasted).toBeVisible()
      await expect
        .poll(() => pasted.evaluate((node) => node.naturalWidth))
        .toBeGreaterThan(0)
      const richResult = await value.inputValue()
      await rich.press('Control+z')
      await expect(value).toHaveValue(edited)
      await rich.press('Control+z')
      await expect(value).toHaveValue(original)
      await rich.press('Control+Shift+z')
      await expect(value).toHaveValue(edited)
      await rich.press('Control+Shift+z')
      await expect(value).toHaveValue(richResult)

      await sample
        .getByRole('button', { name: 'Markdown', exact: true })
        .click()
      const source = sample.locator('textarea')
      await source.press('Control+Home')
      await transferImages(source, 'dragover', ['dropped.png'])
      await expect(
        sample.locator('[data-slot="file-input-root"]'),
      ).toHaveAttribute('data-dragging', '')
      await transferImages(source, 'drop', ['dropped.png'])
      await expect(value).toHaveValue(
        /!\[dropped\.png\]\(<\/issue-attachments\//,
      )
      await expect(value).toHaveValue(/^## /m)
      const sourceResult = await value.inputValue()
      await source.press('Control+z')
      await expect(value).toHaveValue(richResult)
      await source.press('Control+Shift+z')
      await expect(value).toHaveValue(sourceResult)
      await expect(
        sample.locator('[data-slot="file-input-root"]'),
      ).not.toHaveAttribute('data-dragging', '')

      await sample.getByText('Fail image uploads', { exact: true }).click()
      const pick = page.waitForEvent('filechooser')
      await toolbar
        .getByRole('button', { name: 'Add images', exact: true })
        .click()
      await (await pick).setFiles(png('chosen.png'))
      const failed = sample.locator('[data-slot="markdown-image-upload"]')
      await expect(failed).toContainText('The simulated upload failed.')
      await expect(value).not.toHaveValue(/!\[chosen\.png\]|(?:blob|data):/)
      await sample.getByText('Fail image uploads', { exact: true }).click()
      await failed.getByRole('button', { name: 'Retry', exact: true }).click()
      await expect(value).toHaveValue(
        /!\[chosen\.png\]\(<\/issue-attachments\//,
      )
      await expect(attachments.locator('[data-state="done"]')).toHaveCount(3)
      const compact = page.getByRole('region', { name: 'Compact comment form' })
      await expect(
        compact.getByRole('button', { name: 'Add images' }),
      ).toHaveCount(0)
      await uploadScreenshot(sample, 'markdown-editor-uploads.png')
      await checkDiagnostics()
    }),
  )

  await record('gallery: issue tracker Markdown uploads', () =>
    reviewPage(async (page) => {
      const checkDiagnostics = await uploadDiagnostics(page)
      await page.setViewportSize({ width: 390, height: 844 })
      await loadPage(page, `${url}?gallery=blocks-issue-tracker&viewport=phone`)
      const ticket = page.getByRole('button', {
        name: 'Open TKT-1150',
        exact: true,
      })
      await ticket.click()
      const sheet = page.getByRole('dialog', {
        name: 'Invoice export stops before download',
      })
      await sheet
        .getByRole('heading', { name: 'Description', exact: true })
        .locator('..')
        .getByRole('button', { name: 'Edit description', exact: true })
        .click()
      const description = sheet.getByRole('textbox', {
        name: 'Description',
        exact: true,
      })
      await expect(description).toHaveAttribute('contenteditable', 'true')
      await description.press('Control+End')
      await page.keyboard.type(' now')
      await sheet
        .getByRole('button', { name: 'Save description', exact: true })
        .click()
      const task = sheet.getByRole('checkbox', {
        name: 'Review the report now',
        exact: true,
      })
      await task.press('Space')
      await expect(task).toBeChecked()

      await sheet
        .getByRole('button', { name: 'Write a comment', exact: true })
        .click()
      const reply = sheet.getByRole('textbox', {
        name: 'Public reply',
        exact: true,
      })
      await expect(reply).toHaveAttribute('contenteditable', 'true')
      await sheet.getByRole('button', { name: 'Markdown', exact: true }).click()
      await reply.fill('**Attached** ')
      await transferImages(reply, 'paste', ['issue-image.png'])
      const send = sheet.getByRole('button', {
        name: 'Send reply',
        exact: true,
      })
      await expect(send).toBeDisabled()
      await expect(send).toBeEnabled()
      await send.click()
      await expect(
        sheet.locator('.ui-activity-list strong', { hasText: 'Attached' }),
      ).toBeVisible()
      await expect(
        sheet.getByRole('img', { name: 'issue-image.png', exact: true }),
      ).toBeVisible()

      await sheet
        .getByRole('button', { name: 'Edit description', exact: true })
        .click()
      await expect(description).toHaveAttribute('contenteditable', 'true')
      await description.press('Control+Home')
      await transferImages(description, 'paste', ['kept.png'])
      await sheet
        .getByRole('button', { name: 'Close ticket detail', exact: true })
        .click()
      const alert = page.getByRole('alertdialog', { name: 'Leave this draft?' })
      await expect(alert).toBeVisible()
      await alert
        .getByRole('button', { name: 'Leave draft', exact: true })
        .click()
      await expect(sheet).toHaveCount(0)
      await expect(ticket).toBeFocused()
      await ticket.click()
      await sheet.getByRole('tab', { name: 'Attachments', exact: true }).click()
      const list = sheet.getByRole('group', {
        name: 'Issue images',
        exact: true,
      })
      await expect(list.locator('[data-state="done"]')).toHaveCount(2)
      await expect(list).toContainText('kept.png')
      // Sketchy decorates the outside of the control frame. Check the rows
      // and the panel that contains the full frame.
      const containment = await list.evaluate((node) => {
        const rows = node.querySelector('ul')
        const panel = node.closest('[role="tabpanel"]')
        return {
          rows: Boolean(rows && rows.scrollWidth <= rows.clientWidth),
          panel: Boolean(panel && panel.scrollWidth <= panel.clientWidth),
        }
      })
      expect(containment).toEqual({ rows: true, panel: true })
      await uploadScreenshot(sheet, 'issue-tracker-phone.png')
      await checkDiagnostics()
    }),
  )
}

const pixel =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2YVsAAAAASUVORK5CYII='

const png = (name) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(pixel, 'base64'),
})

async function transferImages(target, type, names) {
  await target.evaluate(
    (node, { type, names, pixel }) => {
      const data = new DataTransfer()
      for (const name of names) {
        const bytes = Uint8Array.from(atob(pixel), (character) =>
          character.charCodeAt(0),
        )
        data.items.add(new File([bytes], name, { type: 'image/png' }))
      }
      const options = { bubbles: true, cancelable: true }
      node.dispatchEvent(
        type === 'paste'
          ? new ClipboardEvent(type, { ...options, clipboardData: data })
          : new DragEvent(type, { ...options, dataTransfer: data }),
      )
    },
    { type, names, pixel },
  )
}

async function uploadDiagnostics(page) {
  const findings = []
  page.on('console', (message) => {
    if (['warning', 'error'].includes(message.type()))
      findings.push(message.text())
  })
  page.on('pageerror', (error) => findings.push(error.message))
  await page.addInitScript(() => {
    window.markdownUploadFindings = []
    window.reportSmokeSolidDiagnostic = ({
      code,
      message,
      severity,
      ownerPath,
    }) =>
      window.markdownUploadFindings.push({ code, message, severity, ownerPath })
    window.addEventListener(
      'error',
      (event) => {
        window.markdownUploadFindings.push(
          event.message ?? event.target?.outerHTML,
        )
      },
      true,
    )
  })
  return async () => {
    expect(await page.evaluate(() => window.componentDiagnosticsActive)).toBe(
      expectSolidDiagnostics,
    )
    assert.deepEqual(
      await page.evaluate(() => window.markdownUploadFindings),
      [],
    )
    assert.deepEqual(findings, [])
  }
}

async function uploadScreenshot(target, name) {
  const folder = process.env.BENCH_MARKDOWN_UPLOAD_SCREENSHOTS
  if (folder)
    await target.screenshot({
      path: await artifactPath(name, join(folder, name)),
    })
}
