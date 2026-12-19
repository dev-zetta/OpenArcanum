// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/agate/src/shared/audio/SoundSchemes'",
          "export {default as ClientSoundSchemes,WebSoundPlayback} from './@openarcanum/agate/src/client/ClientSoundSchemes'",
          "export {default as AuthoritySoundSchemes} from './@openarcanum/agate/src/server/authority/AuthoritySoundSchemes'",
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'sound-controls.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, p: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const digest = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex'),
  tick = () => new Promise<void>(r => setImmediate(r))
function pcm() {
  const b = Buffer.alloc(60)
  b.write('RIFF')
  b.writeUInt32LE(52, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(44100, 24)
  b.writeUInt32LE(88200, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(16, 40)
  return b
}
function content() {
  const wave = pcm(),
    hash = digest(wave),
    track = {
      sha256: hash,
      file: hash + '.wav',
      volume: 63,
      volumeMax: 63,
      balance: 63,
      balanceMax: 63,
      frequency: 5,
      loop: true,
      timeStart: 0,
      timeEnd: 23,
    },
    catalog = {
      version: 1,
      schemes: [
        { id: 0, base: null, tracks: [] },
        { id: 25, base: 2500, tracks: [track] },
        { id: 29, base: null, tracks: [] },
        { id: 30, base: 3000, tracks: [track] },
      ],
    },
    raw = JSON.stringify(catalog)
  return { wave, track, catalog, raw, id: digest(raw) }
}
function server(handler: (ctx: any) => any) {
  const c = content(),
    directory = fs.mkdtempSync(path.join(process.env.TMPDIR!, 'sound-owned-'))
  fs.writeFileSync(path.join(directory, 'catalog.json'), c.raw)
  fs.writeFileSync(path.join(directory, c.track.file), c.wave)
  const owner = new api.AuthoritySoundSchemes(directory),
    effects: any[] = [],
    definition = api.defineScript({ id: 'owned:sound', name: 'sound', realm: 'server', entryPoints: { 0: handler } }),
    engine = new api.Engine({
      host: {
        getObject: (id: string) => (id === 'pc' ? { id, type: 'Pc', mapId: 'workshop' } : null),
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        soundSchemes: { select: (m: number, a: number, d: any) => owner.select(m, a, d) },
        emitPresentation: (e: any) => effects.push(e),
      },
      resolver: {
        contentIdentity: 'owned-sound',
        resolve: (id: string) => (id === definition.id ? definition : undefined),
      },
    })
  owner.bind(engine)
  return {
    ...c,
    owner,
    engine,
    effects,
    directory,
    prepare: () => engine.prepare({ scriptId: definition.id, playerId: 'pc', triggererId: 'pc' }),
    dispose() {
      engine.dispose()
      owner.dispose()
      fs.rmSync(directory, { recursive: true })
    },
  }
}
test('SCR87 validates genuine world content and publishes the selected music ambient and private scope only after commit', () => {
  const f = server(ctx => {
    ctx.at(6)
    ctx.game.actions.playSoundScheme(25, 29)
    return api.flow.runDefault()
  })
  try {
    const tx = f.prepare()
    assert.deepEqual(f.effects, [])
    tx.commit()
    assert.deepEqual(f.effects, [])
    tx.flushEffects()
    assert.deepEqual(f.effects, [
      { type: 'sound-scheme', music: 25, ambient: 29, catalogId: f.id, targetId: 'pc', mapId: 'workshop' },
    ])
  } finally {
    f.dispose()
  }
})
test('sound request rollback retains script state RNG and presentation and changed PCM blocks a prepared commit', () => {
  let fail = true
  const f = server(ctx => {
    ctx.shared.variable(0).value = 17
    ctx.game.random(1, 20)
    ctx.ui.message('not before commit')
    ctx.game.actions.playSoundScheme(25, 29)
    if (fail) throw Error('later operation failed')
    return api.flow.runDefault()
  })
  const before = f.engine.snapshot()
  try {
    assert.throws(() => f.prepare(), /later operation failed/)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
    fail = false
    const tx = f.prepare()
    fs.appendFileSync(path.join(f.directory, f.track.file), Buffer.from([0]))
    assert.throws(() => tx.commit(), /Sound asset changed/)
    assert.deepEqual(f.effects, [])
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.dispose()
  }
})
test('sound owner refuses unsupported scheme and a genuine foreign engine draft before accepting presentation', () => {
  const f = server(ctx => {
    ctx.at(4)
    ctx.game.actions.playSoundScheme(999, 29)
  })
  const foreign = new api.Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-foreign-sound', resolve() {} },
  })
  try {
    assert.throws(() => f.prepare(), /Unsupported sound scheme 999/)
    assert.throws(() => foreign.prepareHostDraft((d: any) => f.owner.select(25, 29, d)), /active draft/)
    assert.deepEqual(f.effects, [])
  } finally {
    foreign.dispose()
    f.dispose()
  }
})
test('native41BD50 slots retain already active themes normalize duplicate IDs and exclude No Sound from active lookup', () => {
  const c = api.readSoundSchemeCatalog(content().catalog),
    at = (id: number) => c.schemes.find((s: any) => s.id === id),
    plan = api.selectSoundSchemeSlots
  let slots = plan([null, null], at(25), at(29))
  assert.deepEqual(
    slots.map((s: any) => s?.id ?? 0),
    [25, 0],
  )
  assert.equal(plan(slots, at(25), at(29))[0] === slots[0], true)
  slots = plan(slots, at(30), at(25))
  assert.deepEqual(
    slots.map((s: any) => s?.id ?? 0),
    [25, 30],
  )
  slots = plan(slots, at(30), at(30))
  assert.deepEqual(
    slots.map((s: any) => s?.id ?? 0),
    [0, 30],
  )
  assert.deepEqual(plan(slots, at(0), at(29)), [null, null])
})
test('client uses committed catalog hashes and real slot plan without restarting music on repeated zone snapshots', async () => {
  const c = content(),
    events: any[] = [],
    backend = {
      async unlock() {
        events.push('unlock')
      },
      async load(t: any, url: string, alive: () => boolean) {
        assert.equal(alive(), true)
        events.push(['start', url, t.volume])
        return { stop: (ms: number) => events.push(['stop', ms]) }
      },
      dispose() {
        events.push('dispose')
      },
    },
    client = new api.ClientSoundSchemes(backend, async function (this: unknown) {
      assert.equal(this, globalThis, 'WebIDL fetch requires the browser global receiver')
      return new Response(c.raw)
    })
  try {
    client.update({ catalogId: c.id, music: 25, ambient: 29, hour: 12 }, 'http://localhost:7777', '1/map')
    assert.equal(events.length, 0)
    await client.unlock()
    assert.equal(client.diagnostics().voices, 1)
    client.update({ catalogId: c.id, music: 25, ambient: 29, hour: 12 }, 'http://localhost:7777', '1/map')
    await tick()
    assert.equal(events.filter(e => Array.isArray(e) && e[0] === 'start').length, 1)
    client.update({ catalogId: c.id, music: 0, ambient: 29, hour: 12 }, 'http://localhost:7777', '1/map')
    await tick()
    assert.equal(client.diagnostics().voices, 0)
    assert.deepEqual(
      events.filter(e => Array.isArray(e) && e[0] === 'stop'),
      [['stop', 25]],
    )
  } finally {
    client.dispose()
  }
})
test('client reset retires in-flight decoding and a late prior-world failure cannot replace current audio state', async () => {
  const c = content()
  let release: any,
    starts = 0,
    stops = 0
  const backend = {
    async unlock() {},
    load: async (_t: any, _url: string, alive: () => boolean) => {
      await new Promise(r => {
        release = r
      })
      if (!alive()) throw Error('retired decode')
      starts++
      return {
        stop() {
          stops++
        },
      }
    },
    dispose() {},
  }
  const client = new api.ClientSoundSchemes(backend, async function (this: unknown) {
    assert.equal(this, globalThis, 'WebIDL fetch requires the browser global receiver')
    return new Response(c.raw)
  })
  client.update({ catalogId: c.id, music: 25, ambient: 29, hour: 12 }, 'http://localhost', 'old')
  const pending = client.unlock()
  for (let i = 0; i < 30 && !release; i++) await tick()
  assert.equal(typeof release, 'function')
  client.reset()
  release()
  await pending
  assert.equal(starts, 0)
  assert.equal(stops, 0)
  assert.equal(client.diagnostics().voices, 0)
  assert.equal(client.diagnostics().error, null)
  client.dispose()
})
test('actual WebSoundPlayback never creates a source after a decode completes in a retired world', async () => {
  const c = content(),
    priorFetch = globalThis.fetch,
    priorContext = (globalThis as any).AudioContext
  let release: any,
    starts = 0,
    decodes = 0
  ;(globalThis as any).AudioContext = class {
    state = 'running'
    async resume() {}
    async close() {
      this.state = 'closed'
    }
    async decodeAudioData() {
      decodes++
      return new Promise(r => {
        release = r
      })
    }
    createBufferSource() {
      starts++
      throw Error('stale source creation')
    }
  }
  globalThis.fetch = (async () => new Response(c.wave)) as typeof fetch
  const backend = new api.WebSoundPlayback()
  let alive = true
  try {
    await backend.unlock()
    const load = backend.load(c.track, 'http://localhost', () => alive)
    for (let i = 0; i < 40 && !release; i++) await tick()
    assert.equal(decodes, 1)
    alive = false
    release({})
    await assert.rejects(load, /retired/)
    assert.equal(starts, 0)
  } finally {
    backend.dispose()
    globalThis.fetch = priorFetch
    ;(globalThis as any).AudioContext = priorContext
  }
})
test('PCM admission rejects compressed codecs and oversized buffers before device decoding', () => {
  const b = pcm()
  api.assertSoundLoopPcmHeader(b, b.length)
  for (const field of [20, 34]) {
    const bad = Buffer.from(b)
    bad.writeUInt16LE(17, field)
    assert.throws(() => api.assertSoundLoopPcmHeader(bad, bad.length), /Unsupported/)
  }
  assert.throws(() => api.assertSoundLoopPcmHeader(b, 128 * 1024 * 1024), /Bounded/)
})

