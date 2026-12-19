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
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs,readAuthorityOriginalNpcMotionItemFlagsInputs,readAuthorityOriginalNpcTurnInputs,readAuthorityOriginalNpcTurnItemFlagsInputs,captureOriginalNpcMotionInputSourceBaseline} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceRestore,prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        "export {default as SourceWorld} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission,bindAuthorityOriginalEditorNpcMotion} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {peekAuthorityOriginalNpcCurrentAid} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {readOwnershipTerrainFlags} from './server/authority/InventoryOwnership'",
        "export {default as ItemTransactions,coordinateAuthorityItemLifecycleDraft,readAuthorityItemFinalCandidate,readAuthorityItemFinalCandidateOwnershipFlags} from './server/authority/AuthorityItemTransactions'",
        "export {default as Lifecycle} from './server/authority/AuthorityItemLifecycle'",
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
      sourcefile: 'source-npc-item-flags-tests.ts',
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
async function fixture(t: import('node:test').TestContext, motionItemOccupancy = false) {
  const f = await createOriginalNpcMotionWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      sourceBlitScale: 100,
      npcInventory: true,
      motionOccupancy: motionItemOccupancy,
      motionItemOccupancy,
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
    inputs = new api.NpcInputs(inputOptions)
  t.after(() => inputs.dispose())
  return {
    ...f,
    inputs,
    inputOptions,
    held: f.ownership.ownedEntries(f.lukan.sourcePath).map((row: any) => f.ownership.itemView(row.id).entity),
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

function nativeHeldFlags(f: any) {
  const records = new Map(
    f.held.map((entity: any) => [
      entity,
      {
        entity,
        base: entity.base,
        item: entity.item,
        path: entity.sourcePath,
        id: entity.id,
        prototype: entity.base.prototype,
        supplier: f.manager.sourceDocumentIdentity(entity),
        lease: f.manager.captureEntityAllocation(entity),
        proof: f.sources.maps
          .find((row: any) => row.mapId === entity.map.id)
          .proof.objects.find((row: any) => row.census.relativePath === entity.sourcePath),
      },
    ]),
  )
  f.ownership.bindNativeItemProfile((entity: any) => {
    const row: any = records.get(entity)
    if (!row) return false
    const supplier = f.manager.sourceDocumentIdentity(entity)
    return (
      row.lease.isCurrent() &&
      entity === row.entity &&
      entity.base === row.base &&
      entity.item === row.item &&
      entity.sourcePath === row.path &&
      entity.id === row.id &&
      entity.base.prototype === row.prototype &&
      row.proof.census.type === entity.base.type &&
      row.proof.census.prototypeId === row.prototype &&
      entity.item.weight === row.proof.effectiveFields.ITEM_WEIGHT &&
      entity.item.magicWeightAdj === 0 &&
      supplier === row.supplier
    )
  })
}

// This suite reaches real revoked-draft finalization and Engine rollback/tails.
// The narrow held-item test reviewer authenticates already encoded source
// allocations; the actual Ownership writer mints every proof and Flags object.
function contributor(options: any = {}) {
  return {
    allocations: () => [],
    seal: () => ({
      preflight() {},
      apply() {
        if (options.itemFault) throw Error('owned item metadata apply fault')
      },
      rollback() {},
    }),
    publish() {
      if (options.publicationFault) throw Error('owned item observer fault')
    },
    discard() {},
  }
}
async function itemFixture(t: import('node:test').TestContext) {
  const f = await fixture(t, true)
  nativeHeldFlags(f)
  const transactions = new api.ItemTransactions(f.ownership, f.manager)
  transactions.bindScriptEngine(f.engine)
  const originalFinalize = f.engine.host.finalizeDraft,
    originalWorld = f.engine.host.prepareFinalizedWorld,
    observed: any[] = []
  let inspect: ((context: any) => void) | undefined,
    duringApply: (() => void) | undefined,
    boundPhase: ((phase: string) => void) | undefined,
    lateFault = false,
    last: any
  f.engine.host.finalizeDraft = (draft: any, context: any) => {
    transactions.finalizeDraft(draft)
    originalFinalize(draft, context)
  }
  f.engine.host.prepareFinalizedWorld = (draft: any, phase: any) => {
    const value = transactions.finalCandidate(draft)
    if (!value) return originalWorld(draft, phase)
    const item = api.readAuthorityItemFinalCandidate(value, transactions),
      reference = f.references.prepareUniverse(item.entityRegistry, f.mint(item.registration), item.registration),
      context = {
        transactions,
        value,
        draft,
        references: f.references,
        allocations: reference.allocations,
        registry: item.entityRegistry,
      }
    try {
      inspect?.(context)
    } catch (error) {
      reference.discard()
      throw error
    }
    let binding: any
    try {
      binding = f.inputs.prepareItemFlagsBinding(context)
    } catch (error) {
      reference.discard()
      throw error
    }
    last = { context, binding, reference }
    const participants: any[] = [
      reference,
      ...(duringApply
        ? [
            {
              preflightApply() {},
              apply() {
                duringApply!()
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ]
        : []),
      ...(binding ? [binding] : []),
      ...(boundPhase
        ? [
            {
              preflightApply() {
                boundPhase!('prepared')
              },
              apply() {
                boundPhase!('installed')
              },
              preflightRollback() {},
              rollback() {
                boundPhase!('undo')
              },
              publish() {
                boundPhase!('publication')
              },
              discard() {},
            },
          ]
        : []),
    ]
    if (lateFault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('owned late item derived fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    const world = api.prepareAuthorityWorldCommit(participants)
    let started = false,
      published = false
    return {
      rollbackBarrier: true,
      preflightApply() {
        world.preflightApply()
      },
      apply() {
        started = true
        world.apply()
      },
      preflightRollback() {
        world.preflightRollback()
      },
      rollback() {
        world.rollback()
      },
      publish() {
        published = true
        world.publish()
      },
      discard() {
        world.discard()
        // Engine discards the final common participant after every earlier
        // physical rollback, and before ItemTransactions discards its proof.
        if (started && !published && binding) {
          boundPhase?.('rewound')
          binding.rollbackComplete()
          observed.push(
            api.readOwnershipTerrainFlags(
              api.readAuthorityItemFinalCandidateOwnershipFlags(value, transactions, {
                draft,
                engine: f.engine,
                ownership: f.ownership,
              }),
              f.manager,
              f.manager.entities,
            ).epoch,
          )
        }
      },
    }
  }
  return {
    ...f,
    transactions,
    observed,
    get last() {
      return last
    },
    inspect(action: ((context: any) => void) | undefined) {
      inspect = action
    },
    duringApply(action: (() => void) | undefined) {
      duringApply = action
    },
    boundPhase(action: ((phase: string) => void) | undefined) {
      boundPhase = action
    },
    lateFault(value: boolean) {
      lateFault = value
    },
  }
}
function contribute(f: any, draft: any, options: any = {}) {
  f.transactions.contribute(draft, contributor(options))
}
function moveKey(f: any, draft: any, to: string) {
  const key = f.held.find((row: any) => row.base.type === 'Key'),
    view = f.ownership.itemView(key.sourcePath, draft)
  contribute(f, draft)
  const removal = f.ownership.stageForcedRemoval(key.sourcePath, view.parent, draft)
  f.ownership.stageItemInsertion(key.sourcePath, to, 0, draft, removal)
  return key
}
function touchItems(f: any, draft: any, options: any = {}) {
  contribute(f, draft, options)
  f.ownership.markGoldInventoryChanged(draft)
}

test('same-registry item receipt adopts genuine Flags for every initial item, including an unheld Key later returned', async t => {
  const f = await itemFixture(t),
    registry = f.manager.entities,
    epoch = api.readAuthorityResourceRevision(f.resources).split('/')[0],
    key = f.held.find((row: any) => row.base.type === 'Key'),
    armor = f.held.find((row: any) => row.base.type === 'Armor'),
    initial = f.inputs.read(f.lukan)
  const out = f.prepare((draft: any) => {
    assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.npc, draft), 0xd0302000)
    moveKey(f, draft, '0')
    assert.equal(f.inputs.read(f.lukan, draft).weight, 50, 'same active draft sees the genuine ownership candidate')
  })
  const first = f.last.binding
  assert.ok(first)
  assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
  assert.equal(
    api.peekAuthorityOriginalCurrentAid(f.aid, f.npc),
    0xd0302000,
    'existing pure AID fence stays independent of Input quarantine',
  )
  out.commit()
  assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
  out.flushEffects()
  assert.deepEqual(out.publicationErrors, [])
  assert.equal(f.inputs.read(f.lukan).weight, 50)
  assert.equal(key.item.parent, f.player.sourcePath)
  const unheldFlags = key.base.flags,
    armorFlags = armor.base.flags
  commit(f.prepare((draft: any) => touchItems(f, draft)))
  assert.notEqual(key.base.flags, unheldFlags, 'genuine writer replaces the now-unheld initial item Flags too')
  assert.notEqual(armor.base.flags, armorFlags)
  const back = f.prepare((draft: any) => {
    moveKey(f, draft, f.lukan.sourcePath)
  })
  commit(back)
  assert.equal(f.inputs.read(f.lukan).weight, initial.weight)
  assert.equal(key.item.parent, f.lukan.sourcePath)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(api.readAuthorityResourceRevision(f.resources).split('/')[0], epoch)
  first.discard()
  assert.throws(() => first.apply(), /expired/)
})

test('same-registry item quarantine survives derived undo until the actual outer physical rewind and permits retry', async t => {
  const f = await itemFixture(t),
    registry = f.manager.entities,
    before = f.inputs.read(f.lukan),
    key = f.held.find((row: any) => row.base.type === 'Key'),
    flags = key.base.flags
  f.lateFault(true)
  const failed = f.prepare((draft: any) => {
    moveKey(f, draft, '0')
  })
  assert.throws(() => failed.commit(), /owned late item derived fault/)
  assert.deepEqual(f.observed, [2])
  assert.equal(key.base.flags === flags, true)
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.inputs.read(f.lukan), before)
  f.lateFault(false)
  const tx = f.prepare((draft: any) => {
      moveKey(f, draft, '0')
    }),
    work = f.last.binding
  tx.commit()
  assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
  tx.rollback()
  assert.deepEqual(f.observed, [2, 2])
  assert.equal(key.base.flags === flags, true)
  assert.deepEqual(f.inputs.read(f.lukan), before)
  assert.throws(() => work.rollbackComplete(), /expired/)
  commit(
    f.prepare((draft: any) => {
      moveKey(f, draft, '0')
    }),
  )
  assert.equal(f.inputs.read(f.lukan).weight, 50)
})

test('never-started item metadata failure and prepared discard release only after genuine Ownership rewind', async t => {
  const f = await itemFixture(t),
    before = f.inputs.read(f.lukan),
    flags = f.held.map((row: any) => row.base.flags)
  const prepared = f.prepare((draft: any) => touchItems(f, draft))
  prepared.rollback()
  assert.deepEqual(f.inputs.read(f.lukan), before)
  const failed = f.prepare((draft: any) => touchItems(f, draft, { itemFault: true }))
  assert.throws(() => failed.commit(), /owned item metadata apply fault/)
  assert.equal(
    f.held.every((row: any, index: number) => row.base.flags === flags[index]),
    true,
  )
  assert.deepEqual(f.inputs.read(f.lukan), before)
  commit(f.prepare((draft: any) => touchItems(f, draft)))
  assert.deepEqual(f.inputs.read(f.lukan), before)
})

test('fresh prepared candidate, exact owner/draft/registry/References and unmodified source Flags remain mandatory', async t => {
  const f = await itemFixture(t),
    otherTransactions = new api.ItemTransactions(f.ownership, f.manager),
    key = f.held.find((row: any) => row.base.type === 'Key')
  otherTransactions.bindScriptEngine(f.engine)
  let checks = 0
  f.inspect((context: any) => {
    for (const change of [
      { value: { ...context.value } },
      { transactions: otherTransactions },
      { draft: { ...context.draft } },
      { registry: new Map(context.registry) },
      { references: Object.create(api.References.prototype) },
      { allocations: { ...context.allocations } },
    ]) {
      assert.throws(
        () => f.inputs.prepareItemFlagsBinding({ ...context, ...change }),
        /candidate|allocation|registry|Reference|unreviewed|expired|finalized/i,
      )
      checks++
    }
    let calls = 0
    const accessor = { ...context }
    Object.defineProperty(accessor, 'draft', {
      get() {
        calls++
        throw Error('unreached context getter')
      },
      enumerable: true,
    })
    assert.throws(() => f.inputs.prepareItemFlagsBinding(accessor), /own DATA/)
    assert.equal(calls, 0)
  })
  const tx = f.prepare((draft: any) => touchItems(f, draft)),
    work = f.last.binding,
    descriptor = Object.getOwnPropertyDescriptor(key.base, 'flags'),
    original = key.base.flags
  assert.equal(checks, 6)
  const clone = new api.Flags()
  clone.add([...original])
  assert.deepEqual([...clone], [...original])
  Object.defineProperty(key.base, 'flags', { value: clone, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => work.preflightApply(), /DATA edge changed|superseded/)
  } finally {
    if (descriptor) Object.defineProperty(key.base, 'flags', descriptor)
    else Reflect.deleteProperty(key.base, 'flags')
  }
  tx.rollback()
  f.inspect(undefined)
  assert.equal(f.inputs.read(f.lukan).weight, 51)
  assert.throws(
    () => f.inputs.prepareItemFlagsBinding(f.last.context),
    /unreviewed|expired/,
    'discarded genuine candidate never re-enters Input binding',
  )
})

test('genuine no-op creates no Flags binding and observer failure still releases a committed private rebase without replay', async t => {
  const f = await itemFixture(t),
    before = f.inputs.read(f.lukan),
    flags = f.held.map((row: any) => row.base.flags)
  const noop = f.prepare((draft: any) => contribute(f, draft))
  assert.equal(f.last.binding, undefined)
  assert.deepEqual(f.inputs.read(f.lukan), before)
  commit(noop)
  assert.equal(
    f.held.every((row: any, index: number) => row.base.flags === flags[index]),
    true,
  )
  f.engine.host.reportPublicationError = () => {}
  const tx = f.prepare((draft: any) => touchItems(f, draft, { publicationFault: true })),
    work = f.last.binding
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 1)
  assert.deepEqual(f.inputs.read(f.lukan), before)
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 1, 'irreversible publication is not replayed')
  assert.throws(() => tx.rollback(), /Published script effects/)
  work.discard()
  const next = f.prepare((draft: any) => touchItems(f, draft))
  commit(next)
  assert.deepEqual(f.inputs.read(f.lukan), before)
})

async function retiredItemFlagsReceipt() {
  const cleanup: (() => unknown)[] = [],
    lifecycle = {
      after(action: () => unknown) {
        cleanup.push(action)
      },
    } as unknown as import('node:test').TestContext,
    f = await itemFixture(lifecycle),
    tx = f.prepare((draft: any) => touchItems(f, draft)),
    receipt = f.last.binding,
    weak = [
      f.inputs,
      f.manager,
      f.map,
      f.player,
      f.lukan,
      f.held[0],
      f.resources,
      f.scripts,
      f.ownership,
      f.transactions,
      f.references,
    ].map(value => new WeakRef<object>(value))
  commit(tx)
  while (cleanup.length) await cleanup.pop()!()
  return { receipt, weak }
}
test('retaining a terminal same-registry Flags receipt releases its source world after owner disposal', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('bounded lifetime witness requires --expose-gc')
    return
  }
  const retired = await retiredItemFlagsReceipt()
  for (let turn = 0; turn < 4; turn++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  assert.equal(
    retired.weak.every(reference => reference.deref() === undefined),
    true,
  )
  assert.throws(() => retired.receipt.discard(), /owner expired/)
})

