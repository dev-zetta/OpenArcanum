// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/combat/OriginalCombatSkill';export * from './@openarcanum/agate/src/server/combat/OriginalWeaponCondition';export * from './@openarcanum/agate/src/server/combat/OriginalSourceCombatSkill';export * from './@openarcanum/agate/src/shared/scripting/OriginalCritterConditions'",
        resolveDir: root,
        sourcefile: 'owned-combat-skill-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(b.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const terms = (change: any = {}) => ({
  profile: 'original-source-npc-combat-skill-v1',
  skill: 0,
  packed: 5 | (2 << 6),
  rawDexterity: 20,
  rawIntelligence: 8,
  rawLevel: 1,
  race: 0,
  statEffects: [],
  skillEffects: [],
  ...change,
})
function fixture(changes: any = {}, contextChanges: any = {}) {
  const events: any[] = [],
    draws = [50, 100],
    context = {
      userId: 'actor',
      targetId: 'target',
      weaponId: 'weapon',
      targetLocation: { low: 90, high: 80 },
      skill: 0,
      hitLocation: 0,
      flags: 0,
      difficulty: 0,
      ...contextChanges,
    },
    host = {
      guard: (fn: () => unknown) => fn(),
      processingMode: () => 0,
      chance: () => 100,
      training: () => 0,
      objectType: (id: string) => (id === 'weapon' ? 5 : 16),
      intField: (_id: string, n: number) => (n === 0xda ? 0x40000 : n === 1 ? 0x20000000 : 0),
      location: (id: string) => (id === 'actor' ? { low: 90, high: 79 } : { low: 90, high: 80 }),
      effectiveStat: () => 20,
      skillLevel: () => 0,
      adjustMagicValue: (_item: string, _actor: string, value: number) => value,
      weaponMinimumStrength: () => 1,
      unconscious: () => false,
      detectTarget: () => 0,
      perceiveTarget: () => 0,
      hitLocationPenalty: () => 50,
      armorClass: () => 0,
      tileDistance: () => 1,
      weaponRange: () => 20,
      ray: () => ({ blocker: null, penalty: 0 }),
      light: () => 0xffffff,
      invertedVision: () => false,
      currentItemHitPoints: () => 10,
      maximumItemHitPoints: () => 10,
      foldSpecial: (_id: string, _kind: number, value: number) => value,
      roll: (lo: number, hi: number) => {
        assert.equal(lo, 1)
        assert.equal(hi, 100)
        assert.ok(draws.length)
        return draws.shift()!
      },
      ...changes,
    }
  for (const key of Object.keys(host)) {
    if (key === 'guard') continue
    const fn = host[key]
    host[key] = (...args: any[]) => {
      events.push([key, ...args.map(v => (typeof v === 'object' && v !== null ? { ...v } : v))])
      return fn(...args)
    }
  }
  return {
    host,
    context,
    events,
    draws,
    run: () => api.performOriginalCombatSkill(host, context),
    modifier: () => api.originalCombatSkillModifier(host, context),
  }
}
test('Source combat levels preserve packed ranks racial DX effects intelligence bonus and native chance ceilings', () => {
  let facts = api.originalSourceCombatSkillFacts(terms(), false)
  assert.deepEqual(facts, { skill: 0, packed: 133, level: 20, training: 2, intelligenceBonus: false })
  assert.equal(api.originalNpcCombatSkillChance(facts), 125)
  facts = api.originalSourceCombatSkillFacts(
    terms({ skill: 1, packed: 5, rawDexterity: 4, rawIntelligence: 20 }),
    false,
  )
  assert.equal(facts.level, 3)
  assert.equal(facts.training, 0)
  assert.equal(api.originalNpcCombatSkillChance(facts), 16)
  const effects = [{ cause: 0, changes: [{ id: 1, operator: 0, value: 3 }] }],
    skills = [{ cause: 2, changes: [{ id: 0, operator: 0, value: 1 }] }]
  facts = api.originalSourceCombatSkillFacts(
    terms({ packed: 1, rawDexterity: 8, race: 5, statEffects: effects, skillEffects: skills }),
    false,
  )
  assert.equal(facts.level, 5)
  assert.equal(api.originalNpcCombatSkillChance(facts), 50)
  assert.equal(api.originalNpcCombatSkillChance({ ...facts, skill: 3, level: 20, intelligenceBonus: true }), 175)
  for (const race of [0, 2, 3, 5, 8])
    assert.equal(api.originalSourceCombatSkillFacts(terms({ race, rawDexterity: 50 }), false).level, 20)
  assert.throws(() => api.originalSourceCombatSkillFacts(terms({ race: 11 }), false))
  assert.throws(() => api.originalSourceCombatSkillFacts(terms({ skill: 4 }), false))
  let called = 0
  const bad = terms()
  Object.defineProperty(bad, 'packed', {
    get() {
      called++
      return 0
    },
  })
  assert.throws(() => api.originalSourceCombatSkillFacts(bad, false))
  assert.equal(called, 0)
})
test('forced melee uses effective20 before governing ceiling and exact native skill plus character level training thresholds', () => {
  for (const [level, expected] of [
    [9, 0],
    [10, 1],
    [19, 1],
    [20, 2],
    [29, 2],
    [30, 3],
  ] as const) {
    const facts = api.originalSourceCombatSkillFacts(terms({ skill: 2, packed: 0, rawLevel: level }), true)
    assert.equal(facts.level, 20)
    assert.equal(facts.training, expected)
  }
  assert.equal(
    api.originalSourceCombatSkillFacts(terms({ skill: 2, packed: 0xc0, rawDexterity: 1, rawLevel: 30 }), true).training,
    1,
  )
  assert.equal(
    api.originalSourceCombatSkillFacts(terms({ skill: 2, packed: 0xc0, rawDexterity: 1, rawLevel: 1 }), false).training,
    3,
  )
})
test('local PC combat chance scales after Intelligence and before the Dodge ceiling with native integer truncation', () => {
  const facts = (skill: number, level: number, intelligenceBonus = false) => ({
    skill,
    packed: 0,
    level,
    training: 0,
    intelligenceBonus,
  })
  assert.equal(api.originalCombatSkillChance(facts(1, 7), 0), 21)
  assert.equal(api.originalCombatSkillChance(facts(1, 7), 1), 14)
  assert.equal(api.originalCombatSkillChance(facts(1, 7), 2), 11)
  assert.equal(api.originalCombatSkillChance(facts(1, 7, true), 0), 36, 'IN bonus precedes difficulty')
  assert.equal(api.originalCombatSkillChance(facts(0, 0), 0), 37, '25 plus truncated half')
  assert.equal(api.originalCombatSkillChance(facts(0, 0), 2), 19, '25 minus truncated quarter')
  assert.equal(api.originalCombatSkillChance(facts(3, 20, true), 0), 262, 'Firearms is not capped at95')
  for (const difficulty of [0, 1, 2, null])
    for (let level = 0; level <= 20; level++) {
      const ordinary = level * 2 + 10,
        expected =
          difficulty === 0
            ? ordinary + Math.trunc(ordinary / 2)
            : difficulty === 2
              ? ordinary - Math.trunc(ordinary / 4)
              : ordinary
      assert.equal(api.originalCombatSkillChance(facts(1, level, true), difficulty), Math.min(95, expected))
    }
  assert.equal(api.originalNpcCombatSkillChance(facts(0, 0)), 25)
  for (const value of [undefined, -1, 3, NaN, Promise.resolve(1)])
    assert.throws(() => api.originalCombatSkillChance(facts(1, 0), value), /difficulty/)
})
test('combat skill keeps chance training repeated modifier reads before two independent RNG draws and returns exact native cells', () => {
  const f = fixture()
  assert.deepEqual(f.run(), { nativeReturn: 1, flags: 1 })
  const names = f.events.map(e => e[0])
  assert.deepEqual(names.slice(0, 5), ['processingMode', 'chance', 'training', 'chance', 'training'])
  assert.equal(names.filter(n => n === 'roll').length, 2)
  assert.ok(names.lastIndexOf('chance') < names.indexOf('roll'))
  assert.deepEqual(f.context.flags, 0)
  assert.deepEqual(f.draws, [])
  const early = fixture({ processingMode: () => 1 })
  assert.deepEqual(early.run(), { nativeReturn: 0, flags: 0 })
  assert.deepEqual(
    early.events.map(e => e[0]),
    ['processingMode'],
  )
})
test('combat skill preserves the original double initial difficulty and forced success still consumes its first roll', () => {
  const f = fixture({ chance: () => 40 }, { difficulty: -30 })
  f.draws.splice(0, 2, 100, 100)
  assert.equal(f.run().flags & 1, 1, '100 + -30 + -30 equals40')
  const forced = fixture({ chance: () => 0 }, { flags: 0x1000 })
  forced.draws.splice(0, 2, 100, 100)
  assert.equal(forced.run().flags & 1, 1)
  assert.equal(forced.draws.length, 0)
})
test('combat modifier retains weapon then target status armor range perception ray light and injury order', () => {
  const f = fixture({
    intField: (id: string, n: number) =>
      id === 'weapon'
        ? n === 0x72
          ? 2
          : n === 0x73
            ? 3
            : 0
        : n === 0xda
          ? id === 'actor'
            ? 0x40000 | 0x80 | 0x100
            : 0x40000
          : n === 1
            ? 0x20000000
            : 0,
    weaponMinimumStrength: () => 22,
    effectiveStat: (_id: string, n: number) => (n === 0 ? 20 : 8),
    armorClass: () => 10,
    tileDistance: () => 10,
    weaponRange: () => 9,
    ray: () => ({ blocker: null, penalty: 7 }),
    light: () => 0,
    training: () => 0,
  })
  assert.equal(f.modifier(), 1000000 - 5 + 10 + 5 + 30 + 7 + 30 + 30 + 20)
  assert.equal(f.context.flags, 0x40 | 0x80 | 0x100 | 0x200 | 0x400 | 0x800)
  const names = f.events.map(e => e[0])
  for (const [a, b] of [
    ['weaponMinimumStrength', 'unconscious'],
    ['armorClass', 'tileDistance'],
    ['tileDistance', 'ray'],
    ['ray', 'light'],
  ])
    assert.ok(names.indexOf(a) < names.indexOf(b))
  const blocked = fixture({ ray: () => ({ blocker: 'wall', penalty: 9 }) })
  assert.equal(blocked.modifier(), 1000000)
  assert.equal(blocked.context.flags, 0x20000)
  const huge = fixture({ tileDistance: () => 0x80000000 })
  assert.equal(huge.modifier(), 1000000)
  assert.equal(
    huge.events.some(e => e[0] === 'weaponRange'),
    false,
  )
})
test('modifier uses actual animation503E20 bits and preserves disabled target and aimed/backstab armor branches', () => {
  const asleep = fixture({ intField: (_id: string, n: number) => (n === 1 ? 0x20000000 | (7 << 6) : 0) })
  assert.equal(asleep.modifier(), -30)
  assert.equal(
    asleep.events.some(e => e[0] === 'detectTarget'),
    false,
  )
  const unconscious = fixture({ unconscious: () => true })
  assert.equal(unconscious.modifier(), -50)
  const aimed = fixture(
    { armorClass: () => 20, training: (_id: string, n: number) => (n === 4 ? 1 : 0) },
    { flags: 8 | 0x8000 },
  )
  assert.equal(aimed.modifier(), -50)
  assert.equal(
    aimed.events.some(e => e[0] === 'armorClass'),
    false,
  )
  const master = fixture({ training: () => 3, tileDistance: () => 10, effectiveStat: () => 1 })
  assert.equal(master.modifier(), 0)
  assert.equal(
    master.events.some(e => e[0] === 'effectiveStat' && e[2] === 5),
    false,
  )
})
test('critical success keeps divisor20 aimed and weapon modifiers while master melee failure skips secondary providers after the roll', () => {
  const success = fixture(
    {
      intField: (id: string, n: number) =>
        id === 'weapon' && n === 0x82 ? 20 : n === 0xda ? 0x40000 : n === 1 ? 0x20000000 : 0,
    },
    { flags: 8 },
  )
  success.draws.splice(0, 2, 1, 15)
  assert.equal(success.run().flags & 0x11, 0x11)
  const master = fixture({ chance: () => 0, training: () => 3 }, { skill: 2 })
  master.draws.splice(0, 2, 100, 1)
  assert.equal(master.run().flags & 0x11, 0)
  assert.equal(master.draws.length, 0)
  assert.equal(
    master.events.some(e => e[0] === 'currentItemHitPoints' || e[0] === 'foldSpecial'),
    false,
  )
  const malfunction = fixture({ chance: () => 0, currentItemHitPoints: () => 0, maximumItemHitPoints: () => 10 })
  malfunction.draws.splice(0, 2, 100, 28)
  assert.equal(malfunction.run().flags & 0x11, 0x10)
})
test('critical minimum2 failed attacks and late Dodge status clear both success and secondary while retaining consumed RNG', () => {
  const fail = fixture({ chance: () => 100 }, { weaponId: null, skill: 2, difficulty: 1 })
  fail.draws.splice(0, 2, 100, 2)
  assert.equal(fail.run().flags & 0x11, 0x10)
  const above = fixture({ chance: () => 100 }, { weaponId: null, skill: 2, difficulty: 1 })
  above.draws.splice(0, 2, 100, 3)
  assert.equal(above.run().flags & 0x11, 0)
  for (const changes of [
    { unconscious: () => true },
    { intField: (_id: string, n: number) => (n === 0x14 ? 0x10000 : 0) },
    { intField: (_id: string, n: number) => (n === 0xda ? 0x60 : 0) },
  ]) {
    const dodge = fixture({ chance: () => 100, ...changes }, { skill: 1, targetId: null, weaponId: null })
    dodge.draws.splice(0, 2, 1, 1)
    assert.equal(dodge.run().flags & 0x11, 0)
    assert.equal(dodge.draws.length, 0)
  }
})
test('weapon condition uses the original type points adjustment type damage order without clamps', () => {
  const keys: number[] = [],
    state = { points: 20, adjustment: -3, damage: 5 },
    host = {
      guard: (body: () => unknown) => body(),
      intField(id: string, key: number) {
        assert.equal(id, 'bow')
        keys.push(key)
        return key === 0x14f ? 5 : key === 0x1b ? state.points : key === 0x1c ? state.adjustment : state.damage
      },
    }
  assert.equal(api.originalCurrentWeaponHitPoints(host, 'bow'), 12)
  assert.deepEqual(keys, [0x14f, 0x1b, 0x1c, 0x14f, 0x1d])
  keys.length = 0
  assert.equal(api.originalMaximumWeaponHitPoints(host, 'bow'), 17)
  assert.deepEqual(keys, [0x14f, 0x1b, 0x1c, 0x14f])
  state.points = 0x7fffffff
  state.adjustment = 1
  state.damage = 1
  assert.equal(api.originalMaximumWeaponHitPoints(host, 'bow'), -0x80000000)
  assert.equal(api.originalCurrentWeaponHitPoints(host, 'bow'), 0x7fffffff)
  state.points = 0
  state.adjustment = 0
  state.damage = 7
  assert.equal(api.originalCurrentWeaponHitPoints(host, 'bow'), -7)
})
test('weapon condition rejects foreign types and reached noninteger fields without reading later ports', () => {
  const keys: number[] = [],
    host = {
      guard: (body: () => unknown) => body(),
      intField(_id: string, key: number) {
        keys.push(key)
        return 15
      },
    }
  assert.throws(() => api.originalMaximumWeaponHitPoints(host, 'pc'), /Weapon fields/)
  assert.deepEqual(keys, [0x14f])
  for (const bad of [undefined, NaN, 0.5, Promise.resolve(1)]) {
    keys.length = 0
    assert.throws(
      () =>
        api.originalCurrentWeaponHitPoints(
          {
            ...host,
            intField(_id: string, key: number) {
              keys.push(key)
              return key === 0x14f ? 5 : bad
            },
          },
          'bow',
        ),
      /signed32/,
    )
    assert.deepEqual(keys, [0x14f, 0x1b])
  }
})
test('actual weapon condition changes failed-shot critical chance while success keeps HP providers lazy', () => {
  const state = { damage: 0 },
    hp = {
      guard: (body: () => unknown) => body(),
      intField(_id: string, key: number) {
        return key === 0x14f ? 5 : key === 0x1b ? 10 : key === 0x1d ? state.damage : 0
      },
    },
    f = fixture({
      chance: () => 0,
      currentItemHitPoints: (id: string) => api.originalCurrentWeaponHitPoints(hp, id),
      maximumItemHitPoints: (id: string) => api.originalMaximumWeaponHitPoints(hp, id),
    })
  f.draws.splice(0, 2, 100, 20)
  assert.equal(f.run().flags & 0x11, 0)
  state.damage = 10
  f.draws.splice(0, 2, 100, 20)
  assert.equal(f.run().flags & 0x11, 0x10)
  const success = fixture({
    currentItemHitPoints() {
      throw Error('unreached HP')
    },
    maximumItemHitPoints() {
      throw Error('unreached maximum')
    },
  })
  success.draws.splice(0, 2, 1, 100)
  assert.equal(success.run().flags & 1, 1)
})
test('combat skill faults stop at the reached operation and reject invalid DATA async scalars RNG and native IDIV faults', () => {
  const marker = Error('real missing AC'),
    f = fixture({
      armorClass() {
        throw marker
      },
    })
  assert.throws(f.run, (e: unknown) => e === marker)
  assert.equal(
    f.events.some(e => e[0] === 'roll'),
    false,
  )
  const invalid = fixture({ chance: () => NaN })
  assert.throws(invalid.run, /signed32/)
  assert.equal(
    invalid.events.some(e => e[0] === 'roll'),
    false,
  )
  const asyncScalar = fixture({ chance: () => Promise.resolve(100) })
  assert.throws(asyncScalar.run, /signed32/)
  const unwritten = fixture({}, { hitLocation: undefined })
  assert.doesNotThrow(unwritten.run)
  const reached = fixture({}, { hitLocation: undefined, flags: 8 })
  assert.throws(reached.run, /unwritten hit location/)
  const badRng = fixture()
  badRng.draws.splice(0, 2, 101, 1)
  assert.throws(badRng.run, /RNG/)
  const zero = fixture({ chance: () => 0, currentItemHitPoints: () => -1, maximumItemHitPoints: () => 0 })
  zero.draws.splice(0, 2, 100, 2)
  assert.throws(zero.run, /IDIV/)
  let reads = 0
  const bad = fixture()
  Object.defineProperty(bad.context, 'userId', {
    get() {
      reads++
      return 'actor'
    },
  })
  assert.throws(bad.run, /DATA/)
  assert.equal(reads, 0)
})