test('loop hours use the committed campaign hour inclusively and stop or restart without changing the scheme', async () => {
  const c = content()
  c.catalog.schemes[1]!.tracks[0]!.timeStart = 5
  c.catalog.schemes[1]!.tracks[0]!.timeEnd = 19
  const raw = JSON.stringify(c.catalog),
    id = digest(raw)
  let starts = 0,
    stops = 0
  const client = new api.ClientSoundSchemes(
      {
        async unlock() {},
        async load() {
          starts++
          return {
            stop() {
              stops++
            },
          }
        },
        dispose() {},
      },
      async () => new Response(raw),
    ),
    update = (hour: number) =>
      client.update({ catalogId: id, music: 25, ambient: 29, hour }, 'http://localhost', 'world')
  try {
    update(4)
    await client.unlock()
    assert.equal(starts, 0)
    update(5)
    for (let i = 0; i < 8; i++) await tick()
    assert.equal(starts, 1)
    update(19)
    await tick()
    assert.equal(starts, 1)
    update(20)
    await tick()
    assert.equal(stops, 1)
    update(5)
    for (let i = 0; i < 8; i++) await tick()
    assert.equal(starts, 2)
    assert.throws(() => update(24), /Invalid sound/)
  } finally {
    client.dispose()
  }
})

