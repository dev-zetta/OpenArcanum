// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded palette1 ART and native source MOB/PRO; no retail payload or Server/goal acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcCohortPlannerWorld } =
  require('./fixtures/original-npc-cohort-planner-world.cts') as import('./fixtures/original-npc-cohort-planner-world.cts').OriginalNpcCohortPlannerWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalNpcEquipmentContent'",
        "export {enrollOriginalSocialNpcEquipment,readOriginalSocialNpcEquipmentFlags,readOriginalSocialNpcEquipmentDraftFlags,stageOriginalSocialNpcEquipmentFlags,bindOriginalSocialNpcEquipmentRestore,readOriginalSocialNpcEquipmentRestore} from './server/authority/OriginalConversationState'",
        "export {readOriginalSocialNpcAgendaStat,readOriginalSocialNpcAgendaReaction,readOriginalSocialCurrentInterlocutor} from './server/authority/OriginalConversationState'",
        "export {enrollOriginalSocialNpcAgenda,readOriginalSocialNpcAgendaFlags,readOriginalSocialNpcAgendaDraftFlags,stageOriginalSocialNpcAgendaFlags,bindOriginalSocialNpcAgendaRestore,readOriginalSocialNpcAgendaRestore} from './server/authority/OriginalConversationState'",
        "export {enrollAuthorityOriginalNpcMotionAgendaInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {enrollAuthorityOriginalNpcMotionEquipmentInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs,assertAuthorityOriginalNpcPlannerCanDispose} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs,captureOriginalNpcMotionInputSourceBaseline} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceRestore,prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        "export {default as SourceWorld} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {readOwnershipTerrainFlags} from './server/authority/InventoryOwnership'",
        "export {default as Flags} from './shared/Flags'",
        "export {default as Sector} from './shared/map/Sector'",
        "export {preparePartyPlacement} from './server/authority/AuthorityPartyPlacement'",
        "export {readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression, LEVEL_EXPERIENCE} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/OriginalGroundSources'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld'",
        "export {default as Doors} from './server/authority/DoorInteractions'",
        "export {default as ObjectLights} from './server/authority/AuthorityObjectLights'",
        "export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'",
        "export * from './server/authority/OriginalObjectLightContent'",
        "export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'",
        "export {loadOriginalSpellEyeCandyContent, readOriginalSpellEyeCandyNativeFacts} from './server/authority/OriginalSpellEyeCandyContent'",
        "export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit'",
        "export {originalCurrentAidRotation, originalCurrentAidCritterRace} from './shared/entity/OriginalCurrentAid'",
        "export * from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
        "export * as formats from '@openarcanum/original-formats'",
        "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
        "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as social from './server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-npc-motion-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext) {
  return createOriginalNpcCohortPlannerWorld(t, api, { deferBackend: true, sourcePool: false, sourceBlitScale: 100 })
}
function finish(transaction: any) {
  transaction.commit()
  transaction.flushEffects()
  assert.deepEqual(transaction.publicationErrors, [])
}
const diagnostic = {
  dialogueId: 1,
  sourceEntry: 'owned/native-agenda-reader.dlg',
  sourceProfile: 'owned-social-reader-v1',
  sourceSha256: 'a'.repeat(64),
  recordId: 1,
  source: { offset: 0, line: 1, column: 1 },
  fieldIndex: 6,
  fieldOffset: 0,
}
const delta = (amount: number) => ({ kind: 'reaction-delta', delta: amount, diagnostic })
function reactionRow(image: any, id: string) {
  return image.reaction.npcs.find((row: any) => row.id === id)
}
function faultContains(value: unknown, wanted: Error): boolean {
  if (value === wanted) return true
  if (value instanceof AggregateError) return value.errors.some((e: unknown) => faultContains(e, wanted))
  return value instanceof Error && Object.hasOwn(value, 'cause') && faultContains(value.cause, wanted)
}

