// SPDX-License-Identifier: GPL-3.0-or-later
// Owned tokens test4A8570 ordering; genuine Source permission is tested in World.
import type { OriginalNpcAiEligibilityHost } from '../src/server/authority/OriginalNpcAiEligibility'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let admit: typeof import('../src/server/authority/OriginalNpcAiEligibility').admitOriginalNpcAi, Engine: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export {admitOriginalNpcAi as admit} from './server/authority/OriginalNpcAiEligibility';export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, m, m.exports)
  ;({ admit, Engine } = m.exports as any)
})
type Actor = Readonly<{ name: string }>
type Host = OriginalNpcAiEligibilityHost<Actor>
const npc = Object.freeze({ name: 'npc' }),
  pc = Object.freeze({ name: 'pc' }),
  other = Object.freeze({ name: 'other' })
function fixture(overrides: Partial<Host> = {}, initial = 0) {
  const calls: string[] = [],
    writes: number[] = []
  let flags = initial
  const host: Host = {
    guard: fn => {
      calls.push('guard')
      return fn()
    },
    dead: () => {
      calls.push('dead')
      return false
    },
    sleeping: () => {
      calls.push('sleeping')
      return false
    },
    objectFlags: who => {
      calls.push('object:' + String(who?.name ?? 'NULL'))
      return 0
    },
    localPc: () => {
      calls.push('localPc')
      return pc
    },
    spellFlags: () => {
      calls.push('spell')
      return 0
    },
    critterFlags: () => {
      calls.push('flags')
      return flags
    },
    interlocutor: () => {
      calls.push('interlocutor')
      return null
    },
    dialogueCallbackEnabled: () => {
      calls.push('dialogueCallback')
      return true
    },
    closeDialogue: () => {
      calls.push('closeDialogue')
    },
    combatMode: () => {
      calls.push('combat')
      return false
    },
    turnBased: () => {
      calls.push('turnBased')
      return false
    },
    combatScript: (_who, _target, slot) => {
      calls.push('hook:' + slot)
    },
    activeActor: () => {
      calls.push('activeActor')
      return npc
    },
    goalPriority: () => {
      calls.push('priority')
      return 0
    },
    random: (_minimum, maximum) => {
      calls.push('roll:' + maximum)
      return 2
    },
    setCritterFlags: (_who, value) => {
      calls.push('write:' + value)
      writes.push(value)
      flags = value
    },
    hasStunGoal: () => {
      calls.push('stunGoal')
      return false
    },
    unconscious: () => {
      calls.push('unconscious')
      return false
    },
    npcFlags: () => {
      calls.push('npcFlags')
      return 0
    },
    ...overrides,
  }
  return { host, calls, writes, flags: () => flags }
}
test('ordinary eligibility observes original gates without an injury roll or equipment effect', () => {
  const f = fixture()
  assert.equal(admit(f.host, npc, pc, 1), true)
  assert.deepEqual(f.calls, [
    'guard',
    'dead',
    'sleeping',
    'object:npc',
    'localPc',
    'object:pc',
    'spell',
    'flags',
    'interlocutor',
    'combat',
    'turnBased',
    'priority',
    'unconscious',
    'npcFlags',
  ])
  assert.deepEqual(f.writes, [])
})
test('dead and non-sleeping Off/Destroyed gates stop before local PC and callbacks', () => {
  const dead = fixture({ dead: () => true })
  assert.equal(admit(dead.host, npc, null, 0), false)
  assert.deepEqual(dead.calls, ['guard'])
  for (const flags of [2, 0x100, 0x102]) {
    const f = fixture({ objectFlags: () => flags })
    assert.equal(admit(f.host, npc, pc, 1), false)
    assert.equal(f.calls.includes('localPc'), false)
  }
  const sleeping = fixture({
    sleeping: () => true,
    objectFlags: who => {
      assert.equal(who === pc, true)
      return 0
    },
  })
  assert.equal(admit(sleeping.host, npc, pc, 1), true)
})
test('a NULL local PC still reaches the native NULL object-field read', () => {
  const f = fixture({
    localPc: () => null,
    objectFlags: who => {
      f.calls.push('field:' + String(who?.name ?? 'NULL'))
      return 0
    },
  })
  assert.equal(admit(f.host, npc, pc, 1), true)
  assert.equal(f.calls.includes('field:NULL'), true)
  const off = fixture({ objectFlags: who => (who === pc ? 2 : 0) })
  assert.equal(admit(off.host, npc, pc, 1), false)
  assert.equal(off.calls.includes('spell'), false)
  const inert = fixture({ spellFlags: () => 0x10000 })
  assert.equal(admit(inert.host, npc, pc, 1), false)
  assert.equal(inert.calls.includes('flags'), false)
})
test('dialogue dismissal requires the actual local interlocutor, callback and combat mode', () => {
  for (const state of [0, 1, 2, 3] as const) {
    const f = fixture({ interlocutor: () => pc })
    assert.equal(admit(f.host, npc, pc, state), false)
    assert.equal(f.calls.includes('closeDialogue'), state === 1 || state === 2)
    assert.equal(f.calls.includes('combat'), false)
  }
  for (const overrides of [
    { interlocutor: () => other },
    { interlocutor: () => pc, dialogueCallbackEnabled: () => false },
  ]) {
    const f = fixture(overrides)
    assert.equal(admit(f.host, npc, pc, 1), false)
    assert.equal(f.calls.includes('closeDialogue'), false)
  }
})
test('combat hooks run16 then15 in realtime and only15 before active-turn admission', () => {
  const rt = fixture({ combatMode: () => true })
  assert.equal(admit(rt.host, npc, pc, 1), true)
  assert.deepEqual(
    rt.calls.filter(x => x.startsWith('hook:')),
    ['hook:16', 'hook:15'],
  )
  const tb = fixture({ combatMode: () => true, turnBased: () => true, activeActor: () => other })
  assert.equal(admit(tb.host, npc, null, 2), false)
  assert.deepEqual(
    tb.calls.filter(x => x.startsWith('hook:')),
    ['hook:15'],
  )
  assert.equal(tb.calls.includes('priority'), false)
})
test('priority above2 refuses before injury RNG while priority2 admits it', () => {
  const high = fixture({ goalPriority: () => 3 }, 0x780)
  assert.equal(admit(high.host, npc, pc, 1), false)
  assert.equal(
    high.calls.some(x => x.startsWith('roll:')),
    false,
  )
  const low = fixture({ goalPriority: () => 2 }, 0x780)
  assert.equal(admit(low.host, npc, pc, 1), true)
  assert.deepEqual(
    low.calls.filter(x => x.startsWith('roll:')),
    ['roll:160', 'roll:8000'],
  )
})
test('injury recovery preserves both independent draw ranges and clears the retained word in order', () => {
  const f = fixture(
    {
      random: (_min, max) => {
        f.calls.push('roll:' + max)
        return 1
      },
    },
    0x12300780,
  )
  assert.equal(admit(f.host, npc, pc, 1), true)
  assert.deepEqual(f.writes, [0x12300700, 0x12300000])
  assert.deepEqual(
    f.calls.filter(x => x.startsWith('roll:')),
    ['roll:160', 'roll:8000'],
  )
  const kept = fixture({}, 0x780)
  assert.equal(admit(kept.host, npc, pc, 1), true)
  assert.deepEqual(kept.writes, [])
})
test('the pre-script flag word remains authoritative for a reached injury clear', () => {
  let live = 0x80
  const f = fixture({
    critterFlags: () => live,
    combatMode: () => true,
    combatScript: () => {
      live = 0x100080
    },
    random: () => 1,
    setCritterFlags: (_who, value) => {
      live = value
    },
  })
  assert.equal(admit(f.host, npc, pc, 1), true)
  assert.equal(live, 0, 'the original retained word overwrites the intervening script value')
})
test('stun checks its animation before clearing and always refuses that invocation', () => {
  for (const present of [false, true]) {
    const f = fixture({ hasStunGoal: () => present }, 0x20)
    assert.equal(admit(f.host, npc, pc, 1), false)
    assert.deepEqual(f.writes, present ? [] : [0])
    assert.equal(f.calls.includes('unconscious'), false)
  }
  const unconscious = fixture({ unconscious: () => true })
  assert.equal(admit(unconscious.host, npc, pc, 1), false)
  assert.equal(unconscious.calls.includes('npcFlags'), false)
  const generator = fixture({ npcFlags: () => 0x80000 })
  assert.equal(admit(generator.host, npc, pc, 1), false)
})
test('proxy, accessor and asynchronous ports are refused without invoking untrusted suppliers', () => {
  let touches = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('proxy')
      },
      getOwnPropertyDescriptor() {
        touches++
        throw Error('proxy')
      },
    },
  )
  assert.throws(() => admit(proxy as Host, npc, pc, 1))
  const getter = fixture()
  Object.defineProperty(getter.host, 'dead', {
    get() {
      touches++
      throw Error('accessor')
    },
  })
  assert.throws(() => admit(getter.host, npc, pc, 1))
  const asyncPort = fixture({ dead: async () => false } as unknown as Partial<Host>)
  assert.throws(() => admit(asyncPort.host, npc, pc, 1))
  assert.equal(touches, 0)
  for (const overrides of [{ goalPriority: () => NaN }, { random: () => 0 }, { dead: () => 1 }]) {
    const f = fixture(overrides as unknown as Partial<Host>, 0x80)
    assert.throws(() => admit(f.host, npc, pc, 1))
  }
})
test('caught provider faults and replayed guards cannot turn a failed invocation into admission', () => {
  const f = fixture({
    dead: () => {
      throw Error('owned gate failure')
    },
    guard: fn => {
      try {
        return fn()
      } catch {
        return true as any
      }
    },
  })
  assert.throws(() => admit(f.host, npc, pc, 1), /owned gate failure/)
  const replay = fixture({
    guard: fn => {
      fn()
      return fn()
    },
  })
  assert.throws(() => admit(replay.host, npc, pc, 1), /replay/)
})
test('injury clear, native RNG and combat-hook effects share a real transaction rollback', () => {
  const e = new Engine({
    seed: 37,
    resolver: { contentIdentity: 'owned-eligibility', resolve: () => undefined },
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
  })
  let flags = 0x80,
    hooks = 0
  const before = e.snapshot(),
    tx = e.prepareHostDraft((draft: any) => {
      const f = fixture({
        guard: fn => draft.guard(fn),
        critterFlags: () => flags,
        combatMode: () => true,
        combatScript: () => {
          const prior = hooks
          draft.enlist({
            apply() {
              hooks = prior + 1
            },
            rollback() {
              hooks = prior
            },
          })
        },
        random: (low, high) => {
          draft.random(low, high)
          return 1
        },
        setCritterFlags: (_who, after) => {
          const prior = flags
          draft.enlist({
            apply() {
              flags = after
            },
            rollback() {
              flags = prior
            },
          })
        },
      })
      assert.equal(admit(f.host, npc, pc, 1), true)
      draft.enlist({
        apply() {
          throw Error('owned late eligibility failure')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /owned late eligibility failure/)
  assert.equal(flags, 0x80)
  assert.equal(hooks, 0)
  assert.deepEqual(e.snapshot(), before)
  e.dispose()
})
