// SPDX-License-Identifier: GPL-3.0-or-later
// Owned quest receipts and neutral progression; no supplied game data or XP grants.
import type { ActorEntity, OwnWrite } from '../dist-types/server/authority/AuthorityTypes'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
import type { ProgressionState } from '../dist-types/server/authority/CharacterProgression'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Progression: typeof import('../dist-types/server/authority/CharacterProgression').default,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default,
  prepareOwnWrites: typeof import('../dist-types/server/authority/InventoryOwnership').prepareOwnWrites
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Progression} from './server/authority/CharacterProgression';export {default as Engine} from './shared/scripting/ScriptEngine';export {prepareOwnWrites} from './server/authority/InventoryOwnership';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-quest-progression.ts',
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
  ;({ Progression, Engine, prepareOwnWrites } = compiled.exports)
})

const attributes = () => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
})
function fixture(
  rewards: Readonly<Record<number, number>> = { 1: 2100, 2: 2500, 3: 0 },
  baseline = { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
  bind = true,
) {
  const actor = {
    id: '0',
    sourcePath: '16086.json',
    base: { type: 'Pc', prototype: 16086 },
    critter: { progressionSupported: true },
  } as ActorEntity
  const progression = new Progression(actor, { version: 2, actorId: '16086.json', profile: 'neutral-human', baseline })
  const authored = new Map<
    string,
    { definition: { rewardExperience: number }; status: 'absent' | 'active' | 'completed' }
  >()
  progression.bindQuests(authored)
  let completed: readonly number[] = [],
    forbiddenRead = false,
    reads = 0
  const reader = () => {
    reads++
    if (forbiddenRead) throw new Error('cross-ledger read during apply/rollback')
    return completed
  }
  if (bind) progression.bindOriginalQuests(rewards, reader)
  const makeEngine = (finalize = true) =>
    new Engine({
      host: {
        getObject: () => null,
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
        ...(finalize ? { finalizeDraft: draft => progression.finalizeDraft(draft) } : {}),
      },
      resolver: { contentIdentity: 'owned-original-quest-progression', resolve: () => undefined },
    })
  const script = makeEngine()
  function prepare(
    batches: readonly (readonly number[])[],
    options: {
      lateFault?: boolean
      campaignFirst?: boolean
      script?: InstanceType<typeof Engine>
      extra?: (draft: ScriptTransactionDraft) => void
    } = {},
  ) {
    const previous = completed,
      after = Object.freeze([...completed, ...batches.flat()]),
      campaign = {
        apply() {
          assert.strictEqual(completed, previous)
          completed = after
        },
        preflightRollback() {
          assert.strictEqual(completed, after)
        },
        rollback() {
          if (completed === after) completed = previous
        },
      }
    return (options.script ?? script).prepareDraft(draft => {
      if (options.campaignFirst !== false) draft.enlist(campaign)
      let candidate = [...completed]
      for (const ids of batches) {
        candidate.push(...ids)
        progression.stageOriginalQuestAwards(draft, ids, candidate)
      }
      if (options.campaignFirst === false) draft.enlist(campaign)
      options.extra?.(draft)
      if (options.lateFault)
        draft.enlist({
          apply() {
            throw new Error('late campaign participant failed')
          },
          rollback() {},
        })
    })
  }
  return {
    actor,
    progression,
    authored,
    script,
    makeEngine,
    prepare,
    reader,
    get completed() {
      return completed
    },
    set completed(value: readonly number[]) {
      completed = value
    },
    get reads() {
      return reads
    },
    forbidReads(value: boolean) {
      forbiddenRead = value
    },
  }
}

test('multiple original awards share one draft/history writer and commit only with campaign receipts', () => {
  const f = fixture(),
    state = f.progression.state!,
    beforeHistory = state.history,
    prepared = f.prepare([[1], [3, 2]])
  assert.equal(state.experiencePoints, 0)
  assert.strictEqual(state.history, beforeHistory)
  assert.deepEqual(f.completed, [])
  prepared.commit()
  assert.strictEqual(f.progression.state, state)
  assert.deepEqual(f.progression.checkpointState(), {
    experiencePoints: 4600,
    level: 3,
    unspentPoints: 7,
    attributes: attributes(),
    history: [
      { kind: 'original-quest', questId: 1 },
      { kind: 'original-quest', questId: 3 },
      { kind: 'original-quest', questId: 2 },
    ],
  })
  assert.deepEqual(f.completed, [1, 3, 2])
  prepared.rollback()
  assert.strictEqual(f.progression.state, state)
  assert.strictEqual(state.history, beforeHistory)
  assert.deepEqual(f.completed, [])
})

test('same-draft reads expose successive awards through detached frozen views and rollback restores the live view', () => {
  const f = fixture(),
    before = f.progression.stateForDraft()!,
    views: ProgressionState[] = []
  const prepared = f.script.prepareDraft(draft => {
    views.push(draft.guard(() => f.progression.stateForDraft(draft)!))
    f.progression.stageOriginalQuestAwards(draft, [1], [1])
    views.push(draft.guard(() => f.progression.stateForDraft(draft)!))
    f.progression.stageOriginalQuestAwards(draft, [2, 3], [1, 2, 3])
    views.push(draft.guard(() => f.progression.stateForDraft(draft)!))
  })
  assert.deepEqual(
    views.map(view => [view.experiencePoints, view.level, view.history.length]),
    [
      [0, 1, 0],
      [2100, 2, 1],
      [4600, 3, 3],
    ],
  )
  for (const view of views) {
    assert.ok(Object.isFrozen(view))
    assert.ok(Object.isFrozen(view.attributes))
    assert.ok(Object.isFrozen(view.history))
    assert.equal(Reflect.set(view.attributes, 'strength', 20), false)
    assert.equal(Reflect.set(view, 'experiencePoints', 9), false)
  }
  assert.deepEqual(f.progression.stateForDraft(), before)
  assert.notStrictEqual(f.progression.stateForDraft(), before)
  prepared.commit()
  f.completed = [1, 2, 3]
  assert.deepEqual(f.progression.stateForDraft(), views[2])
  prepared.rollback()
  f.completed = []
  assert.deepEqual(f.progression.stateForDraft(), before)
  assert.equal(views[1]!.experiencePoints, 2100)
})

test('zero-XP completion records one event without changing numeric fields or granting points', () => {
  const f = fixture({ 5: 0 }),
    state = f.progression.state!,
    counters = ['experiencePoints', 'level', 'unspentPoints'].map(
      key => [key, Object.getOwnPropertyDescriptor(state, key)] as const,
    )
  f.prepare([[5]]).commit()
  assert.deepEqual(state.history, [{ kind: 'original-quest', questId: 5 }])
  for (const [key, descriptor] of counters) assert.deepEqual(Object.getOwnPropertyDescriptor(state, key), descriptor)
  assert.deepEqual(f.completed, [5])
  assert.equal(f.progression.view().experiencePoints, 0)
  assert.throws(() => f.prepare([[5]]), /progression/i)
})

test('authored string IDs, original numeric IDs and encounter receipts stay distinct in ordered history', () => {
  const f = fixture({ 7: 2500 })
  f.authored.set('7', { definition: { rewardExperience: 2100 }, status: 'completed' })
  // This fixture binds the authored table before it changes, as a real content
  // ledger does. A fresh instance receives both fixed namespaces explicitly.
  const own = new Progression(f.actor, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
  })
  own.bindQuests(f.authored)
  own.bindOriginalQuests({ 7: 2500 }, () => [])
  own.bindEncounters({ 'owned:encounter': 200 }, () => [])
  const state = own.expected(
    [{ id: '7', status: 'completed' }],
    [
      { kind: 'quest', questId: '7' },
      { kind: 'original-quest', questId: 7 },
      { kind: 'encounter', encounterId: 'owned:encounter' },
    ],
    ['owned:encounter'],
    undefined,
    [7],
  )!
  assert.equal(state.experiencePoints, 4800)
  assert.equal(state.level, 3)
  assert.throws(() =>
    own.expected([{ id: '7', status: 'completed' }], [{ kind: 'quest', questId: 7 }], [], undefined, []),
  )
  assert.throws(() =>
    own.expected([{ id: '7', status: 'completed' }], [{ kind: 'original-quest', questId: '7' }], [], undefined, [7]),
  )
})

