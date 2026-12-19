// SPDX-License-Identifier: GPL-3.0-or-later
// Owned canonical counts exercise the bridge, not an independent CP grant.
import type { OriginalCampaignDefinition } from '../dist-types/server/dialogue/OriginalCampaignContent'
import type { OriginalCampaignHost } from '../dist-types/server/authority/OriginalCampaignState'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Campaign: typeof import('../dist-types/server/authority/OriginalCampaignState').default,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Campaign} from './server/authority/OriginalCampaignState';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-campaign-skills.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ Campaign, Engine } = compiled.exports)
})
const definition = (): OriginalCampaignDefinition => ({
  contentIdentity: 'a'.repeat(64),
  statePolicy: 'world-module-shared-v1',
  difficulty: 1,
  storyState: 0,
  players: ['pc', 'other'].map(id => ({
    id,
    alignment: 0,
    skills: Array.from({ length: 12 }, (_, index) => (index === 0 ? 0x80000100 : 0)),
  })),
  quests: [{ id: 1000, experience: 0, alignmentAdjustment: 0 }],
  rumorIds: [],
  areas: [],
})
const counts = (first = 0, second = 0): readonly number[] =>
  Object.freeze(Array.from({ length: 12 }, (_, index) => (index === 0 ? first : index === 1 ? second : 0)))
const resources = new Set<() => void>()
afterEach(async () => {
  for (const close of resources) close()
  resources.clear()
  await new Promise<void>(resolve => setImmediate(resolve))
})

function fixture(bind = true) {
  const state = new Campaign(definition()),
    effective: number[] = [],
    pending = new WeakMap<ScriptTransactionDraft, { before: readonly number[]; after: readonly number[] }>()
  let current = counts(),
    reads = 0
  const read = (draft?: ScriptTransactionDraft) => {
    reads++
    return draft ? (pending.get(draft)?.after ?? current) : current
  }
  if (bind) state.bindSkillPoints('pc', read)
  const engine = new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft: draft => state.finalizeDraft(draft),
    },
    resolver: { contentIdentity: 'owned-campaign-skill-bridge', resolve: () => undefined },
  })
  const training: Pick<OriginalCampaignHost, 'effectiveBasicSkill' | 'trainingChanged'> = {
    effectiveBasicSkill(_player, _skill, packed) {
      effective.push(packed)
      return Math.min(20, (packed & 0x3f) * 4)
    },
    trainingChanged() {},
  }
  const close = () => {
    engine.dispose()
    state.dispose()
  }
  resources.add(close)
  return {
    state,
    engine,
    training,
    effective,
    read,
    get current() {
      return current
    },
    get reads() {
      return reads
    },
    install(value: readonly number[]) {
      current = value
    },
    stage(draft: ScriptTransactionDraft, value: readonly number[]) {
      assert.equal(pending.has(draft), false)
      const row = { before: current, after: value }
      pending.set(draft, row)
      let applied = false
      draft.enlist({
        apply() {
          assert.equal(current === row.before, true)
          current = row.after
          applied = true
        },
        rollback() {
          if (applied) {
            assert.equal(current === row.after, true)
            current = row.before
            applied = false
          }
        },
      })
    },
    prepare(action: (draft: ScriptTransactionDraft) => void) {
      return engine.prepareDraft(action)
    },
    close,
  }
}
const proof = (points: readonly number[]) => ({ skillPoints: [{ playerId: 'pc', points }] })
const low = (state: InstanceType<typeof Campaign>, id = 'pc') => state.player(id).skills.map(word => word & 0x3f)
const mutableSnapshot = (state: InstanceType<typeof Campaign>): any => structuredClone(state.snapshot())

test('unbound campaign keeps exact legacy snapshots and rejects point-bit changes', () => {
  const f = fixture(false),
    before = f.state.snapshot(),
    wire = mutableSnapshot(f.state)
  assert.equal(f.state.snapshot() === before, true)
  wire.players[1]!.skills = [1, ...wire.players[1]!.skills.slice(1)]
  assert.throws(() => f.state.validateCheckpoint(wire), /skill-point/)
  const restored = f.state.prepareRestore(before)
  restored.apply()
  restored.rollback()
  assert.equal(f.state.snapshot() === before, true)
  assert.throws(() => f.state.prepareRestore(before, undefined, proof(counts())), /complete/)
})

test('binding proves the source baseline once and projects fresh detached canonical counts', () => {
  const f = fixture(false)
  assert.throws(() => f.state.bindSkillPoints('missing', f.read), /unknown/)
  f.install(counts(1))
  assert.throws(() => f.state.bindSkillPoints('pc', f.read), /baseline/)
  f.install(counts())
  f.state.bindSkillPoints('pc', f.read)
  assert.throws(() => f.state.bindSkillPoints('pc', f.read), /already-bound/)
  f.install(counts(2, 3))
  const saved = f.state.snapshot(),
    pc = f.state.player('pc')
  assert.deepEqual(low(f.state), counts(2, 3))
  assert.equal(pc.skills[0], 0x80000102)
  assert.equal(Object.isFrozen(saved.players[1]!.skills), true)
  assert.equal(Object.isFrozen(pc.skills), true)
  f.install(counts(4))
  assert.equal(saved.players[1]!.skills[0], 0x80000102)
  assert.equal(f.state.player('pc').skills[0], 0x80000104)
})

