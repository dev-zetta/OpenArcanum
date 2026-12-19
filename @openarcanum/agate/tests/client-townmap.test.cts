// SPDX-License-Identifier: GPL-3.0-or-later
// Owned private wire/session data; no retail raster or native UI parity claim.
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './client/ClientTownmapTypes'; export {default as Session} from './client/TownmapSession';
    export {default as AuthorityClient} from './client/network/AuthorityClient'; export {default as ClientEngine} from './client/ClientEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-client-townmap.ts',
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const identity = 'a'.repeat(64)
const view = (id = 3) => ({
  kind: 'townmap',
  supported: true,
  identity,
  knownMaps: [
    { id: 3, label: 'Owned place' },
    { id: -4, label: 'Second owned place' },
  ],
  selected: {
    id,
    label: id === 3 ? 'Owned place' : 'Second owned place',
    geometry: { width: 4000, height: 2000, columns: 4, rows: 2, tileWidth: 250, tileHeight: 250 },
    cells: [{ index: 1, assetPath: 'asset://townmap/owned/owned000001.bmp' }],
    notes: [],
    currentCell: 1,
  },
})
const unsupported = () => ({ kind: 'townmap', supported: false, identity: null, knownMaps: [], selected: null })
const note = (id = 7) => ({
  id,
  type: 3,
  text: 'Owned <marker> & note',
  coords: [80, 60],
  icon: {
    index: 143,
    assetPath: 'asset://Gfx/2D/TownmapNoteIcons/143/Sprite.png',
    imageWidth: 24,
    imageHeight: 40,
    frame: { x: 5, y: 12, width: 7, height: 5 },
  },
})
const notedView = (notes = [note()]) => ({ ...view(), selected: { ...view().selected, notes } })
const tick = () => new Promise<void>(resolve => setImmediate(resolve))
function fixture() {
  const events: { name: string; value: any }[] = [],
    requests: {
      actorId: string
      id?: number
      frame: any
      resolve(value: unknown): void
      reject(error: unknown): void
    }[] = []
  const client: any = {
    stopped: false,
    ready: true,
    player: { id: '0' },
    authorityState: {
      revision: 5,
      mapId: 'owned-map',
      mapEpoch: 1,
      scriptEpoch: 2,
      actors: [{ id: '0', location: [4, 5] }],
    },
    townmapState: null,
    readable: true,
    townmapReadReady() {
      return this.readable && this.ready && !this.stopped
    },
    events: {
      emit(name: string, value: any) {
        events.push({ name, value })
      },
    },
  }
  client.authority = {
    townmap(actorId: string, id?: number) {
      return new Promise((resolve, reject) =>
        requests.push({ actorId, id, frame: { ...client.authorityState }, resolve, reject }),
      )
    },
  }
  const session = new api.Session(client)
  const reply = (index: number, result: unknown = view(requests[index]!.id), fields: Record<string, unknown> = {}) => {
    const request = requests[index]!
    request.resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: index + 1,
      actorId: request.actorId,
      status: 'completed',
      revision: request.frame.revision,
      mapId: request.frame.mapId,
      mapEpoch: request.frame.mapEpoch ?? 1,
      scriptEpoch: request.frame.scriptEpoch,
      result,
      ...fields,
    })
  }
  return { client, session, requests, events, reply }
}