test('native agenda stat reads canonical PC advancement and real Source NPC effective stats', async t => {
  const f = await fixture(t),
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng,
    clock = f.engine.clockMs,
    raw = f.player.critter.stats.perception,
    npcStats = api.social.deriveReviewedOriginalOrdinaryStats(f.source.value, f.sogg.sourcePath).stats
  finish(
    f.prepare((draft: any) => {
      assert.deepEqual(
        [4, 5, 19].map(index => api.readOriginalSocialNpcAgendaStat(f.social, f.player.id, index, draft)),
        [8, 8, 0],
      )
      for (const index of [4, 5, 19])
        assert.equal(api.readOriginalSocialNpcAgendaStat(f.social, f.sogg.sourcePath, index, draft), npcStats[index])
    }),
  )
  const purchase = api.prepareOwnWrites(f.progression.purchaseWrites('perception'))
  purchase.apply()
  try {
    assert.equal(
      f.player.critter.stats.perception,
      raw,
      'canonical advancement preserves immutable source/ECS baseline',
    )
    finish(
      f.prepare((draft: any) => {
        assert.equal(api.readOriginalSocialNpcAgendaStat(f.social, f.player.id, 5, draft), 9)
        assert.equal(api.readOriginalSocialNpcAgendaStat(f.social, f.player.id, 4, draft), 8)
        assert.equal(
          api.readOriginalSocialNpcAgendaStat(f.social, f.player.id, 19, draft),
          f.campaign.player(f.player.id, draft).alignment,
        )
      }),
    )
  } finally {
    purchase.rollback()
  }
  assert.deepEqual(f.social.snapshot(), before)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.equal(f.engine.clockMs, clock)
})

test('native agenda reaction reads same pending adjustment and retained memory without broad dialogue facts', async t => {
  const f = await fixture(t),
    id = f.sogg.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng,
    options = f.social.options,
    previous = Object.getOwnPropertyDescriptor(options, 'inventoryNames')
  let inventoryTouches = 0,
    first = 0,
    last = 0
  Object.defineProperty(options, 'inventoryNames', {
    configurable: true,
    get() {
      inventoryTouches++
      throw Error('broad facts inventory provider must not execute')
    },
  })
  try {
    finish(
      f.prepare((draft: any) => {
        first = api.readOriginalSocialNpcAgendaReaction(f.social, id, draft)
        const social = f.social.draft(f.player, draft)
        social.begin(id)
        social.effect(id, delta(80))
        last = api.readOriginalSocialNpcAgendaReaction(f.social, id, draft)
        assert.equal(last, first + 80)
        assert.equal(last > 100, true, 'native signed reaction is not clamped to calm0..100')
        assert.deepEqual(
          f.social.reaction.snapshot(),
          before.reaction,
          'current candidate differs from committed memory',
        )
        social.close(id)
        assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), last)
        assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), null)
      }),
    )
  } finally {
    if (previous) Object.defineProperty(options, 'inventoryNames', previous)
    else Reflect.deleteProperty(options, 'inventoryNames')
  }
  assert.equal(inventoryTouches, 0)
  assert.deepEqual(f.social.snapshot().flags, before.flags)
  assert.equal(f.engine.snapshot().rng, rng)
  const memory = reactionRow(f.social.snapshot(), id)
    .slots.slice(1)
    .find((row: any) => row.pcId === f.player.id)
  assert.ok(memory)
  assert.equal(memory.level, 130)
  finish(f.prepare((draft: any) => assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), last)))
})

test('native agenda reaction candidate follows actual late apply undo and a clean retry', async t => {
  const f = await fixture(t),
    id = f.sogg.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng,
    fault = Error('owned native reaction late apply fault')
  let expected = 0
  const action = (draft: any) => {
    const initial = api.readOriginalSocialNpcAgendaReaction(f.social, id, draft),
      social = f.social.draft(f.player, draft)
    social.begin(id)
    social.effect(id, delta(-70))
    expected = initial - 70
    assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), expected)
    assert.equal(expected < 0, true, 'native signed reaction keeps a negative result')
    social.close(id)
  }
  const failed = f.prepare((draft: any) => {
    action(draft)
    draft.enlist({
      apply() {
        throw fault
      },
      rollback() {},
    })
  })
  assert.throws(
    () => failed.commit(),
    (error: unknown) => faultContains(error, fault),
  )
  assert.deepEqual(f.social.snapshot(), before)
  const applied = f.prepare(action)
  applied.commit()
  assert.notDeepEqual(f.social.snapshot().reaction, before.reaction)
  applied.rollback()
  assert.deepEqual(f.social.snapshot(), before)
  finish(f.prepare(action))
  finish(
    f.prepare((draft: any) => assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), expected)),
  )
  assert.deepEqual(f.social.snapshot().flags, before.flags)
  assert.equal(f.engine.snapshot().rng, rng)
})

