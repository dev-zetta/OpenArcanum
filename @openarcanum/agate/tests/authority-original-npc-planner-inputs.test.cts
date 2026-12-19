// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded palette1 ART and native source MOB/PRO; no retail payload or Server/goal acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcMotionWorld } =
  require('./fixtures/original-npc-motion-world.cts') as import('./fixtures/original-npc-motion-world.cts').OriginalNpcMotionWorldFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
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
async function fixture(t: import('node:test').TestContext, extra: Record<string, unknown> = {}) {
  const f = await createOriginalNpcMotionWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      npcInventory: true,
      plannerFire: true,
      ...extra,
    }),
    inputOptions = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      resources: f.resources,
      ownership: f.ownership,
      catalog: f.source.value,
      groundSources: f.sources,
      actorIds: [f.lukan.sourcePath],
    },
    inputs = new api.NpcInputs(inputOptions),
    plannerOptions = { ...inputOptions, actor: f.lukan, inputs }
  delete (plannerOptions as any).actorIds
  const planner = new api.PlannerInputs(plannerOptions)
  t.after(() => {
    planner.dispose()
    inputs.dispose()
  })
  return {
    ...f,
    inputs,
    planner,
    plannerOptions,
    held: f.ownership.ownedEntries(f.lukan.sourcePath).map((row: any) => f.ownership.itemView(row.id).entity),
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(object, key, descriptor)
  else Reflect.deleteProperty(object, key)
}

test('fresh planner fire reads native equipment slot1006 rather than UI list index0 and keeps genuine source stats', async t => {
  const f = await fixture(t),
    r = api.readAuthorityOriginalNpcPlannerInputs(f.planner),
    armor = f.held.find((row: any) => row.base.type === 'Armor')
  assert.deepEqual(
    [r.profile, r.strength, r.fireResistance, r.avoidFire, r.equipment.length],
    ['selected-source-lukan17106-planner-fire-v1', 10, 3, true, 9],
  )
  assert.equal(f.ownership.inventoryOwnerView(f.lukan.sourcePath).entries[0].slot, 0)
  assert.equal(armor.item.invLocation, 1006)
  assert.deepEqual(
    r.equipment.map((row: any) => [row.slot, row.itemId, row.type]),
    Array.from({ length: 9 }, (_, i) => [1000 + i, i === 6 ? armor.sourcePath : null, i === 6 ? 'Armor' : null]),
  )
  assert.equal(Object.isFrozen(r) && Object.isFrozen(r.equipment), true)
  f.inputs.assertPlannerBindings = () => {}
  f.inputs.read = () => ({ strength: 99 })
  f.planner.read = () => ({ fireResistance: 99 })
  assert.equal(
    api.readAuthorityOriginalNpcPlannerInputs(f.planner).fireResistance,
    3,
    'captured genuine readers cannot be replaced by own callbacks',
  )
  const tx = f.prepare((draft: any) => {
    assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft).fireResistance, 3)
  })
  commit(tx)
  assert.equal(
    api.readAuthorityOriginalNpcPlannerInputs(f.planner).fireResistance,
    3,
    'passive receipt accepts a revoked real draft and releases on publication',
  )
})
test('carried Armor native slot0 is excluded while all nine native equipment slots are reviewed', async t => {
  const f = await fixture(t, { plannerArmorSlot: 0 }),
    r = api.readAuthorityOriginalNpcPlannerInputs(f.planner)
  assert.deepEqual([r.fireResistance, r.avoidFire], [0, true])
  assert.equal(
    r.equipment.every((row: any) => row.itemId === null),
    true,
  )
  assert.equal(
    f.held.find((row: any) => row.base.type === 'Armor').armor.resistanceAdjustment.fire,
    3,
    'excluded source Armor still really has fire3',
  )
})
test('native first inventory match is retained before Armor filtering rather than searching for a later Armor', async t => {
  const f = await fixture(t, { plannerFirstKey: true }),
    r = api.readAuthorityOriginalNpcPlannerInputs(f.planner),
    key = f.held.find((row: any) => row.base.type === 'Key'),
    armor = f.held.find((row: any) => row.base.type === 'Armor')
  assert.equal(
    key.item.invLocation === 1006 && armor.item.invLocation === 1006,
    true,
    'owned native byte fixture deliberately aliases one equipment slot',
  )
  assert.deepEqual([r.equipment[6].itemId, r.equipment[6].type, r.fireResistance], [key.sourcePath, 'Key', 0])
})
test('planner requires the exact genuine Input supplier tuple and refuses copied capabilities and source getters', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  for (const replacement of [
    { ownership: other.ownership },
    { inputs: other.inputs },
    { catalog: { ...f.source.value } },
    { groundSources: other.sources },
    { actor: other.lukan },
  ])
    assert.throws(
      () => new api.PlannerInputs({ ...f.plannerOptions, ...replacement }),
      /tuple|admitted|genuine|planner/i,
    )
  assert.throws(() => api.readAuthorityOriginalNpcPlannerInputs({ ...f.planner }), /genuine planner/)
  assert.throws(
    () => api.readAuthorityOriginalNpcPlannerInputs(f.planner, { guard: () => ({}) }),
    /draft|invocation|genuine/i,
  )
  const armor = f.held.find((row: any) => row.base.type === 'Armor'),
    part = armor.armor,
    before = Object.getOwnPropertyDescriptor(part, 'resistanceAdjustment'),
    actual = part.resistanceAdjustment
  Object.defineProperty(part, 'resistanceAdjustment', {
    value: { ...actual },
    writable: true,
    configurable: true,
    enumerable: true,
  })
  try {
    assert.throws(() => api.readAuthorityOriginalNpcPlannerInputs(f.planner), /DATA edge changed/)
  } finally {
    restore(part, 'resistanceAdjustment', before)
  }
  const descriptor = Object.getOwnPropertyDescriptor(actual, 'fire')
  let reads = 0
  Object.defineProperty(actual, 'fire', {
    get() {
      reads++
      throw Error('unreached resistance getter')
    },
    configurable: true,
  })
  try {
    assert.throws(() => api.readAuthorityOriginalNpcPlannerInputs(f.planner), /DATA edge changed/)
    assert.equal(reads, 0)
  } finally {
    restore(actual, 'fire', descriptor)
  }
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner).fireResistance, 3)
})
test('genuine active planner reservation refuses later source drift before commit and disposal until release', async t => {
  const f = await fixture(t),
    armor = f.held.find((row: any) => row.base.type === 'Armor'),
    actual = armor.armor.resistanceAdjustment,
    before = Object.getOwnPropertyDescriptor(actual, 'fire')
  const tx = f.prepare((draft: any) => {
    api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft)
  })
  assert.throws(() => f.planner.dispose(), /finish planner reads\/receipts/)
  Object.defineProperty(actual, 'fire', { value: 4, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => tx.commit(), /source DATA edge changed/)
  } finally {
    restore(actual, 'fire', before)
  }
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner).fireResistance, 3)
  commit(
    f.prepare((draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft)
    }),
  )
})
test('later genuine transaction apply fault releases the planner barrier after rollback and exact retry', async t => {
  const f = await fixture(t),
    before = api.readAuthorityResourceRevision(f.resources),
    seen: string[] = [],
    tx = f.prepare((draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft)
      draft.enlist({
        preflightApply() {},
        apply() {
          seen.push('apply')
          throw Error('owned later planner fault')
        },
        preflightRollback() {},
        rollback() {
          seen.push('rollback')
        },
        discard() {},
      })
    })
  assert.throws(() => tx.commit(), /owned later planner fault/)
  assert.deepEqual(seen, ['apply', 'rollback'])
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner).fireResistance, 3)
  assert.equal(
    api.readAuthorityResourceRevision(f.resources).split('/')[0],
    before.split('/')[0],
    'failed read transaction does not create a Resource generation',
  )
  commit(
    f.prepare((draft: any) => {
      api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft)
    }),
  )
})

