// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module')
const path = require('node:path') as typeof import('node:path')
const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    directory = path.resolve(__dirname, '../src')
  const output = await build({
    stdin: {
      contents:
        "export {default as AuthorityClient} from './client/network/AuthorityClient'; export * from './shared/render/OriginalFloatingSpeech'; export * from './shared/AuthorityProtocol'",
      resolveDir: directory,
      sourcefile: 'floating-speech-network-fixture.ts',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
  })
  const filename = path.join(directory, 'floating-speech-network-fixture.cjs'),
    compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(directory)
  compiled._compile(output.outputFiles[0]!.text, filename)
  api = compiled.exports
})
const sid = 'a'.repeat(32),
  nextSid = 'b'.repeat(32),
  mapId = 'Synthetic map'
const font = () => ({
  profile: 'arcanum-font229-ascii-rgba8-v1',
  path: 'Original/Fonts/flare12font.art',
  sha256: api.ORIGINAL_TEXT_BUBBLE_FONT229_SHA256,
  byteLength: 21122,
})
const actor = () => ({
  id: 'npc',
  allocationId: 'r1:0:00000011:00000000',
  type: 'Npc',
  prototypeId: 17106,
  mapId,
  location: [84188, 90105],
  screenOffset: [-1, 2],
  currentArtId: 672149520,
})
const state = (sessionId = sid, actors = [actor()]) => ({ version: 1, sessionId, font: font(), actors })
function snapshot(revision = 1, speech = state(), scriptEpoch = 1, mapEpoch = 1): any {
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    revision,
    mutationRevision: revision,
    mapId,
    mapEpoch,
    travel: { mapIds: [mapId], targets: [] },
    scriptEpoch,
    originalFloatingSpeech: speech,
    scriptObjects: [],
    scriptTargets: [],
    actors: [{ id: 'pc', location: [84186, 90107] }],
    npcs: [{ id: 'npc', location: [84188, 90105], movement: null, sourcePose: null }],
    managedNpcs: { version: 1, objects: [] },
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    critterTerrain: critterTerrain('pc', 'npc'),
  }
}
function envelope(sequence = 1, revision = 1, sessionId = sid, scriptEpoch = 1, mapEpoch = 1): any {
  const stamp = { revision, scriptEpoch, mapEpoch, mapId }
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    sessionId,
    ...stamp,
    lines: [
      {
        version: 1,
        kind: 'native-text-bubble',
        sequence,
        actor: actor(),
        text: 'Sir! Thank you again.',
        style: 0,
        durationSeconds: -1,
        speechId: -1,
        ...stamp,
      },
    ],
  }
}
function fixture(t: import('node:test').TestContext, first = snapshot()) {
  const errors: Error[] = [],
    delivered: any[] = [],
    order: string[] = []
  let now = 123
  const client = new api.AuthorityClient(
    { protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
    {
      onSnapshot: () => order.push('snapshot'),
      onError: (error: Error) => errors.push(error),
      onOriginalFloatingSpeech: (event: unknown, receivedAtMs: number) => {
        order.push('speech')
        delivered.push({ event, receivedAtMs })
      },
      presentationNow: () => now,
    },
  )
  t.after(() => client.close())
  client.receiveSnapshot(first)
  return {
    client,
    errors,
    delivered,
    order,
    setNow: (value: number) => {
      now = value
    },
  }
}
test('config identity is canonical and binds the exact privately supplied font', () => {
  const raw = {
      version: 1,
      profile: 'source-lukan-literal-bubbles-v1',
      font: { path: font().path, sha256: font().sha256, byteLength: 21122 },
    },
    parsed = api.readOriginalFloatingSpeechConfig(raw)
  assert.equal(api.readOriginalFloatingSpeechConfig(null), null)
  assert.equal(api.readOriginalFloatingSpeechConfig(undefined), null)
  assert.equal(
    parsed.identity,
    api.readOriginalFloatingSpeechConfig({ font: raw.font, profile: raw.profile, version: 1 }).identity,
  )
  assert.equal(parsed.font.profile, font().profile)
  assert.equal(Object.isFrozen(parsed.font), true)
  const follower = api.readOriginalFloatingSpeechConfig({ ...raw, profile: 'source-sogg-follower-bubbles-v1' })
  assert.equal(follower.profile, 'source-sogg-follower-bubbles-v1')
  assert.notEqual(follower.identity, parsed.identity)
  for (const path of [
    '/tmp/font.art',
    '../font.art',
    'Original/../font.art',
    'Original//font.art',
    'Original\\font.art',
    'Original/font.art?x',
    'Original/./font.art',
  ])
    assert.throws(() => api.readOriginalFloatingSpeechConfig({ ...raw, font: { ...raw.font, path } }))
  assert.throws(() => api.readOriginalFloatingSpeechConfig({ ...raw, font: { ...raw.font, sha256: '0'.repeat(64) } }))
  assert.throws(() => api.readOriginalFloatingSpeechConfig({ ...raw, font: { ...raw.font, byteLength: 21123 } }))
  assert.throws(() => api.readOriginalFloatingSpeechConfig({ ...raw, font: font() }))
})
test('wire readers copy native coordinates and reject aliases, accessors and sparse data without invoking them', () => {
  const raw = state(),
    parsed = api.readOriginalFloatingSpeechState(raw)
  raw.actors[0]!.location[0] = 1
  assert.deepEqual(parsed.actors[0].location, [84188, 90105])
  assert.equal(Object.isFrozen(parsed.actors[0]), true)
  const full = actor()
  full.location = [0xffffffff, 0]
  full.screenOffset = [-0x80000000, 0x7fffffff]
  assert.deepEqual(api.readOriginalFloatingSpeechState(state(sid, [full])).actors[0].screenOffset, full.screenOffset)
  let calls = 0
  const getter = Object.defineProperty(state(), 'actors', {
    get() {
      calls++
      return []
    },
  })
  for (const bad of [
    getter,
    new Proxy(state(), {}),
    { ...state(), extra: true },
    state(sid, [actor(), actor()]),
    { ...state(), actors: new Array(1) },
    { ...state(), actors: Object.assign([], { extra: true }) },
  ])
    assert.throws(() => api.readOriginalFloatingSpeechState(bad))
  assert.equal(calls, 0)
  const tooLarge = actor()
  tooLarge.location[0] = 0x100000000
  assert.throws(() => api.readOriginalFloatingSpeechState(state(sid, [tooLarge])))
})
test('line envelopes require one ordered bounded ASCII literal batch with exact snapshot stamps', () => {
  const raw = envelope(),
    parsed = api.readOriginalFloatingSpeechEnvelope(raw)
  raw.lines[0].text = 'edited'
  assert.equal(parsed.lines[0].text, 'Sir! Thank you again.')
  assert.equal(Object.isFrozen(parsed.lines), true)
  for (const change of [
    { text: 'unicode é' },
    { text: 'tab\there' },
    { text: 'x'.repeat(1000) },
    { style: 2 },
    { speechId: 4 },
    { durationSeconds: 6 },
    { revision: 9 },
  ]) {
    const bad = envelope()
    Object.assign(bad.lines[0], change)
    assert.throws(() => api.readOriginalFloatingSpeechEnvelope(bad))
  }
  for (const bad of [
    { ...envelope(), lines: [] },
    { ...envelope(), lines: [...envelope().lines, ...envelope().lines] },
    { ...envelope(), version: 18 },
  ])
    assert.throws(() => api.readOriginalFloatingSpeechEnvelope(bad))
})
test('native empty speech crosses the ordered channel as a clear instead of retaining a stale line', t => {
  const f = fixture(t),
    event = envelope(1)
  event.lines[0].text = ''
  assert.equal(api.readOriginalFloatingSpeechEnvelope(event).lines[0].text, '')
  f.client.receiveOriginalFloatingSpeech(event)
  assert.equal(f.delivered.length, 1)
  assert.equal(f.delivered[0].event.lines[0].text, '')
  f.client.receiveOriginalFloatingSpeech(event)
  assert.equal(f.delivered.length, 1)
  assert.equal(f.errors.length, 0)
})
test('snapshot precedes delivery and future-revision waiting preserves original socket receipt time', t => {
  const f = fixture(t)
  assert.equal(f.errors.length, 0)
  const event = envelope(5, 2)
  f.client.receiveOriginalFloatingSpeech(event)
  assert.equal(f.delivered.length, 0)
  f.setNow(9999)
  f.client.receiveSnapshot(snapshot(2))
  assert.deepEqual(f.order, ['snapshot', 'snapshot', 'speech'])
  assert.equal(f.delivered[0].receivedAtMs, 123)
  assert.equal(f.delivered[0].event.lines[0].sequence, 5)
  assert.equal(f.errors.length, 0)
})
test('duplicates are idempotent while reusing a sequence with another literal closes the channel', t => {
  const f = fixture(t)
  f.client.receiveOriginalFloatingSpeech(envelope(12))
  f.client.receiveOriginalFloatingSpeech(envelope(12))
  assert.equal(f.delivered.length, 1)
  const conflicting = envelope(12)
  conflicting.lines[0].text = 'Changed'
  f.client.receiveOriginalFloatingSpeech(conflicting)
  assert.equal(f.errors.length, 1)
  assert.match(f.errors[0]!.message, /sequence reused/)
  assert.equal(f.client.closed, true)
})
test('successful world replacement starts a fresh speech lifetime and drops old queued and delayed events', t => {
  const f = fixture(t)
  f.client.receiveOriginalFloatingSpeech(envelope(90, 5))
  assert.equal(f.delivered.length, 0)
  f.client.receiveSnapshot(snapshot(2, state(nextSid), 2))
  f.client.receiveOriginalFloatingSpeech(envelope(91, 2))
  f.client.receiveOriginalFloatingSpeech(envelope(1, 2, nextSid, 2))
  assert.equal(f.errors.length, 0)
  assert.equal(f.delivered.length, 1)
  assert.equal(f.delivered[0].event.sessionId, nextSid)
  f.client.close()
  f.client.receiveOriginalFloatingSpeech(envelope(2, 2, nextSid, 2))
  assert.equal(f.delivered.length, 1)
})
test('map replacement requires a fresh session even without a script epoch change', t => {
  const f = fixture(t)
  f.client.receiveSnapshot(snapshot(2, state(nextSid), 1, 2))
  f.client.receiveOriginalFloatingSpeech(envelope(50))
  f.client.receiveOriginalFloatingSpeech(envelope(1, 2, nextSid, 1, 2))
  assert.equal(f.errors.length, 0)
  assert.equal(f.delivered.length, 1)
})
test('source profile, font, actor lineage and session cannot silently change inside one lifetime', t => {
  for (const mode of ['absent', 'font', 'session', 'allocation', 'unpublished', 'epoch-with-old-session']) {
    const f = fixture(t),
      next = snapshot(2)
    if (mode === 'absent') delete next.originalFloatingSpeech
    if (mode === 'font') next.originalFloatingSpeech.font.path = 'Other/font.art'
    if (mode === 'session') next.originalFloatingSpeech.sessionId = nextSid
    if (mode === 'allocation') next.originalFloatingSpeech.actors[0].allocationId = 'r1:1:00000012:00000000'
    if (mode === 'unpublished') next.originalFloatingSpeech.actors[0].id = 'hidden'
    if (mode === 'epoch-with-old-session') next.scriptEpoch = 2
    f.client.receiveSnapshot(next)
    assert.equal(f.errors.length, 1, mode)
    assert.equal(f.client.snapshot.revision, 1, mode)
  }
})
test('an exact-revision line requires its actual snapshot pose and allocation', t => {
  for (const mode of ['allocation', 'pose', 'absent']) {
    const f = fixture(t),
      event = envelope()
    if (mode === 'allocation') event.lines[0].actor.allocationId = 'r1:1:00000012:00000000'
    if (mode === 'pose') event.lines[0].actor.screenOffset[0]++
    if (mode === 'absent') event.lines[0].actor.id = 'other'
    f.client.receiveOriginalFloatingSpeech(event)
    assert.equal(f.errors.length, 1, mode)
    assert.equal(f.delivered.length, 0)
  }
})
test('a newer snapshot may retire an old speaker without resurrecting delayed text', t => {
  const f = fixture(t)
  f.client.receiveOriginalFloatingSpeech(envelope(1, 2))
  f.client.receiveSnapshot(snapshot(3, state(sid, [])))
  assert.equal(f.errors.length, 0)
  assert.equal(f.delivered.length, 0)
})
test('pending lines and caller-provided presentation clocks are bounded', t => {
  const f = fixture(t)
  for (let i = 1; i <= 257; i++) f.client.receiveOriginalFloatingSpeech(envelope(i, 5))
  assert.equal(f.errors.length, 1)
  assert.match(f.errors[0]!.message, /Too many pending/)
  assert.equal(f.delivered.length, 0)
  const clock = fixture(t)
  clock.setNow(-1)
  clock.client.receiveOriginalFloatingSpeech(envelope())
  assert.equal(clock.errors.length, 1)
  assert.match(clock.errors[0]!.message, /clock/)
})
test('actual socket channel records receipt before later snapshot dispatch and removes handlers on close', async t => {
  const delivered: any[] = [],
    errors: Error[] = []
  let now = 44
  class Socket extends EventEmitter {
    connect() {
      queueMicrotask(() => this.emit('connect'))
    }
    timeout() {
      return this
    }
    emitWithAck() {
      return Promise.resolve({
        ok: true,
        version: api.AUTHORITY_PROTOCOL_VERSION,
        role: 'owner',
        actorId: 'pc',
        conversationConnectionId: 'b'.repeat(32),
        nextCommandId: 1,
        snapshot: snapshot(),
      })
    }
    disconnect() {}
  }
  const socket = new Socket(),
    client = new api.AuthorityClient(
      { url: 'http://127.0.0.1', token: 'owned', protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
      {
        socketFactory: () => socket,
        onSnapshot() {},
        onError: (error: Error) => errors.push(error),
        onOriginalFloatingSpeech: (event: unknown, time: number) => delivered.push({ event, time }),
        presentationNow: () => now,
      },
    )
  t.after(() => client.close())
  await client.start()
  socket.emit('authority:original-floating-speech', envelope(1, 2))
  now = 9000
  socket.emit('authority:snapshot', snapshot(2))
  assert.equal(errors.length, 0)
  assert.equal(delivered[0].time, 44)
  client.close()
  assert.equal(socket.listenerCount('authority:original-floating-speech'), 0)
})
