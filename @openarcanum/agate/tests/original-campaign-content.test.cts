// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored source-format data. No retail payloads or dialogue.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { hash, sourceCatalog } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * from './@openarcanum/agate/src/server/dialogue/OriginalCampaignContent.ts'",
        "export * from './@openarcanum/agate/src/server/authority/OriginalCalendar.ts'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as social from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression.ts'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts'",
        "export {prepareOwnWrites} from './@openarcanum/agate/src/server/authority/InventoryOwnership.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-original-campaign-content.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const words = (tier: number, alignment = 0) => [tier, alignment, ...Array(21).fill(-1)].join(' ')
async function fixture(difficulty: 0 | 1 | 2 = 1) {
  const source = sourceCatalog(api),
    files = new Map<string, Buffer>(),
    byteReads: string[] = [],
    jsonReads: string[] = []
  const put = (name: string, input: unknown) => {
    const bytes = Buffer.isBuffer(input) ? Buffer.from(input) : Buffer.from(JSON.stringify(input))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const calendarSource = put('source/calendar.mes', Buffer.from('{4}{1885}{5}{15}'))
  const calendar = await api.loadOriginalCalendar(
    {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: calendarSource,
    },
    { readBytes: async (name: string) => files.get(name) },
  )
  files.set('source/catalog.json', Buffer.from(source.prepared.bytes))
  const socialModule = put('source/social-module.json', {
    ...source.prepared.descriptor,
    catalog: 'source/catalog.json',
  })
  const mes = (entry: string, text: string) => ({ sourceEntry: entry, ...put(`source/${entry}`, Buffer.from(text)) })
  const descriptor: any = {
    format: 'openarcanum-original-campaign',
    version: 1,
    profile: 'source-arcanum-neutral-pc-campaign-v1',
    statePolicy: 'world-module-shared-v1',
    difficulty,
    calendarIdentity: calendar.identity,
    socialModule,
    sources: {
      quests: mes(
        'rules/gamequest.mes',
        `// {9999}{This comment is not a quest}\n{0001}{${words(1)}}\n{1001}{${words(3, 12)}}\n{1160}{${words(5)}}\n{1999}{${words(7, -2)}}\n`,
      ),
      questExperience: mes('rules/xp_quest.mes', '{1}{101}\n{3}{1103}\n{5}{1700}\n'),
      areas: mes(
        'mes/gamearea.mes',
        '{0}{1, 2, 0, 0 /Owned Origin/Owned description.}\n{1}{5, 8, 0, 0 /Owned Valley/Owned description./Radius:3}\n',
      ),
      story: mes('mes/storystate.mes', '{0}{Owned initial state}\n{1}{Owned next state}\n'),
      rumors: ['m2m', 'm2f', 'f2f', 'f2m', 'm2m_dumb'].map((name, index) =>
        mes(
          `mes/game_rd_npc_${name}.mes`,
          index === 0 || index === 4
            ? '{20020}{Owned log entry}\n{43400}{Owned distant log entry}\n{20021}{Owned reply}\n'
            : '{20020}{Owned log entry}\n{20021}{Owned reply}\n',
        ),
      ),
    },
  }
  const reader: any = {
    world: source.world,
    calendar,
    difficulty,
    readBytes: async (name: string) => {
      byteReads.push(name)
      return files.get(name)
    },
    readJson: async (name: string) => {
      jsonReads.push(name)
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString('utf8')) : undefined
    },
  }
  const replace = (ref: { path: string; sha256: string }, text: string) => {
    const bytes = Buffer.from(text)
    files.set(ref.path, bytes)
    ref.sha256 = hash(bytes)
  }
  const editCatalog = (edit: (catalog: any) => void) => {
    const value = JSON.parse(files.get('source/catalog.json')!.toString('utf8'))
    edit(value)
    const bytes = Buffer.from(JSON.stringify(value))
    files.set('source/catalog.json', bytes)
    const moduleValue = JSON.parse(files.get(descriptor.socialModule.path)!.toString('utf8'))
    moduleValue.sha256 = hash(bytes)
    replace(descriptor.socialModule, JSON.stringify(moduleValue))
  }
  return {
    descriptor,
    reader,
    files,
    byteReads,
    jsonReads,
    replace,
    editCatalog,
    load: () => api.loadOriginalCampaignContent(descriptor, reader),
  }
}
function cell(actor: any, field: string, slot: number, value: number) {
  const entry = actor.fields[field].entries.find((row: any) => row.slot === slot)
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value >>> 0)
  entry.bytes = bytes.toString('hex')
  entry.value = entry.bytes
}

