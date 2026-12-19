// SPDX-License-Identifier: GPL-3.0-or-later
// Native port traces, not a Source birth, reference, goal or renderer grant.
import type { OriginalProjectileStart } from '../src/server/combat/OriginalRangedAttack'
import type { OriginalCombatContext } from '../src/server/combat/OriginalCombatContext'
import type {
  OriginalProjectileStartupHost,
  OriginalProjectileRetirementHost,
} from '../src/server/combat/OriginalProjectileLifecycle'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/combat/OriginalProjectileLifecycle')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalProjectileLifecycle.ts'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'projectile-lifecycle-test.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const at = (low: number, high = 0) => ({ low, high })
const request = (change: Partial<OriginalProjectileStart> = {}): OriginalProjectileStart => ({
  sourceId: 'a',
  projectileId: 'p',
  missileAid: 0x40000000,
  argument4: 10,
  argument5: 10,
  targetId: 't',
  targetLocation: at(8),
  weaponId: 'w',
  ...change,
})
const impact = (): OriginalCombatContext => ({
  flags: 0x802,
  attackerId: 'a',
  weaponId: 'w',
  skill: 0,
  targetId: 't',
  originalTargetId: 't',
  field30Id: 'a',
  targetLocation: at(8),
  hitLocation: 0,
  damage: [0, 0, 0, 0, 0],
  damageFlags: 0,
  totalDamage: 0,
  difficulty: 0,
  uninterpreted: { '04': 0, '1C': 0, '64': 0 },
})
function fixture() {
  const calls: string[] = [],
    frame = {
      unwritten: Symbol('unknown stack word'),
      operands: undefined as OriginalProjectileStart | undefined,
      weaponValue: undefined as number | undefined,
    },
    state = {
      network: 0,
      flags: 0,
      critter2: 0x104,
      destroyed: false,
      aid: 0x40000000,
      interrupt: 1,
      initialize: true,
      submit: 1,
      redirect: 1,
      type: 5,
      description: 6040,
      weaponValue: null as number | null,
    },
    notifications: unknown[] = []
  let poison: unknown,
    onDestroy = () => {},
    onLoudness = () => {},
    onRedirect = () => {},
    onSubmit = () => {}
  const guard = <T,>(body: () => T): T => {
      try {
        const result = body()
        if (poison) throw poison
        return result
      } catch (e) {
        poison = e
        throw e
      }
    },
    start: OriginalProjectileStartupHost<typeof frame> = {
      guard,
      interrupt: (id, p, s, f) => {
        calls.push(`interrupt:${id}:${p}:${s}:${f}`)
        return state.interrupt
      },
      initializeGoal: (id, g) => {
        calls.push(`initialize:${id}:${g}`)
        return state.initialize ? frame : null
      },
      location: id => {
        calls.push('location:' + id)
        return at(id === 'a' ? 2 : 5)
      },
      trajectoryDirection: (a, b) => {
        calls.push(`direction:${a.low}:${b.low}`)
        return 31
      },
      orientMissileAid: (aid, direction) => {
        calls.push(`orient:${aid}:${direction}`)
        return aid | 0x3800
      },
      setCurrentAid: (id, aid) => {
        calls.push('setAid:' + id)
        state.aid = aid
      },
      currentAid: id => {
        calls.push('aid:' + id)
        return 0x20003000
      },
      aidRotation: aid => {
        calls.push('rotation:' + aid)
        return 6
      },
      writeGoalOperands: (selected, r) => {
        assert.equal(selected === frame, true)
        calls.push('operands')
        selected.operands = r
      },
      objectType: id => {
        calls.push('type:' + id)
        return state.type
      },
      weaponBasicPrototype: id => {
        calls.push('description:' + id)
        return state.description
      },
      weaponProjectileValue: key => {
        calls.push('weaponValue:' + key)
        return state.weaponValue
      },
      setGoalWeaponValue: (selected, v) => {
        assert.equal(selected === frame, true)
        calls.push('setWeaponValue:' + v)
        selected.weaponValue = v
      },
      submitGoal: (selected, table) => {
        assert.equal(selected === frame, true)
        calls.push('submit:' + table)
        onSubmit()
        return state.submit
      },
    },
    retire: OriginalProjectileRetirementHost = {
      guard,
      multiplayerFlags: () => {
        calls.push('network')
        return state.network
      },
      projectileFlags: id => {
        calls.push('flags:' + id)
        return state.flags
      },
      projectileWeapon: id => {
        calls.push('weapon:' + id)
        return 'w'
      },
      location: id => {
        calls.push('location:' + id)
        return at(id === 'a' ? 2 : 5)
      },
      setProjectileFlags: (id, v) => {
        calls.push('setFlags:' + id + ':' + v)
        state.flags = v
      },
      moveDroppedWeapon: (id, p, x, y, pan) => {
        calls.push(`drop:${id}:${p.low}:${x}:${y}:${pan}`)
      },
      clearObjectFlags: (id, mask) => {
        calls.push('clearOff:' + id + ':' + mask)
      },
      destroyProjectile: id => {
        calls.push('destroy:' + id)
        state.destroyed = true
        onDestroy()
      },
      critterFlags2: id => {
        calls.push('critter2:' + id)
        return state.critter2
      },
      setCritterFlags2: (id, v) => {
        calls.push('setCritter2:' + id + ':' + v)
        state.critter2 = v
      },
      redirectReturn: (id, p, t) => {
        calls.push(`return:${id}:${p.low}:${t}`)
        onRedirect()
        return state.redirect
      },
      notifyReturnedWeapon: (id, t) => {
        calls.push('returned:' + id + ':' + t)
      },
      weaponLoudness: id => {
        calls.push('loudness:' + id)
        onLoudness()
        return 2
      },
      notifyImpact: (id, t, l, i) => {
        calls.push(`notify:${id}:${t}:${l}:${i}`)
        notifications.push({ id, target: t, loudness: l, intercepted: i })
      },
    }
  return {
    calls,
    frame,
    state,
    start,
    retire,
    notifications,
    onDestroy: (f: () => void) => (onDestroy = f),
    onLoudness: (f: () => void) => (onLoudness = f),
    onRedirect: (f: () => void) => (onRedirect = f),
    onSubmit: (f: () => void) => (onSubmit = f),
  }
}
test('ranged authority gate is independent of window mode and scenery constructor is exact', () => {
  for (const [flags, threads, expected] of [
    [0, 0, true],
    [0, -1, true],
    [1, 0, false],
    [1, -1, false],
    [1, 1, true],
    [3, 0, false],
    [2, 0, true],
  ] as const)
    assert.equal(api.originalRangedProcessingAllowed(flags, threads), expected)
  assert.equal(api.originalDefaultRangedSceneryAid(), 0x40000000)
  assert.throws(() => api.originalRangedProcessingAllowed(1, NaN), /signed32/)
  assert.deepEqual(api.ORIGINAL_PROJECTILE_GOAL_HEADER, { goal: 36, priority: 5, header8: 0, aliases: [-1, -1, -1] })
  assert.equal(
    Object.isFrozen(api.ORIGINAL_PROJECTILE_GOAL_HEADER) &&
      Object.isFrozen(api.ORIGINAL_PROJECTILE_GOAL_HEADER.aliases),
    true,
  )
})
test('435870 refusal never reads art or source operands and leaves unknown goal words untouched', () => {
  for (const stage of ['interrupt', 'initialize'] as const) {
    const f = fixture(),
      unknown = f.frame.unwritten
    if (stage === 'interrupt') f.state.interrupt = 0
    else f.state.initialize = false
    assert.equal(api.startOriginalCombatProjectile(f.start, request()), 0)
    assert.equal(f.frame.unwritten === unknown, true)
    assert.deepEqual(f.calls, stage === 'interrupt' ? ['interrupt:p:4:0:1'] : ['interrupt:p:4:0:1', 'initialize:p:36'])
  }
})
test('435870 preserves target and source identities and submits only the actual initialized frame', () => {
  const f = fixture(),
    r = request(),
    unknown = f.frame.unwritten
  f.state.weaponValue = 0xaabbccdd
  assert.equal(api.startOriginalCombatProjectile(f.start, r), 1)
  assert.equal(f.frame.unwritten === unknown, true)
  assert.equal(f.frame.operands === r, true)
  assert.deepEqual(f.calls, [
    'interrupt:p:4:0:1',
    'initialize:p:36',
    'location:a',
    'direction:2:8',
    'orient:1073741824:31',
    'setAid:p',
    'aid:a',
    'rotation:536883200',
    'operands',
    'type:w',
    'description:w',
    'weaponValue:57',
    'setWeaponValue:2864434397',
    'submit:5904648',
  ])
  assert.equal(f.frame.weaponValue, 0xaabbccdd)
  assert.equal(f.state.aid, 0x40003800)
})
test('435870 absent nonweapon and missing row use zero without dispatching unreached providers', () => {
  for (const kind of ['absent', 'nonweapon', 'missing'] as const) {
    const f = fixture()
    if (kind === 'nonweapon') f.state.type = 4
    assert.equal(api.startOriginalCombatProjectile(f.start, request({ weaponId: kind === 'absent' ? null : 'w' })), 1)
    assert.equal(f.frame.weaponValue, 0)
    assert.equal(
      f.calls.some(s => s.startsWith('description:')),
      kind === 'missing',
    )
    assert.equal(f.calls.includes('type:w'), kind !== 'absent')
  }
})
test('435870 submission refusal retains earlier staged art and operand writes for caller rollback', () => {
  const f = fixture()
  f.state.submit = 0
  assert.equal(api.startOriginalCombatProjectile(f.start, request()), 0)
  assert.equal(f.state.aid, 0x40003800)
  assert.ok(f.frame.operands)
  assert.equal(
    f.calls.some(x => x.startsWith('destroy:')),
    false,
  )
})
test('435870 description key follows signed native multiplication overflow', () => {
  const f = fixture()
  f.state.description = 0x7fffffff
  api.startOriginalCombatProjectile(f.start, request())
  assert.ok(f.calls.includes('weaponValue:2147453500'))
})
test('2690 legacy client skips every object read and mutation', () => {
  const f = fixture()
  f.state.network = 1
  api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), true)
  assert.deepEqual(f.calls, ['network'])
})
test('2690 ordinary projectile is destroyed before live impact loudness and notification', () => {
  const f = fixture()
  api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), true)
  assert.deepEqual(f.calls, ['network', 'flags:p', 'destroy:p', 'loudness:w', 'notify:a:t:2:1'])
})
test('2690 dropped weapon clears Off and destroys projectile before notification and overrides boomerang', () => {
  const f = fixture()
  f.state.flags = 0x3040
  api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), true)
  assert.deepEqual(f.calls, [
    'network',
    'flags:p',
    'weapon:p',
    'location:p',
    'drop:w:5:0:0:0',
    'clearOff:w:2',
    'destroy:p',
    'loudness:w',
    'notify:a:t:2:1',
  ])
  assert.equal(f.state.critter2, 0x104)
})
test('2690 boomerang first arrival redirects same projectile and retains weapon-away bit', () => {
  const f = fixture()
  f.state.flags = 0x1000
  api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), true)
  assert.deepEqual(f.calls, [
    'network',
    'flags:p',
    'setFlags:p:12288',
    'location:a',
    'return:p:2:original',
    'loudness:w',
    'notify:a:t:2:1',
  ])
  assert.equal(f.state.destroyed, false)
  assert.equal(f.state.critter2 & 4, 4)
})
test('2690 failed boomerang redirect rereads gate and flags then clears only weapon-away bit', () => {
  const f = fixture()
  f.state.flags = 0x1000
  f.state.redirect = 0
  api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), true)
  assert.deepEqual(f.calls, [
    'network',
    'flags:p',
    'setFlags:p:12288',
    'location:a',
    'return:p:2:original',
    'network',
    'flags:p',
    'critter2:a',
    'setCritter2:a:256',
    'destroy:p',
    'returned:a:original',
    'loudness:w',
    'notify:a:t:2:1',
  ])
  assert.equal(f.state.critter2, 0x100)
})
test('2690 failed redirect honors changed live authority before touching objects again', () => {
  const f = fixture()
  f.state.flags = 0x1000
  f.state.redirect = 0
  f.onRedirect(() => {
    f.state.network = 1
  })
  api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), true)
  assert.equal(f.calls.at(-1), 'network')
  assert.equal(f.state.destroyed, false)
  assert.equal(f.notifications.length, 0)
})
test('2690 return completion or explicit no-return clears actor bit and notifies before impact', () => {
  for (const [flags, allow] of [
    [0x3000, true],
    [0x1000, false],
  ] as const) {
    const f = fixture()
    f.state.flags = flags
    api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), allow)
    assert.deepEqual(f.calls, [
      'network',
      'flags:p',
      'critter2:a',
      'setCritter2:a:256',
      'destroy:p',
      'returned:a:original',
      'loudness:w',
      'notify:a:t:2:1',
    ])
  }
})
test('2690 absent impact target skips loudness and notification', () => {
  for (const c of [null, { ...impact(), targetId: null }]) {
    const f = fixture()
    api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', c, true)
    assert.deepEqual(f.calls, ['network', 'flags:p', 'destroy:p'])
  }
})
test('2690 impact fields are reread after destroy and loudness callbacks', () => {
  const f = fixture(),
    c = impact()
  f.onDestroy(() => {
    c.weaponId = 'w2'
  })
  f.onLoudness(() => {
    c.targetId = null
    c.attackerId = 'a2'
    c.flags = 0
  })
  api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', c, true)
  assert.deepEqual(f.notifications, [{ id: 'a2', target: null, loudness: 2, intercepted: 0 }])
  assert.ok(f.calls.includes('loudness:w2'))
})
test('projectile mutation faults poison the common guard even when caught and dispatch no thenable', () => {
  for (const which of ['start', 'retire'] as const) {
    const f = fixture()
    let touched = 0
    const bad = Object.defineProperty({}, 'then', {
      get() {
        touched++
        return () => {
          touched++
        }
      },
    })
    if (which === 'start') f.start.setCurrentAid = () => bad as never
    else f.retire.destroyProjectile = () => bad as never
    assert.throws(
      () =>
        f.start.guard(() => {
          try {
            if (which === 'start') api.startOriginalCombatProjectile(f.start, request())
            else api.retireOriginalCombatProjectile(f.retire, 'p', 'a', 'original', impact(), true)
          } catch {}
          return 1
        }),
      /synchronously/,
    )
    assert.equal(touched, 0)
    assert.equal(
      f.calls.some(s => s.startsWith('notify:') || s === 'operands'),
      false,
    )
  }
})
