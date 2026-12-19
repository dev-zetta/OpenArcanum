// SPDX-License-Identifier: GPL-3.0-or-later
// Owned pure ports and a genuine ScriptEngine guard only; no Source actor,
// native4B8040 mode, physical writer or goal/timer admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalActorRotation'",
          "export {originalCurrentAidRotation} from './shared/entity/OriginalCurrentAid'",
          "export {setOriginalEyeCandyArtRotation} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-actor-rotation.ts',
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(rotation = 0) {
  const events: any[] = [],
    state = {
      word: ((0x2a8f07db & 0xffffc7ff) | (rotation << 11)) >>> 0,
      goal: 0xffffffff,
      flags: 0,
      type: 16,
      critter: 0,
      combat: 0,
      active: true,
      mode: 0,
      validation: 0,
      location: [12, 34],
      offset: [4, -2],
    },
    host: any = {
      guard: <T,>(action: () => T) => action(),
      spellFlags() {
        events.push('flags')
        return state.flags
      },
      objectType() {
        events.push('type')
        return state.type
      },
      critterFlags() {
        events.push('critter')
        return state.critter
      },
      currentAid() {
        events.push(['current', state.word])
        return state.word
      },
      combatMode() {
        events.push('combat')
        return state.combat
      },
      isActiveActor(id: string) {
        events.push(['active', id])
        return state.active
      },
      rotationMode() {
        events.push('mode')
        return state.mode
      },
      // Owned family2 arithmetic port, not a claim that all ART families share
      // this mask. Production composition remains the mandatory native port.
      withRotation(raw: number, next: number) {
        events.push(['compose', raw, next])
        return ((raw & 0xffffc7ff) | (next << 11)) >>> 0
      },
      validateArt(raw: number) {
        events.push(['validate', raw])
        return state.validation
      },
      setCurrentAid(id: string, raw: number) {
        events.push(['set', id, raw])
        state.word = raw
        return false
      },
      storeGoalAid(raw: number) {
        events.push(['goal', raw])
        state.goal = raw
        return false
      },
    }
  return { events, state, host }
}
test('all64 direction pairs preserve signed half-turn ties and distinguish ordinary, immediate and cleanup plans', () => {
  const expected = [
    [null, 1, 1, 1, 1, 7, 7, 7],
    [0, null, 2, 2, 2, 2, 0, 0],
    [1, 1, null, 3, 3, 3, 3, 1],
    [2, 2, 2, null, 4, 4, 4, 4],
    [3, 3, 3, 3, null, 5, 5, 5],
    [6, 4, 4, 4, 4, null, 6, 6],
    [7, 7, 5, 5, 5, 5, null, 7],
    [0, 0, 0, 6, 6, 6, 6, null],
  ]
  let checked = 0
  for (let current = 0; current < 8; current++)
    for (let target = 0; target < 8; target++) {
      const plan = api.planOriginalActorRotation(current, target, 'ordinary')
      assert.equal(Object.isFrozen(plan), true)
      assert.deepEqual(
        [plan.current, plan.requested, plan.next, plan.nativeReturn],
        [current, target, expected[current]![target], current === target ? 0 : 1],
      )
      for (const mode of ['immediate', 'cleanup']) {
        const other = api.planOriginalActorRotation(current, target, mode)
        assert.deepEqual(
          [other.next, other.nativeReturn],
          [current === target ? null : target, mode === 'cleanup' ? 1 : 0],
        )
      }
      const f = fixture(current),
        before = f.state.word,
        result = api.stepOriginalActorRotation(f.host, 'owned:npc', target)
      assert.equal(result.nativeReturn, current === target ? 0 : 1)
      assert.equal(
        api.originalCurrentAidRotation(f.state.word),
        current === target ? current : expected[current]![target],
      )
      assert.equal(
        (f.state.word & 0xffffc7ff) >>> 0,
        (before & 0xffffc7ff) >>> 0,
        'frame/animation/palette/equipment bits are not reset',
      )
      assert.deepEqual(
        [f.state.location, f.state.offset],
        [
          [12, 34],
          [4, -2],
        ],
      )
      checked++
    }
  assert.equal(checked, 64)
})
test('ordinary last-octant success still continues and only the subsequent equal entry completes', () => {
  const f = fixture(0)
  assert.deepEqual(
    [api.stepOriginalActorRotation(f.host, 'owned:npc', 2).nativeReturn, api.originalCurrentAidRotation(f.state.word)],
    [1, 1],
  )
  assert.deepEqual(
    [api.stepOriginalActorRotation(f.host, 'owned:npc', 2).nativeReturn, api.originalCurrentAidRotation(f.state.word)],
    [1, 2],
  )
  f.events.length = 0
  assert.deepEqual(api.stepOriginalActorRotation(f.host, 'owned:npc', 2), { status: 'at-target', nativeReturn: 0 })
  assert.deepEqual(f.events, ['flags', 'type', 'critter', ['current', f.state.word]])
  assert.equal(f.state.goal, f.state.word)
})
test('NULL, exact flag gates, noncritter laziness and another active actor retain native reached-read order', () => {
  const f = fixture()
  f.host.objectFlags = () => {
    throw Error('Base.flags field13 must not supply native field14')
  }
  assert.deepEqual(api.stepOriginalActorRotation(f.host, null, 7), { status: 'null-actor', nativeReturn: 0 })
  assert.deepEqual(f.events, [])
  f.state.flags = 0x10000
  assert.equal(api.stepOriginalActorRotation(f.host, 'owned:npc', 3).nativeReturn, 0)
  assert.deepEqual(f.events, ['flags'])
  f.events.length = 0
  f.state.flags = 0
  f.state.critter = 0x20
  assert.equal(api.cleanupOriginalActorRotation(f.host, 'owned:npc', 3).nativeReturn, 0)
  assert.deepEqual(f.events, ['flags', 'type', 'critter'])
  f.events.length = 0
  f.state.critter = 0
  f.state.type = 3
  f.host.critterFlags = () => {
    throw Error('unreached noncritter flags')
  }
  f.state.combat = 1
  f.state.active = false
  const before = f.state.word
  assert.deepEqual(api.stepOriginalActorRotation(f.host, 'owned:object', 3), {
    status: 'waiting-active-actor',
    nativeReturn: 1,
  })
  assert.deepEqual(f.events, ['flags', 'type', ['current', before], 'combat', ['active', 'owned:object']])
  assert.equal(f.state.word, before)
  assert.equal(f.state.goal, 0xffffffff)
  f.events.length = 0
  f.state.flags = 3
  f.state.combat = 0
  assert.equal(
    api.stepOriginalActorRotation(f.host, 'owned:object', 3).status,
    'written',
    'rotation admits other Spell bits without adding Base.flags gates',
  )
})
test('immediate native mode and forced cleanup differ from stepped return and ART refusal semantics', () => {
  const f = fixture(0)
  f.state.mode = -1
  assert.equal(api.stepOriginalActorRotation(f.host, 'owned:npc', 5).nativeReturn, 0)
  assert.equal(api.originalCurrentAidRotation(f.state.word), 5)
  assert.deepEqual(
    f.events.slice(-4).map(row => row[0]),
    ['compose', 'validate', 'set', 'goal'],
    'ignored false setter results do not omit goal+48',
  )
  const ordinary = fixture()
  ordinary.state.validation = 16
  assert.deepEqual(
    [api.stepOriginalActorRotation(ordinary.host, 'owned:npc', 3).status, ordinary.state.goal],
    ['art-refused', 0xffffffff],
  )
  assert.equal(api.stepOriginalActorRotation(ordinary.host, 'owned:npc', 3).nativeReturn, 0)
  const cleanup = fixture()
  cleanup.state.validation = 16
  cleanup.host.combatMode = cleanup.host.rotationMode = () => {
    throw Error('cleanup has no combat/mode read')
  }
  assert.deepEqual(
    [
      api.cleanupOriginalActorRotation(cleanup.host, 'owned:npc', 5).status,
      api.cleanupOriginalActorRotation(cleanup.host, 'owned:npc', 5).nativeReturn,
    ],
    ['art-refused', 1],
  )
  cleanup.state.validation = 0
  assert.equal(api.cleanupOriginalActorRotation(cleanup.host, 'owned:npc', 5).nativeReturn, 1)
  assert.equal(api.originalCurrentAidRotation(cleanup.state.word), 5)
  cleanup.events.length = 0
  assert.deepEqual(api.cleanupOriginalActorRotation(cleanup.host, 'owned:npc', 5), {
    status: 'at-target',
    nativeReturn: 1,
  })
  assert.deepEqual(cleanup.events, ['flags', 'type', 'critter', ['current', cleanup.state.word]])
})
test('ART composition remains an opaque host result, including native sentinel and existing family14 helper preservation', () => {
  const sentinel = fixture()
  sentinel.state.word = 0x91234567
  sentinel.host.withRotation = (raw: number) => raw // exact family9 bit0 sentinel branch00504790/00502930
  const target = (api.originalCurrentAidRotation(sentinel.state.word) + 1) & 7,
    result = api.stepOriginalActorRotation(sentinel.host, 'owned:sentinel', target)
  assert.deepEqual(
    [result.nativeReturn, result.writtenWord, sentinel.state.word, sentinel.state.goal],
    [1, 0x91234567, 0x91234567, 0x91234567],
  )
  const eye = fixture()
  eye.state.word = 0xeba80118
  eye.host.withRotation = api.setOriginalEyeCandyArtRotation
  const initial = eye.state.word
  api.cleanupOriginalActorRotation(eye.host, 'owned:eye', 4)
  assert.equal(eye.state.word, api.setOriginalEyeCandyArtRotation(initial, 4))
  assert.equal((eye.state.word & 0xfffff1ff) >>> 0, (initial & 0xfffff1ff) >>> 0)
  const opaque = fixture()
  opaque.host.withRotation = () => 0xfedcba98
  assert.equal(api.stepOriginalActorRotation(opaque.host, 'owned:opaque', 1).writtenWord, 0xfedcba98)
  assert.equal(opaque.state.goal, 0xfedcba98)
})
test('unsupported reached ART ports, invalid native values and asynchronous capabilities fail before word or goal writes', () => {
  for (const missing of ['withRotation', 'validateArt', 'setCurrentAid', 'storeGoalAid']) {
    const f = fixture(),
      before = f.state.word
    delete f.host[missing]
    assert.throws(() => api.stepOriginalActorRotation(f.host, 'owned:npc', 1), /requires native ART composition/)
    assert.equal(f.state.word, before)
    assert.equal(f.state.goal, 0xffffffff)
  }
  const f = fixture()
  delete f.host.validateArt
  assert.deepEqual(
    api.stepOriginalActorRotation(f.host, 'owned:npc', 0),
    { status: 'at-target', nativeReturn: 0 },
    'unreached unsupported capability is not a false whole-action refusal',
  )
  for (const bad of [-1, 8, NaN, Infinity, '1'])
    assert.throws(() => api.planOriginalActorRotation(0, bad, 'ordinary'), /rotation0..7/)
  assert.throws(() => api.planOriginalActorRotation(0, 1, 'guessed'), /explicit native/)
  for (const capability of [
    'spellFlags',
    'objectType',
    'critterFlags',
    'currentAid',
    'combatMode',
    'rotationMode',
    'withRotation',
    'validateArt',
  ]) {
    const async = fixture(),
      before = async.state.word
    async.host[capability] = () => Promise.resolve(0)
    assert.throws(() => api.stepOriginalActorRotation(async.host, 'owned:npc', 1), /synchronously/)
    assert.equal(async.state.word, before)
    assert.equal(async.state.goal, 0xffffffff)
  }
})
test('a genuine ScriptEngine draft delays staged rotation writes, rolls back late faults and poisons caught native-port errors', () => {
  const f = fixture(),
    engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-rotation',
        resolve() {
          return undefined
        },
      },
      host: {
        getObject(id: string) {
          return { id, type: 'Npc' }
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        prepareDialogues() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
    })
  const stage = (draft: any) => {
    const beforeWord = f.state.word,
      beforeGoal = f.state.goal
    let nextWord = beforeWord,
      nextGoal = beforeGoal
    const host = {
      ...f.host,
      guard: <T,>(action: () => T) => draft.guard(action),
      setCurrentAid(_id: string, raw: number) {
        nextWord = raw
      },
      storeGoalAid(raw: number) {
        nextGoal = raw
      },
    }
    const result = api.stepOriginalActorRotation(host, 'owned:npc', 3)
    draft.enlist({
      apply() {
        f.state.word = nextWord
        f.state.goal = nextGoal
      },
      rollback() {
        f.state.word = beforeWord
        f.state.goal = beforeGoal
      },
    })
    return result
  }
  const original = f.state.word,
    pending = engine.prepareDraft((draft: any) => {
      assert.equal(stage(draft).nativeReturn, 1)
    })
  assert.equal(f.state.word, original)
  pending.commit()
  pending.flushEffects()
  assert.equal(api.originalCurrentAidRotation(f.state.word), 1)
  assert.equal(f.state.goal, f.state.word)
  const before = [f.state.word, f.state.goal],
    failed = engine.prepareDraft((draft: any) => {
      stage(draft)
      draft.enlist({
        apply() {
          throw Error('late rotation apply')
        },
        rollback() {},
      })
    })
  assert.throws(() => failed.commit(), /late rotation apply/)
  assert.deepEqual([f.state.word, f.state.goal], before)
  const snapshot = engine.snapshot()
  assert.throws(
    () =>
      engine.prepareDraft((draft: any) => {
        draft.random(0, 100)
        try {
          api.stepOriginalActorRotation(
            {
              ...f.host,
              guard: <T,>(action: () => T) => draft.guard(action),
              validateArt() {
                throw Error('owned ART fault')
              },
            },
            'owned:npc',
            3,
          )
        } catch {}
      }),
    /owned ART fault/,
  )
  assert.deepEqual(engine.snapshot(), snapshot)
  assert.deepEqual([f.state.word, f.state.goal], before)
})
export type {}
