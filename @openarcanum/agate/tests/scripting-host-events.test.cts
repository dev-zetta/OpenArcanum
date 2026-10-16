// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft, ServerScriptContext } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Event = { kind: 'original-stock-refresh'; nativeType: 22; holderId: string | null }
type Draft = ScriptTransactionDraft & { enqueueHostEvent(event: Event, delay: number): string; cancelHostEvents(kind: Event['kind'], holderId: string): number }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild'), built = await build({ stdin: { contents: "export {default as ScriptEngine} from './shared/scripting/ScriptEngine';export * from './shared/scripting/ScriptApi';export * from './shared/scripting/OriginalRandom';", resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-typed-host-events.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, file: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root); compiled._compile(built.outputFiles[0].text, compiled.filename); api = compiled.exports
})
const event = (holderId: string | null = 'stock'): Event => ({ kind: 'original-stock-refresh', nativeType: 22, holderId })
function fixture(options: { randomProfile?: string; seed?: number; maxSteps?: number; missing?: boolean } = {}) {
  const rows = new Map<string, any>([['stock', { id: 'stock', type: 'Container' }], ['npc', { id: 'npc', type: 'Npc' }], ['pc', { id: 'pc', type: 'Pc' }], ['door', { id: 'door', type: 'Portal' }]])
  let ledger: readonly { tag: string; value: number; clock: number }[] = [], dispatch: ((value: Readonly<Event>, draft: Draft) => unknown) | undefined, lifecycle: ((id: string, draft: Draft) => boolean) | undefined
  const pending = new WeakMap<object, { rows: { tag: string; value: number; clock: number }[] }>(), published: string[] = [], destroyed = new Set<string>()
  const stage = (tag: string, draft: Draft, value = 0) => {
    let candidate = pending.get(draft)
    if (!candidate) { const before = ledger; candidate = { rows: [...before] }; pending.set(draft, candidate); const captured = candidate; let applied = false
      draft.enlist({ apply() { assert.equal(ledger, before); ledger = captured.rows; applied = true }, rollback() { if (applied) { assert.equal(ledger, captured.rows); ledger = before; applied = false } }, publish() { published.push(...captured.rows.slice(before.length).map(row => row.tag)) } }) }
    candidate.rows.push({ tag, value, clock: draft.gameClockMs() })
  }
  const defs = new Map<string, any>()
  defs.set('events:seed', api.defineScript({ id: 'events:seed', name: 'owned queue', realm: 'server', entryPoints: { 0(ctx: ServerScriptContext) { ctx.game.schedule('events:script', 0.001, 0, { attacheeId: 'npc' }) } } }))
  defs.set('events:script', api.defineScript({ id: 'events:script', name: 'owned script callback', realm: 'server', entryPoints: { 0(ctx: ServerScriptContext) { const value = ctx.game.random(1, 100); ctx.shared.variable(1).value = value; ctx.game.goldAmount(ctx.attachee!) } } }))
  defs.set('events:immediate', api.defineScript({ id: 'events:immediate', name: 'owned immediate', realm: 'server', entryPoints: { 0(ctx: ServerScriptContext) { ctx.shared.variable(2).value++; ctx.localNumber(0).value = 7 } } }))
  defs.set('events:cancel', api.defineScript({ id: 'events:cancel', name: 'owned callback cancellation', realm: 'server', entryPoints: { 0(ctx: ServerScriptContext) { ctx.game.cancelScheduled('call:1'); ctx.game.cancelScheduled('call:2'); ctx.game.cancelScheduled('call:3') } } }))
  const host: any = { getObject: (id: string) => rows.get(id) ?? null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }), emitPresentation() {},
    items: { isDestroyed: (id: string, draft: Draft) => lifecycle ? lifecycle(id, draft) : destroyed.has(id) },
    // Authored test callback observer only; not a currency implementation.
    currency: { amount(_id: string, draft: Draft) { stage('script', draft); return 0 } } }
  if (!options.missing) host.dispatchHostEvent = (value: Readonly<Event>, draft: Draft) => {
    assert.equal(Object.isFrozen(value), true)
    if (dispatch) return dispatch(value, draft)
    stage(`host:${value.holderId}`, draft, draft.random(1, 100)); draft.invoke({ scriptId: 'events:immediate' })
  }
  const engine = new api.ScriptEngine({ host, resolver: { contentIdentity: 'owned-host-events', resolve: (id: string) => defs.get(id) }, ...options })
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action)
  return { engine, host, rows, stage, destroyed, published, prepare, ledger: () => ledger, setDispatch(fn: typeof dispatch) { dispatch = fn }, setLifecycle(fn: typeof lifecycle) { lifecycle = fn } }
}

