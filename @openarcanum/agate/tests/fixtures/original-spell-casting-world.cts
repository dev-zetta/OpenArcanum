// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine owned world/Manager/reference/resource fixture for controller tests.
// Admission/component delegates remain explicitly controlled by each test.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { originalItemSpellWorld } =
  require('./original-item-spell-world.cts') as import('./original-item-spell-world.cts').OriginalItemSpellWorldFixtures
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./original-item-spell150.cts') as import('./original-item-spell150.cts').OwnedItemSpell150Fixtures
const attrs = {
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  willpower: 8,
  perception: 8,
  charisma: 8,
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function originalSpellCastingWorld(
  api: any,
  t: import('node:test').TestContext,
  options: { slots?: readonly [number, number, number, number, number] } = {},
) {
  const f = await originalItemSpellWorld(api, options.slots ? { spellSlots: options.slots } : {})
  let id = '',
    item: any
  const target = [...f.manager.entities.values()].find((entity: any) => entity.base.type === 'Npc') as any
  assert.ok(target)
  f.actor.critter.progressionSupported = true
  f.actor.critter.combatSupported = true
  target.critter.combatSupported = true
  const progression = new api.Progression(f.actor, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attrs },
  })
  const rules = api.parseCombatRules({
    format: 'openarcanum-combat',
    version: 1,
    actorId: '16086.json',
    seed: 1,
    actors: [
      { id: '0', label: 'Owned player', side: 'player', meleeSkill: 0, dodgeSkill: 0, normalResistance: 0 },
      {
        id: target.sourcePath,
        label: 'Owned target',
        side: 'hostile',
        meleeSkill: 0,
        dodgeSkill: 0,
        normalResistance: 0,
        armorClass: 0,
        attributes: attrs,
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
  const published: unknown[] = [],
    resources = new api.Resources({
      map: f.map,
      player: f.actor,
      progression,
      ownedRules: rules,
      assertDraft: (draft: any) => f.scripts.engine.assertDraft(draft),
      publishVitals: (rows: unknown[]) => {
        published.push(...rows)
      },
    })
  const maps = new Map([['Owned', f.map]])
  api.bindAuthorityWorld(maps, f.map)
  const initial = api.captureAuthorityReferenceInitialWorld({
    manager: f.manager,
    maps,
    player: f.actor,
    modernInitial: [...f.manager.entities.values()].filter(entity => entity !== f.actor),
    contentIdentity: 'a'.repeat(64),
  })
  const mint = (value?: any) =>
      api.captureAuthorityReferenceUniverse({
        initial,
        itemBirths: f.itemBirths,
        ...(value ? { itemCandidate: { transactions: f.gold.transactions, value } } : {}),
      }),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: mint(),
      namespace: '1'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: 'Owned', nativeMapId: 1 }),
    })
  const spellList = ownedItemSpell150Source(),
    names = ownedItemSpell150Names(),
    files = new Map([
      ['Source/SpellList.mes', spellList],
      ['Source/MagicTech.mes', names],
    ])
  const content = await api.loadOriginalItemSpellContent(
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
  )
  const optionsFor = (overrides = {}) => ({
    manager: f.manager,
    map: f.map,
    player: f.actor,
    references,
    ownership: f.ownership,
    merchant: f.host,
    scripts: f.scripts,
    resources,
    content,
    ...overrides,
  })
  const runs = new api.Runs(optionsFor())
  let lateFault = false,
    skipCaptureJoin = false
  let extraParticipants: ((draft: any, references: any, registry: any) => readonly any[]) | null = null
  f.scripts.engine.host.prepareFinalizedWorld = (draft: any) => {
    resources.finalizeDraft(draft)
    const value = f.gold.transactions.finalCandidate(draft),
      candidate = value && api.readAuthorityItemFinalCandidate(value, f.gold.transactions),
      registry = candidate?.entityRegistry ?? f.manager.entities,
      prefix = runs.captures(draft),
      refs = references.prepareUniverse(
        registry,
        mint(value),
        candidate?.registration,
        skipCaptureJoin ? undefined : prefix,
      ),
      run = runs.prepareFinalizedWorld(draft, refs, registry)
    const participants = [
      refs,
      ...(run ? [run] : []),
      ...(extraParticipants?.(draft, refs, registry) ?? []),
      ...(lateFault
        ? [
            {
              preflightApply() {},
              apply() {
                throw Error('controlled late run failure')
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ]
        : []),
    ]
    return api.prepareAuthorityWorldCommit(participants)
  }
  const birth = f.prepare((draft: any) => {
    id = f.itemBirths.create(10059, 'Owned', [20, 22], draft)
  })
  commit(birth)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation).ok, true)
    }),
  )
  item = f.manager.entities.get(id)
  assert.ok(item)
  const prepare = (action: (draft: any) => void) => f.prepare(action)
  const consume = (draft: any) => {
    runs.stageConsumed(item, draft)
    f.lifecycle.destroy(item.sourcePath, draft, f.invocation)
  }
  t.after(() => {
    runs.dispose()
    resources.clear()
    references.dispose()
    initial.dispose()
    content.dispose()
    f.close?.()
  })
  return {
    f,
    item,
    target,
    references,
    resources,
    content,
    runs,
    prepare,
    consume,
    optionsFor,
    published,
    mint,
    fault(value = true) {
      lateFault = value
    },
    skipJoin(value = true) {
      skipCaptureJoin = value
    },
    onFinalized(review: (draft: any, references: any, registry: any) => readonly any[]) {
      extraParticipants = review
    },
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function prepareRestore(
  q: Awaited<ReturnType<typeof originalSpellCastingWorld>>,
  image: unknown,
  referenceImage = q.references.snapshot(),
  resourceImage = q.resources.snapshot(),
) {
  const resources = q.resources.prepareRestore(resourceImage, resourceImage.clockMs),
    registry = q.f.manager.entities,
    references = q.references.prepareRestore(referenceImage, registry, q.mint())
  try {
    const runs = q.runs.prepareRestore(image, { references, resources, registry })
    return {
      runs,
      references,
      resources,
      apply() {
        resources.preflightApply()
        references.preflightApply()
        runs.preflightApply()
        resources.apply()
        references.apply()
        runs.apply()
      },
      publish() {
        runs.publish()
        references.publish()
        resources.publish()
        runs.discard()
        references.discard()
        resources.discard()
      },
      rollback() {
        runs.preflightRollback()
        references.preflightRollback()
        resources.preflightRollback()
        runs.rollback()
        references.rollback()
        resources.rollback()
        runs.discard()
        references.discard()
        resources.discard()
      },
    }
  } catch (error) {
    references.discard()
    resources.discard()
    throw error
  }
}
function consumedRun(q: Awaited<ReturnType<typeof originalSpellCastingWorld>>) {
  let token: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
      q.consume(draft)
    }),
  )
  return token
}

export interface OriginalSpellCastingWorldFixtures {
  originalSpellCastingWorld: typeof originalSpellCastingWorld
  commit: typeof commit
  prepareRestore: typeof prepareRestore
  consumedRun: typeof consumedRun
}
module.exports = { originalSpellCastingWorld, commit, prepareRestore, consumedRun }