// The encoded fixture has no admitted consumable: this exercises the same
// retained Lifecycle coordinator through real native forced removal/insertion.
// The full Source Salve case remains the separate actual consumption witness.
test('retained lifecycle coordinates real same-registry Key Flags, outer rewind and repeated retry without a contributor', async t => {
  const f = await itemFixture(t),
    key = f.held.find((row: any) => row.base.type === 'Key'),
    registry = f.manager.entities,
    initial = f.inputs.read(f.lukan),
    events: any[] = [],
    invocation = { scriptId: 'owned:lifecycle-flags', triggererId: '0', playerId: '0' },
    lifecycle = new api.Lifecycle({
      ownership: f.ownership,
      transactions: f.transactions,
      invokeHook(point: number, id: string, holder: string) {
        events.push([point, id, holder])
        return true
      },
    })
  assert.equal(
    f.ownership.canDestroy(key.sourcePath),
    false,
    'the new coordinator grants no fixed Key destruction profile',
  )
  commit(
    f.prepare((draft: any) => {
      api.coordinateAuthorityItemLifecycleDraft(f.transactions, f.ownership, draft)
      const token = f.ownership.stageForcedRemoval(key.sourcePath, f.lukan.sourcePath, draft)
      f.ownership.stageItemInsertion(key.sourcePath, '0', 0, draft, token)
    }),
  )
  const baseline = f.inputs.read(f.lukan),
    flags = key.base.flags
  assert.equal(key.item.parent, f.player.sourcePath)
  assert.equal(baseline.weight, initial.weight - 1)
  // Lifecycle must retain the captured genuine entry, not a public method
  // replacement which could bypass candidate/Engine/Ownership authentication.
  const method = Object.getOwnPropertyDescriptor(f.transactions, 'coordinateLifecycleDraft')
  Object.defineProperty(f.transactions, 'coordinateLifecycleDraft', {
    configurable: true,
    value() {
      throw Error('unreached public coordinator replacement')
    },
  })
  const transfer = (draft: any) => {
    const token = lifecycle.forceRemove(key.sourcePath, '0', draft, invocation)
    f.ownership.stageItemInsertion(key.sourcePath, f.lukan.sourcePath, 0, draft, token)
  }
  try {
    f.lateFault(true)
    const failed = f.prepare(transfer)
    assert.ok(f.last.binding, 'genuine zero-allocation final candidate reaches the strict Input Flags join')
    assert.throws(() => failed.commit(), /owned late item derived fault/)
    assert.equal(key.base.flags === flags, true)
    assert.equal(key.item.parent, f.player.sourcePath)
    assert.deepEqual(f.inputs.read(f.lukan), baseline)
    assert.equal(f.manager.entities === registry, true)
    f.lateFault(false)
    const undo = f.prepare(transfer),
      receipt = f.last.binding
    undo.commit()
    assert.equal(key.base.flags !== flags, true, 'the actual Ownership writer replaced the captured initial Key edge')
    assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
    undo.rollback()
    assert.equal(key.base.flags === flags, true)
    assert.equal(key.item.parent, f.player.sourcePath)
    assert.deepEqual(f.inputs.read(f.lukan), baseline)
    assert.throws(() => receipt.rollbackComplete(), /expired/)
    commit(f.prepare(transfer))
    assert.equal(key.item.parent, f.lukan.sourcePath)
    assert.equal(f.inputs.read(f.lukan).weight, initial.weight)
    assert.equal(f.manager.entities === registry, true)
    assert.deepEqual(f.observed, [2, 2])
    assert.deepEqual(
      events,
      Array.from({ length: 3 }, () => [28, key.sourcePath, '0']),
    )
  } finally {
    if (method) Object.defineProperty(f.transactions, 'coordinateLifecycleDraft', method)
    else Reflect.deleteProperty(f.transactions, 'coordinateLifecycleDraft')
  }
})