test('typed host events and SCR calls share global sequence, candidate clock and transactional RNG order', () => {
  const f = fixture({ randomProfile: 'original-lcg15-v1', seed: 0 })
  f.prepare(draft => { assert.equal(draft.enqueueHostEvent(event(), 1), 'call:1'); draft.invoke({ scriptId: 'events:seed' }); assert.equal(draft.enqueueHostEvent(event('npc'), 1), 'call:3') }).commit()
  const saved = f.engine.snapshot(); assert.equal(saved.version, 2); assert.equal(saved.randomProfile, 'original-lcg15-v1'); assert.equal(saved.rng, 0)
  const due = f.engine.prepareAdvance(1); assert.deepEqual(f.ledger(), []); assert.deepEqual(f.engine.snapshot(), saved)
  due.commit(); assert.deepEqual(f.ledger().map(row => row.tag), ['host:stock', 'script', 'host:npc']); assert.ok(f.ledger().every(row => row.clock === 8)); assert.equal(f.published.length, 0)
  let next = api.originalRandomBetween(0, 1, 100); assert.equal(f.ledger()[0]!.value, next.value)
  next = api.originalRandomBetween(next.seed, 1, 100); assert.equal(f.engine.snapshot().shared.variables['events:1'], next.value)
  next = api.originalRandomBetween(next.seed, 1, 100); assert.equal(f.ledger()[2]!.value, next.value); assert.equal(f.engine.snapshot().rng, next.seed)
  assert.equal(f.engine.snapshot().shared.variables['events:2'], 2); assert.deepEqual(f.engine.snapshot().scheduled, [])
  due.rollback(); assert.deepEqual(f.engine.snapshot(), saved); assert.deepEqual(f.ledger(), [])
  const retry = f.engine.prepareAdvance(1); retry.commit(); retry.flushEffects(); assert.deepEqual(f.published, ['host:stock', 'script', 'host:npc'])
})

test('cancel removes all matching kind/holder without touching SCR or other holder rows, and restores on rollback', () => {
  const f = fixture(); f.prepare(draft => { draft.enqueueHostEvent(event(), 100); draft.invoke({ scriptId: 'events:seed' }); draft.enqueueHostEvent(event('npc'), 100); draft.enqueueHostEvent(event(), 200) }).commit()
  const saved = f.engine.snapshot(), tx = f.prepare(draft => { assert.equal(draft.cancelHostEvents('original-stock-refresh', 'stock'), 2); assert.equal(draft.cancelHostEvents('original-stock-refresh', 'stock'), 0) })
  tx.commit(); assert.deepEqual(f.engine.snapshot().scheduled.map((row: any) => row.id), ['call:2', 'call:3']); tx.rollback(); assert.deepEqual(f.engine.snapshot(), saved)
})

test('authored cancellation cannot remove trusted events by guessing their shared call IDs', () => {
  const f = fixture()
  f.prepare(draft => { draft.enqueueHostEvent(event(), 1); draft.invoke({ scriptId: 'events:seed' }); draft.enqueueHostEvent(event('npc'), 1) }).commit()
  const saved = f.engine.snapshot(), tx = f.prepare(draft => { draft.invoke({ scriptId: 'events:cancel' }) })
  tx.commit(); assert.deepEqual(f.engine.snapshot().scheduled.map((row: any) => row.id), ['call:1', 'call:3'])
  tx.rollback(); assert.deepEqual(f.engine.snapshot(), saved)
  f.prepare(draft => { draft.invoke({ scriptId: 'events:cancel' }) }).commit(); f.engine.prepareAdvance(1).commit()
  assert.deepEqual(f.ledger().map(row => row.tag), ['host:stock', 'host:npc'])
})