test('same-draft original awards honor level/point boundaries and subsequent attribute spending order', () => {
  const f = fixture(
    { 1: 1, 2: 0 },
    { experiencePoints: 1299999, level: 49, unspentPoints: 55, attributes: attributes() },
  )
  f.prepare([[1]]).commit()
  assert.equal(f.progression.state!.level, 50)
  assert.equal(f.progression.state!.unspentPoints, 56)
  prepareOwnWrites(f.progression.purchaseWrites('strength')).apply()
  f.prepare([[2]]).commit()
  assert.equal(f.progression.state!.unspentPoints, 55)
  assert.equal(f.progression.state!.attributes.strength, 9)
  assert.equal(f.progression.state!.experiencePoints, 1300000)
  assert.equal(f.progression.carryCapacity(), 4500)
  assert.deepEqual(f.progression.state!.history, [
    { kind: 'original-quest', questId: 1 },
    { kind: 'attribute', statId: 'strength' },
    { kind: 'original-quest', questId: 2 },
  ])
})

test('reward table is captured once and invalid/noncanonical bindings do not supply fallback XP', () => {
  const rewards = { 1: 2100 },
    f = fixture(rewards)
  rewards[1] = 900000
  f.prepare([[1]]).commit()
  assert.equal(f.progression.state!.experiencePoints, 2100)
  assert.throws(() => f.progression.bindOriginalQuests({}, () => []))
  for (const value of [
    { '01': 2 },
    { '-1': 2 },
    { '2147483648': 2 },
    { 1: -1 },
    { 1: 0.5 },
    { 1: 2000000001 },
    [],
    null,
  ]) {
    const fresh = fixture({}, undefined, false)
    assert.throws(() => fresh.progression.bindOriginalQuests(value as Readonly<Record<number, number>>, () => []))
  }
})

