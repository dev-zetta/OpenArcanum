// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source-schema objects and dialogue; no retail inputs or text.
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Runtime from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type StateClass from '../dist-types/server/authority/OriginalConversationState'
import type { OriginalSocialGeneratedUniverse } from '../dist-types/server/authority/OriginalConversationState'
import type ConversationsClass from '../dist-types/server/authority/OriginalConversations'
import type { AuthorityEntity, AuthorityMap } from '../dist-types/server/authority/AuthorityTypes'
import type EngineClass from '../dist-types/shared/scripting/ScriptEngine'
import type FlagsClass from '../dist-types/shared/Flags'
import type ProgressionClass from '../dist-types/server/authority/CharacterProgression'
import type * as Syntax from '../dist-types/server/dialogue/OriginalDialogueSyntax'
import type * as Text from '../dist-types/server/dialogue/OriginalDialogueText'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let objects: typeof Objects,
  converter: typeof Converter,
  runtime: typeof Runtime,
  State: typeof StateClass,
  Conversations: typeof ConversationsClass,
  Engine: typeof EngineClass,
  FlagSet: typeof FlagsClass,
  Progression: typeof ProgressionClass,
  syntax: typeof Syntax,
  textApi: typeof Text,
  api: typeof import('../dist-types/shared/scripting/ScriptApi')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents: [
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts'",
        "export {default as State} from './@openarcanum/agate/src/server/authority/OriginalConversationState.ts'",
        "export {default as Conversations} from './@openarcanum/agate/src/server/authority/OriginalConversations.ts'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts'",
        "export {default as FlagSet} from './@openarcanum/agate/src/shared/Flags.ts'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression.ts'",
        "export * as syntax from './@openarcanum/agate/src/server/dialogue/OriginalDialogueSyntax.ts'",
        "export * as textApi from './@openarcanum/agate/src/server/dialogue/OriginalDialogueText.ts'",
        "export * as api from './@openarcanum/agate/src/shared/scripting/ScriptApi.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-generated-social.ts',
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
  compiled._compile(bundle.outputFiles[0]!.text, compiled.filename)
  ;({ objects, converter, runtime, State, Conversations, Engine, FlagSet, Progression, syntax, textApi, api } =
    compiled.exports)
})
const SOGG = 'Owned/Sector/0/0/Npc/22222222-3333-4444-8555-666666666666.json',
  BORN = 'Owned/Generated/Gaylin/1.json'
