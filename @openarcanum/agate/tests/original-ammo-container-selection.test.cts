// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/trade/OriginalAmmunition';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'container-ammunition-selector.ts',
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
type Row = { id: string; basic: number; location: number }
function fixture(rows: Row[], count = rows.length) {
  const calls: string[] = [],
    byId = new Map(rows.map(row => [row.id, row]))
  const host = {
    inventoryCount(id: string) {
      assert.equal(id, 'box')
      calls.push('count')
      return count
    },
    inventoryAt(id: string, index: number) {
      assert.equal(id, 'box')
      calls.push('entry' + index)
      return rows[index]!.id
    },
    inventoryLocation(id: string) {
      calls.push('location:' + id)
      return byId.get(id)!.location
    },
    basicPrototype(id: string) {
      calls.push('prototype:' + id)
      return byId.get(id)!.basic
    },
  }
  return { host, calls }
}
test('container ammunition prefers the first ordinary basic-prototype match over earlier hotkeys', () => {
  const f = fixture([
    { id: 'hotkey0', basic: 7038, location: 2000 },
    { id: 'serialized-id', basic: 7058, location: 0 },
    { id: 'hotkey9', basic: 7038, location: 2009 },
    { id: 'ordinary', basic: 7038, location: 42 },
    { id: 'unvisited', basic: 7038, location: 0 },
  ])
  assert.equal(api.findOriginalContainerAmmo(f.host, 'box', 0), 'ordinary')
  assert.deepEqual(f.calls, [
    'count',
    'entry0',
    'location:hotkey0',
    'prototype:hotkey0',
    'entry1',
    'location:serialized-id',
    'prototype:serialized-id',
    'entry2',
    'location:hotkey9',
    'prototype:hotkey9',
    'entry3',
    'location:ordinary',
    'prototype:ordinary',
  ])
})
test('container ammunition preserves the last hotkey fallback and exact four basic prototype selectors', () => {
  for (let type = 0; type < 4; type++) {
    const basic = 7038 + type,
      f = fixture([
        { id: 'first', basic, location: 2000 },
        { id: 'wrong', basic: basic + 20, location: 17 },
        { id: 'last', basic, location: 2009 },
      ])
    assert.equal(api.findOriginalContainerAmmo(f.host, 'box', type), 'last')
    assert.equal(f.calls.filter(call => call === 'count').length, 1)
  }
  for (const location of [-1, 999, 1000, 1008, 1999, 2010]) {
    const f = fixture([
      { id: 'ordinary', basic: 7038, location },
      { id: 'hotkey', basic: 7038, location: 2000 },
    ])
    assert.equal(api.findOriginalContainerAmmo(f.host, 'box', 0), 'ordinary')
    assert.equal(f.calls.includes('entry1'), false, 'flags0 does not exclude worn or other non-hotkey locations')
  }
})
test('container ammunition captures count once and does not invent entries or accept malformed native fields', () => {
  const rows = [
      { id: 'fallback', basic: 7038, location: 2001 },
      { id: 'wrong', basic: 0, location: 0 },
    ],
    f = fixture(rows)
  const entry = f.host.inventoryAt
  f.host.inventoryAt = (id, index) => {
    if (index === 0) rows.push({ id: 'later', basic: 7038, location: 0 })
    return entry(id, index)
  }
  assert.equal(api.findOriginalContainerAmmo(f.host, 'box', 0), 'fallback')
  assert.equal(f.calls.filter(call => call === 'count').length, 1)
  assert.equal(f.calls.includes('entry2'), false)
  for (const count of [0, -1]) {
    const empty = fixture([], count)
    assert.equal(api.findOriginalContainerAmmo(empty.host, 'box', 0), null)
    assert.deepEqual(empty.calls, ['count'])
  }
  const none = fixture([{ id: 'unrelated', basic: 7058, location: 0 }])
  assert.equal(api.findOriginalContainerAmmo(none.host, 'box', 0), null)
  const bad = fixture([{ id: 'bad', basic: 7038, location: 0.5 }])
  assert.throws(() => api.findOriginalContainerAmmo(bad.host, 'box', 0), /signed int32/)
  const invalid = fixture([])
  assert.throws(() => api.findOriginalContainerAmmo(invalid.host, 'box', 4), /ammunition type/)
  assert.deepEqual(invalid.calls, [])
})
