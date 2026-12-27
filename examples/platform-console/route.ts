import { appsOf } from './data'

export type Route = {
  env?: string
  project?: string
  page: string
  id?: string
}

/** Addresses follow organization, then environment, then project. */
export function parseRoute(path: string): Route {
  const missing = { page: 'not-found' }
  let parts: string[]
  try {
    parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return missing
  }
  if (parts.some((part) => part.includes('/'))) return missing
  const [area, env, next, project] = parts
  if (area !== 'environments' || !env)
    return parts.length > 1 ? missing : { page: area ?? 'overview' }
  const nested = next === 'projects' && project
  const offset = nested ? 4 : 2
  const page = parts[offset] ?? 'overview'
  const id = parts[offset + 1]
  const records = nested
    ? ['operations', 'releases', 'app-users', 'connections', 'logs', 'traces']
    : ['operations']
  if (parts.length > offset + 2 || (id && !records.includes(page)))
    return missing
  return { env, project: nested ? project : undefined, page, id }
}

/** The address of an environment, or of a project in an environment. */
export const placeHref = (
  scope: { env?: string; project?: string },
  page = 'overview',
  id?: string,
) =>
  [
    'environments',
    scope.env ?? '',
    ...(scope.project ? ['projects', scope.project] : []),
    ...(page === 'overview' ? [] : [page]),
    ...(id ? [id] : []),
  ]
    .map((part) => '/' + encodeURIComponent(part))
    .join('')

/** The application filter travels in the address of a project page. */
export const appQuery = (app?: string) =>
  app ? '?app=' + encodeURIComponent(app) : ''
export function appOf(route: Route, search: string) {
  const app = new URLSearchParams(search).get('app') ?? ''
  return appsOf(route.project).includes(app) ? app : undefined
}
