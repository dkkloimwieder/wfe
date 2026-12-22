import { loadCatalog, loadOperations } from './data'
export const [catalog, ops] = await Promise.all([
  loadCatalog(),
  loadOperations(),
])