test('absent declaration does not require source, calendar or original PC services', async () => {
  const reader = {
    readBytes() {
      throw new Error('unexpected read')
    },
    readJson() {
      throw new Error('unexpected read')
    },
  }
  assert.equal(await api.loadOriginalCampaignContent(undefined, reader), null)
  assert.equal(await api.loadOriginalCampaignContent(null, reader), null)
})
test('full source intake derives all1000 quest definitions with native tier1 defaults and exact explicit PC campaign cells', async () => {
  const f = await fixture(),
    content = await f.load(),
    second = await f.load()
  assert.equal(content.contentIdentity, second.contentIdentity)
  assert.equal(content.statePolicy, 'world-module-shared-v1')
  assert.equal(content.storyState, 0)
  assert.equal(content.difficulty, 1)
  assert.deepEqual(content.players, [{ id: '0', alignment: 0, skills: Array(12).fill(0) }])
  assert.equal(content.quests.length, 1000)
  assert.deepEqual(content.quests[0], { id: 1000, experience: 101, alignmentAdjustment: 0 })
  assert.deepEqual(content.quests[1], { id: 1001, experience: 1103, alignmentAdjustment: 12 })
  assert.deepEqual(content.quests[160], { id: 1160, experience: 1700, alignmentAdjustment: 0 })
  assert.deepEqual(
    content.quests[999],
    { id: 1999, experience: 0, alignmentAdjustment: -2 },
    'missing XP tier returns native0',
  )
  assert.deepEqual(content.rumorIds, [1001, 2170])
  assert.deepEqual(content.areas, [
    { id: 0, flags: 0 },
    { id: 1, flags: 0 },
  ])
  assert.deepEqual(new Set(f.jsonReads), new Set(['source/social-module.json', 'source/catalog.json']))
  for (const object of [
    content,
    content.players,
    content.players[0],
    content.players[0].skills,
    content.quests[160],
    content.rumorIds,
    content.areas,
  ])
    assert.equal(Object.isFrozen(object), true)
  f.descriptor.sources.quests.sha256 = '0'.repeat(64)
  f.files.get('source/rules/gamequest.mes')!.fill(0)
  assert.equal(
    content.quests[160].experience,
    1700,
    'returned definition never borrows reader buffers or descriptor objects',
  )
})
test('source difficulty adjustment uses native easy half-add and hard quarter-subtract with integer truncation', async () => {
  const easy = await (await fixture(0)).load(),
    normal = await (await fixture(1)).load(),
    hard = await (await fixture(2)).load()
  assert.deepEqual(
    [easy.quests[160].experience, normal.quests[160].experience, hard.quests[160].experience],
    [2550, 1700, 1275],
  )
  assert.deepEqual([easy.quests[0].experience, hard.quests[0].experience], [151, 76])
  assert.equal(new Set([easy.contentIdentity, normal.contentIdentity, hard.contentIdentity]).size, 3)
})
test('explicit packed skill words and source alignment remain source values rather than fresh zero assumptions', async () => {
  const f = await fixture()
  f.editCatalog(catalog => {
    cell(catalog.actors[0], 'CRITTER_BASIC_SKILL_IDX', 10, 0x49)
    cell(catalog.actors[0], 'CRITTER_STAT_BASE_IDX', 19, 17)
  })
  const content = await f.load()
  assert.equal(content.players[0].skills[10], 0x49)
  assert.equal(content.players[0].alignment, 17)
})
test('source input identity includes harmless MES bytes, exact catalog and original calendar origin provenance', async () => {
  const f = await fixture(),
    before = await f.load()
  f.replace(
    f.descriptor.sources.quests,
    f.files.get(f.descriptor.sources.quests.path)!.toString() + '// Owned byte change\n',
  )
  const changed = await f.load()
  assert.notEqual(changed.contentIdentity, before.contentIdentity)
  assert.deepEqual(changed.quests, before.quests)
  f.editCatalog(catalog => {
    cell(catalog.actors[0], 'CRITTER_BASIC_SKILL_IDX', 9, 1)
  })
  const skill = await f.load()
  assert.notEqual(skill.contentIdentity, changed.contentIdentity)
  assert.equal(skill.players[0].skills[9], 1)
})
test('fresh-world asynchronous registration order cannot alter campaign content identity', async () => {
  const f = await fixture(),
    sourcePath = `Owned/Sector/1/1/Scenery/static-${'a'.repeat(64)}.json`
  const worldRow = { sourcePath, mapId: 'Owned', type: 'Scenery', prototype: 1000, role: 'source' }
  f.editCatalog(catalog => {
    catalog.registry.push({ ...worldRow, originalId: { kind: 'null', raw: '0'.repeat(48) } })
  })
  f.reader.world.push({ ...worldRow })
  const first = await f.load(),
    second = await f.load()
  assert.equal(first.contentIdentity, second.contentIdentity)
  f.reader.world.reverse()
  f.reader.world[0] = {
    role: worldRow.role,
    prototype: worldRow.prototype,
    type: worldRow.type,
    mapId: worldRow.mapId,
    sourcePath,
  }
  const reordered = await f.load()
  assert.equal(reordered.contentIdentity, first.contentIdentity)
  assert.deepEqual(reordered, first)
})
test('unsafe or ambiguous module declarations reject before source IO', async () => {
  for (const kind of [
    'extra',
    'version',
    'profile',
    'policy',
    'difficulty',
    'calendar',
    'path',
    'absolute',
    'backslash',
    'space',
    'hash',
    'source-entry',
    'source-extra',
    'rumor-order',
    'rumor-missing',
  ]) {
    const f = await fixture(),
      d = f.descriptor
    if (kind === 'extra') d.grant = 1700
    if (kind === 'version') d.version = 2
    if (kind === 'profile') d.profile = 'arbitrary-pc'
    if (kind === 'policy') d.statePolicy = 'process-global'
    if (kind === 'difficulty') d.difficulty = 3
    if (kind === 'calendar') d.calendarIdentity = 'A'.repeat(64)
    if (kind === 'path') d.socialModule.path = '../module.json'
    if (kind === 'absolute') d.socialModule.path = '/module.json'
    if (kind === 'backslash') d.socialModule.path = 'source\\module.json'
    if (kind === 'space') d.socialModule.path = ' source/module.json'
    if (kind === 'hash') d.socialModule.sha256 = 'A'.repeat(64)
    if (kind === 'source-entry') d.sources.quests.sourceEntry = 'module-template/gamequest.mes'
    if (kind === 'source-extra') d.sources.quests.verified = true
    if (kind === 'rumor-order') d.sources.rumors.reverse()
    if (kind === 'rumor-missing') d.sources.rumors.pop()
    await assert.rejects(f.load(), /module declaration/, kind)
    assert.deepEqual(f.byteReads, [], kind)
  }
})
test('actual captured calendar and authoritative difficulty are mandatory, not matching-looking JSON', async () => {
  for (const kind of ['cloned-calendar', 'changed-calendar', 'difficulty']) {
    const f = await fixture()
    if (kind === 'cloned-calendar') f.reader.calendar = structuredClone(f.reader.calendar)
    if (kind === 'changed-calendar') f.descriptor.calendarIdentity = '0'.repeat(64)
    if (kind === 'difficulty') f.reader.difficulty = 2
    await assert.rejects(f.load(), /calendar|difficulty/, kind)
    assert.deepEqual(f.byteReads, [], kind)
  }
})
test('exact source registry prevents omitted, duplicated or remapped controlled actors', async () => {
  for (const kind of ['omitted', 'duplicate', 'map', 'prototype', 'role']) {
    const f = await fixture()
    if (kind === 'omitted') f.reader.world = []
    if (kind === 'duplicate') f.reader.world.push({ ...f.reader.world[0] })
    if (kind === 'map') f.reader.world[0].mapId = 'Other'
    if (kind === 'prototype') f.reader.world[0].prototype = 16087
    if (kind === 'role') f.reader.world[0].role = 'source'
    await assert.rejects(f.load(), /world|source registry/, kind)
  }
})
test('personal record null allocations and all twelve explicit skill slots are required, with absence distinct from zero', async () => {
  for (const kind of ['quest', 'rumor', 'skills-null', 'skill-missing']) {
    const f = await fixture()
    f.editCatalog(catalog => {
      const actor = catalog.actors[0]
      if (kind === 'quest' || kind === 'rumor') {
        const field = kind === 'quest' ? 'PC_QUEST_IDX' : 'PC_RUMOR_IDX'
        actor.fields[field] = {
          kind: 'sparse-array',
          elementSize: kind === 'quest' ? 16 : 8,
          serializedBitsetId: 0,
          mask: [],
          entries: [],
        }
        actor.fieldOrigins[field].presence = 1
      }
      if (kind === 'skills-null') {
        actor.fields.CRITTER_BASIC_SKILL_IDX = null
        actor.fieldOrigins.CRITTER_BASIC_SKILL_IDX.presence = 0
      }
      if (kind === 'skill-missing') {
        actor.fields.CRITTER_BASIC_SKILL_IDX.entries.pop()
        actor.fields.CRITTER_BASIC_SKILL_IDX.mask[0] &= ~(1 << 11)
      }
    })
    await assert.rejects(f.load(), /campaign|skills/, kind)
  }
})
test('XP profile rejects background, lifecycle/spell state, altered effect64 operations or hooks', async () => {
  for (const kind of ['background', 'critter', 'critter2', 'spell', 'pcflags', 'effect', 'cause', 'script']) {
    const f = await fixture()
    f.editCatalog(catalog => {
      const actor = catalog.actors[0]
      if (kind === 'background') actor.fields.PC_BACKGROUND = 51
      if (kind === 'critter') actor.fields.CRITTER_FLAGS = 1
      if (kind === 'critter2') actor.fields.CRITTER_FLAGS2 = 1
      if (kind === 'spell') actor.fields.SPELL_FLAGS = 1
      if (kind === 'pcflags') actor.fields.PC_FLAGS = 1
      if (kind === 'effect') {
        const row = catalog.effectRules.rows[0]
        row.text = 'Owned XP modifier'
        row.textSha256 = hash(row.text)
      }
      if (kind === 'cause') cell(actor, 'CRITTER_EFFECT_CAUSE_IDX', 0, 1)
      if (kind === 'script') {
        actor.fields.SCRIPTS_IDX = {
          kind: 'sparse-array',
          elementSize: 12,
          serializedBitsetId: 0,
          mask: [],
          entries: [],
        }
        actor.fieldOrigins.SCRIPTS_IDX.presence = 1
      }
    })
    await assert.rejects(f.load(), /source|profile|effect|campaign/, kind)
  }
})
test('changed, missing, oversized source buffers and divergent JSON capture reject without accepting hash-only metadata', async () => {
  for (const kind of ['changed', 'missing', 'empty', 'large', 'json']) {
    const f = await fixture(),
      ref = f.descriptor.sources.quests
    if (kind === 'changed') f.files.get(ref.path)![0] ^= 1
    if (kind === 'missing') f.files.delete(ref.path)
    if (kind === 'empty') f.files.set(ref.path, Buffer.alloc(0))
    if (kind === 'large') f.files.set(ref.path, Buffer.alloc(4 * 1024 * 1024 + 1))
    if (kind === 'json') f.reader.readJson = async () => ({ forged: true })
    await assert.rejects(f.load(), /source|JSON capture/, kind)
  }
})
test('MES parser rejects malformed, duplicate and comment-smuggled rows rather than extracting plausible records', async () => {
  for (const text of [
    '',
    '{1000}',
    '{1000}{bad',
    '{1000}{{nested}}',
    '{1000}{ok}stray',
    `{1000}{${words(1)}}{1000}{${words(2)}}`,
    `//{1000}{${words(1)}}\n`,
    `{x}{${words(1)}}`,
  ]) {
    const f = await fixture()
    f.replace(f.descriptor.sources.quests, text)
    await assert.rejects(f.load(), /source|MES|quest/, text)
  }
})
test('complete quest rows and bounded integer rewards reject incomplete definitions, bad tiers and overflow', async () => {
  for (const text of [
    '{1000}{1 0}',
    `{1000}{${words(-1)}}`,
    `{1000}{${words(1)} 0}`,
    `{1000}{${words(1).replace('1', '1.5')}}`,
    `{1000}{${words(1, 0x80000000)}}`,
  ]) {
    const f = await fixture()
    f.replace(f.descriptor.sources.quests, text)
    await assert.rejects(f.load(), /quest/, text)
  }
  for (const text of ['{1}{-1}', '{1}{2147483648}', '{1}{1.5}', '{0}{9}', '{1}{1}{1}{2}']) {
    const f = await fixture()
    f.replace(f.descriptor.sources.questExperience, text)
    await assert.rejects(f.load(), /experience/, text)
  }
  const f = await fixture(0)
  f.replace(f.descriptor.sources.questExperience, '{1}{2147483647}')
  await assert.rejects(f.load(), /overflowing/)
})
test('area ordinal/ID and story initial row admission avoid guessed known flags or initial state', async () => {
  for (const text of [
    '{1}{1,2,0,0 /Owned/Description}',
    '{0}{1,2,0,0 /Owned/Description}{2}{1,2,0,0 /Owned/Description}',
    '{0}{Owned incomplete}',
    '{1}{1,2,0,0 /Owned/Description}{0}{1,2,0,0 /Owned/Description}',
  ]) {
    const f = await fixture()
    f.replace(f.descriptor.sources.areas, text)
    await assert.rejects(f.load(), /area/, text)
  }
  const f = await fixture()
  f.replace(f.descriptor.sources.story, '{1}{Owned state}')
  await assert.rejects(f.load(), /initial story/)
})
test('rumor identity comes from logbook20*ID, with matching normal/dumb definitions and bounded response blocks', async () => {
  for (const kind of ['missing-dumb', 'unknown-response', 'low-id', 'high-id', 'reply-only']) {
    const f = await fixture(),
      r = f.descriptor.sources.rumors
    if (kind === 'missing-dumb') f.replace(r[4], '{20020}{Owned log}')
    if (kind === 'unknown-response') f.replace(r[1], '{20020}{Owned log}{43421}{Unknown reply}')
    if (kind === 'low-id') {
      f.replace(r[0], '{19980}{Owned log}')
      f.replace(r[4], '{19980}{Owned log}')
    }
    if (kind === 'high-id') {
      f.replace(r[0], '{60000}{Owned log}')
      f.replace(r[4], '{60000}{Owned log}')
    }
    if (kind === 'reply-only') f.replace(r[0], '{20021}{Owned reply}')
    await assert.rejects(f.load(), /rumor/, kind)
  }
})
test('descriptor and independent world registry are captured before asynchronous source reads', async () => {
  const f = await fixture(),
    original = f.reader.readBytes,
    expected = await f.load()
  let release!: () => void
  const waiting = new Promise<void>(resolve => {
    release = resolve
  })
  let first = true
  f.reader.readBytes = async (name: string) => {
    if (first) {
      first = false
      await waiting
    }
    return original(name)
  }
  const loading = f.load()
  f.descriptor.sources.quests.path = 'changed.mes'
  f.descriptor.difficulty = 2
  f.reader.world[0].mapId = 'Changed'
  release()
  const content = await loading
  assert.equal(content.contentIdentity, expected.contentIdentity)
})
test('a reused borrowed reader buffer cannot alter already captured MES bytes while later files are loaded', async () => {
  const f = await fixture(),
    expected = await f.load(),
    original = f.reader.readBytes
  let borrowed: Buffer | undefined
  f.reader.readBytes = async (name: string) => {
    if (borrowed) borrowed.fill(0)
    const value = await original(name)
    if (!value) return undefined
    borrowed = Buffer.from(value)
    return borrowed
  }
  const content = await f.load()
  assert.equal(content.contentIdentity, expected.contentIdentity)
  assert.equal(content.quests[160].experience, 1700)
})
test('reviewed effective skills mask only invested points and cap against the current correct governing primary stat', async () => {
  const content = await (await fixture()).load(),
    stats = Array(8).fill(8)
  assert.equal(api.originalCampaignBasicSkill(content, '0', 10, content.players[0].skills[10], stats), 0)
  assert.equal(
    api.originalCampaignBasicSkill(content, '0', 10, 0xc0, stats),
    0,
    'training bits alone grant no skill points',
  )
  assert.equal(api.originalCampaignBasicSkill(content, '0', 10, 0x43, stats), 7)
  stats[4] = 12
  assert.equal(api.originalCampaignBasicSkill(content, '0', 10, 0x43, stats), 12)
  stats[4] = 20
  assert.equal(api.originalCampaignBasicSkill(content, '0', 10, 0xffffffff, stats), 20)
  stats[1] = 5
  assert.equal(
    api.originalCampaignBasicSkill(content, '0', 0, 5, stats),
    3,
    'Bow usesDexterity, notHealing Intelligence',
  )
  stats[5] = 9
  assert.equal(api.originalCampaignBasicSkill(content, '0', 6, 5, stats), 11, 'Prowling usesPerception')
  stats[6] = 6
  assert.equal(api.originalCampaignBasicSkill(content, '0', 9, 5, stats), 7, 'Haggle usesWillpower')
  stats[7] = 18
  assert.equal(api.originalCampaignBasicSkill(content, '0', 11, 5, stats), 20, 'Persuasion usesCharisma')
  const caps = [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20]
  for (let stat = 1; stat <= 20; stat++) {
    stats[4] = stat
    assert.equal(api.originalCampaignBasicSkill(content, '0', 10, 63, stats), caps[stat - 1])
  }
})
test('skill arithmetic refuses forged content, unknown actors, missing stats and out-of-profile extraordinary values', async () => {
  const content = await (await fixture()).load(),
    stats = Array(8).fill(8)
  assert.throws(() => api.originalCampaignBasicSkill(structuredClone(content), '0', 10, 0, stats), /uncaptured/)
  assert.throws(() => api.originalCampaignBasicSkill(content, 'other', 10, 0, stats), /profile/)
  for (const [skill, word, attributes] of [
    [-1, 0, stats],
    [12, 0, stats],
    [10, -1, stats],
    [10, 0x100000000, stats],
    [10, 0.5, stats],
    [10, 0, stats.slice(1)],
    [10, 0, [0, ...stats.slice(1)]],
    [10, 0, [21, ...stats.slice(1)]],
  ])
    assert.throws(() => api.originalCampaignBasicSkill(content, '0', skill, word, attributes), /arguments/)
})

