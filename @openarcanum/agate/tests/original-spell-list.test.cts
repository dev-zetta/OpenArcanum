// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../../original-formats/src/mes/OriginalSpellList.cjs')
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/original-formats/src/mes/OriginalSpellList.cts')],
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
const parse = (source: string) => api.parseOriginalSpellList(Buffer.from(source, 'latin1'))

test('223 addressable slots preserve college, extended and technology boundaries', () => {
  const catalog = parse('')
  assert.equal(catalog.definitions.length, 223)
  assert.deepEqual(
    [0, 79, 80, 139, 140, 150, 222].map(api.originalSpellListAddress),
    [1000, 4950, 5000, 7950, 10000, 10500, 14100],
  )
  assert.deepEqual(
    [0, 79, 80, 139, 140, 222].map(id => {
      const row = catalog.definitions[id]
      return [row.kind, row.clearsCost, row.technology]
    }),
    [
      ['college', false, false],
      ['college', false, false],
      ['extended', true, false],
      ['extended', true, false],
      ['technology', true, true],
      ['technology', true, true],
    ],
  )
})
test('invalid spell identities reject instead of wrapping or selecting another row', () => {
  for (const id of [-1, 223, 256, 10000, 1.5, NaN, Infinity, '150', null, undefined]) {
    assert.throws(() => api.originalSpellListAddress(id as number), { code: 'UNSUPPORTED_ORIGINAL_SPELL_LIST' })
  }
})
test('technology150 uses10500 and cannot accidentally read the old7500 association', () => {
  const catalog = parse(
    '{7500}{other slot}\n{7505}{unrelated effect}\n{10500}{owned target record}\n{10501}{owned info record}\n{10503}{owned trigger record}\n{10505}{owned first effect}\n{10506}{owned second effect}',
  )
  const spell = catalog.definitions[150]
  assert.deepEqual(
    spell.header.map(row => row?.id ?? null),
    [10500, 10501, null, 10503, null],
  )
  assert.deepEqual(
    spell.components.map(row => [row.id, row.text]),
    [
      [10505, 'owned first effect'],
      [10506, 'owned second effect'],
    ],
  )
  assert.equal(spell.componentStopRow, 10507)
  assert.deepEqual(spell.missingRequiredRows, [])
  assert.equal(catalog.definitions[130].header[0]?.text, 'other slot')
})
test('a first gap ends the component prefix and later rows remain visible but inactive', () => {
  const spell = parse('{1000}{target}{1001}{info}{1005}{first}{1007}{late}{1048}{last possible}{1049}{reserved}')
    .definitions[0]
  assert.equal(spell.componentSlots.length, 44)
  assert.deepEqual(
    spell.components.map(row => row.id),
    [1005],
  )
  assert.equal(spell.componentStopRow, 1006)
  assert.deepEqual(
    spell.ignoredAfterGap.map(row => row.id),
    [1007, 1048],
  )
  assert.equal(spell.reservedRow?.id, 1049)
  assert.equal(spell.componentSlots[1], null)
  assert.equal(spell.componentSlots[2]?.text, 'late')
})
test('present empty component text is distinct from an absent record', () => {
  const spell = parse('{1000}{}{1001}{}{1005}{}{1006}{next}').definitions[0]
  assert.deepEqual(spell.missingRequiredRows, [])
  assert.deepEqual(
    spell.components.map(row => row.text),
    ['', 'next'],
  )
  assert.equal(spell.componentStopRow, 1007)
})
test('the44th component is admitted but record49 and the next definition are separate', () => {
  const source =
    Array.from({ length: 44 }, (_, index) => `{${1005 + index}}{effect${index}}`).join('') +
    '{1049}{reserved}{1050}{next target}{1051}{next info}{1055}{next effect}'
  const catalog = parse(source),
    spell = catalog.definitions[0]
  assert.equal(spell.components.length, 44)
  assert.equal(spell.components[43].id, 1048)
  assert.equal(spell.componentStopRow, null)
  assert.deepEqual(spell.ignoredAfterGap, [])
  assert.equal(spell.reservedRow?.text, 'reserved')
  assert.equal(catalog.definitions[1].components[0]?.id, 1055)
})
test('missing required headers are reported without inferring native fallback text', () => {
  const catalog = parse('{1001}{info}{1002}{visual}{1003}{flags}{1004}{AI}{1005}{effect}')
  assert.deepEqual(catalog.definitions[0].missingRequiredRows, [1000])
  assert.deepEqual(catalog.definitions[1].missingRequiredRows, [1050, 1051])
  assert.deepEqual(
    catalog.definitions[0].header.map(row => row?.text ?? null),
    [null, 'info', 'visual', 'flags', 'AI'],
  )
})
test('unaddressed MES rows survive in numeric order without extending the native address range', () => {
  const catalog = parse('{9000}{gap}{7}{metadata}{14150}{past last}{8000}{gap start}{14149}{last reserved}')
  assert.deepEqual(
    catalog.unaddressedRows.map(row => [row.id, row.text]),
    [
      [7, 'metadata'],
      [8000, 'gap start'],
      [9000, 'gap'],
      [14150, 'past last'],
    ],
  )
  assert.equal(catalog.definitions[222].reservedRow?.text, 'last reserved')
})
test('whole original byte identity includes outside annotations and exact text bytes', () => {
  const input = Buffer.concat([
    Buffer.from('comment\r\n{10500}{ '),
    Buffer.from([0x80]),
    Buffer.from('\r\n}{10501}{info}'),
  ])
  const catalog = api.parseOriginalSpellList(input)
  assert.equal(catalog.byteLength, input.length)
  assert.equal(catalog.sha256, createHash('sha256').update(input).digest('hex'))
  assert.equal(catalog.definitions[150].header[0]?.text, ' €\r\n')
  assert.notEqual(parse('different comment\r\n{10500}{ €\r\n}{10501}{info}').sha256, catalog.sha256)
})
test('catalog is detached and all exposed arrays and records are frozen', () => {
  const input = Buffer.from('{1000}{target}{1001}{info}{1005}{effect}{1049}{reserved}{7}{meta}')
  const catalog = api.parseOriginalSpellList(input)
  input.fill(0)
  assert.equal(catalog.definitions[0].components[0]?.text, 'effect')
  const objects: object[] = [
    catalog,
    catalog.definitions,
    catalog.unaddressedRows,
    catalog.unaddressedRows[0],
    ...catalog.definitions.flatMap(row => [
      row,
      row.header,
      row.missingRequiredRows,
      row.componentSlots,
      row.components,
      row.ignoredAfterGap,
      ...row.header.filter(Boolean),
      ...row.componentSlots.filter(Boolean),
      ...(row.reservedRow ? [row.reservedRow] : []),
    ]),
  ]
  assert.equal(objects.every(Object.isFrozen), true)
})
test('intake uses intrinsic byte length/copy and rejects malformed MES without partial catalogs', () => {
  const input = Buffer.from('{1000}{target}')
  let touched = 0
  Object.defineProperty(input, 'byteLength', {
    get() {
      touched++
      throw Error('shadow length')
    },
  })
  Object.defineProperty(input, Symbol.iterator, {
    value() {
      touched++
      throw Error('shadow iterator')
    },
  })
  assert.equal(api.parseOriginalSpellList(input).definitions[0].header[0]?.text, 'target')
  assert.equal(touched, 0)
  for (const value of ['text', {}, new Uint16Array(5), new Proxy(new Uint8Array(8), {})]) {
    assert.throws(() => api.parseOriginalSpellList(value as Uint8Array), { code: 'UNSUPPORTED_ORIGINAL_SPELL_LIST' })
  }
  assert.throws(() => api.parseOriginalSpellList(new Uint8Array(4 * 1024 * 1024 + 1)), {
    code: 'UNSUPPORTED_ORIGINAL_SPELL_LIST',
  })
  for (const source of ['{1000}{one}{1000}{two}', '{1000}{unterminated', '{1000}{nested{field}}', '{1000}{x}\0']) {
    assert.throws(() => parse(source), { code: 'UNSUPPORTED_ORIGINAL_MES' })
  }
})
module.exports = {}
