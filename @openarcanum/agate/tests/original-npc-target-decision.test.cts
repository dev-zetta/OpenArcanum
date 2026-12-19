// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric/control cases. Only a genuine Native scene can establish
// Source actor, Reference, health, party and action-owner integration.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcTargetDecision';export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const who = { low: 1, high: 2 },
  focus = { low: 3, high: 4 },
  replacement = { low: 5, high: 6 }
function context(state = 1): any {
  return {
    actor: { ...who },
    target: { ...focus },
    state,
    action: 0,
    spell: 10000,
    category: -1,
    item: null,
    leader: null,
    targetMode: -1,
  }
}
function decision() {
  const trace: any[] = [],
    h: any = {
      guard(body: () => void) {
        body()
      },
      sleeping() {
        trace.push('sleep')
        return false
      },
      nearbyTarget() {
        trace.push('nearby')
        return null
      },
      combatFocus() {
        trace.push('focus')
        return focus
      },
      eligible(_who: any, target: any) {
        trace.push(['eligible', target])
        return target !== null
      },
      invalidFocusCleanup() {
        trace.push('cleanup')
      },
      lastAttacker() {
        trace.push('last')
        return focus
      },
      hostileTarget() {
        trace.push('hostile')
        return replacement
      },
      chooseAction(c: any) {
        trace.push('action')
        c.target = replacement
      },
      changeMode(_who: any, mode: number, target: any) {
        trace.push(['mode', mode, target])
        return { mode, soundId: 77 }
      },
      fleeing() {
        trace.push('flee')
      },
      healthPercentage() {
        trace.push('hp')
        return 80
      },
      random() {
        trace.push('random')
        return 1
      },
    }
  return { h, trace }
}
test('target decision preserves native selected focus across action mutation and captures the returned mode sound', () => {
  const f = decision(),
    c = context()
  api.selectOriginalNpcTargetDecision(f.h, c)
  assert.deepEqual(f.trace, ['sleep', 'focus', ['eligible', focus], 'action', ['mode', 1, focus]])
  assert.equal(c.target === replacement, true)
  assert.equal(c.targetMode, 77)
  assert.equal(c.state, 1)
})
test('target decision keeps cleanup nearby last-attacker and mutable hostile-fallback chronology', () => {
  const f = decision(),
    c = context()
  f.h.combatFocus = () => null
  let checks = 0
  f.h.eligible = () => ++checks === 2
  api.selectOriginalNpcTargetDecision(f.h, c)
  assert.deepEqual(f.trace, ['sleep', 'cleanup', 'nearby', 'last', 'action', ['mode', 1, focus]])
  const g = decision(),
    d = context()
  g.h.combatFocus = () => null
  g.h.eligible = () => false
  g.h.chooseAction = (c: any) => {
    g.trace.push('action')
    c.target = focus
  }
  api.selectOriginalNpcTargetDecision(g.h, d)
  assert.deepEqual(g.trace, ['sleep', 'cleanup', 'nearby', 'last', 'hostile', 'action', ['mode', 1, focus]])
  const empty = decision()
  empty.h.combatFocus = () => null
  empty.h.eligible = () => false
  empty.h.hostileTarget = () => null
  api.selectOriginalNpcTargetDecision(empty.h, context())
  assert.deepEqual(empty.trace.at(-1), ['mode', 0, null])
})
test('target decision preserves idle fleeing surrender and sleeping lazy branches', () => {
  const idle = decision()
  api.selectOriginalNpcTargetDecision(idle.h, context(0))
  assert.deepEqual(idle.trace, ['sleep', 'nearby'])
  const flee = decision()
  api.selectOriginalNpcTargetDecision(flee.h, context(2))
  assert.deepEqual(flee.trace, ['sleep', 'flee'])
  const low = decision()
  low.h.healthPercentage = () => 79
  api.selectOriginalNpcTargetDecision(low.h, context(3))
  assert.deepEqual(low.trace, ['sleep'])
  const high = decision()
  api.selectOriginalNpcTargetDecision(high.h, context(3))
  assert.deepEqual(high.trace, ['sleep', 'hp', 'random', ['mode', 0, null]])
  const asleep = decision()
  asleep.h.sleeping = () => true
  api.selectOriginalNpcTargetDecision(asleep.h, context())
  assert.deepEqual(asleep.trace, [])
})
test('target decision rejects unknown host or context suppliers before invoking their getters or proxy traps', () => {
  let touches = 0
  const p = new Proxy(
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
      ownKeys() {
        touches++
        throw Error('proxy')
      },
    },
  )
  assert.throws(() => api.selectOriginalNpcTargetDecision(p, context()), /own synchronous host/)
  const f = decision()
  Object.defineProperty(f.h, 'eligible', {
    get() {
      touches++
      throw Error('getter')
    },
  })
  assert.throws(() => api.selectOriginalNpcTargetDecision(f.h, context()), /own DATA/)
  const g = decision()
  assert.throws(() => api.selectOriginalNpcTargetDecision(g.h, p), /own native context/)
  assert.equal(touches, 0)
})
test('target decision retains caught faults rejects replay and detects context actor replacement', () => {
  const f = decision()
  f.h.chooseAction = () => {
    throw Error('owned target fault')
  }
  f.h.guard = (body: () => void) => {
    try {
      body()
    } catch {}
  }
  assert.throws(() => api.selectOriginalNpcTargetDecision(f.h, context()), /owned target fault/)
  const g = decision()
  g.h.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(() => api.selectOriginalNpcTargetDecision(g.h, context()), /guard replay/)
  const h = decision()
  h.h.chooseAction = (c: any) => {
    c.actor = replacement
  }
  assert.throws(() => api.selectOriginalNpcTargetDecision(h.h, context()), /actor changed/)
  const omitted = decision()
  omitted.h.guard = () => {}
  assert.throws(() => api.selectOriginalNpcTargetDecision(omitted.h, context()), /completed synchronous guard/)
})
function eligibility() {
  const observer = { name: 'observer' },
    target = { name: 'target' },
    trace: string[] = [],
    values = new Map<string, number>(),
    set = (actor: any, field: number, value: number) => values.set(actor.name + ':' + field, value),
    h: any = {
      guard(body: () => void) {
        body()
      },
      intField(a: any, key: number) {
        trace.push(a.name + ':' + key)
        return values.get(a.name + ':' + key) ?? (key === 0x14f ? 16 : key === 0x16 ? 1 : 0)
      },
      leader(a: any) {
        trace.push('leader:' + a.name)
        return null
      },
      dead() {
        trace.push('dead')
        return false
      },
      unconscious() {
        trace.push('unconscious')
        return false
      },
      nearbyTarget() {
        trace.push('nearby')
        return null
      },
      visible() {
        trace.push('visible')
        return true
      },
      intelligence() {
        trace.push('intelligence')
        return 8
      },
      destroyedNoncritter() {
        trace.push('destroyed')
        return false
      },
      distance() {
        trace.push('distance')
        return 20n
      },
      sneaking() {
        trace.push('sneaking')
        return false
      },
      prowlingTraining() {
        trace.push('training')
        return 3
      },
      perceptionBlocked() {
        trace.push('blocked')
        return true
      },
    }
  return { observer, target, h, trace, set }
}
test('target eligibility follows actual type health leaders visibility intelligence distance and stealth order', () => {
  const f = eligibility()
  assert.equal(api.originalNpcTargetEligible(f.h, f.observer, f.target), true)
  assert.deepEqual(f.trace, [
    'target:19',
    'leader:observer',
    'target:335',
    'dead',
    'unconscious',
    'leader:target',
    'target:20',
    'visible',
    'intelligence',
    'target:22',
    'distance',
    'sneaking',
  ])
  const noTarget = eligibility()
  assert.equal(api.originalNpcTargetEligible(noTarget.h, noTarget.observer, null), false)
  assert.deepEqual(noTarget.trace, [])
  const hidden = eligibility()
  hidden.set(hidden.target, 0x13, 0x100)
  assert.equal(api.originalNpcTargetEligible(hidden.h, hidden.observer, hidden.target), false)
  assert.deepEqual(hidden.trace, ['target:19'])
})
test('target eligibility preserves unconscious preferred-target recursion and party exclusions', () => {
  const f = eligibility()
  f.h.unconscious = () => true
  f.set(f.observer, 0xda, 0x10000000)
  assert.equal(api.originalNpcTargetEligible(f.h, f.observer, f.target), false)
  assert.equal(f.trace.includes('nearby'), false)
  const g = eligibility()
  g.h.unconscious = () => true
  g.h.nearbyTarget = () => ({})
  assert.equal(api.originalNpcTargetEligible(g.h, g.observer, g.target), false)
  const same = eligibility()
  same.h.leader = (a: any) => (a === same.observer ? same.target : null)
  assert.equal(api.originalNpcTargetEligible(same.h, same.observer, same.target), false)
  const shared = eligibility(),
    leader = {}
  shared.h.leader = () => leader
  assert.equal(api.originalNpcTargetEligible(shared.h, shared.observer, shared.target), false)
})
test('target eligibility keeps native intelligence name gate and distance-before-prowling short circuits', () => {
  const f = eligibility()
  f.set(f.target, 0x16, 6719)
  assert.equal(api.originalNpcTargetEligible(f.h, f.observer, f.target), false)
  assert.equal(f.trace.includes('distance'), false)
  const g = eligibility()
  g.h.intelligence = () => 4
  g.set(g.target, 0x16, 6719)
  assert.equal(api.originalNpcTargetEligible(g.h, g.observer, g.target), true)
  assert.equal(g.trace.includes('target:22'), false)
  const far = eligibility()
  far.h.distance = () => 21n
  assert.equal(api.originalNpcTargetEligible(far.h, far.observer, far.target), false)
  assert.equal(far.trace.includes('sneaking'), false)
  const sneak = eligibility()
  sneak.h.sneaking = () => true
  assert.equal(api.originalNpcTargetEligible(sneak.h, sneak.observer, sneak.target), false)
  assert.equal(sneak.trace.at(-1), 'blocked')
  const trained = eligibility()
  trained.h.sneaking = () => true
  trained.h.prowlingTraining = () => 2
  assert.equal(api.originalNpcTargetEligible(trained.h, trained.observer, trained.target), true)
  assert.equal(trained.trace.includes('blocked'), false)
})
test('target visibility preserves invisible PC exception selector ordering and observer override', () => {
  const a = {},
    b = {},
    trace: number[] = [],
    h: any = {
      intField(entity: any, key: number) {
        if (key === 0x14) return entity === b ? 1 : 0
        return key === 0x14f ? 15 : 0
      },
      targetException(_a: any, selector: number, zero: number) {
        assert.equal(zero, 0)
        trace.push(selector)
        return false
      },
      combatModeActive() {
        trace.push(99)
        return true
      },
    }
  assert.equal(api.originalNpcTargetVisible(h, a, b), true)
  assert.deepEqual(trace, [19, 27, 99])
  h.targetException = (_a: any, selector: number) => {
    trace.push(selector)
    return true
  }
  trace.length = 0
  assert.equal(api.originalNpcTargetVisible(h, a, b), true)
  assert.deepEqual(trace, [19])
  h.intField = (entity: any, key: number) => (key === 0x14 ? (entity === b ? 1 : 0x200) : 0)
  trace.length = 0
  assert.equal(api.originalNpcTargetVisible(h, a, b), true)
  assert.deepEqual(trace, [])
})
function action() {
  const trace: any[] = [],
    row = Array(17).fill(0)
  row[13] = 50
  const draws = [1, 80],
    h: any = {
      guard(body: () => void) {
        body()
      },
      intField() {
        return 0
      },
      spellsEnabled() {
        trace.push('enabled')
        return true
      },
      healthPercentage() {
        trace.push('hp')
        return 100
      },
      targetWorthSpells() {
        trace.push('worth')
        return true
      },
      packet() {
        trace.push('packet')
        return row
      },
      random(min: number, max: number) {
        trace.push(['draw', min, max])
        return draws.shift()!
      },
      followerCount() {
        trace.push('followers')
        return 0
      },
      trySpell(_c: any, category: number) {
        trace.push(['spell', category])
        return false
      },
    }
  return { h, trace, row, draws }
}
test('target action retains both empty-pool draws and category1 category2 category3 order', () => {
  const f = action(),
    c = context()
  api.chooseOriginalNpcTargetAction(f.h, c)
  assert.deepEqual(f.trace, [
    'enabled',
    'packet',
    ['draw', 1, 100],
    'followers',
    ['spell', 1],
    'packet',
    ['draw', 1, 100],
    ['spell', 2],
    ['spell', 3],
  ])
  assert.equal(c.action, 0)
  const g = action()
  g.h.followerCount = () => 1
  api.chooseOriginalNpcTargetAction(g.h, context())
  assert.equal(
    g.trace.some(x => Array.isArray(x) && x[0] === 'spell' && x[1] === 1),
    false,
  )
})
test('target action chance thresholds and leader veto preserve the reached RNG and packet reads', () => {
  const f = action()
  f.draws.splice(0, 2, 26)
  api.chooseOriginalNpcTargetAction(f.h, context())
  assert.deepEqual(f.trace, ['enabled', 'packet', ['draw', 1, 100]])
  const g = action()
  g.row[15] = 2
  g.draws.splice(0, 2, 26, 1)
  api.chooseOriginalNpcTargetAction(g.h, context())
  assert.equal(
    g.trace.some(x => Array.isArray(x) && x[0] === 'spell' && x[1] === 3),
    true,
  )
  const leader = action(),
    c = context()
  c.leader = replacement
  leader.h.targetWorthSpells = () => false
  api.chooseOriginalNpcTargetAction(leader.h, c)
  assert.deepEqual(leader.trace, ['enabled', 'hp', 'hp', ['draw', 1, 100]])
})
test('target action global and actor gates stay lazy while a selected spell preserves its context action', () => {
  const disabled = action()
  disabled.h.spellsEnabled = () => false
  const c = context()
  c.action = 3
  api.chooseOriginalNpcTargetAction(disabled.h, c)
  assert.equal(c.action, 0)
  assert.deepEqual(disabled.trace, [])
  const silent = action()
  silent.h.intField = () => 0x400000
  api.chooseOriginalNpcTargetAction(silent.h, context())
  assert.deepEqual(silent.trace, [])
  const selected = action(),
    d = context()
  selected.h.trySpell = (c: any, category: number) => {
    selected.trace.push(['spell', category])
    if (category === 2) {
      c.action = 1
      c.spell = 123
      return true
    }
    return false
  }
  api.chooseOriginalNpcTargetAction(selected.h, d)
  assert.equal(d.action, 1)
  assert.equal(d.spell, 123)
  assert.equal(
    selected.trace.some(x => Array.isArray(x) && x[1] === 3),
    false,
  )
})
test('target action rejects malformed packets and out-of-range random values without accepting a default action', () => {
  const f = action()
  let touched = 0
  Object.defineProperty(f.row, '15', {
    get() {
      touched++
      throw Error('getter')
    },
  })
  assert.throws(() => api.chooseOriginalNpcTargetAction(f.h, context()), /own DATA/)
  assert.equal(touched, 0)
  const g = action()
  g.h.random = () => 101
  assert.throws(() => api.chooseOriginalNpcTargetAction(g.h, context()), /native1..100/)
  const h = action()
  h.h.trySpell = async () => false
  assert.throws(() => api.chooseOriginalNpcTargetAction(h.h, context()), /synchronous own port/)
})
test('target action RNG and selected mode effects roll back with a later real Script transaction fault', () => {
  const engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-target-choice',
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
    before = engine.snapshot()
  let effect = 0
  const tx = engine.prepareHostDraft((draft: any) => {
    const a = action()
    a.h.guard = (body: () => void) => draft.guard(body)
    a.h.random = (min: number, max: number) => draft.random(min, max)
    api.chooseOriginalNpcTargetAction(a.h, context())
    const d = decision()
    d.h.guard = (body: () => void) => draft.guard(body)
    d.h.changeMode = () => {
      draft.enlist({
        apply() {
          effect = 1
        },
        rollback() {
          effect = 0
        },
      })
      return { mode: 1, soundId: null }
    }
    api.selectOriginalNpcTargetDecision(d.h, context())
    draft.enlist({
      apply() {
        throw Error('owned late target fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late target fault/)
  assert.equal(effect, 0)
  assert.deepEqual(engine.snapshot(), before)
  engine.dispose()
})
export type {}