// Source-format XP rows enter the real progression + ScriptEngine candidate.
// The object host is owned; this proves no retail encounter or life admission.
async function experienceFixture(difficulty: 0 | 1 | 2 = 1, fatePoints = 0) {
  const source = await fixture(difficulty)
  source.replace(source.descriptor.sources.questExperience, '{1}{101}\n{3}{1103}\n{5}{1700}\n{8}{601}\n{9}{0}\n')
  if (fatePoints !== 0)
    source.editCatalog((catalog: any) =>
      cell(
        catalog.actors.find((actor: any) => actor.type === 'Pc'),
        'CRITTER_STAT_BASE_IDX',
        20,
        fatePoints,
      ),
    )
  const content = await source.load(),
    actor = {
      id: '0',
      sourcePath: '16086.json',
      base: { type: 'Pc', prototype: 16086 },
      critter: { progressionSupported: true },
    },
    attributes = {
      strength: 8,
      dexterity: 8,
      constitution: 8,
      beauty: 8,
      intelligence: 8,
      perception: 8,
      willpower: 8,
      charisma: 8,
    },
    progression = new api.Progression(actor, {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
    })
  let completed: readonly number[] = []
  progression.bindQuests(new Map())
  progression.bindOriginalQuests({ 1001: content.quests[1].experience }, () => completed)
  progression.bindOriginalDialogueRewards(content)
  const engine = new api.Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
        progression.finalizeDraft(draft),
      emitPresentation() {},
    },
    resolver: { contentIdentity: content.contentIdentity, resolve: () => undefined },
  })
  return {
    source,
    content,
    actor,
    progression,
    engine,
    attributes,
    get completed() {
      return completed
    },
    set completed(value: readonly number[]) {
      completed = value
    },
  }
}

