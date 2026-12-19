// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const { spawnSync } = require('node:child_process') as typeof import('node:child_process')
type GeneratorApi = typeof import('../dist-types/server/authority/OriginalGenerator')
type Definition = import('../dist-types/server/authority/OriginalGenerator').OriginalGeneratorDefinition
type Context = import('../dist-types/server/authority/OriginalGenerator').OriginalGeneratorContext
type Birth = import('../dist-types/server/authority/OriginalGenerator').OriginalGeneratorBirth
type Snapshot = import('../dist-types/server/authority/OriginalGenerator').OriginalGeneratorSnapshot
let api: GeneratorApi
let bundleSource: string
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalGenerator'; export {default} from './server/authority/OriginalGenerator';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-generator.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  bundleSource = result.outputFiles[0].text
  compiled._compile(bundleSource, compiled.filename)
  api = compiled.exports
})

function packed({ flags = 23, groupId = 14, maxConcurrent = 1, maxTotal = 1, total = 0 } = {}): number {
  return (flags << 27) | (groupId << 19) | (maxConcurrent << 14) | (maxTotal << 7) | total | 0
}
function definition(change: Partial<Definition> = {}): Definition {
  return {
    contentIdentity: 'a'.repeat(64),
    sourceId: 'Owned/Sector/1/2/Npc/owned-seed.json',
    mapId: 'Owned',
    location: [65, 130],
    packedData: packed(),
    npcFlags: 0x680042,
    ...change,
  }
}
function context(change: Partial<Context> = {}): Context {
  return {
    clockGameMs: 250,
    nearestDistance: 0,
    day: true,
    generatorDisabled: false,
    sourceRect: { x: 50, y: 50, width: 10, height: 20 },
    viewports: [{ x: 100, y: 100, width: 50, height: 50 }],
    visibility: 'original-single-viewport',
    ...change,
  }
}
function kernel(change: Partial<Definition> = {}) {
  return new api.default(definition(change), { clockGameMs: 0, nearestDistance: 0, concurrent: 0 })
}
interface HostOptions {
  applyFault?: boolean
  validationFault?: boolean
  publicationFault?: boolean
  discardFault?: boolean
  duplicationFailure?: boolean
}
function host(options: HostOptions = {}) {
  const live = new Map<string, Birth>(),
    allocations = new Set<string>(),
    messages: string[] = [],
    trace: string[] = [],
    participants: any[] = []
  let sourcePacked = packed(),
    beforePacked = sourcePacked
  const value = {
    prepareBirth(birth: Birth, state: Snapshot) {
      trace.push('prepare')
      if (options.duplicationFailure) return null
      allocations.add(birth.id)
      beforePacked = sourcePacked
      let applied = false,
        released = false
      const participant = {
        apply() {
          trace.push('apply')
          assert.equal(applied, false)
          assert.equal(live.has(birth.id), false)
          applied = true
          live.set(birth.id, birth)
          sourcePacked = state.packedData
          if (options.applyFault) throw new Error('late birth apply fault')
        },
        assertApplied(candidate: Snapshot) {
          trace.push('validate')
          assert.equal(live.get(birth.id), birth)
          assert.equal(sourcePacked, candidate.packedData)
          assert.equal(candidate.concurrent, live.size)
          if (options.validationFault) throw new Error('real birth validation fault')
        },
        preflightRollback() {
          trace.push('preflight')
          assert.equal(live.get(birth.id), birth, 'newer host state must not be overwritten')
        },
        rollback() {
          trace.push('rollback')
          if (applied) {
            live.delete(birth.id)
            sourcePacked = beforePacked
            applied = false
          }
        },
        discard() {
          trace.push('discard')
          assert.equal(applied, false)
          if (!released) {
            allocations.delete(birth.id)
            released = true
          }
          if (options.discardFault) throw new Error('birth cleanup fault')
        },
        publish() {
          trace.push('publish')
          assert.equal(live.get(birth.id), birth)
          messages.push(birth.id)
          if (options.publicationFault) throw new Error('birth observer fault')
        },
      }
      participants.push(participant)
      return participant
    },
  }
  return { value, live, allocations, messages, trace, participants, sourcePacked: () => sourcePacked }
}

