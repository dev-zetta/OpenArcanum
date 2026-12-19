// SPDX-License-Identifier: GPL-3.0-or-later
// Original-body ordering with controlled ports; no Source/wield/attack authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents:
        "export * from './@openarcanum/agate/src/server/combat/OriginalAttackResolution';export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: any[] = [],
    requests: any[] = [],
    draws = [100, 100],
    types: Record<string, string> = {
      actor: 'Pc',
      target: 'Npc',
      weapon: 'Weapon',
      scenery: 'Scenery',
      blocker: 'Npc',
    },
    context = {
      flags: 0x200,
      attackerId: 'actor',
      weaponId: 'weapon',
      skill: 0,
      targetId: 'target',
      originalTargetId: 'target',
      field30Id: 'actor',
      targetLocation: { low: 14, high: 12 },
      hitLocation: 1,
      damage: [0, 0, 0, 0, 0],
      damageFlags: 0,
      totalDamage: 0,
      difficulty: undefined,
    },
    host: any = {
      guard: <T,>(body: () => T) => body(),
      objectType(id: string) {
        events.push(['type', id])
        return types[id] ?? 'Generic'
      },
      sceneryLinkedObject(id: string) {
        events.push(['linked', id])
        return 'target'
      },
      redirectSceneryTarget(target: string, scenery: string) {
        events.push(['redirect', target, scenery])
      },
      random(low: number, high: number) {
        events.push(['random', low, high])
        assert.ok(draws.length, 'only declared native draws')
        return draws.shift()!
      },
      consumeAmmo(weapon: string | null, actor: string | null, count: number, all: boolean) {
        events.push(['ammo', weapon, actor, count, all])
        return true
      },
      itemSound(_weapon: string, _actor: string, _target: string, event: number) {
        events.push(['sound', event])
        return event + 100
      },
      playSound(sound: number, volume: number, id: string) {
        events.push(['play', sound, volume, id])
      },
      handleInsufficientAmmo(actor: string, target: string) {
        events.push(['empty', actor, target])
      },
      handleNpcInsufficientAmmo(actor: string) {
        events.push(['empty-npc', actor])
      },
      weaponMissileAid(id: string) {
        events.push(['missile', id])
        return 90
      },
      weaponLoudness(id: string) {
        events.push(['loudness', id])
        return 2
      },
      notifyAttackLoudness(actor: string, target: string, loudness: number, redirected: boolean) {
        events.push(['heard', actor, target, loudness, redirected])
      },
      itemAptitudeCriticalFailureChance() {
        events.push('failure-chance')
        return 0
      },
      rangedBlocker(_actor: string, point: any) {
        events.push(['blocker', point.low, point.high])
        return null
      },
      itemTargetInterferenceChance() {
        events.push('success-chance')
        return 0
      },
      itemMagicTechComplexity() {
        events.push('complexity')
        return 10
      },
      invokeAttackSkill(request: any) {
        events.push('attack-skill')
        requests.push(request)
        return { nativeReturn: 1, flags: 1 }
      },
      invokeDodge(id: string) {
        events.push(['dodge', id])
        return { nativeReturn: 1, flags: 0 }
      },
      showDodge(id: string) {
        events.push(['show-dodge', id])
      },
      trainingLevel(id: string, skill: number) {
        events.push(['training', id, skill])
        return 1
      },
      useFate(id: string, kind: number) {
        events.push(['fate', id, kind])
        return 0
      },
      processCriticalMiss(row: any) {
        events.push(['critical-miss', row.targetId, row.flags])
      },
      processRanged(row: any) {
        events.push(['ranged', row.targetId, row.flags])
      },
      processMelee(row: any) {
        events.push(['melee', row.targetId, row.flags])
      },
      notifyAttackEffects(row: any, actor: string, attachee: string, phase: number) {
        events.push(['effects', actor, attachee, phase, row.flags])
      },
      processTaunts() {
        events.push('taunts')
      },
      hitFx() {
        events.push('hit-fx')
        return 3
      },
    }
  return { context, host, events, requests, draws, types }
}
const names = (events: any[]) => events.map(row => (Array.isArray(row) ? row[0] : row))

test('original attack spends ammunition before hit and Dodge and leaves projectile impact outside its release tail', () => {
  const f = fixture()
  assert.equal(api.resolveOriginalAttack(f.host, f.context), 0)
  assert.deepEqual(names(f.events), [
    'type',
    'ammo',
    'sound',
    'play',
    'missile',
    'failure-chance',
    'random',
    'blocker',
    'success-chance',
    'random',
    'type',
    'attack-skill',
    'dodge',
    'type',
    'fate',
    'ranged',
    'effects',
  ])
  assert.equal(f.events.filter(row => Array.isArray(row) && row[0] === 'ammo').length, 1)
  assert.equal(f.context.flags, 0x203)
  assert.equal(f.requests[0].hitLocation, 1)
  assert.equal(f.requests[0].flags, 8)
  assert.equal(
    f.context.damage.every(value => value === 0),
    true,
    'release does not invent immediate damage',
  )
})