test('retained lifecycle null/veto paths preserve epochs and reject copied owners, unbound or inactive drafts', async t => {
  const f = await itemFixture(t),
    key = f.held.find((row: any) => row.base.type === 'Key'),
    registry = f.manager.entities,
    revision = f.references.allocationRevision(),
    flags = f.held.map((row: any) => row.base.flags),
    before = f.inputs.read(f.lukan),
    snapshot = f.ownership.checkpointStates(),
    invocation = { scriptId: 'owned:lifecycle-veto', triggererId: '0', playerId: '0' },
    events: number[] = [],
    options = {
      ownership: f.ownership,
      transactions: f.transactions,
      invokeHook(point: number) {
        events.push(point)
        return false
      },
    }
  assert.throws(
    () => new api.Lifecycle({ ...options, ownership: { ...f.ownership } }),
    /another genuine item coordinator/,
  )
  assert.throws(
    () => new api.Lifecycle({ ...options, transactions: Object.create(api.ItemTransactions.prototype) }),
    /another genuine item coordinator/,
  )
  const lifecycle = new api.Lifecycle(options)
  let savedDraft: any
  const noop = f.prepare((draft: any) => {
    savedDraft = draft
    lifecycle.destroy(null, draft, invocation)
    lifecycle.destroy(key.sourcePath, draft, invocation)
  })
  assert.equal(f.transactions.finalCandidate(savedDraft), null, 'Destroy2 veto never enrolls a new registration')
  assert.equal(f.last === undefined, true)
  commit(noop)
  assert.deepEqual(events, [2])
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(
    f.held.every((row: any, index: number) => row.base.flags === flags[index]),
    true,
  )
  assert.deepEqual(f.ownership.checkpointStates(), snapshot)
  assert.deepEqual(f.inputs.read(f.lukan), before)
  const unbound = new api.ItemTransactions(f.ownership, f.manager)
  assert.throws(
    () => f.prepare((draft: any) => api.coordinateAuthorityItemLifecycleDraft(unbound, f.ownership, draft)),
    /bound Script engine/,
  )
  assert.throws(
    () => api.coordinateAuthorityItemLifecycleDraft(f.transactions, f.ownership, savedDraft),
    /draft|active/i,
  )
  const fake = { guard: (action: () => unknown) => action(), enlist() {} }
  assert.throws(() => api.coordinateAuthorityItemLifecycleDraft(f.transactions, f.ownership, fake), /active draft/)
  assert.deepEqual(f.ownership.checkpointStates(), snapshot)
  assert.equal(f.references.allocationRevision() === revision, true)
})