test('enqueue freezes caller data and queue stays paused until explicit game-clock advancement', () => {
  const f = fixture(), input = event(), tx = f.prepare(draft => draft.enqueueHostEvent(input, 16) && undefined)
  input.holderId = 'npc'; tx.commit(); assert.equal(f.engine.snapshot().scheduled[0].event.holderId, 'stock')
  const before = f.engine.snapshot(); assert.deepEqual(f.engine.snapshot(), before, 'reading without advancing cannot deliver a paused timer')
  f.engine.prepareAdvance(1).commit(); assert.deepEqual(f.ledger(), []); f.engine.prepareAdvance(1).commit(); assert.equal(f.ledger()[0]!.tag, 'host:stock')
})

test('native RNG profile permits zero seed/equal no-draw/reversed bounds while the default behavior remains unchanged', () => {
  const native = fixture({ randomProfile: 'original-lcg15-v1', seed: 0 }); let value = 0
  native.prepare(draft => { value = draft.random(-7, -7) }).commit(); assert.equal(value, -7); assert.equal(native.engine.snapshot().rng, 0)
  native.prepare(draft => { value = draft.random(100, 1) }).commit(); assert.deepEqual({ seed: native.engine.snapshot().rng, value }, api.originalRandomBetween(0, 1, 100))
  const owned = fixture({ seed: 123 }); owned.prepare(draft => { value = draft.random(7, 7) }).commit(); assert.equal(value, 7); assert.equal(owned.engine.snapshot().rng, 31682556)
  assert.throws(() => fixture({ seed: 0 }), /Invalid integer/); assert.throws(() => fixture({ randomProfile: 'invented' }), /random profile/)
  const before = native.engine.snapshot(); assert.throws(() => native.prepare(draft => { try { draft.random(-0x80000000, 0) } catch {} }), /interval overflow/); assert.deepEqual(native.engine.snapshot(), before)
})

test('trusted original seed writes share the draft, reject other profiles and are revoked after preparation', () => {
  const f = fixture({ randomProfile: 'original-lcg15-v1', seed: 123 }), before = f.engine.snapshot()
  let captured: Draft | undefined, value = 0
  const tx = f.prepare(draft => {
    captured = draft
    assert.equal(draft.randomProfile(), 'original-lcg15-v1')
    draft.seedOriginalRandom(0)
    value = draft.random(1, 100)
    f.stage('seeded', draft)
  })
  assert.deepEqual(f.engine.snapshot(), before)
  tx.commit()
  assert.deepEqual({ seed: f.engine.snapshot().rng, value }, api.originalRandomBetween(0, 1, 100))
  tx.rollback(); assert.deepEqual(f.engine.snapshot(), before); assert.deepEqual(f.ledger(), [])
  assert.throws(() => captured!.seedOriginalRandom(77))
  assert.throws(() => captured!.randomProfile())
  for (const seed of [-1, 0x100000000, 1.5, NaN]) {
    assert.throws(() => f.prepare(draft => { try { draft.seedOriginalRandom(seed) } catch {} }))
    assert.deepEqual(f.engine.snapshot(), before)
  }
  const owned = fixture({ seed: 123 }), ownedBefore = owned.engine.snapshot()
  assert.throws(() => owned.prepare(draft => { try { draft.seedOriginalRandom(0) } catch {} }), /original random profile/)
  assert.deepEqual(owned.engine.snapshot(), ownedBefore)
})

test('typed events restore onto candidate NPC identities before registration, with strict profile and target checks', () => {
  const first = fixture({ randomProfile: 'original-lcg15-v1', seed: 0 }); first.prepare(draft => draft.enqueueHostEvent(event('npc'), 16) && undefined).commit(); const saved = first.engine.snapshot()
  const fresh = fixture({ randomProfile: 'original-lcg15-v1', seed: 9 }), npc = fresh.rows.get('npc'); fresh.rows.delete('npc')
  const restored = fresh.engine.prepareRestore(saved, (id: string) => id === 'npc' ? npc : fresh.rows.get(id) ?? null); assert.equal(fresh.engine.snapshot().scheduled.length, 0)
  fresh.rows.set('npc', npc); restored.commit(); fresh.engine.prepareAdvance(2).commit(); assert.equal(fresh.ledger()[0]!.tag, 'host:npc')
  for (const mutate of [(value: any) => { value.version = 1 }, (value: any) => { value.randomProfile = 'xorshift32-v1' }, (value: any) => { value.scheduled[0].event.nativeType = 4 }, (value: any) => { value.scheduled[0].event.holderId = 'door' }, (value: any) => { value.scheduled[0].event.holderId = 'unknown' }, (value: any) => { value.scheduled[0].invocation = { scriptId: 'events:script' } }]) {
    const candidate = structuredClone(saved); mutate(candidate); assert.throws(() => fresh.engine.prepareRestore(candidate))
  }
  assert.throws(() => fresh.engine.prepareRestore(saved, () => null), /unavailable/)
})