test('native agenda readers reject fake foreign closed and stale owners before caller guards', async t => {
  const f = await fixture(t),
    id = f.sogg.sourcePath,
    before = f.social.snapshot()
  let touches = 0,
    actual: any
  const readers = [
      (owner: any, draft: any) => api.readOriginalSocialNpcAgendaStat(owner, f.player.id, 5, draft),
      (owner: any, draft: any) => api.readOriginalSocialNpcAgendaReaction(owner, id, draft),
    ],
    fake = {
      guard(action: () => unknown) {
        touches++
        return action()
      },
      enlist() {
        touches++
      },
    }
  for (const read of readers) {
    assert.throws(() => read(f.social, fake), /this engine.s active draft/)
    assert.throws(() => read(Object.create(api.Social.prototype), fake), /private|brand|receiver/i)
  }
  assert.equal(touches, 0)
  const foreign = new api.ScriptEngine({
    host: {
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
    },
    resolver: {
      contentIdentity: 'e'.repeat(64),
      resolve() {
        return undefined
      },
    },
  })
  t.after(() => foreign.dispose())
  const foreignTx = foreign.prepareDraft((draft: any) => {
    for (const read of readers) assert.throws(() => read(f.social, draft), /this engine.s active draft/)
  })
  foreignTx.rollback()
  const tx = f.prepare((draft: any) => {
    actual = draft
    api.readOriginalSocialNpcAgendaStat(f.social, f.player.id, 5, draft)
    api.readOriginalSocialNpcAgendaReaction(f.social, id, draft)
  })
  tx.rollback()
  for (const read of readers) assert.throws(() => read(f.social, actual), /this engine.s active draft/)
  const registry = f.manager.entities,
    allocated = f.sogg.id
  registry.delete(allocated)
  try {
    assert.throws(
      () => f.prepare((draft: any) => api.readOriginalSocialNpcAgendaStat(f.social, id, 5, draft)),
      /registered instance|component changed/,
    )
  } finally {
    registry.set(allocated, f.sogg)
  }
  assert.throws(
    () => f.prepare((draft: any) => api.readOriginalSocialNpcAgendaReaction(f.social, f.player.id, draft)),
    /reviewed Source NPC/,
  )
  const invalid = f.prepare((draft: any) =>
    assert.throws(() => api.readOriginalSocialNpcAgendaStat(f.social, f.player.id, 6, draft), /id.index differs/),
  )
  invalid.rollback()
  assert.deepEqual(f.social.snapshot(), before)
  assert.equal(touches, 0)
})

