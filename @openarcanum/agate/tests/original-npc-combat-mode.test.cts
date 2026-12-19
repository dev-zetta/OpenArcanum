// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/combat/OriginalNpcCombatMode';export * from './server/authority/OriginalNpcReactionState';export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture(options: Record<string, any> = {}) {
  const fields: Record<number, number> = { 0x13: 0, 0xdb: 0, 0x16: 0, 0xda: 0, 0x118: 0x20002 },
    events: any[] = [],
    focus: Record<number, string | null> = { 0xe6: 'old-flee', 0x11b: 'old-focus' }
  const host: any = {
    guard: (body: any) => body(),
    multiplayerFlags: () => 0,
    intField: (_id: string, key: number) => {
      events.push(['read', key])
      return key === 0x14f ? 16 : fields[key]
    },
    setIntField: (_id: string, key: number, value: number) => {
      fields[key] = value
      events.push(['flags', key, value])
    },
    setObjectField: (_id: string, key: number, id: string | null) => {
      focus[key] = id
      events.push(['focus', key, id])
    },
    leader: () => null,
    leaderHasTrait: () => false,
    combatAiEnabled: () => true,
    speechCallbackEnabled: () => false,
    canAct: () => true,
    surrenderSpeech: () => {
      events.push(['speech'])
    },
    stopCombat: () => {
      events.push(['stop'])
    },
    combatScript: (_id: string, _source: string, slot: number) => {
      events.push(['script', slot])
    },
    actorSound: () => {
      events.push(['sound'])
      return 19
    },
    reaction: () => 30,
    hostilityThreshold: () => 20,
    adjustReaction: (_id: string, _source: string, delta: number) => {
      events.push(['reaction', delta])
    },
    ...options,
  }
  return { fields, events, focus, host, effects: () => events.filter(row => row[0] !== 'read') }
}
test('combat entry preserves flag script sound and focus order while repeat entry omits its script', () => {
  const f = fixture()
  assert.deepEqual(api.changeOriginalNpcCombatMode(f.host, 'npc', 1, 'source', true), { mode: 1, soundId: 19 })
  assert.deepEqual(f.effects(), [
    ['flags', 0xda, 0],
    ['flags', 0x118, 0x40020043],
    ['script', 13],
    ['sound'],
    ['focus', 0x11b, 'source'],
  ])
  assert.equal(f.focus[0xe6], 'old-flee')
  f.events.length = 0
  api.changeOriginalNpcCombatMode(f.host, 'npc', 1, 'source')
  assert.deepEqual(f.effects(), [
    ['flags', 0xda, 0],
    ['focus', 0x11b, 'source'],
  ])
})
test('combat sound output preserves minus one and is requested only for an explicit first-entry output', () => {
  const f = fixture({
    actorSound: (id: string, selector: number) => {
      assert.equal(id, 'npc')
      assert.equal(selector, 5)
      return -1
    },
  })
  assert.deepEqual(api.changeOriginalNpcCombatMode(f.host, 'npc', 1, 'source', true), { mode: 1, soundId: -1 })
  const silent = fixture({
    actorSound: () => {
      throw Error('unrequested sound')
    },
  })
  assert.equal(api.changeOriginalNpcCombatMode(silent.host, 'npc', 1, 'source').soundId, null)
  assert.equal(api.changeOriginalNpcCombatMode(silent.host, 'npc', 1, 'source', true).soundId, null)
})
test('legacy client and original cannot-fight gates preserve laziness and exact adjusted return', () => {
  const client = fixture({
    multiplayerFlags: () => 1,
    intField: () => {
      throw Error('client read')
    },
  })
  assert.deepEqual(api.changeOriginalNpcCombatMode(client.host, 'npc', 2, 'source'), { mode: 2, soundId: null })
  assert.deepEqual(client.effects(), [])
  for (const key of [0x13, 0xdb, 0x16]) {
    const f = fixture()
    f.fields[key] = key === 0x13 ? 0x400000 : key === 0xdb ? 0x200 : 0x1a3f
    f.fields[0xda] = 0x4010
    f.fields[0x118] = 0x10000001
    assert.equal(api.changeOriginalNpcCombatMode(f.host, 'npc', 1, 'source').mode, 0)
    assert.equal(f.fields[0xda], 0)
    assert.equal(f.fields[0x118], 0x1000000)
    assert.equal(
      f.events.some(row => row[0] === 'script' && row[1] === 14),
      true,
    )
  }
  for (const override of [{ combatAiEnabled: () => false }, {}]) {
    const f = fixture(override)
    if (!override.combatAiEnabled) f.fields[0x118] |= 0x20000000
    assert.equal(api.changeOriginalNpcCombatMode(f.host, 'npc', 1, 'source').mode, 0)
  }
})
test('flee surrender and forced fight preserve leader trait speech and combat-exit ordering', () => {
  const flee = fixture({ speechCallbackEnabled: () => true })
  flee.fields[0x118] = 0x10000001
  api.changeOriginalNpcCombatMode(flee.host, 'npc', 2, 'source')
  assert.deepEqual(flee.effects(), [
    ['speech'],
    ['focus', 0xe6, 'source'],
    ['flags', 0xda, 0x10],
    ['flags', 0x118, 1],
    ['flags', 0x118, 0],
    ['script', 14],
  ])
  const surrender = fixture()
  api.changeOriginalNpcCombatMode(surrender.host, 'npc', 3, 'source')
  assert.deepEqual(surrender.effects().slice(0, 3), [['stop'], ['focus', 0xe6, 'source'], ['flags', 0xda, 0x4000]])
  const noFlee = fixture({
    leader: () => {
      throw Error('NoFlee leader')
    },
  })
  noFlee.fields[0xda] = 0x8000000
  assert.equal(api.changeOriginalNpcCombatMode(noFlee.host, 'npc', 2, 'source').mode, 1)
  const commanded = fixture({
    leader: () => 'pc',
    leaderHasTrait: (_id: string, trait: number) => {
      assert.equal(trait, 7)
      return true
    },
  })
  assert.equal(api.changeOriginalNpcCombatMode(commanded.host, 'npc', 3, 'source').mode, 1)
})
test('mode0 reset preserves combat and focus while ExitCombat receives the original NULL triggerer', () => {
  const unexpected = () => {
    throw Error('mode0 must not request combat exit, focus, leader or sound')
  }
  const f = fixture({ stopCombat: unexpected, setObjectField: unexpected, leader: unexpected, actorSound: unexpected })
  f.fields[0xda] = 0x08044010
  f.fields[0x118] = 0x10020003
  f.host.combatScript = (actor: string, source: string | null, slot: number) => {
    assert.equal(actor, 'npc')
    assert.equal(source, null)
    assert.equal(slot, 14)
    f.events.push(['script', slot, source])
  }
  assert.deepEqual(api.changeOriginalNpcCombatMode(f.host, 'npc', 0, null), { mode: 0, soundId: null })
  assert.deepEqual(f.effects(), [
    ['flags', 0xda, 0x08040000],
    ['flags', 0x118, 0x20003],
    ['flags', 0x118, 0x20002],
    ['flags', 0x118, 0x1020002],
    ['script', 14, null],
  ])
  assert.deepEqual(f.focus, { [0xe6]: 'old-flee', [0x11b]: 'old-focus' })
})
test('fight refusal after Critter write omits NPC entry and focus while PC reaction clamp keeps native subtraction', () => {
  const refused = fixture()
  refused.fields[0xdb] = 0x200000
  api.changeOriginalNpcCombatMode(refused.host, 'npc', 1, 'source')
  assert.deepEqual(refused.effects(), [['flags', 0xda, 0]])
  const pc = fixture()
  const old = pc.host.intField
  pc.host.intField = (id: string, key: number) => (key === 0x14f ? 15 : old(id, key))
  api.changeOriginalNpcCombatMode(pc.host, 'npc', 1, 'pc')
  assert.deepEqual(pc.effects().slice(-2), [
    ['reaction', -10],
    ['focus', 0x11b, 'pc'],
  ])
})
test('reaction DATA is detached versioned bounded and isolated and rejects executable patches', () => {
  const state = api.createOriginalNpcReactionState([
      { id: 'npc', critterFlags: 0, combatFocusId: null, fleeingFromId: null },
    ]),
    next = api.updateOriginalNpcReactionActor(state, 'npc', { combatFocusId: 'source', critterFlags: 0x10 })
  assert.equal(state.actors[0].combatFocusId, null)
  assert.equal(next.actors[0].combatFocusId, 'source')
  assert.equal(Object.isFrozen(next.actors[0]), true)
  assert.deepEqual(api.readOriginalNpcReactionState(JSON.parse(JSON.stringify(next))), next)
  let calls = 0
  for (const patch of [
    Object.defineProperty({}, 'combatFocusId', {
      enumerable: true,
      get() {
        calls++
        return null
      },
    }),
    new Proxy(
      {},
      {
        ownKeys() {
          calls++
          throw Error('proxy')
        },
      },
    ),
    { foreign: 1 },
    { critterFlags: -1 },
    { fleeingFromId: undefined },
  ])
    assert.throws(() => api.updateOriginalNpcReactionActor(state, 'npc', patch))
  assert.equal(calls, 0)
  assert.throws(() => api.createOriginalNpcReactionState([{ ...state.actors[0] }, { ...state.actors[0] }]), /duplicate/)
})
test('genuine transactions leave combat effects unpublished on script and late apply faults', () => {
  const engine = new api.Engine({
      seed: 31,
      resolver: {
        contentIdentity: 'owned-mode',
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
    }),
    f = fixture()
  let committed = { fields: { ...f.fields }, focus: { ...f.focus } }
  const before = structuredClone(committed),
    snapshot = engine.snapshot()
  const prepare = (late: boolean) =>
    engine.prepareHostDraft((draft: any) => {
      const old = committed,
        candidate = structuredClone(committed)
      draft.random(1, 100)
      draft.enlist({
        apply() {
          committed = candidate
        },
        rollback() {
          committed = old
        },
      })
      api.changeOriginalNpcCombatMode(
        {
          ...f.host,
          guard: (body: any) => draft.guard(body),
          intField: (_id: string, key: number) => (key === 0x14f ? 16 : candidate.fields[key]),
          setIntField: (_id: string, key: number, value: number) => {
            candidate.fields[key] = value
          },
          setObjectField: (_id: string, key: number, value: string) => {
            candidate.focus[key] = value
          },
          combatScript: () => {
            if (!late) throw Error('owned enter combat fault')
            draft.enlist({
              apply() {
                throw Error('owned late mode fault')
              },
              rollback() {},
            })
          },
        },
        'npc',
        1,
        'source',
      )
    })
  assert.throws(() => prepare(false), /owned enter combat fault/)
  assert.deepEqual(committed, before)
  assert.deepEqual(engine.snapshot(), snapshot)
  const late = prepare(true)
  assert.deepEqual(committed, before)
  assert.throws(() => late.commit(), /owned late mode fault/)
  assert.deepEqual(committed, before)
  assert.deepEqual(engine.snapshot(), snapshot)
})
