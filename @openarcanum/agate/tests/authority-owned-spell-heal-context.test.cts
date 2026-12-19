// SPDX-License-Identifier: GPL-3.0-or-later
// Owned gameplay policy with real Manager, progression, equipment, combat,
// resource and ScriptDraft owners. No retail source-profile impersonation.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as Facts} from './server/authority/AuthoritySpellActorFacts'",
        "export * from './server/authority/AuthoritySpellActorFacts'",
        "export {default as Modifiers} from './server/authority/AuthoritySpellHealModifiers'",
        "export * from './server/authority/AuthoritySpellHealModifiers'",
        "export {default as Context} from './server/authority/AuthorityOwnedSpellHealContext'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Engine} from './shared/scripting/ScriptEngine'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
        "export {default as Ownership,prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {default as Equipment} from './server/authority/AuthorityEquipment'",
        "export {default as Combat,readAuthorityCombatSpellActor} from './server/authority/AuthorityCombat'",
        "export {parseCombatRules} from './shared/combat/Combat'",
        "export {parseEquipmentRules} from './shared/equipment/Equipment'",
        "export {parseCharacterSkillsRules} from './shared/character/CharacterSkills'",
        "export {parseCreationRules} from './shared/character/CharacterCreation'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spell-heal-context-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const NPC = 'owned/spell-partner.mob.json',
  GEAR = 'owned/spell-gear.json'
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
function creationRules() {
  const female = new Set([0, 2, 3, 6]),
    choices = Array.from({ length: 8 }, (_, race) =>
      [1, ...(female.has(race) ? [0] : [])].map(gender => ({ race, gender })),
    ).flat()
  return api.parseCreationRules({
    format: 'openarcanum-character-creation',
    version: 1,
    actorId: '16086.json',
    portraits: choices.map(({ race, gender }) => ({
      race,
      gender,
      id: `Owned-${race}-${gender}`,
      label: 'Owned portrait',
      path: `Portraits/Owned-${race}-${gender}.png`,
    })),
    appearances: choices.map(({ race, gender }) => ({
      race,
      gender,
      body: 'OwnedBody',
      artGender: gender === 0 ? 'Female' : 'Male',
      artIdentityVersion: 1,
    })),
  })
}
async function fixture(
  t: import('node:test').TestContext,
  options: {
    gear?: boolean
    slot?: number
    invLocation?: number
    skills?: boolean
    backstab?: number
    race?: number
    spell?: boolean
    spellStorage?: 'absent' | 'empty-current-component'
  } = {},
) {
  const docs: any = {
    901001: {
      Base: {
        type: 'Pc',
        prototype: 901001,
        location: [3, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 0, damage: 0 },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: [],
        progressionSupported: true,
        equipmentSupported: true,
        combatSupported: true,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
      },
      Visual: { classes: { current: { type: 'Critter', armor: 'Underwear', weapon: 'Unarmed', shield: 'None' } } },
      ...(options.spell ? { Spell: { flags: [] } } : {}),
    },
    901002: {
      Base: {
        type: 'Npc',
        prototype: 901002,
        location: [4, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 0, damage: 0 },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: [],
        combatSupported: true,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
      },
      Npc: { flags: [] },
    },
    901003: {
      Base: { type: 'Generic', prototype: 901003, location: [3, 5], offset: [0, 0], flags: ['Inventory'] },
      Item: { parent: null, invLocation: 20, flags: [], groundTransferSupported: true, weight: 1, magicWeightAdj: 0 },
    },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(docs[id])
        },
      },
    })
  for (const id of Object.keys(docs)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    map: any = {
      id: 'OwnedSpell',
      width: 2,
      height: 2,
      entityManager: manager,
      world: { events },
      getTile(x: number, y: number) {
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'Grass' })
        return tiles.get(key)
      },
    }
  const player = await manager.newEntity('0', {
      Base: { prototype: 901001 },
      Critter: {
        inventory: options.gear ? [{ id: GEAR, slot: options.slot ?? 0 }] : [],
        inventoryIndex: options.gear ? 1 : 0,
      },
    }),
    npc = await manager.newEntity('npc-allocation', { Base: { prototype: 901002 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = NPC
  player.map = map
  npc.map = map
  let gear: any
  if (options.gear) {
    gear = await manager.newEntity('gear-allocation', {
      Base: { prototype: 901003 },
      Item: { parent: '16086.json', invLocation: options.invLocation ?? 20 },
    })
    gear.sourcePath = GEAR
    gear.map = map
    const tile = map.getTile(3, 5)
    tile.Generic = Object.create(null)
    tile.Generic[gear.id] = gear
  }
  const points = Array(16).fill(0)
  points[4] = options.backstab ?? 0
  const skillRules =
    options.skills === false
      ? null
      : api.parseCharacterSkillsRules({
          format: 'openarcanum-character-skills',
          version: 1,
          profile: 'original-skill-points-v1',
          actorId: '16086.json',
          baseline: { points, technologyPoints: 0 },
        })
  const progression = new api.Progression(
    player,
    {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
    },
    options.race === undefined ? null : creationRules(),
    skillRules,
  )
  progression.bindQuests(new Map())
  let combat: any
  progression.bindEncounters({}, () => combat?.completedEncounterIds ?? [])
  if (options.race !== undefined) {
    const race = options.race,
      tx = api.prepareOwnWrites(
        progression.creationWrites({
          name: 'Owned healer',
          race,
          gender: 1,
          portraitId: `Owned-${race}-1`,
          backgroundId: 0,
          allocation: Object.fromEntries(Object.keys(attributes()).map(key => [key, 0])),
        }),
      )
    tx.apply()
  }
  const ownership = new api.Ownership(map, player),
    equipment = new api.Equipment(
      map,
      ownership,
      progression,
      api.parseEquipmentRules({
        format: 'openarcanum-equipment',
        version: 1,
        actorId: '16086.json',
        baseArmorClass: 0,
        items: [],
      }),
    )
  const engine = new api.Engine({
    host: {
      getObject(id: string) {
        const entity = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              mapId: map.id,
              location: [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      isOff(id: string) {
        const entity = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
        return entity?.scriptOff ?? entity?.base.flags.has('Off') ?? false
      },
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0, 'this fixture grants no object write')
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
      finalizeDraft(draft: any) {
        ownership.finalizeDraft(draft)
        combat.finalizeDraft(draft)
      },
    },
    resolver: { contentIdentity: 'owned-spell-context-v1', resolve: () => undefined },
  })
  const rules = api.parseCombatRules({
    format: 'openarcanum-combat',
    version: 1,
    actorId: '16086.json',
    seed: 2,
    actors: [
      { id: '0', label: 'Player', side: 'player', meleeSkill: 0, dodgeSkill: 0, normalResistance: 0 },
      {
        id: NPC,
        label: 'Partner',
        side: 'hostile',
        meleeSkill: 0,
        dodgeSkill: 0,
        normalResistance: 0,
        armorClass: 0,
        attributes: attributes(),
        level: 1,
      },
    ],
    animations: [{ weapon: 'Unarmed', frameCount: 6, actionFrame: 3 }],
    criticalEffects: {
      profile: 'owned-mundane',
      damage: [{ chance: 100, percent: 50 }],
      stunChance: 0,
      stunDurationMs: 8000,
      knockdownChance: 0,
      knockdownDurationMs: 8000,
      knockoutChance: 0,
    },
    encounters: [],
  })
  combat = new api.Combat(map, player, progression, equipment, rules, {
    canAttackActor: () => true,
    rewardWrites: () => [],
    assertDraft: (draft: any) => engine.assertDraft(draft),
  })
  const resources = combat.resources,
    factsOptions = {
      manager,
      map,
      engine,
      resources,
      combat,
      player,
      ownedPolicy: api.OWNED_SPELL_FACTS_POLICY,
      spellStorage: options.spellStorage,
    },
    facts = new api.Facts(factsOptions),
    modifierOptions = { engine, player, resources, progression, actorFacts: facts },
    modifiers = new api.Modifiers(modifierOptions),
    contextOptions = {
      manager,
      map,
      player,
      engine,
      resources,
      combat,
      progression,
      ownership,
      actorFacts: facts,
      modifiers,
      policy: api.OWNED_SPELL_FACTS_POLICY,
      spellStorage: options.spellStorage,
    }
  let context: any
  // Spell-presence rejection is tested at the reader; normal worlds construct
  // the full context and never have that unsupported component.
  if (!options.spell || options.spellStorage === 'empty-current-component') context = new api.Context(contextOptions)
  const f: any = {
    manager,
    map,
    player,
    npc,
    gear,
    progression,
    ownership,
    equipment,
    engine,
    combat,
    resources,
    facts,
    modifiers,
    context,
    factsOptions,
    modifierOptions,
    contextOptions,
    prepare: (action: (draft: any) => void) => engine.prepareDraft(action),
    seed(hp = 0, ft = 0) {
      const candidate = resources.beginOwnedTransition(),
        row = resources.ownedActor(candidate, '0')
      row.healthDamage = hp
      row.fatigueDamage = ft
      row.fatigueRecoveryAtMs = ft > 0 && hp <= 30 ? 80000 : null
      const tx = resources.prepareOwnedTransition(candidate)
      tx.preflightApply()
      tx.apply()
      tx.publish()
      tx.discard()
    },
    statuses(changes: Record<string, number>) {
      const saved = combat.snapshot()
      Object.assign(
        saved.actors.find((row: any) => row.id === '0'),
        changes,
      )
      const tx = combat.prepareRestore(saved, saved.clockMs)
      tx.apply()
      tx.publish()
      tx.discard()
    },
    close() {
      context?.dispose()
      modifiers.dispose()
      facts.dispose()
      engine.dispose()
      combat.clear()
      equipment.clear()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      events.removeAllListeners()
      for (const key of Reflect.ownKeys(f)) Reflect.deleteProperty(f, key)
    },
  }
  t.after(() => f.close())
  return f
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('owned actor facts use actual current flags and canonical resource damage, without a source profile grant', async t => {
  const f = await fixture(t)
  f.seed(9, 4)
  f.player.base.flags.add('Invisible')
  f.player.critter.flags.add(['IsConcealed', 'Mechanical', 'NoSlip'])
  const state = api.readAuthoritySpellActorFacts(f.facts, f.player)
  assert.deepEqual(
    [
      state.profile,
      state.type,
      state.hitPointDamage,
      state.objectFlags,
      state.critterFlags,
      state.critterFlags2,
      state.spellFlags,
    ],
    ['owned-combat', 15, 9, 8192 + 512, 0x20000001, 0x1000, 0],
  )
  assert.deepEqual(state.location, { low: 5, high: 3 })
  assert.equal(Object.isFrozen(state) && Object.isFrozen(state.location), true)
  assert.deepEqual([f.player.base.health.damage, f.resources.readCurrent('0').hitPoints], [0, 21])
})
test('genuine combat statuses distinguish stun and prone from the shared Hit pose', async t => {
  const f = await fixture(t)
  f.statuses({ stunUntilMs: 4000, knockdownUntilMs: 5000, hitUntilMs: 1000 })
  const state = api.readAuthoritySpellActorFacts(f.facts, f.player),
    status = api.readAuthorityOwnedSpellActorStatus(f.facts, f.player)
  assert.deepEqual(
    [state.critterFlags, status.stunned, status.prone, status.hit, status.clockMs],
    [0x20, true, true, true, 0],
  )
  const tx = f.combat.tick(5000).transaction
  tx.apply()
  tx.publish()
  tx.discard()
  assert.deepEqual(
    [api.readAuthoritySpellActorFacts(f.facts, f.player).critterFlags, f.facts.isProne(f.player)],
    [0, false],
  )
})
test('fatigue unconsciousness is not sleeping, and signed canonical HP controls the dead fact', async t => {
  const f = await fixture(t)
  f.seed(0, 30)
  assert.deepEqual(
    [f.resources.readCurrent('0').life, api.readAuthoritySpellActorFacts(f.facts, f.player).sleeping],
    ['unconscious', false],
  )
  f.seed(31, 0)
  assert.equal(api.readAuthoritySpellActorFacts(f.facts, f.player).dead, true)
})
test('missing policy, present Spell ledger, sleeping and unmapped flags fail explicitly', async t => {
  const f = await fixture(t),
    withoutPolicy = new api.Facts({ ...f.factsOptions, ownedPolicy: undefined })
  t.after(() => withoutPolicy.dispose())
  assert.throws(() => withoutPolicy.read(f.player), /explicit authored combat policy/)
  const spell = await fixture(t, { spell: true })
  assert.throws(() => spell.facts.read(spell.player), /Spell component/)
  f.player.critter.flags.add('Sleeping')
  assert.throws(() => f.facts.read(f.player), /sleeping/)
  f.player.critter.flags.remove('Sleeping')
  f.player.critter.flags.add('InventedFlag')
  assert.throws(() => f.facts.read(f.player), /unmapped current critter/)
})
test('private provider readers reject clones, foreign resources and allocation reuse', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(() => api.readAuthoritySpellActorFacts(Object.create(api.Facts.prototype), f.player), /genuine/)
  assert.throws(() => api.assertAuthoritySpellActorFacts(f.facts, other.resources), /resource owner differs/)
  assert.throws(() => f.facts.read(other.player), /allocation|actor/)
  const prior = f.manager.prototypes.get('901001')
  f.manager.prototypes.set('901001', f.manager.prototypes.get('901002'))
  assert.throws(() => f.facts.read(f.player), /changed|superseded/)
  f.manager.prototypes.set('901001', prior)
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 901001 } })
  replacement.sourcePath = '16086.json'
  replacement.map = f.map
  assert.throws(() => f.facts.read(replacement), /allocation|changed|superseded/)
})
test('effective canonical Backstab zero closes the native modifier branch, while purchased ranks cannot be shadowed away', async t => {
  const f = await fixture(t)
  let value: any
  const tx = f.prepare((draft: any) => {
    value = api.readAuthoritySpellHealModifiers(f.modifiers, f.player, f.npc, draft)
  })
  assert.deepEqual(value, { flags: 0 })
  commit(tx)
  api.prepareOwnWrites(f.progression.skillPurchaseWrites('backstab')).apply()
  f.progression.effectiveSkill = () => 0
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.modifiers.read(f.player, f.npc, draft)
      }),
    /nonzero effective Backstab/,
  )
})
test('a created racial build uses the current canonical effective skill and absent skills never imply zero', async t => {
  const created = await fixture(t, { race: 6 })
  let context: any
  const tx = created.prepare((draft: any) => {
    context = created.context.prepare(created.player, created.player, draft)
  })
  assert.equal(context.flags, 0)
  commit(tx)
  assert.equal(created.progression.effectiveSkill('backstab'), 0)
  assert.equal(created.progression.effectiveSkill('melee'), 2)
  const legacy = await fixture(t, { skills: false })
  assert.throws(
    () =>
      legacy.prepare((draft: any) => {
        legacy.modifiers.read(legacy.player, legacy.npc, draft)
      }),
    /provider unavailable/,
  )
})
test('foreign drafts are authenticated before their guard getter and modifier receipts reject later skill changes', async t => {
  const f = await fixture(t)
  let touched = 0
  const fake = Object.create(null)
  Object.defineProperty(fake, 'guard', {
    get() {
      touched++
      throw Error('must not invoke')
    },
  })
  assert.throws(() => f.modifiers.read(f.player, f.npc, fake), /draft|capability|transaction/i)
  assert.equal(touched, 0)
  const tx = f.prepare((draft: any) => {
    f.modifiers.read(f.player, f.npc, draft)
  })
  api.prepareOwnWrites(f.progression.skillPurchaseWrites('backstab')).apply()
  assert.throws(() => tx.commit(), /nonzero effective Backstab/)
})
test('real owned unarmed context and living tail stage one canonical heal without a Social catalog', async t => {
  const f = await fixture(t, { gear: true })
  f.seed(9, 0)
  let context: any
  const tx = f.prepare((draft: any) => {
    context = f.context.prepare(f.player, f.player, draft)
    f.combat.healHp('0', 20, draft)
    f.context.assertLivingTargetTail(f.player, draft)
  })
  assert.deepEqual(context, { flags: 0, weapon: null, skill: 2, range: 1, targetLocation: { low: 5, high: 3 } })
  assert.equal(f.resources.readCurrent('0').hitPoints, 21)
  commit(tx)
  assert.equal(f.resources.readCurrent('0').hitPoints, 30)
  assert.equal(f.player.base.health.damage, 0)
})
test('raw native owner count and wield1004 are checked independently of physical grid coordinates', async t => {
  const hole = await fixture(t, { gear: true, slot: 2 })
  assert.throws(
    () =>
      hole.prepare((draft: any) => {
        hole.context.prepare(hole.player, hole.player, draft)
      }),
    /repair/,
  )
  const wield = await fixture(t, { gear: true, invLocation: 1004 })
  assert.throws(
    () =>
      wield.prepare((draft: any) => {
        wield.context.prepare(wield.player, wield.player, draft)
      }),
    /wielded/,
  )
  const count = await fixture(t, { gear: true })
  count.player.critter.inventoryIndex = 2
  assert.throws(
    () =>
      count.prepare((draft: any) => {
        count.context.prepare(count.player, count.player, draft)
      }),
    /repair|count|ownership/i,
  )
})
test('late transaction failure restores owned resources and context guards reject pre-commit inventory drift', async t => {
  const f = await fixture(t, { gear: true })
  f.seed(9, 0)
  const before = f.resources.snapshot()
  const tx = f.prepare((draft: any) => {
    f.context.prepare(f.player, f.player, draft)
    f.combat.healHp('0', 20, draft)
    f.context.assertLivingTargetTail(f.player, draft)
    draft.enlist({
      apply() {
        throw Error('late owned failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late owned failure/)
  assert.deepEqual(f.resources.snapshot(), before)
  const stale = f.prepare((draft: any) => {
    f.context.prepare(f.player, f.player, draft)
  })
  f.gear.item.invLocation = 22
  assert.throws(() => stale.commit(), /inventory.*changed|inventory differs|Item content changed/)
  assert.deepEqual(f.resources.snapshot(), before)
})
test('owned target tail and providers revoke on disposal and never accept an unrelated parent or owner', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.context.prepare(f.npc, f.player, draft)
      }),
    /controlled player parent/,
  )
  assert.throws(() => new api.Context({ ...f.contextOptions, actorFacts: other.facts }), /resource owner differs/)
  const tx = f.prepare((draft: any) => {
    f.context.prepare(f.player, f.player, draft)
  })
  f.modifiers.dispose()
  assert.throws(() => tx.commit(), /genuine|disposed/)
  f.facts.dispose()
  assert.throws(() => api.readAuthoritySpellActorFacts(f.facts, f.player), /genuine/)
})

test('private current eligibility is detached and requires actual wounded resources plus canonical zero Backstab', async t => {
  const f = await fixture(t, { gear: true }),
    before = f.resources.snapshot()
  assert.equal(f.context.readUseEligibility(f.player).ready, false)
  f.seed(9, 0)
  const eligible = f.context.readUseEligibility(f.player)
  assert.deepEqual(eligible, { ready: true })
  assert.equal(Object.isFrozen(eligible), true)
  assert.equal(f.progression.effectiveSkill('backstab'), 0)
  api.prepareOwnWrites(f.progression.skillPurchaseWrites('backstab')).apply()
  assert.match(f.context.readUseEligibility(f.player).reason, /nonzero effective Backstab/)
  assert.deepEqual([before.actors[0].healthDamage, f.resources.snapshot().actors[0].healthDamage], [0, 9])
})
test('early use preflight rejects real owner holes and wield1004 before the caller can enqueue or consume', async t => {
  for (const settings of [
    { gear: true, slot: 2 },
    { gear: true, invLocation: 1004 },
  ]) {
    const f = await fixture(t, settings)
    f.seed(9, 0)
    let passed = false
    assert.equal(f.context.readUseEligibility(f.player).ready, false)
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          f.context.assertUseReady(f.player, draft)
          passed = true
        }),
      /repair|wielded/,
    )
    assert.equal(passed, false)
    assert.equal(f.resources.readCurrent('0').hitPoints, 21)
  }
})
test('early use preflight reads actual stun, prone, action and life rather than a public animation', async t => {
  const f = await fixture(t)
  f.seed(9, 0)
  for (const changes of [{ stunUntilMs: 4000 }, { stunUntilMs: 0, knockdownUntilMs: 4000 }]) {
    f.statuses(changes)
    assert.equal(f.context.readUseEligibility(f.player).ready, false)
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          f.context.assertUseReady(f.player, draft)
        }),
      /standing and idle/,
    )
  }
  f.statuses({ knockdownUntilMs: 0 })
  const attack = f.combat.attack('0', NPC)
  attack.apply()
  attack.publish()
  attack.discard()
  assert.equal(f.context.readUseEligibility(f.player).ready, false)
  const unconscious = await fixture(t)
  unconscious.seed(9, 30)
  assert.equal(unconscious.context.readUseEligibility(unconscious.player).ready, false)
})
test('early use guards recheck later canonical skill and target-health changes without a cached private capability grant', async t => {
  const skills = await fixture(t)
  skills.seed(9, 0)
  assert.equal(skills.context.readUseEligibility(skills.player).ready, true)
  const pending = skills.prepare((draft: any) => {
    skills.context.assertUseReady(skills.player, draft)
  })
  api.prepareOwnWrites(skills.progression.skillPurchaseWrites('backstab')).apply()
  assert.throws(() => pending.commit(), /nonzero effective Backstab/)
  const health = await fixture(t)
  health.seed(9, 0)
  const stale = health.prepare((draft: any) => {
    health.context.assertUseReady(health.player, draft)
  })
  health.seed(0, 0)
  assert.throws(() => stale.commit(), /living wounded target|canonical resource inputs became stale/)
})
test('explicit empty-current Spell storage preserves a genuine neutral component without granting a source profile', async t => {
  const f = await fixture(t, { spell: true, spellStorage: 'empty-current-component' })
  f.seed(9, 0)
  assert.deepEqual(f.context.readUseEligibility(f.player), { ready: true })
  assert.deepEqual(
    [
      api.readAuthoritySpellActorFacts(f.facts, f.player).profile,
      api.readAuthoritySpellActorFacts(f.facts, f.player).spellFlags,
    ],
    ['owned-combat', 0],
  )
  const tx = f.prepare((draft: any) => {
    f.context.assertUseReady(f.player, draft)
  })
  commit(tx)
  assert.throws(() => api.assertAuthoritySpellActorFacts(f.facts, f.resources, 'absent'), /storage policy differs/)
})
test('constructor-minted empty Spell policy revokes on added flags, changed backing Set or component replacement', async t => {
  const f = await fixture(t, { spell: true, spellStorage: 'empty-current-component' })
  f.seed(9, 0)
  const spell = f.player.spell,
    flags = spell.flags,
    set = flags._set
  flags.add('Invisible')
  assert.equal(f.context.readUseEligibility(f.player).ready, false)
  flags.remove('Invisible')
  flags._set = new Set()
  assert.throws(() => f.facts.read(f.player), /Spell component, flags or canonical prototype changed/)
  flags._set = set
  f.player.spell = Object.create(spell)
  assert.throws(() => f.facts.read(f.player), /allocation|policy components|component/)
  f.player.spell = spell
  const pending = f.prepare((draft: any) => {
    f.context.assertUseReady(f.player, draft)
  })
  flags.add('Shielded')
  assert.throws(() => pending.commit(), /Spell|component/)
})
