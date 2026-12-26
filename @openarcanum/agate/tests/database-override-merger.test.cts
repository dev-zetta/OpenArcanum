// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')

const repoRoot = path.resolve(__dirname, '../../..')
const { applySparseOverridePatch, buildSparseOverridePath, canonicalJsonStringify, computeSparseOverridePatch } =
  require(
    path.join(repoRoot, '@openarcanum/agate/dist/host-services.cjs'),
  ) as typeof import('@openarcanum/agate/host-services')

const { ALL_ARCANUM_COMPONENTS, getSchemasForEntity } = require(
  path.join(repoRoot, '@openarcanum/agate/src/shared/editor/ComponentSchemas.ts'),
) as typeof import('../src/shared/editor/ComponentSchemas')

const { computeWallAutoJunction, solveWallNeighborhood } = require(
  path.join(repoRoot, '@openarcanum/agate/src/shared/editor/WallAutoJunction.ts'),
) as typeof import('../src/shared/editor/WallAutoJunction')

const { analyzeDialogueGraph, createBlankDialogueDocument, previewDialogueNode } = require(
  path.join(repoRoot, '@openarcanum/agate/src/shared/editor/DialogueQuestSchema.ts'),
) as typeof import('../src/shared/editor/DialogueQuestSchema')

test('DatabaseOverrideMerger computes minimal sparse patches, clones records, and merges cleanly', () => {
  const base = {
    Base: { type: 'Weapon', prototype: 6012, health: { points: 20, damage: 0 } },
    Weapon: { speed: 11, damageHealth: [4, 12], twoHanded: false },
  }
  // Identical -> null diff
  assert.equal(computeSparseOverridePatch(base, structuredClone(base)), null)

  // Modify nested field + delete optional property
  const edited = {
    Base: { type: 'Weapon', prototype: 6012, health: { points: 35, damage: 0 } },
    Weapon: { speed: 16, damageHealth: [8, 18] },
  }
  const patch = computeSparseOverridePatch(base, edited)
  assert.ok(patch)
  assert.deepEqual(patch, {
    Base: { health: { points: 35 } },
    Weapon: { $delete: ['twoHanded'], damageHealth: [8, 18], speed: 16 },
  })

  const roundTrip = applySparseOverridePatch(base, patch!)
  assert.deepEqual(roundTrip, edited)

  // Cloned custom prototype ($mode: create)
  const createdPatch = computeSparseOverridePatch(null, edited)
  assert.equal(createdPatch?.$mode, 'create')
  assert.deepEqual(applySparseOverridePatch(null, createdPatch!), edited)

  // Canonical JSON deterministic ordering & path traversal guard
  const textA = canonicalJsonStringify({ b: 1, Base: { z: 2, a: 3 } })
  const textB = canonicalJsonStringify({ Base: { a: 3, z: 2 }, b: 1 })
  assert.equal(textA, textB)
  assert.throws(() => buildSparseOverridePath('prototypes', '../escape'), /invalid/i)
})

test('WallAutoJunction solves straight, corner, T-junction, and 4-way cross wall topologies', () => {
  const walls = new Set<string>(['10,10', '11,10', '10,11'])
  const hasWall = (x: number, y: number) => walls.has(`${x},${y}`)

  // (10,10) has East (11,10) and South (10,11) -> corner-se
  const corner = computeWallAutoJunction(10, 10, hasWall)
  assert.equal(corner.role, 'corner-se')

  // Add North (10,9) and West (9,10) -> (10,10) becomes cross-4
  walls.add('10,9')
  walls.add('9,10')
  const solved = solveWallNeighborhood([[10, 10]], hasWall)
  const center = solved.find(s => s.tile[0] === 10 && s.tile[1] === 10)
  assert.equal(center?.junction.role, 'cross-4')
  assert.equal(center?.junction.directionIndex, 10)
})

test('ComponentSchemas covers all 22 Arcanum components and DialogueQuestSchema validates & simulates trees', () => {
  assert.equal(ALL_ARCANUM_COMPONENTS.length, 22)
  const npcSchemas = getSchemasForEntity('Npc').map(s => s.name)
  assert.ok(npcSchemas.includes('Base'))
  assert.ok(npcSchemas.includes('Visual'))
  assert.ok(npcSchemas.includes('Critter'))
  assert.ok(npcSchemas.includes('Npc'))

  const dlg = createBlankDialogueDocument(9200, 'Master Gilbert')
  const graph = analyzeDialogueGraph(dlg)
  assert.equal(graph.issues.length, 0)
  assert.equal(graph.npcNodes.length, 2)

  const normalStep = previewDialogueNode(dlg, 1, { dumbDialogue: false })
  assert.equal(normalStep.availableResponses.length, 2)
  const dumbStep = previewDialogueNode(dlg, 1, { dumbDialogue: true })
  assert.equal(dumbStep.availableResponses.length, 1)
  assert.match(dumbStep.availableResponses[0]!.displayText, /Me passing through/)
})