test('nonwritable XP fields and malformed completion callbacks fail before any live campaign or progression change', async () => {
  const f = fixture(),
    state = f.progression.state!,
    history = state.history
  Object.defineProperty(state, 'experiencePoints', {
    ...Object.getOwnPropertyDescriptor(state, 'experiencePoints'),
    writable: false,
  })
  assert.throws(() => f.prepare([[1]]), /writable/i)
  assert.strictEqual(state.history, history)
  assert.deepEqual(f.completed, [])
  assert.equal(state.experiencePoints, 0)
  for (const result of [[1, 1], [99], ['1'], null, Promise.reject(new Error('late completion reader failure'))]) {
    const fresh = fixture({}, undefined, false)
    fresh.progression.bindOriginalQuests({ 1: 2100 }, (() => result) as unknown as () => readonly number[])
    assert.throws(() => fresh.progression.checkpointState())
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('no original binding preserves the authored profile and rejects numeric original reward events', () => {
  const f = fixture({}, undefined, false)
  assert.equal(f.progression.view().experiencePoints, 0)
  assert.deepEqual(f.progression.checkpointState()!.history, [])
  assert.throws(() => f.script.prepareDraft(draft => f.progression.stageOriginalQuestAwards(draft, [1], [1])))
  assert.throws(() => f.progression.expected([], [{ kind: 'original-quest', questId: 1 }], [], undefined, [1]))
  assert.deepEqual(
    f.progression.checkpointCandidate(f.progression.checkpointState(), [], [], []),
    f.progression.checkpointState(),
  )
})

test('unknown/duplicate/omitted completion IDs and duplicate reward events reject forged checkpoints', () => {
  const f = fixture()
  f.prepare([[1]]).commit()
  const saved = f.progression.checkpointState()!
  for (const completed of [[1, 1], [99], [], ['1'], [1, 2]])
    assert.throws(() => f.progression.checkpointCandidate(saved, [], [], completed))
  for (const history of [
    [
      { kind: 'original-quest', questId: 1 },
      { kind: 'original-quest', questId: 1 },
    ],
    [{ kind: 'original-quest', questId: '1' }],
    [{ kind: 'original-quest', questId: 99 }],
    [],
  ]) {
    assert.throws(() => f.progression.checkpointCandidate({ ...saved, history }, [], [], [1]))
  }
  assert.throws(() =>
    f.progression.checkpointCandidate({ ...saved, experiencePoints: saved.experiencePoints + 1 }, [], [], [1]),
  )
})

test('explicit saved original receipts validate fresh-host XP, purchases and carry without consulting candidate campaign state live', () => {
  const source = fixture()
  source.prepare([[1]]).commit()
  prepareOwnWrites(source.progression.purchaseWrites('strength')).apply()
  const saved = source.progression.checkpointState()!,
    fresh = fixture()
  assert.deepEqual(fresh.completed, [])
  assert.deepEqual(fresh.progression.checkpointCandidate(saved, [], [], [1]), saved)
  assert.equal(fresh.progression.checkpointCarryCapacity(saved, [], [], [1]), 4500)
  const writes = fresh.progression.checkpointWrites(saved, [], [], [1])
  prepareOwnWrites(writes).apply()
  fresh.completed = [1]
  assert.deepEqual(fresh.progression.checkpointState(), saved)
  assert.throws(() => fixture().progression.checkpointCandidate(saved, [], []))
})

test('campaign and progression may apply/rollback in either order without cross-ledger validation mid-transaction', () => {
  for (const campaignFirst of [true, false]) {
    const f = fixture(),
      before = f.progression.state!.history,
      prepared = f.prepare([[1]], { campaignFirst })
    f.forbidReads(true)
    prepared.commit()
    f.forbidReads(false)
    assert.equal(f.progression.checkpointState()!.experiencePoints, 2100)
    f.forbidReads(true)
    prepared.rollback()
    f.forbidReads(false)
    assert.strictEqual(f.progression.state!.history, before)
    assert.deepEqual(f.completed, [])
  }
})

test('a bad last award or inconsistent candidate completion set poisons all earlier awards, RNG and shared effects', () => {
  for (const [ids, completed] of [
    [[99], [1, 99]],
    [[1], [1]],
    [[2], [2]],
    [[2], [1, 2, 3]],
  ] as const) {
    const f = fixture(),
      before = f.script.snapshot(),
      state = f.progression.state!,
      history = state.history
    assert.throws(() =>
      f.script.prepareDraft(draft => {
        draft.random(1, 100)
        f.progression.stageOriginalQuestAwards(draft, [1], [1])
        try {
          f.progression.stageOriginalQuestAwards(draft, ids, completed)
        } catch {
          /* Native caller cannot accidentally permit a partial award. */
        }
      }),
    )
    assert.deepEqual(f.script.snapshot(), before)
    assert.strictEqual(state.history, history)
    assert.equal(state.experiencePoints, 0)
  }
})

test('a later apply fault rolls back exact progression history, campaign receipt and saved RNG references', () => {
  const f = fixture(),
    before = f.script.snapshot(),
    state = f.progression.state!,
    history = state.history,
    attrs = state.attributes
  const prepared = f.prepare([[1], [2]], {
    lateFault: true,
    extra: draft => {
      draft.random(1, 100)
    },
  })
  assert.throws(() => prepared.commit(), /late campaign participant failed/)
  assert.strictEqual(f.progression.state, state)
  assert.strictEqual(state.history, history)
  assert.strictEqual(state.attributes, attrs)
  assert.equal(state.experiencePoints, 0)
  assert.deepEqual(f.completed, [])
  assert.deepEqual(f.script.snapshot(), before)
})

test('late actor/component/prototype or unchanged state descriptor replacement rejects before progression mutates', () => {
  const corruptions: ((f: ReturnType<typeof fixture>) => void)[] = [
    f => {
      f.actor.critter = { ...f.actor.critter }
    },
    f => {
      f.actor.base = { ...f.actor.base }
    },
    f => {
      f.actor.base.prototype++
    },
    f => {
      f.actor.sourcePath = 'different'
    },
    f => {
      f.actor.critter.progressionSupported = false
    },
    f => {
      Object.defineProperty(f.progression.state!, 'attributes', {
        ...Object.getOwnPropertyDescriptor(f.progression.state!, 'attributes'),
        writable: false,
      })
    },
  ]
  for (const corrupt of corruptions) {
    const f = fixture(),
      before = f.progression.state!.history,
      prepared = f.prepare([[1]])
    corrupt(f)
    assert.throws(() => prepared.commit())
    assert.equal(f.progression.state!.experiencePoints, 0)
    assert.strictEqual(f.progression.state!.history, before)
    assert.deepEqual(f.completed, [])
  }
})

test('superseded committed progression is detected by forwarded rollback preflight before RNG or campaign rewinds', () => {
  const f = fixture(),
    prepared = f.prepare([[1]], {
      extra: draft => {
        draft.random(1, 100)
      },
    })
  prepared.commit()
  const committed = f.script.snapshot(),
    receipts = f.completed
  const foreign = Object.freeze([{ kind: 'original-quest' as const, questId: 2 }])
  f.progression.state!.history = foreign
  assert.throws(() => prepared.rollback())
  assert.deepEqual(f.script.snapshot(), committed)
  assert.strictEqual(f.completed, receipts)
  assert.strictEqual(f.progression.state!.history, foreign)
  assert.equal(f.progression.state!.experiencePoints, 2100)
})

test('unfinalized or resealed progression drafts fail rather than committing campaign-only awards', () => {
  const f = fixture(),
    noFinalizer = f.makeEngine(false),
    unsealed = f.prepare([[1]], { script: noFinalizer })
  assert.throws(() => unsealed.commit())
  assert.deepEqual(f.completed, [])
  assert.equal(f.progression.state!.experiencePoints, 0)
  assert.throws(() =>
    f.script.prepareDraft(draft => {
      f.progression.stageOriginalQuestAwards(draft, [1], [1])
      f.progression.finalizeDraft(draft)
      try {
        f.progression.stageOriginalQuestAwards(draft, [2], [1, 2])
      } catch {
        /* Sealed writer remains poisoned. */
      }
    }),
  )
})

test('input mutation and world isolation cannot change captured awards or share completion data', () => {
  const a = fixture(),
    b = fixture(),
    ids = [1],
    completed = [1]
  const prepared = a.script.prepareDraft(draft => {
    a.progression.stageOriginalQuestAwards(draft, ids, completed)
    ids[0] = 2
    completed.push(2)
  })
  prepared.commit()
  a.completed = [1]
  assert.equal(a.progression.checkpointState()!.experiencePoints, 2100)
  assert.equal(b.progression.checkpointState()!.experiencePoints, 0)
  assert.deepEqual(b.completed, [])
  assert.deepEqual(a.progression.state!.history, [{ kind: 'original-quest', questId: 1 }])
})

test('existing history bounds include zero-XP original completion events', () => {
  const rewards = Object.fromEntries(Array.from({ length: 257 }, (_, id) => [id, 0])),
    f = fixture(rewards)
  f.prepare([Array.from({ length: 256 }, (_, id) => id)]).commit()
  assert.equal(f.progression.state!.history.length, 256)
  assert.equal(f.progression.state!.experiencePoints, 0)
  const history = f.progression.state!.history,
    completed = f.completed
  assert.throws(() => f.prepare([[256]]))
  assert.strictEqual(f.progression.state!.history, history)
  assert.strictEqual(f.completed, completed)
})
