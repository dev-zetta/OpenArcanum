// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalNpcHostilityHost } from '../src/server/authority/OriginalNpcHostility'
import type { ServerScriptContext } from '../src/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let evaluate: typeof import('../src/server/authority/OriginalNpcHostility').evaluateOriginalNpcHostility
let Engine: typeof import('../src/shared/scripting/ScriptEngine').default,
  flow: typeof import('../src/shared/scripting/ScriptApi').flow
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {evaluateOriginalNpcHostility} from './server/authority/OriginalNpcHostility';export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi'",
        resolveDir: path.resolve(__dirname, '../src'),
        sourcefile: 'owned-hostility-tests.ts',
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  ;({ evaluateOriginalNpcHostility: evaluate, Engine, flow } = mod.exports)
})
function fixture() {
  const observer = {},
    target = {},
    focus = {},
    leader = {},
    calls: string[] = [],
    packet = Array(17).fill(0) as number[]
  packet[10] = -1
  packet[11] = 101
  const state = {
    eligible: true,
    hook: true,
    type: 15,
    pcLeader: null as object | null,
    observerMode: 0,
    observerFocus: null as object | null,
    targetMode: 0,
    targetFocus: null as object | null,
    npcFlags: 0,
    critter: 0,
    targetCritter: 0,
    targetSpells: 0,
    exempt: false,
    reaction: 50,
    alignment: 0,
    targetAlignment: 0,
    decoy: false,
    threatens: false,
    classification: 0,
    monstrous: false,
    targetLeader: null as object | null,
    observerLeader: null as object | null,
    handled: false,
  }
  const host: OriginalNpcHostilityHost<object> = {
    guard: body => body(),
    eligible: () => state.eligible,
    pcLeader: () => state.pcLeader,
    intField: (who, key) => {
      if (key === 0x14f) return state.type
      if (key === 0x118) return state.npcFlags
      if (key === 0xda) return who === observer ? state.critter : state.targetCritter
      return state.targetSpells
    },
    willKillOnSight: (to, from) => {
      assert.equal(to === target && from === observer, true)
      return state.hook
    },
    threat: who =>
      who === observer
        ? { mode: state.observerMode, focus: state.observerFocus }
        : { mode: state.targetMode, focus: state.targetFocus },
    killOnSightExempt: () => state.exempt,
    packet: () => packet,
    reaction: () => state.reaction,
    alignment: who => (who === observer ? state.alignment : state.targetAlignment),
    fooledByDecoy: () => state.decoy,
    threatensObserver: (who, other) => {
      assert.equal(who === observer && other === focus, true)
      return state.threatens
    },
    classification: () => state.classification,
    monstrous: () => state.monstrous,
    leader: who => (who === observer ? state.observerLeader : state.targetLeader),
    followedThreatHandled: (who, to, parent) => {
      assert.equal(who === observer && to === target && parent === state.observerLeader, true)
      return state.handled
    },
  }
  for (const name of Object.keys(host).filter(name => name !== 'guard') as Exclude<keyof typeof host, 'guard'>[]) {
    const original = host[name]
    Object.defineProperty(host, name, {
      configurable: true,
      enumerable: true,
      writable: true,
      value: (...args: unknown[]) => {
        calls.push(name)
        return Reflect.apply(original, host, args)
      },
    })
  }
  return { host, state, packet, calls, observer, target, focus, leader, run: () => evaluate(host, observer, target) }
}
test('4AE120 preserves eligibility, PC leader, TYPE, WillKos and surrendered-focus order', () => {
  const f = fixture()
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, [
    'eligible',
    'pcLeader',
    'intField',
    'willKillOnSight',
    'threat',
    'intField',
    'packet',
    'reaction',
    'alignment',
    'alignment',
    'fooledByDecoy',
  ])
  const ineligible = fixture()
  ineligible.state.eligible = false
  assert.equal(ineligible.run(), 0)
  assert.deepEqual(ineligible.calls, ['eligible'])
  const skip = fixture()
  skip.state.hook = false
  assert.equal(skip.run(), 0)
  assert.deepEqual(skip.calls, ['eligible', 'pcLeader', 'intField', 'willKillOnSight'])
})
test('the WillKos hook runs before the surrendered same-target shortcut', () => {
  const f = fixture()
  f.state.observerMode = 3
  f.state.observerFocus = f.target
  assert.equal(f.run(), 0)
  assert.equal(f.calls.at(-1), 'threat')
  assert.equal(f.calls.includes('willKillOnSight'), true)
  f.state.observerFocus = f.focus
  f.calls.length = 0
  assert.equal(f.run(), 0)
  assert.equal(f.calls.includes('packet'), true)
})
test('kill-on-sight precedes reaction, with native undead and monster exemptions', () => {
  const f = fixture()
  f.state.npcFlags = 0x100
  assert.equal(f.run(), 1)
  assert.equal(f.calls.includes('packet'), false)
  f.state.critter = 4
  f.state.targetSpells = 0x20000000
  f.calls.length = 0
  assert.equal(f.run(), 0)
  assert.equal(f.calls.includes('killOnSightExempt'), false)
  f.state.critter = 8
  f.state.targetSpells = 0
  f.state.targetCritter = 0x40000000
  assert.equal(f.run(), 0)
})
test('KOS override bit and the actual allegiance callback skip only the KOS result', () => {
  const f = fixture()
  f.state.npcFlags = 0x900
  f.state.reaction = -1
  assert.equal(f.run(), 2)
  assert.equal(f.calls.includes('killOnSightExempt'), false)
  f.state.npcFlags = 0x100
  f.state.exempt = true
  f.calls.length = 0
  assert.equal(f.run(), 2)
  assert.equal(f.calls.includes('killOnSightExempt'), true)
})
test('PC reaction and absolute alignment thresholds are inclusive and keep native priority', () => {
  const f = fixture()
  f.packet[10] = 50
  f.packet[11] = 0
  f.state.decoy = true
  assert.equal(f.run(), 2)
  assert.equal(f.calls.includes('alignment'), false)
  f.packet[10] = 49
  f.state.alignment = -100
  f.state.targetAlignment = 1
  f.packet[11] = 101
  assert.equal(f.run(), 3)
  f.packet[11] = 102
  assert.equal(f.run(), 5)
})
test('signed DWORD subtraction and INT_MIN NEG retain native wrap', () => {
  const f = fixture()
  f.state.alignment = -0x80000000
  f.packet[11] = 0
  assert.equal(f.run(), 0)
  f.state.alignment = 0x7fffffff
  f.state.targetAlignment = -1
  assert.equal(f.run(), 0)
  f.state.alignment = -0x80000000
  f.state.targetAlignment = 1
  assert.equal(f.run(), 3)
})
test('a PC leader suppresses own KOS, reaction, alignment and decoy reads', () => {
  const f = fixture()
  f.state.pcLeader = f.leader
  f.state.npcFlags = 0x100
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, ['eligible', 'pcLeader', 'intField', 'willKillOnSight', 'threat'])
})
test('non-PC targets do not read PC reaction and reach fighting-focus fallback', () => {
  const f = fixture()
  f.state.type = 16
  f.state.targetMode = 1
  f.state.targetFocus = f.focus
  f.state.threatens = true
  f.state.observerLeader = f.leader
  assert.equal(f.run(), 4)
  assert.equal(f.calls.includes('reaction'), false)
  assert.equal(f.calls.includes('classification'), false)
  f.state.handled = true
  assert.equal(f.run(), 0)
})
test('the monster fallback requires classification5, a monster target and no target leader in order', () => {
  const f = fixture()
  f.state.type = 16
  f.state.pcLeader = f.leader
  f.state.targetMode = 1
  f.state.targetFocus = f.focus
  assert.equal(f.run(), 0)
  assert.equal(f.calls.at(-1), 'classification')
  f.state.classification = 5
  assert.equal(f.run(), 0)
  assert.equal(f.calls.at(-1), 'monstrous')
  f.state.monstrous = true
  f.state.targetLeader = f.leader
  assert.equal(f.run(), 0)
  assert.equal(f.calls.at(-1), 'leader')
  f.state.targetLeader = null
  assert.equal(f.run(), 4)
})
test('a non-fighting or NULL NPC focus never enters threat propagation', () => {
  const f = fixture()
  f.state.type = 16
  f.state.targetMode = 0
  f.state.targetFocus = f.focus
  assert.equal(f.run(), 0)
  assert.equal(f.calls.includes('threatensObserver'), false)
  f.state.targetMode = 1
  f.state.targetFocus = null
  assert.equal(f.run(), 0)
})
test('the full copied AI packet is checked even before an early PC-reaction result', () => {
  const f = fixture()
  f.packet[10] = 50
  f.packet[16] = Number.NaN
  assert.throws(f.run, /signed32/)
  assert.equal(f.calls.includes('reaction'), false)
  const sparse = fixture()
  delete sparse.packet[3]
  assert.throws(sparse.run, /own DATA/)
  const getter = fixture()
  let reads = 0
  Object.defineProperty(getter.packet, '3', {
    get() {
      reads++
      return 0
    },
  })
  assert.throws(getter.run, /own DATA/)
  assert.equal(reads, 0)
})
test('replayed, skipped and fault-swallowing guards cannot produce an allowed verdict', () => {
  const replay = fixture()
  replay.host.guard = body => {
    body()
    body()
  }
  assert.throws(replay.run, /guard replay/)
  const skip = fixture()
  skip.host.guard = () => {}
  assert.throws(skip.run, /completed synchronous/)
  assert.equal(skip.calls.length, 0)
  const fault = fixture()
  fault.host.willKillOnSight = () => {
    throw Error('owned WillKos failure')
  }
  fault.host.guard = body => {
    try {
      body()
    } catch {}
  }
  assert.throws(fault.run, /owned WillKos failure/)
})
test('foreign accessor or proxy hosts are rejected without calling suppliers', () => {
  const f = fixture()
  let reads = 0
  Object.defineProperty(f.host, 'eligible', {
    get() {
      reads++
      return () => true
    },
  })
  assert.throws(f.run, /own DATA/)
  assert.equal(reads, 0)
  const proxy = new Proxy(f.host, {
    get() {
      reads++
      throw Error('foreign getter')
    },
  })
  assert.throws(() => evaluate(proxy, f.observer, f.target), /own DATA/)
  assert.equal(reads, 0)
})
test('asynchronous predicates and guard results fail without leaking rejected promises', async () => {
  const f = fixture()
  ;(f.host as any).eligible = () => Promise.reject(Error('owned async predicate'))
  assert.throws(f.run, /synchronous/)
  const g = fixture()
  ;(g.host as any).guard = (body: () => void) => {
    body()
    return Promise.reject(Error('owned async guard'))
  }
  assert.throws(g.run, /synchronous/)
  await new Promise<void>(resolve => setImmediate(resolve))
})
function scriptFixture(handler: (ctx: ServerScriptContext) => ReturnType<typeof flow.runDefault>) {
  const f = fixture(),
    definition = { id: 'owned:kos', name: 'Owned WillKos', realm: 'server' as const, entryPoints: { 0: handler } },
    engine = new Engine({
      resolver: { contentIdentity: 'owned-will-kos', resolve: id => (id === definition.id ? definition : undefined) },
      host: {
        getObject: id => (['observer', 'target'].includes(id) ? { id, type: id === 'observer' ? 'Npc' : 'Pc' } : null),
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      },
    })
  engine.registerAttachment('observer#22', { scriptId: definition.id, flags: 0, counters: [0, 0, 0, 0], data: {} })
  f.packet[10] = 50
  const run = (draft: Parameters<Parameters<typeof engine.prepareHostDraft>[0]>[0]) => {
    f.host.guard = body => draft.guard(body)
    f.host.willKillOnSight = () => {
      const binding = draft.attachmentBinding('observer#22')
      return (
        binding === null ||
        draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: binding.id,
          attachmentPoint: 22,
          triggererId: 'target',
          attacheeId: 'observer',
          playerId: 'target',
        })
      )
    }
    return f.run()
  }
  return { ...f, engine, invoke: run }
}
test('WillKos runs in the actual script draft, observes staged attachment removal and undoes effects together', () => {
  const f = scriptFixture(ctx => {
      assert.equal(ctx.triggerer?.id, 'target')
      assert.equal(ctx.attachee?.id, 'observer')
      assert.equal(ctx.playerObject?.id, 'target')
      assert.equal(ctx.attachment.id, 'observer#22')
      ctx.shared.flag(13).value = 1
      ctx.attachment.remove()
      return flow.skipDefault()
    }),
    before = f.engine.snapshot()
  try {
    const tx = f.engine.prepareHostDraft(draft => {
      assert.equal(f.invoke(draft), 0)
      assert.equal(draft.attachmentBinding('observer#22'), null)
      assert.equal(f.invoke(draft), 2)
    })
    assert.deepEqual(f.engine.snapshot(), before)
    tx.commit()
    assert.equal(f.engine.snapshot().shared.flags['owned:13'], 1)
    tx.rollback()
    assert.deepEqual(f.engine.snapshot(), before)
    const fault = f.engine.prepareHostDraft(draft => {
      f.invoke(draft)
      draft.enlist({
        apply() {
          throw Error('owned late WillKos apply')
        },
        rollback() {},
      })
    })
    assert.throws(() => fault.commit(), /owned late WillKos apply/)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
test('a reached WillKos script fault keeps its row and rolls back prior script effects', () => {
  const f = scriptFixture(ctx => {
      ctx.shared.flag(13).value = 1
      ctx.at(23)
      throw Error('owned WillKos script failure')
    }),
    before = f.engine.snapshot()
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft(draft => {
          f.invoke(draft)
        }),
      (error: any) =>
        error?.source?.scriptId === 'owned:kos' &&
        error.source.line === 23 &&
        /owned WillKos script failure/.test(error.message),
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.calls.includes('threat'), false)
  } finally {
    f.engine.dispose()
  }
})
