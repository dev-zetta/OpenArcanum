const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {default as AuthorityCombat} from './server/authority/AuthorityCombat'; export * from './server/authority/AuthorityWorldScope'; export * from './shared/combat/Combat'; export {default as GameMap} from './shared/map/GameMap'; export {default as Entity} from './shared/entity/Entity';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'combat-tests.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const attributes = (extra = {}) => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
  ...extra,
})
const npcId = 'owned/sparring-partner.mob.json'
function rawRules(extra = {}) {
  return {
    format: 'openarcanum-combat',
    version: 1,
    actorId: '16086.json',
    seed: 2,
    actors: [
      { id: '0', label: 'Player', side: 'player', meleeSkill: 7, dodgeSkill: 0, normalResistance: 0 },
      {
        id: npcId,
        label: 'Sparring partner',
        side: 'hostile',
        meleeSkill: 7,
        dodgeSkill: 0,
        normalResistance: 0,
        armorClass: 0,
        attributes: attributes(),
        level: 1,
      },
    ],
    animations: [
      { weapon: 'Unarmed', frameCount: 6, actionFrame: 3 },
      { weapon: 'Sword', frameCount: 6, actionFrame: 3 },
    ],
    criticalEffects: {
      profile: 'owned-mundane',
      damage: [
        { chance: 10, percent: 200 },
        { chance: 30, percent: 100 },
        { chance: 60, percent: 50 },
      ],
      stunChance: 5,
      stunDurationMs: 8000,
      knockdownChance: 5,
      knockdownDurationMs: 8000,
      knockoutChance: 5,
    },
    encounters: [{ id: 'combat:sparring-partner', hostileIds: [npcId], experiencePoints: 50 }],
    ...extra,
  }
}
function flags(values: string[] = []) {
  const set = new Set(values) as Set<string> & { hasAny(values: string[]): boolean }
  set.hasAny = values => values.some(value => set.has(value))
  return set
}
function fixture(options: any = {}) {
  const raw = options.raw === null ? null : rawRules(options.raw),
    rules = api.parseCombatRules(raw),
    map: any = { width: 20, height: 20, entityManager: { entities: new Map() } }
  const player: any = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 900001, location: { x: 3, y: 5 }, flags: flags() },
    critter: { combatSupported: options.marked !== false },
  }
  const npc: any = {
    id: 'npc-runtime-id',
    sourcePath: npcId,
    map,
    base: { type: 'Npc', prototype: 900002, location: { x: 4, y: 5 }, flags: flags() },
    critter: { combatSupported: options.marked !== false },
  }
  map.entityManager.entities.set(player.id, player)
  map.entityManager.entities.set(npc.id, npc)
  if (options.secondNpcId) {
    const second = {
      id: 'second-npc-runtime-id',
      sourcePath: options.secondNpcId,
      map,
      base: { type: 'Npc', prototype: 900002, location: { x: 3, y: 6 }, flags: flags() },
      critter: { combatSupported: true },
    }
    map.entityManager.entities.set(second.id, second)
  }
  const expedition = options.world ? { ...map, id: 'Expedition', width: 2, height: 1 } : null
  if (expedition) map.id = 'Camp'
  const scope = expedition
    ? api.bindAuthorityWorld(
        new Map([
          ['Camp', map],
          ['Expedition', expedition],
        ]),
        map,
      )
    : null
  if (options.npcAway) npc.map = expedition
  const character: any = { attributes: attributes(options.attributes), level: 1 }
  const progression: any = {
    actor: player,
    supported: true,
    validateCurrent: () => character,
    combatStats: () => character,
  }
  const equipmentState: any = {
    supported: true,
    combatMode: true,
    armorClass: 0,
    ...(options.weapon ? { weapon: { ...options.weapon, strengthPenalty: options.strengthPenalty ?? 0 } } : {}),
  }
  const equipment: any = { supported: true, validateCurrent() {}, view: () => equipmentState }
  const rewards: string[][] = [],
    rewardLedger: any = { experience: 0 }
  const dependencies = {
    canAttackActor: () => options.available !== false,
    rewardWrites: (ids: string[]) => {
      rewards.push([...ids])
      return [[rewardLedger, 'experience', rewardLedger.experience + ids.length * 50]]
    },
  }
  const combat = new api.AuthorityCombat(map, player, progression, equipment, rules, dependencies)
  const applyTick = (clock: number) => {
    const result = combat.tick(clock)
    result.transaction.apply()
    return result
  }
  const strike = (actorId = '0', targetId = npcId) => {
    const tx = combat.attack(actorId, targetId)
    tx.apply()
    return tx
  }
  const travel = (destination: any) => {
    player.map = destination
    scope.activeMap = destination
  }
  return {
    map,
    expedition,
    scope,
    travel,
    player,
    npc,
    character,
    progression,
    equipment,
    equipmentState,
    combat,
    rewards,
    rewardLedger,
    applyTick,
    strike,
    raw,
  }
}
const stateActor = (state: any, id: string) => state.actors.find((actor: any) => actor.id === id)
const publicActor = (combat: any, id: string) => combat.publicView().actors.find((actor: any) => actor.id === id)
function restore(f: any, mutate: (state: any) => void, clock?: number) {
  // Test convenience only: split back into the real independently persisted
  // canonical vitals and action/RNG schemas before asking either service.
  const state = f.combat.snapshot(),
    resources = f.combat.resources.snapshot()
  for (const actor of state.actors)
    Object.assign(
      actor,
      resources.actors.find((row: any) => row.id === actor.id),
    )
  mutate(state)
  for (const actor of state.actors) {
    Object.assign(
      resources.actors.find((row: any) => row.id === actor.id),
      {
        healthDamage: actor.healthDamage,
        fatigueDamage: actor.fatigueDamage,
        fatigueRecoveryAtMs: actor.fatigueRecoveryAtMs,
      },
    )
    for (const key of [
      'healthDamage',
      'fatigueDamage',
      'fatigueRecoveryAtMs',
      'healthSequence',
      'fatigueSequence',
      'effects',
    ])
      delete actor[key]
  }
  resources.clockMs = clock ?? state.clockMs
  const vitals = f.combat.resources.prepareRestore(resources, resources.clockMs),
    tx = f.combat.prepareRestore(state, clock ?? state.clockMs, undefined, undefined, undefined, vitals)
  vitals.preflightApply()
  vitals.apply()
  tx.apply()
  tx.publish()
  tx.discard()
  vitals.publish()
  vitals.discard()
  return tx
}

