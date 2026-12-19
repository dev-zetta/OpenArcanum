// SPDX-License-Identifier: GPL-3.0-or-later
// Owned version119 schema fixtures; no retail objects or dialogue text.
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Runtime from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type * as Merchant from '../dist-types/server/dialogue/OriginalMerchantProfile'
import type OriginalConversationState from '../dist-types/server/authority/OriginalConversationState'
import type CharacterProgression from '../dist-types/server/authority/CharacterProgression'
import type OriginalCampaignState from '../dist-types/server/authority/OriginalCampaignState'
import type ScriptEngine from '../dist-types/shared/scripting/ScriptEngine'
import type Flags from '../dist-types/shared/Flags'
import type { AuthorityMap, AuthorityEntity } from '../dist-types/server/authority/AuthorityTypes'
import type { DialogueEffect } from '../dist-types/server/dialogue/OriginalDialogueSyntax'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let converter: typeof Converter,
  objects: typeof Objects,
  runtime: typeof Runtime,
  State: typeof OriginalConversationState,
  Progression: typeof CharacterProgression,
  Campaign: typeof OriginalCampaignState,
  Engine: typeof ScriptEngine,
  FlagSet: typeof Flags
let merchant: typeof Merchant
let writes: typeof import('../dist-types/server/authority/InventoryOwnership')['prepareOwnWrites']
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as merchant from './@openarcanum/agate/src/server/dialogue/OriginalMerchantProfile.ts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts'",
        "export {default as State} from './@openarcanum/agate/src/server/authority/OriginalConversationState.ts'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression.ts'",
        "export {default as Campaign} from './@openarcanum/agate/src/server/authority/OriginalCampaignState.ts'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts'",
        "export {default as FlagSet} from './@openarcanum/agate/src/shared/Flags.ts'",
        "export {prepareOwnWrites as writes} from './@openarcanum/agate/src/server/authority/InventoryOwnership.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-social-state.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ converter, objects, runtime, State, Progression, Campaign, Engine, FlagSet, writes, merchant } = compiled.exports)
  owned = (
    require('./fixtures/original-merchant.cts') as {
      originalMerchantFixture: import('./fixtures/original-merchant.cts').OwnedOriginalMerchantFixture
    }
  ).originalMerchantFixture({ converter, objects, runtime })
  ;({ NPC, PC, OUTSIDE, childIds, childPath, npcPath } = owned)
})
let owned: ReturnType<import('./fixtures/original-merchant.cts').OwnedOriginalMerchantFixture>
let NPC: string, PC: string, OUTSIDE: string, childIds: string[], childPath: (index: number) => string, npcPath: string
const prepared = () => owned.prepared()
const copyPath = 'Owned/Generated/Gaylin/1.json'
const diagnostic = {
  dialogueId: 1,
  sourceEntry: 'owned/trade.dlg',
  sourceProfile: 'owned-social-v1',
  sourceSha256: 'a'.repeat(64),
  recordId: 1,
  source: { offset: 0, line: 1, column: 1 },
  fieldIndex: 6,
  fieldOffset: 0,
}
function stateFixture(
  options: {
    campaign?: boolean
    validLineage?: boolean
    difficulty?: 0 | 1 | 2
    local?: boolean
    aptitude?: number
    omitContext?: boolean
    npcName?: (sourcePath: string) => string
    inventoryNames?: (
      id: string,
      script?: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft,
    ) => readonly number[]
  } = {},
) {
  const f = options.campaign
      ? (() => {
          const source = owned.fixture(),
            skills = Array(12).fill(0)
          skills[9] = 4
          const player = owned.object(15, 'prototype', {
            ...source.player.fields,
            CRITTER_BASIC_SKILL_IDX: owned.integers(skills),
          })
          source.input.actors[0] = { ...source.input.actors[0]!, record: player, prototype: player }
          const output = converter.prepareOriginalSocialCatalog(source.input),
            catalog = runtime.readOriginalSocialCatalog(output.bytes, output.descriptor, source.world)
          return { ...source, player, output, catalog }
        })()
      : prepared(),
    entities = new Map<string, AuthorityEntity>(),
    map = { id: 'Owned', entityManager: { entities } } as unknown as AuthorityMap
  const empty = () => ({ inventory: [], inventoryIndex: 0, inventorySource: 0, flags: new FlagSet() })
  const player = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, flags: new FlagSet(), location: { x: 1, y: 2 } },
    critter: { ...empty(), progressionSupported: true },
    visual: { getCurrent: () => ({ armor: 'Underwear' }) },
  } as unknown as AuthorityEntity
  const seedFlags = new FlagSet()
  seedFlags.add(['Off', 'Invulnerable'])
  const seed = {
    id: NPC,
    sourcePath: npcPath,
    map,
    base: { type: 'Npc', prototype: 17139, flags: seedFlags, location: { x: 1, y: 1 } },
    critter: empty(),
    npc: { flags: new FlagSet() },
  } as unknown as AuthorityEntity
  const liveFlags = new FlagSet()
  liveFlags.add('Dynamic')
  const npcFlags = new FlagSet()
  npcFlags.add(['Generated', 'CheckWield', 'GeneratorRate1', 'GeneratorRate2'])
  const npc = {
    id: 'generated-owned',
    sourcePath: copyPath,
    map,
    base: { type: 'Npc', prototype: 17139, flags: liveFlags, location: { x: 1, y: 1 } },
    critter: empty(),
    npc: { flags: npcFlags },
  } as unknown as AuthorityEntity
  entities.set(player.id, player)
  entities.set(seed.id, seed)
  entities.set(npc.id, npc)
  const attributes = Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
  const progression = new Progression(player as any, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const campaign = options.campaign
    ? new Campaign({
        contentIdentity: 'b'.repeat(64),
        statePolicy: 'world-module-shared-v1',
        difficulty: options.difficulty ?? 1,
        storyState: 0,
        players: [
          {
            id: player.id,
            alignment: 0,
            skills: Array.from({ length: 12 }, (_, slot) => {
              const cell = runtime.originalSocialIntCell(
                runtime.originalSocialActor(f.catalog, '16086.json'),
                'CRITTER_BASIC_SKILL_IDX',
                slot,
              )
              assert.equal(cell.kind, 'value')
              return cell.kind === 'value' ? cell.value >>> 0 : 0
            }),
          },
        ],
        quests: [{ id: 1000, experience: 0, alignmentAdjustment: 0 }],
        rumorIds: [],
        areas: [],
      })
    : undefined
  const skillReads: { packed: number; willpower: number; level: number }[] = []
  let skillResult: unknown = undefined
  const campaignServices:
    | Omit<
        import('../dist-types/server/authority/OriginalCampaignState').OriginalCampaignHost,
        'reaction' | 'adjustReaction'
      >
    | undefined = campaign
    ? {
        dateTime: () => ({ days: 0, milliseconds: 0 }),
        awardQuestExperience() {
          throw Error('unused owned quest XP')
        },
        adjustAlignment: (_id, before) => before,
        effectiveBasicSkill: (id, skill, packed, script) => {
          assert.equal(id, player.id)
          assert.equal(skill, 9)
          const willpower = progression.stateForDraft(script)!.attributes.willpower
          const level = [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20][willpower - 1]!
          const effective = Math.min(20, (packed & 63) * 4, level)
          skillReads.push({ packed, willpower, level: effective })
          return (skillResult === undefined ? effective : skillResult) as number
        },
        trainingChanged() {},
        notify() {},
      }
    : undefined
  let validLineage = options.validLineage ?? true
  const binding = { sourcePath: npcPath, id: copyPath, kind: 'source-generator-copy-v1' as const }
  const parameters = {
    map,
    player,
    catalog: f.catalog,
    progression,
    targetIds: [copyPath],
    generatedSpeakers: [binding],
    validateGeneratedSpeaker: () => validLineage,
    ...(options.omitContext
      ? {}
      : {
          merchantDifficulty: options.difficulty ?? 1,
          originalLocalPc: options.local ?? true,
          originalMagicTechAptitude: () => options.aptitude ?? 0,
        }),
    ...(campaign ? { campaign, campaignServices } : {}),
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: options.npcName ?? (() => 'Owned merchant'),
    inventoryNames: options.inventoryNames ?? (() => []),
    prepareFollowers: () => [],
  }
  const state = new State(parameters)
  const engine = new Engine({
    host: {
      getObject: id => (id === '0' ? { id, type: 'Pc' } : id === copyPath ? { id, type: 'Npc' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: draft => {
        state.finalizeDraft(draft)
        progression.finalizeDraft(draft)
        campaign?.finalizeDraft(draft)
      },
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-source-merchant-state', resolve: () => undefined },
  })
  const transaction = (action: (draft: ReturnType<OriginalConversationState['draft']>) => void) =>
    engine.prepareDraft(script => {
      const draft = state.draft(player, script)
      action(draft)
      for (const participant of draft.prepare()) script.enlist(participant)
    })
  return {
    ...f,
    state,
    engine,
    progression,
    campaign,
    skillReads,
    setSkillResult: (value: unknown) => {
      skillResult = value
    },
    player,
    npc,
    seed,
    entities,
    transaction,
    parameters,
    invalidLineage: () => {
      validLineage = false
    },
  }
}

test('reviewed female Elf merchant includes cause9, keeps source generator and exact copy transform', () => {
  const f = stateFixture(),
    profile = merchant.reviewOriginalGaylin(f.catalog, npcPath)
  assert.deepEqual(
    Array.from({ length: 8 }, (_, i) => profile.stats[i]),
    [8, 9, 7, 9, 13, 16, 12, 12],
  )
  assert.equal(profile.stats[26], 0)
  assert.equal(profile.stats[27], 2)
  assert.equal(profile.stats[22], 6)
  assert.equal(profile.stats[25], 240)
  assert.equal(profile.substituteId, `Owned/Sector/0/0/Container/${OUTSIDE}.json`)
  assert.deepEqual(
    profile.immediateInventoryIds,
    childIds.map((_, i) => childPath(i)),
  )
  assert.equal(profile.arrowsId, childPath(6))
  assert.equal(profile.copiedBaseFlags, 0x6030)
  assert.equal(profile.copiedNpcFlags, 0x700042)
  assert.deepEqual(profile.generator, { id: 14, flags: 23, maxConcurrent: 1, maxTotal: 1, rate: 3 })
  assert.equal(f.seed.base.flags.has('Off'), true)
  assert.equal(f.seed.base.flags.has('Invulnerable'), true)
  assert.equal(f.state.snapshot().flags[0]!.id, copyPath)
  assert.equal(f.state.snapshot().flags[0]!.npcFlags, 0x700042)
  assert.equal(f.state.party.leaderId(copyPath), null)
})
test('source merchant facts use Elf/Human -10 and actual current PC stats and explicit difficulty', () => {
  const f = stateFixture(),
    facts = f.state.barterFacts(copyPath)
  assert.deepEqual(facts, {
    buyerHaggleTraining: 0,
    buyerHaggleEffectiveness: 10,
    retailPriceMultiplier: 90,
    effectiveReaction: 33,
  })
  f.transaction(draft => {
    draft.begin(copyPath)
    assert.equal(draft.facts(copyPath, 0).reaction, 33)
    assert.equal(draft.facts(copyPath, 0).magicTechAptitude, 0)
    assert.equal(draft.greeting(copyPath).npcGender, 0)
    assert.equal(draft.greeting(copyPath).npcRace, 2)
  }).commit()
  f.transaction(draft => draft.close(copyPath)).commit()
  const purchase = writes(f.progression.purchaseWrites('beauty'))
  purchase.apply()
  assert.equal(f.state.barterFacts(copyPath).effectiveReaction, 37)
  assert.equal(stateFixture({ difficulty: 0 }).state.barterFacts(copyPath).buyerHaggleEffectiveness, 15)
  assert.equal(stateFixture({ difficulty: 2 }).state.barterFacts(copyPath).buyerHaggleEffectiveness, 8)
  assert.equal(stateFixture({ difficulty: 0, local: false }).state.barterFacts(copyPath).buyerHaggleEffectiveness, 10)
})
test('candidate merchant quotes share nested source reaction after prepare requests and rewind exactly', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    scriptBefore = f.engine.snapshot()
  f.state.bindScriptEngine(f.engine)
  const tx = f.engine.prepareDraft(script => {
    const outer = f.state.draft(f.player, script)
    assert.equal(f.state.barterFacts(copyPath, script).effectiveReaction, 33)
    outer.effect(copyPath, { kind: 'reaction-delta', delta: 20, diagnostic })
    assert.deepEqual(outer.prepare(), [])
    const nested = f.state.draft(f.player, script)
    assert.ok(nested === outer, 'nested quote and hooks share exact social candidate')
    assert.equal(f.state.barterFacts(copyPath, script).effectiveReaction, 53)
    nested.effect(copyPath, { kind: 'reaction-delta', delta: 10, diagnostic })
    assert.equal(f.state.barterFacts(copyPath, script).effectiveReaction, 63)
    assert.equal(f.state.barterFacts(copyPath).effectiveReaction, 33, 'live quote stays distinct during preparation')
  })
  tx.commit()
  assert.equal(f.state.barterFacts(copyPath).effectiveReaction, 63)
  tx.rollback()
  assert.deepEqual(f.state.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
})
test('candidate quote reads actual pending progression and rejects changed sealed pricing inputs', () => {
  const f = stateFixture()
  f.state.bindScriptEngine(f.engine)
  let completed: readonly number[] = []
  f.progression.bindOriginalQuests({ 1000: 2100 }, () => completed)
  const read = f.progression.stateForDraft.bind(f.progression),
    seen: { candidate: boolean; level: number }[] = []
  f.progression.stateForDraft = script => {
    const result = read(script)
    if (result) seen.push({ candidate: !!script, level: result.level })
    return result
  }
  const before = f.progression.checkpointState(),
    socialBefore = f.state.snapshot()
  const tx = f.engine.prepareDraft(script => {
    f.state.barterFacts(copyPath, script)
    script.enlist({
      apply() {
        completed = [1000]
      },
      rollback() {
        completed = []
      },
    })
    f.progression.stageOriginalQuestAwards(script, [1000], [1000])
    assert.equal(f.state.barterFacts(copyPath, script).buyerHaggleEffectiveness, 10)
    assert.ok(
      seen.some(row => row.candidate && row.level === 2),
      'pricing consumes the real level2 candidate rather than a live-only read',
    )
  })
  assert.equal(f.progression.stateForDraft()!.level, 1)
  tx.commit()
  assert.equal(f.progression.stateForDraft()!.level, 2)
  tx.rollback()
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.deepEqual(f.state.snapshot(), socialBefore)
  const stale = f.engine.prepareDraft(script => {
    f.state.barterFacts(copyPath, script)
  })
  const purchase = writes(f.progression.purchaseWrites('beauty'))
  purchase.apply()
  assert.throws(() => stale.commit(), /social progression inputs changed/)
  purchase.rollback()
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.deepEqual(f.state.snapshot(), socialBefore)
})
test('campaign quote reads real pending Haggle training through the effective skill policy and rewinds', () => {
  const f = stateFixture({ campaign: true })
  f.state.bindScriptEngine(f.engine)
  const before = f.campaign!.snapshot(),
    socialBefore = f.state.snapshot(),
    scriptBefore = f.engine.snapshot()
  assert.throws(() => f.state.barterFacts(copyPath), /campaign pricing requires its active script draft/)
  const tx = f.engine.prepareDraft(script => {
    const outer = f.state.draft(f.player, script)
    assert.deepEqual(f.state.barterFacts(copyPath, script), {
      buyerHaggleTraining: 0,
      buyerHaggleEffectiveness: 38,
      retailPriceMultiplier: 90,
      effectiveReaction: 33,
    })
    assert.deepEqual(outer.prepare(), [])
    const nested = f.state.draft(f.player, script)
    assert.ok(nested === outer, 'source training hook shares the quote social candidate')
    nested.effect(copyPath, { kind: 'set-skill-training', skillId: 9, training: 1, diagnostic })
    assert.equal(f.campaign!.player('0').skills[9], 4, 'live campaign word remains the source word during preparation')
    assert.equal(
      f.campaign!.player('0', script).skills[9],
      68,
      'the real campaign stages only apprentice training bits',
    )
    const afterHook = f.state.barterFacts(copyPath, script)
    assert.equal(
      afterHook.buyerHaggleTraining,
      1,
      'quote consumes pending training rather than immutable source training',
    )
    assert.equal(afterHook.buyerHaggleEffectiveness, 38, 'training bits never become invested skill points')
    assert.ok(
      f.skillReads.some(row => row.packed === 68 && row.willpower === 8 && row.level === 7),
      'pending packed word passes through the actual host skill policy',
    )
  })
  tx.commit()
  assert.equal(f.campaign!.player('0').skills[9], 68)
  const read = f.engine.prepareDraft(script => {
    assert.equal(f.state.barterFacts(copyPath, script).buyerHaggleTraining, 1)
  })
  read.rollback()
  tx.rollback()
  assert.deepEqual(f.campaign!.snapshot(), before)
  assert.deepEqual(f.state.snapshot(), socialBefore)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
})
test('campaign quote rejects async or invalid skill policies without publishing RNG or source training', () => {
  for (const result of [Promise.resolve(7), NaN, -1, 21, 7.5, '7']) {
    const f = stateFixture({ campaign: true })
    f.state.bindScriptEngine(f.engine)
    f.setSkillResult(result)
    const before = f.campaign!.snapshot(),
      socialBefore = f.state.snapshot(),
      scriptBefore = f.engine.snapshot()
    assert.throws(
      () =>
        f.engine.prepareDraft(script => {
          script.random(1, 100)
          try {
            f.state.barterFacts(copyPath, script)
          } catch {}
        }),
      /Haggle policy must finish synchronously|effective Haggle level/,
    )
    assert.deepEqual(f.campaign!.snapshot(), before)
    assert.deepEqual(f.state.snapshot(), socialBefore)
    assert.deepEqual(f.engine.snapshot(), scriptBefore)
  }
})
test('sealed quote rejects late campaign player drift before social or training writes', () => {
  const f = stateFixture({ campaign: true })
  f.state.bindScriptEngine(f.engine)
  const before = f.campaign!.snapshot(),
    socialBefore = f.state.snapshot(),
    scriptBefore = f.engine.snapshot()
  const tx = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    social.effect(copyPath, { kind: 'set-skill-training', skillId: 9, training: 1, diagnostic })
    assert.equal(f.state.barterFacts(copyPath, script).buyerHaggleTraining, 1)
  })
  const changed = { ...before, players: before.players.map(player => ({ ...player, skills: [...player.skills] })) }
  changed.players[0]!.skills[9] = 132
  const drift = f.campaign!.prepareRestore(changed)
  drift.apply()
  assert.throws(() => tx.commit(), /social campaign inputs changed/)
  assert.equal(f.campaign!.player('0').skills[9], 132, 'a failed quote does not overwrite the newer campaign state')
  assert.deepEqual(f.state.snapshot(), socialBefore)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
  drift.rollback()
  assert.deepEqual(f.campaign!.snapshot(), before)
})
test('commerce candidates reject foreign engines with aliased source IDs and expire with their draft', () => {
  const a = stateFixture(),
    b = stateFixture()
  a.state.bindScriptEngine(a.engine)
  b.state.bindScriptEngine(b.engine)
  a.state.bindScriptEngine(a.engine)
  assert.throws(() => a.state.bindScriptEngine(b.engine), /binding differs/)
  assert.throws(() => a.state.bindScriptEngine(Object.create(Engine.prototype)), /binding differs/)
  const beforeA = a.state.snapshot(),
    beforeB = b.state.snapshot(),
    beforeScript = b.engine.snapshot()
  assert.throws(
    () =>
      b.engine.prepareDraft(script => {
        script.random(1, 100)
        try {
          a.state.barterFacts(copyPath, script)
        } catch {}
      }),
    /this engine's active draft/,
  )
  assert.throws(
    () =>
      b.engine.prepareDraft(script => {
        try {
          a.state.stageTradeReaction(copyPath, '0', -1, script)
        } catch {}
      }),
    /this engine's active draft/,
  )
  assert.deepEqual(a.state.snapshot(), beforeA)
  assert.deepEqual(b.state.snapshot(), beforeB)
  assert.deepEqual(b.engine.snapshot(), beforeScript)
  let retained: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
  const tx = a.engine.prepareDraft(script => {
    retained = script
    a.state.barterFacts(copyPath, script)
  })
  assert.throws(() => a.state.barterFacts(copyPath, retained!), /no longer active|active draft/)
  tx.rollback()
  assert.deepEqual(a.state.snapshot(), beforeA)
})
test('generated merchant greeting resolves its immutable source name without admitting a runtime ID alias', () => {
  const requests: string[] = []
  const sourceName = (sourcePath: string) => {
    requests.push(sourcePath)
    if (sourcePath !== npcPath) throw Error('Owned source name catalogue rejects runtime-generated identities')
    return 'Owned source merchant'
  }
  assert.throws(() => sourceName(copyPath), /rejects runtime-generated/)
  requests.length = 0
  const f = stateFixture({ npcName: sourceName }),
    before = f.state.snapshot()
  assert.equal(f.npc.sourcePath === npcPath, false, 'actual generated instance has a distinct runtime identity')
  const transaction = f.transaction(draft => {
    draft.begin(copyPath)
    const greeting = draft.greeting(copyPath)
    assert.equal(greeting.npcName, 'Owned source merchant')
    assert.equal(greeting.npcGender, 0)
    assert.equal(greeting.npcRace, 2)
    assert.equal(greeting.npcSocialClass, 4)
  })
  assert.deepEqual(requests, [npcPath], 'the source catalogue sees only the exact reviewed source actor')
  assert.deepEqual(f.state.snapshot(), before, 'name and greeting preparation has no live social writes')
  transaction.commit()
  transaction.rollback()
  assert.deepEqual(f.state.snapshot(), before)
})
test('new unregistered copy reaction derives current Beauty without registering dialogue memory', () => {
  const f = stateFixture(),
    born = 'Owned/Generated/Gaylin/new.json',
    before = f.state.snapshot()
  assert.equal(
    f.state.unmetGeneratedNpcReaction(npcPath, born, () => true),
    33,
  )
  assert.deepEqual(f.state.snapshot(), before)
  const purchase = writes(f.progression.purchaseWrites('beauty'))
  purchase.apply()
  assert.equal(
    f.state.unmetGeneratedNpcReaction(npcPath, born, () => true),
    37,
  )
  assert.deepEqual(f.state.snapshot(), before)
  assert.throws(() => f.state.unmetGeneratedNpcReaction(npcPath, born, () => false), /reaction identity/)
  assert.throws(() => f.state.unmetGeneratedNpcReaction(npcPath, copyPath, () => true), /reaction identity/)
  assert.throws(() => f.state.unmetGeneratedNpcReaction(npcPath, npcPath, () => true), /reaction identity/)
  f.entities.set(f.player.id, { ...f.player })
  assert.throws(() => f.state.unmetGeneratedNpcReaction(npcPath, born, () => true), /registered instance/)
})
test('generated speaker requires real host birth lineage and revalidates identity for quotes', () => {
  assert.throws(() => stateFixture({ validLineage: false }), /lineage/)
  const f = stateFixture()
  f.invalidLineage()
  assert.throws(() => f.state.barterFacts(copyPath), /lineage/)
  const g = stateFixture()
  g.entities.set(g.npc.id, { ...g.npc })
  assert.throws(() => g.state.barterFacts(copyPath), /registered instance/)
  const h = stateFixture()
  assert.throws(() => new State({ ...h.parameters, validateGeneratedSpeaker: undefined }), /lineage validator/)
  assert.throws(
    () => new State({ ...h.parameters, generatedSpeakers: [{ ...h.parameters.generatedSpeakers[0]!, id: npcPath }] }),
    /declaration/,
  )
  assert.throws(
    () =>
      new State({
        ...h.parameters,
        generatedSpeakers: [h.parameters.generatedSpeakers[0]!, h.parameters.generatedSpeakers[0]!],
      }),
    /duplicate/,
  )
})
test('missing quote context is unsupported and MA/TA receives only explicitly reviewed live stat16', () => {
  const f = stateFixture({ omitContext: true })
  assert.throws(() => f.state.barterFacts(copyPath), /explicit reviewed/)
  f.transaction(draft => assert.equal(draft.facts(copyPath, 0).magicTechAptitude, undefined)).rollback()
  const g = stateFixture({ aptitude: 27 })
  g.transaction(draft => assert.equal(draft.facts(copyPath, 0).magicTechAptitude, 27)).rollback()
  const h = stateFixture({ aptitude: 101 })
  assert.throws(() => h.transaction(draft => draft.facts(copyPath, 0)), /stat16/)
})
test('changed source effects, causes, generator flags and gender fail closed', () => {
  const f = prepared(),
    mutate = (change: (catalog: any) => void) => {
      const catalog = structuredClone(f.catalog)
      change(catalog)
      assert.throws(() => merchant.reviewOriginalGaylin(catalog, npcPath), /merchant profile/)
    }
  mutate(c => (c.actors[1].fields.NPC_FLAGS = 0x700042))
  mutate(c => {
    const r = c.actors[1].fields.CRITTER_EFFECT_CAUSE_IDX.entries[1]
    r.bytes = '00000000'
    r.value = r.bytes
  })
  mutate(c => {
    c.effectRules.rows.find((r: any) => r.id === 330).text = 'st +1, cn +1'
  })
  mutate(c => {
    const r = c.actors[1].fields.CRITTER_STAT_BASE_IDX.entries[26]
    r.bytes = '01000000'
    r.value = r.bytes
  })
})

test('merchant negative-IN inventory scope reads direct then exact substitute from the same draft', () => {
  const stock = `Owned/Sector/0/0/Container/${OUTSIDE}.json`,
    calls: { id: string; script: unknown }[] = []
  let stagedStock: readonly number[] = [3608, 9007]
  const f = stateFixture({
    inventoryNames: (id, script) => {
      calls.push({ id, script })
      return id === copyPath ? [7001] : id === stock ? stagedStock : []
    },
  })
  f.transaction(draft => {
    assert.deepEqual(draft.facts(copyPath, 0).npcAndSubstituteItemNames, [7001, 3608, 9007])
    stagedStock = [9007]
    assert.deepEqual(draft.facts(copyPath, 0).npcAndSubstituteItemNames, [7001, 9007])
  }).rollback()
  assert.deepEqual(
    calls.map(row => row.id),
    ['0', copyPath, stock, '0', copyPath, stock],
  )
  assert.ok(calls[0]!.script)
  assert.ok(calls.every(row => row.script === calls[0]!.script))
})
test('direct buyer helper rejects missing or invalid local-PC difficulty without neutral defaults', () => {
  const f = prepared(),
    stats = runtime.deriveReviewedOriginalOrdinaryStats(f.catalog, '16086.json').stats
  const context = { difficulty: 1 as const, isLocalPc: true, effectiveReaction: 33, retailPriceMultiplier: 90 }
  assert.throws(
    () => merchant.originalMerchantBuyerFacts(f.catalog, '16086.json', stats, { ...context, difficulty: 3 } as any),
    /difficulty/,
  )
  assert.throws(
    () =>
      merchant.originalMerchantBuyerFacts(f.catalog, '16086.json', stats, { ...context, isLocalPc: undefined } as any),
    /difficulty/,
  )
  assert.throws(() => merchant.originalMerchantBuyerFacts(f.catalog, '16086.json', stats, null as any), /difficulty/)
  assert.deepEqual(
    merchant.originalMerchantBuyerFacts(f.catalog, '16086.json', stats, context, {
      packedWord: 0x800000c4,
      effectiveSkillLevel: 7,
    }),
    { buyerHaggleTraining: 3, buyerHaggleEffectiveness: 38, effectiveReaction: 33, retailPriceMultiplier: 90 },
  )
  for (const input of [
    { packedWord: -1, effectiveSkillLevel: 7 },
    { packedWord: 0x100000000, effectiveSkillLevel: 7 },
    { packedWord: 4, effectiveSkillLevel: 21 },
  ])
    assert.throws(
      () => merchant.originalMerchantBuyerFacts(f.catalog, '16086.json', stats, context, input),
      /packed\/effective Haggle facts/,
    )
})

test('merchant profile rejects empty/count-only inventories, reordered children and detached ammo cache', () => {
  const f = prepared(),
    mutate = (change: (actor: any) => void) => {
      const catalog = structuredClone(f.catalog)
      change(catalog.actors[1])
      assert.throws(() => merchant.reviewOriginalGaylin(catalog, npcPath), /merchant profile/)
    }
  mutate(a => (a.fields.CRITTER_INVENTORY_NUM = 0))
  mutate(a => (a.fields.CRITTER_INVENTORY_LIST_IDX = null))
  mutate(a => {
    const rows = a.fields.CRITTER_INVENTORY_LIST_IDX.entries
    ;[rows[0].bytes, rows[1].bytes] = [rows[1].bytes, rows[0].bytes]
    ;[rows[0].value, rows[1].value] = [rows[1].value, rows[0].value]
  })
  mutate(a => {
    a.references.find((r: any) => r.field === 'CRITTER_ARROWS').target = childPath(0)
  })
})