test('standalone XP binds complete captured source rows with native difficulty and no clone or literal fallback', async t => {
  const variants = await Promise.all([experienceFixture(0), experienceFixture(1), experienceFixture(2)])
  for (const f of variants) t.after(() => f.engine.dispose())
  const rewards = variants.map(f => api.originalCampaignExperienceRewards(f.content))
  assert.deepEqual(
    rewards.map(rows => [rows[1], rows[5], rows[8], rows[9]]),
    [
      [151, 2550, 901, 0],
      [101, 1700, 601, 0],
      [76, 1275, 451, 0],
    ],
  )
  assert.equal(rewards[1][2], undefined, 'a missing XP MES row stays missing, rather than becoming a literal amount')
  assert.equal(Object.isFrozen(rewards[1]), true)
  assert.equal(Reflect.set(rewards[1], '8', 999999), false)
  for (const value of [structuredClone(variants[1].content), { ...variants[1].content }, {}])
    assert.throws(() => api.originalCampaignExperienceRewards(value), /uncaptured original experience source/)
  const f = variants[1]
  f.source.files.get(f.source.descriptor.sources.questExperience.path)!.fill(0)
  assert.equal(
    api.originalCampaignExperienceRewards(f.content)[8],
    601,
    'completed source read owns immutable numeric rewards',
  )
  assert.throws(() => f.progression.bindOriginalDialogueRewards(f.content), /progression/i)
})
test('native combat credit uses the captured module difficulty and stays separate from quest reward IDs', async t => {
  for (const [difficulty, award] of [
    [0, 10],
    [1, 7],
    [2, 6],
  ] as const) {
    const f = await experienceFixture(difficulty)
    t.after(() => f.engine.dispose())
    assert.equal(api.originalCampaignCombatExperience(f.content, 7), award)
    const restored = f.progression.expected(
      [],
      [{ kind: 'original-combat-experience', targetId: 'Owned/defender.json', credit: 7 }],
    )
    assert.equal(restored.experiencePoints, award)
    for (const credit of [0, -1, 0.5, NaN, 0x80000000])
      assert.throws(() => api.originalCampaignCombatExperience(f.content, credit))
    assert.throws(() => api.originalCampaignCombatExperience(structuredClone(f.content), 7), /captured/)
  }
})
test('combat experience replays in purchase order and rejects malformed receipts', async t => {
  const f = await experienceFixture()
  t.after(() => f.engine.dispose())
  const history = [
    { kind: 'original-combat-experience', targetId: 'Owned/defender.json', credit: 2099 },
    { kind: 'attribute', statId: 'strength' },
    { kind: 'original-experience', experienceId: 8 },
    { kind: 'original-combat-experience', targetId: 'Owned/defender.json', credit: 5000 },
  ]
  const state = f.progression.expected([], history)
  assert.deepEqual(
    [state.experiencePoints, state.level, state.unspentPoints, state.attributes.strength],
    [7700, 4, 7, 9],
  )
  for (const event of [
    { kind: 'original-combat-experience', targetId: '', credit: 7 },
    { kind: 'original-combat-experience', targetId: 'bad\nidentity', credit: 7 },
    { kind: 'original-combat-experience', targetId: 'Owned/defender.json', credit: 0 },
    { kind: 'original-combat-experience', targetId: 'Owned/defender.json', credit: 7, amount: 999 },
  ])
    assert.throws(() => f.progression.expected([], [event]))
  assert.equal(f.progression.checkpointState().experiencePoints, 0, 'detached replay cannot award live XP')
})

