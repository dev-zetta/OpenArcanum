// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source JMP bytes, real Manager/placement, bounded lifecycle participants.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
const HOME = 'Owned jump home',
  AWAY = 'Owned jump away',
  EXIT = 'owned:authored-exit',
  SOURCE = [5, 5] as const,
  DESTINATION = [7, 9] as const
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export {default as Travel,prepareActorPlacement} from './server/authority/AuthorityTravel';
    export {loadOriginalJumpPointContent} from './server/authority/OriginalJumpPointContent';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-travel-lifecycle.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
function cleanup(cell: { current: { manager: any; travel: any } | null }) {
  return () => {
    const current = cell.current
    cell.current = null
    if (!current) return
    current.travel?.dispose()
    for (const entity of [...current.manager.entities.values()] as any[]) current.manager.removeEntity(entity)
  }
}
async function fixture(
  t: import('node:test').TestContext,
  options: {
    applyError?: Error
    publishError?: Error
    preflightError?: Error
    rollbackError?: Error
    rollbackPreflightError?: Error
    discardError?: Error
    noOptional?: boolean
  } = {},
) {
  const document = {
    Base: { type: 'Pc', prototype: 16086, location: [...SOURCE], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(document)
        },
      },
    })
  const cell = { current: { manager, travel: null } as { manager: any; travel: any } | null }
  t.after(cleanup(cell))
  await manager.loadPrototype('16086', '16086')
  function map(id: string) {
    const tiles = new Map<string, any>(),
      sectors = new Map<string, any>()
    return {
      id,
      width: 1,
      height: 1,
      world: { events },
      entityManager: manager,
      getTile(x: number, y: number) {
        if (x < 0 || x >= 64 || y < 0 || y >= 64) return undefined
        const key = x + ',' + y
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      getSectorFromLocation(point: any) {
        const key = (point.x >> 6) + ',' + (point.y >> 6)
        if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
        return sectors.get(key)
      },
      isTileBlocked() {
        return false
      },
    }
  }
  const home = map(HOME),
    away = map(AWAY),
    maps = new Map([
      [HOME, home],
      [AWAY, away],
    ])
  const world = api.bindAuthorityWorld(maps, home),
    actor = await manager.newEntity('0', { Base: { prototype: 16086 } })
  actor.sourcePath = '16086.json'
  actor.map = home
  home.getTile(...SOURCE).Pc = { '0': actor }
  home.getSectorFromLocation(actor.base.location).entities.set('0', actor)
  const files = new Map<string, Buffer>(),
    put = (name: string, sourceEntry: string, bytes: Buffer) => {
      files.set(name, bytes)
      return { path: name, sourceEntry, sha256: createHash('sha256').update(bytes).digest('hex') }
    }
  const raw = Buffer.alloc(36)
  raw.writeInt32LE(1)
  raw.writeUInt32LE(SOURCE[1], 12)
  raw.writeUInt32LE(SOURCE[0], 16)
  raw.writeInt32LE(2, 20)
  raw.writeUInt32LE(DESTINATION[1], 28)
  raw.writeUInt32LE(DESTINATION[0], 32)
  const source = await api.loadOriginalJumpPointContent(
    {
      format: 'openarcanum-original-jump-points',
      version: 1,
      profile: 'native-map-jmp-v1',
      mapList: put(
        'source/MapList.mes',
        'rules/MapList.mes',
        Buffer.from('{5000}{Home,5,5}\n{5001}{Away,9,7}\n', 'latin1'),
      ),
      maps: [
        { mapId: HOME, mapListKey: 5000, jumps: put('source/home.jmp', 'maps/Home/map.jmp', raw) },
        { mapId: AWAY, mapListKey: 5001, jumps: put('source/away.jmp', 'maps/Away/map.jmp', Buffer.alloc(4)) },
      ],
    },
    {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  )
  const calls: string[] = [],
    prepareArguments: any[] = []
  let active = home,
    lastParticipant: any
  const rules = {
    format: 'openarcanum-travel',
    version: 1,
    maps: [
      { id: HOME, mapListId: 5000 },
      { id: AWAY, mapListId: 5001 },
    ],
    exits: [
      {
        id: EXIT,
        mapId: HOME,
        location: [6, 5],
        destinationMapId: AWAY,
        destination: DESTINATION,
        activation: 'tile',
        label: 'Owned authored exit',
      },
    ],
  }
  const travel = new api.Travel(rules, maps, actor, {
    jumpPoints: source,
    activeMap: () => active,
    blocked: () => false,
    canTravel: () => true,
    activate() {
      throw Error('The party lifecycle owns activation')
    },
    preparePartyTravel(destination: any, point: any, off: any, draft: any) {
      calls.push('prepare')
      prepareArguments.push({ destination, point: [...point], off, draft })
      const placement = api.prepareActorPlacement(actor, destination, point),
        previous = active
      const participant: any = {
        apply() {
          calls.push('apply')
          placement.apply()
          active = destination
          world.activeMap = destination
          if (options.applyError) throw options.applyError
        },
        rollback() {
          calls.push('rollback')
          if (options.rollbackError) throw options.rollbackError
          placement.rollback()
          active = previous
          world.activeMap = previous
        },
      }
      if (!options.noOptional)
        Object.assign(participant, {
          preflightApply() {
            assert.equal(this === participant, true)
            calls.push('preflightApply')
            if (options.preflightError) throw options.preflightError
          },
          preflightRollback() {
            assert.equal(this === participant, true)
            calls.push('preflightRollback')
            if (options.rollbackPreflightError) throw options.rollbackPreflightError
          },
          publish() {
            assert.equal(this === participant, true)
            calls.push('publish')
            if (options.publishError) throw options.publishError
          },
          discard() {
            assert.equal(this === participant, true)
            calls.push('discard')
            if (options.discardError) throw options.discardError
          },
        })
      lastParticipant = participant
      return participant
    },
  })
  cell.current!.travel = travel
  return {
    manager,
    actor,
    home,
    away,
    travel,
    calls,
    prepareArguments,
    get active() {
      return active
    },
    get participant() {
      return lastParticipant
    },
    reserve() {
      return travel.reserveOriginalJump(SOURCE)
    },
    point: () => [actor.base.location.x, actor.base.location.y],
  }
}

test('direct exit returns the complete optional party lifecycle without publishing during apply', async t => {
  const f = await fixture(t),
    pending = f.travel.prepareExit(f.travel.target('original-jump:map-1-row-0'))
  assert.deepEqual(f.calls, ['prepare'])
  pending.preflightApply()
  pending.apply()
  assert.equal(f.active === f.away && f.actor.map === f.away, true)
  assert.deepEqual(f.point(), DESTINATION)
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply'])
  pending.publish()
  pending.discard()
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply', 'publish', 'discard'])
})
test('script teleport forwards draft/off context and remains reversible until publication', async t => {
  const f = await fixture(t),
    draft = { owned: 'scalar-context' },
    pending = f.travel.prepareTeleports(
      [{ targetId: '0', mapId: 5001, location: [DESTINATION[1], DESTINATION[0]], coordinates: 'original' }],
      [{ targetId: 'door', off: true }],
      draft,
    )
  assert.deepEqual(f.prepareArguments[0].point, DESTINATION)
  assert.equal(f.prepareArguments[0].draft === draft, true)
  assert.deepEqual(f.prepareArguments[0].off, { door: true })
  pending.preflightApply()
  pending.apply()
  pending.preflightRollback()
  pending.rollback()
  pending.discard()
  assert.equal(f.active === f.home && f.actor.map === f.home, true)
  assert.deepEqual(f.point(), SOURCE)
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply', 'preflightRollback', 'rollback', 'discard'])
})
test('original reservation completion publishes only after real placement and always releases preparation', async t => {
  const f = await fixture(t),
    reservation = f.reserve()
  assert.equal(reservation.id, 'original-jump:map-1-row-0')
  assert.deepEqual(f.calls, [])
  reservation.complete()
  assert.equal(f.active === f.away && f.actor.map === f.away, true)
  assert.deepEqual(f.point(), DESTINATION)
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply', 'publish', 'discard'])
  assert.throws(() => reservation.complete(), /consumed|cancelled/)
})
test('preflight failure discards a reserved arrival without applying or publishing', async t => {
  const original = Error('owned travel preflight failure'),
    f = await fixture(t, { preflightError: original }),
    reservation = f.reserve()
  assert.throws(
    () => reservation.complete(),
    error => error === original,
  )
  assert.equal(f.active === f.home && f.actor.map === f.home, true)
  assert.deepEqual(f.point(), SOURCE)
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'discard'])
  assert.equal(f.reserve() !== null, true, 'failed completion consumes the old reservation and releases its slot')
})
test('partial apply failure rolls back real placement before discard and preserves its original error', async t => {
  const original = Error('owned travel apply failure'),
    f = await fixture(t, { applyError: original }),
    reservation = f.reserve()
  assert.throws(
    () => reservation.complete(),
    error => error === original,
  )
  assert.equal(f.active === f.home && f.actor.map === f.home, true)
  assert.deepEqual(f.point(), SOURCE)
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply', 'preflightRollback', 'rollback', 'discard'])
  assert.equal(f.home.getTile(...SOURCE).Pc['0'] === f.actor, true)
  assert.equal(f.away.getTile(...DESTINATION).Pc?.['0'] === undefined, true)
})
test('publication failure never rewinds committed travel but still releases preparation', async t => {
  const original = Error('owned publication delivery failure'),
    f = await fixture(t, { publishError: original })
  assert.throws(
    () => f.reserve().complete(),
    error => error === original,
  )
  assert.equal(f.active === f.away && f.actor.map === f.away, true)
  assert.deepEqual(f.point(), DESTINATION)
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply', 'publish', 'discard'])
})
test('cleanup faults preserve the original apply failure and never skip discard', async t => {
  const original = Error('owned original apply failure'),
    rollback = Error('owned rollback refusal'),
    discard = Error('owned cleanup failure')
  const f = await fixture(t, { applyError: original, rollbackError: rollback, discardError: discard })
  assert.throws(
    () => f.reserve().complete(),
    error => {
      assert.equal(error instanceof AggregateError, true)
      assert.equal((error as AggregateError).cause === original, true)
      assert.equal((error as AggregateError).errors.length, 3)
      assert.equal(
        (error as AggregateError).errors[0] === original &&
          (error as AggregateError).errors[1] === rollback &&
          (error as AggregateError).errors[2] === discard,
        true,
      )
      return true
    },
  )
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply', 'preflightRollback', 'rollback', 'discard'])
})
test('failed rollback preflight does not start physical undo and reports both failures', async t => {
  const original = Error('owned partial arrival failure'),
    cleanup = Error('owned stale rollback'),
    f = await fixture(t, { applyError: original, rollbackPreflightError: cleanup })
  assert.throws(
    () => f.reserve().complete(),
    error => error instanceof AggregateError && error.cause === original && error.errors[1] === cleanup,
  )
  assert.equal(f.active === f.away && f.actor.map === f.away, true)
  assert.deepEqual(f.calls, ['prepare', 'preflightApply', 'apply', 'preflightRollback', 'discard'])
})
test('participants without optional lifecycle methods remain valid direct reservations', async t => {
  const f = await fixture(t, { noOptional: true })
  f.reserve().complete()
  assert.equal(f.active === f.away && f.actor.map === f.away, true)
  assert.deepEqual(f.calls, ['prepare', 'apply'])
})
test('disposal blocks prepared application while cleanup remains callable', async t => {
  const f = await fixture(t),
    pending = f.travel.prepareTeleports(
      [{ targetId: '0', mapId: AWAY, location: DESTINATION, coordinates: 'runtime' }],
      [],
    )
  f.travel.dispose()
  assert.throws(() => pending.preflightApply(), /disposed/)
  assert.throws(() => pending.apply(), /disposed/)
  pending.discard()
  assert.deepEqual(f.calls, ['prepare', 'discard'])
  assert.equal(f.actor.map === f.home, true)
})
