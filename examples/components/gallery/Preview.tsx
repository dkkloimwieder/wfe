import { lazy, Loading, onCleanup, onSettled, untrack } from 'solid-js'
import { Dynamic } from '@solidjs/web'
import { InlineAlert } from '@wfe/components'
import { DefaultAppearance } from '../../shared/appearance/DefaultAppearance'
import { entryFor, galleryThemeOptions, isBlockApp } from './catalog'
import { useGalleryAppearance } from './galleryAppearance'
import type { GalleryAppearance } from './galleryAppearance'
import type { GalleryId, GalleryState } from './catalog'
import { blockViews } from './BlocksPreviews'
import type { ComponentPreviewId } from './ComponentPreviews'
import { preloadComponentView } from './LazyComponentPreviews'
import { UserBlockAppearance, UserViewSettings } from './BlocksUserState'
import {
  defaultPageBackground,
  PageBackgroundExample,
} from './PageBackgroundExample'
import type { PageBackgroundSettings } from './PageBackgroundExample'

const ComponentPreview = lazy(() =>
  import('./ComponentPreviews').then(({ ComponentPreview }) => ({
    default: ComponentPreview,
  })),
)

const fillExamples = new Set<GalleryId>([
  'column-controls',
  'dashboard-layout',
  'event-calendar',
  'week-scheduler',
  'gantt',
  'kanban',
  'task-board',
  'pagination',
  'subtables',
  'table',
  'spreadsheet',
  'table-load-more',
  'table-many-columns',
])

export function GalleryExample(props: {
  id: GalleryId
  state: GalleryState
  appearance: GalleryAppearance
  pageBackground?: PageBackgroundSettings
  onNavigate?: (id: GalleryId) => void
}) {
  // Gallery remounts this owner when its example ID changes.
  const entry = entryFor(untrack(() => props.id))
  const id = entry.id
  const unframed =
    entry.group === 'Blocks' ||
    fillExamples.has(id) ||
    id === 'entry' ||
    id === 'decoration-geometry' ||
    id === 'everything'
  if (id === 'page-background')
    return (
      <div class="gallery-preview" data-gallery-fill="">
        <PageBackgroundExample
          mode={props.appearance.mode()}
          settings={props.pageBackground ?? defaultPageBackground}
        />
      </div>
    )
  // Start the entry chunk before the shared preview loads its imports.
  preloadComponentView(id)
  const example = () => {
    if (isBlockApp(id))
      return (
        <Dynamic component={blockViews[id]} appearance={props.appearance} />
      )
    return Object.hasOwn(blockViews, id) ? (
      <Dynamic
        component={
          blockViews[
            id as Exclude<
              keyof typeof blockViews,
              'blocks-admin-app' | 'blocks-user-app'
            >
          ]
        }
      />
    ) : (
      <ComponentPreview
        id={id as ComponentPreviewId}
        state={props.state}
        preset={props.appearance.route().preset}
        mode={props.appearance.mode()}
        showCleanReview={['clean', 'clean-alt', 'clean-ui'].includes(
          props.appearance.route().preset,
        )}
        outlinedClean={['clean-alt', 'clean-ui'].includes(
          props.appearance.route().preset,
        )}
        onNavigate={props.onNavigate}
      />
    )
  }

  return (
    <div
      class="gallery-preview"
      data-gallery-fill={
        entry.group === 'Blocks' || fillExamples.has(id) ? '' : undefined
      }
      data-gallery-entry={id === 'entry' ? '' : undefined}
    >
      <div
        class={
          unframed
            ? 'gallery-example-unframed'
            : ['vanilla-alt', 'clean-alt', 'clean-ui'].includes(
                  props.appearance.route().preset,
                )
              ? 'gallery-example-panel ui-card'
              : 'gallery-example-panel'
        }
        data-gallery-group={entry.group}
      >
        <Loading
          fallback={
            entry.group === 'Blocks' ? (
              <InlineAlert announce="polite" aria-label="Example loading">
                Loading example
              </InlineAlert>
            ) : (
              <p
                role="status"
                aria-label="Example loading"
                data-ui-text="system"
              >
                Loading example
              </p>
            )
          }
        >
          {id === 'blocks-user-preferences' || isBlockApp(id) ? (
            <UserBlockAppearance
              route={props.appearance.route}
              mode={props.appearance.mode}
              choice={props.appearance.choice}
              setChoice={props.appearance.setChoice}
            >
              {example()}
            </UserBlockAppearance>
          ) : (
            example()
          )}
        </Loading>
      </div>
    </div>
  )
}

export function GalleryPreview() {
  const appearance = useGalleryAppearance()
  const { route } = appearance
  // The standalone preview owns a fixed example ID for this document.
  const id = untrack(() => route().id)
  const oldTitle = document.title
  document.title = `${entryFor(id).label} · Component preview`
  onSettled(() => {
    if (!isBlockApp(id)) return
    const pop = () => appearance.setUrl(new URL(window.location.href))
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  })
  onCleanup(() => {
    document.title = oldTitle
  })
  return (
    <DefaultAppearance
      options={galleryThemeOptions(route())}
      preset={route().preset}
      mode={appearance.mode()}
    >
      <UserViewSettings>
        <GalleryExample id={id} state={route().state} appearance={appearance} />
      </UserViewSettings>
    </DefaultAppearance>
  )
}