test('default hit location draws before an ordinary insufficient-ammo return and skips all hit RNG', () => {
  const f = fixture()
  f.context.hitLocation = 0
  f.draws.splice(0, f.draws.length, 71)
  f.host.consumeAmmo = () => {
    f.events.push('ammo-false')
    return false
  }
  assert.equal(api.resolveOriginalAttack(f.host, f.context), 0)
  assert.equal(f.context.hitLocation, 3)
  assert.equal(f.context.flags, 0x600)
  assert.deepEqual(names(f.events), ['type', 'random', 'ammo-false', 'sound', 'play', 'type', 'empty'])
  const npc = fixture()
  npc.types.actor = 'Npc'
  npc.context.hitLocation = 2
  npc.host.consumeAmmo = () => false
  api.resolveOriginalAttack(npc.host, npc.context)
  assert.equal(names(npc.events).includes('empty-npc'), true)
  assert.equal(names(npc.events).includes('empty'), false)
  assert.deepEqual(npc.draws, [100, 100])
})

test('scenery redirect precedes ammo, resets both target cells and passes the original minus30 skill modifier', () => {
  const f = fixture()
  f.context.targetId = f.context.originalTargetId = 'scenery'
  assert.equal(api.resolveOriginalAttack(f.host, f.context), 0)
  assert.deepEqual(f.events.slice(0, 4), [
    ['type', 'scenery'],
    ['linked', 'scenery'],
    ['redirect', 'target', 'scenery'],
    ['ammo', 'weapon', 'actor', 1, false],
  ])
  assert.equal(f.context.targetId, 'target')
  assert.equal(f.context.originalTargetId, 'target')
  assert.equal(f.requests[0].difficulty, -30)
})

test('ranged blocker replacement retains the commanded location and does not retroactively add pre-trace redirect bit', () => {
  const f = fixture()
  f.host.rangedBlocker = () => 'blocker'
  api.resolveOriginalAttack(f.host, f.context)
  assert.equal(f.context.targetId, 'blocker')
  assert.equal(f.context.originalTargetId, 'target')
  assert.equal(f.context.flags & 0x800, 0)
  assert.deepEqual(f.requests[0].targetLocation, { low: 14, high: 12 })
  assert.equal(f.requests[0].targetId, 'blocker')
  assert.deepEqual(
    f.events.find(row => Array.isArray(row) && row[0] === 'dodge'),
    ['dodge', 'blocker'],
  )
})

test('preexisting native redirect flag reaches loudness even when both current target cells are equal', () => {
  const f = fixture()
  f.context.flags = 0x800
  api.resolveOriginalAttack(f.host, f.context)
  assert.deepEqual(
    f.events.find(row => Array.isArray(row) && row[0] === 'heard'),
    ['heard', 'actor', 'target', 2, true],
  )
  assert.equal(f.context.targetId, f.context.originalTargetId)
})

test('critical Dodge consumes the native training-table roll and routes the resulting critical miss before dispatch', () => {
  for (const [training, draw, critical] of [
    [0, 1, false],
    [1, 10, true],
    [1, 11, false],
    [2, 50, true],
    [2, 51, false],
    [3, 100, true],
  ] as const) {
    const f = fixture()
    f.draws.push(draw)
    f.host.invokeDodge = () => ({ nativeReturn: 1, flags: 0x11 })
    f.host.trainingLevel = () => training
    api.resolveOriginalAttack(f.host, f.context)
    assert.equal(f.context.flags & 2, 0)
    assert.equal(Boolean(f.context.flags & 4), critical)
    assert.equal(names(f.events).includes('critical-miss'), critical)
    assert.equal(f.draws.length, 0)
    if (critical) assert.ok(names(f.events).indexOf('critical-miss') < names(f.events).indexOf('ranged'))
  }
})

test('PC attacker owns Fate precedence even when false and defending PC Fate applies only for a non-PC attacker', () => {
  const pc = fixture()
  pc.types.target = 'Pc'
  api.resolveOriginalAttack(pc.host, pc.context)
  assert.deepEqual(
    pc.events.filter(row => Array.isArray(row) && row[0] === 'fate'),
    [['fate', 'actor', 2]],
  )
  const defended = fixture()
  defended.types.actor = 'Npc'
  defended.types.target = 'Pc'
  defended.host.useFate = (id: string, kind: number) => {
    defended.events.push(['fate', id, kind])
    return 1
  }
  api.resolveOriginalAttack(defended.host, defended.context)
  assert.deepEqual(
    defended.events.filter(row => Array.isArray(row) && row[0] === 'fate'),
    [['fate', 'target', 3]],
  )
  assert.equal(defended.context.flags & 6, 4)
  assert.equal(names(defended.events).includes('critical-miss'), true)
})