test('private townmap view is detached frozen and reveals only supplied bitmap cells', () => {
  const input = view(),
    output = api.readTownmapView(input)
  input.selected.cells[0]!.assetPath = 'asset://townmap/other.bmp'
  input.knownMaps[0]!.label = 'changed'
  assert.equal(output.knownMaps[0].label, 'Owned place')
  assert.equal(output.selected.cells.length, 1)
  assert.equal(output.selected.cells[0].assetPath, 'asset://townmap/owned/owned000001.bmp')
  assert.equal(Object.isFrozen(output.selected.geometry), true)
  assert.equal(Object.isFrozen(output.selected.cells[0]), true)
  assert.equal(
    output.selected.geometry.columns * output.selected.geometry.tileWidth,
    1000,
    'raster width differs from raw TMI projection width',
  )
})
test('private notes preserve signed ID insertion order source coordinates crops and text without disclosing bitmap cells', () => {
  const input = notedView([note(0x7fffffff), note(-0x80000000), note(-1), note(0)])
  input.selected.cells = []
  delete (input.selected as { currentCell?: number }).currentCell
  input.selected.notes[0]!.coords = [-0x80000000, 0x7fffffff]
  input.selected.notes[0]!.text = '€\n\t<marker> & note'
  const output = api.readTownmapView(input)
  assert.deepEqual(
    output.selected.notes.map((row: { id: number }) => row.id),
    [0x7fffffff, -0x80000000, -1, 0],
  )
  assert.deepEqual(output.selected.notes[0].coords, [-0x80000000, 0x7fffffff])
  assert.equal(output.selected.notes[0].text, '€\n\t<marker> & note')
  assert.equal(output.selected.cells.length, 0)
  assert.equal(output.selected.currentCell, undefined)
  input.selected.notes[0]!.text = 'changed'
  input.selected.notes[0]!.coords[0] = 1
  input.selected.notes[0]!.icon.frame.x = 0
  assert.equal(output.selected.notes[0].text, '€\n\t<marker> & note')
  assert.equal(output.selected.notes[0].coords[0], -0x80000000)
  assert.equal(output.selected.notes[0].icon.frame.x, 5)
  assert.equal(
    Object.isFrozen(output.selected.notes) &&
      Object.isFrozen(output.selected.notes[0]) &&
      Object.isFrozen(output.selected.notes[0].coords) &&
      Object.isFrozen(output.selected.notes[0].icon) &&
      Object.isFrozen(output.selected.notes[0].icon.frame),
    true,
  )
})
test('note codec requires bounded exact rows source-type selectors safe PNG paths and valid source crops', () => {
  const invalid: any[] = []
  const missing: any = notedView()
  delete missing.selected.notes
  invalid.push(missing)
  invalid.push(notedView([note(), note()]), notedView(Array.from({ length: 200 }, (_, id) => note(id))))
  for (const fields of [
    { id: 0x80000000 },
    { type: 8 },
    { text: 'x'.repeat(250) },
    { text: 'NUL\0' },
    { text: '😀' },
    { text: '\u0080' },
    { text: '\u0081' },
    { text: '\u009f' },
    { coords: [1.5, 2] },
    { coords: [1, 2, 3] },
    { flags: 2 },
    { sourcePath: 'private/source' },
  ])
    invalid.push(notedView([{ ...note(), ...fields }] as any))
  for (const fields of [
    { index: 142 },
    { assetPath: 'asset://Gfx/2D/SelectedIcons/143/Sprite.png' },
    { assetPath: 'asset://Gfx/2D/TownmapNoteIcons/../143.png' },
    { assetPath: 'asset://Gfx/2D/TownmapNoteIcons/143/Sprite.png?x=1' },
    { assetPath: 'asset://Gfx/2D/TownmapNoteIcons/a.b/Sprite.png' },
    { imageWidth: 4097 },
    { frame: { x: 23, y: 12, width: 7, height: 5 } },
  ])
    invalid.push(notedView([{ ...note(), icon: { ...note().icon, ...fields } }] as any))
  for (const input of invalid) assert.throws(() => api.readTownmapView(input), /townmap/)
  let reads = 0
  const access = notedView()
  Object.defineProperty(access.selected.notes[0], 'text', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  assert.throws(() => api.readTownmapView(access), /data fields/)
  assert.equal(reads, 0)
  const boundary = note()
  boundary.text = '€'.repeat(249)
  assert.equal(api.readTownmapView(notedView([boundary])).selected.notes[0].text.length, 249)
  boundary.text = ''
  assert.equal(api.readTownmapView(notedView([boundary])).selected.notes[0].text, '')
})
test('codec rejects undeclared maps duplicate or out-of-range cells malformed geometry private fields and unsafe URLs', () => {
  const inputs: any[] = []
  for (const assetPath of [
    'https://example.test/map.bmp',
    'asset://townmap/../outside.bmp',
    'asset://townmap/%2e%2e/outside.bmp',
    'asset://townmap/x.bmp?secret=1',
    'asset://townmap/a.png',
    'asset://townmap/a%5cb.bmp',
  ]) {
    const input = view()
    input.selected.cells[0]!.assetPath = assetPath
    inputs.push(input)
  }
  inputs.push(
    { ...view(), extra: true },
    { ...view(), knownMaps: [{ id: 0, label: 'zero' }] },
    { ...view(), selected: { ...view().selected, id: 8 } },
    { ...view(), selected: { ...view().selected, cells: [view().selected.cells[0], view().selected.cells[0]] } },
    { ...view(), selected: { ...view().selected, cells: [{ index: 8, assetPath: 'asset://a/b.bmp' }] } },
    { ...view(), selected: { ...view().selected, geometry: { ...view().selected.geometry, width: 1000001 } } },
    { ...view(), selected: { ...view().selected, geometry: { ...view().selected.geometry, tileWidth: 251 } } },
    { ...view(), selected: { ...view().selected, geometry: { ...view().selected.geometry, columns: 65536 } } },
    { ...unsupported(), knownMaps: [{ id: 3, label: 'private' }] },
  )
  for (const input of inputs) assert.throws(() => api.readTownmapView(input), /townmap/)
  let reads = 0
  const input = view()
  Object.defineProperty(input.selected, 'cells', {
    get() {
      reads++
      return []
    },
  })
  assert.throws(() => api.readTownmapView(input), /data fields/)
  assert.equal(reads, 0)
})
test('a known cell with unavailable bitmap may carry the current-cell marker without inventing an image', () => {
  const input = view()
  input.selected.cells = []
  const result = api.readTownmapView(input)
  assert.equal(result.selected.cells.length, 0)
  assert.equal(result.selected.currentCell, 1)
  assert.equal(api.readTownmapView(unsupported()).identity, null)
})
test('same selection reads dedupe and explicit signed nonzero selections use the owner command', async () => {
  const f = fixture(),
    pending = f.session.refresh(-4),
    duplicate = f.session.refresh(-4)
  assert.equal(pending === duplicate, true)
  assert.equal(f.requests.length, 1)
  assert.equal(f.requests[0]!.actorId, '0')
  assert.equal(f.requests[0]!.id, -4)
  f.reply(0, view(-4))
  await pending
  assert.equal(f.client.townmapState.status, 'ready')
  assert.equal(f.client.townmapState.view.selected.id, -4)
  await assert.rejects(f.session.refresh(0), /selection/)
})
test('late selection replies cannot replace the latest selected map', async () => {
  const f = fixture(),
    first = f.session.refresh(3),
    second = f.session.refresh(-4)
  f.reply(1, view(-4))
  await second
  f.reply(0)
  await assert.rejects(first, /superseded/)
  assert.equal(f.client.townmapState.view.selected.id, -4)
})
test('world load character replacement map change and stop each expire an inflight private read', async () => {
  for (const change of ['load', 'character', 'map', 'stop']) {
    const f = fixture(),
      pending = f.session.refresh()
    if (change === 'load') f.client.authorityState.scriptEpoch++
    if (change === 'character') f.client.player = { id: '0' }
    if (change === 'map') {
      f.client.authorityState.mapId = 'new-map'
      f.client.authorityState.mapEpoch++
    }
    if (change === 'stop') {
      f.client.stopped = true
      f.session.dispose()
    }
    f.reply(0)
    await assert.rejects(pending, /superseded|stopped/)
    assert.equal(f.client.townmapState?.view?.selected?.id === 3, false)
  }
})
test('owner invalidation clears private images while closed and refetches only after the pane opens', async () => {
  const f = fixture(),
    initial = f.session.refresh()
  f.reply(0)
  await initial
  f.session.receiveInvalidation({
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    epoch: 2,
    revision: 6,
    mapId: 'owned-map',
    mapEpoch: 1,
  })
  assert.equal(f.client.townmapState.view, null)
  assert.equal(f.requests.length, 1)
  f.client.authorityState.revision = 6
  const opened = f.session.setOpen(true)
  f.reply(1)
  await opened
  assert.equal(f.requests.length, 2)
  assert.equal(f.client.townmapState.open, true)
})
test('same-pose idle frames do not refetch and an already-known position change clears marker then refreshes once', async () => {
  const f = fixture(),
    initial = f.session.setOpen(true)
  f.reply(0)
  await initial
  f.session.observe()
  f.client.authorityState.revision++
  f.session.observe()
  assert.equal(f.requests.length, 1)
  f.client.authorityState.actors[0].location = [5, 5]
  f.session.observe()
  assert.equal(f.requests.length, 2)
  assert.equal(f.client.townmapState.view?.selected?.currentCell, undefined)
  f.reply(1, { ...view(), selected: { ...view().selected, currentCell: 2 } })
  await tick()
  assert.equal(f.client.townmapState.view.selected.currentCell, 2)
})
test('same-world movement and discovery refreshes retain approved cells without a stale marker but load selection and close clear them', async () => {
  const f = fixture(),
    initial = f.session.setOpen(true)
  f.reply(0)
  await initial
  const cells = f.client.townmapState.view.selected.cells
  f.client.authorityState.revision = 6
  f.client.authorityState.actors[0].location = [5, 5]
  f.session.observe()
  assert.equal(f.client.townmapState.status, 'pending')
  assert.equal(f.requests.length, 2)
  assert.equal(
    f.client.townmapState.view.selected.cells === cells,
    true,
    'approved bitmap rows survive the movement read',
  )
  assert.equal(f.client.townmapState.view.selected.currentCell, undefined)
  f.client.authorityState.revision = 7
  f.session.receiveInvalidation({
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    epoch: 2,
    revision: 7,
    mapId: 'owned-map',
    mapEpoch: 1,
  })
  assert.equal(f.requests.length, 2)
  assert.equal(f.client.townmapState.view.selected.cells === cells, true)
  f.reply(1)
  await tick()
  assert.equal(f.requests.length, 3)
  assert.equal(f.client.townmapState.status, 'pending')
  assert.equal(
    f.client.townmapState.view.selected.cells === cells,
    true,
    'obsolete reply does not flicker the retained raster before its followup',
  )
  assert.equal(f.client.townmapState.view.selected.currentCell, undefined)
  f.client.authorityState.scriptEpoch++
  f.session.observe()
  assert.equal(f.client.townmapState.view, null, 'checkpoint/load context clears all prior approved images immediately')
  f.reply(2)
  await tick()
  assert.equal(f.client.townmapState.view, null, 'late pre-load response cannot revive images')
  f.reply(3)
  await tick()
  assert.equal(f.client.townmapState.view.selected.cells.length, 1)
  const selected = f.session.refresh(-4)
  assert.equal(f.client.townmapState.view, null, 'a changed selection clears old map images')
  f.reply(4, view(-4))
  await selected
  await f.session.setOpen(false)
  assert.equal(f.client.townmapState.view, null, 'closing clears retained images')
})
test('approved notes survive inflight movement and invalidation reads but expire immediately on load and cannot revive from a late ACK', async () => {
  const f = fixture(),
    initial = f.session.setOpen(true)
  f.reply(0, notedView())
  await initial
  const notes = f.client.townmapState.view.selected.notes
  f.client.authorityState.revision = 6
  f.client.authorityState.actors[0].location = [5, 5]
  f.session.observe()
  assert.equal(f.client.townmapState.view.selected.notes === notes, true)
  assert.equal(f.client.townmapState.view.selected.currentCell, undefined)
  f.client.authorityState.revision = 7
  f.session.receiveInvalidation({
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    epoch: 2,
    revision: 7,
    mapId: 'owned-map',
    mapEpoch: 1,
  })
  assert.equal(f.requests.length, 2)
  assert.equal(f.client.townmapState.view.selected.notes === notes, true)
  f.reply(1, notedView())
  await tick()
  assert.equal(f.requests.length, 3)
  assert.equal(f.client.townmapState.view.selected.notes === notes, true)
  f.reply(2, notedView([note(7), note(8)]))
  await tick()
  assert.deepEqual(
    f.client.townmapState.view.selected.notes.map((row: { id: number }) => row.id),
    [7, 8],
  )
  const pending = f.session.refresh(),
    expired = assert.rejects(pending, /superseded/)
  f.session.reset()
  assert.equal(f.client.townmapState.view, null, 'load admission removes notes with the complete view')
  f.client.authorityState.scriptEpoch++
  f.session.observe()
  assert.equal(f.requests.length, 5)
  f.reply(4, notedView([]))
  await tick()
  f.reply(3, notedView([note(7), note(8)]))
  await expired
  assert.equal(
    f.client.townmapState.view.selected.notes.length,
    0,
    'old pre-load notes cannot replace the restored empty list',
  )
  const other = f.session.refresh(-4)
  assert.equal(f.client.townmapState.view, null)
  f.reply(5, { ...view(-4), selected: { ...view(-4).selected, notes: [note(-1)] } })
  await other
  await f.session.setOpen(false)
  assert.equal(f.client.townmapState.view, null)
})
test('position changes during one inflight read coalesce into one latest followup and never restore an old marker', async () => {
  const f = fixture(),
    pending = f.session.setOpen(true)
  for (const x of [6, 7, 8]) {
    f.client.authorityState.revision++
    f.client.authorityState.actors[0].location = [x, 5]
    f.session.observe()
  }
  assert.equal(f.requests.length, 1)
  f.reply(0)
  await assert.rejects(pending, /stale/)
  assert.equal(f.requests.length, 2)
  const next = view()
  delete (next.selected as { currentCell?: number }).currentCell
  f.reply(1, next)
  await tick()
  assert.equal(f.requests.length, 2)
  assert.equal(f.client.townmapState.view.selected.currentCell, undefined)
})
test('multiple discovery invalidations during an inflight read coalesce into one latest owner read', async () => {
  const f = fixture(),
    pending = f.session.setOpen(true)
  for (const revision of [6, 7, 8]) {
    f.client.authorityState.revision = revision
    f.session.receiveInvalidation({
      version: AUTHORITY_PROTOCOL_VERSION,
      actorId: '0',
      epoch: 2,
      revision,
      mapId: 'owned-map',
      mapEpoch: 1,
    })
  }
  assert.equal(f.requests.length, 1)
  assert.equal(f.client.townmapState.view, null)
  f.reply(0)
  await assert.rejects(pending, /stale/)
  assert.equal(f.requests.length, 2)
  assert.equal(f.requests[1]!.frame.revision, 8)
  f.reply(1)
  await tick()
  assert.equal(f.client.townmapState.status, 'ready')
  assert.equal(f.requests.length, 2)
})
test('private envelope and content identity mismatches reject without retaining the previous raster', async () => {
  for (const fields of [
    { actorId: 'other' },
    { scriptEpoch: 9 },
    { mapEpoch: 9 },
    { mapId: 'other' },
    { revision: 4 },
    { ok: false },
  ]) {
    const f = fixture(),
      pending = f.session.refresh()
    f.reply(0, view(), fields)
    await assert.rejects(pending, /stale/)
    assert.equal(f.client.townmapState.view, null)
  }
  const f = fixture(),
    first = f.session.refresh()
  f.reply(0)
  await first
  const second = f.session.refresh()
  f.reply(1, { ...view(), identity: 'b'.repeat(64) })
  await assert.rejects(second, /content changed/)
  assert.equal(f.client.townmapState.view, null)
})
test('no-travel worlds accept the private mapEpoch while still binding actor map and script epoch', async () => {
  const f = fixture()
  delete f.client.authorityState.mapEpoch
  const pending = f.session.refresh()
  f.reply(0, unsupported())
  await pending
  assert.equal(f.client.townmapState.view.supported, false)
  assert.equal(f.client.townmapState.status, 'ready')
})
test('real ClientEngine read readiness permits movement paused combat but blocks checkpoints and activation', () => {
  const client = Object.create(api.ClientEngine.prototype)
  Object.assign(client, {
    authority: {},
    ready: true,
    stopped: false,
    player: { id: '0' },
    movement: {},
    mapLoading: false,
    mapActivationPending: false,
    authorityState: {
      creationRequired: false,
      pause: { paused: true },
      combat: { busy: true },
      checkpoint: { busy: false },
    },
  })
  assert.equal(client.townmapReadReady(), true)
  for (const key of ['mapLoading', 'mapActivationPending', 'checkpointRequest', 'checkpointPending']) {
    client[key] = true
    assert.equal(client.townmapReadReady(), false)
    client[key] = false
  }
  client.authorityState.creationRequired = true
  assert.equal(client.townmapReadReady(), false)
})
test('transport buffers private invalidation until its world frame and never accepts disclosed cells in that event', () => {
  const events: any[] = [],
    errors: string[] = []
  const client = new api.AuthorityClient(
    { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
    {
      onSnapshot() {},
      onError(error: Error) {
        errors.push(error.message)
      },
      onTownmap(event: unknown) {
        events.push(event)
      },
    },
  )
  client.actorId = '0'
  client.snapshot = { scriptEpoch: 2, revision: 5, mapId: 'owned-map', mapEpoch: 1 }
  const event = {
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    epoch: 2,
    revision: 6,
    mapId: 'owned-map',
    mapEpoch: 1,
  }
  client.receiveTownmap(event)
  assert.equal(events.length, 0)
  client.snapshot.revision = 6
  Reflect.get(client, 'flushTownmap').call(client)
  assert.equal(events.length, 1)
  assert.equal(Object.isFrozen(events[0]), true)
  client.receiveTownmap(event)
  assert.equal(events.length, 1)
  client.receiveTownmap({ ...event, revision: 7, cells: [{ index: 1 }] })
  assert.equal(client.closed, true)
  assert.equal(errors.length, 1)
})
test('transport retains a newer private epoch until the matching checkpoint frame and drops older epochs', () => {
  const events: any[] = [],
    client = new api.AuthorityClient(
      { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
      {
        onSnapshot() {},
        onError() {},
        onTownmap(event: unknown) {
          events.push(event)
        },
      },
    )
  client.actorId = '0'
  client.snapshot = { scriptEpoch: 2, revision: 5, mapId: 'owned-map', mapEpoch: 1 }
  client.receiveTownmap({
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    epoch: 3,
    revision: 8,
    mapId: 'owned-map',
    mapEpoch: 1,
  })
  assert.equal(events.length, 0)
  client.snapshot.scriptEpoch = 3
  client.snapshot.revision = 8
  Reflect.get(client, 'flushTownmap').call(client)
  assert.equal(events.length, 1)
  client.receiveTownmap({
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    epoch: 2,
    revision: 9,
    mapId: 'owned-map',
    mapEpoch: 1,
  })
  assert.equal(events.length, 1)
  client.close()
})