test('same-draft training uses staged canonical points and preserves every nontraining packed bit', () => {
  const f = fixture()
  const transaction = f.prepare(draft => {
    f.stage(draft, counts(3))
    assert.equal(f.state.player('pc', draft).skills[0], 0x80000103)
    assert.equal(f.state.player('pc').skills[0], 0x80000100)
    assert.equal(f.state.train('pc', 0, 1, draft, f.training), 1)
    assert.equal(f.state.train('pc', 0, 2, draft, f.training), 2)
    assert.equal(f.state.train('pc', 0, 3, draft, f.training), 2)
    assert.equal(f.state.player('pc', draft).skills[0], 0x80000183)
  })
  assert.deepEqual(
    f.effective.map(word => word >>> 0),
    [0x80000103, 0x80000143, 0x80000183],
  )
  transaction.commit()
  assert.equal(f.state.player('pc').skills[0], 0x80000183)
  f.install(counts(4))
  assert.equal(f.state.player('pc').skills[0], 0x80000184)
})

test('training can precede the canonical draft participant without copying its low bits into campaign state', () => {
  const f = fixture()
  f.install(counts(1))
  const transaction = f.prepare(draft => {
    assert.equal(f.state.train('pc', 0, 1, draft, f.training), 1)
    f.stage(draft, counts(2))
  })
  transaction.commit()
  assert.equal(f.state.player('pc').skills[0], 0x80000142)
  transaction.rollback()
  assert.deepEqual(low(f.state), counts(1))
  assert.equal(f.state.skillTraining('pc', 0), 0)
})

