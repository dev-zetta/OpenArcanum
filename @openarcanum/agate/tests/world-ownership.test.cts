const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityEquipment} from './server/authority/AuthorityEquipment'; export {default as CharacterProgression} from './server/authority/CharacterProgression';
    export {default as DoorInteractions} from './server/authority/DoorInteractions'; export {default as ContainerInteractions} from './server/authority/ContainerInteractions';
    export {default as GroundInteractions} from './server/authority/GroundInteractions'; export {default as ConversationInteractions} from './server/authority/ConversationInteractions';
    export {default as AiDoorActions} from './server/authority/AiDoorActions'; export {default as AuthorityAi} from './server/authority/AuthorityAi';
    export {isAuthorityTileOpaque} from './server/authority/AuthorityPerception';
    export * from './server/authority/AuthorityWorldScope'; export * from './shared/equipment/Equipment';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'world-ownership-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function flags(values: string[] = []) {
  const set = new Set(values) as Set<string> & { hasAny(values: string[]): boolean }
  set.hasAny = values => values.some(value => set.has(value))
  return set
}
const stats = {
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
}
function fixture() {
  const manager = { entities: new Map() },
    makeMap = (id: string) => {
      const tiles = new Map(),
        map: any = {
          id,
          width: 1,
          height: 1,
          entityManager: manager,
          getTile(x: number, y: number) {
            if (x < 0 || y < 0 || x >= 64 || y >= 64) return undefined
            const key = `${x},${y}`
            if (!tiles.has(key)) tiles.set(key, { type: 'Floor' })
            return tiles.get(key)
          },
          isTileBlocked(x: number, y: number) {
            const tile = this.getTile(x, y)
            return (
              !tile?.type ||
              tile.blocked ||
              [...manager.entities.values()].some(
                (entity: any) =>
                  entity.map === this &&
                  entity.base.location.x === x &&
                  entity.base.location.y === y &&
                  !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'NoBlock']) &&
                  !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
                  !(entity.base.type === 'Portal' && entity.portalOpen === true) &&
                  ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(entity.base.type),
              )
            )
          },
          pathFind: {
            findPath(origin: any, target: any) {
              return [
                { x: origin.x, y: origin.y },
                { x: target.x, y: target.y },
              ]
            },
          },
        }
      return map
    }
  const camp = makeMap('Camp'),
    expedition = makeMap('Expedition'),
    scope = api.bindAuthorityWorld(
      new Map([
        ['Camp', camp],
        ['Expedition', expedition],
      ]),
      camp,
    )
  let index = 1
  const entity = (map: any, sourcePath: string, type: string, at = [3, 4], baseFlags: string[] = []) => {
    const value: any = {
      id: String(index++),
      sourcePath,
      map,
      base: { type, prototype: 900000 + index, location: { x: at[0], y: at[1] }, flags: flags(baseFlags) },
    }
    manager.entities.set(value.id, value)
    const tile = map.getTile(...at)
    ;(tile[type] ||= {})[value.id] = value
    return value
  }
  const actor = entity(camp, '16086.json', 'Pc', [3, 3])
  actor.id = '0'
  manager.entities.delete('1')
  manager.entities.set('0', actor)
  actor.critter = {
    inventory: [],
    inventorySource: 0,
    inventoryIndex: 0,
    progressionSupported: true,
    equipmentSupported: true,
  }
  const visual = { type: 'Critter', armor: 'Coat', variant: 0, weapon: 'Unarmed', shield: 'None' }
  actor.visual = { getCurrent: () => visual }
  const crate = (map: any, name: string) => {
    const value = entity(map, `${map.id}/${name}`, 'Container')
    value.container = { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: flags(), keyId: 0 }
    return value
  }
  const campCrate = crate(camp, 'crate.json'),
    expeditionCrate = crate(expedition, 'crate.json')
  const sword = entity(camp, 'Camp/sword.json', 'Weapon', [7, 7], ['Inventory'])
  sword.item = { parent: campCrate.sourcePath, invLocation: 17, flags: flags(), weight: 4, magicTechComplexity: 0 }
  sword.weapon = { flags: flags(), minStrength: 8, speedFactor: 10 }
  const token = entity(camp, 'Camp/token.json', 'Generic', [8, 7], ['Inventory'])
  token.item = { parent: campCrate.sourcePath, invLocation: 25, flags: flags(), weight: 1, magicTechComplexity: 0 }
  campCrate.container.inventory = [
    { id: sword.sourcePath, slot: 0 },
    { id: token.sourcePath, slot: 5 },
  ]
  campCrate.container.inventoryIndex = 2
  const relic = entity(expedition, 'Expedition/relic.json', 'Generic', [4, 3], ['NoBlock'])
  relic.item = {
    parent: null,
    invLocation: 9,
    flags: flags(),
    weight: 2,
    magicTechComplexity: 0,
    groundTransferSupported: true,
  }
  relic.visual = {
    getCurrent: () => ({
      type: 'Item',
      category: 'Owned',
      subcat: 'Base',
      number: 1,
      display: 'Ground',
      stage: 'North',
      frame: 0,
    }),
  }
  const door = (map: any) => {
    const value = entity(map, `${map.id}/door.json`, 'Portal', [5, 3])
    value.portal = { flags: flags(), keyID: 0 }
    value.visual = { getCurrent: () => ({ category: 'Door', side: 0, stage: 0 }) }
    return value
  }
  const campDoor = door(camp),
    expeditionDoor = door(expedition)
  const giver = entity(expedition, 'Expedition/giver.json', 'Npc', [4, 4])
  giver.critter = { inventory: [], inventorySource: 0, inventoryIndex: 0 }
  giver.npc = { conversationSupported: true, conversationId: 'giver' }
  const parsed = api.parseEquipmentRules({
    format: 'openarcanum-equipment',
    version: 1,
    actorId: '16086.json',
    baseArmorClass: 0,
    items: [
      {
        id: sword.sourcePath,
        slots: ['weapon'],
        weapon: {
          subtype: 'Sword',
          minStrength: 8,
          fixedHandedness: true,
          twoHanded: false,
          damage: [2, 6],
          fatigue: [1, 2],
          speedFactor: 10,
        },
      },
    ],
  })
  const containers = new api.ContainerInteractions(camp),
    doors = new api.DoorInteractions(camp)
  const ownership = new api.InventoryOwnership(camp, actor, {
    equipmentItems: parsed.itemIds,
    containerPolicy: target => {
      const state = containers.states.get(target.sourcePath)
      return state && containers.present(state) ? containers.policy(state) : { code: 'UNSUPPORTED_CONTAINER' }
    },
    canAccessContainer: (target, pc) => containers.access(containers.states.get(target.sourcePath), pc),
  })
  const progression = new api.CharacterProgression(actor, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: stats },
  })
  const conversations = new api.ConversationInteractions(
    camp,
    ownership,
    {
      version: 1,
      quests: [
        { id: 'relic-quest', title: 'Bring the token', activeText: 'Show the token.', completedText: 'Token shown.' },
      ],
      conversations: [
        {
          id: 'giver',
          targetId: giver.sourcePath,
          label: 'Expedition guide',
          questId: 'relic-quest',
          nodes: [
            {
              id: 'offer',
              text: 'Bring your token.',
              options: [
                { id: 'accept', text: 'I will.', effect: 'start' },
                { id: 'bye', text: 'Bye', effect: 'close' },
              ],
            },
            {
              id: 'active',
              text: 'Do you have it?',
              options: [
                {
                  id: 'complete',
                  text: 'Here it is.',
                  effect: 'complete',
                  condition: { kind: 'held-item', itemId: token.sourcePath },
                },
                { id: 'bye', text: 'Bye', effect: 'close' },
              ],
            },
            { id: 'completed', text: 'Thank you.', options: [{ id: 'bye', text: 'Bye', effect: 'close' }] },
          ],
        },
      ],
    },
    { progression },
  )
  const equipment = new api.AuthorityEquipment(camp, ownership, progression, parsed),
    ground = new api.GroundInteractions(camp, ownership)
  const travel = (map: any, at = [3, 3]) => {
    actor.map = map
    actor.base.location = { x: at[0], y: at[1] }
    scope.activeMap = map
    conversations.invalidate()
  }
  return {
    manager,
    camp,
    expedition,
    scope,
    actor,
    campCrate,
    expeditionCrate,
    sword,
    token,
    relic,
    campDoor,
    expeditionDoor,
    giver,
    ownership,
    equipment,
    progression,
    containers,
    doors,
    ground,
    conversations,
    travel,
  }
}

