// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalObjectDescription';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-object-description.ts',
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
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Buffer) => crypto.createHash('sha256').update(bytes).digest('hex')
function input() {
  const files = new Map<string, Buffer>([
    [
      'source/description.mes',
      Buffer.from('{1}{Known object}\n{2}{Unknown item}\n{3}{Unknown NPC}\n{4}{Known NPC}\n{29999}{Last system}'),
    ],
    ['source/gamedesc.mes', Buffer.from('{30000}{Module object}\n{30100}{Last module}')],
    ['source/gamekey.mes', Buffer.from('{7001}{Owned brass key}')],
  ])
  const file = (name: string) => ({
    path: `source/${name}.mes`,
    sourceEntry: `owned/mes/${name}.mes`,
    sha256: hash(files.get(`source/${name}.mes`)!),
  })
  const document: any = {
    format: 'openarcanum-original-object-descriptions',
    version: 1,
    profile: 'native-object-examine-v1',
    description: file('description'),
    gamedesc: file('gamedesc'),
    gamekey: file('gamekey'),
  }
  return {
    files,
    document,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}
async function fixture() {
  const f = input(),
    content = await api.loadOriginalObjectDescriptionContent(f.document, f.reader),
    object = {},
    pc = {},
    reads: number[] = []
  const fields = new Map<number, number>([
    [335, 2],
    [23, 1],
    [96, 4],
    [87, 0],
    [98, 2],
    [186, 7001],
    [240, 3],
  ])
  let met = false,
    meetings = 0,
    name: string | null = 'Owned player'
  const host = {
    editor: false,
    readInt(_object: unknown, field: number) {
      reads.push(field)
      if (!fields.has(field)) throw Error(`Missing field ${field}`)
      return fields.get(field)
    },
    playerName() {
      return name
    },
    sameObject(a: object, b: object) {
      return a === b
    },
    metBefore() {
      meetings++
      return met
    },
  }
  return {
    ...f,
    content,
    object,
    pc,
    fields,
    reads,
    host,
    setMet(value: boolean) {
      met = value
    },
    meetings: () => meetings,
    setName(value: string | null) {
      name = value
    },
    describe(observer: unknown = pc) {
      return api.describeOriginalObject(content, object, observer, host)
    },
  }
}
test('source catalog routes whole pinned system, module and key files and freezes detached identity', async () => {
  const f = await fixture()
  assert.equal(f.content.description(1), 'Known object')
  assert.equal(f.content.description(30000), 'Module object')
  assert.equal(f.content.key(7001), 'Owned brass key')
  assert.equal(f.content.maximumDescriptionId, 30100)
  f.document.description.sha256 = '0'.repeat(64)
  f.files.get('source/description.mes')!.fill(0)
  assert.equal(f.content.description(1), 'Known object')
  assert.equal(Object.isFrozen(f.content.sources[0]), true)
})
test('annotated unordered whole MES rows use the verified sorted maximum and routing without changing source bytes', async () => {
  const f = input()
  for (const [name, text] of [
    [
      'description',
      '{29709}{Highest system}Red Brick Wall\r\n// comment containing {braces}\r\n{2}{System two}{29700}{Later lower system} human annotation\r\n{1}{System one} final annotation',
    ],
    [
      'gamedesc',
      '{31000}{Highest module}Module annotation\n{30001}{Later lower module}{30000}{Module boundary}// comment {braces}\n',
    ],
    ['gamekey', '{12}{Key twelve}Key annotation\n{1}{Key one}'],
  ] as const) {
    const raw = Buffer.from(text)
    f.files.set(`source/${name}.mes`, raw)
    f.document[name].sha256 = hash(raw)
  }
  const originalHashes = [...f.files].map(([name, raw]) => [name, hash(raw)])
  const content = await api.loadOriginalObjectDescriptionContent(f.document, f.reader)
  assert.equal(content.maximumDescriptionId, 31000)
  assert.equal(content.description(29709), 'Highest system')
  assert.equal(content.description(29700), 'Later lower system')
  assert.equal(content.description(30000), 'Module boundary')
  assert.equal(content.description(30001), 'Later lower module')
  assert.equal(content.description(31000), 'Highest module')
  assert.equal(content.key(1), 'Key one')
  assert.equal(content.key(12), 'Key twelve')
  assert.deepEqual(
    [...f.files].map(([name, raw]) => [name, hash(raw)]),
    originalHashes,
    'catalog load never sorts or rewrites supplier bytes',
  )
  assert.equal(content.sources[0].sha256, f.document.description.sha256)
  f.document.gamedesc = null
  const systemOnly = await api.loadOriginalObjectDescriptionContent(f.document, f.reader)
  assert.equal(systemOnly.maximumDescriptionId, 29709, 'last physical row is not the native sorted last entry')
  assert.equal(systemOnly.description(30000), null)
})
test('Key chooses gamekey before item identification and never borrows a description row', async () => {
  const f = await fixture()
  f.fields.set(335, 11)
  assert.equal(f.describe(), 'Owned brass key')
  assert.deepEqual(f.reads, [335, 186])
  f.fields.set(186, 1)
  assert.equal(f.describe(), '')
})
test('all ordinary item types use unknown text until complexity or Identified admits the known text', async () => {
  const f = await fixture()
  for (const type of [5, 6, 7, 8, 9, 10, 12, 13, 14]) {
    f.fields.set(335, type)
    assert.equal(f.describe(), 'Unknown item')
  }
  f.fields.set(96, 0)
  f.reads.length = 0
  assert.equal(f.describe(), 'Known object')
  assert.deepEqual(f.reads, [335, 96, 23])
  f.fields.set(96, -10)
  assert.equal(f.describe(), 'Known object')
  f.fields.set(96, 1)
  f.fields.set(87, 1)
  assert.equal(f.describe(), 'Known object')
  f.fields.set(87, 2)
  assert.equal(f.describe(), 'Unknown item', 'unrelated Item flag is not Identified')
})
test('editor bypasses identification and PC uses its current player-name field, including null', async () => {
  const f = await fixture()
  f.fields.set(335, 5)
  f.host.editor = true
  assert.equal(f.describe(), 'Known object')
  assert.deepEqual(f.reads, [335, 23])
  f.fields.set(335, 15)
  f.reads.length = 0
  assert.equal(f.describe(), 'Owned player')
  assert.deepEqual(f.reads, [335])
  f.setName(null)
  assert.equal(f.describe(), '')
})
test('NPC selector uses real meeting memory only for a distinct nonnull observer and supports self', async () => {
  const f = await fixture()
  f.fields.set(335, 16)
  f.fields.set(23, 4)
  assert.equal(f.describe(null), 'Unknown NPC')
  assert.equal(f.meetings(), 0)
  assert.equal(f.describe(f.object), 'Known NPC')
  assert.equal(f.meetings(), 0)
  assert.equal(f.describe(), 'Unknown NPC')
  assert.equal(f.meetings(), 1)
  f.setMet(true)
  assert.equal(f.describe(), 'Known NPC')
  assert.equal(f.meetings(), 2)
})
test('missing or negative selected rows return empty, with no known-name fallback for unknown items', async () => {
  const f = await fixture()
  f.fields.set(335, 5)
  f.fields.set(98, 8888)
  assert.equal(f.describe(), '')
  f.fields.set(335, 2)
  f.fields.set(23, -1)
  assert.equal(f.describe(), '')
  f.fields.set(23, 30000)
  assert.equal(f.describe(), 'Module object')
})
test('optional absent module and key tables remain absent and cannot route high IDs through system text', async () => {
  const f = input()
  f.document.gamedesc = null
  f.document.gamekey = null
  const content = await api.loadOriginalObjectDescriptionContent(f.document, f.reader)
  assert.equal(content.description(30000), null)
  assert.equal(content.key(7001), null)
  assert.equal(content.maximumDescriptionId, 29999)
})
test('content rejects source hash, source alias, duplicate and malformed complete MES suppliers', async () => {
  const a = input()
  a.document.description.sha256 = '0'.repeat(64)
  await assert.rejects(api.loadOriginalObjectDescriptionContent(a.document, a.reader), /hash differs/)
  const b = input()
  b.document.gamekey.sourceEntry = 'mes/description.mes'
  await assert.rejects(api.loadOriginalObjectDescriptionContent(b.document, b.reader), /source file/)
  for (const raw of [
    '{1}{First}{1}{Second}',
    '{1}{Nested{bad}}',
    '{1}',
    '{1}{bad\0text}',
    '{1}{' + 'x'.repeat(2000) + '}',
    '{1}{First}annotation {2}{Second}',
    '{1}{First}annotation}broken',
    '{1}{First}bad\0annotation',
    '{1}{First}\nnew-line annotation',
    'leading annotation\n{1}{First}',
    '{1}{First}annotation\n{2}',
    '{1}{First}annotation\n{2}{bad',
    '{1}{First} //comment\nnew-line annotation',
  ]) {
    const f = input(),
      bytes = Buffer.from(raw)
    f.files.set('source/description.mes', bytes)
    f.document.description.sha256 = hash(bytes)
    await assert.rejects(api.loadOriginalObjectDescriptionContent(f.document, f.reader), /description/)
  }
})
test('description content cannot be forged or accessed through descriptor getters', async () => {
  const f = input()
  let gets = 0
  Object.defineProperty(f.document, 'description', {
    get() {
      gets++
      return null
    },
  })
  await assert.rejects(api.loadOriginalObjectDescriptionContent(f.document, f.reader), /descriptor data/)
  assert.equal(gets, 0)
  assert.throws(
    () =>
      api.describeOriginalObject(
        {
          description() {
            return 'forged'
          },
        },
        {},
        null,
        {},
      ),
    /foreign/,
  )
})
test('unavailable source fields, async meeting memory and oversized current PC names fail explicitly', async () => {
  const f = await fixture()
  f.fields.delete(23)
  assert.throws(() => f.describe(), /Missing field 23/)
  f.fields.set(335, 16)
  f.host.metBefore = (() => Promise.resolve(true)) as any
  assert.throws(() => f.describe(), /synchronous meeting/)
  f.fields.set(335, 15)
  f.setName('x'.repeat(2000))
  assert.throws(() => f.describe(), /buffer-sized PC/)
})
