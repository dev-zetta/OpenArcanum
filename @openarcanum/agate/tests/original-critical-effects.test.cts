// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalCriticalEffects'",
        resolveDir: root,
        sourcefile: 'owned-critical-effects-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(options: any = {}) {
  const events: any[] = [],
    draws: number[] = [],
    ctx = {
      flags: 0x205,
      attackerId: 'attacker',
      weaponId: 'weapon',
      targetId: 'target',
      originalTargetId: 'target',
      field30Id: 'retained',
      targetLocation: { low: 90, high: 80 },
      hitLocation: 0,
      skill: 0,
      damage: [0, 0, 0, 0, 0],
      damageFlags: 0,
      totalDamage: 0,
      difficulty: 0,
      ...options.context,
    }
  const fields: any = {
      typeWeapon: 5,
      attackerType: 16,
      targetType: 16,
      missChart: 5,
      hitChart: 1,
      targetChart: 2,
      flags: 0,
      ...options.fields,
    },
    host: any = {
      guard: (body: () => unknown) => body(),
      multiplayerFlags: () => {
        events.push(['network'])
        return options.network ?? 0
      },
      intField: (id: string, key: number) => {
        events.push(['field', id, key])
        if (key === 0x14f)
          return id === 'weapon' ? fields.typeWeapon : id === 'attacker' ? fields.attackerType : fields.targetType
        if (key === 0x84) return fields.missChart
        if (key === 0x81) return fields.hitChart
        if (key === 0xe3) return fields.targetChart
        if (key === 0xda) return fields.flags
        return 0
      },
      adjustedMagicValue: (item: string, actor: string, value: number) => {
        events.push(['magic', item, actor, value])
        return value
      },
      foldSpecial: (actor: string, key: number, value: number) => {
        events.push(['special', actor, key, value])
        return options.effect ?? value
      },
      location: (id: string) => {
        events.push(['location', id])
        return { low: 4, high: 3 }
      },
      random: (low: number, high: number) => {
        events.push(['roll', low, high, ctx.targetId, ctx.flags])
        assert.ok(draws.length > 0, 'unexpected extra original roll')
        return draws.shift()!
      },
      weaponVisualEffectId: (id: string) => {
        events.push(['visual', id])
        return options.visualEffect ?? 10000
      },
      worn: (id: string, slot: number) => {
        events.push(['worn', id, slot])
        return null
      },
      savingThrow: (id: string, stat: number, modifier: number) => {
        events.push(['save', id, stat, modifier])
        return false
      },
      effectCount: (id: string, effect: number) => {
        events.push(['effect', id, effect])
        return 0
      },
      ...options.host,
    }
  return {
    ctx,
    host,
    events,
    draws,
    fields,
    miss: () => api.resolveOriginalCriticalMiss(host, ctx),
    hit: () => api.resolveOriginalCriticalHitEffects(host, ctx),
  }
}