// The real sealed ItemTransactions candidate and prepared References/Input
// receipt are the authority here; a copied draft or an ordinary reserved read
// cannot substitute for their exact BEFORE-phase association.
test('prepared same-registry Flags turn reads require the genuine retained draft and recheck current Source facts', async t => {
  const f = await itemFixture(t),
    expected = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan)
  let draft: any
  const read = () => api.readAuthorityOriginalNpcTurnItemFlagsInputs(f.inputs, f.lukan, draft)
  assert.throws(read, /prepared exact item Flags turn read/)
  const tx = f.prepare((current: any) => {
    draft = current
    touchItems(f, current)
  })
  assert.ok(f.last.binding)
  assert.deepEqual(read(), expected)
  assert.equal(Object.isFrozen(read()), true)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  assert.throws(() => api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  assert.throws(
    () => api.readAuthorityOriginalNpcTurnItemFlagsInputs(f.inputs, f.lukan, { ...draft }),
    /prepared exact item Flags turn read/,
  )
  assert.throws(
    () => api.readAuthorityOriginalNpcTurnItemFlagsInputs(Object.create(api.NpcInputs.prototype), f.lukan, draft),
    /genuine NPC input owner/,
  )
  assert.throws(() => api.readAuthorityOriginalNpcTurnItemFlagsInputs(f.inputs, f.player, draft), /explicitly admitted/)
  const off = Object.getOwnPropertyDescriptor(f.lukan, 'scriptOff')
  Object.defineProperty(f.lukan, 'scriptOff', { value: true, writable: true, enumerable: true, configurable: true })
  try {
    assert.throws(read, /source NPC is off or destroyed/)
  } finally {
    if (off) Object.defineProperty(f.lukan, 'scriptOff', off)
    else Reflect.deleteProperty(f.lukan, 'scriptOff')
  }
  const stats = f.lukan.critter.stats,
    speed = Object.getOwnPropertyDescriptor(stats, 'speed')
  let calls = 0
  Object.defineProperty(stats, 'speed', {
    get() {
      calls++
      throw Error('unreached item Flags turn getter')
    },
    configurable: true,
  })
  try {
    assert.throws(read, /DATA/)
    assert.equal(calls, 0)
  } finally {
    if (speed) Object.defineProperty(stats, 'speed', speed)
    else Reflect.deleteProperty(stats, 'speed')
  }
  const shadow = Object.getOwnPropertyDescriptor(f.inputs, 'readTurnItemFlags')
  Object.defineProperty(f.inputs, 'readTurnItemFlags', {
    value() {
      throw Error('replaceable method must not run')
    },
    configurable: true,
  })
  try {
    assert.deepEqual(read(), expected)
  } finally {
    if (shadow) Object.defineProperty(f.inputs, 'readTurnItemFlags', shadow)
    else Reflect.deleteProperty(f.inputs, 'readTurnItemFlags')
  }
  tx.rollback()
  assert.throws(read, /prepared exact item Flags turn read/)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), expected)
})

