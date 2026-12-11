import { reviewPresetSchemes } from '../../shared/appearance/theme-preset-cases.ts'
import { loadPage } from '../../shared/browser/runner.mjs'
import { reviewDiagram } from '../../shared/diagrams/review.mjs'
export async function diagramCases({ url, record, reviewPage }) {
  for (const kind of ['workflow', 'erd'])
    for (const { preset, scheme } of reviewPresetSchemes)
      await record(`gallery: diagram ${kind} ${preset} ${scheme}`, () =>
        reviewPage(async (page) => {
          await page.setViewportSize({
            width: scheme === 2 ? 390 : 1280,
            height: 1000,
          })
          await loadPage(
            page,
            `${url}?gallery=${kind}&preset=${preset}&scheme=${scheme}`,
          )
          await reviewDiagram(page, kind)
        }),
      )
}