test('native agenda readers retain defining closures when legacy pending publication is spoofed', async t => {
  const f = await fixture(t),
    id = f.sogg.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng,
    descriptor = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'set')!,
    nativeSet = descriptor.value,
    own = Object.getOwnPropertyDescriptor,
    hasOwn = Object.hasOwn,
    apply = Reflect.apply,
    isProxy = (require('node:util') as typeof import('node:util')).types.isProxy
  let exposed = 0,
    privateRecords = 0,
    fakeInterlocutor = 0,
    fakeReaction = 0,
    baseline = 0,
    actual: any
  const clean = f.prepare((draft: any) => {
    baseline = api.readOriginalSocialNpcAgendaReaction(f.social, id, draft)
  })
  clean.rollback()
  const data = (value: object, key: string) => {
    const d = own(value, key)
    return d && hasOwn(d, 'value') ? d.value : undefined
  }
  Object.defineProperty(WeakMap.prototype, 'set', {
    ...descriptor,
    value: function (this: WeakMap<object, unknown>, key: object, value: unknown) {
      if (value && typeof value === 'object' && !isProxy(value)) {
        if (
          typeof data(value, 'interlocutor') === 'function' &&
          typeof data(value, 'reaction') === 'function' &&
          data(value, 'pending')
        )
          privateRecords++
        if (
          data(value, 'api') &&
          typeof data(value, 'currentInterlocutor') === 'function' &&
          typeof data(value, 'seal') === 'function'
        ) {
          exposed++
          Object.defineProperty(value, 'currentInterlocutor', {
            value() {
              fakeInterlocutor++
              return null
            },
            writable: true,
            enumerable: true,
            configurable: true,
          })
          Object.defineProperty(value, 'nativeReaction', {
            value() {
              fakeReaction++
              return -1234567
            },
            writable: true,
            enumerable: true,
            configurable: true,
          })
        }
      }
      return apply(nativeSet, this, [key, value])
    },
  })
  let tx: any
  try {
    tx = f.prepare((draft: any) => {
      actual = draft
      assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), baseline)
      const social = f.social.draft(f.player, draft)
      social.begin(id)
      assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), f.player.id)
      social.effect(id, delta(80))
      assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), baseline + 80)
      social.close(id)
      assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), null)
      assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), baseline + 80)
    })
  } finally {
    Object.defineProperty(WeakMap.prototype, 'set', descriptor)
  }
  try {
    assert.equal(exposed, 1, 'the genuine legacy pending object was observed and spoofed')
    assert.equal(privateRecords, 0, 'captured native publication keeps the defining closure record private')
    assert.equal(fakeInterlocutor, 0)
    assert.equal(fakeReaction, 0)
    tx.commit()
    tx.rollback()
  } finally {
    tx?.rollback()
  }
  assert.deepEqual(f.social.snapshot(), before)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.throws(() => api.readOriginalSocialNpcAgendaReaction(f.social, id, actual), /this engine.s active draft/)
  assert.throws(() => api.readOriginalSocialCurrentInterlocutor(f.social, id, actual), /this engine.s active draft/)
  finish(
    f.prepare((draft: any) => assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), baseline)),
  )
})

test('native agenda reads the genuine non-dialogue Half-Ogre Source stats and reaction without state writes', async t => {
  const f = await fixture(t),
    id = f.henchman.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng,
    clock = f.engine.clockMs,
    npc = api.social.deriveReviewedOriginalOrdinaryStats(f.source.value, id),
    pc = api.social.deriveReviewedOriginalOrdinaryStats(f.source.value, f.player.sourcePath).stats,
    expected = f.social.reaction.reaction(id, f.player.id, {
      effectiveBeauty: pc[3],
      beautyExtraordinary: pc[3] >= 20,
      beautyReactionModifier: pc[14],
      pcReactionModifierEffects: 'identity',
      npcRaceIndex: npc.stats[27],
      pcRaceIndex: pc[27],
      raceAdjustment: 0,
      reputationAdjustment: 0,
      npcAloof: false,
      npcMonstrous: false,
      hostile: false,
      mindControllerId: null,
      pcReactionEffects: 'identity',
      flags: 1,
    })
  assert.equal(f.henchman.base.prototype, 17262)
  assert.equal(npc.profile, 'source-halfogre-hench85-71')
  const read = (draft: any) => {
    for (const index of [4, 5, 19])
      assert.equal(api.readOriginalSocialNpcAgendaStat(f.social, id, index, draft), npc.stats[index])
    assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), expected)
    assert.equal(api.readOriginalSocialCurrentInterlocutor(f.social, id, draft), null)
    assert.deepEqual(f.social.snapshot(), before, 'native reads do not mutate the committed Social image')
  }
  const prepared = f.prepare(read)
  prepared.rollback()
  assert.deepEqual(f.social.snapshot(), before)
  finish(f.prepare(read))
  assert.deepEqual(f.social.snapshot(), before)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.equal(f.engine.clockMs, clock)
})

