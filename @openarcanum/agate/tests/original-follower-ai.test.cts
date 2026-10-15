// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityMap, AuthorityEntity, AuthorityTile, Position } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Ai: any, Membership: any
before(async () => {
  const { build } = await import('esbuild'), root = path.resolve(__dirname, '../../..')
  const result = await build({ stdin: { contents: "export {default as Ai} from './server/authority/AuthorityAi'; export {default as Membership} from './server/authority/PartyMembership'; export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';",
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'original-follower-ai-tests.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, file: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename); ({ Ai, Membership } = compiled.exports)
})
const NPC = 'Owned/original-policy', OTHER = 'Owned/second-policy'
function flags() { const values = new Set<string>(); return { has: (name: string) => values.has(name), hasAny: (names: string[]) => names.some(name => values.has(name)),
  add: (name: string) => values.add(name), remove: (name: string) => values.delete(name) } }
/** Owned motion vectors exercise the native frame/crossing contract. These
 * are synthetic, not retail artwork or an assertion about Sogg's clip deltas. */
function locomotion() {
  const vectors = [[0, -8], [8, -4], [16, 0], [8, 4], [0, 8], [-8, 4], [-16, 0], [-8, -4]]
  const clip = (factor: number) => ({ rawFps: 17, motions: vectors.map(vector => Array.from({ length: 10 }, () => vector.map(value => value * factor))) })
  return { semantics: 'reviewed-ordinary-critter-v1', bodyType: 3, speed: 10, clips: { walk: clip(1), run: clip(2) } }
}
function fixture(at: Position = [10, 12], leaderAt: Position = [10, 10], two = false, motionProfile = locomotion(), spawnPose?: { stage?: unknown; offset?: unknown }) {
  const entities = new Map<string, AuthorityEntity>(), tiles = new Map<string, AuthorityTile>(), leaders = new Map<string, AuthorityEntity>()
  const map = { id: 'owned', width: 1, height: 1, entityManager: { entities }, getTile(x: number, y: number) {
    if (x < 0 || y < 0 || x >= 64 || y >= 64) return undefined
    const key = `${x},${y}`; if (!tiles.has(key)) tiles.set(key, { type: 'Ground' }); return tiles.get(key)!
  }, isTileBlocked(x: number, y: number) {
    if (!map.getTile(x, y)?.type || map.getTile(x, y)!.blocked) return true
    return [...entities.values()].some(entity => entity.map === map && entity.base.location.x === x && entity.base.location.y === y &&
      !entity.base.flags.hasAny(['Inventory', 'Destroyed', 'NoBlock']) && !(entity.scriptOff ?? entity.base.flags.has('Off')))
  }, pathFind: { findPath(from: any, to: any) {
    const result = [{ x: from.x, y: from.y }]; let x = from.x, y = from.y
    while (x !== to.x || y !== to.y) { x += Math.sign(to.x - x); y += Math.sign(to.y - y); result.push({ x, y }); if (result.length > 128) break }
    return result
  } } } as unknown as AuthorityMap
  function add(id: string, sourcePath: string, type: 'Pc' | 'Npc', point: Position) {
    const entity = { id, sourcePath, map, base: { type, prototype: 1, location: { x: point[0], y: point[1] }, flags: flags() }, ...(type === 'Npc' ? { npc: { flags: flags() } } : {}) } as unknown as AuthorityEntity
    entities.set(id, entity); const tile = map.getTile(...point)!; if (!tile[type]) tile[type] = {}; (tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  const pc = add('0', 'pc.json', 'Pc', leaderAt), npc = add('owned-guid', NPC, 'Npc', at), other = two ? add('second-guid', OTHER, 'Npc', [30, 12]) : null
  if (spawnPose && Object.hasOwn(spawnPose, 'stage')) (npc as any).visual = { getCurrent: () => ({ type: 'Critter', stage: spawnPose.stage }) }
  if (spawnPose && Object.hasOwn(spawnPose, 'offset')) (npc.base as any).offset = spawnPose.offset
  leaders.set('0', pc)
  const definitions = [npc, ...(other ? [other] : [])].map(entity => ({ objectId: entity.sourcePath, policy: 'original-follow-v1',
    home: [entity.base.location.x, entity.base.location.y], label: 'Owned original policy', commandRange: 32, stepGameMs: 800, thinkGameMs: 80,
    switchMargin: 0.1, minCommitGameMs: 80, locomotion: motionProfile }))
  const party = new Membership([{ id: '0', type: 'Pc' }, ...definitions.map(row => ({ id: row.objectId, type: 'Npc' }))])
  const near = { nearProbe: (_actor: AuthorityEntity, _leader: AuthorityEntity, _direction: Position, _location?: Position) => ({ targetBlocked: false, cost: 0, blockerPresent: false, blockerType: -1 }) }
  const ai = new Ai(map, null, leaders, undefined, undefined, new Map(), undefined, definitions, near)
  const services = new Map([['owned', ai]])
  function transition(operations: any[] = [], orders: any[] = [], relocations: any[] = []) {
    const member = party.prepareBatch(operations); assert.ok('candidate' in member)
    const prepared = Ai.prepareWorldFollowers(services, member.candidate, ai.snapshot().clockMs, relocations, orders)
    member.apply(); prepared.apply(); return { member, prepared }
  }
  transition(definitions.map(row => ({ kind: 'join', npcId: row.objectId, leaderId: '0', mode: 'force' })))
  return { ai, map, pc, npc, other, party, definitions, services, near, transition }
}
const source = (ai: any, id = NPC) => ai.snapshot().brains.find((row: any) => row.id === id).originalFollow
const point = (entity: AuthorityEntity) => [entity.base.location.x, entity.base.location.y]
function spread(f: ReturnType<typeof fixture>, id = NPC) { const entity = id === NPC ? f.npc : f.other!; (entity.npc as any).flags.add('AiSpreadOut'); return f.transition([], [{ id, kind: 'spread-out', leaderId: '0' }]) }
function advance(f: ReturnType<typeof fixture>, from: number, to: number, allowed = true) { for (let now = from; now <= to; now += 200) f.ai.tick(now, () => allowed, null) }
function movePc(f: ReturnType<typeof fixture>, next: Position) { const old = point(f.pc) as Position; delete (f.map.getTile(...old)!.Pc as Record<string, AuthorityEntity>)[f.pc.id]; f.pc.base.location.x = next[0]; f.pc.base.location.y = next[1]; const tile = f.map.getTile(...next)!; tile.Pc = { [f.pc.id]: f.pc } }

test('original FOLLOW acquisition is strictly above4/7, captures2/5, and never repels a nearby leader', () => {
  for (const spreadFlag of [false, true]) {
    const threshold = spreadFlag ? 7 : 4, f = fixture([10, 10 + threshold])
    if (spreadFlag) (f.npc.npc as any).flags.add('AiSpreadOut')
    f.ai.tick(0, () => true, null); assert.equal(source(f.ai).active, null)
    movePc(f, [10, 9]); f.ai.tick(200, () => true, null)
    assert.equal(source(f.ai).active.phase, 'initialize')
    f.ai.tick(400, () => true, null); assert.equal(source(f.ai).active.nearRange, spreadFlag ? 5 : 2)
    assert.equal(source(f.ai).active.requestedMode, 'run')
  }
  const f = fixture([10, 11]); advance(f, 0, 2000); assert.deepEqual(point(f.npc), [10, 11]); assert.equal(source(f.ai).active, null)
})

test('accepted SO survives dialogue gate, SC does not cancel it, and its initializer samples the live flag', () => {
  const f = fixture(); spread(f); const pending = source(f.ai).pending
  f.ai.cancel(NPC, 'conversation'); advance(f, 0, 1000, false)
  assert.deepEqual(source(f.ai).pending, pending); assert.deepEqual(point(f.npc), [10, 12])
  ;(f.npc.npc as any).flags.remove('AiSpreadOut')
  f.ai.tick(1200, () => true, null)
  assert.equal(source(f.ai).active.nearRange, 2); assert.equal(source(f.ai).active.phase, 'near-wait')
  ;(f.npc.npc as any).flags.add('AiSpreadOut')
  f.ai.tick(2000, () => true, null)
  assert.equal(source(f.ai).active.nearRange, 5); assert.equal(source(f.ai).active.phase, 'separate')
  assert.deepEqual(source(f.ai).active.target, [10, 16])
})

test('SO completes full separation ray6, keeps captured range through SC and ends its whole source goal', () => {
  const f = fixture(); spread(f); f.ai.tick(0, () => true, null); f.ai.tick(200, () => true, null)
  assert.deepEqual(source(f.ai).active.target, [10, 16]); assert.equal(source(f.ai).active.nearRange, 5)
  ;(f.npc.npc as any).flags.remove('AiSpreadOut')
  let sawDistance5 = false
  for (let now = 400; now <= 14000; now += 200) {
    f.ai.tick(now, () => true, null)
    if (f.npc.base.location.y === 15) { sawDistance5 = true; assert.ok(source(f.ai).active); assert.equal(source(f.ai).active.nearRange, 5) }
    if (source(f.ai).lastOutcome === 'completed') break
  }
  assert.ok(sawDistance5); assert.deepEqual(point(f.npc), [10, 16]); assert.equal(source(f.ai).active, null)
  assert.equal(source(f.ai).locomotion.mode, null); assert.deepEqual(source(f.ai).locomotion.screenOffset, [0, 0])
  assert.equal(f.ai.snapshots()[0].movement, null); assert.ok(f.ai.snapshots()[0].sourcePose)
})

test('native source movement crosses before center, carries phase, exposes exact pose and reserves actual next crossing', () => {
  const f = fixture(); spread(f); f.ai.tick(0, () => true, null)
  let crossing: any = null
  for (let now = 200; now <= 5000; now += 200) {
    f.ai.tick(now, () => true, null); const state = source(f.ai)
    if (state.locomotion.awaitingCenter) { crossing = state; break }
  }
  assert.ok(crossing); assert.equal(f.npc.base.location.y, 13); assert.ok(crossing.active.steering)
  assert.deepEqual(crossing.active.steering.from, [10, 12]); assert.deepEqual(crossing.active.steering.to, [10, 13])
  assert.notDeepEqual(crossing.locomotion.screenOffset, [0, 0]); assert.equal(f.ai.snapshots()[0].sourcePose.animation.mode, 'walk')
  const saved = f.ai.snapshot(), restored = f.ai.prepareRestore(saved, saved.clockMs, f.party.snapshot())
  restored.apply(); assert.deepEqual(f.ai.snapshot(), saved); restored.rollback(); assert.deepEqual(f.ai.snapshot(), saved)
  const bad = structuredClone(saved); bad.brains[0].originalFollow.locomotion.segmentTarget = [10, 14]
  assert.throws(() => f.ai.prepareRestore(bad, bad.clockMs, f.party.snapshot()), /locomotion\/path/)
})

test('one world transition composes independent SO requests, compatible reuse, cancellation and exact rollback', () => {
  const f = fixture([10, 12], [10, 10], true), before = f.ai.snapshot()
  for (const npc of [f.npc, f.other!]) (npc.npc as any).flags.add('AiSpreadOut')
  const first = f.transition([], [NPC, OTHER].map(id => ({ id, kind: 'spread-out', leaderId: '0' })))
  assert.equal(source(f.ai).pending.requestId, 1); assert.equal(source(f.ai, OTHER).pending.requestId, 1)
  first.prepared.rollback(); first.member.rollback(); assert.deepEqual(f.ai.snapshot(), before)
  spread(f); const pendingBeforeReuse = f.ai.snapshot()
  const again = f.transition([], [{ id: NPC, kind: 'spread-out', leaderId: '0' }])
  assert.equal(source(f.ai).lastOutcome, 'reused'); assert.equal(source(f.ai).pending.requestId, 1)
  again.prepared.rollback(); again.member.rollback(); assert.deepEqual(f.ai.snapshot(), pendingBeforeReuse)
   f.ai.tick(200, () => true, null)
  const waited = f.transition([{ kind: 'wait', npcId: NPC, facts: { nowGameMs: 200, npcWaitIndex: 1, leaderExtraordinaryCharisma: false, persuasionTraining: 0, mindControlled: false } }], [{ id: NPC, kind: 'spread-out', leaderId: '0' }])
  assert.equal(source(f.ai).active, null); assert.equal(source(f.ai).pending, null); assert.equal(source(f.ai).locomotion.mode, null)
  assert.equal((f.npc.npc as any).flags.has('AiSpreadOut'), true); waited.prepared.rollback(); waited.member.rollback()
})

test('v6 rejects malformed source scheduling, native phase, binding and path without modifying current brains', () => {
  const f = fixture(); spread(f); f.ai.tick(200, () => true, null); const before = f.ai.snapshot()
  assert.equal(before.version, 6)
  const mutations = [(state: any) => { state.version = 5 }, (state: any) => { delete state.brains[0].originalFollow.locomotion },
    (state: any) => { state.brains[0].originalFollow.locomotion.frame = 100 }, (state: any) => { state.brains[0].originalFollow.active.leaderId = 'wrong' },
    (state: any) => { state.brains[0].originalFollow.active.path[1] = [60, 60] }, (state: any) => { state.brains[0].originalFollow.active.target[0]++ }]
  for (const mutate of mutations) { const value = structuredClone(before); mutate(value); assert.throws(() => f.ai.prepareRestore(value, value.clockMs, f.party.snapshot())); assert.deepEqual(f.ai.snapshot(), before) }
})

test('acquired ordinary FOLLOW finishes its child at captured2/5, holds Run during the path and then stays still', () => {
  for (const spreadFlag of [false, true]) {
    const f = fixture([10, 20]); if (spreadFlag) (f.npc.npc as any).flags.add('AiSpreadOut')
    let moving = false, probes = 0
    f.near.nearProbe = () => { probes++; return { targetBlocked: false, cost: 0, blockerPresent: false, blockerType: -1 } }
    for (let now = 0; now <= 20000; now += 200) {
      f.ai.tick(now, () => true, null)
      if (source(f.ai).locomotion.mode) { moving = true; assert.equal(source(f.ai).locomotion.mode, 'run'); assert.equal(probes, 0) }
      if (source(f.ai).lastOutcome === 'completed') break
    }
    assert.ok(moving); assert.equal(probes, 1); assert.equal(source(f.ai).active, null)
    assert.equal(Math.max(Math.abs(f.npc.base.location.x - 10), Math.abs(f.npc.base.location.y - 10)), spreadFlag ? 5 : 2)
    const stopped = point(f.npc); movePc(f, [stopped[0], stopped[1] - 1]); advance(f, f.ai.snapshot().clockMs + 200, f.ai.snapshot().clockMs + 3000)
    assert.deepEqual(point(f.npc), stopped)
  }
})

test('native next-frame reservations yield to collision without accepting motion, and source offset getter returns a copy', () => {
  const f = fixture(); spread(f); f.ai.tick(0, () => true, null); f.ai.tick(200, () => true, null); f.ai.tick(600, () => true, null)
  assert.equal(source(f.ai).locomotion.frame, 2); assert.equal(f.ai.isReserved([10, 13]), true)
  assert.equal(f.ai.isReserved([10, 13], NPC), false); assert.equal(f.ai.isReserved([10, 13], undefined, new Set([NPC])), false)
  const offset = f.ai.originalScreenOffset(NPC); offset[0] = 999; assert.notEqual(f.ai.originalScreenOffset(NPC)[0], 999)
  const before = source(f.ai).locomotion
  f.map.getTile(10, 13)!.blocked = true; f.ai.tick(1000, () => true, null)
  assert.deepEqual(point(f.npc), [10, 12]); assert.equal(source(f.ai).locomotion.frame, before.frame)
  assert.deepEqual(source(f.ai).locomotion.screenOffset, before.screenOffset)
  f.map.getTile(10, 13)!.blocked = false; f.ai.tick(1400, () => true, null); assert.deepEqual(point(f.npc), [10, 13])
})

test('Near callback Off, dialogue gate or superseding party transaction wins before any source placement', () => {
  for (const action of ['off', 'gate', 'wait']) {
    const f = fixture([10, 12]), originalTile = f.map.getTile(10, 12)!.Npc, beforeLocation = point(f.npc)
    let allowed = true; spread(f)
    f.near.nearProbe = () => {
      if (action === 'off') (f.npc.base.flags as unknown as ReturnType<typeof flags>).add('Off')
      if (action === 'gate') allowed = false
      if (action === 'wait') f.transition([{ kind: 'wait', npcId: NPC, facts: { nowGameMs: 200, npcWaitIndex: 1, leaderExtraordinaryCharisma: false, persuasionTraining: 0, mindControlled: false } }])
      return { targetBlocked: false, cost: 0, blockerPresent: false, blockerType: -1 }
    }
    // SC before dispatch selects Near rather than separation, while retaining
    // the accepted SO request. The callback itself then commits an authority gate.
    ;(f.npc.npc as any).flags.remove('AiSpreadOut'); f.ai.tick(200, () => allowed, null)
    assert.deepEqual(point(f.npc), beforeLocation); assert.strictEqual(f.map.getTile(10, 12)!.Npc, originalTile)
    assert.equal(f.ai.diagnostics()[0].fault, null); assert.equal(source(f.ai).locomotion.mode, null)
    if (action === 'gate') assert.ok(source(f.ai).pending); else assert.equal(source(f.ai).pending, null)
  }
})

test('original source SO plus final relocation discards the one-shot task while preserving its persistent flag', () => {
  const f = fixture(), old = f.ai.snapshot(), member = f.party.snapshot()
  ;(f.npc.npc as any).flags.add('AiSpreadOut')
  const prepared = Ai.prepareWorldFollowers(f.services, member, 0, [{ id: NPC, mapId: 'owned', location: [20, 20] }], [{ id: NPC, kind: 'spread-out', leaderId: '0' }])
  assert.deepEqual(f.ai.snapshot(), old)
  const sourceTile = f.map.getTile(10, 12)!, targetTile = f.map.getTile(20, 20)!, oldBucket = sourceTile.Npc, oldTarget = targetTile.Npc
  sourceTile.Npc = {}; targetTile.Npc = { [f.npc.id]: f.npc }; f.npc.base.location.x = 20; f.npc.base.location.y = 20
  prepared.apply(); assert.equal(source(f.ai).pending, null); assert.equal(source(f.ai).active, null); assert.equal(source(f.ai).lastOutcome, 'cancelled')
  assert.equal((f.npc.npc as any).flags.has('AiSpreadOut'), true)
  prepared.rollback(); sourceTile.Npc = oldBucket; if (oldTarget === undefined) delete targetTile.Npc; else targetTile.Npc = oldTarget
  f.npc.base.location.x = 10; f.npc.base.location.y = 12; assert.deepEqual(f.ai.snapshot(), old)
})

test('partial diagonal source crossings retain the full steering target and survive a mid-edge checkpoint', () => {
  const profile = locomotion()
  profile.clips.walk.motions[4] = [[0, 0], [7, 7], [7, 7], [-7, 7], [-7, 7], [0, 8], [0, 8], [0, 0], [0, 0], [0, 0]]
  const f = fixture([11, 11], [10, 10], false, profile); spread(f); f.ai.tick(0, () => true, null); f.ai.tick(200, () => true, null); f.ai.tick(600, () => true, null)
  assert.deepEqual(point(f.npc), [12, 11]); assert.deepEqual(source(f.ai).active.steering.to, [12, 12]); assert.equal(source(f.ai).locomotion.awaitingCenter, true)
  const saved = f.ai.snapshot(), prepared = f.ai.prepareRestore(saved, saved.clockMs, f.party.snapshot())
  prepared.apply(); assert.deepEqual(f.ai.snapshot(), saved); prepared.rollback()
  f.ai.tick(1000, () => true, null); assert.deepEqual(point(f.npc), [12, 11]); assert.equal(source(f.ai).locomotion.awaitingCenter, false)
  assert.deepEqual(source(f.ai).active.steering.to, [12, 12])
  f.ai.tick(1400, () => true, null); assert.deepEqual(point(f.npc), [12, 12]); assert.equal(source(f.ai).active.pathIndex, 0)
  f.ai.tick(1800, () => true, null); f.ai.tick(2200, () => true, null); assert.equal(source(f.ai).active.pathIndex, 1); assert.equal(source(f.ai).active.steering, null)
})

test('initial native pose preserves exact imported ART facing and signed source offset; malformed present fields reject', () => {
  const f = fixture([10, 12], [10, 10], false, locomotion(), { stage: 'NorthEast', offset: { x: -7, y: 3 } })
  assert.deepEqual(source(f.ai).locomotion, { version: 1, mode: null, direction: 1, frame: 0, dueGameMs: null, screenOffset: [-7, 3], awaitingCenter: false, segmentTarget: null })
  assert.deepEqual(f.ai.snapshots()[0].sourcePose, { direction: 1, screenOffset: [-7, 3], animation: null })
  for (const stage of ['Unknown', undefined, null, 1]) assert.throws(() => fixture([10, 12], [10, 10], false, locomotion(), { stage }), /initial ART direction/)
  for (const offset of [{ x: 0.5, y: 0 }, { x: 0, y: NaN }, { x: 2147483648, y: 0 }, null, {}]) {
    assert.throws(() => fixture([10, 12], [10, 10], false, locomotion(), { stage: 'NorthEast', offset }), /initial screen offset/)
  }
})