test('native allocated sparse omission and empty magic arrays return zero without hiding equipped fire3 or carried8152', async t => {
  const f = await fixture(t, { plannerSparse: 'partial' }),
    r = api.readAuthorityOriginalNpcPlannerInputs(f.planner),
    held = f.held as any[],
    armor = held.find(row => row.base.prototype === 8090),
    carried = held.find(row => row.base.prototype === 8152),
    npc = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === f.lukan.sourcePath),
    a = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === armor.sourcePath),
    b = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === carried.sourcePath)
  assert.deepEqual(
    npc.effectiveFields.RESISTANCE_IDX.entries.map((row: any) => row.slot),
    [0],
    'base native mask owns a real damage cell but has no fire bit',
  )
  assert.equal(
    a.effectiveFields.ARMOR_MAGIC_RESISTANCE_ADJ_IDX.entries.length,
    0,
    'magic array is allocated and empty rather than fabricated NULL',
  )
  assert.deepEqual(
    [
      b.effectiveFields.ARMOR_RESISTANCE_ADJ_IDX.mask,
      b.effectiveFields.ARMOR_RESISTANCE_ADJ_IDX.entries.map((row: any) => [row.slot, row.bytes]),
    ],
    [[1, 0], [[0, '00000000']]],
    'initial8152 matches the native sparse present-damage/absent-fire pattern',
  )
  assert.deepEqual(
    [
      r.strength,
      r.fireResistance,
      r.avoidFire,
      carried.item.invLocation,
      api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan).weight,
    ],
    [10, 3, true, 0, 52],
  )
  assert.equal(r.equipment[6].itemId, armor.sourcePath)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft).fireResistance, 3)
    }),
  )
})
test('native missing fire among present other cells is zero, while a changed projected zero field remains fenced', async t => {
  const f = await fixture(t, { plannerSparse: 'empty' }),
    armor = f.held.find((row: any) => row.base.prototype === 8090),
    proof = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === armor.sourcePath),
    r = api.readAuthorityOriginalNpcPlannerInputs(f.planner)
  assert.deepEqual(
    proof.effectiveFields.ARMOR_RESISTANCE_ADJ_IDX.entries.map((row: any) => [row.slot, row.bytes]),
    [[0, '0a000000']],
  )
  assert.deepEqual(
    [r.fireResistance, r.avoidFire, armor.armor.resistanceAdjustment.damage, armor.armor.resistanceAdjustment.fire],
    [0, true, 10, 0],
  )
  const part = armor.armor.resistanceAdjustment,
    before = Object.getOwnPropertyDescriptor(part, 'fire')
  Object.defineProperty(part, 'fire', { value: 1, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => api.readAuthorityOriginalNpcPlannerInputs(f.planner), /source DATA edge changed/)
  } finally {
    restore(part, 'fire', before)
  }
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft).fireResistance, 0)
    }),
  )
})