test('original vision reads native type background and DarkSight in exact short circuit order', () => {
  const events: string[] = [],
    host = {
      guard: (body: () => unknown) => body(),
      objectType: () => {
        events.push('type')
        return 16
      },
      pcBackground: () => {
        events.push('background')
        return 78
      },
      critterFlags2: () => {
        events.push('flags')
        return 0
      },
    }
  assert.equal(api.originalCritterHasInvertedVision(null, host), false)
  assert.deepEqual(events, [])
  for (const type of [0, 1, 5, 14, 17]) {
    events.length = 0
    assert.equal(
      api.originalCritterHasInvertedVision('actor', {
        ...host,
        objectType: () => {
          events.push('type')
          return type
        },
      }),
      false,
    )
    assert.deepEqual(events, ['type'])
  }
  events.length = 0
  assert.equal(api.originalCritterHasInvertedVision('npc', host), false)
  assert.deepEqual(events, ['type', 'type', 'flags'], 'NPC background must not be read or fabricated from the callback')
  events.length = 0
  const pc = {
    ...host,
    objectType: () => {
      events.push('type')
      return 15
    },
  }
  assert.equal(api.originalCritterHasInvertedVision('pc', pc), true)
  assert.deepEqual(events, ['type', 'type', 'background'])
  for (const background of [-1, 0, 77, 79])
    for (const flags of [0, 0x400, 0x1000, 0x800, 0x1800, -1]) {
      assert.equal(
        api.originalCritterHasInvertedVision('pc', {
          ...pc,
          pcBackground: () => background,
          critterFlags2: () => flags,
        }),
        (flags & 0x800) !== 0,
      )
    }
  let reads = 0
  assert.equal(
    api.originalCritterHasInvertedVision('actor', { ...pc, objectType: () => (++reads === 1 ? 16 : 15) }),
    true,
    'the nested background getter performs its own current type read',
  )
})
test('original vision propagates provider faults and rejects unwritten async and noninteger fields', () => {
  const host = {
      guard: (body: () => unknown) => body(),
      objectType: () => 16,
      pcBackground: () => 0,
      critterFlags2: () => 0,
    },
    marker = Error('native flags unavailable')
  assert.throws(
    () =>
      api.originalCritterHasInvertedVision('npc', {
        ...host,
        critterFlags2: () => {
          throw marker
        },
      }),
    (e: unknown) => e === marker,
  )
  for (const value of [undefined, NaN, 1.5, Promise.resolve(16)])
    assert.throws(
      () => api.originalCritterHasInvertedVision('actor', { ...host, objectType: () => value }),
      /native liveness word/,
    )
  for (const value of [undefined, NaN, 1.5, Promise.resolve(0)])
    assert.throws(
      () => api.originalCritterHasInvertedVision('npc', { ...host, critterFlags2: () => value }),
      /native liveness word/,
    )
  assert.throws(
    () => api.originalCritterHasInvertedVision('pc', { ...host, objectType: () => 15, pcBackground: () => undefined }),
    /native current resource/,
  )
})
test('original vision inverts ordinary and prowling light penalties on their distinct native subjects', () => {
  for (const prowling of [false, true])
    for (const inverted of [false, true])
      for (const brightness of [0, 255]) {
        const subjects: string[] = [],
          f = fixture(
            {
              light: () => brightness,
              invertedVision: (who: string) => {
                subjects.push(who)
                return api.originalCritterHasInvertedVision(who, {
                  guard: (body: () => unknown) => body(),
                  objectType: () => 16,
                  pcBackground: () => {
                    throw Error('NPC background read')
                  },
                  critterFlags2: () => (inverted ? 0x800 : 0),
                })
              },
            },
            { flags: prowling ? 0x4000 : 0 },
          )
        const raw = brightness === 0 ? 30 : 0,
          expected = (prowling ? !inverted : inverted) ? 30 - raw : raw
        assert.equal(f.modifier(), expected)
        assert.deepEqual(subjects, [prowling ? 'target' : 'actor'])
        assert.equal(f.context.flags & 0x400, expected > 0 ? 0x400 : 0)
      }
})