test('native ambient parser preserves ranges scatter defaults and the original nonwrapping hour window', () => {
  const a = api.parseSoundEntry('ambient-rooster-crow.wav /scatter:100 /freq:30 /time:6-8')
  assert.deepEqual(a, {
    path: 'ambient-rooster-crow.wav',
    loop: false,
    timeStart: 6,
    timeEnd: 8,
    frequency: 30,
    volume: 0,
    volumeMax: 127,
    balance: 0,
    balanceMax: 127,
  })
  const night = api.parseSoundEntry('village_night.wav /loop /time:19-0')
  assert.equal(night.timeStart, 19)
  assert.equal(night.timeEnd, 0)
  assert.throws(() => api.parseSoundEntry('x.wav /over'), /Unsupported/)
  const pcm22 = pcm()
  pcm22.writeUInt32LE(22050, 24)
  pcm22.writeUInt32LE(44100, 28)
  api.assertSoundLoopPcmHeader(pcm22, pcm22.length)
})
test('ambient selector follows original frequency volume balance order and first matching entry per slot', () => {
  const t = { ...content().track, ...api.parseSoundEntry('x.wav /scatter:100 /freq:30 /time:6-8') },
    slots = [{ id: 30, base: 3000, tracks: [t, t] }],
    draws: any[] = [],
    values = [29, 126, 0],
    found = api.selectAmbientSounds(slots, 7, (a: number, b: number) => {
      draws.push([a, b])
      return values.shift()!
    })
  assert.equal(found.length, 1)
  assert.equal(found[0].volume, 126)
  assert.equal(found[0].balance, 0)
  assert.deepEqual(draws, [
    [0, 999],
    [0, 126],
    [0, 126],
  ])
  assert.deepEqual(
    api.selectAmbientSounds(slots, 9, () => {
      throw Error('RNG outside hour')
    }),
    [],
  )
  let calls = 0
  assert.deepEqual(
    api.selectAmbientSounds(slots, 7, () => {
      calls++
      return 30
    }),
    [],
  )
  assert.equal(calls, 2)
})
test('client ambient timer uses current hour and retires pending sound and timer when the world is reset', async () => {
  const c = content(),
    { path: unused, ...parameters } = api.parseSoundEntry('x.wav /freq:1000'),
    ambient = { ...c.track, ...parameters }
  c.catalog.schemes[1]!.tracks.push(ambient)
  const raw = JSON.stringify(c.catalog),
    id = digest(raw)
  let timer: any,
    cancelled = 0,
    starts = 0,
    stops = 0,
    retired = false,
    release: any
  const client = new api.ClientSoundSchemes(
    {
      async unlock() {},
      async load(t: any, _url: string, alive: () => boolean) {
        if (!t.loop)
          await new Promise(r => {
            release = r
          })
        if (!alive()) {
          retired = true
          throw Error('retired')
        }
        starts++
        return {
          stop() {
            stops++
          },
        }
      },
      dispose() {},
    },
    async () => new Response(raw),
    {
      random: () => 0,
      schedule(fn: () => void, delay: number) {
        assert.equal(delay, 251)
        timer = () => {
          timer = null
          fn()
        }
        return () => {
          cancelled++
          timer = null
        }
      },
    },
  )
  client.update({ catalogId: id, music: 25, ambient: 29, hour: 7 }, 'http://localhost', 'epoch')
  await client.unlock()
  assert.equal(starts, 1)
  assert.equal(typeof timer, 'function')
  timer()
  for (let i = 0; i < 8 && !release; i++) await tick()
  assert.equal(typeof release, 'function')
  client.reset()
  release()
  for (let i = 0; i < 8; i++) await tick()
  assert.equal(starts, 1)
  assert.equal(stops, 1)
  assert.equal(retired, true)
  assert.equal(client.diagnostics().ambientVoices, 0)
  assert.equal(client.diagnostics().error, null)
  assert.equal(timer, null)
  client.dispose()
})