test('original executable numeric witnesses cover Dodge multiplier, stat cap, AC rounding, Strength cap, resistance and timing', () => {
  assert.equal(api.meleeEffectiveness(20, 8, 8), 60)
  assert.equal(api.meleeEffectiveness(20, 20, 20), 135)
  assert.equal(api.dodgeEffectiveness(20, 20, 8), 40) // executable0x4C6333, unlike CE5×
  assert.equal(api.dodgeEffectiveness(20, 8, 20), 24)
  assert.equal(api.armorClassDifficulty(60, 5), 1)
  assert.equal(api.criticalHitChance(125), 6)
  assert.equal(api.criticalMissChance(125), 2)
  assert.deepEqual(api.meleeDamageRange([1, 5], -1, true), [1, 4])
  assert.deepEqual(api.meleeDamageRange([1, 5], 20, true), [10, 10])
  assert.deepEqual(api.meleeDamageRange([0, 0], 20, false), [0, 0])
  assert.equal(api.resistedDamage(10, 95), 1)
  assert.equal(api.resistedDamage(10, 95, true), 3)
  assert.equal(api.meleeFrameDurationMs('Unarmed', 8, 10), 528)
  assert.equal(api.meleeFrameDurationMs('Sword', 9, 10), 464) // original upper branch uses speed, not speed−8
  assert.equal(api.meleeFrameDurationMs('Sword', 8, 100), 240)
})
test('authored combat rules are explicit, strict, deeply frozen and never opt retail actors in', () => {
  const raw = rawRules(),
    parsed = api.parseCombatRules(raw)
  raw.actors[1].attributes.strength = 20
  raw.criticalEffects.damage[0].chance = 100
  assert.equal(parsed.actors[1].attributes.strength, 8)
  assert.equal(parsed.criticalEffects.damage[0].chance, 10)
  for (const value of [
    parsed,
    parsed.actors,
    parsed.actors[1],
    parsed.actors[1].attributes,
    parsed.animations,
    parsed.criticalEffects.damage,
  ])
    assert.equal(Object.isFrozen(value), true)
  assert.equal(api.parseCombatRules(null), null)
  const changes = [
    raw => (raw.extra = true),
    raw => (raw.seed = -1),
    raw => (raw.actors[0].attributes = attributes()),
    raw => (raw.actors[1].armorClass = 96),
    raw => (raw.actors[0].label = '\n'),
    raw => (raw.actors[1].id = '../retail.json'),
    raw => (raw.actors[1].attributes.strength = 0),
    raw => (raw.animations[0].actionFrame = 6),
    raw => (raw.animations[0].weapon = 'Pistol'),
    raw => (raw.criticalEffects.profile = 'retail'),
    raw => (raw.criticalEffects.damage[0].percent = 300),
    raw => (raw.encounters[0].hostileIds = ['0']),
    raw => (raw.encounters[0].id = 'no-namespace'),
    raw => raw.encounters.push(raw.encounters[0]),
    raw => (raw.actors[0][Symbol('extra')] = true),
  ]
  for (const change of changes) {
    const candidate: any = rawRules()
    change(candidate)
    assert.throws(() => api.parseCombatRules(candidate), /combat rules/)
  }
  const absent = fixture({ marked: false, raw: null })
  assert.deepEqual(absent.combat.privateView(), { supported: false })
  assert.equal(absent.combat.publicView(), undefined)
  assert.equal(absent.combat.snapshot(), null)
  assert.throws(() => fixture({ raw: null }), /rules catalog/)
})
test('attack is prepared, bounded to adjacent hostile actors and resolves once at the server action frame', () => {
  const f = fixture(),
    before = f.combat.snapshot(),
    tx = f.combat.attack('0', npcId)
  assert.deepEqual(f.combat.snapshot(), before)
  tx.apply()
  const action = publicActor(f.combat, '0').action
  assert.equal(action.impactAtMs, 1584)
  assert.equal(action.endsAtMs, 3168)
  assert.equal(f.combat.privateView().canCancel, true)
  f.applyTick(action.impactAtMs - 1)
  assert.equal(publicActor(f.combat, npcId).health, 30)
  const impact = f.applyTick(action.impactAtMs)
  assert.equal(impact.changed, true)
  const damage = publicActor(f.combat, npcId).health
  assert.ok(damage < 30)
  assert.equal(f.combat.privateView().canCancel, false)
  f.applyTick(action.impactAtMs + 1)
  assert.equal(publicActor(f.combat, npcId).health, damage)
  assert.throws(() => f.combat.attack('0', npcId), { code: 'ATTACK_UNAVAILABLE' })
  f.applyTick(action.endsAtMs)
  assert.equal(f.combat.isBusy('0'), false)
  assert.throws(() => f.combat.attack('0', '0'), { code: 'ATTACK_UNAVAILABLE' })
  f.npc.base.location.x = 9
  assert.throws(() => f.combat.attack('0', npcId), /Move next/)
  assert.throws(() => tx.rollback(), /superseded|undo barrier/) // Old rollback cannot undo intervening simulation.
})
test('cancel and invalid reach consume no combat RNG and rollback restores the prepared action', () => {
  const f = fixture(),
    rng = f.combat.snapshot().rngState
  f.strike()
  const cancel = f.combat.cancel('0')
  cancel.apply()
  assert.equal(f.combat.isBusy('0'), false)
  assert.equal(f.combat.snapshot().rngState, rng)
  cancel.rollback()
  assert.equal(f.combat.isBusy('0'), true)
  f.npc.base.location.x = 10
  const action = publicActor(f.combat, '0').action
  f.applyTick(action.impactAtMs)
  assert.equal(f.combat.snapshot().rngState, rng)
  assert.equal(publicActor(f.combat, npcId).health, 30)
})