test('world ownership and equipment survive active-map switches without rebuilding actor or item ledgers', () => {
  const f = fixture()
  assert.equal(f.ownership.takeAll(f.campCrate).code, undefined)
  f.equipment.equip(f.sword.sourcePath, 'weapon').apply()
  f.equipment.setCombatMode(true).apply()
  const held = f.ownership.actorInventory(),
    location = f.sword.item.invLocation
  f.travel(f.expedition)
  assert.deepEqual(f.ownership.actorInventory(), held)
  assert.equal(f.equipment.view().weapon.itemId, f.sword.sourcePath)
  assert.equal(f.sword.map, f.camp, 'invisible equipment keeps its original source map')
  assert.equal(f.sword.item.invLocation, location)
  assert.equal(f.ownership.put(f.expeditionCrate, f.token.sourcePath).code, undefined)
  assert.equal(f.ownership.take(f.expeditionCrate, f.token.sourcePath).code, undefined)
  assert.equal(
    f.ownership.put(f.campCrate, f.token.sourcePath).code,
    'UNKNOWN_TARGET',
    'matching numeric coordinates cannot reach another map',
  )
  f.travel(f.camp)
  assert.equal(f.ownership.put(f.campCrate, f.token.sourcePath).code, undefined)
  f.ownership.validateCurrent()
})