test('destroyed-at-enqueue and destroyed-later targets are consumed without dispatch, leaving later callbacks live', () => {
  for (const enqueueFirst of [false, true]) {
    const f = fixture(); if (!enqueueFirst) f.destroyed.add('stock')
    f.prepare(draft => { draft.enqueueHostEvent(event(), 1); draft.enqueueHostEvent(event('npc'), 1) }).commit(); const saved = f.engine.snapshot()
    assert.equal(saved.scheduled[0].event.holderId, enqueueFirst ? 'stock' : null)
    f.destroyed.add('stock'); const fresh = fixture(); fresh.destroyed.add('stock'); fresh.engine.prepareRestore(saved).commit(); fresh.engine.prepareAdvance(1).commit()
    assert.deepEqual(fresh.ledger().map(row => row.tag), ['host:npc']); assert.deepEqual(fresh.engine.snapshot().scheduled, [])
  }
})

test('earlier due callbacks can destroy or cancel a later target in the same draft', () => {
  const f = fixture(), pendingDestroyed = new WeakMap<Draft, Set<string>>()
  f.setLifecycle((id, draft) => f.destroyed.has(id) || pendingDestroyed.get(draft)?.has(id) === true)
  f.setDispatch((_value, draft) => { f.stage('first', draft); pendingDestroyed.set(draft, new Set(['npc'])); draft.enlist({ apply() { f.destroyed.add('npc') }, rollback() { f.destroyed.delete('npc') } }) })
  f.prepare(draft => { draft.enqueueHostEvent(event(), 0); draft.enqueueHostEvent(event('npc'), 0) }).commit(); f.engine.prepareAdvance(0).commit()
  assert.deepEqual(f.ledger().map(row => row.tag), ['first']); assert.deepEqual(f.engine.snapshot().scheduled, [])
})

test('a destroyed holder hidden from object lookup is consumed before target resolution', () => {
  const f = fixture()
  f.prepare(draft => { draft.enqueueHostEvent(event(), 1); draft.enqueueHostEvent(event('npc'), 1) }).commit()
  f.destroyed.add('stock'); f.rows.delete('stock')
  f.engine.prepareAdvance(1).commit()
  assert.deepEqual(f.ledger().map(row => row.tag), ['host:npc']); assert.deepEqual(f.engine.snapshot().scheduled, [])
})

test('enqueue normalizes an already-destroyed holder hidden from object lookup before checkpointing', () => {
  const f = fixture()
  f.destroyed.add('stock'); f.rows.delete('stock')
  f.prepare(draft => { draft.enqueueHostEvent(event(), 1); draft.enqueueHostEvent(event('npc'), 1) }).commit()
  const saved = f.engine.snapshot()
  assert.equal(saved.scheduled[0].event.holderId, null)
  const fresh = fixture(); fresh.destroyed.add('stock'); fresh.rows.delete('stock')
  fresh.engine.prepareRestore(saved).commit(); fresh.engine.prepareAdvance(1).commit()
  assert.deepEqual(fresh.ledger().map(row => row.tag), ['host:npc']); assert.deepEqual(fresh.engine.snapshot().scheduled, [])
})

test('a trusted due callback can cancel later matching events without cancelling an intervening SCR callback', () => {
  const f = fixture()
  f.setDispatch((value, draft) => { f.stage(value.holderId!, draft); assert.equal(draft.cancelHostEvents('original-stock-refresh', 'npc'), 2) })
  f.prepare(draft => { draft.enqueueHostEvent(event(), 0); draft.invoke({ scriptId: 'events:seed' }); draft.enqueueHostEvent(event('npc'), 1); draft.enqueueHostEvent(event('npc'), 8) }).commit()
  const saved = f.engine.snapshot(), tx = f.engine.prepareAdvance(1)
  tx.commit(); assert.deepEqual(f.ledger().map(row => row.tag), ['stock', 'script']); assert.deepEqual(f.engine.snapshot().scheduled, [])
  tx.rollback(); assert.deepEqual(f.engine.snapshot(), saved); assert.deepEqual(f.ledger(), [])
})