test('repeated standalone XP rows share one candidate while zero and missing rows are native no-ops', async t => {
  const f = await experienceFixture()
  t.after(() => f.engine.dispose())
  const before = f.progression.checkpointState(),
    views: readonly number[][] = [],
    observed = views as number[][]
  const prepared = f.engine.prepareDraft(
    (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      for (const id of [5, 2, 9, 5, 1]) {
        f.progression.stageOriginalExperience(draft, id)
        const state = f.progression.stateForDraft(draft)
        observed.push([state.experiencePoints, state.level, state.unspentPoints, state.history.length])
      }
    },
  )
  assert.deepEqual(views, [
    [1700, 1, 5, 1],
    [1700, 1, 5, 1],
    [1700, 1, 5, 1],
    [3400, 2, 6, 2],
    [3501, 2, 6, 3],
  ])
  assert.deepEqual(f.progression.checkpointState(), before)
  prepared.commit()
  assert.deepEqual(f.progression.state.history, [
    { kind: 'original-experience', experienceId: 5 },
    { kind: 'original-experience', experienceId: 5 },
    { kind: 'original-experience', experienceId: 1 },
  ])
  assert.equal(f.progression.view().experiencePoints, 3501)
  prepared.rollback()
  assert.deepEqual(f.progression.checkpointState(), before)
  const history = f.progression.state.history
  f.engine
    .prepareDraft((draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      f.progression.stageOriginalExperience(draft, 2)
      f.progression.stageOriginalExperience(draft, 9)
    })
    .commit()
  assert.equal(f.progression.state.history === history, true, 'zero awards do not write or consume history events')
})

