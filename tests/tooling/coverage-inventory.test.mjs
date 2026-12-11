import { test } from 'node:test'

import { fileURLToPath } from 'node:url'
import { assertCoverageInventory } from '../../scripts/coverage-inventory.mjs'
import { qualificationStages } from '../../scripts/qualify.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const stages = qualificationStages('/tmp/coverage-plan')
const optional = qualificationStages('/tmp/coverage-plan', { wamn: true })

test('every example entry point, type project, and documentation fence has a gate disposition', () => {
  assertCoverageInventory(root, stages, optional)
})