test('a saved null holder is consumed without requiring a dispatcher or object lookup', () => {
  const f = fixture({ missing: true }); f.prepare(draft => { draft.enqueueHostEvent(event(null), 1) }).commit()
  const saved = f.engine.snapshot(), fresh = fixture({ missing: true })
  fresh.engine.prepareRestore(saved).commit(); fresh.engine.prepareAdvance(1).commit()
  assert.deepEqual(fresh.engine.snapshot().scheduled, []); assert.deepEqual(fresh.ledger(), [])
})

test('reentrant zero-delay events execute in the same draft after older due rows and obey instruction budget', () => {
  const f = fixture(), seen: string[] = []; f.setDispatch((value, draft) => { seen.push(value.holderId!); f.stage(value.holderId!, draft); if (seen.length === 1) draft.enqueueHostEvent(event('stock'), 0) })
  f.prepare(draft => { draft.enqueueHostEvent(event(), 0); draft.enqueueHostEvent(event('npc'), 0) }).commit(); f.engine.prepareAdvance(0).commit(); assert.deepEqual(seen, ['stock', 'npc', 'stock'])
  const loop = fixture({ maxSteps: 12 }); loop.setDispatch((_value, draft) => { draft.random(1, 100); draft.enqueueHostEvent(event(), 0) }); loop.prepare(draft => draft.enqueueHostEvent(event(), 0) && undefined).commit()
  const before = loop.engine.snapshot(); assert.throws(() => loop.engine.prepareAdvance(0), (error: any) => error.code === 'SCRIPT_BUDGET'); assert.deepEqual(loop.engine.snapshot(), before)
})

test('unsupported/thenable dispatcher and lifecycle faults poison queue, RNG, clock and prior effects', async t => {
  for (const kind of ['missing', 'async', 'nonvoid', 'caught', 'lifecycle'] as const) await t.test(kind, async () => {
    const f = fixture({ missing: kind === 'missing' }); f.prepare(draft => { draft.enqueueHostEvent(event(), 1); draft.enqueueHostEvent(event('npc'), 1) }).commit()
    if (kind === 'async') f.setDispatch((_event, draft) => { f.stage('pending', draft); draft.random(1, 100); return Promise.reject(Error('async dispatch')) })
    if (kind === 'nonvoid') f.setDispatch((_event, draft) => { f.stage('pending', draft); draft.random(1, 100); return 7 })
    if (kind === 'caught') f.setDispatch((_event, draft) => { f.stage('pending', draft); try { draft.cancelHostEvents('invented' as any, 'stock') } catch {} })
    if (kind === 'lifecycle') f.setLifecycle(id => { if (id === 'npc') throw Error('lifecycle failure'); return false })
    const before = f.engine.snapshot(); assert.throws(() => f.engine.prepareAdvance(1)); assert.deepEqual(f.engine.snapshot(), before); assert.deepEqual(f.ledger(), []); assert.deepEqual(f.published, [])
    await Promise.resolve()
  })
})

