// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalLockpickContext,
  OriginalLockpickHost,
  OriginalLockpickPacket,
} from '../dist-types/server/authority/OriginalLockpickSkill'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/server/authority/OriginalLockpickSkill') & {
  ScriptEngine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
  OwnedObjectLocks: typeof import('../dist-types/server/authority/OwnedObjectLocks').default
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalLockpickSkill';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';export {default as OwnedObjectLocks} from './server/authority/OwnedObjectLocks';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-lockpick-skill-tests.ts',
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
function fixture() {
  const trace: unknown[] = [],
    packets: Readonly<OriginalLockpickPacket<string>>[] = [],
    rolls = [50, 90],
    state = {
      mode: 0,
      chance: 60,
      training: 0,
      targetType: 1,
      itemType: 14,
      critterFlags: 0,
      light: 255,
      inverted: false,
      genericFlags: 2,
      bonus: 5,
      dc: 0,
      currentHp: 100,
      maximumHp: 100,
      actorType: 15,
      fate: 0,
      locked: 1,
      jammed: 0,
      local: 1,
      ledLocal: 1,
      callback: true,
      successFold: 0,
      failureFold: 0,
    }
  const record = <T,>(name: string, value: T, ...args: unknown[]): T => {
    trace.push(args.length ? [name, ...args] : name)
    return value
  }
  const host: OriginalLockpickHost<string> = {
    guard: body => body(),
    processingMode: () => record('mode', state.mode),
    chance: () => record('chance', state.chance),
    training: () => record('training', state.training),
    targetLocation: () => record('location', { low: 3, high: 4 }),
    targetType: () => record('targetType', state.targetType),
    itemType: () => record('itemType', state.itemType),
    userCritterFlags: () => record('critterFlags', state.critterFlags),
    objectLight: (target, at) => record('light', state.light, target, at),
    invertedVision: () => record('vision', state.inverted),
    genericFlags: () => record('genericFlags', state.genericFlags),
    genericUsageBonus: () => record('bonus', state.bonus),
    lockDifficulty: type => record('dc', state.dc, type),
    currentItemHitPoints: () => record('currentHp', state.currentHp),
    maximumItemHitPoints: () => record('maximumHp', state.maximumHp),
    foldSpecial: (special, value) =>
      record('fold', value + (special === 3 ? state.successFold : state.failureFold), special, value),
    roll: (low, high) => {
      const result = rolls.shift()
      assert.notEqual(result, undefined)
      return record('roll', result!, low, high)
    },
    userType: () => record('actorType', state.actorType),
    useFate: choice => record('fate', state.fate, choice),
    captureObject: id => record('capture', id, id),
    locked: () => record('locked', state.locked),
    setLocked: value => {
      trace.push(['setLocked', value])
      state.locked = value
    },
    setJammed: value => {
      trace.push(['setJammed', value])
      state.jammed = value
    },
    alertWitnesses: (failed, mode) => {
      trace.push(['alert', failed, mode])
    },
    isLocalPc: () => record('local', state.local),
    isLocalPcOrFollower: () => record('ledLocal', state.ledLocal),
    hasResultCallback: () => record('callback?', state.callback),
    resultCallback: success => {
      trace.push(['callback', success])
    },
    sendResult: packet => {
      trace.push('packet')
      packets.push(packet)
    },
  }
  const context: OriginalLockpickContext = { userId: 'pc', targetId: 'door', itemId: null, adjustment: 0, flags: 0 }
  return { host, state, context, trace, packets, rolls, run: () => api.performOriginalLockpickSkill(context, host) }
}
const effects = (trace: unknown[]) =>
  trace.filter(v => Array.isArray(v) && ['setLocked', 'setJammed', 'alert', 'callback'].includes(v[0] as string))

