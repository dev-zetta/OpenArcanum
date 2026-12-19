// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine item-source/birth, script, references, run, native-goal, owned combat
// and source-backed902 playback owners. Geometry is deliberately the actual
// native self-range/ray early-return path, not a full source-world ray witness.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalItemSpellWorld } =
  require('./fixtures/original-item-spell-world.cts') as import('./fixtures/original-item-spell-world.cts').OriginalItemSpellWorldFixtures
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
const { createSpellEyeCandyFixture } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const entry = `export {AuthorityServer} from './server/authority/AuthorityServer';
    export {default as Ai} from './server/authority/AuthorityAi'; export {default as Terrain} from './server/authority/AuthorityCritterTerrainState';
    export {default as Backend} from './server/authority/AuthorityOwnedItemSpellBackend';
    export {default as Combat} from './server/authority/AuthorityCombat'; export {default as Equipment} from './server/authority/AuthorityEquipment';
    export {parseEquipmentRules} from './shared/equipment/Equipment'; export {parseCharacterSkillsRules} from './shared/character/CharacterSkills';
    export {default as Casting} from './server/authority/AuthorityOriginalSpellCasting'; export {default as AuthoritySpellEyeCandy} from './server/authority/AuthoritySpellEyeCandy';
    export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'; export {default as ObjectLights} from './server/authority/AuthorityObjectLights';
    export {loadOriginalScriptEyeCandyContent} from './server/authority/OriginalScriptEyeCandyContent';
    export {default as Facts} from './server/authority/AuthoritySpellActorFacts'; export * from './server/authority/AuthoritySpellActorFacts';
    export {originalSpellRangeAllows,originalSpellRayAllows} from './server/authority/OriginalSpellAdmission';
    export {loadOriginalSpellGoalContent} from './server/authority/OriginalSpellGoalContent'; export {loadOriginalSpellEyeCandyContent} from './server/authority/OriginalSpellEyeCandyContent';
    export {default as OriginalMerchantInventoryHost,readOriginalItemSpellSource} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid'; export {default as Manager} from './shared/entity/Manager';
    export {default as InventoryOwnership,prepareOwnWrites} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer'; export {initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement'; export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityReferenceUniverse';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'; export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit';
    export {default as Runs} from './server/authority/AuthorityOriginalSpellRuns'; export {default as Progression} from './server/authority/CharacterProgression'; export {parseCombatRules} from './shared/combat/Combat';
    export {loadOriginalItemSpellContent} from './server/authority/OriginalItemSpellContent';
    export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'; export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`
  const result = await build({
    stdin: {
      contents: entry,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-item-spell-backend.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const attributes = () => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function row(bytes: Buffer, index: number, callback: number, yes: number, no = 0x90000000, params = [0, -1, -1]) {
  const at = 32 + index * 32
  bytes.writeUInt32LE(callback, at)
  params.forEach((value, i) => bytes.writeInt32LE(value, at + 4 + i * 4))
  bytes.writeUInt32LE(no, at + 16)
  bytes.writeUInt32LE(yes, at + 24)
}
async function goals() {
  const f = Buffer.alloc(512),
    o = Buffer.alloc(512)
  f.writeInt32LE(3)
  f.writeInt32LE(3, 4)
  f.writeInt32LE(1, 8)
  row(f, 0, 0x429b50, 2, 0x90000000, [0, 1, -1])
  row(f, 1, 0x429bc0, 3, 0x90000000, [0, 1, -1])
  row(f, 2, 0x4246c0, 0x7000001b, 0x90000000, [-1, -1, -1])
  o.writeInt32LE(3)
  o.writeInt32LE(4, 4)
  row(o, 0, 0x431320, 2)
  row(o, 1, 0x429f00, 0x90000000, 3, [11, -1, -1])
  row(o, 2, 0x429c80, 0x90000000, 0x90000000, [11, -1, -1])
  row(o, 14, 0x429cd0, 0, 0x90000000, [0, 11, 1])
  return api.loadOriginalSpellGoalContent(
    {
      format: 'openarcanum-original-spell-goals',
      version: 1,
      profile: 'original-item-spell-goals-v1',
      sources: {
        friendly: { path: 'owned/f.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: hash(f) },
        ordinary: { path: 'owned/o.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: hash(o) },
      },
    },
    { readBytes: async (name: string) => (name === 'owned/f.bin' ? f : o) },
  )
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
async function fixture(
  t: import('node:test').TestContext,
  slots?: readonly [number, number, number, number, number],
  retirement?: () => void,
) {
  const f = await originalItemSpellWorld(api, slots ? { spellSlots: slots } : {})
  // This world is explicitly authored. The real original-source item remains
  // independently admitted; only the PC's combat/skill/equipment policy opts in.
  f.actor.critter.progressionSupported = true
  f.actor.critter.combatSupported = true
  f.actor.critter.equipmentSupported = true
  f.actor.addComponent('Visual', {
    classes: { current: { type: 'Critter', armor: 'Underwear', weapon: 'Unarmed', shield: 'None' } },
  })
  const target = [...f.manager.entities.values()].find((actor: any) => actor.base.type === 'Npc') as any
  target.critter.combatSupported = true
  target.base.flags.remove(['Off', 'Invulnerable'])
  const skillRules = api.parseCharacterSkillsRules({
      format: 'openarcanum-character-skills',
      version: 1,
      profile: 'original-skill-points-v1',
      actorId: '16086.json',
      baseline: { points: Array(16).fill(0), technologyPoints: 0 },
    }),
    progression = new api.Progression(
      f.actor,
      {
        version: 2,
        actorId: '16086.json',
        profile: 'neutral-human',
        baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
      },
      null,
      skillRules,
    )
  progression.bindQuests(new Map())
  let combat: any
  progression.bindEncounters({}, () => combat?.completedEncounterIds ?? [])
  const equipment = new api.Equipment(
      f.map,
      f.ownership,
      progression,
      api.parseEquipmentRules({
        format: 'openarcanum-equipment',
        version: 1,
        actorId: '16086.json',
        baseArmorClass: 0,
        items: [],
      }),
    ),
    rules = api.parseCombatRules({
      format: 'openarcanum-combat',
      version: 1,
      actorId: '16086.json',
      seed: 1,
      actors: [
        { id: '0', label: 'Owned healer', side: 'player', meleeSkill: 0, dodgeSkill: 0, normalResistance: 0 },
        {
          id: target.sourcePath,
          label: 'Owned partner',
          side: 'hostile',
          meleeSkill: 0,
          dodgeSkill: 0,
          normalResistance: 0,
          armorClass: 0,
          attributes: attributes(),
          level: 1,
        },
      ],
      animations: [{ weapon: 'Unarmed', frameCount: 4, actionFrame: 2 }],
      encounters: [],
      criticalEffects: {
        profile: 'owned-mundane',
        damage: [],
        stunChance: 0,
        stunDurationMs: 1,
        knockdownChance: 0,
        knockdownDurationMs: 1,
        knockoutChance: 0,
      },
    })
  combat = new api.Combat(f.map, f.actor, progression, equipment, rules, {
    canAttackActor: () => true,
    rewardWrites: () => [],
    assertDraft: (draft: any) => f.scripts.engine.assertDraft(draft),
  })
  const resources = combat.resources,
    maps = new Map([['Owned', f.map]])
  api.bindAuthorityWorld(maps, f.map)
  const initial = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.actor,
      modernInitial: [...f.manager.entities.values()].filter(actor => actor !== f.actor),
      contentIdentity: 'a'.repeat(64),
    }),
    mint = (value?: any) =>
      api.captureAuthorityReferenceUniverse({
        initial,
        itemBirths: f.itemBirths,
        ...(value ? { itemCandidate: { transactions: f.gold.transactions, value } } : {}),
      }),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: mint(),
      namespace: '7'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: 'Owned', nativeMapId: 1 }),
    })
  const spellList = ownedItemSpell150Source(),
    names = ownedItemSpell150Names(),
    files = new Map([
      ['Source/SpellList.mes', spellList],
      ['Source/MagicTech.mes', names],
    ]),
    content = await api.loadOriginalItemSpellContent(
      {
        format: 'openarcanum-original-item-spells',
        version: 1,
        profile: 'original-item-spell-150-v1',
        sources: {
          spellList: { path: 'Source/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(spellList) },
          componentNames: { path: 'Source/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
        },
      },
      { readBytes: async (name: string) => files.get(name) },
    ),
    runs = new api.Runs({
      manager: f.manager,
      map: f.map,
      player: f.actor,
      references,
      ownership: f.ownership,
      merchant: f.host,
      scripts: f.scripts,
      resources,
      content,
    }),
    goalContent = await goals(),
    ef = createSpellEyeCandyFixture({ castingEntries: true }),
    eyeContent = await api.loadOriginalSpellEyeCandyContent(ef.document, ef.reader),
    sf = createScriptEyeCandyFixture(),
    scriptEyeContent = await api.loadOriginalScriptEyeCandyContent(sf.document, sf.reader),
    pool = new api.EyeCandyPool({
      map: f.map,
      actors: [{ id: '0', entity: f.actor }],
      script: scriptEyeContent,
      spell: eyeContent,
      epoch: () => 1,
      assertDraft: (draft: any) => f.scripts.engine.assertDraft(draft),
    }),
    eyeCandy = new api.AuthoritySpellEyeCandy({ pool, content: eyeContent }),
    lights = new api.ObjectLights({
      manager: f.manager,
      maps,
      player: f.actor,
      scripts: f.scripts,
      ownedEmpty: {
        profile: 'owned-five-empty-light-slots-v1',
        resources,
        bindings: [{ actor: f.actor, initialRenderWord: 0 }],
      },
    }),
    facts = new api.Facts({
      manager: f.manager,
      map: f.map,
      engine: f.scripts.engine,
      resources,
      combat,
      ownedPolicy: api.OWNED_SPELL_FACTS_POLICY,
    }),
    retired: any[] = [],
    geometryReads: string[] = []
  const geometryHost = {
    sameActor: (a: any, b: any) => a === b,
    objectFlags: (actor: any) => api.readAuthoritySpellActorFacts(facts, actor).objectFlags,
    objectLocation: (actor: any) => api.readAuthoritySpellActorFacts(facts, actor).location,
  }
  // Only a self cast is granted by this test adapter. Both decisions execute
  // the native pure kernels; any request needing traversal fails explicitly.
  const admission = {
    rangeAllows(input: any, draft: any) {
      f.scripts.engine.assertDraft(draft)
      assert.equal(input.target === f.actor, true)
      geometryReads.push('range')
      return api.originalSpellRangeAllows(input, geometryHost)
    },
    rayAllows(input: any, draft: any) {
      f.scripts.engine.assertDraft(draft)
      assert.equal(input.parent === f.actor && input.target === f.actor, true)
      geometryReads.push('self-ray')
      return api.originalSpellRayAllows(input, geometryHost)
    },
  }
  const backendOptions = {
      manager: f.manager,
      map: f.map,
      player: f.actor,
      scripts: f.scripts,
      resources,
      combat,
      progression,
      ownership: f.ownership,
      admission,
      eyeCandy,
      overlayPool: pool,
      overlayLights: lights,
      retired:
        retirement ??
        ((parent: any, recipient: any, runId: number) => {
          assert.equal(parent === f.actor && recipient === f.actor, true)
          retired.push(runId)
        }),
    },
    backend = new api.Backend(backendOptions),
    caster = new api.Casting({
      manager: f.manager,
      map: f.map,
      player: f.actor,
      scripts: f.scripts,
      runs,
      references,
      content,
      goals: goalContent,
      eyeCandy: eyeContent,
      backend,
    })
  let lateFault = false,
    lightFinalizations = 0
  f.scripts.engine.host.prepareFinalizedWorld = (draft: any) => {
    combat.finalizeDraft(draft)
    if (lights.hasOverlayLightOperations(draft)) lightFinalizations++
    lights.finalizeDraft(draft)
    const value = f.gold.transactions.finalCandidate(draft),
      item = value && api.readAuthorityItemFinalCandidate(value, f.gold.transactions),
      registry = item?.entityRegistry ?? f.manager.entities,
      refs = references.prepareUniverse(registry, mint(value), item?.registration, runs.captures(draft)),
      run = runs.prepareFinalizedWorld(draft, refs, registry)
    return api.prepareAuthorityWorldCommit([
      refs,
      ...(run ? [run] : []),
      ...(lateFault
        ? [
            {
              preflightApply() {},
              apply() {
                throw Error('late owned backend fault')
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ]
        : []),
    ])
  }
  let itemId = ''
  commit(
    f.prepare((draft: any) => {
      itemId = f.itemBirths.create(10059, 'Owned', [20, 22], draft)
    }),
  )
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.nativeTransfers.transfer(itemId, '0', draft, f.invocation).ok, true)
    }),
  )
  const item = f.manager.entities.get(itemId),
    seed = resources.beginOwnedTransition()
  resources.ownedActor(seed, '0').healthDamage = 9
  const seedTx = resources.prepareOwnedTransition(seed)
  seedTx.preflightApply()
  seedTx.apply()
  seedTx.publish()
  seedTx.discard()
  const q: any = {
    f,
    combat,
    resources,
    progression,
    equipment,
    target,
    backend,
    backendOptions,
    caster,
    runs,
    references,
    eyeCandy,
    pool,
    lights,
    eyeContent,
    retired,
    geometryReads,
    item,
    lightFinalizations: () => lightFinalizations,
    start() {
      let result: any
      commit(
        f.prepare((draft: any) => {
          backend.assertUseReady(f.actor, draft)
          result = caster.stageItemUsed(item, f.actor, draft)
          runs.stageConsumed(item, draft)
          f.lifecycle.destroy(item.sourcePath, draft, f.invocation)
        }),
      )
      return result
    },
    pump(elapsed = 5, paused = false) {
      return f.prepare((draft: any) => {
        caster.advance(elapsed, paused, draft)
      })
    },
    fault(value = true) {
      lateFault = value
    },
  }
  t.after(() => {
    q.publicationCleanup?.()
    caster.dispose()
    backend.dispose()
    facts.dispose()
    eyeCandy.clear()
    lights.dispose()
    eyeContent.dispose()
    scriptEyeContent.dispose()
    goalContent.dispose()
    runs.dispose()
    references.dispose()
    initial.dispose()
    content.dispose()
    combat.clear()
    equipment.clear()
    f.close()
    files.clear()
    ef.files.clear()
    sf.files.clear()
    for (const key of Object.keys(q)) delete q[key]
  })
  return q
}