test('invalid enqueue/cancel, queue bounds and shared sequence overflow poison even caught failures', () => {
  const f = fixture(); for (const action of [(draft: Draft) => draft.enqueueHostEvent({ ...event(), nativeType: 4 } as any, 0), (draft: Draft) => draft.enqueueHostEvent(event('door'), 0), (draft: Draft) => draft.enqueueHostEvent(event('unknown'), 0), (draft: Draft) => draft.enqueueHostEvent(event(), -1), (draft: Draft) => draft.cancelHostEvents('bad' as any, 'stock')]) {
    assert.throws(() => f.prepare(draft => { try { action(draft) } catch {} })); assert.deepEqual(f.engine.snapshot().scheduled, [])
  }
  const large = fixture({ maxSteps: 10000 }), empty = large.engine.snapshot()
  assert.throws(() => large.prepare(draft => { for (let index = 0; index < 4096; index++) draft.enqueueHostEvent(event(), 1000); try { draft.enqueueHostEvent(event(), 0) } catch {} }), /Too many scheduled/)
  assert.deepEqual(large.engine.snapshot(), empty)
  const ceiling = f.engine.snapshot(); ceiling.nextCall = Number.MAX_SAFE_INTEGER; f.engine.prepareRestore(ceiling).commit(); const before = f.engine.snapshot()
  assert.throws(() => f.prepare(draft => { try { draft.enqueueHostEvent(event(), 0) } catch {} }), /Invalid integer/); assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(() => f.prepare(draft => { try { draft.invoke({ scriptId: 'events:seed' }) } catch {} }), /Invalid integer/); assert.deepEqual(f.engine.snapshot(), before)
  ceiling.nextCall = Number.MAX_SAFE_INTEGER - 1; f.engine.prepareRestore(ceiling).commit()
  f.prepare(draft => { assert.equal(draft.enqueueHostEvent(event(), 0), `call:${Number.MAX_SAFE_INTEGER - 1}`) }).commit()
  assert.equal(f.engine.snapshot().nextCall, Number.MAX_SAFE_INTEGER)
  const time = fixture(), end = time.engine.snapshot(); end.clockMs = Number.MAX_SAFE_INTEGER; time.engine.prepareRestore(end).commit()
  assert.throws(() => time.prepare(draft => { try { draft.enqueueHostEvent(event(), 1) } catch {} }), /Invalid integer/)
  assert.throws(() => time.engine.prepareAdvance(1), /Invalid integer/); assert.deepEqual(time.engine.snapshot(), end)
})

test('saved event rows reject extra fields, duplicate or malformed sequence IDs and mismatched target identity', () => {
  const f = fixture(); f.prepare(draft => { draft.enqueueHostEvent(event(), 1) }).commit(); const saved = f.engine.snapshot()
  for (const mutate of [
    (value: any) => { value.scheduled[0].unexpected = true },
    (value: any) => { value.scheduled[0].event.unexpected = true },
    (value: any) => { value.scheduled.push(structuredClone(value.scheduled[0])) },
    (value: any) => { value.scheduled[0].id = 'call:01' },
    (value: any) => { value.scheduled[0].id = 'call:2' },
    (value: any) => { value.scheduled[0].dueMs = -1 },
    (value: any) => { value.scheduled[0].dueMs = Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    const candidate = structuredClone(saved); mutate(candidate); assert.throws(() => f.engine.prepareRestore(candidate)); assert.deepEqual(f.engine.snapshot(), saved)
  }
  assert.throws(() => f.engine.prepareRestore(saved, () => ({ id: 'npc', type: 'Npc' })), /unavailable/)
  assert.deepEqual(f.engine.snapshot(), saved)
})

test('superseded event preparations cannot commit or rewind another committed queue', () => {
  const f = fixture(), first = f.prepare(draft => { draft.enqueueHostEvent(event(), 1) }), second = f.prepare(draft => { draft.enqueueHostEvent(event('npc'), 2) })
  second.commit(); const saved = f.engine.snapshot()
  assert.throws(() => first.commit(), (error: any) => error.code === 'STALE_TRANSACTION'); first.rollback(); assert.deepEqual(f.engine.snapshot(), saved)
  const due = f.engine.prepareAdvance(1); f.prepare(draft => { draft.enqueueHostEvent(event(), 10) }).commit(); const newer = f.engine.snapshot()
  assert.throws(() => due.commit(), (error: any) => error.code === 'STALE_TRANSACTION'); due.rollback(); assert.deepEqual(f.engine.snapshot(), newer); assert.deepEqual(f.ledger(), [])
})

test('retained queue capabilities expire, unused preparations cannot leak, and teardown clears both event kinds', () => {
  const f = fixture(); let retained!: Draft
  const tx = f.prepare(draft => { retained = draft; draft.enqueueHostEvent(event(), 0); draft.invoke({ scriptId: 'events:seed' }) }); tx.rollback()
  assert.deepEqual(f.engine.snapshot().scheduled, []); assert.throws(() => retained.enqueueHostEvent(event(), 0), /no longer active/); assert.throws(() => retained.cancelHostEvents('original-stock-refresh', 'stock'), /no longer active/)
  const pending = f.prepare(draft => draft.enqueueHostEvent(event(), 0) && undefined); f.engine.dispose(); assert.deepEqual(f.engine.snapshot().scheduled, []); assert.throws(() => pending.commit(), /disposed/); assert.throws(() => f.engine.prepareAdvance(0), /disposed/)
})
