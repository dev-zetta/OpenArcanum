// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source text only. Retail skill labels remain private local content.
import type * as Services from '../dist-types/server/dialogue/OriginalDialogueServiceContent'
import type * as Capture from '../dist-types/server/authority/ContentIdentity'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: typeof Services, captureApi: typeof Capture
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * as api from './@openarcanum/agate/src/server/dialogue/OriginalDialogueServiceContent.ts'",
        "export * as captureApi from './@openarcanum/agate/src/server/authority/ContentIdentity.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-dialogue-service-content-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ api, captureApi } = compiled.exports)
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const rootPath = path.resolve(__dirname, '../../../local-tmp/owned-dialogue-service-content-data')
const names = () => Array.from({ length: 12 }, (_, id) => `Owned skill ${id}`)
const mes = (labels: readonly string[]) =>
  Buffer.from(labels.map((label, id) => `{${id}}{${label}}`).join('\n'), 'ascii')
function fixture(bytes: Buffer = mes(names())) {
  const calls: string[] = [],
    document: Services.OriginalDialogueServiceContentDocument = {
      format: 'openarcanum-original-dialogue-service-content',
      version: 1,
      profile: 'native-basic-skill-mes-v1',
      source: { sourceEntry: 'mes/skill.mes', path: 'source/mes/skill.mes', sha256: hash(bytes) },
    }
  const documents = new Map<string, unknown>([['rules/OriginalDialogueServiceContent.json', document]])
  const loader = {
    loadJsonFile: async (filename: string): Promise<unknown> => {
      const relative = path.relative(rootPath, filename)
      calls.push('json:' + relative)
      return documents.get(relative)
    },
    loadFile: async (filename: string): Promise<unknown> => {
      const relative = path.relative(rootPath, filename)
      calls.push('bytes:' + relative)
      return relative === 'source/mes/skill.mes' ? bytes : undefined
    },
  }
  const capture = captureApi.captureContentIdentity(loader, { dataPath: rootPath })
  return {
    bytes,
    document,
    documents,
    loader,
    capture,
    calls,
    load: () => api.loadOriginalDialogueServiceContent(capture, loader),
  }
}

test('absent service content remains optional and captures its missing declaration without reading raw assets', async () => {
  const f = fixture()
  f.documents.clear()
  assert.equal(await f.load(), null)
  assert.deepEqual(f.calls, ['json:rules/OriginalDialogueServiceContent.json'])
  assert.match(f.capture.finish('owned'), /^[a-f0-9]{64}$/)
})

test('service names retain exact source spelling in private immutable content after loader and caller changes', async () => {
  const f = fixture(),
    content = await f.load()
  assert.ok(content)
  assert.equal(api.readOriginalDialogueServiceBasicSkillName(content, 10), 'Owned skill 10')
  assert.deepEqual(Object.keys(content).sort(), ['identity', 'profile'])
  assert.equal(Object.isFrozen(content), true)
  f.bytes.fill(0)
  ;(f.document.source as { sha256: string }).sha256 = '0'.repeat(64)
  f.documents.clear()
  f.capture.finish('owned')
  assert.equal(api.readOriginalDialogueServiceBasicSkillName(content, 10), 'Owned skill 10')
  await assert.rejects(f.load(), /finalized|replaced/)
})

test('source edits need a matching captured hash and change both service and world content identity', async () => {
  const first = fixture(),
    a = await first.load()
  assert.ok(a)
  const initial = first.capture.finish('owned'),
    edited = names()
  edited[10] = 'Owned revised skill'
  const second = fixture(mes(edited)),
    b = await second.load()
  assert.ok(b)
  assert.notEqual(b.identity, a.identity)
  assert.notEqual(second.capture.finish('owned'), initial)
  assert.equal(api.readOriginalDialogueServiceBasicSkillName(b, 10), 'Owned revised skill')
  const stale = fixture(mes(edited))
  ;(stale.document.source as { sha256: string }).sha256 = hash(mes(names()))
  await assert.rejects(stale.load(), /hash changed/)
})

test('service labels reject forged owners and invalid skill indices without exposing the name table', async () => {
  const f = fixture(),
    content = await f.load()
  assert.ok(content)
  for (const id of [-1, 12, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER])
    assert.throws(() => api.readOriginalDialogueServiceBasicSkillName(content, id), /skill0\.\.11/)
  for (const forged of [
    { ...content },
    { profile: content.profile, identity: content.identity },
    Object.create(content),
  ])
    assert.throws(() => api.readOriginalDialogueServiceBasicSkillName(forged, 10), /foreign/)
})

test('malformed service declarations fail before any raw source read', async () => {
  const changes: ((value: any) => void)[] = [
    x => (x.extra = true),
    x => (x.version = 2),
    x => (x.profile = 'unreviewed'),
    x => (x.source.path = '../skill.mes'),
    x => (x.source.path = '/skill.mes'),
    x => (x.source.path = 'source\\skill.mes'),
    x => (x.source.sourceEntry = 'mes/other.mes'),
    x => (x.source.sha256 = 'bad'),
    x => (x.source.extra = true),
  ]
  for (const change of changes) {
    const f = fixture(),
      value = structuredClone(f.document)
    change(value)
    f.documents.set('rules/OriginalDialogueServiceContent.json', value)
    await assert.rejects(f.load(), /dialogue service content/)
    assert.equal(
      f.calls.some(call => call.startsWith('bytes:')),
      false,
    )
  }
})

test('required label coverage duplicate keys invalid text and bounded MES intake fail explicitly', async () => {
  const long = names()
  long[10] = 'x'.repeat(129)
  const missing = mes(names()).toString('ascii').replace('{10}{Owned skill 10}', '')
  const empty = names()
  empty[10] = ''
  const inputs = [
    Buffer.from(missing),
    Buffer.concat([mes(names()), Buffer.from('\n{0}{Duplicate}')]),
    mes(empty),
    mes(long),
    Buffer.concat([mes(names()), Buffer.from([0])]),
    Buffer.alloc(65537, 0x20),
    Buffer.from(Array.from({ length: 1025 }, (_, id) => `{${id}}{Owned ${id}}`).join('\n')),
  ]
  for (const bytes of inputs) {
    const f = fixture(bytes)
    await assert.rejects(f.load(), /MES|skill name|source must contain|bounded MES/)
  }
})

test('service loading requires the exact active capture and genuine byte source', async () => {
  const f = fixture()
  await assert.rejects(api.loadOriginalDialogueServiceContent({}, f.loader), /Foreign/)
  const missing = fixture()
  missing.loader.loadFile = async () => undefined
  await assert.rejects(missing.load(), /source bytes required/)
  const foreign = fixture()
  const other = { ...foreign.loader }
  await assert.rejects(api.loadOriginalDialogueServiceContent(foreign.capture, other), /Foreign/)
})