test('an opted-in hit staggers only its victim, rolls back, and resumes from a saved deadline', () => {
  const otherId = 'owned/second-partner.mob.json'
  const [player, hostile] = rawRules().actors
  const options = {
    secondNpcId: otherId,
    raw: { actors: [player, { ...hostile, staggerOnHit: true }, { ...hostile, id: otherId, staggerOnHit: true }] },
  }
  const f = fixture(options)
  f.strike()
  const impactAtMs = publicActor(f.combat, '0').action.impactAtMs
  f.strike(npcId, '0')
  f.applyTick(1)
  f.strike(otherId, '0')
  const before = { combat: f.combat.snapshot(), resources: f.combat.resources.snapshot() }
  const impact = f.applyTick(impactAtMs)
  const victim = publicActor(f.combat, npcId)
  assert.ok(victim.health < 30)
  assert.equal(victim.pose, 'Hit')
  assert.equal(victim.action, null)
  assert.equal(f.combat.canAct(npcId), false)
  assert.equal(publicActor(f.combat, '0').health, 30, 'same-time interrupted attack never resolves')
  assert.deepEqual(publicActor(f.combat, otherId).action, stateActor(before.combat, otherId).action)
  assert.equal(f.combat.lastHostileHitAtMs(npcId, '0'), impactAtMs)
  assert.equal(f.combat.lastHostileHitAtMs(otherId, '0'), null)
  assert.equal(f.combat.lastHostileHitAtMs(npcId, otherId), null)

  impact.transaction.rollback()
  assert.deepEqual(f.combat.snapshot(), before.combat)
  assert.deepEqual(f.combat.resources.snapshot(), before.resources)
  assert.equal(f.combat.lastHostileHitAtMs(npcId, '0'), null)
  f.applyTick(impactAtMs)
  const saved = f.combat.snapshot(),
    savedResources = f.combat.resources.snapshot()
  const forged = structuredClone(saved)
  stateActor(forged, npcId).action = publicActor(f.combat, otherId).action
  stateActor(forged, npcId).action.id = before.combat.actors.find((actor: any) => actor.id === npcId).action.id
  assert.throws(() => f.combat.prepareRestore(forged, impactAtMs))
  for (const lastHostileHit of [
    { attackerId: otherId, atMs: impactAtMs },
    { attackerId: 'unknown', atMs: impactAtMs },
    { attackerId: '0', atMs: impactAtMs + 1 },
  ]) {
    const invalid = structuredClone(saved)
    stateActor(invalid, npcId).lastHostileHit = lastHostileHit
    assert.throws(() => f.combat.prepareRestore(invalid, impactAtMs), /Invalid saved hostile impact/)
  }
  stateActor(f.combat.snapshot(), npcId).lastHostileHit.atMs = 0
  assert.equal(f.combat.lastHostileHitAtMs(npcId, '0'), impactAtMs)
  const g = fixture(options)
  const vitals = g.combat.resources.prepareRestore(savedResources, impactAtMs)
  const actions = g.combat.prepareRestore(saved, impactAtMs, undefined, undefined, undefined, vitals)
  vitals.apply()
  actions.apply()
  actions.publish()
  actions.discard()
  vitals.publish()
  vitals.discard()
  assert.equal(g.combat.canAct(npcId), false)
  assert.equal(g.combat.lastHostileHitAtMs(npcId, '0'), impactAtMs)
  const deadline = impactAtMs + 1600
  g.applyTick(deadline - 1)
  assert.equal(g.combat.canAct(npcId), false)
  g.applyTick(deadline)
  assert.equal(g.combat.canAct(npcId), true)
  assert.equal(publicActor(g.combat, npcId).pose, 'Stand')
})
test('critical failures retarget self and critical outcomes remain active in the owned profile', () => {
  const fail = fixture({ raw: { seed: 999 } })
  fail.raw.actors[0].meleeSkill = 0 // immutable imported rules remain unchanged
  restore(fail, state => {
    state.rngState = 999
  })
  // With effectiveness60, the first66 misses and second3 triggers critical failure.
  fail.strike()
  fail.applyTick(publicActor(fail.combat, '0').action.impactAtMs)
  assert.ok(publicActor(fail.combat, '0').health < 30)
  assert.equal(publicActor(fail.combat, npcId).health, 30)
  assert.equal(fail.combat.lastHostileHitAtMs(npcId, '0'), null)
  assert.equal(fail.combat.lastHostileHitAtMs('0', '0'), null)
  let witnessed = false
  for (let seed = 1; seed <= 100 && !witnessed; seed++) {
    const f = fixture({
      raw: {
        seed,
        criticalEffects: {
          ...rawRules().criticalEffects,
          damage: [{ chance: 100, percent: 200 }],
          stunChance: 0,
          knockdownChance: 0,
          knockoutChance: 0,
        },
      },
      weapon: {
        subtype: 'Sword',
        minStrength: 0,
        twoHanded: false,
        fixedHandedness: true,
        damage: [4, 4],
        fatigue: [0, 0],
        speedFactor: 10,
      },
    })
    f.strike()
    f.applyTick(publicActor(f.combat, '0').action.impactAtMs)
    const lost = 30 - publicActor(f.combat, npcId).health
    if (lost === 9) {
      witnessed = true
      assert.equal(publicActor(f.combat, npcId).fatigue, 30)
    }
  }
  assert.equal(witnessed, true, 'At least one deterministic seed must witness a real critical HP multiplier')
})