test('prepared Flags turn read refuses the actual installed item prefix and stays quarantined through committed undo', async t => {
  const f = await itemFixture(t),
    expected = api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan)
  let draft: any,
    installedChecks = 0
  const read = () => api.readAuthorityOriginalNpcTurnItemFlagsInputs(f.inputs, f.lukan, draft)
  // This owned fixture participant runs after the real physical item/Ownership
  // prefix and References apply, immediately before the actual Input receipt.
  f.duringApply(() => {
    installedChecks++
    assert.throws(read, /item candidate phase differs from Input binding/)
  })
  const tx = f.prepare((current: any) => {
    draft = current
    touchItems(f, current)
  })
  assert.deepEqual(read(), expected)
  tx.commit()
  assert.equal(installedChecks, 1)
  assert.throws(read, /prepared exact item Flags turn read/)
  assert.throws(() => api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  tx.rollback()
  assert.throws(read, /prepared exact item Flags turn read/)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), expected)
  f.duringApply(undefined)
  const retry = f.prepare((current: any) => {
    draft = current
    touchItems(f, current)
  })
  assert.deepEqual(read(), expected)
  commit(retry)
  assert.throws(read, /prepared exact item Flags turn read/)
  assert.deepEqual(api.readAuthorityOriginalNpcTurnInputs(f.inputs, f.lukan), expected)
})