test('technical2 uses native Dexterity caps six-times-level Intelligence and local difficulty before95 clamp', () => {
  for (const [points, dexterity, level] of [
    [0, 8, 0],
    [1, 8, 4],
    [2, 8, 7],
    [2, 9, 8],
    [5, 15, 19],
    [63, 20, 20],
  ])
    assert.equal(api.originalLockpickLevel(points!, dexterity!), level)
  assert.deepEqual(
    [null, 0, 1, 2].map(d => api.originalLockpickChance(20, false, d as 0 | 1 | 2 | null)),
    [95, 95, 95, 90],
  )
  assert.deepEqual(
    [null, 0, 1, 2].map(d => api.originalLockpickChance(4, true, d as 0 | 1 | 2 | null)),
    [34, 51, 34, 26],
  )
  assert.throws(() => api.originalLockpickLevel(64, 8), /reviewed/)
  assert.throws(() => api.originalLockpickChance(21, false, null), /reviewed/)
})
test('7160 rereads skill and training before either roll then captures both objects before lock effects', () => {
  const f = fixture(),
    result = f.run()
  assert.deepEqual(result, { nativeReturn: 1, flags: 1, success: true, critical: false, packetFlags: 12 })
  assert.deepEqual(f.trace, [
    'mode',
    'chance',
    'training',
    'chance',
    'training',
    'location',
    'targetType',
    'critterFlags',
    ['light', 'door', { low: 3, high: 4 }],
    'vision',
    ['dc', 1],
    ['roll', 1, 100],
    ['roll', 1, 100],
    ['fold', 3, 30],
    'actorType',
    ['fate', 10],
    ['capture', 'pc'],
    ['capture', 'door'],
    'locked',
    ['setLocked', 0],
    ['alert', 0, 0],
    'ledLocal',
    'callback?',
    ['callback', 1],
  ])
})
test('ordinary failure is processed, alerts witnesses and leaves the lock unchanged', () => {
  const f = fixture()
  f.rolls.splice(0, 2, 90, 90)
  assert.deepEqual(f.run(), { nativeReturn: 1, flags: 0, success: false, critical: false, packetFlags: 8 })
  assert.deepEqual(effects(f.trace), [
    ['alert', 1, 0],
    ['callback', 0],
  ])
  assert.equal(f.state.locked, 1)
  assert.equal(f.state.jammed, 0)
})
test('critical failure jams only a currently locked target; successful unlocked use locks it', () => {
  const failed = fixture()
  failed.rolls.splice(0, 2, 90, 1)
  assert.equal(failed.run().critical, true)
  assert.deepEqual(effects(failed.trace), [
    ['setJammed', 1],
    ['alert', 1, 0],
    ['callback', 0],
  ])
  const unlocked = fixture()
  unlocked.state.locked = 0
  assert.equal(unlocked.run().packetFlags, 9)
  assert.deepEqual(effects(unlocked.trace), [
    ['setLocked', 1],
    ['callback', 1],
  ])
  assert.equal(unlocked.trace.includes('ledLocal'), false)
  const missed = fixture()
  missed.state.locked = 0
  missed.rolls.splice(0, 2, 90, 1)
  assert.deepEqual(missed.run(), { nativeReturn: 1, flags: 0x10, success: false, critical: true, packetFlags: 0 })
  assert.deepEqual(effects(missed.trace), [])
})
test('forced success still consumes two rolls and PC Fate10 runs after the critical fold', () => {
  const forced = fixture()
  forced.context = { ...forced.context, flags: 0x1000 }
  const run = api.performOriginalLockpickSkill(forced.context, forced.host)
  assert.equal(run.success, true)
  assert.equal(forced.rolls.length, 0)
  const fate = fixture()
  fate.rolls.splice(0, 2, 90, 90)
  fate.state.fate = 1
  const result = fate.run()
  assert.deepEqual([result.success, result.critical, result.flags], [true, true, 0x11])
  assert.deepEqual(effects(fate.trace), [
    ['setLocked', 0],
    ['alert', 0, 0],
    ['callback', 1],
  ])
  const npc = fixture()
  npc.state.actorType = 16
  npc.state.fate = 1
  assert.equal(npc.run().critical, false)
  assert.equal(
    npc.trace.some(v => Array.isArray(v) && v[0] === 'fate'),
    false,
  )
})
test('native adjustment is added twice and a Generic IsLockpick bonus is subtracted once', () => {
  const f = fixture()
  const input = { ...f.context, itemId: 'tool', adjustment: 5 }
  f.rolls.splice(0, 2, 56, 90)
  assert.equal(api.performOriginalLockpickSkill(input, f.host).success, false, '56 +5 +5 -5 exceeds60')
  assert.equal(f.trace.filter(v => v === 'bonus').length, 1)
  const ignored = fixture()
  ignored.state.genericFlags = 0
  ignored.state.bonus = 100
  ignored.rolls.splice(0, 2, 61, 90)
  assert.equal(api.performOriginalLockpickSkill({ ...ignored.context, itemId: 'tool' }, ignored.host).success, false)
  assert.equal(ignored.trace.includes('bonus'), false)
})
test('expert training skips light and master halves only a positive Portal or Container DC', () => {
  for (const type of [1, 2])
    for (const dc of [-9, 9]) {
      const f = fixture()
      f.state.training = 3
      f.state.targetType = type
      f.state.dc = dc
      f.state.light = 0
      f.rolls.splice(0, 2, 56, 90)
      assert.equal(f.run().success, true)
      assert.equal(
        f.trace.some(v => Array.isArray(v) && v[0] === 'light'),
        false,
      )
    }
  const expert = fixture()
  expert.state.training = 2
  expert.state.dc = 9
  expert.rolls.splice(0, 2, 56, 90)
  assert.equal(expert.run().success, false)
})
test('darkness vision and impairment modifiers retain context flags and original precedence', () => {
  const dark = fixture()
  dark.state.light = 0
  assert.equal(dark.run().flags, 0x400)
  assert.equal(dark.state.locked, 1)
  const inverted = fixture()
  inverted.state.light = 0
  inverted.state.inverted = true
  assert.equal(inverted.run().flags, 1)
  const impaired = fixture()
  impaired.state.critterFlags = 0x80 | 0x100 | 0x200
  impaired.rolls.splice(0, 2, 1, 90)
  assert.equal(impaired.run().flags, 0x800)
  assert.deepEqual(effects(impaired.trace), [
    ['alert', 1, 0],
    ['callback', 0],
  ])
})
test('damaged tool critical failure uses current HP and maximum HP before the Special5 fold', () => {
  const f = fixture()
  f.state.currentHp = 50
  f.rolls.splice(0, 2, 90, 44)
  assert.equal(api.performOriginalLockpickSkill({ ...f.context, itemId: 'tool' }, f.host).critical, true)
  const fold = f.trace.find(v => Array.isArray(v) && v[0] === 'fold')
  assert.deepEqual(fold, ['fold', 5, 45])
  const minimum = fixture()
  minimum.state.chance = 99
  minimum.state.failureFold = -100
  minimum.rolls.splice(0, 2, 100, 2)
  assert.equal(minimum.run().critical, true)
})
test('readonly multiplayer returns before any skill read; authoritative packet follows result callback', () => {
  const readOnly = fixture()
  readOnly.state.mode = 1
  assert.deepEqual(readOnly.run(), { nativeReturn: 0, flags: 0, success: null, critical: null, packetFlags: null })
  assert.deepEqual(readOnly.trace, ['mode'])
  const f = fixture()
  f.state.mode = 3
  f.run()
  assert.deepEqual(f.packets, [{ type: 0x59, bytes: 0x40, flags: 12, user: 'pc', target: 'door', success: 1 }])
  assert.equal(f.trace.at(-1), 'packet')
  assert.equal(Object.isFrozen(f.packets[0]), true)
})
test('nonlocal users and absent legacy callbacks do not acquire local presentation', () => {
  const nonlocal = fixture()
  nonlocal.state.ledLocal = 0
  nonlocal.run()
  assert.equal(nonlocal.trace.includes('callback?'), false)
  const absent = fixture()
  absent.state.callback = false
  absent.run()
  assert.equal(
    effects(absent.trace).some(v => (v as unknown[])[0] === 'callback'),
    false,
  )
})
test('nonlock target retains native difficulty rejection and reached weapon modifiers fault explicitly', () => {
  const target = fixture()
  target.state.targetType = 3
  target.rolls.splice(0, 2, 1, 90)
  assert.equal(target.run().success, false)
  assert.equal(
    target.trace.some(v => Array.isArray(v) && v[0] === 'dc'),
    false,
  )
  const weapon = fixture()
  weapon.state.itemType = 5
  assert.throws(
    () => api.performOriginalLockpickSkill({ ...weapon.context, itemId: 'weapon' }, weapon.host),
    /weapon-backed/,
  )
  assert.equal(weapon.rolls.length, 2)
})
test('invalid context providers RNG and IDIV faults cannot produce later lock effects', () => {
  const f = fixture()
  assert.throws(
    () => api.performOriginalLockpickSkill({ ...f.context, flags: 8 } as unknown as OriginalLockpickContext, f.host),
    /initialized/,
  )
  f.rolls.splice(0, 2, 101, 1)
  assert.throws(f.run, /RNG/)
  assert.deepEqual(effects(f.trace), [])
  const division = fixture()
  division.state.currentHp = -1
  division.state.maximumHp = 0
  division.rolls.splice(0, 2, 90, 1)
  assert.throws(() => api.performOriginalLockpickSkill({ ...division.context, itemId: 'tool' }, division.host), /IDIV/)
  assert.deepEqual(effects(division.trace), [])
})
test('a swallowing replaying guard cannot hide a provider fault or finish the operation twice', () => {
  const f = fixture(),
    failure = Error('owned chance fault')
  f.host.chance = () => {
    throw failure
  }
  f.host.guard = body => {
    try {
      body()
    } catch {}
    return body()
  }
  let thrown: unknown
  try {
    f.run()
  } catch (error) {
    thrown = error
  }
  assert.equal(thrown === failure, true)
  assert.deepEqual(effects(f.trace), [])
  const repeated = fixture()
  repeated.host.guard = body => {
    body()
    return body()
  }
  assert.throws(repeated.run, /replay/)
})
test('real ScriptEngine and lock-owner participants roll failed skill effects and RNG back atomically', () => {
  let locks: InstanceType<typeof api.OwnedObjectLocks>
  const engine = new api.ScriptEngine({
    randomProfile: 'original-lcg15-v1',
    resolver: { contentIdentity: 'owned-lockpick-transaction', resolve: () => undefined },
    host: {
      getObject: id => (id === 'door' ? { id, type: 'Portal', prototype: 2028, location: [3, 4] } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      dispatchHostEvent: (event, draft) => {
        if (event.kind === 'original-object-lock') locks.dispatch(event, draft)
      },
    },
  })
  locks = new api.OwnedObjectLocks({
    profile: 'owned-object-locks-v1',
    engine,
    clockIdentity: 'owned-clock',
    objects: [{ id: 'door', type: 'Portal', flags: 1, basicPrototype: 2008 }],
    assertObject() {},
    prepareObjectReview: () => ({ apply() {}, rollback() {} }),
    hour: () => 12,
    portalIsOpen: () => false,
    togglePortal() {},
    currentArtFrame: () => 0,
    decrementCurrentAid() {},
  })
  try {
    const before = engine.snapshot(),
      beforeFlags = locks.snapshot(),
      f = fixture()
    const prepare = (failLate: boolean) =>
      engine.prepareDraft((draft: ScriptTransactionDraft) => {
        f.host.guard = body => draft.guard(body)
        f.host.roll = (low, high) => draft.random(low, high)
        f.host.locked = () => locks.locked('door', draft)
        f.host.setLocked = value => {
          locks.setLocked('door', value, draft)
        }
        api.performOriginalLockpickSkill({ ...f.context, flags: 0x1000 }, f.host)
        if (failLate)
          draft.enlist({
            apply() {
              throw Error('owned late skill fault')
            },
            rollback() {},
          })
      })
    assert.throws(() => prepare(true).commit(), /late skill fault/)
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(locks.snapshot() === beforeFlags, true)
    const tx = prepare(false)
    tx.commit()
    assert.equal(locks.snapshot().objects[0]!.flags, 0)
    assert.equal(engine.snapshot().scheduled.length, 1)
    assert.equal(engine.snapshot().scheduled[0]!.dueMs, 3600000)
    tx.rollback()
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(locks.snapshot() === beforeFlags, true)
    const published = prepare(false)
    published.commit()
    published.flushEffects()
    assert.equal(published.publicationErrors.length, 0)
    assert.equal(locks.snapshot().objects[0]!.flags, 0)
  } finally {
    locks.dispose()
    engine.dispose()
  }
})