test('native generator decoder preserves signed source bits, distinct group/count fields and NPC rate bits', () => {
  assert.deepEqual(api.decodeOriginalGeneratorData(-1200603008, 0x680042), {
    flags: 23,
    groupId: 14,
    maxConcurrent: 1,
    maxTotal: 1,
    total: 0,
    rate: 3,
    generator: true,
  })
  assert.deepEqual(
    api.decodeOriginalGeneratorData(
      packed({ flags: 31, groupId: 255, maxConcurrent: 31, maxTotal: 127, total: 126 }),
      0x00e80000,
    ),
    { flags: 31, groupId: 255, maxConcurrent: 31, maxTotal: 127, total: 126, rate: 7, generator: true },
  )
  assert.deepEqual(api.decodeOriginalGeneratorData(0xffffffff, -1), api.decodeOriginalGeneratorData(-1, -1))
  assert.equal(api.decodeOriginalGeneratorData(packed(), 0).generator, false)
  for (const bad of [NaN, Infinity, 0.5, 0x100000000, -0x80000001])
    assert.throws(() => api.decodeOriginalGeneratorData(bad, 0), /packed/)
})
test('native DateTime table uses game days and initial MP-nearest-player AI delay without movement scaling', () => {
  assert.deepEqual(api.ORIGINAL_GENERATOR_RATES, [
    { days: 0, milliseconds: 1000 },
    { days: 0, milliseconds: 30000 },
    { days: 0, milliseconds: 60000 },
    { days: 0, milliseconds: 3600000 },
    { days: 1, milliseconds: 0 },
    { days: 7, milliseconds: 0 },
    { days: 30, milliseconds: 0 },
    { days: 360, milliseconds: 0 },
  ])
  assert.equal(api.originalGeneratorRateGameMs(4), 86400000)
  assert.equal(api.originalGeneratorRateGameMs(7), 31104000000)
  assert.equal(api.originalGeneratorInitialDelay(0), 250)
  assert.equal(api.originalGeneratorInitialDelay(1), 408)
  assert.equal(api.originalGeneratorInitialDelay(29), 4841)
  assert.equal(api.originalGeneratorInitialDelay(30), 5000)
  for (const distance of [null, -1, 31, 100000]) assert.equal(api.originalGeneratorInitialDelay(distance), 5000)
  assert.throws(() => api.originalGeneratorInitialDelay(0.5), /distance/)
  assert.throws(() => api.originalGeneratorRate(8), /rate/)
  assert.equal(Object.isFrozen(api.ORIGINAL_GENERATOR_RATES[3]), true)
})
test('native gates preserve count/disabled/day/strict visibility order and explicit observer-interest adaptation', () => {
  const data = api.decodeOriginalGeneratorData(packed(), 0x680042),
    counts = { concurrent: 0, total: 0 }
  assert.deepEqual(api.originalGeneratorGate(data, counts, context()), { reason: 'eligible', count: 1 })
  assert.equal(
    api.originalGeneratorGate(data, { concurrent: 1, total: 0 }, context({ generatorDisabled: true })).reason,
    'concurrent-limit',
  )
  assert.equal(api.originalGeneratorGate(data, counts, context({ generatorDisabled: true })).reason, 'disabled')
  const dayOnly = api.decodeOriginalGeneratorData(packed({ flags: 1 }), 0x680042)
  assert.equal(api.originalGeneratorGate(dayOnly, counts, context({ day: false })).reason, 'time-of-day')
  assert.equal(api.originalGeneratorGate(dayOnly, counts, context({ day: true })).reason, 'eligible')
  assert.equal(
    api.originalGeneratorGate(data, counts, context({ viewports: [{ x: 0, y: 0, width: 60, height: 60 }] })).reason,
    'visible',
  )
  assert.equal(
    api.originalGeneratorGate(data, counts, context({ viewports: [{ x: 0, y: 0, width: 50, height: 100 }] })).reason,
    'eligible',
    'touching only the x edge is invisible',
  )
  assert.equal(
    api.originalGeneratorGate(data, counts, context({ viewports: [{ x: 0, y: 0, width: 100, height: 50 }] })).reason,
    'eligible',
  )
  assert.equal(
    api.originalGeneratorGate(
      data,
      counts,
      context({
        visibility: 'approved-interest-regions-v1',
        viewports: [
          { x: 100, y: 100, width: 50, height: 50 },
          { x: 55, y: 55, width: 1, height: 1 },
        ],
      }),
    ).reason,
    'visible',
    'every approved observer participates',
  )
  assert.equal(
    api.originalGeneratorGate(data, counts, context({ visibility: 'approved-interest-regions-v1', viewports: [] }))
      .reason,
    'eligible',
  )
  assert.throws(() => api.originalGeneratorGate(data, counts, context({ viewports: [] })), /context/)
  assert.throws(
    () => api.originalGeneratorGate(data, counts, context({ sourceRect: { x: 0, y: 0, width: -1, height: 1 } })),
    /context/,
  )
})
test('SpawnAll and total caps remain independent; IgnoreTotal skips its gate and source total increment', () => {
  const counts = { concurrent: 0, total: 2 },
    c = context()
  let data = api.decodeOriginalGeneratorData(packed({ flags: 3, maxConcurrent: 5, maxTotal: 4 }), 0x680042)
  assert.equal(api.originalGeneratorGate(data, counts, c).count, 1)
  data = api.decodeOriginalGeneratorData(packed({ flags: 11, maxConcurrent: 5, maxTotal: 4 }), 0x680042)
  assert.equal(api.originalGeneratorGate(data, counts, c).count, 2)
  assert.equal(api.originalGeneratorGate(data, { concurrent: 0, total: 4 }, c).reason, 'total-limit')
  data = api.decodeOriginalGeneratorData(packed({ flags: 27, maxConcurrent: 5, maxTotal: 0 }), 0x680042)
  assert.equal(api.originalGeneratorGate(data, { concurrent: 1, total: 127 }, c).count, 4)
  assert.throws(() => kernel({ packedData: packed({ maxConcurrent: 2 }) }), /single-location/)
  assert.throws(() => kernel({ packedData: packed({ groupId: 15 }) }), /generator14/)
})
test('shared elapsed clock, pause and idle checks preserve native rate rescheduling without eager spawning/catchup', () => {
  const g = kernel(),
    h = host(),
    initial = g.snapshot()
  assert.equal(initial.nextCheckGameMs, 250)
  assert.equal(g.prepare(context({ clockGameMs: 249 }), h.value), null)
  assert.deepEqual(h.trace, [])
  const hidden = g.prepare(context({ generatorDisabled: true }), h.value)!
  assert.equal(hidden.birth, null)
  assert.equal(hidden.gate!.reason, 'disabled')
  assert.deepEqual(g.snapshot(), initial)
  hidden.apply()
  hidden.publish()
  assert.equal(g.snapshot().nextCheckGameMs, 3600250)
  for (let index = 0; index < 3; index++)
    assert.equal(g.prepare(context({ clockGameMs: 250 }), h.value), null, 'paused shared clock does not advance')
  const late = g.prepare(context({ clockGameMs: 9000000 }), h.value)!
  assert.equal(
    late.state.nextCheckGameMs,
    12600000,
    'native callback delay is relative to this check, not a burst of missed births',
  )
  assert.equal(late.birth!.createdAtGameMs, 9000000)
  late.rollback()
  assert.deepEqual(h.trace, ['prepare', 'discard'])
})
test('one staged real-host birth commits counts/sequence only after validation and publishes after the full transaction', () => {
  const g = kernel(),
    h = host(),
    initial = g.snapshot(),
    c = context(),
    tx = g.prepare(c, h.value)!
  assert.equal(tx.gate!.count, 1)
  assert.equal(tx.birth!.sequence, 1)
  assert.deepEqual(tx.birth!.location, [65, 130])
  assert.equal(tx.birth!.initialAiDueGameMs, 500)
  assert.match(tx.birth!.id, /^Owned\/Sector\/1\/2\/Npc\/generated-[a-f0-9]{64}\.json$/)
  assert.equal(Object.isFrozen(tx.birth!.location), true)
  assert.equal(Object.isFrozen(tx.state.births), true)
  assert.deepEqual(g.snapshot(), initial)
  assert.equal(h.live.size, 0)
  assert.deepEqual(h.messages, [])
  ;(c.sourceRect as any).x = 999
  ;(c as any).clockGameMs = 999999
  tx.apply()
  assert.equal(h.live.size, 1)
  assert.equal(g.snapshot().concurrent, 1)
  assert.equal(g.snapshot().nextBirthSequence, 2)
  assert.equal(g.snapshot().packedData, initial.packedData, 'IgnoreTotal16 leaves native source total zero')
  assert.deepEqual(h.trace, ['prepare', 'apply', 'validate'])
  assert.deepEqual(h.messages, [])
  assert.throws(() => tx.apply(), /replayed/)
  assert.equal(h.live.size, 1)
  assert.equal(g.snapshot().concurrent, 1, 'a replay never rewinds the first commit')
  tx.publish()
  assert.deepEqual(h.messages, [tx.birth!.id])
  assert.throws(() => tx.rollback(), /published/)
  const check = g.prepare(context({ clockGameMs: 3600250 }), h.value)!
  assert.equal(check.gate!.reason, 'concurrent-limit')
  assert.equal(check.birth, null)
  check.apply()
  check.publish()
  assert.equal(h.live.size, 1)
})
test('non-IgnoreTotal source updates packed count after apply while pure source configuration remains immutable', () => {
  const g = kernel({ packedData: packed({ flags: 3, maxTotal: 3, total: 1 }) }),
    h = host(),
    initial = g.snapshot(),
    tx = g.prepare(context(), h.value)!
  assert.equal(g.snapshot().packedData, initial.packedData)
  tx.apply()
  assert.equal(g.snapshot().packedData & 127, 2)
  assert.equal(g.definition.packedData & 127, 1)
  assert.deepEqual(g.validateCheckpoint(g.snapshot(), 250), g.snapshot())
  tx.rollback()
  assert.deepEqual(g.snapshot(), initial)
})
test('unused and committed rollback are one-use, clean reservations and restore the original source/host state', () => {
  const g = kernel(),
    h = host(),
    before = g.snapshot(),
    unused = g.prepare(context(), h.value)!
  assert.throws(() => g.prepare(context(), h.value), /pending/)
  assert.equal(h.allocations.size, 1)
  unused.rollback()
  unused.rollback()
  assert.equal(h.allocations.size, 0)
  assert.deepEqual(g.snapshot(), before)
  assert.throws(() => unused.apply(), /replayed/)
  const tx = g.prepare(context(), h.value)!
  tx.apply()
  assert.throws(() => tx.discard(), /roll back/)
  tx.preflightRollback!()
  tx.rollback()
  tx.rollback()
  assert.equal(h.live.size, 0)
  assert.equal(h.allocations.size, 0)
  assert.deepEqual(g.snapshot(), before)
  assert.equal(h.sourcePacked(), before.packedData)
  assert.throws(() => tx.apply(), /replayed/)
  assert.deepEqual(h.messages, [])
})
test('late host apply/validation faults rollback every staged effect, keep deadline/identity and prohibit transaction retry', () => {
  for (const kind of ['applyFault', 'validationFault'] as const) {
    const options = { [kind]: true },
      g = kernel(),
      h = host(options),
      before = g.snapshot(),
      tx = g.prepare(context(), h.value)!
    assert.throws(() => tx.apply(), /birth.*fault/)
    assert.equal(h.live.size, 0)
    assert.equal(h.allocations.size, 0)
    assert.deepEqual(g.snapshot(), before)
    assert.equal(h.sourcePacked(), before.packedData)
    assert.deepEqual(h.messages, [])
    assert.throws(() => tx.apply(), /replayed/)
    options[kind] = false
    const retry = g.prepare(context(), h.value)!
    assert.equal(retry.birth!.id, tx.birth!.id)
    retry.apply()
    retry.publish()
    assert.equal(h.live.size, 1)
  }
})
test('failed native duplication advances only the native check deadline, leaving no made-up birth or sequence', () => {
  const g = kernel(),
    h = host({ duplicationFailure: true }),
    tx = g.prepare(context(), h.value)!
  assert.equal(tx.birth, null)
  assert.equal(tx.state.nextBirthSequence, 1)
  tx.apply()
  tx.publish()
  assert.equal(g.snapshot().concurrent, 0)
  assert.deepEqual(g.snapshot().births, [])
  assert.equal(g.snapshot().nextCheckGameMs, 3600250)
  assert.deepEqual(h.trace, ['prepare'])
  assert.equal(h.live.size, 0)
})
test('captured participant methods resist replacement and rollback preflight preserves newer host state before kernel writes', () => {
  const g = kernel(),
    h = host(),
    tx = g.prepare(context(), h.value)!,
    changed: string[] = []
  for (const key of ['apply', 'rollback', 'discard', 'publish', 'assertApplied', 'preflightRollback'])
    h.participants[0][key] = () => changed.push(key)
  tx.apply()
  tx.rollback()
  assert.equal(h.live.size, 0)
  assert.deepEqual(changed, [])
  const second = g.prepare(context(), h.value)!
  second.apply()
  const committed = g.snapshot()
  const newer = { ...second.birth!, createdAtGameMs: 12345 }
  h.live.set(second.birth!.id, newer)
  assert.throws(() => second.rollback(), /newer host state/)
  assert.deepEqual(g.snapshot(), committed)
  assert.equal(h.live.get(second.birth!.id), newer)
  h.live.set(second.birth!.id, second.birth!)
  second.rollback()
  assert.equal(g.snapshot().concurrent, 0)
})
test('publication failure is irreversible, while unused or unpublished disposal releases resources', () => {
  const g = kernel(),
    h = host({ publicationFault: true }),
    tx = g.prepare(context(), h.value)!
  tx.apply()
  const state = g.snapshot()
  assert.throws(() => tx.publish(), /observer fault/)
  assert.deepEqual(g.snapshot(), state)
  assert.equal(h.live.size, 1)
  assert.throws(() => tx.rollback(), /published/)
  g.dispose()
  g.dispose()
  assert.equal(h.live.size, 1)
  assert.throws(() => g.prepare(context(), h.value), /closed/)
  for (const applied of [false, true]) {
    const other = kernel(),
      pending = host(),
      p = other.prepare(context(), pending.value)!
    if (applied) p.apply()
    other.dispose()
    assert.equal(pending.live.size, 0)
    assert.equal(pending.allocations.size, 0)
    assert.equal(other.snapshot().concurrent, 0)
    assert.throws(() => p.apply(), /replayed/)
  }
})
test('prepare faults and throwing discard release reservation without erasing newer kernel state or bypassing cleanup', () => {
  const g = kernel(),
    h = host({ discardFault: true }),
    tx = g.prepare(context(), h.value)!
  assert.throws(() => tx.rollback(), /cleanup fault/)
  assert.equal(h.allocations.size, 0)
  const next = g.prepare(context(), host().value)!
  next.rollback()
  const stale = kernel(),
    target = host(),
    p = stale.prepare(context(), target.value)!,
    newer = { ...stale.snapshot(), nextCheckGameMs: 123456 }
  ;(stale as any).state = newer
  assert.throws(() => p.apply(), /stale/)
  assert.equal(target.live.size, 0)
  assert.equal(target.allocations.size, 0)
  assert.deepEqual(stale.snapshot(), newer)
  assert.deepEqual(target.trace, ['prepare', 'discard'])
  const broken = kernel()
  assert.throws(
    () =>
      broken.prepare(context(), {
        prepareBirth() {
          throw new Error('prepare fault')
        },
      }),
    /prepare fault/,
  )
  broken.prepare(context(), host().value)!.rollback()
})
test('saved state restores exactly on the same/fresh world without birth callbacks or repeated grants and isolates worlds', () => {
  const one = kernel(),
    h = host(),
    tx = one.prepare(context(), h.value)!,
    empty = one.snapshot()
  tx.apply()
  tx.publish()
  const saved = one.snapshot(),
    two = kernel()
  assert.equal(two.snapshot().concurrent, 0)
  assert.equal(two.snapshot().nextBirthSequence, 1)
  const restore = two.prepareRestore(JSON.parse(JSON.stringify(saved)), 1000)
  assert.equal(two.snapshot().concurrent, 0)
  restore.apply()
  restore.publish()
  assert.deepEqual(two.snapshot(), saved)
  assert.throws(() => restore.apply(), /replayed/)
  const backwards = one.prepareRestore(empty, 250)
  backwards.apply()
  assert.deepEqual(one.snapshot(), empty)
  backwards.rollback()
  assert.deepEqual(one.snapshot(), saved)
  const snapshot = one.snapshot()
  ;(snapshot.births as Birth[]).splice(0)
  assert.deepEqual(one.snapshot(), saved)
  const later = one.prepareRestore(empty, 250)
  later.apply()
  later.publish()
  assert.deepEqual(one.snapshot(), empty)
  const repeat = one.prepare(context(), host().value)!
  assert.equal(repeat.birth!.id, saved.births[0].id)
  repeat.rollback()
})
test('malformed or incompatible saved identities/counts/phases/deadlines reject before changing state', () => {
  const g = kernel(),
    h = host(),
    tx = g.prepare(context(), h.value)!
  tx.apply()
  tx.publish()
  const saved = g.snapshot()
  for (const kind of [
    'content',
    'source',
    'extra',
    'group',
    'total',
    'count',
    'sequence',
    'duplicate',
    'birth-id',
    'map',
    'position',
    'negative-deadline',
    'future-deadline',
    'birth-clock',
    'phase',
  ]) {
    const bad: any = structuredClone(saved)
    if (kind === 'content') bad.contentIdentity = 'b'.repeat(64)
    if (kind === 'source') bad.sourceId = 'other'
    if (kind === 'extra') bad.extra = true
    if (kind === 'group') bad.packedData ^= 1 << 19
    if (kind === 'total') bad.packedData |= 1
    if (kind === 'count') bad.concurrent = 2
    if (kind === 'sequence') bad.nextBirthSequence++
    if (kind === 'duplicate') {
      bad.births.push(bad.births[0])
      bad.nextBirthSequence++
    }
    if (kind === 'birth-id') bad.births[0].id = 'other'
    if (kind === 'map') bad.births[0].mapId = 'other'
    if (kind === 'position') bad.births[0].location[0]++
    if (kind === 'negative-deadline') bad.nextCheckGameMs = -1
    if (kind === 'future-deadline') bad.nextCheckGameMs = 3601000
    if (kind === 'birth-clock') bad.births[0].createdAtGameMs = 251
    if (kind === 'phase') bad.births[0].initialAiDueGameMs++
    assert.throws(() => g.prepareRestore(bad, 250), /checkpoint|saved/, kind)
    assert.deepEqual(g.snapshot(), saved)
  }
  const restore = g.prepareRestore(saved, 250)
  restore.rollback()
  assert.throws(() => g.validateCheckpoint(saved, -1), /checkpoint/)
})