test('standalone XP and original quest receipts keep action order through purchases and fresh-host checkpoints', async t => {
  const f = await experienceFixture(),
    fresh = await experienceFixture()
  t.after(() => f.engine.dispose())
  t.after(() => fresh.engine.dispose())
  f.engine
    .prepareDraft((draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      const before = f.completed
      draft.enlist({
        apply() {
          f.completed = [1001]
        },
        rollback() {
          f.completed = before
        },
      })
      f.progression.stageOriginalExperience(draft, 3)
      f.progression.stageOriginalQuestAwards(draft, [1001], [1001])
      f.progression.stageOriginalExperience(draft, 5)
    })
    .commit()
  assert.equal(f.progression.view().experiencePoints, 3906)
  api.prepareOwnWrites(f.progression.purchaseWrites('strength')).apply()
  f.engine
    .prepareDraft((draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
      f.progression.stageOriginalExperience(draft, 1),
    )
    .commit()
  const saved = f.progression.checkpointState()
  assert.deepEqual(saved.history, [
    { kind: 'original-experience', experienceId: 3 },
    { kind: 'original-quest', questId: 1001 },
    { kind: 'original-experience', experienceId: 5 },
    { kind: 'attribute', statId: 'strength' },
    { kind: 'original-experience', experienceId: 1 },
  ])
  assert.deepEqual(
    [saved.experiencePoints, saved.level, saved.unspentPoints, saved.attributes.strength],
    [4007, 2, 5, 9],
  )
  assert.deepEqual(fresh.progression.checkpointCandidate(saved, [], [], [1001]), saved)
  api.prepareOwnWrites(fresh.progression.checkpointWrites(saved, [], [], [1001])).apply()
  fresh.completed = [1001]
  assert.deepEqual(fresh.progression.checkpointState(), saved)
  for (const corrupted of [
    { ...saved, experiencePoints: saved.experiencePoints + 1 },
    { ...saved, history: [...saved.history, { kind: 'original-experience', experienceId: 2 }] },
    { ...saved, history: [...saved.history, { kind: 'original-experience', experienceId: 9 }] },
    { ...saved, history: [{ kind: 'original-experience', experienceId: '3' }, ...saved.history.slice(1)] },
  ])
    assert.throws(() => fresh.progression.checkpointCandidate(corrupted, [], [], [1001]), /progression/i)
})

test('late source XP faults poison the shared draft and rewind exact history RNG and quest participants', async t => {
  const f = await experienceFixture()
  t.after(() => f.engine.dispose())
  const before = f.progression.checkpointState(),
    history = f.progression.state.history,
    script = f.engine.snapshot()
  const prepared = f.engine.prepareDraft(
    (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      draft.random(1, 100)
      f.progression.stageOriginalExperience(draft, 5)
      draft.enlist({
        apply() {
          throw new Error('late XP participant failed')
        },
        rollback() {},
      })
    },
  )
  assert.throws(() => prepared.commit(), /late XP participant failed/)
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.equal(f.progression.state.history === history, true)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
        draft.random(1, 100)
        f.progression.stageOriginalExperience(draft, 1)
        try {
          f.progression.stageOriginalExperience(draft, -1)
        } catch {
          /* genuine guard poisons the complete transaction */
        }
      }),
    /progression/i,
  )
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.deepEqual(f.engine.snapshot(), script)
  const next = f.engine.prepareDraft(
    (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
      f.progression.stageOriginalExperience(draft, 1),
  )
  f.actor.base.prototype = 16087
  assert.throws(() => next.commit(), /progression/i)
  f.actor.base.prototype = 16086
  assert.deepEqual(f.progression.checkpointState(), before)
})