test('reviewed inventory recipes retain source identity and do not grant access to locked stock', () => {
  const f = fixture(),
    stock = f.campCrate
  stock.container.inventorySource = 5
  stock.container.flags = flags(['Locked'])
  const before = structuredClone(stock.container.inventory)
  const absent = new api.InventoryOwnership(f.camp, f.actor)
  assert.throws(() => absent.validateCurrent(), /inconsistent/)
  assert.throws(
    () => new api.InventoryOwnership(f.camp, f.actor, { inventorySources: new Map([['absent.json', 5]]) }),
    /absent or inconsistent/,
  )
  assert.throws(
    () => new api.InventoryOwnership(f.camp, f.actor, { inventorySources: new Map([[stock.sourcePath, 6]]) }),
    /absent or inconsistent/,
  )
  const reviewed = new api.InventoryOwnership(f.camp, f.actor, {
    inventorySources: new Map([[stock.sourcePath, 5]]),
    containerPolicy: () => ({ locked: true }),
    canAccessContainer: () => ({ code: 'LOCKED', message: 'Source stock remains locked' }),
  })
  reviewed.validateCurrent()
  const saved = reviewed.checkpointStates()
  assert.equal(stock.container.inventorySource, 5)
  assert.deepEqual(stock.container.inventory, before)
  assert.equal(stock.container.flags.has('Locked'), true)
  assert.equal(reviewed.take(stock, f.token.sourcePath).code, 'UNSUPPORTED_CONTAINER')
  const changed = structuredClone(saved),
    owner = changed.owners.find((row: any) => row.id === stock.sourcePath)
  owner.items = owner.items.filter((row: any) => row.id !== f.token.sourcePath)
  owner.inventoryIndex--
  changed.owners.find((row: any) => row.id === f.actor.sourcePath).items.push({ id: f.token.sourcePath, slot: 0 })
  changed.owners.find((row: any) => row.id === f.actor.sourcePath).inventoryIndex++
  changed.items.find((row: any) => row.id === f.token.sourcePath).parent = f.actor.sourcePath
  assert.throws(() => reviewed.validateCheckpoint(changed), /Immovable item changed/)
  stock.container.inventorySource = 0
  assert.throws(() => reviewed.validateCurrent(), /Ownership content changed/)
})
test('door/container/conversation projections select active geometry while global checkpoints retain every map', () => {
  const f = fixture()
  assert.deepEqual(
    f.doors.snapshots().map(row => row.id),
    [f.campDoor.sourcePath],
  )
  assert.deepEqual(
    f.containers.snapshots().map(row => row.id),
    [f.campCrate.sourcePath],
  )
  assert.equal(f.doors.checkpointStates().length, 2)
  assert.equal(f.conversations.snapshots().length, 0)
  assert.equal(f.doors.prepare(f.expeditionDoor.sourcePath, f.actor).code, 'UNKNOWN_TARGET')
  assert.equal(f.containers.inspect(f.expeditionCrate.sourcePath, f.actor).code, 'UNKNOWN_TARGET')
  assert.equal(f.conversations.prepare(f.giver.sourcePath, f.actor).code, 'UNKNOWN_TARGET')
  f.travel(f.expedition, [4, 3])
  assert.deepEqual(
    f.doors.snapshots().map(row => row.id),
    [f.expeditionDoor.sourcePath],
  )
  assert.equal(f.conversations.snapshots().length, 1)
  const pending = f.doors.prepare(f.expeditionDoor.sourcePath, f.actor)
  assert.equal(pending.code, undefined)
  assert.equal(f.doors.apply(pending.pending, f.actor).code, undefined)
  assert.equal(f.doors.states.get(f.expeditionDoor.sourcePath).open, true)
  f.travel(f.camp, [4, 3])
  assert.equal(f.doors.apply(pending.pending, f.actor).code, 'TARGET_CHANGED')
  const saved = f.doors.checkpointStates()
  assert.equal(saved.find(row => row.id === f.expeditionDoor.sourcePath).open, true)
  assert.equal(f.doors.validateCheckpoint(saved).code, undefined)
})
test('portable ground Generic moves the original instance and occupancy across maps and checkpoints restore its map atomically', () => {
  const f = fixture(),
    home = f.expedition.getTile(4, 3).Generic,
    id = f.relic.id,
    invLocation = f.relic.item.invLocation
  assert.equal(f.ownership.groundItems().length, 0)
  assert.equal(f.ownership.pickup(f.relic.sourcePath).code, 'UNKNOWN_TARGET')
  f.travel(f.expedition)
  assert.equal(f.ownership.groundItems()[0].mapId, 'Expedition')
  assert.equal(f.ownership.pickup(f.relic.sourcePath).code, undefined)
  f.travel(f.camp)
  assert.equal(f.ownership.drop(f.relic.sourcePath).code, undefined)
  assert.equal(f.relic.map, f.camp)
  assert.equal(f.relic.ground, true)
  assert.equal(f.relic.item.invLocation, invLocation)
  assert.equal(f.camp.getTile(3, 3).Generic[id], f.relic)
  assert.equal(f.expedition.getTile(4, 3).Generic[id], undefined)
  const saved = f.ownership.checkpointStates(),
    ground = saved.items.find(item => item.id === f.relic.sourcePath)
  assert.deepEqual(ground, {
    id: f.relic.sourcePath,
    parent: null,
    groundLocation: [3, 3],
    groundMapId: 'Camp',
    nativePose: { mapId: 'Camp', location: [3, 3], offset: [0, 0] },
  })
  assert.equal(f.ownership.pickup(f.relic.sourcePath).code, undefined)
  assert.equal(f.relic.map, f.camp)
  assert.equal(f.relic.ground, false)
  assert.equal(f.camp.getTile(3, 3).Generic[id], f.relic)
  f.travel(f.expedition)
  assert.equal(f.ownership.drop(f.relic.sourcePath).code, undefined)
  assert.equal(f.ownership.pickup(f.relic.sourcePath).code, undefined)
  const before = f.ownership.checkpointStates(),
    tx = f.ownership.validateCheckpoint(saved)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  tx.apply()
  assert.equal(f.relic.map, f.camp)
  tx.rollback()
  assert.equal(f.relic.map, f.expedition)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.notEqual(f.expedition.getTile(4, 3).Generic, home, 'occupancy buckets are staged instance copies')
})
test('world ground checkpoints reject foreign maps, duplicate placements and inconsistent map/parent fields before mutation', () => {
  const f = fixture(),
    baseline = f.ownership.checkpointStates()
  const mutations = [
    row => (row.groundMapId = 'Foreign'),
    row => (row.groundMapId = null),
    row => (row.groundLocation = [1000, 1000]),
    row => delete row.groundMapId,
  ]
  for (const mutate of mutations) {
    const candidate = structuredClone(baseline)
    mutate(candidate.items.find(row => row.id === f.relic.sourcePath))
    assert.throws(() => f.ownership.validateCheckpoint(candidate))
    assert.deepEqual(f.ownership.checkpointStates(), baseline)
  }
  const candidate = structuredClone(baseline)
  candidate.items.find(row => row.id === f.sword.sourcePath).groundMapId = 'Camp'
  assert.throws(() => f.ownership.validateCheckpoint(candidate))
  assert.deepEqual(f.ownership.checkpointStates(), baseline)
  const foreign = { ...f.camp, id: 'Foreign' }
  f.relic.map = foreign
  assert.throws(() => f.ownership.validateCurrent(), /content changed/)
})
test('world quest journal and held-item conditions persist across travel, while stale remote conversations reject', () => {
  const f = fixture(),
    socket = {}
  assert.equal(f.ownership.take(f.campCrate, f.token.sourcePath).code, undefined)
  f.travel(f.expedition, [3, 4])
  const offered = f.conversations.talk(f.giver.sourcePath, socket, f.actor)
  assert.equal(offered.code, undefined)
  const accepted = f.conversations.reply(
    { targetId: f.giver.sourcePath, conversationId: offered.result.conversationId, optionId: 'accept' },
    socket,
    f.actor,
  )
  assert.equal(accepted.code, undefined)
  const completed = f.conversations.reply(
    { targetId: f.giver.sourcePath, conversationId: accepted.result.conversationId, optionId: 'complete' },
    socket,
    f.actor,
  )
  assert.equal(completed.code, undefined)
  assert.equal(f.conversations.journal().entries[0].status, 'completed')
  f.travel(f.camp)
  assert.equal(f.conversations.journal().entries[0].status, 'completed')
  assert.equal(f.conversations.target(f.giver.sourcePath, f.actor).code, 'UNKNOWN_TARGET')
  assert.equal(
    f.conversations.reply(
      { targetId: f.giver.sourcePath, conversationId: completed.result.conversationId, optionId: 'bye' },
      socket,
      f.actor,
    ).code,
    'CONVERSATION_EXPIRED',
  )
})
test('walking across a nonblocking ground item cannot corrupt ownership, and identical coordinates on separate maps remain distinct', () => {
  const f = fixture()
  f.giver.base.location = { x: 4, y: 3 }
  assert.doesNotThrow(() => f.ownership.validateCurrent())
  assert.doesNotThrow(() => f.ownership.checkpointStates())
  f.giver.map = f.camp
  assert.doesNotThrow(() => f.ownership.validateCurrent(), 'an owned party NPC may migrate inside the world')
  assert.equal(f.conversations.snapshots()[0].id, f.giver.sourcePath)
  f.giver.map = { ...f.camp, id: 'Foreign' }
  assert.throws(() => f.ownership.validateCurrent(), /Ownership content changed/)
})