test('a hit with zero damage and fatigue does not provoke its target', () => {
  const f = fixture({
    weapon: {
      subtype: 'Sword',
      minStrength: 0,
      twoHanded: false,
      fixedHandedness: true,
      damage: [0, 0],
      fatigue: [0, 0],
      speedFactor: 10,
    },
  })
  f.strike()
  f.applyTick(publicActor(f.combat, '0').action.impactAtMs)
  assert.equal(publicActor(f.combat, npcId).pose, 'Hit', 'the attack landed')
  assert.equal(publicActor(f.combat, npcId).health, 30)
  assert.equal(publicActor(f.combat, npcId).fatigue, 30)
  assert.equal(f.combat.lastHostileHitAtMs(npcId, '0'), null)
})
test('fatigue knockout recovers while idle, death remains distinct and projection never mutates original fields', () => {
  const f = fixture(),
    baseFlags = [...f.npc.base.flags]
  restore(f, state => {
    const actor = stateActor(state, npcId)
    actor.fatigueDamage = 32
    actor.fatigueRecoveryAtMs = 80000
  })
  assert.equal(f.npc.combatLife, 'unconscious')
  assert.equal(f.combat.canAct(npcId), false)
  f.applyTick(79999)
  assert.equal(f.npc.combatLife, 'unconscious')
  f.applyTick(80000)
  assert.equal(f.npc.combatLife, 'conscious')
  assert.equal(publicActor(f.combat, npcId).fatigue, 1)
  assert.deepEqual([...f.npc.base.flags], baseFlags)
  restore(f, state => {
    const actor = stateActor(state, npcId)
    actor.healthDamage = 31
    actor.fatigueRecoveryAtMs = null
    state.completedEncounterIds = ['combat:sparring-partner']
  })
  assert.equal(f.npc.combatLife, 'dead')
  assert.equal(publicActor(f.combat, npcId).health, -1)
  assert.equal(f.combat.alive(npcId), false)
  assert.equal(f.combat.privateView().outcome, 'victory')
  assert.throws(() => f.combat.attack('0', npcId), /dead/)
  f.combat.clear()
  assert.equal(Object.hasOwn(f.npc, 'combatLife'), false)
  assert.equal(f.combat.publicView(), undefined)
})
test('mid-action checkpoint preserves deterministic RNG/actions and a moved-away target remains a valid pending save', () => {
  const f = fixture()
  f.strike()
  f.applyTick(1000)
  f.npc.base.location.x = 9
  const saved = f.combat.snapshot(),
    savedResources = f.combat.resources.snapshot(),
    positions = new Map([
      ['0', [3, 5]],
      [npcId, [9, 5]],
    ])
  const tx = f.combat.prepareRestore(saved, 1000, positions)
  assert.equal(tx.lifeById[npcId], 'conscious')
  assert.deepEqual(tx.completedEncounterIds, [])
  const epoch = f.combat.publicView().epoch
  tx.apply()
  assert.equal(f.combat.publicView().epoch, epoch + 1)
  tx.rollback()
  assert.equal(f.combat.publicView().epoch, epoch)
  const g = fixture()
  g.npc.base.location.x = 9
  const restoredResources = g.combat.resources.prepareRestore(savedResources, 1000),
    restoredCombat = g.combat.prepareRestore(saved, 1000, positions, undefined, undefined, restoredResources)
  restoredResources.apply()
  restoredCombat.apply()
  restoredCombat.publish()
  restoredResources.publish()
  f.applyTick(4000)
  g.applyTick(4000)
  assert.deepEqual(f.combat.snapshot(), g.combat.snapshot())
})
test('checkpoint life uses candidate character and rejects malformed state before any writes', () => {
  const f = fixture(),
    saved = f.combat.snapshot()
  const corruptions = [
    state => (state.extra = true),
    state => (state.rngState = 0),
    state => state.actors.push(state.actors[0]),
    state => (state.actors[0].healthDamage = -1),
    state => (state.actors[0].fatigueDamage = 1),
    state => (state.completedEncounterIds = ['combat:sparring-partner']),
    state => (state.clockMs = 5),
    state => (state.actors[0].stunUntilMs = -1),
  ]
  for (const corrupt of corruptions) {
    const candidate = structuredClone(saved)
    corrupt(candidate)
    assert.throws(() => f.combat.prepareRestore(candidate, 0))
    assert.deepEqual(f.combat.snapshot(), saved)
  }
  const candidate = f.combat.resources.snapshot()
  candidate.actors[0].fatigueDamage = 31
  candidate.actors[0].fatigueRecoveryAtMs = 80000
  const character = { ...f.character, attributes: attributes(), level: 2 },
    vitals = f.combat.resources.prepareRestore(candidate, 0, character)
  const restoreTx = f.combat.prepareRestore(saved, 0, undefined, character, undefined, vitals)
  assert.equal(restoreTx.lifeById['0'], 'conscious') // maxFT32 rather than current maxFT30
  restoreTx.discard()
  vitals.discard()
})
test('invalid content is caught before mutation while public projections use the trusted committed character', () => {
  const f = fixture(),
    snapshot = f.combat.snapshot()
  f.npc.critter = { combatSupported: true }
  assert.throws(() => f.combat.validateCurrent(), /content changed/)
  assert.throws(() => f.combat.publicView(), /allocation|seed/)
})