// This fixture adds real byte-backed Lukan Motion to the existing genuine
// Ownership/ItemTransactions/Input setup. No motion or Input binding is faked.
async function editorMotionItemFixture(t: import('node:test').TestContext) {
  const cleanup: (() => unknown)[] = [],
    box: any = {},
    f = await itemFixture({
      after(close: () => unknown) {
        cleanup.push(close)
      },
    } as import('node:test').TestContext),
    root = path.resolve(__dirname, '../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'editor-held-npc-items-')),
    prior = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(async () => {
    box.motion?.dispose()
    box.content?.dispose()
    box.reader?.dispose()
    for (const close of cleanup.reverse()) await close()
    await fs.rm(directory, { recursive: true, force: true })
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  })
  const loader = new api.AssetLoader()
  f.manager.gameEngine.assetLoader = loader
  const files = new Map<string, Buffer>(),
    hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex'),
    put = (name: string, raw: Uint8Array | string) => {
      const value = Buffer.from(raw)
      files.set(name, value)
      return { path: name, sha256: hash(value) }
    },
    directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'],
    resourceRoot = 'Critter/Human/Male/Villager/None/Unarmed',
    missing = Buffer.alloc(332),
    clips: any = {}
  missing.writeUInt32LE(0x37e1, 8)
  const missingArt = { ...put('source/OriginalNpcMotion/missing.dat', missing), sourceEntry: 'art/missing.dat' }
  for (const [gait, fps, code] of [
    ['walk', 17, 'b'],
    ['run', 20, 'g'],
  ] as const) {
    const count = 3,
      frames = count * 8,
      head = 132 + 2048,
      raw = Buffer.alloc(head + frames * 28 + frames * 4)
    raw.writeUInt32LE(2, 0)
    raw.writeUInt32LE(fps, 4)
    raw.writeUInt32LE(8, 8)
    raw.writeUInt32LE(1, 12)
    raw.writeUInt32LE(1, 16)
    raw.writeInt32LE(count, 32)
    raw.writeUInt32LE(0x00112233, 132 + 17 * 4)
    raw.writeUInt32LE(0x00332211, 132 + 1024 + 17 * 4)
    for (let rotation = 0; rotation < 8; rotation++)
      for (let frame = 0; frame < count; frame++) {
        const ordinal = rotation * count + frame,
          at = head + ordinal * 28,
          delta = (
            [
              [0, -6],
              [10, -5],
              [10, 1],
              [10, 5],
              [0, 6],
              [-10, 5],
              [-10, -1],
              [-10, -5],
            ] as const
          )[rotation]!
        raw.writeUInt32LE(2, at)
        raw.writeUInt32LE(2, at + 4)
        raw.writeUInt32LE(4, at + 8)
        raw.writeInt32LE(1, at + 12)
        raw.writeInt32LE(2, at + 16)
        raw.writeInt32LE(delta[0], at + 20)
        raw.writeInt32LE(delta[1], at + 24)
        raw.fill(17, head + frames * 28 + ordinal * 4, head + frames * 28 + (ordinal + 1) * 4)
      }
    const sourceEntry = 'art/critter/hmm/hmmv1xa' + code + '.ART',
      resource = resourceRoot + '/' + (gait === 'walk' ? 'Walk' : 'Run'),
      built = buildArtAtlases(raw, sourceEntry, resource)
    clips[gait] = {
      source: { ...put('source/OriginalNpcMotion/hmmv1xa' + code + '.ART', raw), sourceEntry },
      meta: put('Gfx/2D/' + resource + '/Meta.json', JSON.stringify(built.meta)),
      stages: built.sheets
        .filter(sheet => sheet.paletteSlot === 1)
        .map(sheet => ({
          rotation: directions.indexOf(sheet.direction),
          stage: put('Gfx/2D/' + resource + '/1/' + sheet.direction + '/Stage.json', JSON.stringify(sheet.stage)),
          texture: put('Gfx/2D/' + resource + '/1/' + sheet.direction + '/Sprite.png', sheet.png),
        })),
    }
  }
  const owner = f.lightContent.owners.find((row: any) => row.sourcePath === f.lukan.sourcePath)
  put(
    'rules/OriginalNpcMotion.json',
    JSON.stringify({
      format: 'openarcanum-original-npc-motion',
      version: 1,
      profile: 'selected-source-npc17106-walk-run-content-v1',
      actors: [
        {
          actorId: f.lukan.sourcePath,
          sourceSha256: owner.envelope.record.sourceSha256,
          prototypeSha256: owner.envelope.prototype.sourceSha256,
          missingArt,
          clips,
        },
      ],
    }),
  )
  for (const [name, raw] of files) {
    const destination = path.join(directory, name)
    await fs.mkdir(path.dirname(destination), { recursive: true })
    await fs.writeFile(destination, raw)
  }
  const capture = api.captureContentIdentity(loader, { dataPath: directory }),
    reader = (box.reader = api.captureOriginalNpcMotionContentReader(capture, loader)),
    content = (box.content = await api.loadOriginalNpcMotionContent({
      manager: f.manager,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      catalog: f.source.value,
      reader,
      lightContent: f.lightContent,
    })),
    motion = (box.motion = new api.NpcMotion({
      manager: f.manager,
      maps: f.maps,
      map: f.map,
      player: f.player,
      actor: f.lukan,
      scripts: f.scripts,
      resources: f.resources,
      references: f.references,
      lights: f.lights,
      catalog: f.source.value,
      inputs: f.inputs,
      content,
    }))
  api.bindAuthorityOriginalEditorNpcMotion(f.admission, motion, f.lukan)
  capture.finish(f.map.id)
  return Object.assign(f, { motion, motionContent: content })
}

test('genuine Editor row tails use installed NPC words while sealed item Flags stay quarantined through fault undo and retry', async t => {
  const f = await editorMotionItemFixture(t),
    before = f.inputs.read(f.lukan),
    motionBefore = f.motion.snapshot(),
    flags = f.held.map((row: any) => row.base.flags),
    registry = f.manager.entities,
    at = { low: f.lukan.base.location.y, high: f.lukan.base.location.x },
    range = { from: at, target: f.lukan, targetLocation: at, range: 0 },
    physical = () => {
      assert.equal(f.admission.rangeAllows(range), true)
      assert.equal(api.peekAuthorityOriginalNpcCurrentAid(f.motion, f.lukan), f.motionContent.sourceAid)
      assert.equal(f.admission.diagnostics().activeQueries, 0)
    },
    action = (draft: any) => {
      // The real Editor operation records #row tails before finalization seals
      // the actual same-registry item binding held by this SAME Input owner.
      assert.equal(f.admission.rangeAllows(range, draft), true)
      touchItems(f, draft)
    }
  f.lateFault(true)
  const failed = f.prepare(action)
  try {
    assert.ok(f.last.binding)
    assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
    physical()
    assert.throws(() => failed.commit(), /owned late item derived fault/)
  } finally {
    failed.rollback()
  }
  assert.deepEqual(f.inputs.read(f.lukan), before)
  assert.deepEqual(f.motion.snapshot(), motionBefore)
  assert.equal(
    f.held.every((row: any, index: number) => row.base.flags === flags[index]),
    true,
  )
  assert.equal(f.manager.entities === registry, true)
  f.lateFault(false)
  const applied = f.prepare(action)
  try {
    assert.ok(f.last.binding)
    assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
    physical()
    applied.commit()
    assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
    physical()
  } finally {
    applied.rollback()
  }
  assert.deepEqual(f.inputs.read(f.lukan), before)
  assert.deepEqual(f.motion.snapshot(), motionBefore)
  assert.equal(
    f.held.every((row: any, index: number) => row.base.flags === flags[index]),
    true,
  )
  const retry = f.prepare(action)
  try {
    assert.throws(() => f.inputs.read(f.lukan), /nonreentrant/)
    physical()
    commit(retry)
  } catch (error) {
    retry.rollback()
    throw error
  }
  assert.deepEqual(f.inputs.read(f.lukan), before)
  assert.deepEqual(f.motion.snapshot(), motionBefore)
  assert.equal(
    f.held.every((row: any, index: number) => row.base.flags !== flags[index]),
    true,
    'successful actual publication adopts the genuine new item Flags',
  )
  assert.equal(f.manager.entities === registry, true)
  physical()
})

// The actual sealed candidate and Input reservation own these read phases.
// No current draft is reactivated, and the complete carrying census is fresh.
test('full Motion item Flags reads follow genuine prepared installed publication and outer-undo phases', async t => {
  const f = await itemFixture(t),
    initial = api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan),
    phases: string[] = []
  let draft: any, after: any
  const read = () => api.readAuthorityOriginalNpcMotionItemFlagsInputs(f.inputs, f.lukan, draft),
    quarantine = () =>
      assert.throws(() => api.readAuthorityOriginalNpcMotionInputs(f.inputs, f.lukan), /binding is nonreentrant/)
  assert.equal(read(), undefined, 'only absence of the private item binding permits ordinary fallback')
  f.duringApply(() => {
    quarantine()
    assert.throws(
      read,
      /live item Flags Motion phase/,
      'physical candidate installed before Input receipt is not an admitted read phase',
    )
  })
  f.boundPhase((phase: string) => {
    phases.push(phase)
    quarantine()
    if (phase === 'rewound') {
      assert.throws(read, /live item Flags Motion phase/)
      return
    }
    const reading = read()
    assert.equal(Object.isFrozen(reading), true)
    if (phase === 'prepared') assert.deepEqual(reading, initial)
    else {
      assert.deepEqual(reading, { ...initial, weight: initial.weight - 1 })
      after = reading
    }
  })
  const tx = f.prepare((current: any) => {
    draft = current
    moveKey(f, current, '0')
  })
  assert.deepEqual(read(), initial, 'prepared read uses current physical inventory, not the staged candidate')
  quarantine()
  tx.commit()
  quarantine()
  assert.deepEqual(read(), after)
  tx.rollback()
  assert.equal(read(), undefined)
  assert.deepEqual(f.inputs.read(f.lukan), initial)
  assert.deepEqual(phases, ['prepared', 'installed', 'undo', 'rewound'])
  phases.length = 0
  const retry = f.prepare((current: any) => {
    draft = current
    moveKey(f, current, '0')
  })
  retry.commit()
  assert.deepEqual(read(), after)
  retry.flushEffects()
  assert.deepEqual(retry.publicationErrors, [])
  assert.deepEqual(phases, ['prepared', 'installed', 'publication'])
  assert.equal(read(), undefined)
  assert.deepEqual(f.inputs.read(f.lukan), after)
  f.inputs.dispose()
  assert.throws(read, /genuine NPC input owner/)
})

