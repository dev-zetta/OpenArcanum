// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = {
  parseOriginalMes(input: Uint8Array): ReadonlyMap<number, string>
  ORIGINAL_MES_LIMITS: Readonly<{ sourceBytes: number; rows: number; fieldBytes: number }>
}
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/original-formats/src/mes/OriginalMes.cts')],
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
const parse = (text: string) => api.parseOriginalMes(Buffer.from(text, 'latin1'))
const unsupported = (action: () => unknown) => assert.throws(action, { code: 'UNSUPPORTED_ORIGINAL_MES' })

test('literal star prefixes and unbraced annotations preserve native field addressability', () => {
  const rows = parse(
    'heading\r\n*{9033}{g_armor.ART}i_healing_jacket.ART\r\n*{9034}between fields{G_TopHat.ART}trailer',
  )
  assert.deepEqual(
    [...rows],
    [
      [9033, 'g_armor.ART'],
      [9034, 'G_TopHat.ART'],
    ],
  )
})
test('apparent comment braces are real fields and neither slash nor star syntax suppresses a record', () => {
  const rows = parse('// {7}{comment-like record}\n/*{8}{star-like record}*/\n{9}{https://source/name}')
  assert.deepEqual(
    [...rows],
    [
      [7, 'comment-like record'],
      [8, 'star-like record'],
      [9, 'https://source/name'],
    ],
  )
})
test('CP1252 and multiline text bytes survive without trimming or line normalization', () => {
  const rows = api.parseOriginalMes(
    Buffer.concat([
      Buffer.from('{3}{ '),
      Buffer.from([0x80, 0x93]),
      Buffer.from('line\r\nnext\t '),
      Buffer.from([0x94]),
      Buffer.from('}'),
    ]),
  )
  assert.equal(rows.get(3), ' €“line\r\nnext\t ”')
})
test('empty outside-only suppliers, empty text and bounded decimal identities are admitted', () => {
  assert.equal(parse('').size, 0)
  assert.equal(parse('outside-only } bytes').size, 0)
  assert.deepEqual(
    [...parse('{0000000000}{}{2147483647}{last}')],
    [
      [0, ''],
      [2147483647, 'last'],
    ],
  )
})
test('ambiguous duplicate identities reject even when their decimal spelling differs', () => {
  unsupported(() => parse('{1}{first}{1}{second}'))
  unsupported(() => parse('{01}{first}{1}{second}'))
})
test('native atoi recovery is outside this decimal signed32 admission', () => {
  for (const token of ['', '-1', '+1', ' 1', '1 ', '1x', '0x10', '2147483648', '99999999999'])
    unsupported(() => parse(`{${token}}{text}`))
})
test('incomplete fields and a missing paired text field cannot grant a partial table', () => {
  for (const text of ['{', '{1', '{1}', '{1}annotation', '{1}{text', '{1}{ok}{2}{truncated'])
    unsupported(() => parse(text))
})
test('nested field braces are explicitly unsupported instead of applying native warning recovery', () => {
  unsupported(() => parse('{1{2}}{text}'))
  unsupported(() => parse('{1}{text{nested}'))
})
test('1999 text bytes are admitted exactly and longer fields reject rather than truncate', () => {
  assert.equal(parse(`{1}{${'x'.repeat(1999)}}`).get(1)?.length, 1999)
  unsupported(() => parse(`{1}{${'x'.repeat(2000)}}`))
})
test('NUL anywhere rejects while the complete source and row budgets remain bounded', () => {
  for (const text of ['\0{1}{a}', '{1}{a\0b}', '{1}{a}\0']) unsupported(() => parse(text))
  const maximum = api.ORIGINAL_MES_LIMITS.sourceBytes
  assert.equal(api.parseOriginalMes(Buffer.alloc(maximum, 0x20)).size, 0)
  unsupported(() => api.parseOriginalMes(Buffer.alloc(maximum + 1, 0x20)))
  const rows = Array.from({ length: api.ORIGINAL_MES_LIMITS.rows + 1 }, (_, id) => `{${id}}{}`).join('')
  unsupported(() => parse(rows))
})
test('byte bounds and copies use intrinsic view data without caller length or iterator hooks', () => {
  const bytes = Buffer.from('{1}{detached}'),
    before = Buffer.from(bytes)
  let touched = 0
  Object.defineProperty(bytes, 'byteLength', {
    get() {
      touched++
      throw Error('shadow byteLength')
    },
  })
  Object.defineProperty(bytes, Symbol.iterator, {
    value() {
      touched++
      throw Error('shadow iterator')
    },
  })
  const rows = api.parseOriginalMes(bytes)
  assert.equal(touched, 0)
  assert.equal(rows.get(1), 'detached')
  assert.equal(Buffer.compare(bytes, before), 0)
  bytes.fill(0)
  assert.equal(rows.get(1), 'detached')
  const oversized = new Uint8Array(api.ORIGINAL_MES_LIMITS.sourceBytes + 1)
  Object.defineProperty(oversized, 'byteLength', {
    get() {
      touched++
      return 0
    },
  })
  unsupported(() => api.parseOriginalMes(oversized))
  assert.equal(touched, 0)
  for (const value of ['{1}{x}', new Uint16Array(8), {}, new Proxy(new Uint8Array(8), {})])
    unsupported(() => api.parseOriginalMes(value as Uint8Array))
})
module.exports = {}