const asyncHostChild = String.raw`
  const assert = require('node:assert/strict'), fs = require('node:fs'), Module = require('node:module');
  const compiled = new Module('isolated-original-generator.cjs', module);
  compiled.filename = 'isolated-original-generator.cjs';
  compiled._compile(fs.readFileSync(0, 'utf8'), compiled.filename);
  const OriginalGenerator = compiled.exports.default, mode = process.argv[1];
  const generator = new OriginalGenerator({ contentIdentity: 'a'.repeat(64), sourceId: 'Owned/Sector/1/2/Npc/owned-seed.json',
    mapId: 'Owned', location: [65, 130], packedData: -1200603008, npcFlags: 0x680042 },
    { clockGameMs: 0, nearestDistance: 0, concurrent: 0 });
  const context = { clockGameMs: 250, nearestDistance: 0, day: true, generatorDisabled: false,
    sourceRect: { x: 50, y: 50, width: 10, height: 20 }, viewports: [{ x: 100, y: 100, width: 50, height: 50 }],
    visibility: 'original-single-viewport' };
  const baseline = generator.snapshot(), seen = new Set();
  let reserved = 0, active = 0, discarded = 0, published = 0, unhandled = 0;
  process.on('unhandledRejection', () => { unhandled++; });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  function badResult(key) {
    if (seen.has(key)) return;
    if (mode === key + '-reject' || mode === 'prepare-malformed' && key === 'discard' || mode === 'prepare-late-discard-reject' && key === 'discard') {
      seen.add(key); return Promise.reject(new Error('owned invalid async ' + key));
    }
    if (mode === key + '-resolve') { seen.add(key); return Promise.resolve(); }
  }
  function participant() {
    reserved++;
    let applied = false, disposed = false;
    return {
      apply() { applied = true; active++; return badResult('apply'); },
      assertApplied(state) { assert.equal(active, 1); assert.equal(state.concurrent, 1); return badResult('assertApplied'); },
      preflightRollback() { return badResult('preflightRollback'); },
      rollback() { const result = badResult('rollback'); if (result !== undefined) return result; if (applied) { active--; applied = false; } },
      discard() {
        assert.equal(applied, false); if (!disposed) { reserved--; discarded++; disposed = true; }
        if (mode === 'prepare-late-discard-throw') throw new Error('owned late disposal fault');
        return badResult('discard');
      },
      publish() { published++; return badResult('publish'); },
    };
  }
  const host = { prepareBirth() {
    if (mode === 'prepare-reject') return Promise.reject(new Error('owned async preparation fault'));
    if (mode.startsWith('prepare-late')) return tick().then(() => participant());
    if (mode === 'prepare-thenable-reject') return { then(_resolve, reject) { setImmediate(() => reject(new Error('owned thenable fault'))); } };
    if (mode === 'prepare-thenable-late') return { then(resolve) { setImmediate(() => resolve(participant())); } };
    const value = participant(); if (mode === 'prepare-malformed') delete value.apply; return value;
  } };
  (async () => {
    if (mode.startsWith('prepare-')) {
      assert.throws(() => generator.prepare(context, host), /synchronously|participant apply/);
      assert.deepEqual(generator.snapshot(), baseline);
      generator.dispose();
    } else {
      const tx = generator.prepare(context, host);
      assert.equal(reserved, 1); assert.equal(active, 0);
      if (mode.startsWith('apply-') || mode.startsWith('assertApplied-')) {
        assert.throws(() => tx.apply(), /synchronously/);
        assert.deepEqual(generator.snapshot(), baseline); assert.equal(active, 0); assert.equal(reserved, 0);
        assert.throws(() => tx.apply(), /replayed/);
      } else if (mode.startsWith('preflightRollback-')) {
        tx.apply(); const committed = generator.snapshot();
        assert.throws(() => tx.preflightRollback(), /synchronously/);
        assert.deepEqual(generator.snapshot(), committed); assert.equal(active, 1);
        tx.rollback(); assert.deepEqual(generator.snapshot(), baseline);
      } else if (mode.startsWith('rollback-')) {
        tx.apply(); const committed = generator.snapshot();
        assert.throws(() => tx.rollback(), /synchronously/);
        assert.deepEqual(generator.snapshot(), committed); assert.equal(active, 1);
        tx.rollback(); assert.deepEqual(generator.snapshot(), baseline);
      } else if (mode.startsWith('discard-')) {
        assert.throws(() => tx.rollback(), /synchronously/);
        assert.deepEqual(generator.snapshot(), baseline); assert.equal(reserved, 0);
        const retry = generator.prepare(context, host); retry.rollback();
      } else if (mode.startsWith('publish-')) {
        tx.apply(); const committed = generator.snapshot();
        assert.throws(() => tx.publish(), /synchronously/);
        assert.deepEqual(generator.snapshot(), committed); assert.equal(active, 1); assert.equal(published, 1);
        assert.throws(() => tx.rollback(), /published/);
      } else assert.fail('unknown child mode ' + mode);
      generator.dispose();
    }
    await tick(); await tick(); await tick();
    assert.equal(unhandled, 0);
    const committed = mode.startsWith('publish-');
    assert.equal(active, committed ? 1 : 0); assert.equal(reserved, committed ? 1 : 0);
    if (mode.includes('-late') || mode === 'prepare-malformed') assert.equal(discarded, 1, 'late or rejected preparation releases its real reservation');
    process.stdout.write(JSON.stringify({ ok: true, mode, reserved, active, discarded, published, unhandled }));
  })().catch(error => { console.error(error); process.exitCode = 1; });
`
for (const mode of [
  'prepare-reject',
  'prepare-late',
  'prepare-late-discard-reject',
  'prepare-late-discard-throw',
  'prepare-thenable-reject',
  'prepare-thenable-late',
  'prepare-malformed',
  'apply-reject',
  'apply-resolve',
  'assertApplied-reject',
  'preflightRollback-reject',
  'rollback-reject',
  'discard-reject',
  'publish-reject',
]) {
  test(`isolated async host rejection and cleanup: ${mode}`, () => {
    const childEnvironment = { ...process.env }
    delete childEnvironment.NODE_TEST_CONTEXT
    delete childEnvironment.NODE_CHANNEL_FD
    delete childEnvironment.NODE_CHANNEL_SERIALIZATION_MODE
    const result = spawnSync(process.execPath, ['--unhandled-rejections=strict', '-e', asyncHostChild, mode], {
      input: bundleSource,
      encoding: 'utf8',
      timeout: 3000,
      env: childEnvironment,
    })
    assert.equal(result.error, undefined)
    assert.equal(result.signal, null)
    assert.equal(result.status, 0, `${mode}: ${result.stderr}`)
    assert.equal(result.stderr, '')
    const receipt = JSON.parse(result.stdout)
    assert.equal(receipt.ok, true)
    assert.equal(receipt.unhandled, 0)
    assert.equal(receipt.reserved, mode.startsWith('publish-') ? 1 : 0)
  })
}
