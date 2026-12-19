// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric42B090 oracles only; genuine Native writes require the retail scene.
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
        contents: "export {originalAttackCleanup} from './@openarcanum/agate/src/server/combat/OriginalAttackCleanup'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'cleanup-test.ts',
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
function fixture() {
  const trace: unknown[][] = [],
    o: any = { modes: [0, 0], flags: [0, 0], id: 'actor', slot: 1, type: 16, aid: 0x2a0e2020, concealed: 0 }
  const take = (values: number[]) => (values.length > 1 ? values.shift()! : values[0]!)
  const host = {
    guard: (body: () => unknown) => body(),
    processingMode() {
      const value = take(o.modes)
      trace.push(['mode', value])
      return value
    },
    legacyNetworkFlags() {
      const value = take(o.flags)
      trace.push(['network', value])
      return value
    },
    sourceId() {
      trace.push(['source'])
      return o.id
    },
    slotFlags() {
      trace.push(['slot', o.slot])
      return o.slot
    },
    intField(id: string, field: number) {
      assert.equal(id, 'actor')
      trace.push(['field', field])
      return field === 1 ? o.aid : o.type
    },
    concealed(id: string) {
      assert.equal(id, 'actor')
      trace.push(['concealed'])
      return o.concealed
    },
    setCurrentAid(id: string, word: number) {
      assert.equal(id, 'actor')
      trace.push(['word', word])
      o.afterWord?.()
    },
    setScreenOffset(id: string, x: number, y: number) {
      assert.equal(id, 'actor')
      trace.push(['offset', x, y])
      o.afterOffset?.()
    },
    sendLegacyUpdate(id: string, word: number) {
      trace.push(['send', id, word])
    },
    assertionFailed(address: string, line: number, expression: string) {
      trace.push(['assert', address, line, expression])
    },
  }
  return { host, o, trace, run: () => api.originalAttackCleanup(host) }
}
test('cleanup processing mode bypass is lazy before network source slot and field reads', () => {
  const f = fixture()
  f.o.modes = [1]
  assert.equal(f.run(), 1)
  assert.deepEqual(f.trace, [['mode', 1]])
})
test('cleanup original client-only network bypass rereads flags and never reads the actor', () => {
  const f = fixture()
  f.o.flags = [1, 0]
  assert.equal(f.run(), 1)
  assert.deepEqual(f.trace, [
    ['mode', 0],
    ['network', 1],
    ['network', 0],
  ])
})
test('cleanup NULL assertion retains slot and second processing read but never reads object fields', () => {
  const f = fixture()
  f.o.id = null
  assert.equal(f.run(), 0)
  assert.deepEqual(f.trace, [
    ['mode', 0],
    ['network', 0],
    ['source'],
    ['assert', '0042B090', 0x1f84, 'obj != OBJ_HANDLE_NULL'],
    ['slot', 1],
    ['mode', 0],
  ])
})
test('cleanup slot8000 and changing processing mode stop before current-AID reads', () => {
  const marked = fixture()
  marked.o.slot = 0x8000
  assert.equal(marked.run(), 0)
  assert.equal(marked.trace.filter(r => r[0] === 'mode').length, 1)
  assert.equal(
    marked.trace.some(r => r[0] === 'field'),
    false,
  )
  const changed = fixture()
  changed.o.modes = [0, 1]
  assert.equal(changed.run(), 0)
  assert.equal(
    changed.trace.some(r => r[0] === 'field'),
    false,
  )
})
test('cleanup standing frame0 installs word before offset for changed and equal words', () => {
  for (const [aid, expected] of [
    [0x2a0e2020, 0x2a082020],
    [0x2a082020, 0x2a082020],
    [0x2a102020, 0x2a102020],
  ]) {
    const f = fixture()
    f.o.aid = aid
    assert.equal(f.run(), 1)
    assert.deepEqual(f.trace, [
      ['mode', 0],
      ['network', 0],
      ['source'],
      ['slot', 1],
      ['mode', 0],
      ['field', 0x14f],
      ['field', 1],
      ['concealed'],
      ['word', expected],
      ['offset', 0, 0],
      ['network', 0],
    ])
  }
})
test('cleanup concealed standing uses animation5 while retaining weapon rotation palette and source fields', () => {
  const f = fixture()
  f.o.concealed = 1
  assert.equal(f.run(), 1)
  assert.deepEqual(
    f.trace.filter(r => r[0] === 'word'),
    [['word', 0x2a082160]],
  )
})
test('cleanup non-critter still reads current art and legacy report without changing word or offset', () => {
  const f = fixture()
  f.o.type = 3
  f.o.flags = [3, 3, 3, 3]
  assert.equal(f.run(), 1)
  assert.equal(
    f.trace.some(r => r[0] === 'concealed' || r[0] === 'word' || r[0] === 'offset'),
    false,
  )
  assert.deepEqual(f.trace.slice(-3), [
    ['network', 3],
    ['network', 3],
    ['send', 'actor', 0x2a0e2020],
  ])
})
test('cleanup frame0 preserves the original distinct art-type masks without any frame metadata query', () => {
  const pairs = [
    [0x0fffffff, 0x0fffffff],
    [0x1fffffff, 0x1fffffff],
    [0x5fffffff, 0x5fff00ff],
    [0x6fffffff, 0x6fffffff],
    [0x8fffffff, 0x8fff00ff],
    [0x9fffffff, 0x9ff80fff],
    [0xbfffffff, 0xbffff801],
    [0xefffffff, 0xeff80fff],
    [0xffffffff, 0xfff83fff],
  ]
  for (const [aid, expected] of pairs) {
    const f = fixture()
    f.o.aid = aid
    assert.equal(f.run(), 1)
    assert.deepEqual(
      f.trace.filter(r => r[0] === 'word'),
      [['word', expected]],
    )
  }
})
test('cleanup network flags are reread after both setters before any legacy report', () => {
  const f = fixture()
  f.o.flags = [0, 3, 3]
  f.o.afterOffset = () => f.trace.push(['offset-done'])
  assert.equal(f.run(), 1)
  assert.deepEqual(f.trace.slice(-4), [['offset-done'], ['network', 3], ['network', 3], ['send', 'actor', 0x2a082020]])
})
test('cleanup setter fault propagates before subsequent offset and network providers', () => {
  const f = fixture(),
    marker = new Error('word effect fault')
  f.o.afterWord = () => {
    throw marker
  }
  assert.throws(f.run, (error: unknown) => error === marker)
  assert.equal(
    f.trace.some(r => r[0] === 'offset' || r[0] === 'send'),
    false,
  )
  assert.equal(f.trace.filter(r => r[0] === 'network').length, 1)
})