test('source FP awards use explicit stat20 and native100 clamp without changing XP CP or CharacterView shape', async t => {
  const f = await experienceFixture(1, 99)
  t.after(() => f.engine.dispose())
  assert.equal(api.originalCampaignFateBaseline(f.content), 99)
  const before = f.progression.checkpointState(),
    observed: number[] = []
  const prepared = f.engine.prepareDraft(
    (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      for (let count = 0; count < 3; count++) {
        f.progression.stageOriginalFatePoint(draft)
        observed.push(f.progression.stateForDraft(draft).fatePoints)
      }
    },
  )
  assert.deepEqual(observed, [100, 100, 100])
  assert.deepEqual(f.progression.checkpointState(), before)
  prepared.commit()
  const committed = f.progression.checkpointState()
  assert.deepEqual(
    [committed.fatePoints, committed.experiencePoints, committed.level, committed.unspentPoints],
    [100, 0, 1, 5],
  )
  assert.deepEqual(committed.history, [{ kind: 'original-fate' }, { kind: 'original-fate' }, { kind: 'original-fate' }])
  assert.equal(
    Object.hasOwn(f.progression.view(), 'fatePoints'),
    false,
    'existing exact private CharacterView DTO stays unchanged',
  )
  assert.equal(api.originalCampaignFateBaseline(f.content), 99, 'earned bank never mutates the source stat baseline')
  prepared.rollback()
  assert.deepEqual(f.progression.checkpointState(), before)
})