test('special-context, mundane noncritter and magic-item melee branches preserve their distinct native invocation and RNG order', () => {
  const magic = fixture()
  magic.context.flags |= 0x100
  api.resolveOriginalAttack(magic.host, magic.context)
  assert.equal(magic.context.flags & 2, 2)
  assert.equal(magic.draws.length, 1)
  assert.equal(names(magic.events).includes('attack-skill'), false)
  assert.equal(names(magic.events).includes('blocker'), false)
  const object = fixture()
  object.types.target = 'Container'
  api.resolveOriginalAttack(object.host, object.context)
  assert.equal(object.context.flags & 2, 2)
  assert.equal(names(object.events).includes('attack-skill'), false)
  assert.equal(names(object.events).includes('dodge'), false)
  const melee = fixture()
  melee.context.flags = 0
  melee.context.skill = 2
  melee.host.itemTargetInterferenceChance = () => 100
  assert.equal(api.resolveOriginalAttack(melee.host, melee.context), 3)
  assert.equal(melee.context.flags & 0x20000, 0x20000)
  assert.equal(melee.requests[0].flags & 0x10000, 0x10000)
  assert.deepEqual(names(melee.events).slice(-4), ['melee', 'effects', 'taunts', 'hit-fx'])
  assert.equal(names(melee.events).includes('missile'), false)
})

test('unsupported skill return ends after reached effects while thrown and asynchronous ports remain faults', () => {
  for (const failing of ['attack', 'dodge']) {
    const f = fixture()
    f.host[failing === 'attack' ? 'invokeAttackSkill' : 'invokeDodge'] = () => ({ nativeReturn: 0, flags: 0 })
    assert.equal(api.resolveOriginalAttack(f.host, f.context), 0)
    assert.equal(names(f.events).includes('fate'), false)
    assert.equal(names(f.events).includes('ranged'), false)
  }
  const async = fixture()
  async.host.consumeAmmo = () => Promise.resolve(true)
  assert.throws(() => api.resolveOriginalAttack(async.host, async.context), /synchronously/)
  assert.deepEqual(names(async.events), ['type'])
  const failed = fixture()
  failed.host.processRanged = () => {
    throw new Error('owned post-debit release failure')
  }
  assert.throws(() => api.resolveOriginalAttack(failed.host, failed.context), /owned post-debit release failure/)
})

test('unknown thenable accessors and forged skill DATA accessors are refused without dispatching them', () => {
  let accessed = 0
  const thenable = Object.defineProperty({}, 'then', {
    get() {
      accessed++
      throw new Error('unknown then accessor must not run')
    },
  })
  for (const mode of ['consume', 'effect', 'skill', 'skill-accessor', 'skill-proxy']) {
    const f = fixture()
    if (mode === 'consume') f.host.consumeAmmo = () => thenable
    else if (mode === 'effect') f.host.notifyAttackEffects = () => thenable
    else if (mode === 'skill') f.host.invokeAttackSkill = () => thenable
    else if (mode === 'skill-accessor')
      f.host.invokeAttackSkill = () =>
        Object.defineProperty({ flags: 1 }, 'nativeReturn', {
          get() {
            accessed++
            return 1
          },
        })
    else
      f.host.invokeAttackSkill = () =>
        new Proxy(
          { nativeReturn: 1, flags: 1 },
          {
            get() {
              accessed++
              throw new Error('unknown proxy must not run')
            },
          },
        )
    assert.throws(() => api.resolveOriginalAttack(f.host, f.context), /synchronous|DATA|result/)
    assert.equal(accessed, 0)
  }
})

function engine() {
  return new api.Engine({
    host: { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
    resolver: { contentIdentity: 'owned-native-attack-order', resolve: () => undefined },
  })
}
test('real ScriptDraft commits pre-debit location RNG on native false and rolls back a caught later kernel fault', () => {
  const e = engine(),
    f = fixture(),
    before = e.snapshot()
  f.context.hitLocation = 0
  const tx = e.prepareDraft((draft: any) => {
    f.host.guard = (body: () => unknown) => draft.guard(body)
    f.host.random = (low: number, high: number) => draft.random(low, high)
    f.host.consumeAmmo = () => false
    assert.equal(api.resolveOriginalAttack(f.host, f.context), 0)
  })
  assert.deepEqual(e.snapshot(), before)
  tx.commit()
  tx.flushEffects()
  assert.notDeepEqual(e.snapshot(), before)
  const committed = e.snapshot(),
    retry = fixture()
  let quantity = 7
  assert.throws(
    () =>
      e.prepareDraft((draft: any) => {
        retry.context.hitLocation = 0
        retry.host.guard = (body: () => unknown) => draft.guard(body)
        retry.host.random = (low: number, high: number) => draft.random(low, high)
        retry.host.consumeAmmo = () => {
          draft.enlist({
            apply() {
              quantity = 6
            },
            rollback() {
              quantity = 7
            },
          })
          return true
        }
        retry.host.processRanged = () => {
          throw new Error('owned native release operational fault')
        }
        try {
          api.resolveOriginalAttack(retry.host, retry.context)
        } catch {}
      }),
    /owned native release operational fault|draft|operation/i,
  )
  assert.equal(quantity, 7)
  assert.deepEqual(e.snapshot(), committed)
  e.dispose()
})
export type {}
