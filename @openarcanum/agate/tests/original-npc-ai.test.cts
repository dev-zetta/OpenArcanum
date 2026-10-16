// SPDX-License-Identifier: GPL-3.0-or-later
import type OriginalNpcAiType from '../dist-types/server/authority/OriginalNpcAi'
import type { OriginalNpcAiContext, OriginalNpcAiHost, OriginalNpcAiLifecycle } from '../dist-types/server/authority/OriginalNpcAi'
import type ScriptEngineType from '../dist-types/shared/scripting/ScriptEngine'
import type { ScriptDefinition, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'), Module = require('node:module') as typeof import('node:module')
let api: { OriginalNpcAi: typeof OriginalNpcAiType; ScriptEngine: typeof ScriptEngineType }
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const output = await build({ stdin: { contents: "export {default as OriginalNpcAi} from './server/authority/OriginalNpcAi'; export {default as ScriptEngine} from './shared/scripting/ScriptEngine';",
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-original-npc-ai.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false })
  const compiled = new Module(__filename + '.bundle.cjs', module); compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename); api = compiled.exports
})
const definition = { contentIdentity: 'a'.repeat(64), objectId: 'Owned/Sector/0/0/Npc/generated-owned.json', sourceId: 'Owned/Sector/0/0/Npc/owned-seed.json', profile: 'source-gaylin79-330-66' as const }
type MutableLifecycle = { -readonly [Key in keyof OriginalNpcAiLifecycle]: OriginalNpcAiLifecycle[Key] }
const awake = (): MutableLifecycle => ({ dead: false, turnBased: false, off: false, dontDraw: false, stoned: false, unconscious: false, dialogue: false, busy: false, sleeping: false })
function fixture(initialFlags = 0x700042) {
  const kernel = new api.OriginalNpcAi(definition, { clockGameMs: 0, nextDueGameMs: 250 })
  const events: string[] = [], draws: [number, number][] = [], values: number[] = []
  let flags = initialFlags, discarded = 0, lifecycle = awake(), defaultAction = true, fault = '', publishFault = false
  let heartbeat: (() => void) | undefined
  const context = (change: Partial<OriginalNpcAiContext> = {}): OriginalNpcAiContext => ({ clockGameMs: 250, hour: 15, nearestDistance: 0, sameMap: true,
    regionPolicy: 'server-loaded-region-v1', npcFlags: flags, lifecycle: structuredClone(lifecycle), ...change })
  const proof = (name: string) => { events.push(name); if (fault === name) throw new Error(`unreviewed ${name}`) }
  const host: OriginalNpcAiHost & { assertStandpoint(): void } = {
    assertCurrent() {},
    assertFarIdle() { proof('far') },
    heartbeat() { proof('heartbeat'); heartbeat?.(); return defaultAction },
    readRuntime() { proof('runtime'); return { npcFlags: flags, lifecycle: structuredClone(lifecycle) } },
    assertCheckWieldUnchanged(mode) { proof(`wield:${mode}`) }, assertHealthyNoFollowers() { proof('health') }, assertPeacefulTargets() { proof('peaceful') },
    assertStandpoint() { proof('standpoint') }, assertNoBed() { proof('bed') }, assertNoAutoAnimates() { proof('auto') }, assertNoOverlap() { proof('overlap') }, assertNoPickup() { proof('pickup') },
    random(min, max) { draws.push([min, max]); events.push(`random:${max}`); return values.shift() ?? max },
    prepareNpcFlags(before, after) {
      proof('flags'); assert.equal(before, flags); let applied = false
      return { apply() { assert.equal(flags, before); flags = after; applied = true }, preflightRollback() { assert.equal(flags, applied ? after : before) },
        rollback() { if (applied) { assert.equal(flags, after); flags = before; applied = false } }, discard() { discarded++ },
        publish() { proof('publish'); if (publishFault) throw new Error('observer failed') } }
    },
  }
  return { kernel, host, context, events, draws, values, get flags() { return flags }, set flags(value) { flags = value },
    get discarded() { return discarded }, get lifecycle() { return lifecycle }, set lifecycle(value) { lifecycle = value },
    set heartbeat(value: (() => void) | undefined) { heartbeat = value }, set defaultAction(value: boolean) { defaultAction = value },
    set fault(value: string) { fault = value }, set publishFault(value: boolean) { publishFault = value } }
}
test('native first deadline does no work early; near callback clears equipment flags then records same-tile bed attempt', () => {
  const f = fixture(0x7000c2), initial = f.kernel.snapshot()
  assert.equal(f.kernel.prepare(f.context({ clockGameMs: 249 }), f.host), null); assert.deepEqual(f.events, [])
  const prepared = f.kernel.prepare(f.context(), f.host)!
  assert.equal(Reflect.get(prepared, 'schedulingOnly'), false)
  assert.deepEqual(f.kernel.snapshot(), initial); assert.equal(f.flags, 0x7000c2)
  assert.deepEqual(f.events, ['heartbeat', 'runtime', 'wield:all', 'health', 'peaceful', 'standpoint', 'bed', 'auto', 'overlap', 'random:100', 'flags'])
  assert.deepEqual(f.draws, [[1, 100]], 'param0 has no first-heartbeat jitter draw')
  prepared.apply(); assert.equal(f.flags, 0x700202); assert.equal(f.kernel.snapshot().nextDueGameMs, 500); assert.equal(f.kernel.snapshot().callbacks, 1)
  prepared.preflightRollback!(); prepared.rollback(); assert.deepEqual(f.kernel.snapshot(), initial); assert.equal(f.flags, 0x7000c2); assert.equal(f.discarded, 1)
})
test('native distance30 is near; farther/no-player loaded regions reschedule without maintenance or RNG', () => {
  for (const distance of [30, 31, null] as const) {
    const f = fixture(), tx = f.kernel.prepare(f.context({ nearestDistance: distance }), f.host)!
    tx.apply(); assert.equal(tx.state.nextDueGameMs, 5250)
    assert.equal(Reflect.get(tx, 'schedulingOnly'), distance !== 30)
    assert.equal(Reflect.set(tx, 'schedulingOnly', distance === 30), false, 'classification receipt cannot be reassigned')
    assert.equal(f.events.includes('heartbeat'), distance === 30); assert.equal(f.events.includes('far'), distance !== 30)
    assert.equal(f.draws.length, distance === 30 ? 1 : 0); assert.equal(f.flags, distance === 30 ? 0x700202 : 0x700042)
    tx.publish(); f.kernel.dispose()
  }
})
test('dead and turn-based event gates reschedule without interrupt, heartbeat, flags maintenance or RNG', () => {
  for (const gate of ['dead', 'turnBased'] as const) {
    const f = fixture(); f.lifecycle[gate] = true; const tx = f.kernel.prepare(f.context(), f.host)!
    assert.deepEqual(f.events, ['flags']); assert.deepEqual(f.draws, []); tx.apply(); assert.equal(f.flags, 0x700042); tx.publish()
  }
})
test('near Heartbeat19 runs even while Off, and its false default decision suppresses normal AI', () => {
  const f = fixture(); f.lifecycle.off = true; f.defaultAction = false
  const tx = f.kernel.prepare(f.context(), f.host)!
  assert.deepEqual(f.events, ['heartbeat', 'runtime', 'flags']); assert.deepEqual(f.draws, []); tx.apply(); assert.equal(f.flags, 0x700042); tx.publish()
  assert.equal(Reflect.get(tx, 'schedulingOnly'), false, 'near Heartbeat/default decisions are conservatively world mutations')
})
test('post-heartbeat runtime reads see staged Off and changed equipment flags rather than the initial context', () => {
  const hidden = fixture(); hidden.heartbeat = () => { hidden.lifecycle.off = true }
  const tx = hidden.kernel.prepare(hidden.context(), hidden.host)!
  assert.deepEqual(hidden.events, ['heartbeat', 'runtime', 'flags']); assert.deepEqual(hidden.draws, []); tx.rollback()
  const changed = fixture(); changed.heartbeat = () => { changed.flags = 0x700082 }
  const next = changed.kernel.prepare(changed.context(), changed.host)!
  assert.ok(changed.events.includes('wield:weapon')); next.apply(); assert.equal(changed.flags, 0x700202); next.publish()
})
test('lifecycle action gates defer maintenance and RNG while retaining native recurrence', () => {
  for (const gate of ['off', 'dontDraw', 'stoned', 'unconscious', 'dialogue', 'busy'] as const) {
    const f = fixture(); f.lifecycle[gate] = true; const tx = f.kernel.prepare(f.context(), f.host)!
    assert.deepEqual(f.events, ['heartbeat', 'runtime', 'flags'], gate); assert.deepEqual(f.draws, []); tx.apply(); assert.equal(f.flags, 0x700042); tx.publish()
  }
  const f = fixture(); f.lifecycle.sleeping = true
  assert.throws(() => f.kernel.prepare(f.context(), f.host), { code: 'UNSUPPORTED_ORIGINAL_AI', operation: 'sleep-or-turn-based' }); assert.equal(f.flags, 0x700042)
})
test('06/21 standpoint throttling precedes idle search; failed throttle does not skip the second RNG draw', () => {
  for (const hour of [6, 21]) for (const standpoint of [1, 2]) {
    const f = fixture(); f.values.push(standpoint, 1); const tx = f.kernel.prepare(f.context({ hour }), f.host)!
    assert.deepEqual(f.draws, [[1, 1000], [1, 100]]); assert.equal(f.events.includes('standpoint'), standpoint === 1); assert.equal(f.events.includes('bed'), standpoint === 1); assert.equal(f.events.includes('pickup'), true)
    tx.apply(); assert.equal(f.flags, standpoint === 1 ? 0x700202 : 0x700002); tx.publish()
  }
})
test('retained bed flag still checks standpoint distance but skips its repeated bed query; another map skips both', () => {
  const f = fixture(0x700202); f.values.push(1, 100); const tx = f.kernel.prepare(f.context({ hour: 6 }), f.host)!
  assert.deepEqual(f.draws, [[1, 1000], [1, 100]]); assert.equal(f.events.includes('standpoint'), true); assert.equal(f.events.includes('bed'), false); tx.apply(); tx.publish()
  f.events.length = 0
  const repeated = f.kernel.prepare(f.context({ clockGameMs: 500 }), f.host)!
  assert.deepEqual(f.events, ['heartbeat', 'runtime', 'health', 'peaceful', 'standpoint', 'auto', 'overlap', 'random:100', 'flags']); repeated.apply(); repeated.publish()
  const other = fixture(), next = other.kernel.prepare(other.context({ hour: 21, sameMap: false }), other.host)!
  assert.deepEqual(other.draws, [[1, 100]]); assert.equal(other.events.includes('standpoint'), false); assert.equal(other.events.includes('bed'), false); next.apply(); assert.equal(other.flags, 0x700002); next.publish()
})
test('a later inventory maintenance flag comes from the world ledger rather than an AI save mirror', () => {
  const f = fixture(), first = f.kernel.prepare(f.context(), f.host)!
  first.apply(); first.publish(); assert.equal(f.flags, 0x700202)
  const savedSchedule = f.kernel.snapshot()
  assert.equal(Object.hasOwn(savedSchedule, 'npcFlags'), false)
  // A separate authoritative inventory operation requests a weapon recheck
  // between native callbacks, without changing the saved AI cadence.
  f.flags |= 0x80; f.events.length = 0
  const next = f.kernel.prepare(f.context({ clockGameMs: 500 }), f.host)!
  assert.ok(f.events.includes('wield:weapon')); next.apply(); next.publish()
  assert.equal(f.flags, 0x700202); assert.equal(f.kernel.snapshot().callbacks, 2)
})
test('unknown physical operations are named faults and leave source flags/kernel state unchanged', () => {
  const operations = { 'wield:all': 'check-wield', health: 'healthy-no-followers', peaceful: 'peaceful-targets', standpoint: 'standpoint', bed: 'standpoint-bed', auto: 'auto-animates', overlap: 'tile-overlap', pickup: 'pickup-scan', far: 'far-interrupt' }
  for (const [fault, operation] of Object.entries(operations)) {
    const f = fixture(), before = f.kernel.snapshot(); f.fault = fault; f.values.push(1)
    assert.throws(() => f.kernel.prepare(f.context(fault === 'far' ? { nearestDistance: 31 } : {}), f.host), { code: 'UNSUPPORTED_ORIGINAL_AI', operation })
    assert.deepEqual(f.kernel.snapshot(), before); assert.equal(f.flags, 0x700042)
    f.fault = ''; const retry = f.kernel.prepare(f.context(), f.host)!; retry.rollback()
  }
})
test('one-use apply/rollback/discard and captured host methods cannot replay or undo committed newer state', () => {
  const f = fixture(), before = f.kernel.snapshot(), tx = f.kernel.prepare(f.context(), f.host)!
  f.host.assertCurrent = () => { throw new Error('replacement must not be called') }
  tx.apply(); const committed = f.kernel.snapshot(); assert.throws(() => tx.apply(), /already used/); assert.deepEqual(f.kernel.snapshot(), committed)
  tx.rollback(); tx.rollback(); assert.deepEqual(f.kernel.snapshot(), before); assert.equal(f.discarded, 1); assert.throws(() => tx.apply(), /already used/)
  const g = fixture(), unused = g.kernel.prepare(g.context(), g.host)!; unused.discard(); unused.discard(); assert.equal(g.discarded, 1); assert.throws(() => unused.apply(), /superseded/)
})
test('flag rollback preflight rejects a newer physical mutation before kernel state rewinds', () => {
  const f = fixture(), tx = f.kernel.prepare(f.context(), f.host)!; tx.apply(); const committed = f.kernel.snapshot(); f.flags |= 0x40
  assert.throws(() => tx.rollback(), /strictly equal|AssertionError/); assert.deepEqual(f.kernel.snapshot(), committed); assert.equal(f.flags, 0x700242)
})
test('late enclosing ScriptEngine participant failure rolls back NPC flags, callback deadline and shared RNG together', () => {
  const f = fixture(), engine = new api.ScriptEngine({ seed: 123, resolver: { contentIdentity: 'owned-original-ai-rng', resolve() { return undefined } }, host: {
    getObject(id) { return id === definition.objectId ? { id, type: 'Npc' } : null }, isOff() { return false }, prepareObjectWrites() { return { apply() {}, rollback() {} } },
  } }), before = engine.snapshot(), npcBefore = f.kernel.snapshot()
  const transaction = engine.prepareDraft(draft => {
    f.host.random = (min, max) => draft.random(min, max)
    draft.enlist(f.kernel.prepare(f.context(), f.host)!)
    draft.enlist({ apply() { throw new Error('late owned host fault') }, rollback() {} })
  })
  assert.throws(() => transaction.commit(), /late owned host fault/); assert.deepEqual(engine.snapshot(), before); assert.deepEqual(f.kernel.snapshot(), npcBefore); assert.equal(f.flags, 0x700042)
  assert.equal(f.discarded, 1); engine.dispose()
})
test('an already-bed-marked NPC away from its standpoint faults after the native throttle and rolls back heartbeat/RNG/deadline', () => {
  const f = fixture(0x700202), script: ScriptDefinition = { id: 'owned:heartbeat', realm: 'server', name: 'Owned repeat heartbeat', entryPoints: {
    0(ctx) { ctx.shared.variable(5).value++; return { kind: 'run-default' } },
  } }
  // Actual ScriptEngine RNG with seed1 selects the native06:00 throttle value1.
  // The standalone AI must reject the required physical path despite flag512.
  const engine = new api.ScriptEngine({ seed: 1, resolver: { contentIdentity: 'owned-standpoint-rollback', resolve(id) { return id === script.id ? script : undefined } }, host: {
    getObject(id) { return id === definition.objectId ? { id, type: 'Npc' } : null }, isOff() { return false },
    prepareObjectWrites() { return { apply() {}, rollback() {} } },
  } }), before = engine.snapshot(), npcBefore = f.kernel.snapshot()
  f.fault = 'standpoint'
  const prepare = () => engine.prepareDraft(draft => {
    f.host.heartbeat = () => draft.invoke({ scriptId: script.id, attacheeId: definition.objectId })
    f.host.random = (min, max) => { f.draws.push([min, max]); const value = draft.random(min, max); assert.equal(value, 1); return value }
    draft.enlist(f.kernel.prepare(f.context({ hour: 6 }), f.host)!)
  })
  assert.throws(prepare, /unreviewed standpoint/)
  assert.deepEqual(f.draws, [[1, 1000]]); assert.equal(f.events.includes('standpoint'), true); assert.equal(f.events.includes('bed'), false)
  assert.equal(f.events.includes('flags'), false); assert.equal(f.flags, 0x700202); assert.deepEqual(f.kernel.snapshot(), npcBefore); assert.deepEqual(engine.snapshot(), before)
  // A corrected source proof can retry exactly once with the original RNG;
  // the rejected callback did not consume its staged heartbeat increment.
  f.fault = ''
  const retry = engine.prepareDraft(draft => {
    f.host.heartbeat = () => draft.invoke({ scriptId: script.id, attacheeId: definition.objectId })
    f.host.random = (min, max) => draft.random(min, max)
    draft.enlist(f.kernel.prepare(f.context({ hour: 6 }), f.host)!)
  })
  retry.commit(); assert.equal(engine.snapshot().shared.variables['owned:5'], 1); assert.notEqual(engine.snapshot().rng, before.rng)
  assert.equal(f.kernel.snapshot().callbacks, 1); assert.equal(f.kernel.snapshot().nextDueGameMs, 500); assert.equal(f.flags, 0x700202)
  retry.rollback(); assert.deepEqual(engine.snapshot(), before); assert.deepEqual(f.kernel.snapshot(), npcBefore); assert.equal(f.flags, 0x700202); engine.dispose()
})
test('real ScriptDraft Off getter validates identities and a caught invalid read still poisons the draft', () => {
  const script: ScriptDefinition = { id: 'owned:heartbeat', realm: 'server', name: 'Owned Off heartbeat', entryPoints: {
    0(ctx) { ctx.game.toggleOff(ctx.attachee!, true); return { kind: 'run-default' } },
  } }
  let off = false, retained: (ScriptTransactionDraft & { objectIsOff(id: string): boolean }) | undefined
  const engine = new api.ScriptEngine({ resolver: { contentIdentity: 'owned-original-ai-staged-off', resolve(id) { return id === script.id ? script : undefined } }, host: {
    getObject(id) { return id === definition.objectId ? { id, type: 'Npc' } : null }, isOff() { return off },
    prepareObjectWrites(writes) { const previous = off; return { apply() { for (const write of writes) off = write.off }, rollback() { off = previous } } },
  } })
  assert.throws(() => engine.prepareDraft(draft => {
    retained = draft as ScriptTransactionDraft & { objectIsOff(id: string): boolean }
    assert.equal(retained.objectIsOff(definition.objectId), false)
    assert.throws(() => retained!.objectIsOff('unknown'), /unavailable/)
  }), /unavailable/)
  // An invalid trusted read poisons its draft even if the driver catches it.
  assert.equal(off, false); assert.throws(() => retained!.objectIsOff(definition.objectId), /no longer active/)
  engine.dispose()
})
test('staged heartbeat Off flows through the actual draft into native AI with no maintenance or RNG', () => {
  const f = fixture(), script: ScriptDefinition = { id: 'owned:heartbeat', realm: 'server', name: 'Owned Off heartbeat', entryPoints: {
    0(ctx) { ctx.game.toggleOff(ctx.attachee!, true); return { kind: 'run-default' } },
  } }
  let off = false, retained: (ScriptTransactionDraft & { objectIsOff(id: string): boolean }) | undefined
  const engine = new api.ScriptEngine({ resolver: { contentIdentity: 'owned-original-ai-staged-off', resolve(id) { return id === script.id ? script : undefined } }, host: {
    getObject(id) { return id === definition.objectId ? { id, type: 'Npc' } : null }, isOff() { return off },
    prepareObjectWrites(writes) { const previous = off; return { apply() { for (const write of writes) off = write.off }, rollback() { off = previous } } },
  } }), before = engine.snapshot(), npcBefore = f.kernel.snapshot()
  const transaction = engine.prepareDraft(draft => {
    retained = draft as ScriptTransactionDraft & { objectIsOff(id: string): boolean }
    assert.equal(retained.objectIsOff(definition.objectId), false)
    f.host.heartbeat = () => draft.invoke({ scriptId: script.id, attacheeId: definition.objectId })
    f.host.readRuntime = () => ({ npcFlags: f.flags, lifecycle: { ...awake(), off: retained!.objectIsOff(definition.objectId) } })
    draft.enlist(f.kernel.prepare(f.context(), f.host)!)
    assert.equal(retained.objectIsOff(definition.objectId), true); assert.equal(off, false)
  })
  assert.deepEqual(f.draws, []); assert.equal(f.events.includes('wield:all'), false); assert.equal(f.flags, 0x700042)
  assert.throws(() => retained!.objectIsOff(definition.objectId), /no longer active/)
  transaction.commit(); assert.equal(off, true); assert.equal(f.kernel.snapshot().callbacks, 1)
  transaction.preflightRollback(); transaction.rollback(); assert.equal(off, false); assert.deepEqual(engine.snapshot(), before); assert.deepEqual(f.kernel.snapshot(), npcBefore)
  engine.dispose()
})
test('publication faults are irreversible and next callback continues from committed state', () => {
  const f = fixture(); f.publishFault = true; const tx = f.kernel.prepare(f.context(), f.host)!; tx.apply()
  assert.throws(() => tx.publish(), { operation: 'publish' }); assert.throws(() => tx.rollback(), /published/); assert.equal(f.kernel.snapshot().callbacks, 1)
  f.publishFault = false; const next = f.kernel.prepare(f.context({ clockGameMs: 500 }), f.host)!; next.apply(); next.publish(); assert.equal(f.kernel.snapshot().callbacks, 2)
})
test('checkpoint admission binds content/identity/native deadlines and restores fresh deterministic cadence', () => {
  const f = fixture(), tx = f.kernel.prepare(f.context({ nearestDistance: 3 }), f.host)!; tx.apply(); tx.publish(); const saved = f.kernel.snapshot(), fresh = fixture()
  const restoration = fresh.kernel.prepareRestore(saved, 1000), before = fresh.kernel.snapshot(); restoration.apply(); assert.deepEqual(fresh.kernel.snapshot(), saved); restoration.rollback(); assert.deepEqual(fresh.kernel.snapshot(), before)
  const changes: ((value: Record<string, unknown>) => void)[] = [s => { s.contentIdentity = 'b'.repeat(64) }, s => { s.objectId = definition.sourceId }, s => { s.npcFlags = 0x700042 },
    s => { s.nextDueGameMs = Number(s.clockGameMs) + 251 }, s => { s.clockGameMs = 1001 }, s => { s.callbacks = -1 }, s => { s.extra = true }]
  for (const change of changes) { const bad = structuredClone(saved) as unknown as Record<string, unknown>; change(bad); assert.throws(() => fresh.kernel.validateCheckpoint(bad, 1000), /saved content/); assert.deepEqual(fresh.kernel.snapshot(), before) }
  assert.deepEqual(fresh.kernel.validateCheckpoint(saved, 1000), saved)
})
test('invalid async proof/participant code is rejected synchronously and late resources are disposed', async () => {
  const f = fixture(), before = f.kernel.snapshot()
  f.host.assertNoOverlap = (() => Promise.reject(new Error('bad async proof'))) as unknown as () => void
  assert.throws(() => f.kernel.prepare(f.context(), f.host), { operation: 'tile-overlap' }); await new Promise<void>(resolve => setImmediate(resolve)); assert.deepEqual(f.kernel.snapshot(), before)
  const g = fixture(); let disposed = 0
  g.host.prepareNpcFlags = (() => Promise.resolve({ apply() {}, rollback() {}, discard() { disposed++ } })) as unknown as OriginalNpcAiHost['prepareNpcFlags']
  assert.throws(() => g.kernel.prepare(g.context(), g.host), { operation: 'npc-flags' }); await new Promise<void>(resolve => setImmediate(resolve)); assert.equal(disposed, 1)
})
test('teardown disposes an unused candidate once and prevents late application', () => {
  const f = fixture(), tx = f.kernel.prepare(f.context(), f.host)!; f.kernel.dispose(); f.kernel.dispose()
  assert.equal(f.discarded, 1); assert.throws(() => tx.apply(), /already used/); assert.throws(() => f.kernel.prepare(f.context(), f.host), /closed/)
})