test('critical miss retargets before RNG and preserves original target and unrelated context cells', () => {
  const f = fixture()
  f.draws.push(51)
  f.miss()
  assert.equal(f.ctx.flags, 0x20a)
  assert.equal(f.ctx.targetId, 'attacker')
  assert.deepEqual(f.ctx.targetLocation, { low: 4, high: 3 })
  assert.equal(f.ctx.originalTargetId, 'target')
  assert.equal(f.ctx.field30Id, 'retained')
  assert.equal(f.ctx.hitLocation, 0)
  assert.deepEqual(f.events, [
    ['field', 'weapon', 0x14f],
    ['field', 'weapon', 0x84],
    ['field', 'weapon', 0x86],
    ['magic', 'weapon', 'attacker', 0],
    ['special', 'attacker', 6, 0],
    ['location', 'attacker'],
    ['roll', 1, 100, 'attacker', 0x20a],
  ])
})
test('critical miss null nonweapon and interference branches keep their distinct lazy providers', () => {
  for (const options of [
    { context: { weaponId: null } },
    { fields: { typeWeapon: 7 } },
    { context: { flags: 0x20205 } },
  ]) {
    const f = fixture({ ...options, network: 1 })
    f.draws.push(50)
    if (options.fields) f.draws.push(100)
    f.miss()
    assert.equal(f.ctx.flags & 0xe, 0xe)
    assert.equal(
      f.events.some(e => e[0] === 'magic'),
      false,
    )
    assert.equal(
      f.events.some(e => e[0] === 'field' && e[2] === 0x86),
      false,
    )
    assert.equal(f.draws.length, 0)
  }
})
test('critical miss charts6 7 and8 consume two effect rolls and stop the later draw after40000', () => {
  for (const chart of [6, 7, 8]) {
    const f = fixture({ network: 1, fields: { missChart: chart }, visualEffect: 77 })
    f.draws.push(50, 1, 1, 1)
    f.miss()
    assert.equal(f.ctx.damageFlags, 0x58000)
    assert.equal(f.draws.length, 0)
    assert.equal(f.events.filter(e => e[0] === 'roll').length, 4)
  }
  const f = fixture({ network: 1, fields: { missChart: 6 }, visualEffect: 77 })
  f.draws.push(50, 100, 100, 100, 11)
  f.miss()
  assert.equal(f.ctx.damageFlags, 0x20000)
  assert.equal(f.draws.length, 0)
})
test('critical miss threshold additions wrap signed32 without expanding eligible effects', () => {
  const f = fixture({ network: 1, fields: { missChart: 1 }, visualEffect: 77, effect: 0x7fffffff })
  f.draws.push(50, 1, 1, 1)
  f.miss()
  assert.equal(f.ctx.damageFlags, 0)
  assert.equal(f.draws.length, 0)
})
test('critical hit gates remain lazy and NPC attacking PC skips the three severity draws', () => {
  const gated = fixture({
    network: 1,
    host: {
      intField() {
        throw Error('unreached field')
      },
    },
  })
  gated.hit()
  assert.deepEqual(gated.events, [['network']])
  const absent = fixture({
    context: { targetId: null, attackerId: {} },
    host: {
      intField() {
        throw Error('unreached field')
      },
    },
  })
  absent.hit()
  assert.equal(absent.ctx.damageFlags, 0)
  const f = fixture({ context: { flags: 0, weaponId: null }, fields: { targetType: 15, targetChart: 2 } })
  f.hit()
  assert.equal(f.ctx.damageFlags, 8)
  assert.equal(
    f.events.some(e => e[0] === 'roll'),
    false,
  )
  assert.deepEqual(
    f.events.filter(e => e[0] === 'worn').map(e => e[2]),
    [1004, 1006],
  )
})
test('critical hit severity uses ordered conditional draws and a final nonzero fallback', () => {
  for (const [draws, flags] of [
    [[10], 0x20],
    [[11, 30], 0x10],
    [[11, 31, 60], 8],
    [[100, 100, 100], 8],
  ] as const) {
    const f = fixture({ context: { flags: 0 } })
    f.draws.push(...draws)
    f.hit()
    assert.equal(f.ctx.damageFlags, flags)
    assert.equal(f.draws.length, 0)
  }
})
test('critical hit retains captured critter flags across saves and fresh ordered equipment queries', () => {
  const f = fixture({ context: { flags: 0, hitLocation: 2 }, fields: { targetChart: 0 } })
  f.host.worn = (id: string, slot: number) => {
    f.events.push(['worn', id, slot])
    return slot === 1004 ? 'held' : slot === 1007 ? 'gloves' : null
  }
  f.host.savingThrow = (id: string, stat: number, modifier: number) => {
    f.events.push(['save', id, stat, modifier])
    f.fields.flags = 0x4000000
    return false
  }
  f.draws.push(100, 100, 100, 1, 1, 1, 1, 1, 1, 1)
  f.hit()
  assert.equal(f.ctx.damageFlags, 0x40 | 0x100 | 0x400 | 0x80 | 0x4000 | 0x2000 | 0x100000)
  assert.equal(f.draws.length, 0)
  assert.deepEqual(
    f.events.filter(e => e[0] === 'worn').map(e => e[2]),
    [1000, 1004, 1007],
  )
  assert.equal(f.events.filter(e => e[0] === 'field' && e[2] === 0xda).length, 1)
  assert.equal(f.events.filter(e => e[0] === 'save').length, 3)
})
test('critical hit chart4 and5 keep the original asymmetric arm and leg exclusions', () => {
  for (const [chart, hit, limb] of [
    [4, 2, 0],
    [4, 3, 0],
    [5, 2, 0],
    [5, 3, 0x800],
  ]) {
    const f = fixture({ context: { flags: 0, hitLocation: hit }, fields: { targetChart: chart } })
    f.draws.push(1, 100)
    if (limb) f.draws.push(1)
    f.hit()
    assert.equal(f.ctx.damageFlags, 0x20 | limb)
    assert.equal(f.draws.length, 0)
    assert.equal(f.events.filter(e => e[0] === 'save').length, limb ? 1 : 0)
  }
})
test('critical hit PC effect50 suppresses only the reached flag8 death-effect roll', () => {
  const f = fixture({
    context: { flags: 8 },
    fields: { targetType: 15, targetChart: 4 },
    host: { effectCount: () => 1 },
  })
  f.draws.push(100)
  f.hit()
  assert.equal(f.ctx.damageFlags, 8)
  assert.equal(f.draws.length, 0)
  const ordinary = fixture({
    context: { flags: 0 },
    fields: { targetType: 15, targetChart: 4 },
    host: {
      effectCount() {
        throw Error('unreached effect50')
      },
    },
  })
  ordinary.draws.push(100, 1)
  ordinary.hit()
  assert.equal(ordinary.ctx.damageFlags, 0x1000)
  assert.equal(ordinary.draws.length, 0)
})
test('critical effect faults stop at reached invalid async and random ports', () => {
  for (const value of [NaN, Promise.resolve(1), 0.5]) {
    const f = fixture({ host: { foldSpecial: () => value } })
    assert.throws(f.miss, /signed32/)
    assert.equal(
      f.events.some(e => e[0] === 'roll'),
      false,
    )
  }
  const random = fixture()
  random.draws.push(101)
  assert.throws(random.miss, /1\.\.100/)
  const save = fixture({
    context: { flags: 0 },
    fields: { targetChart: 4 },
    host: { savingThrow: () => Promise.resolve(false) },
  })
  save.draws.push(1, 1)
  assert.throws(save.hit, /saving-throw boolean/)
})
test('Constitution saves read current maximum minimum random in order with signed32 thresholds', () => {
  const events: any[] = [],
    host = {
      guard: (body: () => unknown) => body(),
      currentConstitution: () => {
        events.push('current')
        return 10
      },
      maximumConstitution: () => {
        events.push('max')
        return 20
      },
      minimumConstitution: () => {
        events.push('min')
        return 1
      },
      random: (low: number, high: number) => {
        events.push(['roll', low, high])
        return 5
      },
    }
  assert.equal(api.originalConstitutionSavingThrow(host, -5), true)
  assert.deepEqual(events, ['current', 'max', 'min', ['roll', 1, 20]])
  assert.equal(api.originalConstitutionSavingThrow({ ...host, currentConstitution: () => 0x7fffffff }, 1), false)
  assert.throws(() => api.originalConstitutionSavingThrow({ ...host, random: () => Promise.resolve(1) }, 0), /signed32/)
})