test('mixed source XP and Fate replay one ordered private checkpoint on a fresh host and refuse forged banks', async t => {
  const f = await experienceFixture(),
    fresh = await experienceFixture()
  t.after(() => f.engine.dispose())
  t.after(() => fresh.engine.dispose())
  f.engine
    .prepareDraft((draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      f.progression.stageOriginalFatePoint(draft)
      f.progression.stageOriginalExperience(draft, 5)
      f.progression.stageOriginalFatePoint(draft)
      f.progression.stageOriginalExperience(draft, 1)
    })
    .commit()
  const saved = f.progression.checkpointState()
  assert.deepEqual([saved.fatePoints, saved.experiencePoints, saved.unspentPoints], [2, 1801, 5])
  assert.deepEqual(saved.history, [
    { kind: 'original-fate' },
    { kind: 'original-experience', experienceId: 5 },
    { kind: 'original-fate' },
    { kind: 'original-experience', experienceId: 1 },
  ])
  assert.deepEqual(fresh.progression.checkpointCandidate(saved, [], [], []), saved)
  api.prepareOwnWrites(fresh.progression.checkpointWrites(saved, [], [], [])).apply()
  assert.deepEqual(fresh.progression.checkpointState(), saved)
  const absent = { ...saved }
  delete absent.fatePoints
  for (const invalid of [
    absent,
    { ...saved, fatePoints: 3 },
    { ...saved, fatePoints: -1 },
    { ...saved, fatePoints: 101 },
    { ...saved, history: [...saved.history, { kind: 'original-fate', amount: 50 }] },
  ])
    assert.throws(() => fresh.progression.checkpointCandidate(invalid, [], [], []), /progression/i)
  const unbound = new api.Progression(f.actor, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: f.attributes },
  })
  unbound.bindQuests(new Map())
  assert.equal(Object.hasOwn(unbound.checkpointState(), 'fatePoints'), false)
  assert.throws(() => unbound.checkpointCandidate(saved, [], [], []), /progression/i)
})

test('unsupported source Fate cells and mixed late faults cannot partially install a bank or reward', async t => {
  for (const value of [-1, 101]) await assert.rejects(experienceFixture(1, value), /unsupported source Fate bank/)
  const source = await fixture()
  source.editCatalog((catalog: any) => {
    const stats = catalog.actors.find((actor: any) => actor.type === 'Pc').fields.CRITTER_STAT_BASE_IDX
    stats.entries = stats.entries.filter((entry: any) => entry.slot !== 20)
    stats.mask[0] = (stats.mask[0] & ~(2 ** 20)) >>> 0
  })
  const content = await source.load()
  assert.throws(() => api.originalCampaignFateBaseline(content), /unsupported source Fate bank/)
  assert.throws(() => api.originalCampaignFateBaseline(structuredClone(content)), /uncaptured/)
  const f = await experienceFixture()
  t.after(() => f.engine.dispose())
  const before = f.progression.checkpointState(),
    history = f.progression.state.history,
    script = f.engine.snapshot()
  const prepared = f.engine.prepareDraft(
    (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      f.progression.stageOriginalFatePoint(draft)
      f.progression.stageOriginalExperience(draft, 5)
      draft.random(1, 100)
      draft.enlist({
        apply() {
          throw new Error('late mixed reward failure')
        },
        rollback() {},
      })
    },
  )
  assert.throws(() => prepared.commit(), /late mixed reward failure/)
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.equal(f.progression.state.history === history, true)
  assert.deepEqual(f.engine.snapshot(), script)
})
