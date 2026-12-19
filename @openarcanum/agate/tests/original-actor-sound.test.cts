// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric facts; real ScriptEngine drafts cover saved native RNG and
// rollback. These tests grant no Source current-PC, Motion or playback authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Host = import('../src/server/authority/OriginalActorSound').OriginalActorSoundHost
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: typeof import('../src/server/authority/OriginalActorSound') &
  typeof import('../src/shared/entity/OriginalCurrentAid') & {
    Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
  }
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalActorSound';export * from './shared/entity/OriginalCurrentAid';export {default as Engine} from './shared/scripting/ScriptEngine';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const rejected = { code: 'UNSUPPORTED_ORIGINAL_ACTOR_SOUND' }
function fixture(changes: Partial<Host> = {}) {
  const calls: string[] = [],
    values = { type: 16, pc: 'pc' as string | null, flags: 0, aid: 0x28103010, material: 0, roll: 2, effect: 100 }
  const host: Host = {
    guard: action => action(),
    objectType(id) {
      calls.push('type:' + id)
      return values.type
    },
    currentPc() {
      calls.push('pc')
      return values.pc
    },
    objectFlags(id) {
      calls.push('flags:' + id)
      return values.flags
    },
    soundEffect(id) {
      calls.push('effect:' + id)
      return values.effect
    },
    currentAid(id) {
      calls.push('aid:' + id)
      return values.aid
    },
    location(id) {
      calls.push('location:' + id)
      return { low: 90219, high: 84163 }
    },
    terrainSoundType(at) {
      calls.push(`tile:${at.low}:${at.high}`)
      return values.material
    },
    random(a, b) {
      calls.push(`rng:${a}:${b}`)
      return values.roll
    },
    ...changes,
  }
  return {
    calls,
    values,
    host,
    lookup: (actor: string | null = 'npc', selector = 7) => api.lookupOriginalActorSound(host, actor, selector),
  }
}
test('null/noncritter/current-PC/Off gates retain native lazy ordering and never draw', () => {
  const f = fixture()
  assert.equal(f.lookup(null), -1)
  assert.deepEqual(f.calls, [])
  f.values.type = 3
  assert.equal(f.lookup(), -1)
  assert.deepEqual(f.calls, ['type:npc'])
  f.calls.length = 0
  f.values.type = 16
  f.values.pc = null
  assert.equal(f.lookup(), -1)
  assert.deepEqual(f.calls, ['type:npc', 'pc'])
  f.calls.length = 0
  f.values.pc = 'pc'
  f.values.flags = 2
  assert.equal(f.lookup(), -1)
  assert.deepEqual(f.calls, ['type:npc', 'pc', 'flags:pc'])
})
test('current-PC Base Off alone gates lookup; Destroyed and Spell flags are not consulted', () => {
  const f = fixture({
    objectFlags(id) {
      assert.equal(id, 'pc')
      return 1
    },
  })
  Object.assign(f.host, {
    spellFlags() {
      throw Error('wrong field14')
    },
    playbackEnabled() {
      throw Error('lookup precedes playback')
    },
  })
  assert.equal(f.lookup(), 2906)
  assert.equal(f.calls.filter(x => x.startsWith('rng:')).length, 1)
})
test('non7 selectors read SOUND_EFFECT only after actor/current-PC gates, with signed wrap and no RNG', () => {
  const f = fixture()
  assert.equal(f.lookup('npc', -3), 97)
  assert.deepEqual(f.calls, ['type:npc', 'pc', 'flags:pc', 'effect:npc'])
  f.values.effect = 0x7fffffff
  assert.equal(f.lookup('npc', 1), -0x80000000)
  f.values.effect = -0x80000000
  assert.equal(f.lookup('npc', -1), 0x7fffffff)
})
test('all six actual material indexes preserve lookup order and one inclusive0..3 draw', () => {
  const expected = [2904, 2912, 2916, 2920, 2928, 2932],
    f = fixture()
  for (let material = 0; material < 6; material++)
    for (let roll = 0; roll < 4; roll++) {
      f.calls.length = 0
      f.values.material = material
      f.values.roll = roll
      assert.equal(f.lookup(), expected[material]! + roll)
      assert.deepEqual(f.calls, [
        'type:npc',
        'pc',
        'flags:pc',
        'aid:npc',
        'location:npc',
        'tile:90219:84163',
        'rng:0:3',
      ])
    }
})
test('armor3 adds4 only on materials0/3/5; plate4/6 bypass tile lookup and still draw', () => {
  const bases = [2904, 2912, 2916, 2920, 2928, 2932],
    f = fixture()
  f.values.aid = 0x28303010
  for (let material = 0; material < 6; material++) {
    f.values.material = material
    assert.equal(f.lookup(), bases[material]! + 2 + ([0, 3, 5].includes(material) ? 4 : 0))
  }
  for (const armor of [4, 6]) {
    f.calls.length = 0
    f.values.aid = 0x28003010 | (armor << 20)
    f.values.material = 999
    assert.equal(f.lookup(), 2902)
    assert.deepEqual(f.calls, ['type:npc', 'pc', 'flags:pc', 'aid:npc', 'rng:0:3'])
  }
})
test('armor decoder uses exact Critter4/Monster3 bits and zero for every other family', () => {
  for (let family = 0; family < 16; family++)
    for (let armor = 0; armor < 16; armor++) {
      const word = ((family << 28) | (armor << 20) | 0x103010) >>> 0
      assert.equal(api.originalCurrentAidArmor(word), family === 2 ? armor | 1 : family === 12 ? (armor | 1) & 7 : 0)
    }
  const f = fixture()
  f.values.aid = 0xc8c03010
  assert.equal(f.lookup(), 2902, 'Monster armor4 ignores species bit23')
  f.values.aid = 0xd0403010
  assert.equal(f.lookup(), 2906, 'UniqueNpc is not decoded as armor4')
})
test('unsupported sound material, missing reached ports and invalid draws refuse before an invented result', () => {
  for (const material of [-1, 6, NaN, 1.5]) {
    const f = fixture()
    f.values.material = material
    assert.throws(() => f.lookup(), rejected)
    assert.equal(
      f.calls.some(x => x.startsWith('rng:')),
      false,
    )
  }
  for (const name of ['currentAid', 'location', 'terrainSoundType', 'random'] as const) {
    const f = fixture()
    delete f.host[name]
    assert.throws(() => f.lookup(), rejected)
  }
  const event = fixture()
  delete event.host.soundEffect
  assert.throws(() => event.lookup('npc', 3), rejected)
  for (const roll of [-1, 4, NaN, 1.5]) {
    const f = fixture()
    f.values.roll = roll
    assert.throws(() => f.lookup(), rejected)
  }
})
test('every reached asynchronous fact, including the guard, is rejected synchronously', () => {
  const cases = [
    'objectType',
    'currentPc',
    'objectFlags',
    'currentAid',
    'location',
    'terrainSoundType',
    'random',
    'soundEffect',
    'guard',
  ] as const
  for (const name of cases) {
    const f = fixture()
    Object.assign(f.host, { [name]: () => Promise.resolve(0) })
    assert.throws(() => f.lookup('npc', name === 'soundEffect' ? 1 : 7), rejected)
  }
})
function world() {
  return new api.Engine({
    seed: 123,
    randomProfile: 'original-lcg15-v1',
    resolver: {
      contentIdentity: 'owned-actor-sound-v1',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject() {
        return null
      },
      isOff() {
        return false
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
    },
  })
}
function staged(draft: Draft) {
  const f = fixture({ guard: action => draft.guard(action), random: (a, b) => draft.random(a, b) })
  return f.lookup()
}
const next = (seed: number) => Number((BigInt(seed) * 1664525n + 1013904223n) & 0xffffffffn)
const sound = (seed: number) => 2904 + (((next(seed) >>> 8) & 0x7fff) % 4)
function commit(tx: ReturnType<InstanceType<typeof api.Engine>['prepareDraft']>) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
test('muted lookup consumes genuine saved native RNG, with identical continuation after fresh-engine restore', () => {
  const engine = world(),
    fresh = world(),
    before = engine.snapshot()
  let first = -1
  const tx = engine.prepareDraft(draft => {
    first = staged(draft)
  })
  assert.equal(first, sound(123))
  assert.deepEqual(engine.snapshot(), before)
  commit(tx)
  const saved = engine.snapshot()
  assert.equal(saved.rng, next(123))
  assert.equal(saved.clockMs, before.clockMs)
  commit(fresh.prepareRestore(saved))
  let a = -1,
    b = -1
  commit(
    engine.prepareDraft(draft => {
      a = staged(draft)
    }),
  )
  commit(
    fresh.prepareDraft(draft => {
      b = staged(draft)
    }),
  )
  assert.equal(a, sound(saved.rng))
  assert.equal(b, a)
  assert.deepEqual(fresh.snapshot(), engine.snapshot())
  engine.dispose()
  fresh.dispose()
})
test('late world-apply failure rewinds genuine RNG and successful retry draws the same sound once', () => {
  const engine = world(),
    before = engine.snapshot()
  let failed = -1,
    retried = -1
  const tx = engine.prepareDraft(draft => {
    failed = staged(draft)
    draft.enlist({
      apply() {
        throw Error('owned late sound failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late sound failure/)
  assert.deepEqual(engine.snapshot(), before)
  assert.equal(engine.failure, null)
  commit(
    engine.prepareDraft(draft => {
      retried = staged(draft)
    }),
  )
  assert.equal(retried, failed)
  assert.equal(engine.snapshot().rng, next(123))
  engine.dispose()
})
test('caught bad material poisons the actual shared guard and rolls back an earlier sound draw', () => {
  const engine = world(),
    before = engine.snapshot()
  assert.throws(
    () =>
      engine.prepareDraft(draft => {
        staged(draft)
        const f = fixture({ guard: action => draft.guard(action), random: (a, b) => draft.random(a, b) })
        f.values.material = 6
        try {
          f.lookup()
        } catch {
          /* The draft must remain poisoned. */
        }
      }),
    /sound material|poisoned|failed/,
  )
  assert.deepEqual(engine.snapshot(), before)
  engine.dispose()
})
export type {}