test('class backend pumps genuine49→1B and commits actual owned Heal and source-backed902 after consumption', async t => {
  const q = await fixture(t)
  assert.deepEqual(q.start(), { admitted: 1, started: 1, refused: 0 })
  assert.deepEqual(q.geometryReads, ['range', 'self-ray'])
  assert.equal(q.f.ownership.itemView(q.item.id).destroyed, true)
  assert.equal(q.resources.readCurrent('0').hitPoints, 21)
  assert.equal(q.caster.hasPending(), true)
  const tx = q.pump()
  assert.equal(q.resources.readCurrent('0').hitPoints, 21)
  assert.deepEqual(q.retired, [])
  assert.deepEqual(q.pool.drain({ epoch: 1, revision: 1, mapId: 'Owned' }), [])
  commit(tx)
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.equal(q.caster.hasPending(), false)
  assert.equal(q.runs.snapshot().pool.activeCount, 0)
  assert.deepEqual(q.retired, [0])
  const events = q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' })
  assert.equal(events.length, 1)
  assert.deepEqual(
    [events[0].namespace, events[0].event.definitionId, events[0].event.actorId, events[0].event.catalogIdentity],
    ['spell', 902, '0', q.eyeContent.identity],
  )
})
test('actual Server retirement notification discards its changed-state result and publishes once after real Heal', async t => {
  // Use the exact callback factory installed by the Server constructor. Session
  // collectors exercise actual invalidateConversations without a source-world
  // load or listener; the cast/resource/run/FX owners below remain genuine.
  const invalidated: string[] = [],
    server = new api.AuthorityServer({
      dataPath: path.resolve(__dirname, '../../../examples/combat-workshop/data'),
      mapId: 'Owned',
    })
  Object.assign(server, {
    conversations: {
      snapshots: () => [],
      invalidate(socket: unknown) {
        assert.equal(socket, undefined)
        invalidated.push('owned')
      },
    },
    originalConversations: {
      snapshots: () => [],
      invalidate(socket: unknown) {
        assert.equal(socket, undefined)
        invalidated.push('source')
        return true
      },
    },
    merchants: {
      invalidate(socket: unknown) {
        assert.equal(socket, undefined)
        invalidated.push('merchant')
        return false
      },
      invalidateOnMutation() {},
    },
  })
  const q = await fixture(t, undefined, server.itemSpellRetirementNotification()),
    publication = inventoryPublication(q, server)
  q.start()
  q.fault()
  assert.throws(() => q.pump().commit(), /late owned backend fault/)
  assert.deepEqual(invalidated, [])
  assert.equal(q.resources.readCurrent('0').hitPoints, 21)
  assert.equal(q.caster.hasPending(), true)
  q.fault(false)
  const tx = q.pump()
  tx.commit()
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.deepEqual(invalidated, [], 'retirement is deferred until publication')
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
  assert.deepEqual(invalidated, [])
  publication.publish()
  assert.deepEqual(invalidated, ['owned', 'source', 'merchant'])
  tx.flushEffects()
  publication.publish()
  assert.deepEqual(
    invalidated,
    ['owned', 'source', 'merchant'],
    'repeated flush and publication cannot replay the notification',
  )
  assert.equal(q.caster.hasPending(), false)
  assert.equal(q.runs.snapshot().pool.activeCount, 0)
  const events = q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' })
  assert.equal(events.length, 1)
  assert.equal(events[0].event.definitionId, 902)
})
test('late world fault rolls real owned Heal, goal and pool state back without FX or retirement publication', async t => {
  const q = await fixture(t)
  q.start()
  const before = JSON.stringify({
    resources: q.resources.snapshot(),
    runs: q.runs.snapshot(),
    casting: q.caster.snapshot(),
  })
  q.fault()
  assert.throws(() => q.pump().commit(), /late owned backend fault/)
  assert.equal(
    JSON.stringify({ resources: q.resources.snapshot(), runs: q.runs.snapshot(), casting: q.caster.snapshot() }),
    before,
  )
  assert.deepEqual(q.retired, [])
  assert.deepEqual(q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' }), [])
  q.fault(false)
  commit(q.pump())
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.deepEqual(q.retired, [0])
})
test('later source slots see staged full HP and commit real scalar overlay and empty-light cleanup in native order', async t => {
  const q = await fixture(t, [150, 150, 10000, 10000, 10000])
  assert.equal(q.start().started, 2)
  const tx = q.pump()
  assert.equal(q.resources.readCurrent('0').hitPoints, 21)
  assert.equal(q.pool.drain({ epoch: 1, revision: 1, mapId: 'Owned' }).length, 0)
  assert.equal(q.lightFinalizations(), 1, 'the actual light owner sealed a nonempty private draft prefix')
  commit(tx)
  // Slot1 sees slot0's staged full HP and retires during its initial admission;
  // slot0 retires after its already queued Heal/cleanup transition completes.
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.equal(q.caster.hasPending(), false)
  assert.equal(q.runs.snapshot().pool.activeCount, 0)
  assert.deepEqual(q.retired, [1, 0])
  const events = q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' })
  // The native transition cleanup and retirement cleanup both retain the
  // scratch indices; empty repeated clears remain real ordered operations.
  assert.deepEqual(
    events.map((row: any) =>
      row.namespace === 'overlay'
        ? [row.namespace, row.event.kind, row.event.index]
        : [row.namespace, row.event.definitionId],
    ),
    [
      ['spell', 902],
      ['overlay', 6, 0],
      ['overlay', 7, 0],
      ['overlay', 6, 0],
      ['overlay', 7, 0],
    ],
  )
  assert.deepEqual(
    events.map((row: any) => row.event.sequence),
    [1, 2, 3, 4, 5],
  )
  const light = q.lights.snapshot()
  assert.equal(light.owners.length, 1)
  assert.equal(light.owners[0].state.renderFlags, 0x80000000)
  assert.deepEqual(
    light.owners[0].state.fields.map((field: any) => [field.aid, field.flags, field.color]),
    Array.from({ length: 5 }, () => [0xffffffff, 0, 0]),
  )
  assert.deepEqual(light.owners[0].state.nodes, [null, null, null, null, null])
  assert.equal(light.timers.length, 0)
  assert.equal(light.lists.length, 0)
})
test('a late world fault undoes both queued runs real light writes and all overlay publications before retry', async t => {
  const q = await fixture(t, [150, 150, 10000, 10000, 10000])
  q.start()
  const image = () =>
    JSON.stringify({
      resources: q.resources.snapshot(),
      runs: q.runs.snapshot(),
      casting: q.caster.snapshot(),
      lights: q.lights.snapshot().owners.map((row: any) => ({
        render: row.state.renderFlags,
        fields: row.state.fields,
        nodes: row.state.nodes,
      })),
      timers: q.lights.snapshot().timers,
    })
  const before = image()
  q.fault()
  assert.throws(() => q.pump().commit(), /late owned backend fault/)
  assert.equal(image(), before)
  assert.equal(q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' }).length, 0)
  assert.deepEqual(q.retired, [])
  q.fault(false)
  commit(q.pump())
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.deepEqual(q.retired, [1, 0])
  assert.equal(q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' }).length, 5)
})
test('missing retirement registration and nonzero canonical Backstab fail instead of granting a guessed modifier', async t => {
  const q = await fixture(t)
  assert.throws(() => new api.Backend({ ...q.backendOptions, retired: undefined }), /retirement notification required/)
  assert.throws(
    () => new api.Backend({ ...q.backendOptions, spellStorage: 'inferred-empty' }),
    /explicit owned Spell storage policy required/,
  )
  assert.throws(
    () => new api.Backend({ ...q.backendOptions, spellStorage: 'empty-current-component' }),
    /empty current Spell component required/,
  )
  q.start()
  api.prepareOwnWrites(q.progression.skillPurchaseWrites('backstab')).apply()
  const before = q.resources.snapshot()
  assert.throws(() => q.pump(), /nonzero effective Backstab/)
  assert.deepEqual(q.resources.snapshot(), before)
  assert.deepEqual(q.retired, [])
})
test('real source Food remains held with no run or goal when early canonical skill eligibility rejects', async t => {
  const q = await fixture(t)
  assert.deepEqual(q.backend.readUseEligibility(q.f.actor), { ready: true })
  api.prepareOwnWrites(q.progression.skillPurchaseWrites('backstab')).apply()
  const before = JSON.stringify({
    runs: q.runs.snapshot(),
    casting: q.caster.snapshot(),
    ownership: q.f.ownership.checkpointStates(),
  })
  assert.equal(q.backend.readUseEligibility(q.f.actor).ready, false)
  assert.throws(() => q.start(), /nonzero effective Backstab/)
  assert.equal(
    JSON.stringify({
      runs: q.runs.snapshot(),
      casting: q.caster.snapshot(),
      ownership: q.f.ownership.checkpointStates(),
    }),
    before,
  )
  assert.equal(q.f.ownership.itemView(q.item.id).destroyed, false)
  assert.deepEqual(q.retired, [])
})
test('pre-consumption eligibility tolerates the genuine Food-removal prefix and retires no other inventory authority', async t => {
  const q = await fixture(t),
    before = q.f.ownership.inventoryOwnerView('0').entries.map((row: any) => row.id)
  assert.equal(before.includes(q.item.sourcePath), true)
  assert.equal(q.backend.readUseEligibility(q.f.actor).ready, true)
  q.start()
  assert.deepEqual(
    q.f.ownership.inventoryOwnerView('0').entries.map((row: any) => row.id),
    before.filter((id: string) => id !== q.item.sourcePath),
  )
  assert.equal(
    q.backend.readUseEligibility(q.f.actor).ready,
    true,
    'no stale held-source signature is retained by the early guard',
  )
  commit(q.pump())
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.equal(q.backend.readUseEligibility(q.f.actor).ready, false)
})
test('genuine owned idle clock uses one full entry guard and no actor facts or repeated backend inventory validation', async t => {
  const full = api.Backend.prototype.validate,
    facts = api.Backend.prototype.facts
  let fullReads = 0,
    factsReads = 0
  api.Backend.prototype.validate = function (...args: any[]) {
    fullReads++
    return Reflect.apply(full, this, args)
  }
  api.Backend.prototype.facts = function (...args: any[]) {
    factsReads++
    return Reflect.apply(facts, this, args)
  }
  t.after(() => {
    api.Backend.prototype.validate = full
    api.Backend.prototype.facts = facts
  })
  // Both public inventory routes enter this real per-call validation core.
  const q = await fixture(t),
    inventory = q.f.ownership.validateCurrentAndInventory
  let inventoryReads = 0
  q.f.ownership.validateCurrentAndInventory = function (...args: any[]) {
    inventoryReads++
    return Reflect.apply(inventory, this, args)
  }
  q.backend.validateEmptyClock()
  q.backend.validateEmptyClock()
  assert.equal(inventoryReads, 0, 'cheap guard does not enter inventory or combat ledgers')
  q.backend.validate()
  assert.ok(inventoryReads > 0, 'the spy observes actual full validation')
  const beforeFull = fullReads,
    beforeFacts = factsReads,
    tx = q.pump(2)
  assert.equal(fullReads - beforeFull, 1)
  assert.equal(factsReads, beforeFacts)
  commit(tx)
  assert.equal(fullReads - beforeFull, 1)
  assert.equal(factsReads, beforeFacts)
  assert.equal(q.caster.snapshot().goals.pumpRemainder, 2)
  q.start()
  const activeFacts = factsReads,
    activeFull = fullReads
  inventoryReads = 0
  commit(q.pump())
  assert.ok(factsReads > activeFacts)
  assert.ok(fullReads > activeFull)
  assert.ok(inventoryReads > 0)
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.equal(q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' }).length, 1)
})
test('owned empty receipts reject backend disposal, Manager replacement, current-player replacement and script-engine swap at commit', async t => {
  const other = await fixture(t)
  for (const mode of ['backend', 'manager', 'player', 'engine']) {
    const q = await fixture(t),
      before = q.caster.snapshot(),
      tx = q.pump(2),
      manager = q.f.map.entityManager,
      player = q.f.manager.entities.get(q.f.actor.id),
      engine = q.f.scripts.engine
    try {
      if (mode === 'backend') q.backend.dispose()
      if (mode === 'manager') q.f.map.entityManager = other.f.manager
      if (mode === 'player') q.f.manager.entities.set(q.f.actor.id, other.f.actor)
      if (mode === 'engine') q.f.scripts.engine = other.f.scripts.engine
      assert.throws(() => q.backend.validateEmptyClock(), {
        message:
          mode === 'backend'
            ? 'Owned item spell backend: world disposed'
            : 'Script world player binding was superseded',
      })
      assert.throws(() => tx.commit(), {
        message:
          mode === 'backend'
            ? 'Owned item spell backend: world disposed'
            : mode === 'manager'
              ? 'Authority original spell casting: world Manager changed'
              : 'Script world player binding was superseded',
      })
    } finally {
      q.f.map.entityManager = manager
      q.f.manager.entities.set(q.f.actor.id, player)
      q.f.scripts.engine = engine
    }
    if (mode !== 'backend') assert.deepEqual(q.caster.snapshot(), before, 'failed preflight installs no clock prefix')
    assert.deepEqual(q.retired, [])
    assert.equal(q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' }).length, 0)
  }
})
test('owned empty-clock late world failure rewinds native remainder without healing or publishing actor effects', async t => {
  const q = await fixture(t)
  commit(q.pump(2))
  const before = q.caster.snapshot(),
    health = q.resources.readCurrent('0').hitPoints
  q.fault()
  assert.throws(() => q.pump(2).commit(), /late owned backend fault/)
  q.fault(false)
  assert.deepEqual(q.caster.snapshot(), before)
  assert.equal(q.resources.readCurrent('0').hitPoints, health)
  assert.deepEqual(q.retired, [])
  assert.equal(q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' }).length, 0)
  commit(q.pump(2, true))
  assert.deepEqual([q.caster.snapshot().goals.clockNative, q.caster.snapshot().goals.pumpRemainder], [0, 4])
  commit(q.pump(1, true))
  commit(q.pump(1000, false))
  assert.equal(q.caster.snapshot().goals.clockNative, 2000)
})

// These publication-boundary cases use genuine Resources/Combat/Backend and
// genuine private-item annotation. Socket collectors stand in only for transport;
// the full imported retail-world listener/geometry route is separate evidence.
function inventoryPublication(
  q: any,
  server = new api.AuthorityServer({
    dataPath: path.resolve(__dirname, '../../../examples/combat-workshop/data'),
    mapId: 'Owned',
  }),
) {
  // Run the constructor so publication has its genuine private fields.
  // This owned transport fixture never starts a listener or grants Source authority.
  const events: any[] = [],
    snapshots: any[] = [],
    projection = () => server.getSnapshot(),
    sockets = new Map(
      ['owner', 'observer'].map(role => [
        role,
        {
          data: { joined: true },
          emit(name: string, value: any) {
            snapshots.push({ role, name, value })
          },
        },
      ]),
    )
  const ai = new api.Ai(q.f.map, null),
    terrain = new api.Terrain({ manager: q.f.manager, maps: q.f.map.authorityWorld.maps, player: q.f.actor })
  q.publicationCleanup = () => {
    ai.dispose()
    terrain.dispose()
  }
  Object.assign(server, {
    ais: new Map([[q.f.map.id, ai]]),
    ai,
    critterTerrainState: terrain,
    stopped: false,
    revision: 1,
    mutationRevision: 1,
    scriptEpoch: 1,
    mapId: 'Owned',
    player: q.f.actor,
    map: q.f.map,
    resources: q.resources,
    combat: q.combat,
    equipment: q.equipment,
    progression: q.progression,
    ownership: q.f.ownership,
    scripts: q.f.scripts,
    originalSpellCasting: q.caster,
    originalSpellRuns: q.runs,
    merchantInventoryHost: q.f.host,
    ownedItemSpellBackend: q.backend,
    publishedItemLifecycleRevision: q.f.ownership.lifecycleRevision,
    scriptEffects: [],
    scriptSequence: 0,
    io: {
      sockets: { sockets },
      to(room: string) {
        return {
          emit(name: string, value: any) {
            events.push({ room, name, value })
          },
        }
      },
    },
  })
  server.publishedItemSpellInventoryContext = server.itemSpellInventoryContext(projection())
  server.publishedItemSpellActionContext = server.itemSpellActionContext()
  const view = () => {
    const owned = q.f.ownership.actorInventory()
    assert.equal(owned.code, undefined)
    return server.privateItemResult({ kind: 'inventory', ...owned })
  }
  return {
    server,
    events,
    snapshots,
    view,
    publish() {
      server.publish(false)
    },
  }
}
function damage(q: any, id: string, amount: number) {
  const candidate = q.resources.beginOwnedTransition()
  q.resources.ownedActor(candidate, id).healthDamage = amount
  const tx = q.resources.prepareOwnedTransition(candidate)
  tx.preflightApply()
  tx.apply()
  tx.publish()
  tx.discard()
}
test('real controlled HP transitions refresh private spell targets full→wounded→healed without disclosing capability', async t => {
  const q = await fixture(t)
  let second = ''
  commit(
    q.f.prepare((draft: any) => {
      second = q.f.itemBirths.create(10059, 'Owned', [20, 22], draft)
    }),
  )
  commit(
    q.f.prepare((draft: any) => {
      assert.equal(q.f.nativeTransfers.transfer(second, '0', draft, q.f.invocation).ok, true)
    }),
  )
  damage(q, '0', 0)
  const p = inventoryPublication(q),
    row = (id: string) => p.view().items.find((r: any) => r.id === id)
  assert.deepEqual(row(q.item.sourcePath).use, { profile: 'original-item-spell-use-v1', targetIds: [] })
  p.publish()
  assert.equal(p.events.length, 0)
  damage(q, '0', 9)
  p.publish()
  assert.deepEqual(row(q.item.sourcePath).use.targetIds, ['0'])
  assert.equal(p.events.length, 1)
  q.start()
  p.publish()
  assert.equal(p.events.length, 2, 'consume and readiness share one existing owner invalidation per publish')
  assert.deepEqual(row(second).use.targetIds, ['0'])
  commit(q.pump())
  p.publish()
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
  assert.deepEqual(row(second).use.targetIds, [])
  assert.equal(p.events.length, 3)
  for (const event of p.events) {
    assert.equal(event.room, 'authority:owner')
    assert.equal(event.name, 'authority:inventory-invalidated')
    assert.deepEqual(Object.keys(event.value).sort(), ['epoch', 'revision', 'version'])
    assert.equal(event.value.version, AUTHORITY_PROTOCOL_VERSION)
    assert.equal(event.value.epoch, 1)
  }
  for (const event of p.snapshots) {
    // Both items were born publicly on the ground. Their approved lifecycle
    // rows remain public after pickup, as in item-lifecycle-network.test.cts.
    for (const row of event.value.itemLifecycle.objects)
      assert.deepEqual(Object.keys(row).sort(), ['destroyed', 'id', 'location', 'mapId'])
    const { itemLifecycle: _knownPublicObjects, ...state } = event.value,
      text = JSON.stringify(state)
    assert.equal(
      text.includes(q.item.sourcePath) || text.includes(second),
      false,
      'held item identities appear only in their approved public lifecycle roster',
    )
    assert.equal(
      /"(?:targetIds|use|canUse)":/.test(JSON.stringify(event.value)),
      false,
      'spell eligibility and capabilities stay in the private item response',
    )
  }
})
test('idle clocks, repeated snapshots and another genuine resource actor do not refresh owner spell capabilities', async t => {
  const q = await fixture(t),
    p = inventoryPublication(q)
  for (let i = 0; i < 3; i++) p.publish()
  assert.equal(p.events.length, 0)
  const clock = q.combat.tick(25).transaction
  clock.apply()
  clock.publish()
  clock.discard()
  p.publish()
  assert.equal(p.events.length, 0, 'ordinary clock changes are excluded')
  damage(q, q.target.sourcePath, 1)
  p.publish()
  assert.equal(p.events.length, 0, 'global resource sequences and unrelated NPC HP are excluded')
  damage(q, '0', 10)
  p.publish()
  assert.equal(p.events.length, 1)
  p.publish()
  assert.equal(p.events.length, 1)
  const current = q.resources.readCurrent('0')
  assert.equal(current.hitPoints, 20)
  assert.deepEqual(p.view().items.find((r: any) => r.id === q.item.sourcePath).use.targetIds, ['0'])
})
test('genuine controlled stunned Hit→Stand changes revoke then renew the held item-spell target list', async t => {
  const q = await fixture(t),
    p = inventoryPublication(q),
    image = q.combat.snapshot()
  image.actors.find((r: any) => r.id === '0').stunUntilMs = 1
  const restore = q.combat.prepareRestore(image, image.clockMs)
  restore.apply()
  restore.publish()
  restore.discard()
  p.publish()
  assert.equal(q.backend.readUseEligibility(q.f.actor).ready, false)
  assert.deepEqual(p.view().items.find((r: any) => r.id === q.item.sourcePath).use.targetIds, [])
  assert.equal(p.events.length, 1)
  const tick = q.combat.tick(1).transaction
  tick.apply()
  tick.publish()
  tick.discard()
  p.publish()
  assert.equal(q.backend.readUseEligibility(q.f.actor).ready, true)
  assert.deepEqual(p.view().items.find((r: any) => r.id === q.item.sourcePath).use.targetIds, ['0'])
  assert.equal(p.events.length, 2)
})

test('stun expiry under overlapping ordinary Hit renews private targets without a public combat change or mutation revision', async t => {
  const q = await fixture(t),
    p = inventoryPublication(q),
    image = q.combat.snapshot(),
    self = image.actors.find((r: any) => r.id === '0')
  self.stunUntilMs = 1
  self.hitUntilMs = 100
  const restore = q.combat.prepareRestore(image, image.clockMs)
  restore.apply()
  restore.publish()
  restore.discard()
  p.publish()
  assert.equal(q.combat.publicView().actors.find((r: any) => r.id === '0').pose, 'Hit')
  assert.equal(q.backend.readUseEligibility(q.f.actor).ready, false)
  assert.deepEqual(p.view().items.find((r: any) => r.id === q.item.sourcePath).use.targetIds, [])
  assert.equal(p.events.length, 1)
  const mutation = p.server.mutationRevision,
    was = p.server.publishedItemSpellActionContext,
    tick = q.combat.tick(1)
  assert.equal(tick.changed, false, 'the real public projection still shows Hit')
  tick.transaction.apply()
  tick.transaction.publish()
  tick.transaction.discard()
  assert.equal(q.combat.publicView().actors.find((r: any) => r.id === '0').pose, 'Hit')
  assert.notEqual(
    p.server.itemSpellActionContext(),
    was,
    'the actual Server tick publication gate sees semantic readiness change',
  )
  assert.equal(q.backend.readUseEligibility(q.f.actor).ready, true)
  p.publish()
  assert.equal(p.server.mutationRevision, mutation, 'private refresh publishes a revision without a gameplay mutation')
  assert.equal(p.events.length, 2)
  assert.deepEqual(p.view().items.find((r: any) => r.id === q.item.sourcePath).use.targetIds, ['0'])
  p.publish()
  assert.equal(p.events.length, 2, 'repeated eligible Hit feedback causes no extra inventory request')
})

test('full backend validation still rejects raw ownership corruption before queued Heal or FX', async t => {
  const q = await fixture(t)
  q.start()
  const before = JSON.stringify({
      resources: q.resources.snapshot(),
      runs: q.runs.snapshot(),
      casting: q.caster.snapshot(),
    }),
    count = q.f.actor.critter.inventoryIndex
  try {
    q.f.actor.critter.inventoryIndex = count + 1
    assert.throws(() => q.backend.validate(), /inventory|ownership|count|source/i)
    assert.throws(() => q.pump(), /inventory|ownership|count|source/i)
  } finally {
    q.f.actor.critter.inventoryIndex = count
  }
  assert.equal(
    JSON.stringify({ resources: q.resources.snapshot(), runs: q.runs.snapshot(), casting: q.caster.snapshot() }),
    before,
  )
  assert.deepEqual(q.retired, [])
  assert.deepEqual(q.pool.drain({ epoch: 1, revision: 2, mapId: 'Owned' }), [])
  commit(q.pump())
  assert.equal(q.resources.readCurrent('0').hitPoints, 30)
})