test('door closing checks occupancy only on the actor map, and stale ground approaches cannot cross a travel boundary', () => {
  const f = fixture()
  f.giver.base.location = { x: 5, y: 3 }
  f.actor.base.location = { x: 4, y: 3 }
  let prepared = f.doors.prepare(f.campDoor.sourcePath, f.actor)
  assert.equal(prepared.code, undefined)
  assert.equal(f.doors.apply(prepared.pending, f.actor).code, undefined)
  prepared = f.doors.prepare(f.campDoor.sourcePath, f.actor)
  assert.equal(
    f.doors.apply(prepared.pending, f.actor).code,
    undefined,
    'remote NPC at matching coordinates does not occupy this door',
  )
  f.travel(f.expedition)
  const ground = f.ground.prepare(f.relic.sourcePath, f.actor)
  assert.equal(ground.code, undefined)
  f.travel(f.camp)
  assert.equal(f.ground.apply(ground.pending, f.actor).code, 'TARGET_CHANGED')
})

test('background NPC doors use their service geometry and cannot resolve a same-coordinate portal on another map', () => {
  const f = fixture()
  f.giver.base.location = { x: 4, y: 3 }
  f.giver.npc.aiData = 1
  const scripts = { prepareNpcDoor: () => null, canRunAi: () => true }
  let mutations = 0
  const navigation = new api.AiDoorActions(f.expedition, f.doors, scripts, new Map([[1, true]]), () => mutations++)
  const target = { id: f.expeditionDoor.sourcePath, location: [5, 3] }
  const remote = { id: f.campDoor.sourcePath, location: [5, 3] }
  assert.equal(
    f.doors.prepareApply(
      { targetId: target.id, entity: f.expeditionDoor, location: [5, 3], expectedOpen: false },
      f.giver,
    ).code,
    'TARGET_CHANGED',
    'owner API remains active-map only',
  )
  assert.equal(navigation.canRestorePending(f.giver, target), true)
  assert.equal(navigation.canRestorePending(f.giver, remote), false)
  assert.deepEqual(navigation.doorAt(f.giver, 5, 3), target)
  assert.equal(navigation.ensureOpen(f.giver, remote).code, 'TARGET_CHANGED')
  assert.equal(api.isAuthorityTileOpaque(f.expedition, f.doors, 5, 3), true)
  assert.deepEqual(navigation.ensureOpen(f.giver, target), { opened: true })
  assert.equal(f.doors.states.get(target.id).open, true)
  assert.equal(f.doors.states.get(remote.id).open, false)
  assert.equal(mutations, 1)
  assert.equal(api.isAuthorityTileOpaque(f.expedition, f.doors, 5, 3), false)
  assert.equal(api.isAuthorityTileOpaque(f.camp, f.doors, 5, 3), true)
})

