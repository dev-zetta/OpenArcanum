// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const owned =
  require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
let api: typeof import('../dist-types/server/authority/OriginalItemSpellContent')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalItemSpellContent'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-item-spell-content.ts',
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
  const spells = owned.ownedItemSpell150Source(),
    names = owned.ownedItemSpell150Names(),
    files = new Map<string, Uint8Array>([
      ['source/SpellList.mes', spells],
      ['source/MagicTech.mes', names],
    ])
  const document = {
    format: 'openarcanum-original-item-spells',
    version: 1,
    profile: 'original-item-spell-150-v1',
    sources: {
      spellList: { path: 'source/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(spells) },
      componentNames: { path: 'source/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
    },
  }
  return {
    spells,
    names,
    files,
    document,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}
test('genuine byte-backed selected definitions retain both complete suppliers and expose no world grant', async () => {
  const f = fixture(),
    content = await api.loadOriginalItemSpellContent(f.document, f.reader)
  api.assertOriginalItemSpellContent(content)
  assert.equal(content.definition(150)?.effects[0].minimum, 20)
  assert.equal(content.definition(149), null)
  assert.equal(content.sources.length, 2)
  assert.equal(content.sources[0].sha256, hash(f.spells))
  assert.equal(Object.hasOwn(content, 'cast'), false)
  assert.equal(Object.hasOwn(content, 'actor'), false)
  assert.equal(Object.isFrozen(content), true)
  assert.equal(Object.isFrozen(content.sources), true)
  assert.throws(() => content.definition(-1), /identity/)
})
test('the armor impact reader skips use-only spells and reports a reached unsupported impact row', async () => {
  const f = fixture()
  const unsupported = Buffer.from(
    '\r\n{6000}{AoE: Tgt_None}\r\n{6001}{Cost: 0}\r\n{6003}{ItemTriggers: Parent_Hit}\r\n',
  )
  const bytes = Buffer.concat([f.spells, unsupported])
  f.files.set(f.document.sources.spellList.path, bytes)
  f.document.sources.spellList.sha256 = hash(bytes)
  const content = await api.loadOriginalItemSpellContent(f.document, f.reader)
  assert.equal(api.readOriginalArmorHitSpell(content, 150), null)
  assert.throws(() => api.readOriginalArmorHitSpell(content, 100), /armor impact spell 100 at row 6000/)
  assert.throws(() => api.readOriginalArmorHitSpell(content, 10000), /identity/)
  content.dispose()
  assert.throws(() => api.readOriginalArmorHitSpell(content, 150), /disposed/)
})
test('copies and foreign objects do not inherit the private content identity and disposal revokes retained methods', async () => {
  const f = fixture(),
    content = await api.loadOriginalItemSpellContent(f.document, f.reader),
    read = content.definition
  assert.throws(() => api.assertOriginalItemSpellContent({ ...content }), /foreign/)
  let calls = 0
  assert.throws(
    () =>
      api.assertOriginalItemSpellContent({
        get definition() {
          calls++
          throw Error('getter')
        },
      }),
    /foreign/,
  )
  content.dispose()
  content.dispose()
  assert.throws(() => api.assertOriginalItemSpellContent(content), /disposed/)
  assert.throws(() => read(150), /disposed/)
  assert.equal(calls, 0)
})
test('a changed complete supplier changes identity even when selected spell behavior is unchanged', async () => {
  const a = fixture(),
    first = await api.loadOriginalItemSpellContent(a.document, a.reader),
    b = fixture()
  const changed = Buffer.concat([Buffer.from('owned annotation\r\n'), b.spells])
  b.files.set(b.document.sources.spellList.path, changed)
  b.document.sources.spellList.sha256 = hash(changed)
  const second = await api.loadOriginalItemSpellContent(b.document, b.reader)
  assert.notEqual(second.identity, first.identity)
  assert.equal(second.definition(150)?.effects[0].minimum, 20)
})
test('source declarations are detached before asynchronous reads and source buffers are detached after capture', async () => {
  const f = fixture(),
    seen: string[] = []
  const pending = api.loadOriginalItemSpellContent(f.document, {
    async readBytes(name) {
      seen.push(name)
      return f.files.get(name)
    },
  })
  f.document.sources.componentNames.path = 'wrong'
  f.document.sources.componentNames.sha256 = '0'.repeat(64)
  const content = await pending
  f.spells.fill(0)
  f.names.fill(0)
  assert.deepEqual(seen, ['source/SpellList.mes', 'source/MagicTech.mes'])
  assert.equal(content.definition(150)?.effects[1].runtimeId, 902)
})
test('hash mismatch, missing sources and logical supplier substitution reject before admission', async () => {
  const f = fixture()
  f.spells[0] = f.spells[0]! ^ 1
  await assert.rejects(api.loadOriginalItemSpellContent(f.document, f.reader), /hash/)
  const missing = fixture()
  missing.files.delete(missing.document.sources.componentNames.path)
  await assert.rejects(api.loadOriginalItemSpellContent(missing.document, missing.reader), /supplier/)
  const wrong = fixture()
  wrong.document.sources.componentNames.sourceEntry = 'rules/SpellList.mes'
  await assert.rejects(api.loadOriginalItemSpellContent(wrong.document, wrong.reader), /logical supplier/)
})
test('unsupported source grammar cannot acquire a valid content capability from matching hashes', async () => {
  const f = fixture(),
    changed = owned.ownedItemSpell150Source(new Map([[10505, '[Begin], ItemTriggers: Item_Used, Type: Heal, Dmg: 21']]))
  f.files.set(f.document.sources.spellList.path, changed)
  f.document.sources.spellList.sha256 = hash(changed)
  await assert.rejects(api.loadOriginalItemSpellContent(f.document, f.reader), {
    code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL_150',
  })
})
test('unsafe paths, source aliases, descriptor accessors and proxies reject before reading supplier bytes', async () => {
  let calls = 0
  for (const mutate of [
    (d: any) => (d.sources.spellList.path = '../escape'),
    (d: any) => (d.sources.componentNames.path = d.sources.spellList.path),
    (d: any) =>
      Object.defineProperty(d.sources, 'componentNames', {
        get() {
          calls++
          throw Error('getter')
        },
      }),
  ]) {
    const f = fixture()
    mutate(f.document)
    await assert.rejects(
      api.loadOriginalItemSpellContent(f.document, {
        async readBytes() {
          calls++
          return undefined
        },
      }),
    )
  }
  const f = fixture(),
    proxy = new Proxy(f.document, {
      getPrototypeOf() {
        calls++
        throw Error('trap')
      },
    })
  await assert.rejects(api.loadOriginalItemSpellContent(proxy, f.reader))
  assert.equal(calls, 0)
})
test('oversized, shared and proxy byte suppliers reject without consulting overridable byte-length properties', async () => {
  const f = fixture(),
    large = new Uint8Array(4194305),
    shared = new Uint8Array(new SharedArrayBuffer(f.spells.length))
  shared.set(f.spells)
  let calls = 0
  // Promise resolution may inspect `then` before the reader resolves. Byte
  // guards must reject the proxy without consulting any byte-storage hooks.
  const proxy = new Proxy(f.spells, {
    get(_target, key) {
      if (key === 'then') return undefined
      calls++
      throw Error('trap')
    },
  })
  for (const bytes of [large, shared, proxy])
    await assert.rejects(
      api.loadOriginalItemSpellContent(f.document, {
        async readBytes() {
          return bytes
        },
      }),
    )
  assert.equal(calls, 0)
})
test('missing fifth spell header excludes all native AI categories while present opaque text stays undecided', async () => {
  const f = fixture(),
    content = await api.loadOriginalItemSpellContent(f.document, f.reader)
  assert.equal(api.originalItemSpellHasNoAiCategories(content, 150), false)
  for (const id of [0, 79, 80, 139, 140, 172, 222])
    assert.equal(api.originalItemSpellHasNoAiCategories(content, id), true)
  f.spells.fill(0)
  assert.equal(api.originalItemSpellHasNoAiCategories(content, 172), true)
  content.dispose()
})
test('adding even an empty AI record changes its source identity and prevents the absent-record exclusion', async () => {
  const a = fixture(),
    first = await api.loadOriginalItemSpellContent(a.document, a.reader),
    b = fixture()
  const changed = Buffer.concat([b.spells, Buffer.from('\r\n{11604}{}\r\n')])
  b.files.set(b.document.sources.spellList.path, changed)
  b.document.sources.spellList.sha256 = hash(changed)
  const second = await api.loadOriginalItemSpellContent(b.document, b.reader)
  assert.equal(api.originalItemSpellHasNoAiCategories(first, 172), true)
  assert.equal(api.originalItemSpellHasNoAiCategories(second, 172), false)
  assert.notEqual(second.identity, first.identity)
  assert.equal(second.definition(150)?.effects[0].minimum, 20)
  first.dispose()
  second.dispose()
})
test('AI exclusion cannot read copied disposed or foreign content or coerce a spell identity', async () => {
  const f = fixture(),
    content = await api.loadOriginalItemSpellContent(f.document, f.reader)
  let calls = 0
  const proxy = new Proxy(content, {
    get() {
      calls++
      throw Error('foreign read')
    },
    getPrototypeOf() {
      calls++
      throw Error('foreign prototype')
    },
  })
  for (const candidate of [{}, Object.create(content), { ...content }, proxy])
    assert.throws(() => api.originalItemSpellHasNoAiCategories(candidate as any, 172), /foreign/)
  const id = {
    valueOf() {
      calls++
      throw Error('coercion')
    },
  }
  for (const invalid of [-1, 223, 1.5, NaN, id])
    assert.throws(() => api.originalItemSpellHasNoAiCategories(content, invalid as any), /identity/)
  content.dispose()
  assert.throws(() => api.originalItemSpellHasNoAiCategories(content, 172), /disposed/)
  assert.equal(calls, 0)
})
