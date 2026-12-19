// SPDX-License-Identifier: GPL-3.0-or-later
// Scalar private journal and real Scene methods; no renderer loop or authority
// state is forged by a packet, and no native viewport instant-scroll is assumed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
const WORLD = '0123456789abcdef0123456789abcdef',
  OTHER = 'fedcba9876543210fedcba9876543210'
const home = () => ({ worldId: WORLD, positionEpoch: 1, mapId: 'Owned home', mapEpoch: 1 })
const away = () => ({ worldId: WORLD, positionEpoch: 1, mapId: 'Owned away', mapEpoch: 2 })
const event = (sequence: number, stage = 'roof', scope = home(), location: readonly number[] = [7, 11]) => ({
  version: 2,
  ...scope,
  sequence,
  revision: 99,
  stage,
  location: [...location],
})
const ack = (sequence: number, scope = home()) => ({
  version: 2,
  worldId: scope.worldId,
  positionEpoch: scope.positionEpoch,
  sequence,
})
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export * from './shared/render/PositionPresentation';
    export {default as AuthorityJournal} from './server/authority/AuthorityPositionPresentation';
    export {default as ClientJournal} from './client/ClientPositionPresentation'; export {default as Scene} from './client/Scene';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-position-presentation.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function client() {
  let context: any = home(),
    ready = true
  const calls: any[] = [],
    handlers: Record<string, (value: any) => void> = {}
  const host = {
    context: () => context,
    ready: () => ready,
    roof(value: any) {
      calls.push(['roof', value.mapId, [...value.location]])
      handlers.roof?.(value)
    },
    wall(value: any) {
      calls.push(['wall', value.mapId, [...value.location]])
      handlers.wall?.(value)
    },
    camera(value: any) {
      calls.push(['camera', value.mapId, [...value.location]])
      handlers.camera?.(value)
    },
  }
  const journal = new api.ClientJournal(host, context)
  return {
    journal,
    host,
    calls,
    handlers,
    setContext(value: any) {
      context = value
    },
    setReady(value: boolean) {
      ready = value
    },
  }
}
test('strict packet codec snapshots only bounded own stage data', () => {
  const raw = event(1),
    parsed = api.readPositionPresentationEvent(raw)
  raw.location[0] = 99
  raw.mapId = 'Changed'
  assert.deepEqual([parsed.mapId, parsed.location], ['Owned home', [7, 11]])
  assert.equal(Object.isFrozen(parsed) && Object.isFrozen(parsed.location), true)
  for (const mutate of [
    (v: any) => (v.ownerId = 'hidden'),
    (v: any) => (v.stage = 'teleport'),
    (v: any) => (v.location[0] = -1),
    (v: any) => (v.location[1] = 0x100000000),
    (v: any) => (v.sequence = 0),
    (v: any) => (v.worldId = 'short'),
    (v: any) => (v.mapEpoch = 0),
    (v: any) => (v.positionEpoch = 0),
    (v: any) => (v.revision = 0.5),
    (v: any) => (v.version = 1),
    (v: any) => (v.scriptEpoch = 1),
  ]) {
    const invalid = event(1)
    mutate(invalid)
    assert.throws(() => api.readPositionPresentationEvent(invalid), /Position presentation/)
  }
})
test('codec rejects accessors, proxies and sparse LOCATION without running caller getters', () => {
  let getters = 0
  const accessor = event(1)
  Object.defineProperty(accessor, 'stage', {
    enumerable: true,
    get() {
      getters++
      return 'roof'
    },
  })
  assert.throws(() => api.readPositionPresentationEvent(accessor), /accessors/)
  assert.throws(
    () =>
      api.readPositionPresentationEvent(
        new Proxy(event(1), {
          get() {
            getters++
            throw Error('must not run')
          },
        }),
      ),
    /own data/,
  )
  const sparse = event(1)
  delete sparse.location[0]
  assert.throws(() => api.readPositionPresentationEvent(sparse), /LOCATION/)
  assert.equal(getters, 0)
})
test('v2 marker and ACK require the independent position lifetime and reject the unused v1 wire', () => {
  assert.deepEqual(api.readPositionPresentationMarker({ version: 2, ...home() }), { version: 2, ...home() })
  assert.deepEqual(api.readPositionPresentationAcknowledgement(ack(0)), ack(0))
  assert.throws(() => api.readPositionPresentationMarker({ version: 1, ...home() }), /version/)
  assert.throws(() => api.readPositionPresentationAcknowledgement({ ...ack(0), version: 1 }), /acknowledgement/)
  assert.throws(
    () =>
      api.readPositionPresentationMarker({
        version: 2,
        worldId: WORLD,
        scriptEpoch: 1,
        mapId: 'Owned home',
        mapEpoch: 1,
      }),
    /missing/,
  )
  assert.throws(() => api.readPositionPresentationAcknowledgement({ ...ack(0), scriptEpoch: 1 }), /own data/)
})
test('server captures each reached map context while preserving supplied captured LOCATION order', () => {
  let scope = home(),
    revision = 10
  const journal = new api.AuthorityJournal({ context: () => scope, revision: () => revision }),
    rows: any[] = [],
    point: [number, number] = [7, 11]
  journal.append('roof', point)
  point[0] = 55
  journal.drain((row: any) => {
    rows.push(row)
    scope = away()
    revision++
  })
  journal.append('wall', [7, 11])
  journal.append('camera', [7, 11])
  journal.drain((row: any) => {
    rows.push(row)
  })
  assert.deepEqual(
    rows.map(row => [row.sequence, row.stage, row.mapId, row.mapEpoch, row.location, row.revision]),
    [
      [1, 'roof', 'Owned home', 1, [7, 11], 10],
      [2, 'wall', 'Owned away', 2, [7, 11], 11],
      [3, 'camera', 'Owned away', 2, [7, 11], 11],
    ],
  )
})
test('server replay/ack keeps every delivered stage and bounds unacknowledged memory', () => {
  const journal = new api.AuthorityJournal({ context: home, revision: () => 0 })
  for (let index = 0; index < 256; index++) journal.append(index % 2 ? 'wall' : 'roof', [1, 2])
  assert.throws(() => journal.append('camera', [1, 2]), /capacity/)
  journal.drain(() => {})
  assert.equal(journal.replay(ack(0)).length, 256)
  journal.acknowledge(ack(200))
  assert.equal(journal.replay(ack(200)).length, 56)
  assert.throws(() => journal.replay(ack(199)), /retained/)
  assert.throws(() => journal.acknowledge(ack(257)), /range/)
  journal.append('camera', [3, 4])
  assert.equal(journal.snapshot().nextSequence, 258)
})
test('server delivery fault consumes that attempt and halts later rows without retry', () => {
  const journal = new api.AuthorityJournal({ context: home, revision: () => 0 }),
    original = Error('owned delivery failed'),
    calls: number[] = []
  journal.append('roof', [1, 2])
  journal.append('wall', [1, 2])
  assert.throws(
    () =>
      journal.drain((row: any) => {
        calls.push(row.sequence)
        throw original
      }),
    error => error === original,
  )
  assert.deepEqual(calls, [1])
  assert.equal(journal.snapshot().deliveredSequence, 1)
  assert.throws(() => journal.drain(() => {}), /halted/)
  assert.throws(() => journal.append('camera', [1, 2]), /halted/)
})
test('server supports synchronous acknowledgement and append during delivery without losing a row', () => {
  const journal = new api.AuthorityJournal({ context: home, revision: () => 0 }),
    calls: number[] = []
  journal.append('roof', [1, 2])
  journal.drain((row: any) => {
    calls.push(row.sequence)
    journal.acknowledge(ack(row.sequence))
    if (row.sequence === 1) journal.append('wall', [1, 2])
  })
  assert.deepEqual(calls, [1, 2])
  assert.equal(journal.snapshot().rows.length, 0)
})
test('server reset requires a new session and disposal releases its host closures', () => {
  let scope = home()
  const journal = new api.AuthorityJournal({ context: () => scope, revision: () => 0 })
  assert.throws(() => journal.reset(home()), /new authority session/)
  scope = { ...home(), positionEpoch: 2 }
  journal.reset(scope)
  assert.equal(journal.append('camera', [1, 2]).sequence, 1)
  journal.drain(() => {})
  assert.throws(() => journal.acknowledge(ack(1)), /another authority session/)
  assert.throws(() => journal.replay(ack(0)), /another authority session/)
  assert.equal(journal.snapshot().rows.length, 1)
  journal.acknowledge(ack(1, scope))
  assert.equal(journal.snapshot().rows.length, 0)
  journal.dispose()
  assert.equal(journal.snapshot().disposed, true)
  assert.throws(() => journal.append('roof', [1, 2]), /disposed/)
})
test('client applies every same-LOCATION stage immediately without revision or latest-pose conflation', () => {
  const f = client()
  f.journal.receive(event(1, 'roof'))
  f.journal.receive(event(2, 'wall'))
  f.journal.receive(event(3, 'camera'))
  assert.deepEqual(f.calls, [
    ['roof', 'Owned home', [7, 11]],
    ['wall', 'Owned home', [7, 11]],
    ['camera', 'Owned home', [7, 11]],
  ])
  assert.equal(f.journal.snapshot().completedSequence, 3)
})
test('client buffers exact gaps and unready resources then drains all rows in order', () => {
  const f = client()
  f.setReady(false)
  f.journal.receive(event(3, 'camera'))
  f.journal.receive(event(1, 'roof'))
  f.journal.receive(event(2, 'wall'))
  assert.equal(f.calls.length, 0)
  assert.equal(f.journal.snapshot().pending.length, 3)
  f.setReady(true)
  f.journal.drain()
  assert.deepEqual(
    f.calls.map(row => row[0]),
    ['roof', 'wall', 'camera'],
  )
  assert.equal(f.journal.snapshot().completedSequence, 3)
})
test('client deduplicates exact replay and rejects changed consumed or pending stages', () => {
  const f = client()
  assert.equal(f.journal.receive(event(1)), true)
  assert.equal(f.journal.receive(event(1)), false)
  assert.throws(() => f.journal.receive(event(1, 'wall')), /conflicting replay/)
  f.setReady(false)
  f.journal.receive(event(2, 'wall'))
  assert.equal(f.journal.receive(event(2, 'wall')), false)
  assert.throws(() => f.journal.receive(event(2, 'camera')), /conflicting pending/)
  assert.equal(f.calls.length, 1)
})
test('client drains source before map retirement and destination only after resources become ready', () => {
  const f = client()
  f.journal.receive(event(1, 'roof'))
  f.journal.receive(event(2, 'wall'))
  f.journal.receive(event(3, 'camera'))
  f.journal.receive(event(4, 'roof', away(), [20, 30]))
  assert.equal(f.calls.length, 3)
  f.journal.beforeMapChange(away())
  f.setContext(away())
  f.setReady(false)
  f.journal.drain()
  assert.equal(f.calls.length, 3)
  f.setReady(true)
  f.journal.drain()
  assert.deepEqual(f.calls[3], ['roof', 'Owned away', [20, 30]])
})
test('map changes between callbacks preserve captured LOCATION while each new stage uses its own context', () => {
  const f = client()
  f.handlers.roof = () => {
    f.setContext(away())
  }
  f.journal.receive(event(1, 'roof', home(), [7, 11]))
  f.journal.receive(event(2, 'wall', away(), [7, 11]))
  f.journal.receive(event(3, 'camera', away(), [7, 11]))
  assert.deepEqual(f.calls, [
    ['roof', 'Owned home', [7, 11]],
    ['wall', 'Owned away', [7, 11]],
    ['camera', 'Owned away', [7, 11]],
  ])
})
test('missed old-map stages and sequence holes fail before silent map retirement', () => {
  const f = client()
  f.setReady(false)
  f.journal.receive(event(1, 'roof'))
  assert.throws(() => f.journal.beforeMapChange(away()), /undrained/)
  const g = client()
  g.journal.receive(event(2, 'wall'))
  assert.throws(() => g.journal.beforeMapChange(away()), /sequence hole/)
  const h = client()
  h.setContext(away())
  assert.throws(() => h.journal.receive(event(1, 'roof')), /not drained before map activation/)
  assert.match(h.journal.snapshot().fault, /not drained/)
})
test('client callback fault consumes its row, keeps later rows halted and ACKs only completed callbacks', () => {
  const f = client(),
    original = Error('owned roof callback failed')
  f.setReady(false)
  f.journal.receive(event(1, 'roof'))
  f.journal.receive(event(2, 'wall'))
  f.handlers.roof = () => {
    throw original
  }
  f.setReady(true)
  assert.throws(
    () => f.journal.drain(),
    error => error === original,
  )
  assert.equal(f.journal.snapshot().nextSequence, 2)
  assert.equal(f.journal.snapshot().completedSequence, 0)
  assert.deepEqual(f.journal.acknowledgement(), ack(0))
  assert.equal(f.journal.snapshot().pending.length, 1)
  assert.deepEqual(
    f.calls.map(row => row[0]),
    ['roof'],
  )
  assert.throws(() => f.journal.drain(), /halted/)
})
test('client rejects stale lifetimes, caps gap windows and never retries an old callback after reset', () => {
  const f = client()
  assert.equal(f.journal.receive(event(1, 'roof', { ...home(), worldId: OTHER })), false)
  assert.throws(() => f.journal.receive(event(257)), /window/)
  f.handlers.roof = () => {
    const next = { ...home(), positionEpoch: 2 }
    f.setContext(next)
    f.journal.reset(next)
  }
  f.journal.receive(event(1))
  assert.equal(f.journal.snapshot().completedSequence, 0)
  assert.equal(f.journal.receive(event(2, 'wall')), false)
  f.handlers.roof = () => {}
  f.journal.receive(event(1, 'roof', { ...home(), positionEpoch: 2 }))
  assert.equal(f.calls.length, 2)
  assert.equal(f.journal.snapshot().completedSequence, 1)
  assert.throws(() => f.journal.reset({ ...home(), positionEpoch: 2 }), /new authority session/)
  f.journal.dispose()
  assert.throws(() => f.journal.receive(event(2)), /disposed/)
  let contextReads = 0
  const g = client()
  g.host.context = () => {
    contextReads++
    return home()
  }
  g.host.ready = () => {
    g.journal.dispose()
    return true
  }
  g.journal.receive(event(1))
  assert.equal(contextReads, 1, 'disposed readiness must not read the retired host again')
  assert.equal(g.calls.length, 0)
})
test('async stage results fail closed instead of releasing later callbacks', () => {
  const f = client()
  f.host.roof = () => Promise.resolve() as any
  assert.throws(() => f.journal.receive(event(1)), /synchronously/)
  assert.equal(f.journal.snapshot().completedSequence, 0)
})
function scene() {
  const calls: any[] = [],
    map: any = { id: 'Owned home' },
    world: any = { maps: new Map() }
  world.maps.set(map.id, map)
  map.world = world
  const view: any = Object.create(api.Scene.prototype)
  Object.assign(view, {
    client: { map, world, player: { map, base: { location: { x: 40, y: 50 } } } },
    gameEngine: { world },
    activeMap: map,
    roofLayer: {
      map,
      snapshot: () => ({ native: true }),
      refreshPosition(point: any) {
        calls.push(['roof', Array.isArray(point) ? [...point] : [point.x, point.y]])
      },
      updateVisibility(point: any) {
        calls.push(['coverage', point.x, point.y])
      },
    },
    wallOcclusion: {
      snapshot: () => ({ mapId: map.id, error: null }),
      refresh(point: any) {
        calls.push(['wall', [...point]])
        return { walls: [] }
      },
    },
    renderer: {
      update() {
        calls.push(['renderer'])
      },
      stage: {
        moveCenter(x: number, y: number) {
          calls.push(['viewport', x, y])
        },
      },
    },
  })
  view.configurePositionPresentation(true)
  return { view, map, world, calls }
}
test('real Scene captured roof/wall APIs ignore later PC pose and gate modern per-frame polling', () => {
  const f = scene()
  f.view.refreshPositionRoof(f.map.id, [7, 11])
  f.view.refreshPositionWall(f.map.id, [7, 11])
  f.view.update(10, 16)
  assert.deepEqual(f.calls, [
    ['roof', [7, 11]],
    ['coverage', 7, 11],
    ['wall', [7, 11]],
    ['coverage', 7, 11],
    ['renderer'],
  ])
  f.view.configurePositionPresentation(false)
  f.view.update(20, 16)
  assert.deepEqual(f.calls.slice(-3), [['roof', [40, 50]], ['wall', [40, 50]], ['renderer']])
})
test('real Scene camera stage stores captured anchor; only explicitly named modern adapter moves viewport', () => {
  const f = scene(),
    point = [7, 11]
  f.view.capturePositionCamera(f.map.id, point)
  point[0] = 99
  assert.deepEqual(f.view.positionCameraAnchorSnapshot(), { mapId: f.map.id, location: [7, 11] })
  assert.equal(f.calls.length, 0)
  f.view.centerViewportOnPositionAnchor()
  assert.deepEqual(f.calls, [['viewport', -160, 360]])
})
test('real Scene rejects missing source profiles, invalid LOCATION and replaced canonical world/map', () => {
  const f = scene()
  assert.throws(() => f.view.refreshPositionRoof(f.map.id, [-1, 2]), /LOCATION/)
  f.view.roofLayer.snapshot = () => ({ native: false })
  assert.throws(() => f.view.refreshPositionRoof(f.map.id, [1, 2]), /source profile/)
  f.view.roofLayer.snapshot = () => ({ native: true })
  f.view.wallOcclusion.refresh = () => null
  assert.throws(() => f.view.refreshPositionWall(f.map.id, [1, 2]), /active source profile/)
  f.world.maps.set(f.map.id, { ...f.map })
  assert.throws(() => f.view.capturePositionCamera(f.map.id, [1, 2]), /canonical/)
})