test('a real ScriptEngine late failure rolls canonical points, training and RNG back together', () => {
  const f = fixture(),
    initial = f.engine.snapshot()
  const transaction = f.prepare(draft => {
    f.stage(draft, counts(3))
    draft.random(1, 100)
    f.state.train('pc', 0, 1, draft, f.training)
    draft.enlist({
      apply() {
        throw Error('owned late skill failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => transaction.commit(), /owned late skill failure/)
  assert.deepEqual(low(f.state), counts())
  assert.equal(f.state.skillTraining('pc', 0), 0)
  assert.deepEqual(f.engine.snapshot(), initial)
})

test('same-host rewind requires the validated canonical candidate and installs no independent point grant', () => {
  const f = fixture(),
    baseline = f.state.snapshot()
  f.install(counts(3))
  f.prepare(draft => {
    f.state.train('pc', 0, 1, draft, f.training)
  }).commit()
  assert.throws(() => f.state.prepareRestore(baseline), /skill-point/)
  const stale = f.state.prepareRestore(baseline, undefined, proof(counts()))
  assert.throws(() => stale.apply(), /installed canonical/)
  assert.deepEqual(low(f.state), counts(3))
  assert.equal(f.state.skillTraining('pc', 0), 1)
  const restore = f.state.prepareRestore(baseline, undefined, proof(counts()))
  const old = f.current
  f.install(counts())
  restore.apply()
  assert.deepEqual(low(f.state), counts())
  assert.equal(f.state.skillTraining('pc', 0), 0)
  restore.preflightRollback!()
  restore.rollback()
  f.install(old)
  assert.deepEqual(low(f.state), counts(3))
  assert.equal(f.state.skillTraining('pc', 0), 1)
})

test('fresh restore validates duplicate point witnesses, detaches input and reuses only campaign training/high bits', () => {
  const source = fixture()
  source.install(counts(5, 2))
  source
    .prepare(draft => {
      source.state.train('pc', 0, 1, draft, source.training)
      source.state.advanceStory(4, draft)
    })
    .commit()
  const wire = mutableSnapshot(source.state),
    fresh = fixture(),
    expected = counts(5, 2),
    options = proof([...expected])
  assert.throws(() => fresh.state.prepareRestore(wire), /skill-point/)
  const restore = fresh.state.prepareRestore(wire, undefined, options)
  ;(options.skillPoints[0]!.points as number[])[0] = 0
  wire.players[1]!.skills = [...counts()]
  fresh.install(expected)
  restore.apply()
  assert.deepEqual(fresh.state.snapshot(), source.state.snapshot())
  fresh.install(counts(1))
  assert.equal(fresh.state.player('pc').skills[0], 0x80000141)
  assert.throws(() => restore.rollback(), /installed canonical/)
  fresh.install(expected)
  restore.rollback()
  fresh.install(counts())
  assert.equal(fresh.state.storyState(), 0)
  assert.deepEqual(low(fresh.state), counts())
  assert.equal(fresh.state.skillTraining('pc', 0), 0)
})

test('saved low-bit forgery, unrelated packed bits and incomplete or foreign restore proofs reject', () => {
  const f = fixture()
  f.install(counts(2))
  const saved = f.state.snapshot()
  for (const mask of [1, 0x100, 0x80000000]) {
    const wire = mutableSnapshot(f.state)
    wire.players[1]!.skills = wire.players[1]!.skills.map((word: number, index: number) =>
      index ? word : (word ^ mask) >>> 0,
    )
    assert.throws(() => f.state.validateCheckpoint(wire, undefined, proof(counts(2))), /packed flag/)
  }
  for (const options of [
    { skillPoints: [] },
    { skillPoints: [{ playerId: 'other', points: counts(2) }] },
    {
      skillPoints: [
        { playerId: 'pc', points: counts(2) },
        { playerId: 'pc', points: counts(2) },
      ],
    },
  ]) {
    assert.throws(() => f.state.prepareRestore(saved, undefined, options), /canonical|complete/)
  }
  const wire = mutableSnapshot(f.state)
  wire.players[0]!.skills = [1, ...wire.players[0]!.skills.slice(1)]
  assert.throws(() => f.state.validateCheckpoint(wire), /skill-point/)
})

test('reader admission rejects async, proxy and accessor data without invoking their untrusted behavior', () => {
  const f = fixture(false)
  let called = 0
  const asyncReader = async () => {
    called++
    return counts()
  }
  assert.throws(() => Reflect.apply(f.state.bindSkillPoints, f.state, ['pc', asyncReader]), /synchronous/)
  const proxy = new Proxy(() => counts(), {
    apply() {
      called++
      return counts()
    },
  })
  assert.throws(() => f.state.bindSkillPoints('pc', proxy), /synchronous/)
  const accessor = [...counts()]
  Object.defineProperty(accessor, '0', {
    get() {
      called++
      return 0
    },
  })
  assert.throws(() => f.state.bindSkillPoints('pc', () => accessor), /own six-bit/)
  assert.equal(called, 0)
  for (const value of [counts().slice(0, 11), [...counts(), 0], [64, ...counts().slice(1)], [-1, ...counts().slice(1)]])
    assert.throws(() => f.state.bindSkillPoints('pc', () => value), /counts|six-bit/)
  f.state.bindSkillPoints('pc', f.read)
  f.install([0.5, ...counts().slice(1)])
  assert.throws(() => f.state.snapshot(), /six-bit/)
})

test('reentrant canonical readers fail before observing campaign state and the guard releases after failure', () => {
  const f = fixture(false)
  let mode: 'valid' | 'reenter' = 'valid'
  f.state.bindSkillPoints('pc', () => {
    if (mode === 'reenter') f.state.snapshot()
    return counts()
  })
  mode = 'reenter'
  assert.throws(() => f.state.snapshot(), /reentered/)
  assert.throws(
    () =>
      f.prepare(draft => {
        try {
          f.state.train('pc', 0, 1, draft, f.training)
        } catch {}
      }),
    /reentered/,
  )
  mode = 'valid'
  assert.deepEqual(low(f.state), counts())
})

test('binding supersedes older prepared state and disposal revokes retained participants and readers', () => {
  const f = fixture(false),
    old = f.prepare(draft => f.state.advanceStory(1, draft))
  f.state.bindSkillPoints('pc', f.read)
  assert.throws(() => old.commit(), /superseded/)
  const pending = f.state.prepareRestore(f.state.snapshot()),
    reads = f.reads
  f.state.dispose()
  assert.throws(() => pending.apply(), /disposed/)
  assert.throws(() => f.state.snapshot(), /disposed/)
  assert.throws(() => f.state.player('pc'), /disposed/)
  assert.throws(() => f.state.bindSkillPoints('other', f.read), /disposed/)
  assert.equal(f.reads, reads)
})

test('canonical candidate getters and returned thenables never become executable restore data', async () => {
  const f = fixture()
  let touched = 0
  const options = Object.defineProperty({}, 'skillPoints', {
    enumerable: true,
    get() {
      touched++
      return []
    },
  })
  assert.throws(
    () => Reflect.apply(f.state.prepareRestore, f.state, [f.state.snapshot(), undefined, options]),
    /own data/,
  )
  const row = Object.defineProperties(
    {},
    {
      playerId: { enumerable: true, value: 'pc' },
      points: {
        enumerable: true,
        get() {
          touched++
          return counts()
        },
      },
    },
  )
  assert.throws(
    () => Reflect.apply(f.state.prepareRestore, f.state, [f.state.snapshot(), undefined, { skillPoints: [row] }]),
    /candidate/,
  )
  assert.equal(touched, 0)
  const second = fixture(false)
  assert.throws(
    () =>
      Reflect.apply(second.state.bindSkillPoints, second.state, [
        'pc',
        () => Promise.reject(Error('owned rejected point result')),
      ]),
    /counts/,
  )
  await new Promise<void>(resolve => setImmediate(resolve))
})
