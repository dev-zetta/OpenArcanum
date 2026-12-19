// SPDX-License-Identifier: GPL-3.0-or-later
// Owned port fixtures; these establish kernel behavior, not native-world admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './shared/character/OriginalEffectMutation'",
        "export * from './shared/character/OriginalTechnicalExpertise'",
        "export {parseOriginalEffectRule} from './shared/character/OriginalEffectRules'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
function fixture(type = 15) {
  const events: any[] = [],
    rows: [number, number][] = [
      [64, 0],
      [169, 2],
      [169, 5],
      [174, 5],
    ]
  let strength = 8,
    hp = 30,
    ft = 40,
    hpDamage = 7,
    ftDamage = 9,
    change = false
  const host: any = {
    objectType() {
      events.push('type')
      return type
    },
    strength() {
      events.push('strength')
      return strength
    },
    carryState() {
      events.push('carry')
      return 17
    },
    maximumHitPoints() {
      events.push('maxHP')
      return hp
    },
    maximumFatigue() {
      events.push('maxFT')
      return ft
    },
    effectCount() {
      events.push('count')
      return rows.length
    },
    effectId(i: number) {
      events.push(['id', i])
      return rows[i]![0]
    },
    appendEffect(id: number, cause: number) {
      events.push(['append', id, cause])
      rows.push([id, cause])
      if (change) {
        strength++
        hp += 3
        ft -= 2
      }
    },
    removeEffectAt(i: number) {
      events.push(['remove', i])
      rows.splice(i, 1)
      if (change) {
        strength--
        hp -= 3
        ft += 2
      }
    },
    refreshCarry(value: number) {
      events.push(['refreshCarry', value])
    },
    hitPointDamage() {
      events.push('hpDamage')
      return hpDamage
    },
    setHitPointDamage(value: number) {
      events.push(['setHPDamage', value])
      hpDamage = value
    },
    fatigueDamage() {
      events.push('ftDamage')
      return ftDamage
    },
    setFatigueDamage(value: number) {
      events.push(['setFTDamage', value])
      ftDamage = value
    },
    notifyInventorySpeed() {
      events.push('speed')
    },
  }
  return {
    host,
    events,
    rows,
    enableChanges() {
      change = true
    },
  }
}
test('installation appends duplicate ID/cause pairs and always performs native maintenance reads', () => {
  const f = fixture()
  api.addOriginalEffect(f.host, 169, 5)
  assert.deepEqual(f.rows, [
    [64, 0],
    [169, 2],
    [169, 5],
    [174, 5],
    [169, 5],
  ])
  assert.deepEqual(f.events, [
    'type',
    'strength',
    'carry',
    'maxHP',
    'maxFT',
    ['append', 169, 5],
    'strength',
    'maxHP',
    'maxFT',
    'speed',
  ])
})
test('changed Strength and maxima retain native carry, damage setter and notification order', () => {
  const f = fixture()
  f.enableChanges()
  api.addOriginalEffect(f.host, 200, 3)
  assert.deepEqual(f.events, [
    'type',
    'strength',
    'carry',
    'maxHP',
    'maxFT',
    ['append', 200, 3],
    'strength',
    ['refreshCarry', 17],
    'maxHP',
    'hpDamage',
    ['setHPDamage', 10],
    'maxFT',
    'ftDamage',
    ['setFTDamage', 7],
    'speed',
  ])
  f.events.length = 0
  api.removeOriginalEffect(f.host, 200)
  assert.deepEqual(f.events, [
    'type',
    'count',
    ['id', 0],
    ['id', 1],
    ['id', 2],
    ['id', 3],
    ['id', 4],
    'type',
    'strength',
    'carry',
    'maxHP',
    'maxFT',
    ['remove', 4],
    'strength',
    ['refreshCarry', 17],
    'maxHP',
    'hpDamage',
    ['setHPDamage', 7],
    'maxFT',
    'ftDamage',
    ['setFTDamage', 9],
    'speed',
  ])
})
test('removal selects the first matching ID regardless of cause and preserves remaining order', () => {
  const f = fixture()
  api.removeOriginalEffect(f.host, 169)
  assert.deepEqual(f.rows, [
    [64, 0],
    [169, 5],
    [174, 5],
  ])
  assert.deepEqual(f.events, [
    'type',
    'count',
    ['id', 0],
    ['id', 1],
    'type',
    'strength',
    'carry',
    'maxHP',
    'maxFT',
    ['remove', 1],
    'strength',
    'maxHP',
    'maxFT',
    'speed',
  ])
})
test('empty lists and missing IDs still notify436FA0 without querying resource maxima', () => {
  const f = fixture()
  api.removeOriginalEffect(f.host, 99)
  assert.deepEqual(f.events, ['type', 'count', ['id', 0], ['id', 1], ['id', 2], ['id', 3], 'speed'])
  f.events.length = 0
  f.rows.length = 0
  api.removeOriginalEffect(f.host, 99)
  assert.deepEqual(f.events, ['type', 'count', 'speed'])
})
test('NPC and noncritter TYPE guards preserve their second native read and laziness', () => {
  for (const action of ['addOriginalEffect', 'removeOriginalEffect']) {
    const wall = fixture(0)
    api[action](wall.host, 169, 5)
    assert.deepEqual(wall.events, ['type', 'type'])
    const npc = fixture(16)
    api[action](npc.host, 169, 5)
    assert.deepEqual(npc.events.slice(0, 2), ['type', 'type'])
    assert.equal(npc.events.at(-1), 'speed')
  }
})
test('native max-delta and damage addition use signed DWORD wrapping', () => {
  const f = fixture()
  let changed = false
  f.host.maximumHitPoints = () => (changed ? -0x80000000 : 0x7fffffff)
  f.host.maximumFatigue = () => (changed ? 0x7fffffff : -0x80000000)
  f.host.hitPointDamage = () => 0x7fffffff
  f.host.fatigueDamage = () => -0x80000000
  f.host.appendEffect = () => {
    changed = true
  }
  api.addOriginalEffect(f.host, 169, -0x80000000)
  assert.deepEqual(
    f.events.filter(e => Array.isArray(e) && String(e[0]).startsWith('set')),
    [
      ['setHPDamage', -0x80000000],
      ['setFTDamage', 0x7fffffff],
    ],
  )
})
test('invalid or asynchronous reached ports fault before later consequences', () => {
  for (const key of [
    'objectType',
    'strength',
    'carryState',
    'maximumHitPoints',
    'maximumFatigue',
    'appendEffect',
    'notifyInventorySpeed',
  ]) {
    for (const value of [Promise.resolve(1), null, NaN]) {
      const f = fixture()
      f.host[key] = () => value
      assert.throws(() => api.addOriginalEffect(f.host, 169, 5), { code: 'UNSUPPORTED_OPERATION' })
    }
  }
  const f = fixture()
  f.host.strength = () => {
    throw Error('owned getter fault')
  }
  assert.throws(() => api.addOriginalEffect(f.host, 169, 5), /owned getter fault/)
  assert.deepEqual(f.events, ['type'])
  assert.equal(f.rows.length, 4)
  for (const count of [-1, 4097, 0.5, Promise.resolve(1)]) {
    const f = fixture()
    f.host.effectCount = () => count
    assert.throws(() => api.removeOriginalEffect(f.host, 169), { code: 'UNSUPPORTED_OPERATION' })
    assert.equal(f.rows.length, 4)
  }
})
test('expertise reduces learned degree against current Intelligence before applying category4 effects', () => {
  const events: string[] = [],
    effect = api.parseOriginalEffectRule('expertisechemistry +8')
  const query = (degree: number, intelligence: number) =>
    api.originalTechnicalExpertise(
      1,
      (id: number) => {
        events.push('degree:' + id)
        return degree
      },
      () => {
        events.push('INT')
        return intelligence
      },
      () => {
        events.push('effects')
        return [{ cause: 5, changes: effect.expertise }]
      },
    )
  for (const [intelligence, expected] of [
    [1, 8],
    [4, 8],
    [5, 18],
    [7, 18],
    [8, 28],
    [10, 28],
    [11, 43],
    [12, 43],
    [13, 58],
    [14, 58],
    [15, 73],
    [16, 73],
    [17, 88],
    [18, 88],
    [19, 108],
    [20, 108],
  ]) {
    events.length = 0
    assert.equal(query(7, intelligence!), expected)
    assert.deepEqual(events, ['degree:1', 'INT', 'effects'])
  }
  assert.equal(query(2, 20), 28, 'high INT never grants an unlearned degree')
})
test('expertise stacks all causes, retains native arithmetic and has no invented0..100 clamp', () => {
  assert.deepEqual(api.originalTechnicalDisciplines, [
    'anatomical',
    'chemistry',
    'electrical',
    'explosives',
    'gunsmithing',
    'mechanical',
    'smithing',
    'therapeutics',
  ])
  for (let discipline = 0; discipline < 8; discipline++) {
    const effects = [
      { cause: 0, changes: [{ id: discipline, operator: 0, value: 4 }] },
      { cause: 2, changes: [{ id: discipline, operator: 0, value: 6 }] },
      { cause: 5, changes: [{ id: discipline, operator: 0, value: 8 }] },
    ]
    assert.equal(
      api.originalTechnicalExpertise(
        discipline,
        () => 7,
        () => 20,
        () => effects,
      ),
      118,
    )
    assert.equal(
      api.originalTechnicalExpertise(
        discipline,
        () => 0,
        () => 8,
        () => [{ cause: 5, changes: [{ id: discipline, operator: 0, value: -2 }] }],
      ),
      -2,
    )
  }
})
test('expertise refuses invalid IDs, degrees and effective INT before later suppliers', () => {
  for (const discipline of [-1, 8, 0.5, NaN])
    assert.throws(() =>
      api.originalTechnicalExpertise(
        discipline,
        () => {
          assert.fail('degree')
        },
        () => 8,
        () => [],
      ),
    )
  for (const degree of [-1, 8, 0.5, Promise.resolve(1)])
    assert.throws(() =>
      api.originalTechnicalExpertise(
        0,
        () => degree,
        () => {
          assert.fail('INT')
        },
        () => [],
      ),
    )
  for (const intelligence of [0, -1, NaN, 0.5, Promise.resolve(8)])
    assert.throws(() =>
      api.originalTechnicalExpertise(
        0,
        () => 1,
        () => intelligence,
        () => {
          assert.fail('effects')
        },
      ),
    )
})