test('prepared attacks reject changed positions or weapon inputs and immediate tick rollback restores RNG/vitals', () => {
  const f = fixture(),
    before = f.combat.snapshot(),
    prepared = f.combat.attack('0', npcId)
  f.npc.base.location.x = 5
  assert.throws(() => prepared.apply(), /inputs.*stale/)
  assert.deepEqual(f.combat.snapshot(), before)
  f.npc.base.location.x = 4
  prepared.apply()
  const attackState = f.combat.snapshot(),
    impact = publicActor(f.combat, '0').action.impactAtMs,
    tick = f.combat.tick(impact)
  tick.transaction.apply()
  assert.notDeepEqual(f.combat.snapshot(), attackState)
  tick.transaction.rollback()
  assert.deepEqual(f.combat.snapshot(), attackState)
  const corrupt = structuredClone(attackState)
  corrupt.actors[0].action.endsAtMs += 100000000
  assert.throws(() => f.combat.prepareRestore(corrupt, 0), /cadence/)
})

test('original unconscious critters keep blocking, dead bodies do not, and pooled entities clear session life', () => {
  const map = Object.create(api.GameMap.prototype),
    entity: any = { base: { type: 'Npc', flags: flags() }, combatLife: 'unconscious' }
  map.getSectorFromLocation = () => ({
    getTileFromLocation: () => ({ type: 'Floor', blocked: false }),
    getTileEntities: () => ({ npc: entity }),
  })
  assert.equal(map.isTileBlocked(1, 1), true) // original0x44041C calls is_dead, not is_unconscious
  entity.combatLife = 'dead'
  assert.equal(map.isTileBlocked(1, 1), false)
  entity.combatLife = 'conscious'
  assert.equal(map.isTileBlocked(1, 1), true)
  const pooled = Object.create(api.Entity.prototype)
  pooled.combatLife = 'dead'
  pooled.components = []
  pooled.tags = []
  pooled.systems = []
  pooled.init({})
  assert.equal(Object.hasOwn(pooled, 'combatLife'), false)
})

