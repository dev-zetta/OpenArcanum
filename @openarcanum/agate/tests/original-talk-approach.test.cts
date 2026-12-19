// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Range from '../dist-types/server/dialogue/OriginalDialogueRange'
import type * as Near from '../dist-types/server/authority/OriginalFollowerNear'
import type { OriginalNearTraversal } from '../dist-types/server/authority/OriginalFollowerPolicy'
import type { Position } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let range: typeof Range, near: typeof Near
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export * as range from './server/dialogue/OriginalDialogueRange.ts'; export * as near from './server/authority/OriginalFollowerNear.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-talk-approach.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  ;({ range, near } = compiled.exports)
})
const clear = (): OriginalNearTraversal => ({ targetBlocked: false, cost: 0, blockerPresent: false, blockerType: -1 })

test('Talk approach uses inclusive tile Near1 and lazily skips the probe outside that child range', () => {
  let calls = 0
  const probe = () => {
    calls++
    return clear()
  }
  for (const target of [
    [10, 10],
    [9, 9],
    [10, 9],
    [11, 9],
    [11, 10],
    [11, 11],
    [10, 11],
    [9, 11],
    [9, 10],
  ] as const) {
    assert.equal(range.originalTalkApproachInRange([10, 10], target, probe), true)
  }
  assert.equal(calls, 9)
  for (const target of [
    [12, 10],
    [10, 12],
    [14, 14],
  ] as const)
    assert.equal(range.originalTalkApproachInRange([10, 10], target, probe), false)
  assert.equal(calls, 9)
  assert.equal(
    range.originalTalkInRange('Pc', [10, 10], [14, 14]),
    true,
    'Immediate Talk is a separate strict<5 predicate',
  )
})

test('Talk Near1 preserves native floor/first-Wall semantics rather than generic occupied-cell or LOS denial', () => {
  const check = (value: OriginalNearTraversal) => range.originalTalkApproachInRange([10, 10], [10, 9], () => value)
  assert.equal(check({ ...clear(), targetBlocked: true }), false)
  assert.equal(check({ ...clear(), blockerPresent: true, blockerType: 0 }), false)
  assert.equal(check({ ...clear(), cost: 1, blockerType: 0 }), false)
  for (const blockerType of [1, 2, 3, 15, 16])
    assert.equal(check({ ...clear(), cost: 50, blockerPresent: true, blockerType }), true)
  assert.equal(
    check({ ...clear(), blockerType: 0 }),
    true,
    'A Wall type without cost or blocker is not a native denial',
  )
})

function object(id: string, changes: Partial<Near.OriginalNearObject> = {}): Near.OriginalNearObject {
  return {
    id,
    type: 3,
    baseFlags: 0,
    spellFlags: 0,
    screenOffset: [0, 0],
    currentArtId: null,
    sceneryFlags: 0,
    ...changes,
  }
}
function kernelFixture() {
  const buckets = new Map<string, Near.OriginalNearObject[]>(),
    visits: Position[] = []
  const actor: Near.OriginalNearActor = {
    id: 'owned-pc',
    location: [10, 10],
    spellFlags: 0,
    canOpen: true,
    canJump: true,
  }
  const target = { id: 'owned-speaker', location: [9, 9] as Position }
  const services: Near.OriginalNearServices = {
    targetTileBlocked: () => false,
    inBounds: ([x, y]) => x >= 0 && y >= 0 && x < 64 && y < 64,
    objectsAt: point => {
      visits.push([...point])
      return buckets.get(point.join(',')) ?? []
    },
    portalPermission: () => 'allow',
  }
  const probe = () => near.probeOriginalFollowerNear(actor, target, [-1, -1], services)
  return { buckets, visits, actor, target, services, probe }
}

test('actual Near kernel keeps a first nonwall that masks a later diagonal Wall', () => {
  const f = kernelFixture()
  f.buckets.set('9,10', [object('first-scenery')])
  f.buckets.set('10,10', [object('later-wall', { type: 0, currentArtId: 0x10000000 | (1 << 11) })])
  const result = f.probe()
  assert.equal(result.blockerType, 3)
  assert.equal(
    range.originalTalkApproachInRange(f.actor.location, f.target.location, () => result),
    true,
  )
  assert.deepEqual(f.visits, [
    [10, 10],
    [9, 10],
  ])
  f.buckets.set('9,10', [])
  assert.equal(range.originalTalkApproachInRange(f.actor.location, f.target.location, f.probe), false)
})

test('native target-floor blocking prevents object enumeration and a full diagonal stays eligible without cardinal-only restriction', () => {
  const f = kernelFixture()
  f.services.targetTileBlocked = () => true
  assert.equal(range.originalTalkApproachInRange(f.actor.location, f.target.location, f.probe), false)
  assert.equal(f.visits.length, 0)
  f.services.targetTileBlocked = () => false
  assert.equal(range.originalTalkApproachInRange(f.actor.location, f.target.location, f.probe), true)
  assert.deepEqual(f.visits, [
    [10, 10],
    [9, 10],
    [9, 10],
    [9, 9],
    [10, 10],
    [10, 9],
    [10, 9],
    [9, 9],
  ])
})

test('malformed or faulting geometry and invalid coordinates cannot silently admit an approach', () => {
  for (const value of [
    null,
    undefined,
    {},
    { ...clear(), targetBlocked: 0 },
    { ...clear(), cost: -1 },
    { ...clear(), cost: 0.5 },
    { ...clear(), blockerPresent: 'yes' },
    { ...clear(), blockerType: 18 },
  ]) {
    assert.throws(
      () => range.originalTalkApproachInRange([10, 10], [9, 9], () => value as OriginalNearTraversal),
      range.OriginalDialogueRangeError,
    )
  }
  assert.throws(
    () =>
      range.originalTalkApproachInRange([10, 10], [9, 9], () => {
        throw Error('Unsupported actual portal')
      }),
    /Unsupported actual portal/,
  )
  assert.throws(
    () => range.originalTalkApproachInRange([-1, 10], [9, 9], () => clear()),
    range.OriginalDialogueRangeError,
  )
})