function fixture() {
  const owned = (
      require('./fixtures/original-merchant.cts') as {
        originalMerchantFixture: import('./fixtures/original-merchant.cts').OwnedOriginalMerchantFixture
      }
    ).originalMerchantFixture({ objects, converter, runtime }),
    f = owned.fixture()
  const stats = [10, 10, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2100, 100, 0, 0, 3, 3, 0, 60, 1, 7]
  const proto = {
    ...structuredClone(f.prototype),
    prototype: 17256,
    prototypeId: owned.id('blocked'),
    serializedId: owned.id('prototype', 17256),
  }
  Object.assign(proto.fields, {
    NAME: 300,
    DESCRIPTION: 400,
    CURRENT_AID: 0x28002000,
    FLAGS: 16432,
    CRITTER_FLAGS: 0x08000000,
    NPC_FLAGS: 2,
    NPC_AI_DATA: 31,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 7,
    CRITTER_FATIGUE_DAMAGE: 0,
    CRITTER_STAT_BASE_IDX: owned.integers(stats),
    CRITTER_EFFECTS_IDX: owned.integers([82, 71]),
    CRITTER_EFFECT_CAUSE_IDX: owned.integers([2, 0]),
  })
  const prototype = objects.parseOriginalObject(objects.encodeOriginalObject(proto), {
    storage: 'prototype',
    sourceEntry: 'owned/sogg.pro',
  })
  const mobile = {
    ...structuredClone(f.mobile),
    prototype: 17256,
    prototypeId: owned.id('prototype', 17256),
    serializedId: owned.id('guid', '22222222-3333-4444-8555-666666666666'),
    fields: { LOCATION: { kind: 'int64', low: 2, high: 1 } } as Record<string, Objects.OriginalFieldValue>,
    fieldCount: 1,
  }
  mobile.sections = objects.ORIGINAL_OBJECT_SCHEMAS[16].sections.map(section => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field, index) => {
      if (Object.hasOwn(mobile.fields, field.name)) mask[index >>> 5] = (mask[index >>> 5] | (2 ** (index & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const parsed = objects.parseOriginalObject(objects.encodeOriginalObject(mobile), {
    storage: 'mobile',
    sourceEntry: 'owned/sogg.mob',
  })
  const input = {
    ...f.input,
    registry: [
      ...f.input.registry,
      {
        sourcePath: SOGG,
        mapId: 'Owned',
        type: 'Npc',
        prototype: 17256,
        role: 'source' as const,
        originalId: parsed.serializedId,
      },
    ],
    actors: [...f.input.actors, { sourcePath: SOGG, mapId: 'Owned', record: parsed, prototype }],
    aiPackets: {
      ...f.input.aiPackets,
      bytes: Buffer.concat([
        f.input.aiPackets.bytes,
        Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
      ]),
    },
    effectRules: {
      ...f.input.effectRules,
      bytes: Buffer.concat([
        f.input.effectRules.bytes,
        Buffer.from('{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}\n'),
      ]),
    },
  }
  const content = converter.prepareOriginalSocialCatalog(input),
    catalog = runtime.readOriginalSocialCatalog(
      content.bytes,
      content.descriptor,
      input.registry.map(({ originalId, ...row }) => row),
    )
  const entities = new Map<string, AuthorityEntity>(),
    map = {
      id: 'Owned',
      entityManager: { entities },
      pathFind: { findPath: (from: unknown, to: unknown) => [from, to] },
    } as unknown as AuthorityMap
  const flags = (names: string[] = []) => {
    const result = new FlagSet()
    result.add(names)
    return result
  }
  const entity = (
    id: string,
    type: 'Pc' | 'Npc',
    prototype: number,
    npcFlags: string[] = [],
    baseFlags: string[] = [],
  ) =>
    ({
      id,
      sourcePath: id,
      map,
      base: { type, prototype, flags: flags(baseFlags), location: { x: 1, y: 2 } },
      critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: flags(),
        ...(type === 'Pc' ? { progressionSupported: true } : {}),
      },
      visual: { getCurrent: () => ({ armor: 'Underwear' }) },
      ...(type === 'Npc' ? { npc: { flags: flags(npcFlags) } } : {}),
    }) as unknown as AuthorityEntity
  const player = entity('0', 'Pc', 16086)
  player.sourcePath = '16086.json'
  const sogg = entity(SOGG, 'Npc', 17256),
    seed = entity(owned.npcPath, 'Npc', 17139, ['Generator', 'CheckWield'], ['Off', 'Invulnerable']),
    born = entity(BORN, 'Npc', 17139, ['Generated', 'CheckWield', 'GeneratorRate1', 'GeneratorRate2'], ['Dynamic'])
  entities.set(player.id, player)
  entities.set(sogg.id, sogg)
  entities.set(seed.id, seed)
  const attributes = Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
  const progression = new Progression(player as never, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const state = new State({
    map,
    player,
    catalog,
    progression,
    targetIds: [SOGG],
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: id => (id === SOGG ? 'Owned Sogg' : 'Owned merchant'),
    inventoryNames: () => [],
    prepareFollowers: () => [],
    merchantDifficulty: 1,
    originalLocalPc: true,
    originalMagicTechAptitude: () => 0,
  })
  const engine = new Engine({
    host: {
      getObject: id => {
        const e = id === '0' ? player : map.entityManager.entities.get(id)
        return e ? { id, type: e.base.type, prototype: e.base.prototype } : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: draft => state.finalizeDraft(draft),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-generated-social', resolve: () => undefined },
  })
  const finalRegistry = new Map(entities)
  finalRegistry.set(BORN, born)
  let validLineage = true
  const universe = (active = true): OriginalSocialGeneratedUniverse => ({
    actors: [{ sourcePath: owned.npcPath, id: BORN, active }],
    entityRegistry: finalRegistry,
    assertLineage(actor, e) {
      assert.equal(actor.sourcePath, owned.npcPath)
      assert.equal(actor.id, BORN)
      assert.equal(e, born)
      if (!validLineage) throw new Error('Owned lineage changed')
    },
  })
  const commit = (prepared: ReturnType<StateClass['prepareGeneratedRegistration']>) => {
    map.entityManager.entities = finalRegistry
    prepared.apply()
    return prepared
  }
  const social = (id: string, close = true) => {
    const tx = engine.prepareDraft(script => {
      const draft = state.draft(player, script)
      draft.begin(id)
      if (close) draft.close(id)
      for (const p of draft.prepare()) script.enlist(p)
    })
    tx.commit()
    tx.flushEffects()
  }
  return {
    owned,
    state,
    engine,
    entities,
    finalRegistry,
    map,
    player,
    sogg,
    seed,
    born,
    universe,
    commit,
    social,
    breakLineage: () => {
      validLineage = false
    },
  }
}
test('additive copy registration preserves fixed seed, Sogg memory and open encounter without rebuilding services', () => {
  const f = fixture(),
    party = f.state.party,
    reaction = f.state.reaction
  f.social(SOGG, false)
  const before = f.state.snapshot(),
    prepared = f.state.prepareGeneratedRegistration(f.universe())
  assert.equal(f.state.party.member(BORN), null)
  assert.throws(() => f.state.generatedNpcReaction(BORN), /unregistered/)
  f.commit(prepared)
  assert.equal(f.state.party, party)
  assert.equal(f.state.reaction, reaction)
  assert.deepEqual(
    f.state.reaction.snapshot().npcs.find(row => row.id === SOGG),
    before.reaction.npcs.find(row => row.id === SOGG),
  )
  assert.equal(f.state.reaction.current(SOGG), '0')
  assert.ok(f.state.party.member(f.owned.npcPath))
  assert.ok(f.state.party.member(BORN))
  assert.equal(f.state.generatedNpcReaction(BORN), 33)
  assert.equal(f.state.readFlags(BORN).npcFlags, 0x700042)
  prepared.rollback()
  assert.deepEqual(f.state.snapshot(), before)
  assert.equal(f.state.party.member(BORN), null)
  assert.throws(() => prepared.apply(), /replayed/)
})
test('native flags and inventory maintenance use one staged candidate and one physical replacement', () => {
  const f = fixture()
  f.commit(f.state.prepareGeneratedRegistration(f.universe()))
  const before = f.state.snapshot(),
    set = (f.born.npc!.flags as unknown as { _set: Set<string> })._set
  const tx = f.engine.prepareDraft(script => {
    const initial = f.state.readFlags(BORN, script).npcFlags
    f.state.stageNativeAiFlags(BORN, initial, (initial & ~0xc0) | 512, script)
    assert.equal(f.state.readFlags(BORN, script).npcFlags, 0x700202)
    f.state.stageNpcCheckWield(BORN, script)
    assert.equal(f.state.readFlags(BORN, script).npcFlags, 0x700242)
  })
  assert.equal(f.state.readFlags(BORN).npcFlags, 0x700042)
  assert.equal((f.born.npc!.flags as unknown as { _set: Set<string> })._set, set)
  tx.commit()
  assert.equal(f.state.readFlags(BORN).npcFlags, 0x700242)
  assert.ok(f.born.npc!.flags!.has('WaypointsBed'))
  assert.ok(f.born.npc!.flags!.has('CheckWield'))
  tx.rollback()
  assert.deepEqual(f.state.snapshot(), before)
  assert.equal((f.born.npc!.flags as unknown as { _set: Set<string> })._set, set)
})
test('inactive retained rewind resets only copy memory/flags, fresh restore synthesizes absent inactive future rows, rebirth is blank', () => {
  const f = fixture(),
    prebirth = f.state.snapshot()
  f.social(SOGG)
  const fixedMet = f.state.reaction.met(SOGG, '0')
  f.commit(f.state.prepareGeneratedRegistration(f.universe()))
  f.social(BORN)
  assert.equal(f.state.reaction.met(BORN, '0'), true)
  const inactive = f.state.prepareRestore(prebirth, undefined, f.universe(false))
  inactive.participants.forEach(p => p.apply())
  assert.equal(f.state.party.member(BORN)?.state, 'unaffiliated')
  assert.equal(f.state.reaction.met(BORN, '0'), false)
  assert.equal(f.state.readFlags(BORN).npcFlags, 0x700042)
  assert.throws(() => f.state.generatedNpcReaction(BORN), /inactive/)
  const saved = f.state.snapshot(),
    fresh = fixture()
  fresh.map.entityManager.entities = fresh.finalRegistry
  fresh.state.prepareRestore(saved, undefined, fresh.universe(false)).participants.forEach(p => p.apply())
  assert.deepEqual(fresh.state.snapshot(), saved)
  fresh.state.prepareGeneratedRegistration(fresh.universe()).apply()
  assert.equal(fresh.state.generatedNpcReaction(BORN), 33)
  assert.equal(fresh.state.reaction.met(BORN, '0'), false)
  assert.equal(fixedMet, true)
})
test('late flag/lineage/registry faults cannot partly overwrite a generated universe or resurrect stale drafts', () => {
  const f = fixture(),
    before = f.state.snapshot(),
    prepared = f.state.prepareGeneratedRegistration(f.universe())
  f.breakLineage()
  f.map.entityManager.entities = f.finalRegistry
  assert.throws(() => prepared.apply(), /lineage changed/)
  assert.deepEqual(f.state.snapshot(), before)
  const g = fixture(),
    draft = g.state.reaction.draft(),
    birth = g.state.prepareGeneratedRegistration(g.universe())
  g.commit(birth)
  birth.rollback()
  assert.throws(() => draft.snapshot(), /world changed/)
  const h = fixture(),
    stale = h.state.prepareGeneratedRegistration(h.universe())
  const entries = [...h.entities]
  h.entities.clear()
  for (const row of entries.reverse()) h.entities.set(...row)
  h.map.entityManager.entities = h.finalRegistry
  assert.throws(() => stale.apply(), /registry/)
  assert.equal(h.state.party.member(BORN), null)
})
test('restore rejects active omissions, forged inactive memory, unknown copy identity and async lineage callbacks', async () => {
  const f = fixture(),
    before = f.state.snapshot()
  f.map.entityManager.entities = f.finalRegistry
  assert.throws(() => f.state.prepareRestore(before, undefined, f.universe()), /missing fixed\/active/)
  const prepared = f.state.prepareGeneratedRegistration(f.universe())
  prepared.apply()
  const saved = structuredClone(f.state.snapshot())
  ;(
    saved.reaction.npcs.find(row => row.id === BORN)!.slots as { pcId: string | null; level: number; time: number }[]
  )[1] = { pcId: '0', level: 60, time: 1 }
  assert.throws(() => f.state.prepareRestore(saved, undefined, f.universe(false)), /inactive generated social memory/)
  const bad = { ...f.universe(), actors: [{ sourcePath: f.owned.npcPath, id: '__proto__', active: true }] }
  assert.throws(() => f.state.prepareGeneratedRegistration(bad), /declaration/)
  const events: unknown[] = []
  const capture = (e: unknown) => events.push(e)
  process.on('unhandledRejection', capture)
  try {
    assert.throws(
      () =>
        f.state.prepareGeneratedRegistration({
          ...f.universe(),
          assertLineage: () => Promise.reject(new Error('Owned async lineage')),
        } as unknown as OriginalSocialGeneratedUniverse),
      /synchronously/,
    )
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(events, [])
  } finally {
    process.off('unhandledRejection', capture)
  }
})
test('published generated lineage releases previous restore scopes', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('run this bounded lifetime case with --expose-gc')
    return
  }
  const f = fixture(),
    job = () => new Promise<void>(resolve => setImmediate(resolve))
  function publish(): WeakRef<OriginalSocialGeneratedUniverse> {
    const input = f.universe(),
      prepared = f.state.prepareGeneratedRegistration(input)
    f.commit(prepared)
    prepared.publish!()
    return new WeakRef(input)
  }
  const previous = publish(),
    current = publish()
  for (let attempt = 0; attempt < 12; attempt++) {
    await job()
    collect()
    await job()
  }
  assert.equal(
    previous.deref() === undefined,
    true,
    'published lineage must not retain the previous restore and its undo graph',
  )
  assert.equal(current.deref() !== undefined, true, 'current lineage capability stays available')
  f.social(BORN)
  assert.equal(f.state.reaction.met(BORN, '0'), true)
  f.breakLineage()
  assert.throws(() => f.social(BORN), /Owned lineage changed/)
})
function conversationsFixture() {
  const f = fixture(),
    SOGG_SCRIPT = 'arcanum:1644',
    BORN_SCRIPT = 'arcanum:2816',
    definitions = new Map<string, import('../dist-types/shared/scripting/ScriptApi').ScriptDefinition>()
  for (const id of [SOGG_SCRIPT, BORN_SCRIPT])
    definitions.set(id, {
      id,
      name: 'Owned dialogue hook',
      realm: 'server',
      entryPoints: {
        0: ctx => {
          ctx.game.startDialogue(1)
          return api.flow.skipDefault()
        },
      },
    })
  f.engine.resolver.resolve = id => definitions.get(id)
  f.engine.registerAttachment(`${SOGG}#9`, { scriptId: SOGG_SCRIPT })
  const program = (id: number) =>
    syntax.compileOriginalDialogue({
      format: 'openarcanum-original-dialogue',
      version: 1,
      id,
      sourceEntry: `owned/${id}.dlg`,
      sourceProfile: 'owned-generated-dialogue',
      sha256: 'a'.repeat(64),
      records: [
        {
          kind: 'npc',
          id: 1,
          iq: 0,
          text: 'Owned greeting',
          femaleText: 'Owned greeting',
          speechIdText: '',
          effects: '',
          target: 0,
          source: { offset: 0, line: 1, column: 1 },
        },
        {
          kind: 'pc',
          id: 2,
          iq: 1,
          gender: null,
          text: 'Owned goodbye',
          conditions: '',
          effects: '',
          target: 0,
          source: { offset: 30, line: 2, column: 1 },
        },
      ],
    })
  const programs = new Map([
      [SOGG_SCRIPT, program(1644)],
      [BORN_SCRIPT, program(2816)],
    ]),
    text = textApi.createOriginalDialogueTextResolver({
      format: 'openarcanum-original-dialogue-text',
      version: 1,
      sourceProfile: 'owned-generated-dialogue',
      mes: [{ sourceEntry: 'mes/gd_pc2m.mes', sha256: 'b'.repeat(64), entries: [{ id: 400, text: 'Owned close' }] }],
    })
  const conversations = new Conversations({
    map: f.map,
    scripts: { engine: f.engine } as import('../dist-types/server/authority/AuthorityScripts').default,
    world: f.state,
    definitions: [{ id: SOGG, label: 'Owned Sogg', scriptId: SOGG_SCRIPT }],
    programs,
    text,
    mapEpoch: () => 1,
    mutationRevision: () => 1,
  })
  f.engine.host.prepareDialogues = (requests, draft) => conversations.prepareDialogues(requests, draft!)
  const input = () => ({
    definitions: [{ id: BORN, sourcePath: f.owned.npcPath, label: 'Owned merchant', scriptId: BORN_SCRIPT }],
    entityRegistry: f.finalRegistry,
    binding: () => ({ scriptId: BORN_SCRIPT }),
    assertLineage: (definition: { id: string; sourcePath: string }, entity: AuthorityEntity) => {
      assert.equal(definition.id, BORN)
      assert.equal(definition.sourcePath, f.owned.npcPath)
      assert.equal(entity, f.born)
    },
  })
  return { ...f, conversations, input, BORN_SCRIPT, programs }
}
test('prepared generated target keeps the exact fixed open turn, then real copied #9 dialogue commits met memory', () => {
  const f = conversationsFixture(),
    socket = {},
    opened = f.conversations.talk(SOGG, socket, f.player)
  assert.equal(opened.code, undefined)
  const active = f.conversations.active,
    seed = f.seed
  const social = f.state.prepareGeneratedRegistration(f.universe()),
    targets = f.conversations.prepareGeneratedTargets(f.input())
  assert.equal(f.conversations.targets.has(BORN), false)
  f.commit(social)
  f.engine.registerAttachment(`${BORN}#9`, { scriptId: f.BORN_SCRIPT })
  targets.apply()
  assert.equal(f.conversations.active, active)
  assert.equal(f.seed, seed)
  assert.equal(f.conversations.targets.has(SOGG), true)
  assert.equal(
    f.conversations.snapshots().some(row => row.id === BORN),
    true,
  )
  assert.equal(
    f.conversations.snapshots().some(row => row.id === f.owned.npcPath),
    false,
  )
  const close = f.conversations.closeConversation(
    { targetId: SOGG, conversationId: active!.conversationId },
    socket,
    f.player,
  )
  assert.equal(close.code, undefined)
  assert.equal(f.state.reaction.met(SOGG, '0'), true)
  const born = f.conversations.talk(BORN, socket, f.player)
  assert.equal(born.code, undefined)
  assert.equal(f.conversations.active!.scriptId, f.BORN_SCRIPT)
  assert.equal(f.state.reaction.current(BORN), '0')
  assert.equal(f.state.reaction.met(BORN, '0'), false)
  assert.throws(() => f.conversations.prepareGeneratedTargets({ ...f.input(), definitions: [] }), /close active/)
  const done = f.conversations.closeConversation(
    { targetId: BORN, conversationId: f.conversations.active!.conversationId },
    socket,
    f.player,
  )
  assert.equal(done.code, undefined)
  assert.equal(f.state.reaction.met(BORN, '0'), true)
})
test('target preflight rejects stale binding/registry and rolls back metadata before publication; publication is irreversible', () => {
  const f = conversationsFixture(),
    social = f.state.prepareGeneratedRegistration(f.universe()),
    targets = f.conversations.prepareGeneratedTargets(f.input())
  f.commit(social)
  assert.throws(() => targets.apply(), /committed script attachments/)
  // A failed participant must undo its own metadata before the outer rollback.
  targets.rollback()
  assert.equal(f.conversations.targets.has(BORN), false)
  const g = conversationsFixture()
  g.commit(g.state.prepareGeneratedRegistration(g.universe()))
  g.engine.registerAttachment(`${BORN}#9`, { scriptId: g.BORN_SCRIPT })
  const good = g.conversations.prepareGeneratedTargets(g.input())
  good.apply()
  good.rollback()
  assert.equal(g.conversations.targets.has(BORN), false)
  assert.throws(() => good.apply(), /replayed/)
  const published = g.conversations.prepareGeneratedTargets(g.input())
  published.apply()
  published.publish!()
  assert.throws(() => published.rollback(), /published/)
  assert.equal(g.conversations.targets.has(BORN), true)
  const h = conversationsFixture(),
    stale = h.conversations.prepareGeneratedTargets(h.input())
  h.finalRegistry.set('Owned/forged.json', h.born)
  h.map.entityManager.entities = h.finalRegistry
  assert.throws(() => stale.apply(), /superseded/)
  assert.equal(h.conversations.targets.has(BORN), false)
})
test('native near clearing CheckWield roundtrips same/fresh host with the real reconciliation map and prebirth rewind', () => {
  const f = fixture(),
    before = f.state.snapshot()
  f.commit(f.state.prepareGeneratedRegistration(f.universe()))
  let staged: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft | undefined
  const tx = f.engine.prepareDraft(script => {
    staged = script
    const flags = f.state.readFlags(BORN, script).npcFlags
    f.state.stageNativeAiFlags(BORN, flags, (flags & ~0xc0) | 512, script)
  })
  assert.equal(f.state.readFlags(BORN, staged).npcFlags, 0x700202, 'sealed draft remains readable for host preflight')
  tx.commit()
  tx.flushEffects()
  const saved = f.state.snapshot(),
    reconciliation = f.state.checkpointCheckWield(new Set())
  assert.equal(reconciliation.has(BORN), false)
  assert.equal(reconciliation.get(f.owned.npcPath), true)
  f.state.prepareRestore(saved, reconciliation, f.universe()).participants.forEach(p => p.apply())
  assert.equal(f.state.readFlags(BORN).npcFlags, 0x700202)
  const fresh = fixture()
  fresh.map.entityManager.entities = fresh.finalRegistry
  fresh.state
    .prepareRestore(saved, fresh.state.checkpointCheckWield(new Set()), fresh.universe())
    .participants.forEach(p => p.apply())
  assert.deepEqual(fresh.state.snapshot(), saved)
  fresh.state
    .prepareRestore(before, fresh.state.checkpointCheckWield(new Set()), fresh.universe(false))
    .participants.forEach(p => p.apply())
  assert.equal(fresh.state.readFlags(BORN).npcFlags, 0x700042)
})
for (const detached of [false, true])
  test(`superseded ${detached ? 'detached original' : 'committed'} flag contents block whole ScriptEngine rollback before shared/RNG/schedule rewind`, () => {
    const f = fixture()
    f.commit(f.state.prepareGeneratedRegistration(f.universe()))
    const old = (f.born.npc!.flags as unknown as { _set: Set<string> })._set,
      id = 'owned:flag-group'
    f.engine.resolver.resolve = key =>
      key === id
        ? {
            id,
            name: 'Owned state witness',
            realm: 'server',
            entryPoints: {
              0: ctx => {
                ctx.shared.variable(9).value = 17
                ctx.game.random(1, 100)
                return api.flow.runDefault()
              },
            },
          }
        : undefined
    let schedule = 0
    const tx = f.engine.prepareDraft(script => {
      f.state.stageNativeAiFlags(BORN, 0x700042, 0x700202, script)
      script.invoke({ scriptId: id, attacheeId: BORN, playerId: '0' })
      script.enlist({
        apply() {
          schedule = 1
        },
        rollback() {
          schedule = 0
        },
      })
    })
    tx.commit()
    const engine = f.engine.snapshot(),
      social = f.state.snapshot(),
      current = (f.born.npc!.flags as unknown as { _set: Set<string> })._set
    ;(detached ? old : current).add('Owned newer flag')
    assert.throws(() => tx.rollback(), /flag contents/)
    assert.deepEqual(f.engine.snapshot(), engine)
    assert.deepEqual(f.state.snapshot(), social)
    assert.equal(schedule, 1)
    assert.equal((f.born.npc!.flags as unknown as { _set: Set<string> })._set, current)
  })
test('failed actor-universe preparation/apply cannot retry after registry repair or revive older drafts', () => {
  const f = fixture(),
    party = f.state.party,
    registry = (party as unknown as { actors: Map<string, 'Pc' | 'Npc'> }).actors,
    before = party.snapshot(),
    pending = party.prepareActorUniverse([{ id: 'Owned/new.json', type: 'Npc' }]),
    original = registry.get(SOGG)!
  registry.set(SOGG, 'Pc')
  assert.throws(() => pending.apply(), /contents/)
  registry.set(SOGG, original)
  assert.throws(() => pending.apply(), /replayed/)
  assert.equal(party.snapshot(), before)
})
test('readFlags verifies live managed projection while returning staged values independently before commit', () => {
  const f = fixture()
  f.commit(f.state.prepareGeneratedRegistration(f.universe()))
  const transaction = f.engine.prepareDraft(script => {
    f.state.stageNativeAiFlags(BORN, 0x700042, 0x700202, script)
    assert.equal(f.state.readFlags(BORN, script).npcFlags, 0x700202)
    assert.equal(f.state.readFlags(BORN).npcFlags, 0x700042)
  })
  transaction.commit()
  assert.equal(f.state.readFlags(BORN).npcFlags, 0x700202)
  const current = (f.born.npc!.flags as unknown as { _set: Set<string> })._set
  current.add('CheckWeapon')
  assert.throws(() => f.state.readFlags(BORN), /ledger\/physical projection/)
  current.delete('CheckWeapon')
  const original = current
  ;(f.born.npc!.flags as unknown as { _set: Set<string> })._set = new Set([...current, 'AiWaitHere'])
  assert.throws(() => f.state.readFlags(BORN), /ledger\/physical projection/)
  ;(f.born.npc!.flags as unknown as { _set: Set<string> })._set = original
  ;(f.born.critter!.flags as unknown as { _set: Set<string> })._set.add('CheckReactionBad')
  assert.throws(() => f.state.readFlags(BORN), /critter flag ledger\/physical projection/)
})
test('generated registration rejects fixed Sogg component/prototype replacement before preparation and before apply', () => {
  const first = fixture(),
    original = first.sogg.npc
  first.sogg.npc = { flags: new FlagSet() } as AuthorityEntity['npc']
  assert.throws(() => first.state.prepareGeneratedRegistration(first.universe()), /registered instance or component/)
  first.sogg.npc = original
  const second = fixture(),
    before = second.state.snapshot(),
    prepared = second.state.prepareGeneratedRegistration(second.universe())
  second.sogg.base.prototype = 99999
  second.map.entityManager.entities = second.finalRegistry
  assert.throws(() => prepared.apply(), /registered instance or component/)
  assert.deepEqual(second.state.snapshot(), before)
  assert.equal(second.state.party.member(BORN), null)
})
test('fixed component replacement after generated commit blocks group rollback before any registry/state restoration', () => {
  const f = fixture(),
    prepared = f.state.prepareGeneratedRegistration(f.universe())
  f.commit(prepared)
  const state = f.state.snapshot(),
    party = f.state.party.snapshot(),
    reaction = f.state.reaction.snapshot(),
    generatedFlags = (f.born.npc!.flags as unknown as { _set: Set<string> })._set
  f.sogg.critter = { ...f.sogg.critter!, flags: new FlagSet() }
  assert.throws(() => prepared.rollback(), /registered instance or component/)
  assert.equal(f.state.party.snapshot(), party)
  assert.equal(f.state.reaction.snapshot(), reaction)
  assert.deepEqual(f.state.snapshot(), state)
  assert.equal((f.born.npc!.flags as unknown as { _set: Set<string> })._set, generatedFlags)
  assert.ok(f.state.party.member(BORN))
})