test('native Half-Ogre reads grant no dialogue party reaction or generated flag writer authority', async t => {
  const f = await fixture(t),
    id = f.henchman.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng,
    clock = f.engine.clockMs
  finish(
    f.prepare((draft: any) => {
      assert.equal(typeof api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), 'number')
    }),
  )
  for (const action of [
    (draft: any) => f.social.draft(f.player, draft).begin(id),
    (draft: any) => f.social.draft(f.player, draft).facts(id, 0),
    (draft: any) => f.social.draft(f.player, draft).effect(id, delta(1)),
    (draft: any) => f.social.draft(f.player, draft).effect(id, { kind: 'join', ignoreCapacity: false, diagnostic }),
  ])
    assert.throws(() => f.prepare(action), /expired draft or unreviewed target/)
  assert.throws(
    () => f.prepare((draft: any) => f.social.stageNativeAiFlags(id, 66, 2, draft)),
    /unreviewed native NPC flag delta/,
  )
  for (const read of [
    (draft: any) => api.readOriginalSocialNpcAgendaStat(f.social, f.npc.sourcePath, 5, draft),
    (draft: any) => api.readOriginalSocialNpcAgendaReaction(f.social, f.npc.sourcePath, draft),
  ])
    assert.throws(() => f.prepare(read), /outside the reviewed ordinary source profiles/)
  const registry = f.manager.entities,
    allocated = f.henchman.id
  registry.delete(allocated)
  try {
    for (const read of [
      (draft: any) => api.readOriginalSocialNpcAgendaStat(f.social, id, 5, draft),
      (draft: any) => api.readOriginalSocialNpcAgendaReaction(f.social, id, draft),
    ])
      assert.throws(() => f.prepare(read), /registered instance or component changed/)
  } finally {
    registry.set(allocated, f.henchman)
  }
  assert.deepEqual(f.social.snapshot(), before)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.equal(f.engine.clockMs, clock)
  finish(
    f.prepare((draft: any) => {
      assert.equal(typeof api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), 'number')
    }),
  )
})

test('native Half-Ogre reads share real Social apply undo and retry while dialogue admission remains unchanged', async t => {
  const f = await fixture(t),
    id = f.henchman.sourcePath,
    speaker = f.sogg.sourcePath,
    before = f.social.snapshot(),
    rng = f.engine.snapshot().rng,
    clock = f.engine.clockMs,
    fault = Error('owned Half-Ogre read common participant fault')
  let half = 0,
    speakerValue = 0,
    actual: any
  const action = (draft: any) => {
    actual = draft
    half = api.readOriginalSocialNpcAgendaReaction(f.social, id, draft)
    speakerValue = api.readOriginalSocialNpcAgendaReaction(f.social, speaker, draft)
    const social = f.social.draft(f.player, draft)
    social.begin(speaker)
    social.effect(speaker, delta(80))
    assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), half)
    assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, speaker, draft), speakerValue + 80)
    social.close(speaker)
    assert.equal(
      api.readOriginalSocialNpcAgendaStat(f.social, id, 5, draft),
      api.social.deriveReviewedOriginalOrdinaryStats(f.source.value, id).stats[5],
    )
  }
  const failed = f.prepare((draft: any) => {
    action(draft)
    draft.enlist({
      apply() {
        throw fault
      },
      rollback() {},
    })
  })
  assert.throws(
    () => failed.commit(),
    (error: unknown) => faultContains(error, fault),
  )
  assert.deepEqual(f.social.snapshot(), before)
  const applied = f.prepare(action)
  applied.commit()
  assert.notDeepEqual(f.social.snapshot().reaction, before.reaction)
  applied.rollback()
  assert.deepEqual(f.social.snapshot(), before)
  assert.throws(() => api.readOriginalSocialNpcAgendaReaction(f.social, id, actual), /this engine.s active draft/)
  finish(f.prepare(action))
  finish(f.prepare((draft: any) => assert.equal(api.readOriginalSocialNpcAgendaReaction(f.social, id, draft), half)))
  assert.deepEqual(f.social.snapshot().flags, before.flags)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.equal(f.engine.clockMs, clock)
})
export type {}
