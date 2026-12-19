// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../../original-formats/src/mes/OriginalSpellEyeCandy.cjs')
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/original-formats/src/mes/OriginalSpellEyeCandy.cts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const parse = (source: string) => api.parseOriginalSpellEyeCandy(Buffer.from(source, 'latin1'))
const bases = (count: number) => Array.from({ length: count }, (_, id) => `{${id * 10}}{}`).join('')

test('six-field runtime addresses use ten-row groups, including150 component2', () => {
  assert.deepEqual(api.originalSpellEyeCandyAddress(150, 2), { id: 902, row: 1502 })
  assert.deepEqual(api.originalSpellEyeCandyAddress(0, 0), { id: 0, row: 0 })
  assert.deepEqual(api.originalSpellEyeCandyAddress(223, 5), { id: 1343, row: 2235 })
  assert.equal(Object.isFrozen(api.originalSpellEyeCandyAddress(1, 1)), true)
  assert.deepEqual(api.ORIGINAL_SPELL_EYE_CANDY_LAYOUT, {
    initialCapacity: 1344,
    fields: 6,
    step: 10,
    maximumGroups: 224,
  })
})
test('malformed address identities never wrap into another component', () => {
  for (const id of [-1, 224, 902, 1.5, NaN, Infinity, '150', null, undefined]) {
    assert.throws(() => api.originalSpellEyeCandyAddress(id as number, 2), {
      code: 'UNSUPPORTED_ORIGINAL_SPELL_EYE_CANDY',
    })
  }
  for (const index of [-1, 6, 10, 1.5, NaN, '2', null]) {
    assert.throws(() => api.originalSpellEyeCandyAddress(150, index as number), {
      code: 'UNSUPPORTED_ORIGINAL_SPELL_EYE_CANDY',
    })
  }
})
test('base-row presence defines the loaded prefix independently of initial capacity', () => {
  const catalog = parse('{0}{}{2}{first destination}{10}{next}{15}{last}{30}{unvisited}')
  assert.equal(catalog.loadedGroups, 2)
  assert.equal(catalog.stoppedAtRow, 20)
  assert.equal(catalog.entries.length, 12)
  assert.deepEqual(
    catalog.entries.map(row => [row.id, row.row, row.text]),
    [
      [0, 0, ''],
      [1, 1, null],
      [2, 2, 'first destination'],
      [3, 3, null],
      [4, 4, null],
      [5, 5, null],
      [6, 10, 'next'],
      [7, 11, null],
      [8, 12, null],
      [9, 13, null],
      [10, 14, null],
      [11, 15, 'last'],
    ],
  )
  assert.deepEqual(catalog.unaddressedRows, [{ row: 30, text: 'unvisited' }])
})
test('an absent first base admits no runtime entries even when later rows exist', () => {
  const catalog = parse('{2}{destination without base}{10}{}{1502}{inactive text}')
  assert.equal(catalog.entries.length, 0)
  assert.equal(catalog.loadedGroups, 0)
  assert.equal(catalog.stoppedAtRow, 0)
  assert.deepEqual(
    catalog.unaddressedRows.map(row => row.row),
    [2, 10, 1502],
  )
})
test('missing and present-empty records remain different inside each initialized group', () => {
  const catalog = parse('{0}{}{1}{}{3}{owned row}{10}{}')
  assert.equal(catalog.entries[0].text, '')
  assert.equal(catalog.entries[1].text, '')
  assert.equal(catalog.entries[2].text, null)
  assert.equal(catalog.entries[3].text, 'owned row')
  assert.equal(catalog.entries[6].text, '')
  assert.equal(catalog.entries[7].text, null)
})
test('the150/2 record is loaded only after all preceding base groups, with no9020 alias', () => {
  const catalog = parse(bases(151) + '{1502}{owned destination}{9020}{wrong association}')
  const address = api.originalSpellEyeCandyAddress(150, 2)
  assert.deepEqual(catalog.entries[address.id], {
    id: 902,
    row: 1502,
    spellId: 150,
    componentIndex: 2,
    text: 'owned destination',
  })
  assert.deepEqual(catalog.unaddressedRows, [{ row: 9020, text: 'wrong association' }])
  const missingGroup = parse(bases(150) + '{1502}{not loaded}')
  assert.equal(missingGroup.entries[address.id], undefined)
  assert.equal(missingGroup.stoppedAtRow, 1500)
})
test('223 contiguous groups load1338 slots and do not activate groups after missing2230', () => {
  const catalog = parse(bases(223) + '{2240}{}{2242}{later destination}{2434}{later source row}')
  assert.equal(catalog.entries.length, 1338)
  assert.equal(catalog.stoppedAtRow, 2230)
  assert.deepEqual(catalog.entries[1337], { id: 1337, row: 2225, spellId: 222, componentIndex: 5, text: null })
  assert.deepEqual(
    catalog.unaddressedRows.map(row => row.row),
    [2240, 2242, 2434],
  )
})
test('the explicit224-group intake ceiling rejects overflow without silently truncating', () => {
  const catalog = parse(bases(224))
  assert.equal(catalog.entries.length, 1344)
  assert.equal(catalog.stoppedAtRow, 2240)
  assert.throws(() => parse(bases(225)), { code: 'UNSUPPORTED_ORIGINAL_SPELL_EYE_CANDY' })
})
test('unused columns retain ordered text but cannot create runtime entries', () => {
  const catalog = parse('{9}{nine}{0}{}{7}{seven}{6}{six}{10}{}{19}{nineteen}{100}{later}')
  assert.equal(catalog.entries.length, 12)
  assert.deepEqual(
    catalog.unaddressedRows.map(row => [row.row, row.text]),
    [
      [6, 'six'],
      [7, 'seven'],
      [9, 'nine'],
      [19, 'nineteen'],
      [100, 'later'],
    ],
  )
})
test('whole-byte identity includes annotations and CP1252 while output is detached and frozen', () => {
  const bytes = Buffer.concat([
    Buffer.from('outside\r\n*{0}{}{2}{ '),
    Buffer.from([0x80]),
    Buffer.from('\r\n}{7}{metadata}'),
  ])
  const catalog = api.parseOriginalSpellEyeCandy(bytes),
    hash = createHash('sha256').update(bytes).digest('hex')
  assert.equal(catalog.sha256, hash)
  assert.equal(catalog.byteLength, bytes.length)
  bytes.fill(0)
  assert.equal(catalog.entries[2].text, ' €\r\n')
  assert.equal(
    [catalog, catalog.entries, catalog.unaddressedRows, ...catalog.entries, ...catalog.unaddressedRows].every(
      Object.isFrozen,
    ),
    true,
  )
  assert.notEqual(parse('different outside\r\n{0}{}{2}{ €\r\n}{7}{metadata}').sha256, hash)
})
test('byte intake ignores shadow length and iterator and rejects unsupported sources before copying', () => {
  const bytes = Buffer.from('{0}{}{2}{detached}')
  let touched = 0
  Object.defineProperty(bytes, 'byteLength', {
    get() {
      touched++
      throw Error('shadow')
    },
  })
  Object.defineProperty(bytes, Symbol.iterator, {
    value() {
      touched++
      throw Error('iterator')
    },
  })
  assert.equal(api.parseOriginalSpellEyeCandy(bytes).entries[2].text, 'detached')
  assert.equal(touched, 0)
  const oversized = new Uint8Array(4 * 1024 * 1024 + 1)
  Object.defineProperty(oversized, 'byteLength', {
    get() {
      touched++
      return 0
    },
  })
  assert.throws(() => api.parseOriginalSpellEyeCandy(oversized), { code: 'UNSUPPORTED_ORIGINAL_SPELL_EYE_CANDY' })
  assert.equal(touched, 0)
  for (const value of ['{0}{}', {}, new Uint16Array(4), new Proxy(new Uint8Array(4), {})]) {
    assert.throws(() => api.parseOriginalSpellEyeCandy(value as Uint8Array), {
      code: 'UNSUPPORTED_ORIGINAL_SPELL_EYE_CANDY',
    })
  }
})
test('malformed or duplicate MES fields cannot leave a partially loaded catalog', () => {
  for (const source of ['{0}{}{0}{}', '{0}{}{2}{unterminated', '{0}{}{2}{nested{field}}', '{0}{}\0']) {
    assert.throws(() => parse(source), { code: 'UNSUPPORTED_ORIGINAL_MES' })
  }
})
module.exports = {}
