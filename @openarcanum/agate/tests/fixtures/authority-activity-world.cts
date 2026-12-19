// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/ScriptEngine/owned Combat/Resources and authored AI. This fixture
// grants no retail NPC behavior; source adapters must separately prove theirs.
const activityAssert: typeof import('node:assert/strict') = require('node:assert/strict')
const { EventEmitter: ActivityEvents } = require('node:events') as typeof import('node:events')
type ObserverCopySource = import('../../src/server/authority/OriginalNpcCopyEcs').CapturedOriginalNpcCopySource
async function authorityActivityWorld(
  api: any,
  t: import('node:test').TestContext,
  options: {
    npcId?: string
    npcPrototype?: number
    managed?: boolean
    perception?: boolean
    waypoints?: number[][]
    observer?: { sourcePath: string; source: ObserverCopySource }
    pcDocument?: any
    scriptDefinitions?: readonly any[]
    bystander?: { sourcePath: string; raw: any }
  } = {},
) {
  const npcId = options.npcId ?? 'owned/activity-practice.json',
    npcPrototype = options.npcPrototype ?? 901002,
    profileId = 'activity:practice',
    attrs = {
      strength: 8,
      dexterity: 8,
      constitution: 8,
      beauty: 8,
      intelligence: 8,
      perception: 8,
      willpower: 8,
      charisma: 8,
    }
  const docs: Record<string, any> = {
    901001: {
      Base: {
        type: 'Pc',
        prototype: 901001,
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
        progressionSupported: true,
        equipmentSupported: true,
        combatSupported: true,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
      },
      Visual: { classes: { current: { type: 'Critter', armor: 'Underwear', weapon: 'Unarmed', shield: 'None' } } },
    },
    [npcPrototype]: {
      Base: {
        type: 'Npc',
        prototype: npcPrototype,
        location: [5, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 2, damage: 0 },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: [],
        combatSupported: true,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attrs, alignment: 0 },
      },
      Npc: { flags: ['WaypointsDay'], ...(options.managed === false ? {} : { aiProfile: profileId }) },
      Spell: { flags: [] },
    },
  }
  const pcPrototype = options.pcDocument?.Base.prototype ?? 901001
  if (options.pcDocument) {
    delete docs[901001]
    docs[pcPrototype] = structuredClone(options.pcDocument)
  }
  const events = new ActivityEvents(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(docs[id])
        },
      },
    })
  const observerSource = options.observer?.source,
    observerMembers = observerSource ? [observerSource.npc, ...observerSource.children] : []
  if (observerSource) {
    for (const member of observerMembers)
      docs[String((member.raw.Base as { prototype: number }).prototype)] = structuredClone(member.raw)
    docs[pcPrototype].Critter.stats = { ...attrs, alignment: 0 }
  }
  if (options.bystander) docs[String(options.bystander.raw.Base.prototype)] = structuredClone(options.bystander.raw)
  for (const id of Object.keys(docs)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    map: any = {
      id: 'ActivityWorld',
      width: 2,
      height: 2,
      entityManager: manager,
      world: { events },
      getTile(x: number, y: number) {
        if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'Grass' })
        return tiles.get(key)
      },
      isTileBlocked(x: number, y: number) {
        return !this.getTile(x, y)?.type || this.getTile(x, y)?.blocked === true
      },
      pathFind: {
        findPath(from: any, to: any) {
          const points = [{ x: from.x, y: from.y }]
          let x = from.x,
            y = from.y
          while ((x !== to.x || y !== to.y) && points.length < 256) {
            if (x !== to.x) x += Math.sign(to.x - x)
            else y += Math.sign(to.y - y)
            points.push({ x, y })
          }
          return points
        },
      },
    }
  const player = await manager.newEntity('0', { Base: { prototype: pcPrototype } }),
    npc = await manager.newEntity('activity-npc-allocation', { Base: { prototype: npcPrototype } })
  player.sourcePath = '16086.json'
  npc.sourcePath = npcId
  player.map = map
  npc.map = map
  const sourceEntities = []
  for (const member of observerMembers) {
    const entity = await manager.newEntity(member.sourceId, structuredClone(member.raw))
    entity.map = map
    entity.sourcePath = member.sourceId
    sourceEntities.push(entity)
  }
  const observerGraph =
    observerSource &&
    api.stageOriginalNpcCopyEcs({
      source: observerSource,
      map,
      manager,
      npc: sourceEntities[0],
      children: sourceEntities.slice(1),
      id: options.observer!.sourcePath,
      birthTileWading: false,
      reviewSource: () => true,
    })
  const observer = observerGraph?.npc ?? null
  if (observerGraph) {
    const registration = manager.prepareStagedEntities(observerGraph.allocations)
    registration.apply()
    registration.publish()
    observer.npc.flags.remove('CheckWield')
  }
  const bystander = options.bystander
    ? await manager.newEntity('native-ai-bystander-allocation', {
        Base: { prototype: options.bystander.raw.Base.prototype },
      })
    : null
  if (bystander) {
    bystander.sourcePath = options.bystander!.sourcePath
    bystander.map = map
  }
  const initialObjects = [
    player,
    npc,
    ...sourceEntities,
    ...(observerGraph?.objects ?? []),
    ...(bystander ? [bystander] : []),
  ]
  for (const entity of initialObjects) {
    if (entity.item?.parent) continue
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    tile[entity.base.type] ??= Object.create(null)
    tile[entity.base.type][entity.id] = entity
  }
  const progression = new api.Progression(player, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attrs },
  })
  progression.bindQuests(new Map())
  let combat: any
  progression.bindEncounters({}, () => combat?.completedEncounterIds ?? [])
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
        const e = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
        return e
          ? {
              id,
              type: e.base.type,
              prototype: e.base.prototype,
              mapId: map.id,
              location: [e.base.location.x, e.base.location.y],
            }
          : null
      },
      isOff(id: string) {
        const e = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
        return e?.base.flags.has('Off') ?? false
      },
      prepareObjectWrites(writes: readonly unknown[]) {
        activityAssert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
      ...(options.scriptDefinitions
        ? {
            attachmentSlot(object: any, point: number) {
              const actor = [...manager.entities.values()].find(
                (row: any) => row.id === object.id || row.sourcePath === object.id,
              ) as any
              if (!actor) return null
              const lease = manager.captureEntityAllocation(actor)
              return {
                id: `${actor.sourcePath}#${point}`,
                initial: { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
                validate() {
                  activityAssert.equal(lease.isCurrent(), true)
                },
              }
            },
          }
        : {}),
      finalizeDraft(draft: any) {
        ownership.finalizeDraft(draft)
        combat.finalizeDraft(draft)
      },
    },
    resolver: {
      contentIdentity: 'owned-activity-v1',
      resolve: (id: string) => options.scriptDefinitions?.find(row => row.id === id),
    },
  })
  const rules = api.parseCombatRules({
    format: 'openarcanum-combat',
    version: 1,
    actorId: '16086.json',
    seed: 2,
    actors: [
      { id: '0', label: 'Player', side: 'player', meleeSkill: 0, dodgeSkill: 0, normalResistance: 0 },
      {
        id: npcId,
        label: 'Practice',
        side: 'hostile',
        meleeSkill: 0,
        dodgeSkill: 0,
        normalResistance: 0,
        armorClass: 0,
        attributes: attrs,
        level: 1,
      },
    ],
    animations: [{ weapon: 'Unarmed', frameCount: 6, actionFrame: 3 }],
    criticalEffects: {
      profile: 'owned-mundane',
      damage: [],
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
  const profile = {
    id: profileId,
    objectId: npcId,
    home: [5, 5],
    waypoints: options.waypoints ?? [[5, 5]],
    stepGameMs: 80,
    waypointWaitGameMs: 160,
    thinkGameMs: 80,
    leash: 4,
    switchMargin: 0.1,
    minCommitGameMs: 80,
    ...(options.perception
      ? {
          combat: { targetId: '0' },
          perception: { targetIds: ['0'], range: 3, senseGameMs: 80, lastSeenGameMs: 8000, investigateWaitGameMs: 80 },
        }
      : {}),
  }
  const aiRules = {
      format: 'openarcanum-ai-profiles',
      version: 1,
      profiles: options.managed === false ? [] : [profile],
    },
    calls = { available: 0, busy: 0, strike: 0 }
  const aiCombat = {
    available(id: string) {
      calls.available++
      return combat.isConscious(id)
    },
    busy(id: string) {
      calls.busy++
      return combat.isBusy(id)
    },
    strike(id: string, targetId: string) {
      calls.strike++
      const tx = combat.attack(id, targetId)
      tx.apply()
      tx.publish()
      tx.discard()
      return true
    },
  }
  const makeAi = () => new api.Ai(map, aiRules, new Map([['0', player]]), () => false, undefined, new Map(), aiCombat)
  const ai = makeAi(),
    extra: any[] = []
  const f: any = {
    manager,
    map,
    player,
    npc,
    npcId,
    observer,
    observerGraph,
    bystander,
    docs,
    progression,
    ownership,
    equipment,
    engine,
    combat,
    resources: combat.resources,
    ai,
    calls,
    profile,
    aiRules,
    makeAi() {
      const value = makeAi()
      extra.push(value)
      return value
    },
    prepare(action: (draft: any) => void) {
      return engine.prepareDraft(action)
    },
    wound(id: string, damage: number) {
      const candidate = combat.resources.beginOwnedTransition(),
        row = combat.resources.ownedActor(candidate, id)
      row.healthDamage = damage
      const tx = combat.resources.prepareOwnedTransition(candidate)
      tx.preflightApply()
      tx.apply()
      tx.publish()
      tx.discard()
    },
    restoreCombat(saved: any) {
      const tx = combat.prepareRestore(saved, saved.clockMs)
      tx.apply()
      tx.publish()
      tx.discard()
    },
    close() {
      ai.dispose()
      for (const value of extra) value.dispose()
      engine.dispose()
      combat.clear()
      equipment.clear()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      events.removeAllListeners()
    },
  }
  t.after(() => f.close())
  return f
}
module.exports = { authorityActivityWorld }
