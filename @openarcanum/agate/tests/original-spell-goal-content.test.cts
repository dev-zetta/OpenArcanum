// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored table-shaped bytes, not copied retail goal tables.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/authority/OriginalSpellGoalContent')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalSpellGoalContent'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spell-goal-content.ts',
    },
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function fixture() {
  const friendly = Buffer.alloc(512),
    ordinary = Buffer.alloc(512)
  friendly.writeInt32LE(2, 0)
  friendly.writeInt32LE(-3, 4)
  friendly.writeUInt32LE(0x400001, 32)
  friendly.writeInt32LE(-1, 36)
  friendly.writeInt32LE(9, 40)
  friendly.writeInt32LE(-7, 44)
  friendly.writeUInt32LE(0x90000000, 48)
  friendly.writeInt32LE(-1, 52)
  friendly.writeUInt32LE(0x7000001b, 56)
  friendly.writeInt32LE(5, 60)
  // Row14 is source-preserved cleanup data, even when it is outside active rows.
  friendly.writeUInt32LE(0x400002, 480)
  ordinary.writeInt32LE(1, 0)
  const files = new Map<string, Uint8Array>([
    ['owned/friendly.bin', friendly],
    ['owned/ordinary.bin', ordinary],
  ])
  const document = {
    format: 'openarcanum-original-spell-goals',
    version: 1,
    profile: 'original-item-spell-goals-v1',
    sources: {
      friendly: { path: 'owned/friendly.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: hash(friendly) },
      ordinary: { path: 'owned/ordinary.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: hash(ordinary) },
    },
  }
  return {
    friendly,
    ordinary,
    files,
    document,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}
test('whole source tables retain all signed parameters, unsigned states and the cleanup row as immutable numeric data', async () => {
  const f = fixture(),
    content = await api.loadOriginalSpellGoalContent(f.document, f.reader)
  api.assertOriginalSpellGoalContent(content)
  const goal = content.goal(0x49)!
  assert.deepEqual(goal.header, [2, -3, 0, 0, 0, 0, 0, 0])
  assert.equal(goal.rows.length, 15)
  assert.deepEqual(goal.rows[0], {
    callback: 0x400001,
    params: [-1, 9],
    argument: -7,
    falseState: 0x90000000,
    falseDelay: -1,
    trueState: 0x7000001b,
    trueDelay: 5,
  })
  assert.equal(goal.rows[14].callback, 0x400002)
  assert.equal(content.goal(0x1b)?.header[0], 1)
  assert.equal(content.goal(0x1c), null)
  assert.equal(Object.isFrozen(goal.rows[0].params), true)
  assert.equal(Object.isFrozen(goal.header), true)
  f.friendly.fill(0)
  assert.equal(goal.rows[0].callback, 0x400001, 'supplier mutation cannot change captured numeric data')
  assert.equal(Object.hasOwn(content, 'execute'), false)
  assert.throws(() => content.goal(-1), /identity/)
})
test('an inactive row change changes complete content identity without changing an active row', async () => {
  const a = fixture(),
    b = fixture(),
    first = await api.loadOriginalSpellGoalContent(a.document, a.reader)
  b.friendly.writeInt32LE(71, 32 + 13 * 32 + 12)
  b.document.sources.friendly.sha256 = hash(b.friendly)
  const second = await api.loadOriginalSpellGoalContent(b.document, b.reader)
  assert.notEqual(second.identity, first.identity)
  assert.deepEqual(second.goal(0x49)?.rows[0], first.goal(0x49)?.rows[0])
})
test('goal capabilities reject copies before field reads and disposal revokes retained methods', async () => {
  const f = fixture(),
    content = await api.loadOriginalSpellGoalContent(f.document, f.reader),
    read = content.goal
  let calls = 0
  assert.throws(() => api.assertOriginalSpellGoalContent({ ...content }), /foreign/)
  assert.throws(
    () =>
      api.assertOriginalSpellGoalContent({
        get goal() {
          calls++
          throw Error('getter')
        },
      }),
    /foreign/,
  )
  content.dispose()
  content.dispose()
  assert.throws(() => api.assertOriginalSpellGoalContent(content), /disposed/)
  assert.throws(() => read(0x49), /disposed/)
  assert.equal(calls, 0)
})
test('source declarations detach before the first asynchronous byte read', async () => {
  const f = fixture(),
    expected = f.document.sources.ordinary.sha256
  let release!: () => void
  const pause = new Promise<void>(resolve => (release = resolve))
  const pending = api.loadOriginalSpellGoalContent(f.document, {
    async readBytes(name: string) {
      await pause
      return f.files.get(name)
    },
  })
  f.document.sources.ordinary.sha256 = '0'.repeat(64)
  f.document.sources.ordinary.path = 'changed.bin'
  release()
  const content = await pending
  assert.equal(content.sources[1].sha256, expected)
  assert.equal(content.goal(0x1b)?.header[0], 1)
})
test('exact supplier records and safe distinct paths reject before reading any bytes', async () => {
  const changes = [
    (d: any) => (d.sources.friendly.path = '../escape.bin'),
    (d: any) => (d.sources.friendly.sourceEntry = 'Arcanum.exe/unknown'),
    (d: any) => (d.sources.friendly.path = d.sources.ordinary.path),
    (d: any) => (d.extra = true),
    (d: any) =>
      Object.defineProperty(d.sources, 'friendly', {
        get() {
          throw Error('getter')
        },
        enumerable: true,
      }),
  ]
  let reads = 0
  for (const change of changes) {
    const f = fixture()
    change(f.document)
    await assert.rejects(
      api.loadOriginalSpellGoalContent(f.document, {
        async readBytes() {
          reads++
          return undefined
        },
      }),
    )
  }
  const f = fixture()
  await assert.rejects(
    api.loadOriginalSpellGoalContent(
      new Proxy(f.document, {
        getPrototypeOf() {
          reads++
          throw Error('trap')
        },
      }),
      f.reader,
    ),
  )
  assert.equal(reads, 0)
})
test('whole hash mismatches, unavailable tables and malformed numeric source rows reject', async () => {
  const mismatch = fixture()
  mismatch.friendly[511] = 1
  await assert.rejects(api.loadOriginalSpellGoalContent(mismatch.document, mismatch.reader), /hash/)
  const missing = fixture()
  missing.files.delete('owned/ordinary.bin')
  await assert.rejects(api.loadOriginalSpellGoalContent(missing.document, missing.reader), /bytes/)
  for (const edit of [
    (b: Buffer) => b.writeInt32LE(15, 0),
    (b: Buffer) => b.writeInt32LE(-1, 0),
    (b: Buffer) => b.writeUInt32LE(0x590000, 480),
  ]) {
    const f = fixture()
    edit(f.friendly)
    f.document.sources.friendly.sha256 = hash(f.friendly)
    await assert.rejects(api.loadOriginalSpellGoalContent(f.document, f.reader), /cleanup|callback/)
  }
})
test('byte admission uses intrinsic sizes and rejects shared or proxy storage', async () => {
  const f = fixture()
  let calls = 0
  const proxy = new Proxy(f.friendly, {
    get(_target, key) {
      if (key === 'then') return undefined
      calls++
      throw Error('trap')
    },
  })
  for (const input of [new Uint8Array(511), new Uint8Array(513), new Uint8Array(new SharedArrayBuffer(512)), proxy]) {
    await assert.rejects(
      api.loadOriginalSpellGoalContent(f.document, {
        async readBytes() {
          return input
        },
      }),
      /bytes/,
    )
  }
  assert.equal(calls, 0)
})
