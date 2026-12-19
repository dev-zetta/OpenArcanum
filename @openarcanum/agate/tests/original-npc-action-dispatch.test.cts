// SPDX-License-Identifier: GPL-3.0-or-later
// Owned control cases, separate from Source actor/goal-owner acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcActionDispatch';export {prepareOriginalAttackGoalRequest} from './server/combat/OriginalAttackCallbacks';export {default as Engine} from './shared/scripting/ScriptEngine'",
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
  other = { low: 3, high: 4 },
  item = { low: 5, high: 6 },
  place = { low: 7, high: 8 }
function context(mode = 1, action = 0): any {
  return {
    actor: { ...who },
    target: { ...other },
    state: mode,
    action,
    spell: 10000,
    category: -1,
    item: null,
    leader: null,
    targetMode: -1,
  }
}
function dispatch() {
  const trace: string[] = [],
    h: any = {
      guard(body: () => void) {
        body()
      },
      turnBased() {
        trace.push('turn')
        return false
      },
      activeActor() {
        trace.push('active')
        return other
      },
      npcFlags() {
        trace.push('flags')
        return 0
      },
      retreat() {
        trace.push('retreat')
      },
      spell() {
        trace.push('spell')
      },
      actionTwo() {
        trace.push('two')
      },
      item() {
        trace.push('item')
      },
      idle() {
        trace.push('idle')
      },
      fighting() {
        trace.push('fight')
      },
      fleeing() {
        trace.push('flee')
      },
      surrendered() {
        trace.push('surrender')
      },
    }
  return { h, trace }
}
test('action dispatch checks the exact active turn actor before flags or actions', () => {
  const f = dispatch()
  f.h.turnBased = () => true
  api.dispatchOriginalNpcAction(f.h, context())
  assert.deepEqual(f.trace, ['active'])
  f.h.activeActor = () => ({ ...who })
  api.dispatchOriginalNpcAction(f.h, context())
  assert.deepEqual(f.trace, ['active', 'flags', 'fight'])
})
test('action dispatch prioritizes retreat override then explicit action over ordinary modes', () => {
  for (const [action, name] of [
    [1, 'spell'],
    [2, 'two'],
    [3, 'item'],
  ] as const) {
    const f = dispatch()
    api.dispatchOriginalNpcAction(f.h, context(3, action))
    assert.equal(f.trace.at(-1), name)
  }
  const f = dispatch()
  f.h.npcFlags = () => 0x10000000
  api.dispatchOriginalNpcAction(f.h, context(1, 1))
  assert.deepEqual(f.trace, ['turn', 'retreat'])
})
test('action dispatch sends native action zero to the matching ordinary mode', () => {
  for (const [mode, name] of [
    [0, 'idle'],
    [1, 'fight'],
    [2, 'flee'],
    [3, 'surrender'],
  ] as const) {
    const f = dispatch()
    api.dispatchOriginalNpcAction(f.h, context(mode))
    assert.equal(f.trace.at(-1), name)
  }
})
test('action dispatch rejects unknown suppliers replay swallowed faults and changed actor identity', () => {
  let reads = 0
  const p = new Proxy(
    {},
    {
      getOwnPropertyDescriptor() {
        reads++
        throw Error('proxy')
      },
      ownKeys() {
        reads++
        throw Error('proxy')
      },
    },
  )
  assert.throws(() => api.dispatchOriginalNpcAction(p, context()), /own synchronous host/)
  const f = dispatch()
  Object.defineProperty(f.h, 'fighting', {
    get() {
      reads++
      throw Error('getter')
    },
  })
  assert.throws(() => api.dispatchOriginalNpcAction(f.h, context()), /own DATA/)
  assert.equal(reads, 0)
  const g = dispatch()
  g.h.guard = (body: () => void) => {
    try {
      body()
    } catch {}
  }
  g.h.fighting = () => {
    throw Error('owned dispatch fault')
  }
  assert.throws(() => api.dispatchOriginalNpcAction(g.h, context()), /owned dispatch fault/)
  const h = dispatch()
  h.h.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(() => api.dispatchOriginalNpcAction(h.h, context()), /guard replay/)
  const changed = dispatch()
  changed.h.fighting = (c: any) => {
    c.actor = other
  }
  assert.throws(() => api.dispatchOriginalNpcAction(changed.h, context()), /actor changed/)
})
function fighting() {
  const trace: any[] = [],
    row = Array(17).fill(0),
    h: any = {
      guard(body: () => void) {
        body()
      },
      packet() {
        trace.push('packet')
        return row
      },
      npcFlags() {
        trace.push('flags')
        return 0x40000001
      },
      setNpcFlags(_a: any, word: number) {
        trace.push(['write', word])
      },
      distance() {
        trace.push('distance')
        return 4n
      },
      random() {
        trace.push('draw')
        return 1
      },
      retreat() {
        trace.push('retreat')
      },
      tacticalThrow() {
        trace.push('throw')
        return false
      },
      requestAttack(_a: any, _b: any, sound: number) {
        trace.push(['attack', sound])
        return 0
      },
    }
  return { h, trace, row }
}
test('fighting action reads packet flags and distance then ignores normal attack request return zero', () => {
  const f = fighting()
  api.runOriginalNpcFightingAction(f.h, context())
  assert.deepEqual(f.trace, ['packet', 'flags', 'distance', 'throw', ['attack', -1]])
  const selected = fighting()
  selected.h.tacticalThrow = () => true
  api.runOriginalNpcFightingAction(selected.h, context())
  assert.equal(
    selected.trace.some(x => Array.isArray(x) && x[0] === 'attack'),
    false,
  )
})
test('fighting retreat preserves packet15 strict range draw and captured flag word', () => {
  const f = fighting()
  f.row[15] = 5
  api.runOriginalNpcFightingAction(f.h, context())
  assert.deepEqual(f.trace, ['packet', 'flags', 'distance', 'draw', ['write', 0x50000001], 'retreat'])
  const equal = fighting()
  equal.row[15] = 4
  api.runOriginalNpcFightingAction(equal.h, context())
  assert.equal(equal.trace.includes('draw'), false)
  const skipped = fighting()
  skipped.row[15] = 5
  skipped.h.random = () => 20
  api.runOriginalNpcFightingAction(skipped.h, context())
  assert.equal(skipped.trace.includes('throw'), true)
  const invalid = fighting()
  invalid.row[15] = 5
  invalid.h.random = () => 21
  assert.throws(() => api.runOriginalNpcFightingAction(invalid.h, context()), /native1..20/)
})
test('raw tactical throwing investment uses low6 bits without skill scaling effects or training', () => {
  const trace: any[] = [],
    h = {
      objectType() {
        trace.push('type')
        return 16
      },
      skillWord(_a: any, index: number) {
        trace.push(index)
        return 0xc5
      },
    }
  assert.equal(api.originalNpcRawBasicSkill(h, who, 3), 5)
  assert.deepEqual(trace, ['type', 3])
  trace.length = 0
  assert.equal(api.originalNpcRawBasicSkill(h, who, 12), 0)
  assert.deepEqual(trace, ['type'])
  h.objectType = () => 14
  trace.length = 0
  assert.equal(api.originalNpcRawBasicSkill(h, who, 3), 0)
  assert.deepEqual(trace, [])
})
function tactical() {
  const trace: any[] = [],
    h: any = {
      guard(body: () => void) {
        body()
      },
      npcFlags() {
        trace.push('flags')
        return 0x40000001
      },
      setNpcFlags(_a: any, value: number) {
        trace.push(['write', value])
      },
      throwingInvestment() {
        trace.push('points')
        return 0
      },
      findThrowItem() {
        trace.push('item')
        return item
      },
      throwRadius() {
        trace.push('radius')
        return 2
      },
      targetLocation() {
        trace.push('location')
        return place
      },
      pathBlocker() {
        trace.push('path')
        return null
      },
      withNearbyActors(_a: any, _r: number, _m: number, body: (rows: any[]) => boolean) {
        trace.push('open')
        const value = body([])
        trace.push('close')
        return value
      },
      dead() {
        trace.push('dead')
        return false
      },
      blocksThrow() {
        trace.push('protected')
        return false
      },
      throwAt() {
        trace.push('launch')
        return 0
      },
    }
  return { h, trace }
}
test('tactical throw leaves absent or retreating flag words untouched and lazy', () => {
  for (const word of [1, 0x50000001]) {
    const f = tactical()
    f.h.npcFlags = () => word
    assert.equal(api.tryOriginalNpcTacticalThrow(f.h, context(), 5n), false)
    assert.deepEqual(f.trace, [])
  }
})
test('tactical throw clears the one-shot bit before zero investment or missing item', () => {
  const f = tactical()
  assert.equal(api.tryOriginalNpcTacticalThrow(f.h, context(), 5n), false)
  assert.deepEqual(f.trace, ['flags', ['write', 1], 'points'])
  const g = tactical()
  g.h.throwingInvestment = () => 1
  g.h.findThrowItem = () => null
  assert.equal(api.tryOriginalNpcTacticalThrow(g.h, context(), 5n), false)
  assert.deepEqual(g.trace, ['flags', ['write', 1]])
})
test('tactical throw uses signed radius comparison and blocks before nearby enumeration', () => {
  const f = tactical()
  f.h.throwingInvestment = () => 1
  assert.equal(api.tryOriginalNpcTacticalThrow(f.h, context(), 2n), false)
  assert.equal(f.trace.includes('path'), false)
  const g = tactical()
  g.h.throwingInvestment = () => 1
  g.h.pathBlocker = () => other
  assert.equal(api.tryOriginalNpcTacticalThrow(g.h, context(), 5n), false)
  assert.equal(g.trace.includes('open'), false)
  const signed = tactical()
  signed.h.throwingInvestment = () => 1
  signed.h.throwRadius = () => -1
  assert.equal(api.tryOriginalNpcTacticalThrow(signed.h, context(), 0n), true)
})
test('tactical throw closes the nearby list then rereads location and ignores normal launch return', () => {
  const f = tactical()
  f.h.throwingInvestment = () => 1
  assert.equal(api.tryOriginalNpcTacticalThrow(f.h, context(), 5n), true)
  assert.deepEqual(f.trace, [
    'flags',
    ['write', 1],
    'item',
    'radius',
    'location',
    'path',
    'open',
    'close',
    'location',
    'launch',
  ])
  const blocked = tactical()
  blocked.h.throwingInvestment = () => 1
  blocked.h.withNearbyActors = (_a: any, _r: number, _m: number, body: any) => body([other])
  blocked.h.blocksThrow = () => true
  assert.equal(api.tryOriginalNpcTacticalThrow(blocked.h, context(), 5n), false)
  assert.equal(blocked.trace.includes('launch'), false)
})
test('tactical throw rejects list replay asynchronous ports and actor replacement after its write', () => {
  const f = tactical()
  f.h.throwingInvestment = () => 1
  f.h.withNearbyActors = (_a: any, _r: number, _m: number, body: any) => {
    body([])
    return body([])
  }
  assert.throws(() => api.tryOriginalNpcTacticalThrow(f.h, context(), 5n), /nearby list replay/)
  const g = tactical()
  g.h.throwAt = async () => 0
  assert.throws(() => api.tryOriginalNpcTacticalThrow(g.h, context(), 5n), /synchronous own port/)
  const h = tactical(),
    c = context()
  h.h.setNpcFlags = () => {
    c.actor = other
  }
  assert.throws(() => api.tryOriginalNpcTacticalThrow(h.h, c, 5n), /actor changed/)
})
test('attack request preparation reaches the actual goal constructor only after weapon cost and liveness gates', () => {
  const trace: string[] = [],
    h: any = {
      guard: (body: () => void) => body(),
      equippedWeapon() {
        trace.push('weapon')
        return null
      },
      intField(_a: any, key: number) {
        trace.push('field:' + key)
        return 0
      },
      assertionFailed() {
        throw Error('assert')
      },
      attackCost() {
        trace.push('cost')
        return 5
      },
      canStart() {
        trace.push('can')
        return 1
      },
      prepareGoal() {
        trace.push('goal18')
        throw Error('owned missing goal owner')
      },
      setGoalTarget() {
        throw Error('unexpected target')
      },
      goalConflicts() {
        throw Error('unexpected conflict')
      },
      moveBlocker() {
        throw Error('unexpected blocker')
      },
      pleaseMove() {
        throw Error('unexpected pleaseMove')
      },
      clearActorGoal() {
        throw Error('unexpected cleanup')
      },
      checkRemove() {
        throw Error('unexpected remove')
      },
      remove() {
        throw Error('unexpected remove')
      },
      throwGoal() {
        throw Error('unexpected throw')
      },
      location() {
        throw Error('unexpected location')
      },
    }
  assert.throws(() => api.prepareOriginalAttackGoalRequest(h, 'defender', 'attacker', -1), /owned missing goal owner/)
  assert.deepEqual(trace, ['weapon', 'cost', 'can', 'field:20', 'field:219', 'goal18'])
  trace.length = 0
  h.canStart = () => 0
  assert.deepEqual(api.prepareOriginalAttackGoalRequest(h, 'defender', 'attacker', -1), { kind: 'completed', value: 0 })
  assert.deepEqual(trace, ['weapon', 'cost'])
})
test('dispatch flag and RNG effects use the enclosing real Script transaction and roll back after a later fault', () => {
  const engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-dispatch',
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
  let flags = 0x40000001
  const tx = engine.prepareHostDraft((draft: any) => {
    const f = tactical()
    f.h.guard = (body: () => void) => draft.guard(body)
    f.h.setNpcFlags = (_a: any, value: number) => {
      draft.enlist({
        apply() {
          flags = value
        },
        rollback() {
          flags = 0x40000001
        },
      })
    }
    api.tryOriginalNpcTacticalThrow(f.h, context(), 5n)
    draft.random(1, 20)
    draft.enlist({
      apply() {
        throw Error('owned late dispatch fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late dispatch fault/)
  assert.equal(flags, 0x40000001)
  assert.deepEqual(engine.snapshot(), before)
  engine.dispose()
})
export type {}
