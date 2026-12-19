// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type PartyMembership from '../dist-types/server/authority/PartyMembership'
import type { DynamicFollowerDefinition } from '../dist-types/server/authority/AuthorityAi'
import type { PartyOperation, PartySnapshot } from '../dist-types/server/authority/PartyMembership'
import type {
  AuthorityMap,
  AuthorityEntity,
  AuthorityTile,
  Position,
  AiDoorNavigation,
} from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Ai: typeof AuthorityAi, Membership: typeof PartyMembership
let bindWorld: typeof import('../dist-types/server/authority/AuthorityWorldScope')['bindAuthorityWorld']
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Ai} from './server/authority/AuthorityAi'; export {default as Membership} from './server/authority/PartyMembership'; export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'dynamic-followers.ts',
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
  Ai = compiled.exports.Ai
  Membership = compiled.exports.Membership
  bindWorld = compiled.exports.bindAuthorityWorld
})
const NPC = 'Original/npc-a',
  OTHER = 'Original/npc-b'
function flags() {
  const values = new Set<string>()
  return {
    has: (id: string) => values.has(id),
    hasAny: (ids: string[]) => ids.some(id => values.has(id)),
    add: (id: string) => values.add(id),
    remove: (id: string) => values.delete(id),
    [Symbol.iterator]: () => values.values(),
  }
}
function fixture(twoMaps = false, navigation?: AiDoorNavigation) {
  const entities = new Map<string, AuthorityEntity>(),
    leaders = new Map<string, AuthorityEntity>()
  const entityManager = { entities }
  function makeMap(id: string) {
    const tiles = new Map<string, AuthorityTile>()
    const getTile = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= 64 || y >= 64) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'Ground' })
      return tiles.get(key)!
    }
    const map = {
      id,
      width: 1,
      height: 1,
      entityManager,
      getTile,
      isTileBlocked(x: number, y: number) {
        if (!getTile(x, y)?.type || getTile(x, y)!.blocked) return true
        return [...entities.values()].some(
          entity =>
            entity.map === map &&
            entity.base.location.x === x &&
            entity.base.location.y === y &&
            !entity.base.flags.hasAny(['Inventory', 'Destroyed', 'NoBlock']) &&
            !(entity.scriptOff ?? entity.base.flags.has('Off')),
        )
      },
      pathFind: {
        findPath(from: any, to: any) {
          const result = [{ x: from.x, y: from.y }]
          let x = from.x,
            y = from.y
          while (x !== to.x || y !== to.y) {
            if (x !== to.x) x += Math.sign(to.x - x)
            else y += Math.sign(to.y - y)
            result.push({ x, y })
            if (result.length > 128) break
          }
          return result
        },
      },
    } as unknown as AuthorityMap
    return map
  }
  const map = makeMap('home'),
    destination = twoMaps ? makeMap('away') : null
  if (destination)
    bindWorld(
      new Map([
        ['home', map],
        ['away', destination],
      ]),
      map,
    )
  function add(id: string, sourcePath: string, type: 'Npc' | 'Pc', point: Position) {
    const entity = {
      id,
      sourcePath,
      map,
      base: { type, prototype: 1, location: { x: point[0], y: point[1] }, flags: flags() },
      ...(type === 'Npc' ? { npc: {} } : {}),
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    const tile = map.getTile(...point)!
    if (!tile[type]) tile[type] = {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  const pc = add('0', '16086.json', 'Pc', [10, 1]),
    pc2 = add('1', 'pc-2.json', 'Pc', [10, 10])
  leaders.set('0', pc)
  leaders.set('1', pc2)
  const npc = add('original-guid-a', NPC, 'Npc', [1, 1]),
    other = add('original-guid-b', OTHER, 'Npc', [1, 10])
  const definitions: DynamicFollowerDefinition[] = [npc, other].map(entity => ({
    objectId: entity.sourcePath,
    policy: 'engine-hybrid-follow-v1',
    home: [entity.base.location.x, entity.base.location.y],
    label: `Owned ${entity.id}`,
    followDistance: 2,
    commandRange: 32,
    stepGameMs: 80,
    thinkGameMs: 80,
    switchMargin: 0.1,
    minCommitGameMs: 80,
  }))
  const party = new Membership([
    { id: '0', type: 'Pc' },
    { id: '1', type: 'Pc' },
    { id: NPC, type: 'Npc' },
    { id: OTHER, type: 'Npc' },
  ])
  const create = (geometry = map) =>
    new Ai(geometry, null, leaders, undefined, navigation, new Map(), undefined, definitions)
  return { map, destination, entities, leaders, pc, pc2, npc, other, definitions, party, create }
}
const brain = (ai: AuthorityAi, id = NPC) => ai.snapshot().brains.find(row => row.id === id)!
const occupants = (tile: AuthorityTile) => tile.Npc as Record<string, AuthorityEntity>
function partyChange(f: ReturnType<typeof fixture>, ai: AuthorityAi, operations: readonly PartyOperation[]) {
  const membership = f.party.prepareBatch(operations)
  assert.ok('candidate' in membership)
  const prepared = ai.prepareFollowers(membership.candidate)
  membership.apply()
  prepared.apply()
  return { membership, prepared }
}
const join = (npcId = NPC, leaderId = '0'): PartyOperation => ({ kind: 'join', npcId, leaderId, mode: 'force' })
const wait = (npcId = NPC): PartyOperation => ({
  kind: 'wait',
  npcId,
  facts: {
    nowGameMs: 0,
    npcWaitIndex: 1,
    leaderExtraordinaryCharisma: false,
    persuasionTraining: 0,
    mindControlled: false,
  },
})
const detach = (npcId = NPC): PartyOperation => ({ kind: 'dismiss', npcId, force: true })
function advance(ai: AuthorityAi, through: number, from = 0) {
  for (let now = from; now <= through; now += 80) ai.tick(now, () => true, null)
}

test('dynamic source catalog starts inactive and preserves canonical source IDs, original instances and immutable home', () => {
  const f = fixture(),
    ai = f.create(),
    source = f.npc,
    home = [...f.definitions[0]!.home]
  assert.equal(ai.snapshot().version, 5)
  assert.deepEqual(ai.companionCandidates('0'), [])
  assert.deepEqual(
    ai.snapshot().dynamicFollowers?.map(row => row.state),
    ['unaffiliated', 'unaffiliated'],
  )
  advance(ai, 320)
  assert.deepEqual(brain(ai).location, home)
  assert.equal(brain(ai).movement, null)
  assert.strictEqual(f.entities.get('original-guid-a'), source)
  assert.equal(f.entities.size, 4)
  assert.deepEqual(f.npc.npc, {})
  f.definitions[0]!.home[0] = 55
  partyChange(f, ai, [join()])
  advance(ai, 1280, 400)
  assert.notDeepEqual(brain(ai).location, home)
  assert.strictEqual(f.entities.get(source.id), source)
  assert.equal(source.sourcePath, NPC)
  assert.deepEqual(source.npc, {})
})

test('recruitment binds the active leader, uses existing follow spacing/collision and does not expose another leader', () => {
  const f = fixture(),
    ai = f.create(),
    before = ai.snapshot(),
    member = f.party.prepareBatch([join()])
  assert.ok('candidate' in member)
  const prepared = ai.prepareFollowers(member.candidate)
  assert.deepEqual(ai.snapshot(), before)
  assert.deepEqual(ai.companionCandidates('0'), [])
  assert.equal(prepared.changed, true)
  member.apply()
  prepared.apply()
  assert.deepEqual(
    ai.companionCandidates('0').map(row => [row.id, row.ownerId, row.order]),
    [[NPC, '0', 'follow']],
  )
  assert.deepEqual(ai.companionCandidates('1'), [])
  assert.equal(ai.issueOrder(NPC, '0', 'wait').code, 'PARTY_TRANSITION_REQUIRED')
  assert.equal(ai.issueOrder(NPC, '1', 'wait').code, 'FORBIDDEN')
  advance(ai, 2400)
  assert.equal(
    Math.abs(f.pc.base.location.x - f.npc.base.location.x) + Math.abs(f.pc.base.location.y - f.npc.base.location.y),
    2,
  )
  assert.notDeepEqual(brain(ai).location, [10, 1])
  assert.equal(occupants(f.map.getTile(...brain(ai).location)!)[f.npc.id], f.npc)
})

test('wait and dismissal stop at the committed pose and release reservations without a teleport or home reset', () => {
  const f = fixture(),
    ai = f.create()
  partyChange(f, ai, [join(), join(OTHER, '1')])
  ai.tick(0, () => true, null)
  assert.ok(brain(ai).movement)
  const pending = brain(ai).movement!.to,
    oldOther = brain(ai, OTHER)
  const before = ai.snapshot(),
    transition = partyChange(f, ai, [wait()])
  assert.equal(brain(ai).order.kind, 'wait')
  assert.equal(brain(ai).movement, null)
  assert.equal(ai.isReserved(pending), false)
  assert.equal(ai.snapshot().dynamicFollowers!.find(row => row.objectId === NPC)!.leaderId, '0')
  assert.deepEqual(ai.companionCandidates('0'), [])
  assert.deepEqual(brain(ai, OTHER), oldOther)
  advance(ai, 640)
  assert.deepEqual(brain(ai).location, [1, 1])
  assert.deepEqual(f.npc.base.location, { x: 1, y: 1 })
  const second = fixture(),
    otherAi = second.create()
  partyChange(second, otherAi, [join()])
  advance(otherAi, 480)
  const at = brain(otherAi).location
  partyChange(second, otherAi, [detach()])
  advance(otherAi, 2400, 560)
  assert.deepEqual(brain(otherAi).location, at)
  assert.equal(brain(otherAi).movement, null)
  assert.deepEqual(otherAi.companionCandidates('0'), [])
  assert.equal(second.npc.sourcePath, NPC)
  assert.strictEqual(second.entities.get(second.npc.id), second.npc)
  // A separate non-ticked transition proves exact reversal without changing the
  // committed NPC pose; the earlier wait has correctly become superseded.
  assert.throws(() => transition.prepared.rollback(), /superseded/)
  assert.notDeepEqual(ai.snapshot(), before)
})

test('unwait resumes the same follower; reassignment changes ownership only through a reciprocal party candidate', () => {
  const f = fixture(),
    ai = f.create()
  partyChange(f, ai, [join(), wait()])
  advance(ai, 160)
  partyChange(f, ai, [{ kind: 'unwait', npcId: NPC, mode: 'force' }])
  assert.equal(brain(ai).order.kind, 'follow')
  assert.equal(ai.companionCandidates('0').length, 1)
  ai.tick(160, () => true, null)
  assert.ok(brain(ai).movement)
  partyChange(f, ai, [detach(), join(NPC, '1')])
  assert.deepEqual(ai.companionCandidates('0'), [])
  assert.equal(ai.companionCandidates('1')[0]!.id, NPC)
  assert.equal(brain(ai).movement, null)
  advance(ai, 480, 240)
  assert.equal(brain(ai).selection!.targetKey, 'leader:1')
})

test('dynamic movement honors external reservations, script gates and leader/NPC instance replacement', () => {
  for (const gate of ['reservation', 'script', 'leader', 'npc', 'Off']) {
    const f = fixture(),
      ai = f.create()
    partyChange(f, ai, [join()])
    ai.tick(0, () => true, null)
    const reserved = brain(ai).movement!.to
    if (gate === 'leader') f.entities.set('0', { ...f.pc })
    if (gate === 'npc') f.entities.set(f.npc.id, { ...f.npc })
    if (gate === 'Off') (f.npc.base.flags as ReturnType<typeof flags>).add('Off')
    ai.tick(80, () => gate !== 'script', gate === 'reservation' ? reserved : null)
    assert.equal(brain(ai).movement, null, gate)
    assert.equal(ai.isReserved(reserved), false, gate)
    assert.deepEqual(brain(ai).location, [1, 1], gate)
    assert.equal(occupants(f.map.getTile(1, 1)!)[f.npc.id], f.npc)
  }
})

test('dynamic pending doors are canceled by Wait and a scripted door party transition cannot revive follow', () => {
  for (const duringOpening of [false, true]) {
    const f = fixture()
    let ai: AuthorityAi,
      opened = 0
    f.map.getTile(2, 1)!.blocked = true
    const nav: AiDoorNavigation = {
      canPlan: (_actor, x, y) => x === 2 && y === 1,
      findPath: (_actor, from, to) => [[...from], [2, 1], [...to]],
      doorAt: (_actor, x, y) => (x === 2 && y === 1 ? { id: 'owned-door', location: [2, 1] } : null),
      ensureOpen: () => {
        opened++
        f.map.getTile(2, 1)!.blocked = false
        if (duringOpening) partyChange(f, ai, [wait()])
        return { opened: true }
      },
    }
    ai = new Ai(f.map, null, f.leaders, undefined, nav, new Map(), undefined, f.definitions)
    partyChange(f, ai, [join()])
    ai.tick(0, () => true, null)
    assert.equal(brain(ai).pendingDoor!.id, 'owned-door')
    assert.equal(opened, 0)
    if (!duringOpening) partyChange(f, ai, [wait()])
    ai.tick(80, () => true, null)
    assert.equal(opened, duringOpening ? 1 : 0)
    assert.equal(brain(ai).order.kind, 'wait')
    assert.equal(brain(ai).pendingDoor, null)
    assert.equal(brain(ai).movement, null)
    assert.deepEqual(brain(ai).location, [1, 1])
    assert.deepEqual(ai.companionCandidates('0'), [])
    advance(ai, 400, 160)
    assert.equal(opened, duringOpening ? 1 : 0)
  }
})

test('a follower yields to later cells in the accepted player route, then resumes after the route clears', () => {
  const f = fixture(),
    ai = f.create()
  partyChange(f, ai, [join()])
  const route: Position[] = [
    [9, 1],
    [8, 1],
    [7, 1],
    [6, 1],
    [5, 1],
    [4, 1],
    [3, 1],
  ]
  for (let now = 0; now <= 800; now += 80) {
    ai.tick(now, () => true, route[0]!, route)
    const state = brain(ai)
    assert.ok(!route.some(point => point.join(',') === state.location.join(',')))
    assert.ok(!state.movement || !route.some(point => point.join(',') === state.movement!.to.join(',')))
  }
  assert.deepEqual(brain(ai).location, [2, 1], 'The follower may use a safe tile outside the route')
  for (let now = 880; now <= 1600; now += 80) ai.tick(now, () => true, null)
  assert.ok(brain(ai).location[0] > 2, 'A completed or canceled player route releases its reservations')
})

test('new player route reservations cancel an uncommitted follower step without moving its instance', () => {
  const f = fixture(),
    ai = f.create()
  partyChange(f, ai, [join()])
  ai.tick(0, () => true, null)
  assert.deepEqual(brain(ai).movement!.to, [2, 1])
  ai.tick(
    80,
    () => true,
    [9, 1],
    [
      [9, 1],
      [2, 1],
    ],
  )
  assert.deepEqual(brain(ai).location, [1, 1])
  assert.equal(brain(ai).movement, null)
  assert.equal(ai.isReserved([2, 1]), false)
  assert.strictEqual(occupants(f.map.getTile(1, 1)!)[f.npc.id], f.npc)
  assert.equal(occupants(f.map.getTile(2, 1)!)?.[f.npc.id], undefined)
})

test('dynamic binding transaction rollback restores tasks, reservation and diagnostics; stale candidates reject', () => {
  const f = fixture(),
    ai = f.create()
  partyChange(f, ai, [join()])
  ai.tick(0, () => true, null)
  const before = ai.snapshot(),
    diagnostics = ai.diagnostics(),
    member = f.party.prepareBatch([wait()])
  assert.ok('candidate' in member)
  const prepared = ai.prepareFollowers(member.candidate),
    stale = ai.prepareFollowers(member.candidate)
  member.apply()
  prepared.apply()
  assert.equal(brain(ai).movement, null)
  prepared.rollback()
  member.rollback()
  assert.deepEqual(ai.snapshot(), before)
  assert.deepEqual(ai.diagnostics(), diagnostics)
  assert.equal(ai.isReserved(before.brains[0]!.movement!.to), true)
  assert.throws(() => stale.apply(), /stale/)
  const tickStale = ai.prepareFollowers(f.party.snapshot())
  ai.tick(1, () => true, null)
  assert.throws(() => tickStale.apply(), /stale/)
})

test('v5 checkpoint requires matching world party membership and restores candidate poses/tasks transactionally', () => {
  const f = fixture(),
    ai = f.create()
  partyChange(f, ai, [join()])
  ai.tick(0, () => true, null)
  ai.tick(40, () => true, null)
  const saved = ai.snapshot(),
    savedParty = f.party.snapshot()
  partyChange(f, ai, [wait()])
  const waiting = ai.snapshot()
  assert.throws(() => ai.prepareRestore(saved, saved.clockMs), /dynamic party candidate/)
  assert.throws(() => ai.prepareRestore(saved, saved.clockMs, f.party.snapshot()), /catalog\/membership/)
  const prepared = ai.prepareRestore(saved, saved.clockMs, savedParty)
  prepared.apply()
  assert.deepEqual(ai.snapshot(), saved)
  assert.equal(ai.isReserved([2, 1]), true)
  prepared.rollback()
  assert.deepEqual(ai.snapshot(), waiting)
  assert.equal(ai.isReserved([2, 1]), false)
  const fresh = fixture(),
    second = fresh.create(),
    membership = fresh.party.prepareRestore(savedParty)
  const restore = second.prepareRestore(saved, saved.clockMs, membership.candidate)
  membership.apply()
  restore.apply()
  second.tick(80, () => true, null)
  assert.deepEqual(brain(second).location, [2, 1])
  assert.equal(fresh.npc.id, f.npc.id)
})

test('malformed/stale dynamic checkpoint catalog and inactive navigation reject before placement', () => {
  const f = fixture(),
    ai = f.create()
  partyChange(f, ai, [join()])
  ai.tick(0, () => true, null)
  const before = ai.snapshot(),
    mutations: Array<(value: any) => void> = [
      value => {
        value.version = 4
      },
      value => {
        delete value.dynamicFollowers
      },
      value => {
        value.dynamicFollowers.reverse()
      },
      value => {
        value.dynamicFollowers[0].leaderId = '1'
      },
      value => {
        value.dynamicFollowers[0].objectId = f.npc.id
      },
      value => {
        value.dynamicFollowers.push(value.dynamicFollowers[0])
      },
      value => {
        value.dynamicFollowers[0].extra = true
      },
      value => {
        value.brains[0].order = { kind: 'wait', leaderId: '0' }
      },
      value => {
        value.brains[0].order = { kind: 'follow', leaderId: '1' }
      },
    ]
  for (const mutate of mutations) {
    const value = structuredClone(before)
    mutate(value)
    assert.throws(() => ai.prepareRestore(value, value.clockMs, f.party.snapshot()))
    assert.deepEqual(ai.snapshot(), before)
    assert.deepEqual(f.npc.base.location, { x: 1, y: 1 })
  }
  const invalid = structuredClone(f.party.snapshot()) as any
  invalid.leaders.find((row: any) => row.id === '0').followers = []
  assert.throws(() => ai.prepareFollowers(invalid), /reciprocal/)
  invalid.members.find((row: any) => row.id === NPC).leaderId = 'missing'
  assert.throws(() => ai.prepareFollowers(invalid), /membership/)
})

test('same source IDs in separate worlds do not share bindings and disposal revokes prepared capabilities', () => {
  const f = fixture(),
    other = fixture(),
    ai = f.create(),
    second = other.create()
  partyChange(f, ai, [join()])
  advance(ai, 320)
  assert.equal(second.companionCandidates('0').length, 0)
  assert.deepEqual(brain(second).location, [1, 1])
  const prepared = ai.prepareFollowers(f.party.snapshot())
  ai.dispose()
  assert.throws(() => prepared.apply(), /stale/)
  assert.deepEqual(ai.snapshots(), [])
  assert.equal(
    ai.tick(400, () => true, null),
    false,
  )
})

test('future transfer stages no placement and requires safe same-instance placement before moving its brain', () => {
  const f = fixture(true),
    ai = f.create(),
    target = f.create(f.destination!),
    original = f.npc
  partyChange(f, ai, [join()])
  ai.tick(0, () => true, null)
  const before = ai.snapshot(),
    empty = target.snapshot(),
    point: Position = [5, 5]
  const transfer = ai.prepareFollowerTransfer(NPC, target, point, f.party.snapshot(), 40)
  point[0] = 50
  assert.deepEqual(transfer.sourceHome, [1, 1])
  assert.equal(transfer.entityId, 'original-guid-a')
  assert.deepEqual(ai.snapshot(), before)
  assert.deepEqual(target.snapshot(), empty)
  assert.deepEqual(f.npc.base.location, { x: 1, y: 1 })
  assert.throws(() => transfer.apply(), /unplaced/)
  // Owned host placement stand-in: move the same object and occupancy, never
  // replace/spawn it. Production travel must additionally preflight its world.
  delete occupants(f.map.getTile(1, 1)!)[original.id]
  original.map = f.destination!
  original.base.location.x = 5
  original.base.location.y = 5
  f.destination!.getTile(5, 5)!.Npc = { [original.id]: original }
  transfer.apply()
  assert.equal(
    ai.snapshot().brains.some(row => row.id === NPC),
    false,
  )
  assert.equal(target.snapshot().brains[0]!.id, NPC)
  assert.deepEqual(brain(target).location, [5, 5])
  assert.equal(brain(target).movement, null)
  assert.equal(target.companionCandidates('0')[0]!.id, NPC)
  assert.strictEqual(f.entities.get(original.id), original)
  assert.equal(ai.isReserved([2, 1]), false)
  assert.deepEqual(transfer.sourceHome, [1, 1])
  transfer.rollback()
  delete occupants(f.destination!.getTile(5, 5)!)[original.id]
  original.map = f.map
  original.base.location.x = 1
  original.base.location.y = 1
  occupants(f.map.getTile(1, 1)!)[original.id] = original
  assert.deepEqual(ai.snapshot(), before)
  assert.deepEqual(target.snapshot(), empty)
  assert.equal(ai.isReserved([2, 1]), true)
  assert.strictEqual(f.entities.get(original.id), original)
})

test('dynamic definitions reject guessed policy, invalid timing, moved source homes and missing original instances', () => {
  for (const mutate of [
    (rows: any[]) => {
      rows[0].policy = 'original-packet-parity'
    },
    (rows: any[]) => {
      rows[0].stepGameMs = 81
    },
    (rows: any[]) => {
      rows[0].followDistance = 0
    },
    (rows: any[]) => {
      rows[0].home = [2, 1]
    },
    (rows: any[]) => {
      rows[0].objectId = 'original-guid-a'
    },
    (rows: any[]) => {
      rows.push(rows[0])
    },
  ]) {
    const f = fixture()
    mutate(f.definitions)
    assert.throws(() => f.create(), /dynamic follower/)
  }
})