test('per-map AI splits the world catalog, keeps background patrols and loses off-map leaders and observations', () => {
  const f = fixture(),
    campNpc: any = {
      id: 'camp-patroller',
      sourcePath: 'Camp/patroller.json',
      map: f.camp,
      base: { type: 'Npc', prototype: 900099, location: { x: 8, y: 8 }, flags: flags() },
      npc: { aiProfile: 'world:patroller' },
    }
  f.manager.entities.set(campNpc.id, campNpc)
  f.camp.getTile(8, 8).Npc = { [campNpc.id]: campNpc }
  f.giver.npc.aiProfile = 'world:companion'
  const profile = (id: string, objectId: string, home: number[], waypoints: number[][], extra = {}) => ({
    id,
    objectId,
    home,
    waypoints,
    stepGameMs: 80,
    waypointWaitGameMs: 160,
    thinkGameMs: 80,
    leash: 8,
    switchMargin: 0.1,
    minCommitGameMs: 80,
    ...extra,
  })
  const rules = {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: [
      profile('world:patroller', campNpc.sourcePath, [8, 8], [[9, 8]]),
      profile('world:companion', f.giver.sourcePath, [4, 4], [[4, 4]], {
        companion: { ownerId: '0', label: 'Guide', followDistance: 1, commandRange: 8 },
        perception: { targetIds: ['0'], range: 8, senseGameMs: 80, lastSeenGameMs: 160, investigateWaitGameMs: 80 },
      }),
    ],
  }
  const leaders = new Map([['0', f.actor]]),
    patrol = new api.AuthorityAi(f.camp, rules, leaders, () => false),
    companion = new api.AuthorityAi(f.expedition, rules, leaders, () => false)
  assert.deepEqual(
    patrol.snapshots().map(row => row.id),
    [campNpc.sourcePath],
  )
  assert.deepEqual(
    companion.snapshots().map(row => row.id),
    [f.giver.sourcePath],
  )
  assert.equal(companion.companionCandidates('0')[0].available, false)
  assert.equal(companion.issueOrder(f.giver.sourcePath, '0', 'follow').code, 'COMPANION_UNAVAILABLE')
  f.travel(f.expedition, [3, 4])
  assert.equal(companion.issueOrder(f.giver.sourcePath, '0', 'follow').code, undefined)
  f.travel(f.camp, [3, 4])
  companion.tick(80, () => true, null)
  assert.equal(companion.snapshots()[0].movement, null)
  assert.equal(companion.snapshot().brains[0].lastSeen, null)
  assert.equal(
    companion.prepareRestore(companion.snapshot(), 80).positions.size,
    1,
    'off-map leader identity still validates saved Follow order',
  )
  f.travel(f.expedition)
  patrol.tick(0, () => true, null)
  patrol.tick(80, () => true, null)
  assert.deepEqual(patrol.snapshots()[0].location, [9, 8], 'patrol advances without the player on its map')
})