test('an authoritative script or interaction gate revoked during windup suppresses impact without RNG or damage', () => {
  const permissions = { available: true },
    f = fixture(permissions),
    rng = f.combat.snapshot().rngState
  f.strike(npcId, '0')
  const impact = publicActor(f.combat, npcId).action.impactAtMs
  permissions.available = false
  f.applyTick(impact)
  assert.equal(f.combat.snapshot().rngState, rng)
  assert.equal(publicActor(f.combat, '0').health, 30)
  assert.equal(publicActor(f.combat, '0').fatigue, 30)
  assert.equal(publicActor(f.combat, npcId).action.resolved, true)
})

test('world combat keeps global actors and vitals while projections and attack reach select the active map', () => {
  const f = fixture({ world: true, npcAway: true })
  assert.equal(f.combat.has(npcId), true)
  assert.equal(f.combat.has('unknown'), false)
  assert.equal(f.combat.canAct('unknown'), true)
  assert.equal(f.combat.isConscious(npcId), true)
  assert.equal(f.combat.isConscious('unknown'), false)
  assert.deepEqual(
    f.combat.publicView().actors.map(row => row.id),
    ['0'],
  )
  assert.deepEqual(f.combat.privateView().targets, [])
  assert.equal(f.combat.privateView().outcome, 'ongoing')
  assert.equal(f.combat.snapshot().actors.length, 2)
  assert.throws(() => f.combat.attack('0', npcId), /current map/)
  f.travel(f.expedition)
  assert.equal(f.combat.privateView().targets[0].attackable, true)
  const prepared = f.combat.attack('0', npcId),
    baseline = f.combat.snapshot()
  f.travel(f.map)
  assert.throws(() => prepared.apply(), /inputs.*stale/)
  assert.deepEqual(f.combat.snapshot(), baseline)
  f.travel(f.expedition)
  f.strike(npcId, '0')
  const rng = f.combat.snapshot().rngState,
    impact = publicActor(f.combat, npcId).action.impactAtMs
  f.travel(f.map)
  f.applyTick(impact)
  assert.equal(f.combat.snapshot().rngState, rng)
  assert.equal(publicActor(f.combat, '0').health, 30)
  assert.equal(stateActor(f.combat.snapshot(), npcId).action.resolved, true)
})

