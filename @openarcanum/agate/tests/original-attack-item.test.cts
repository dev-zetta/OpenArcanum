// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalAttackItem'",
        resolveDir: root,
        loader: 'ts',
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
function fixture(values: Record<number, number> = {}) {
  const reads: number[] = [],
    fields: Record<number, number> = { 0x14f: 5, 0x70: 0, 0x60: 0, 0x79: 3, 0x7d: 0, 0x21: 4060, ...values },
    host = {
      guard: <T,>(body: () => T) => body(),
      intField(_id: string, key: number) {
        reads.push(key)
        assert.ok(Object.hasOwn(fields, key), 'explicit field fixture required')
        return fields[key]!
      },
    }
  return { reads, fields, host }
}
test('native weapon skill keeps null nonweapon throwing and ammunition branch order', () => {
  const n = fixture()
  assert.equal(api.originalAttackWeaponSkill(n.host, null), 2)
  assert.deepEqual(n.reads, [])
  const item = fixture({ 0x14f: 6 })
  assert.equal(api.originalAttackWeaponSkill(item.host, 'item'), 3)
  assert.deepEqual(item.reads, [0x14f])
  const thrown = fixture({ 0x70: 0x40 })
  assert.equal(api.originalAttackWeaponSkill(thrown.host, 'weapon'), 3)
  assert.deepEqual(thrown.reads, [0x14f, 0x70])
  const bow = fixture()
  assert.equal(api.originalAttackWeaponSkill(bow.host, 'weapon'), 0)
  assert.deepEqual(bow.reads, [0x14f, 0x70, 0x60, 0x14f, 0x7d])
  for (const ammo of [1, 2, 3, 10000]) {
    const f = fixture({ 0x7d: ammo })
    assert.equal(api.originalAttackWeaponSkill(f.host, 'weapon'), 2)
  }
})
test('technological weapon skill tests signed negation before strength and special ammunition', () => {
  for (const ammo of [0, 1, 2, 3, 10000])
    for (const strength of [2, 3]) {
      const f = fixture({ 0x60: -1, 0x79: strength, 0x7d: ammo })
      assert.equal(
        api.originalAttackWeaponSkill(f.host, 'weapon'),
        strength > 2 && [1, 2, 3].includes(ammo) ? 13 : ammo === 0 ? 0 : 2,
      )
    }
  const overflow = fixture({ 0x60: -2147483648, 0x7d: 1 })
  assert.equal(api.originalAttackWeaponSkill(overflow.host, 'weapon'), 2)
  assert.equal(overflow.reads.includes(0x79), false, 'native NEG overflow does not enter strength branch')
})
test('native ammunition selector reads field7D only for an actual weapon', () => {
  const f = fixture({ 0x14f: 3 })
  assert.equal(api.originalAttackAmmoType(f.host, null), 10000)
  assert.deepEqual(f.reads, [])
  assert.equal(api.originalAttackAmmoType(f.host, 'scenery'), 10000)
  assert.deepEqual(f.reads, [0x14f])
  const w = fixture({ 0x7d: 3 })
  assert.equal(api.originalAttackAmmoType(w.host, 'weapon'), 3)
  assert.deepEqual(w.reads, [0x14f, 0x7d])
})
test('release sound lookup preserves zero refusal item sound and signed failure offset before playback', () => {
  const f = fixture()
  assert.equal(api.originalAttackReleaseSound(f.host, 'weapon', 2), 4060)
  assert.equal(api.originalAttackReleaseSound(f.host, 'weapon', 3), 4067)
  assert.deepEqual(f.reads, [0x21, 0x21])
  assert.equal(api.originalAttackReleaseSound(f.host, null, 2), -1)
  const zero = fixture({ 0x21: 0 })
  assert.equal(api.originalAttackReleaseSound(zero.host, 'weapon', 3), -1)
  const wrap = fixture({ 0x21: 2147483647 })
  assert.equal(api.originalAttackReleaseSound(wrap.host, 'weapon', 3), -2147483642)
})
test('item malfunction chance retains early exits signed product overflow and native truncation', () => {
  const ordinary = fixture()
  let calls = 0
  assert.equal(
    api.originalAttackItemFailureChance(ordinary.host, 'weapon', 'actor', () => {
      calls++
      throw Error('unreached aptitude')
    }),
    0,
  )
  assert.equal(calls, 0)
  assert.deepEqual(ordinary.reads, [0x60])
  const tech = fixture({ 0x60: -13, 0x14f: 16 })
  assert.equal(
    api.originalAttackItemFailureChance(tech.host, 'weapon', 'actor', () => 53),
    6,
  )
  assert.equal(
    api.originalAttackItemFailureChance(tech.host, 'weapon', 'actor', () => 0),
    0,
  )
  const overflow = fixture({ 0x60: -2147483648, 0x14f: 16 })
  assert.equal(
    api.originalAttackItemFailureChance(overflow.host, 'weapon', 'actor', () => 2),
    0,
  )
})

test('interference reads both actor aptitudes even with neutral complexity and keeps signed native branches', () => {
  const f = fixture({ 0x14f: 16 }),
    seen: string[] = []
  assert.equal(
    api.originalAttackInterferenceChance(f.host, 'weapon', 'actor', 'target', (id: string) => {
      seen.push(id)
      return 0
    }),
    0,
  )
  assert.deepEqual(seen, ['actor', 'target'])
  for (const [complexity, source, target, expected] of [
    [1, -20, -50, 50],
    [1, 20, -50, 40],
    [-1, 20, 50, 50],
    [-1, -20, 50, 40],
    [0, 100, -100, 0],
    [1, 0, 50, 0],
  ] as const) {
    const v = fixture({ 0x60: complexity, 0x14f: 16 })
    assert.equal(
      api.originalAttackInterferenceChance(v.host, 'weapon', 'actor', 'target', (id: string) =>
        id === 'actor' ? source : target,
      ),
      expected,
    )
  }
})