test('planner authenticates copied, expired and genuine foreign-engine drafts before using their guard', async t => {
  const f = await fixture(t)
  let copiedGuardCalls = 0,
    expired: any,
    foreignHostReads = 0
  assert.throws(
    () =>
      api.readAuthorityOriginalNpcPlannerInputs(f.planner, {
        guard() {
          copiedGuardCalls++
          return {}
        },
      }),
    (error: any) => error.code === 'INVALID_INVOCATION',
  )
  assert.equal(copiedGuardCalls, 0, 'a caller-owned guard cannot mint planner admission')
  const prior = f.prepare((draft: any) => {
    expired = draft
  })
  prior.rollback()
  assert.throws(
    () => api.readAuthorityOriginalNpcPlannerInputs(f.planner, expired),
    (error: any) => error.code === 'INVALID_INVOCATION',
  )
  // This is a real separate engine, not a fabricated Source draft. Its owned
  // empty host is never used to read Source facts and cannot grant admission.
  const foreign = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned:foreign-planner-draft',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject() {
        foreignHostReads++
        throw Error('foreign Source lookup must remain unreached')
      },
      isOff() {
        foreignHostReads++
        throw Error('foreign Off must remain unreached')
      },
      prepareObjectWrites(writes: any[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
    },
  })
  try {
    const other = foreign.prepareDraft((draft: any) => {
      assert.throws(
        () => api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft),
        (error: any) => error.code === 'INVALID_INVOCATION',
      )
      assert.equal(draft.gameClockMs(), 0, 'rejected foreign admission does not poison a guard it never entered')
    })
    commit(other)
    assert.equal(foreignHostReads, 0)
  } finally {
    foreign.dispose()
  }
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft).fireResistance, 3)
    }),
  )
})
test('caught planner source-binding failure still poisons its real draft after exact source repair', async t => {
  const f = await fixture(t),
    original = f.manager.prototypes.get('17106'),
    replacement = f.manager.prototypes.get('17190')
  assert.equal(Boolean(original) && Boolean(replacement) && original !== replacement, true)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.manager.prototypes.set('17106', replacement)
        try {
          assert.throws(() => api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft), /canonical/)
        } finally {
          f.manager.prototypes.set('17106', original)
        }
      }),
    /canonical/,
  )
  assert.equal(f.engine.failure, null)
  assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner).fireResistance, 3)
  commit(
    f.prepare((draft: any) => {
      assert.equal(api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft).fireResistance, 3)
    }),
  )
})

test('planner disposal metadata authenticates retired genuine owners without reopening reads or pending receipts', async t => {
  const f = await fixture(t),
    checkDispose = api.assertAuthorityOriginalNpcPlannerCanDispose
  assert.equal(checkDispose(f.planner), undefined)
  assert.throws(() => checkDispose({ ...f.planner }), /genuine planner/)
  let traps = 0
  const proxy = new Proxy(f.planner, {
    get() {
      traps++
      throw Error('unreached planner proxy getter')
    },
  })
  assert.throws(() => checkDispose(proxy), /genuine planner/)
  assert.equal(traps, 0)
  const pending = f.prepare((draft: any) => {
    api.readAuthorityOriginalNpcPlannerInputs(f.planner, draft)
  })
  assert.throws(() => checkDispose(f.planner), /finish planner reads/)
  assert.throws(() => f.planner.dispose(), /finish planner reads/)
  commit(pending)
  assert.equal(checkDispose(f.planner), undefined)
  f.planner.dispose()
  assert.equal(checkDispose(f.planner), undefined)
  assert.equal(checkDispose(f.planner), undefined)
  assert.throws(() => api.readAuthorityOriginalNpcPlannerInputs(f.planner), /genuine planner/)
})
