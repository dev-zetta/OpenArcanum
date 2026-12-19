// SPDX-License-Identifier: GPL-3.0-or-later
// Owned structural fixtures only; no original game data or dialogue text.
import type * as Content from '../dist-types/server/dialogue/OriginalConversationContent'
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Race from '../src/server/dialogue/OriginalRaceReactions'
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: typeof Content, converter: typeof Converter, objects: typeof Objects, race: typeof Race
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * as api from './@openarcanum/agate/src/server/dialogue/OriginalConversationContent.ts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as race from './@openarcanum/agate/src/server/dialogue/OriginalRaceReactions.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-content-tests.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ api, converter, objects, race } = compiled.exports)
})
const guid = '11111111-2222-4333-8444-555555555555',
  npcPath = `Owned/Sector/0/0/Npc/${guid}.json`,
  digest = 'a'.repeat(64)
function objectId(kind: 'prototype' | 'blocked' | 'guid', value: number = 0): Objects.OriginalObjectId {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : 2)
  if (kind === 'prototype') bytes.writeUInt32LE(value, 8)
  if (kind === 'guid') {
    bytes.writeUInt32LE(0x11111111, 8)
    bytes.writeUInt16LE(0x2222, 12)
    bytes.writeUInt16LE(0x4333, 14)
    Buffer.from('8444555555555555', 'hex').copy(bytes, 16)
  }
  return objects.decodeOriginalObjectId(bytes)
}
function record(typeId: 15 | 16, storage: 'prototype' | 'mobile'): Objects.OriginalObjectRecord {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    prototype = typeId === 15 ? 16086 : 17256,
    fields: Record<string, Objects.OriginalFieldValue> = {}
  if (storage === 'prototype') {
    for (const section of schema.sections)
      for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
    fields.DESCRIPTION = typeId === 15 ? 200 : 400
    if (typeId === 15)
      fields.PC_PLAYER_NAME = {
        kind: 'string',
        text: 'Owned Player',
        bytes: Buffer.from('Owned Player').toString('hex'),
      }
  } else fields.LOCATION = { kind: 'int64', low: 1, high: 2 }
  const sections = schema.sections.map(section => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field, index) => {
      if (Object.hasOwn(fields, field.name)) mask[index >>> 5] = (mask[index >>> 5] | (2 ** (index & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const input: Objects.OriginalObjectRecord = {
    format: 'openarcanum-original-object',
    version: 119,
    storage,
    sourceEntry: `owned/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    type: schema.name,
    typeId,
    prototype,
    prototypeId: objectId(storage === 'prototype' ? 'blocked' : 'prototype', prototype),
    serializedId: objectId(storage === 'prototype' ? 'prototype' : 'guid', prototype),
    fieldCount: storage === 'prototype' ? null : Object.keys(fields).length,
    sections,
    fields,
    fieldSpans: {},
  }
  return objects.parseOriginalObject(objects.encodeOriginalObject(input), { storage, sourceEntry: input.sourceEntry })
}
function fixture() {
  const pc = record(15, 'prototype'),
    npc = record(16, 'mobile'),
    prototype = record(16, 'prototype')
  const registry: Converter.OriginalSocialRegistryEntry[] = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: pc.serializedId,
    },
    {
      sourcePath: npcPath,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 17256,
      role: 'source',
      originalId: npc.serializedId,
    },
  ]
  const social = converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-social-v1',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: pc, prototype: pc },
      { sourcePath: npcPath, mapId: 'Owned', record: npc, prototype },
    ],
    aiPackets: { sourceEntry: 'owned/ai.mes', bytes: Buffer.from('{0}{0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0}') },
    effectRules: { sourceEntry: 'owned/effect.mes', bytes: Buffer.from('{0}{}') },
  })
  const document: Content.OriginalConversationContentDocument = {
    format: 'openarcanum-original-conversations',
    version: 1,
    sourceProfile: 'owned-module-v1',
    social: social.descriptor,
    text: 'rules/Text.json',
    names: 'rules/Names.json',
    areas: 'rules/Areas.json',
    programs: [
      {
        scriptId: 'arcanum:1644',
        path: 'rules/dialogues/01644.json',
        sourceProfile: 'owned-dlg-v1',
        sourceSha256: digest,
      },
      {
        scriptId: 'arcanum:2102',
        path: 'rules/dialogues/02102.json',
        sourceProfile: 'owned-override-v1',
        sourceSha256: 'b'.repeat(64),
      },
    ],
    targets: [{ id: npcPath, label: 'Owned NPC', scriptId: 'arcanum:1644' }],
  }
  const data = new Map<string, unknown>([
    [
      document.text,
      { format: 'openarcanum-original-dialogue-text', version: 1, sourceProfile: 'owned-text-v1', mes: [] },
    ],
    [
      document.names,
      {
        format: 'openarcanum-original-name-catalog',
        version: 1,
        sourceProfile: 'owned-names-v1',
        sources: [
          { archive: 'owned/input.zip', sourceEntry: 'mes/description.mes', sourceSha256: digest, byteLength: 100 },
        ],
        rows: [
          {
            field: 'DESCRIPTION',
            id: 400,
            text: 'Owned NPC Name',
            sourceEntry: 'mes/description.mes',
            sourceSha256: digest,
          },
        ],
        pcPlayerName: {
          sourcePath: '16086.json',
          field: 'PC_PLAYER_NAME',
          value: pc.fields.PC_PLAYER_NAME,
          source: social.catalog.actors.find(actor => actor.type === 'Pc')!.source,
          policy: 'Source metadata; accepted authority player name takes precedence.',
        },
        selectionEvidence: { function: 'description_get0x4D4210', rule: 'Explicit original MES routing.' },
      },
    ],
    [
      document.areas,
      {
        format: 'openarcanum-original-areas',
        version: 1,
        sourceProfile: 'owned-areas-v1',
        gamearea: { sourceEntry: 'mes/gamearea.mes', sha256: digest, entries: [{ id: 0, location: [0, 0] }] },
        maplist: {
          sourceEntry: 'rules/maplist.mes',
          sha256: digest,
          entries: [{ id: 5000, areaId: 0, startMap: false }],
        },
        sectors: [],
      },
    ],
  ])
  for (const entry of document.programs)
    data.set(entry.path, {
      format: 'openarcanum-original-dialogue',
      version: 1,
      id: Number(entry.scriptId.slice(8)),
      sourceEntry: `owned/${entry.scriptId.slice(8)}.dlg`,
      sourceProfile: entry.sourceProfile,
      sha256: entry.sourceSha256,
      records: [
        {
          kind: 'npc',
          id: 1,
          iq: 0,
          text: 'Owned greeting',
          femaleText: '',
          speechIdText: '',
          target: 0,
          effects: '',
          source: { offset: 0, line: 1, column: 1 },
        },
        {
          kind: 'pc',
          id: 2,
          iq: 1,
          gender: null,
          text: 'Owned reply',
          conditions: '',
          target: 0,
          effects: '',
          source: { offset: 50, line: 2, column: 1 },
        },
      ],
    })
  const calls: string[] = [],
    world = registry.map(({ originalId, ...row }) => row)
  const reader: Content.OriginalConversationContentReader = {
    world,
    readBytes: async assetPath => {
      calls.push(assetPath)
      return assetPath === social.descriptor.catalog ? social.bytes : undefined
    },
    readJson: async assetPath => {
      calls.push(assetPath)
      return structuredClone(data.get(assetPath))
    },
  }
  return { document, data, reader, social, calls, world }
}
const code =
  (value: Content.OriginalConversationContentError['code']) =>
  (error: unknown): boolean =>
    error instanceof api.OriginalConversationContentError && error.code === value

test('owned modules without an original-conversation opt-in do not read assets', async () => {
  const f = fixture()
  assert.equal(await api.loadOriginalConversationContent(undefined, f.reader), null)
  assert.equal(await api.loadOriginalConversationContent(null, f.reader), null)
  assert.deepEqual(f.calls, [])
})

test('loads captured real-shaped assets with independent source identities and exact NPC names', async () => {
  const f = fixture(),
    result = await api.loadOriginalConversationContent(f.document, f.reader)
  assert.equal(result.sourceProfile, 'owned-module-v1')
  assert.equal(result.catalog.sourceProfile, 'owned-social-v1')
  assert.equal(result.programs.get('arcanum:1644')!.sourceProfile, 'owned-dlg-v1')
  assert.equal(result.programs.get('arcanum:2102')!.sourceProfile, 'owned-override-v1')
  assert.equal(result.names.npcName(npcPath), 'Owned NPC Name')
  assert.equal(
    result.names.document.pcPlayerName.value && (result.names.document.pcPlayerName.value as { text: string }).text,
    'Owned Player',
  )
  assert.equal(result.areas.areaOfObject(5000, [2, 1]).areaId, 0)
  assert.deepEqual(
    [...f.calls].sort(),
    [
      f.document.social.catalog,
      f.document.text,
      f.document.names,
      f.document.areas,
      ...f.document.programs.map(row => row.path),
    ].sort(),
  )
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.definitions) && Object.isFrozen(result.names.document))
  assert.equal((result.programs as unknown as { set?: unknown }).set, undefined)
})

test('compiled program, names and definitions are detached from callback/caller objects', async () => {
  const f = fixture(),
    result = await api.loadOriginalConversationContent(f.document, {
      ...f.reader,
      readJson: async assetPath => f.data.get(assetPath),
    })
  ;(f.document.targets[0] as { label: string }).label = 'Changed label'
  ;(f.data.get(f.document.names) as any).rows[0].text = 'Changed name'
  ;(f.data.get(f.document.programs[0].path) as any).records[0].text = 'Changed dialogue'
  assert.equal(result.definitions[0].label, 'Owned NPC')
  assert.equal(result.names.npcName(npcPath), 'Owned NPC Name')
  assert.equal((result.programs.get('arcanum:1644')!.records[0].text as { text: string }).text, 'Owned greeting')
})

function ownedRaceTable(): Race.OriginalRaceReactionsDocument {
  const raw = Buffer.alloc(352),
    adjustments = Array.from({ length: 11 }, (_, npc) =>
      Array.from({ length: 8 }, (_, pc) => {
        const value = npc * 8 + pc
        raw.writeInt32LE(value, (npc * 8 + pc) * 4)
        return value
      }),
    )
  return {
    format: 'openarcanum-original-race-reactions',
    version: 1,
    sourceProfile: 'owned-race-v1',
    source: {
      executableSha256: digest,
      virtualAddress: '00500000',
      byteLength: 352,
      sha256: createHash('sha256').update(raw).digest('hex'),
    },
    adjustments,
  }
}
test('an explicit race table is loaded with the module and supplies immutable NPC/PC ordered adjustments', async () => {
  const f = fixture(),
    document = { ...f.document, raceReactions: 'rules/RaceReactions.json' }
  f.data.set(document.raceReactions, ownedRaceTable())
  const loaded = await api.loadOriginalConversationContent(document, f.reader)
  assert.ok(loaded.raceReactions)
  assert.equal(race.originalRaceReactionAdjustment(loaded.raceReactions, 8, 3), 67)
  assert.equal(f.calls.filter(path => path === document.raceReactions).length, 1)
})
test('declared race data cannot silently disappear or fail source verification', async () => {
  const f = fixture(),
    document = { ...f.document, raceReactions: 'rules/RaceReactions.json' }
  await assert.rejects(api.loadOriginalConversationContent(document, f.reader), code('MISSING_ORIGINAL_CONTENT'))
  const data = ownedRaceTable()
  ;(data.adjustments[0] as number[])[0] = 1
  f.data.set(document.raceReactions, data)
  await assert.rejects(api.loadOriginalConversationContent(document, f.reader), /table bytes differ/)
})
test('invalid or aliased race paths fail before any content supplier is used', async () => {
  for (const raceReactions of ['../race.json', 'rules/../race.json', 'rules/Text.json', null]) {
    const f = fixture()
    await assert.rejects(
      api.loadOriginalConversationContent({ ...f.document, raceReactions }, f.reader),
      code('INVALID_ORIGINAL_CONVERSATIONS'),
    )
    assert.deepEqual(f.calls, [])
  }
})

test('rejects ambiguous descriptor paths, unknown keys and noncanonical script identities before reading', async () => {
  const mutations: ((value: any) => void)[] = [
    x => (x.extra = true),
    x => (x.text = '../Text.json'),
    x => (x.names = x.text),
    x => (x.programs[0].scriptId = '01644'),
    x => (x.programs[0].scriptId = 'arcanum:01644'),
    x => (x.programs[1].path = x.programs[0].path),
    x => (x.programs[1].scriptId = x.programs[0].scriptId),
    x => delete x.programs[0].sourceSha256,
    x => (x.targets[0].scriptId = 'arcanum:999'),
    x => x.targets.push(x.targets[0]),
    x => (x.targets[0].id = '/outside/Npc.json'),
  ]
  for (const mutate of mutations) {
    const f = fixture(),
      document = structuredClone(f.document)
    mutate(document)
    await assert.rejects(
      api.loadOriginalConversationContent(document, f.reader),
      code('INVALID_ORIGINAL_CONVERSATIONS'),
    )
    assert.deepEqual(f.calls, [])
  }
})

test('missing bytes or JSON, social hash drift and incomplete loaded world are explicit failures', async () => {
  for (const target of ['bytes', 'text', 'names', 'areas', 'program'] as const) {
    const f = fixture(),
      missing =
        target === 'program'
          ? f.document.programs[0].path
          : target === 'bytes'
            ? f.document.social.catalog
            : f.document[target]
    await assert.rejects(
      api.loadOriginalConversationContent(f.document, {
        ...f.reader,
        readBytes: async assetPath => (assetPath === missing ? undefined : f.reader.readBytes(assetPath)),
        readJson: async assetPath => (assetPath === missing ? undefined : f.reader.readJson(assetPath)),
      }),
      code('MISSING_ORIGINAL_CONTENT'),
    )
  }
  const f = fixture(),
    corrupted = Buffer.from(f.social.bytes)
  corrupted[10] ^= 1
  await assert.rejects(
    api.loadOriginalConversationContent(f.document, { ...f.reader, readBytes: async () => corrupted }),
    /declared source identity/i,
  )
  await assert.rejects(
    api.loadOriginalConversationContent(f.document, { ...f.reader, world: f.world.slice(0, 1) }),
    /world registry/,
  )
})

test('program source identity is pinned before compilation and unsupported source operations retain diagnostics', async () => {
  for (const field of ['id', 'sourceProfile', 'sha256']) {
    const f = fixture(),
      doc = f.data.get(f.document.programs[0].path) as any
    doc[field] = field === 'id' ? 3 : 'wrong'
    await assert.rejects(
      api.loadOriginalConversationContent(f.document, f.reader),
      code('INCOMPATIBLE_ORIGINAL_CONTENT'),
    )
  }
  const f = fixture(),
    doc = f.data.get(f.document.programs[0].path) as any
  doc.records[1].conditions = 'ZZ 1'
  await assert.rejects(
    api.loadOriginalConversationContent(f.document, f.reader),
    (error: any) =>
      error.code === 'UNSUPPORTED_TOKEN' && error.diagnostic.recordId === 2 && error.diagnostic.source.line === 2,
  )
})

test('names require matching original MES routing, actor source metadata and an exact target DESCRIPTION', async () => {
  const mutations: ((value: any) => void)[] = [
    x => (x.rows[0].sourceSha256 = 'b'.repeat(64)),
    x => (x.rows[0].id = 30001),
    x => x.rows.push(x.rows[0]),
    x => (x.pcPlayerName.value.text = 'Invented player'),
    x => (x.pcPlayerName.source.sourceSha256 = 'b'.repeat(64)),
    x => (x.rows = []),
  ]
  for (const mutate of mutations) {
    const f = fixture(),
      document = structuredClone(f.data.get(f.document.names))
    mutate(document)
    f.data.set(f.document.names, document)
    await assert.rejects(
      api.loadOriginalConversationContent(f.document, f.reader),
      api.OriginalConversationContentError,
    )
  }
  const f = fixture(),
    document = structuredClone(f.document) as any
  document.targets[0].id = '16086.json'
  await assert.rejects(api.loadOriginalConversationContent(document, f.reader), code('INCOMPATIBLE_ORIGINAL_CONTENT'))
})

test('rejects cyclic, executable and overly nested JSON without executing its accessors', async () => {
  const f = fixture(),
    cyclic: any = {}
  cyclic.self = cyclic
  await assert.rejects(api.loadOriginalConversationContent(cyclic, f.reader), code('INVALID_ORIGINAL_CONVERSATIONS'))
  let invoked = false
  const accessor = { ...f.document }
  Object.defineProperty(accessor, 'format', {
    get() {
      invoked = true
      return f.document.format
    },
  })
  await assert.rejects(api.loadOriginalConversationContent(accessor, f.reader), code('INVALID_ORIGINAL_CONVERSATIONS'))
  assert.equal(invoked, false)
  let nested: unknown = null
  for (let i = 0; i <= api.ORIGINAL_CONVERSATION_CONTENT_LIMITS.jsonDepth; i++) nested = { value: nested }
  await assert.rejects(api.loadOriginalConversationContent(nested, f.reader), code('INVALID_ORIGINAL_CONVERSATIONS'))
})