test('inactive world fatigue recovery persists without leaking NPC projections and saved actions validate candidate map dimensions', () => {
  const f = fixture({ world: true, npcAway: true })
  restore(f, state => {
    const npc = stateActor(state, npcId)
    npc.fatigueDamage = 32
    npc.fatigueRecoveryAtMs = 80000
  })
  assert.equal(f.npc.combatLife, 'unconscious')
  assert.equal(f.combat.isConscious(npcId), false)
  assert.equal(f.applyTick(80000).changed, false)
  assert.equal(f.npc.combatLife, 'conscious')
  assert.equal(stateActor(f.combat.resources.snapshot(), npcId).fatigueDamage, 29)
  f.travel(f.expedition)
  f.strike()
  const saved = f.combat.snapshot()
  f.travel(f.map)
  const positions = new Map([
    ['0', [100, 5]],
    [npcId, [4, 5]],
  ])
  f.map.width = 1
  assert.throws(() => f.combat.prepareRestore(saved, saved.clockMs, positions), /invalid positions/)
  assert.doesNotThrow(() =>
    f.combat.prepareRestore(
      saved,
      saved.clockMs,
      positions,
      undefined,
      new Map([
        ['0', f.expedition],
        [npcId, f.expedition],
      ]),
    ),
  )
  assert.throws(
    () =>
      f.combat.prepareRestore(
        saved,
        saved.clockMs,
        positions,
        undefined,
        new Map([
          ['0', { ...f.expedition, id: 'Foreign' }],
          [npcId, f.expedition],
        ]),
      ),
    /invalid positions/,
  )
})