test('full Motion item Flags reader refuses foreign draft owner and current Source mutations without dropping its reservation', async t => {
  const f = await itemFixture(t),
    initial = f.inputs.read(f.lukan)
  let draft: any
  const read = () => api.readAuthorityOriginalNpcMotionItemFlagsInputs(f.inputs, f.lukan, draft),
    tx = f.prepare((current: any) => {
      draft = current
      touchItems(f, current)
    })
  assert.deepEqual(read(), initial)
  assert.throws(
    () => api.readAuthorityOriginalNpcMotionItemFlagsInputs(f.inputs, f.lukan, { ...draft }),
    /exact item Flags Motion draft/,
  )
  assert.throws(
    () => api.readAuthorityOriginalNpcMotionItemFlagsInputs(Object.create(api.NpcInputs.prototype), f.lukan, draft),
    /genuine NPC input owner/,
  )
  assert.throws(
    () => api.readAuthorityOriginalNpcMotionItemFlagsInputs(f.inputs, f.player, draft),
    /explicitly admitted/,
  )
  const stats = f.lukan.critter.stats,
    speed = Object.getOwnPropertyDescriptor(stats, 'speed')
  let calls = 0
  Object.defineProperty(stats, 'speed', {
    get() {
      calls++
      throw Error('unreached full Motion item Flags getter')
    },
    configurable: true,
  })
  try {
    assert.throws(read, /DATA/)
    assert.equal(calls, 0)
  } finally {
    if (speed) Object.defineProperty(stats, 'speed', speed)
    else Reflect.deleteProperty(stats, 'speed')
  }
  const shadow = Object.getOwnPropertyDescriptor(f.inputs, 'readMotionItemFlags')
  Object.defineProperty(f.inputs, 'readMotionItemFlags', {
    value() {
      throw Error('replaceable full Motion reader must not run')
    },
    configurable: true,
  })
  try {
    assert.deepEqual(read(), initial)
  } finally {
    if (shadow) Object.defineProperty(f.inputs, 'readMotionItemFlags', shadow)
    else Reflect.deleteProperty(f.inputs, 'readMotionItemFlags')
  }
  assert.throws(() => f.inputs.read(f.lukan), /binding is nonreentrant/)
  tx.rollback()
  assert.equal(read(), undefined)
  assert.deepEqual(f.inputs.read(f.lukan), initial)
  commit(
    f.prepare((current: any) => {
      draft = current
      touchItems(f, current)
    }),
  )
  assert.equal(read(), undefined)
})
