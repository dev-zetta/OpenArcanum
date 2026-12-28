// SPDX-License-Identifier: GPL-3.0-or-later
// Optional genuine Source cohort factory, normal TS/CJS loader and public Save/Load.
// Owned probe chooses checked adjacent targets; retail NPC/PRO/script bytes stay intact.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { constants } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-npc-roster-attempt1'),
  originalData = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_ROSTER === '1',
  MAP = 'Arcanum1-024-fixed',
  HUMAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  HALF = MAP + '/Sector/1315/1407/Npc/326EEB53-FFE5-11D3-8F1D-00E02920220C.json',
  STAGE_PIN = { bytes: 5794622, sha256: '55999ec0d325d32df06e750f7ecc39faf8e563b0b8c981a47461b5bc90236b4f' },
  MANIFEST = 'scripts/arcanum/manifest.json',
  SCRIPT = 'ownedroster:movement',
  SOURCE = 'source/owned-roster.ts',
  COMPILED = 'modules/owned-roster.cjs',
  DELTAS = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ] as const
let api: any, report: any
const buffer = Buffer.alloc(128 * 1024),
  hash = (raw: Uint8Array | string) => createHash('sha256').update(raw).digest('hex'),
  json = (value: any) => JSON.parse(JSON.stringify(value))
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const handle = await fs.open(file, 'r'),
    digest = createHash('sha256')
  let read = 0
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    for (;;) {
      const next = await handle.read(buffer, 0, buffer.length, read)
      if (!next.bytesRead) break
      digest.update(buffer.subarray(0, next.bytesRead))
      read += next.bytesRead
    }
    const identity = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.equal(read, before.size)
    assert.deepEqual(identity(await handle.stat()), identity(before))
    assert.deepEqual(identity(await fs.stat(file)), identity(before))
    return { bytes: read, sha256: digest.digest('hex') }
  } finally {
    await handle.close()
  }
}
async function names(directory: string) {
  const files: string[] = [],
    todo = ['']
  for (let i = 0; i < todo.length; i++)
    for (const entry of await fs.readdir(path.join(directory, todo[i]!), { withFileTypes: true })) {
      const name = todo[i] ? todo[i] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) todo.push(name)
      else {
        assert.equal(entry.isFile(), true)
        files.push(name)
      }
      assert.equal(files.length + todo.length < 40000, true)
    }
  return files.sort()
}
async function originalCensus() {
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  assert.deepEqual(await names(originalData), report.files.map((r: any) => r.path).sort())
  for (const row of report.files)
    assert.deepEqual(await pin(path.join(originalData, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of report.protectedPublicSaves)
    assert.deepEqual(await pin(path.join(root, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_ROSTER === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  report = JSON.parse(await fs.readFile(path.join(stage, 'staging-report.json'), 'utf8'))
  assert.deepEqual(
    [
      report.format,
      report.version,
      report.completed,
      report.files.length,
      report.actors.length,
      report.protectedPublicSaves.length,
    ],
    ['openarcanum-source-npc-roster-staging', 1, true, 27415, 3, 8],
  )
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION,readAuthorityOriginalNpcScriptMovementOwners,readAuthorityOriginalNpcScriptMovementRoot,resolveAuthorityOriginalNpcScriptMovementOwners} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunGoalSlot} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
          "export {tryAuthorityOriginalNpcRouteAdjacentNativePath} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRouteWorld'",
          "export {readAuthorityOriginalNpcCurrentAid} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotion'",
          "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
          "export {readAuthorityOriginalNpcActorPriority} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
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
  const profileBundle = process.env.OPENARCANUM_SOURCE_NPC_ROSTER_PROFILE_BUNDLE
  if (profileBundle !== undefined) {
    assert.equal(profileBundle.length > 0, true)
    const logs = path.join(root, 'local-tmp/logs'),
      file = path.resolve(root, profileBundle),
      parent = path.dirname(file),
      text = built.outputFiles[0]!.text,
      bytes = Buffer.byteLength(text, 'utf8')
    assert.equal(
      file.startsWith(logs + path.sep) && parent === (await fs.realpath(parent)),
      true,
      'profile bundle must have a canonical parent under local-tmp/logs',
    )
    assert.equal(await fs.realpath(logs), logs)
    assert.equal(bytes > 0 && bytes <= 32 * 1024 * 1024, true)
    await fs.writeFile(file, text, { flag: 'wx' })
    console.info(
      'NPC_ROSTER_BUNDLE ' +
        JSON.stringify({ path: file, bytes, sha256: hash(text), virtualFilename: compiled.filename }),
    )
  }
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
test('actual Source Human and HalfOgre share ordered movement ownership and active cohort Save/Load across retained and fresh servers', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-roster-')),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    activeCopy = path.join(directory, 'active.json'),
    errors: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null,
    phase = 'census',
    stageCount = 0,
    commandCount = 0,
    advanceCount = 0,
    disconnectCount = 0,
    restoreAdvance: (() => void) | null = null
  const diagnostic = (kind: string, data: Record<string, unknown>) => {
      try {
        console.info('NPC_ROSTER_TRACE ' + JSON.stringify({ kind, phase, ...data }))
      } catch {
        /* diagnostics must not replace an actual service outcome */
      }
    },
    scalars = (owner: any) => ({
      paused: typeof owner?.paused === 'boolean' ? owner.paused : null,
      stopped: typeof owner?.stopped === 'boolean' ? owner.stopped : null,
      clockMs: typeof owner?.scripts?.clockMs === 'number' ? owner.scripts.clockMs : null,
      revision: typeof owner?.revision === 'number' ? owner.revision : null,
    }),
    detail = (error: unknown) => (error instanceof Error ? error.message.slice(0, 512) : typeof error),
    observeAdvance = (owner: any) => {
      const descriptor = Object.getOwnPropertyDescriptor(owner, 'advanceSimulation'),
        advance = owner.advanceSimulation
      Object.defineProperty(owner, 'advanceSimulation', {
        configurable: true,
        writable: true,
        value: function (this: any, now: number) {
          const call = ++advanceCount,
            began = performance.now(),
            traced = call <= 80
          let ok = false
          if (traced) diagnostic('advance-begin', { call, now, ...scalars(this) })
          try {
            const result = Reflect.apply(advance, this, [now])
            ok = true
            return result
          } catch (error) {
            if (traced)
              diagnostic('advance-error', {
                call,
                durationMs: Math.round(performance.now() - began),
                message: detail(error),
                ...scalars(this),
              })
            throw error
          } finally {
            if (traced)
              diagnostic('advance-end', {
                call,
                ok,
                durationMs: Math.round(performance.now() - began),
                ...scalars(this),
              })
          }
        },
      })
      return () => {
        if (descriptor) Object.defineProperty(owner, 'advanceSimulation', descriptor)
        else Reflect.deleteProperty(owner, 'advanceSimulation')
      }
    }
  const started = performance.now(),
    mark = (value: string) => {
      phase = value
      t.diagnostic('NPC roster ' + value)
      if (++stageCount <= 80)
        console.info(
          'NPC_ROSTER_PHASE ' + JSON.stringify({ phase: value, elapsedMs: Math.round(performance.now() - started) }),
        )
    }
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(v => (v instanceof Error ? v.message : typeof v === 'string' ? v : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  const healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
      assert.deepEqual(errors, [])
    },
    core = () => {
      healthy()
      return json(server.sourceSpellWorld.animationSchedulerSnapshot())
    },
    group = () => {
      healthy()
      return json(server.sourceSpellWorld.npcMovementCheckpointSnapshot())
    },
    owners = (id: string) => {
      const r = api.readAuthorityOriginalNpcScriptMovementRoot(server),
        o = api.resolveAuthorityOriginalNpcScriptMovementOwners(server, r, id)
      assert.ok(o, 'actual retained Source movement owner')
      return o
    },
    row = (id: string) => {
      const found = group().actors.filter((r: any) => r.sourcePath === id)
      assert.equal(found.length, 1)
      return found[0]
    },
    queues = () => [HUMAN, HALF].map(id => api.inspectAuthorityOriginalNpcRunQueue(owners(id).queue).state),
    keys = () =>
      [HUMAN, HALF].map(id => {
        const o = owners(id)
        return api.readAuthorityOriginalNpcRunGoalSlot(o.queue, server.sourceSpellWorld, null).commonCell?.key ?? null
      }),
    normalize = (g: any) => ({
      ...json(g),
      budget: { ...g.budget, ageMs: g.budget.ageMs === null ? null : 'initialized' },
    }),
    scheduler = (c: any) => {
      const { physicalScratch, ...rest } = c
      return { ...rest, physicalScratchSha256: hash(JSON.stringify(physicalScratch)) }
    },
    image = () => ({
      group: normalize(group()),
      core: scheduler(core()),
      rng: server.scripts.engine.snapshot().rng,
      clock: server.scripts.clockMs,
    }),
    marker = (index: number) => server.scripts.engine.snapshot().shared.variables['ownedroster:' + index] ?? 0
  const stop = async () => {
    for (const s of sockets.splice(0)) {
      s.removeAllListeners()
      s.disconnect()
    }
    if (!server) return
    try {
      await server.stop()
      assert.equal(server.timer, null)
      assert.equal(server.httpServer?.listening ?? false, false)
      assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
      assert.equal(server.assetLoader.archives.length, 0)
    } finally {
      restoreAdvance?.()
      restoreAdvance = null
    }
    server = null
  }
  t.after(async () => {
    t.diagnostic('NPC roster last phase ' + phase)
    try {
      await stop()
      await originalCensus()
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  mark('original-census')
  await originalCensus()
  await fs.cp(originalData, dataPath, {
    recursive: true,
    errorOnExist: true,
    force: false,
    mode: constants.COPYFILE_FICLONE,
  })
  const mapFile = MAP + '/Map.json',
    map = JSON.parse(await fs.readFile(path.join(dataPath, mapFile), 'utf8'))
  assert.deepEqual(map.startLocation, [84163, 90219])
  map.startLocation = [84186, 90107]
  const mapBytes = JSON.stringify(map, null, 2) + '\n'
  await fs.writeFile(path.join(dataPath, mapFile), mapBytes)
  const source = `import {defineScript,flow,type ServerScriptContext} from '@openarcanum/script-api'
const directions=${JSON.stringify(DELTAS)} as const;
function departPair(ctx:ServerScriptContext){
 const human=ctx.attachee!,halfOgre=ctx.extra!;
 const a=directions[ctx.shared.variable(0).value]!,b=directions[ctx.shared.variable(1).value]!;
 ctx.at(1,'actionRunTo',74);ctx.game.runTo(human,[human.location![0]+a[0],human.location![1]+a[1]]);
 ctx.at(2,'actionRunTo',74);ctx.game.runTo(halfOgre,[halfOgre.location![0]+b[0],halfOgre.location![1]+b[1]]);
 ctx.shared.variable(8).value++;return flow.skipDefault();
}
function selectDirection(which:number,index:number){return(ctx:ServerScriptContext)=>{ctx.shared.variable(which).value=index;return flow.skipDefault()}}
export default defineScript({apiVersion:1,id:'${SCRIPT}',name:'Owned two-body Source movement probe',realm:'server',entryPoints:{
 0(ctx:ServerScriptContext){ctx.game.schedule('${SCRIPT}',0.001,1,{triggererId:ctx.triggerer!.id,attacheeId:ctx.attachee!.id,extraId:ctx.extra!.id,playerId:ctx.playerObject!.id});return flow.skipDefault()},
 1:departPair,
 2(ctx:ServerScriptContext){departPair(ctx);throw Error('owned late cohort request failure')},
 ...Object.fromEntries(directions.map((_,i)=>[10+i,selectDirection(0,i)])),
 ...Object.fromEntries(directions.map((_,i)=>[20+i,selectDirection(1,i)]))
}})
`,
    compiled = (await (await import('esbuild')).transform(source, { loader: 'ts', format: 'cjs', target: 'node24' }))
      .code,
    manifestPath = path.join(dataPath, MANIFEST),
    manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')),
    retail = JSON.stringify(manifest.scripts)
  assert.equal(manifest.scripts.length, 2399)
  for (const [file, value] of [
    [SOURCE, source],
    [COMPILED, compiled],
  ])
    await fs.writeFile(path.join(dataPath, 'scripts/arcanum', file!), value!, { flag: 'wx' })
  manifest.scripts.push({
    id: SCRIPT,
    realm: 'server',
    source: SOURCE,
    compiled: COMPILED,
    sourceSha256: hash(source),
    sha256: hash(compiled),
  })
  await fs.writeFile(manifestPath, JSON.stringify(manifest) + '\n')
  assert.equal(JSON.stringify(manifest.scripts.slice(0, -1)), retail)
  const extra = ['scripts/arcanum/' + SOURCE, 'scripts/arcanum/' + COMPILED]
  assert.deepEqual(
    await names(dataPath),
    report.files
      .map((r: any) => r.path)
      .concat(extra)
      .sort(),
  )
  for (const r of report.files)
    if (r.path !== mapFile && r.path !== MANIFEST)
      assert.deepEqual(await pin(path.join(dataPath, r.path)), { bytes: r.bytes, sha256: r.sha256 }, r.path)
  t.diagnostic(
    JSON.stringify({
      scope: 'owned probe via normal module loader; original three actors untouched',
      authoredMap: { before: [84163, 90219], after: map.startLocation, sha256: hash(mapBytes) },
      owned: [
        { path: SOURCE, sha256: hash(source) },
        { path: COMPILED, sha256: hash(compiled) },
      ],
    }),
  )
  const boot = async () => {
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath,
      scriptManifestPath: manifestPath,
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      npcMotion: { profile: 'source-critter-motion-v1' },
      npcRun: { profile: 'source-critter-scripted-movement-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    healthy()
    restoreAdvance = observeAdvance(server)
    return connection
  }
  const connect = async (connection: any) => {
    const lanes: any[] = []
    for (const token of [connection.ownerToken, connection.observerToken]) {
      const socket = io(connection.url, {
        auth: { version: api.PROTOCOL_VERSION, token },
        autoConnect: false,
        reconnection: false,
        forceNew: true,
        transports: ['websocket'],
        timeout: 5000,
      })
      sockets.push(socket)
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      let id = joined.nextCommandId ?? 1
      const role = lanes.length === 0 ? 'owner' : 'observer'
      socket.on('disconnect', (reason: string) => {
        if (++disconnectCount <= 16)
          diagnostic('disconnect', { role, reason: String(reason).slice(0, 128), ...scalars(server) })
      })
      const lane: any = {
        latest: joined.snapshot,
        command: async (type: string, fields: Record<string, unknown> = {}) => {
          const call = ++commandCount,
            began = performance.now(),
            traced = call <= 256
          if (traced) diagnostic('command-begin', { call, role, type, ...scalars(server) })
          try {
            const current = server.getSnapshot(),
              ack = await socket.timeout(20000).emitWithAck('authority:command', {
                version: api.PROTOCOL_VERSION,
                id: id++,
                actorId: '0',
                type,
                ...fields,
                ...(current.travel ? { mapEpoch: current.mapEpoch } : {}),
              })
            if (traced)
              diagnostic('command-end', {
                call,
                role,
                type,
                durationMs: Math.round(performance.now() - began),
                ok: ack.ok === true,
                code: typeof ack.code === 'string' ? ack.code : null,
                ...scalars(server),
              })
            return ack
          } catch (error) {
            if (traced)
              diagnostic('command-error', {
                call,
                role,
                type,
                durationMs: Math.round(performance.now() - began),
                message: detail(error),
                ...scalars(server),
              })
            throw error
          }
        },
      }
      socket.on('authority:snapshot', (value: any) => (lane.latest = value))
      lanes.push(lane)
    }
    return lanes
  }
  const start = async () => connect(await boot())
  const command = async (lane: any, type: string) => {
    const ack = await lane.command(type)
    if (!ack.ok)
      t.diagnostic(
        JSON.stringify({
          phase,
          type,
          code: ack.code,
          message: ack.message,
          failure: (server.checkpointFailure ?? []).slice(0, 3),
        }),
      )
    assert.equal(ack.ok, true, ack.message)
    healthy()
    return ack
  }
  const assertPriorities = (moving: 0 | 2) => {
    const before = image(),
      beforeKeys = keys(),
      registry = server.world.entityManager.entities,
      observed: unknown[] = []
    const tx = server.scripts.engine.prepareDraft((draft: any) => {
      for (const id of report.actors) {
        const o = owners(id),
          priority = api.readAuthorityOriginalNpcActorPriority(server.sourceSpellWorld, o.options.actor, draft)
        observed.push([id, priority])
        assert.equal(priority, id === HUMAN || id === HALF ? moving : 0, 'actual original-map actor priority ' + id)
      }
    })
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    healthy()
    assert.equal(observed.length, 3)
    assert.deepEqual(image(), before, 'priority reads preserve actual Queue/Core/RNG/calendar state')
    assert.equal(
      keys().every((key: any, index: number) => key === beforeKeys[index]),
      true,
    )
    assert.equal(
      server.world.entityManager.entities === registry,
      true,
      'priority reads retain the actual instance registry',
    )
  }
  const invoke = (line: number) => {
    const tx = server.scripts.engine.prepare({
      scriptId: SCRIPT,
      entryLine: line,
      triggererId: '0',
      playerId: '0',
      attacheeId: HUMAN,
      extraId: HALF,
    })
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    healthy()
  }
  const pump = async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 6))
    const prior = server.scriptTickAt,
      before = server.scripts.clockMs,
      paused = server.paused,
      now = performance.now(),
      accepted = Math.min(250, Math.max(0, Math.round(now - prior)))
    assert.equal(now >= prior, true)
    server.advanceSimulation(now)
    healthy()
    assert.equal(server.scripts.clockMs - before, paused ? 0 : accepted * 8)
    await new Promise<void>(resolve => setImmediate(resolve))
  }
  mark('actual-cohort-bootstrap')
  const initialConnection = await boot()
  let lanes: any[] = []
  assert.equal(group().actors.length, 3)
  assert.deepEqual(
    group().actors.map((r: any) => r.sourcePath),
    [...report.actors].sort(),
  )
  assert.deepEqual(group().externalOrder, [])
  assert.equal(owners(HUMAN).queue === owners(HALF).queue, false)
  assert.equal(owners(HUMAN).options.inputs === owners(HALF).options.inputs, true)
  assertPriorities(0)
  {
    const beforeResolution = image(),
      scriptRoot = api.readAuthorityOriginalNpcScriptMovementRoot(server),
      seen = new Set<unknown>()
    assert.equal(
      api.readAuthorityOriginalNpcScriptMovementRoot(server) === scriptRoot,
      true,
      'actual movement root identity is stable',
    )
    for (const id of report.actors) {
      const byPath = api.resolveAuthorityOriginalNpcScriptMovementOwners(server, scriptRoot, id)
      assert.ok(byPath, 'declared Source actor resolves to an actual movement row')
      assert.equal(byPath.options.actor.sourcePath, id)
      assert.equal(
        api.resolveAuthorityOriginalNpcScriptMovementOwners(server, scriptRoot, byPath.options.actor.id) === byPath,
        true,
        'actual runtime and Source IDs resolve to the same retained row',
      )
      seen.add(byPath)
    }
    assert.equal(seen.size, report.actors.length, 'each declared actor owns a distinct movement row')
    assert.equal(
      api.resolveAuthorityOriginalNpcScriptMovementOwners(
        server,
        scriptRoot,
        MAP + '/Npc/owned-unregistered-probe.json',
      ),
      null,
    )
    assert.throws(
      () => api.resolveAuthorityOriginalNpcScriptMovementOwners(server, { ...scriptRoot }, HUMAN),
      /foreign root/,
    )
    assert.throws(
      () => api.readAuthorityOriginalNpcScriptMovementOwners(server),
      /factory-owned Source world|sole|multi|cohort/,
    )
    assert.deepEqual(image(), beforeResolution)
  }
  const targets = new Map<string, readonly [number, number]>(),
    indices: number[] = [],
    initial = group(),
    initialRng = server.scripts.engine.snapshot().rng
  mark('genuine-adjacent-collision-scout')
  {
    for (const id of [HUMAN, HALF]) {
      const probe = server.scripts.engine.prepareDraft((draft: any) => {
        const o = owners(id),
          from = { low: o.options.actor.base.location.y, high: o.options.actor.base.location.x },
          aid = api.readAuthorityOriginalNpcCurrentAid(o.options.motion, o.options.actor, draft)
        assert.equal(
          Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff,
          true,
          'actual retained Motion supplies a current unsigned AID',
        )
        const facing = (aid >>> 11) & 7,
          directions = [facing, ...[6, 0, 2, 4, 1, 3, 5, 7].filter(direction => direction !== facing)]
        let chosen = -1,
          checked = 0
        for (const direction of directions) {
          checked++
          const next = o.options.route.adjacent(from, direction, draft)
          if (!next || o.options.route.terrainBlocked(next, 0, draft) || o.options.route.terrainSlippery(next, draft))
            continue
          // Finite first-attempt clear-path witness across the admitted empty-DA
          // ordinary flag combinations; actual Queue still derives its own flags.
          const mover = o.options.references.handleFor(o.options.actor)
          assert.ok(mover)
          let clear = true
          for (const flags of [0x10, 0x12, 0x410, 0x412]) {
            const prefix = api.tryAuthorityOriginalNpcRouteAdjacentNativePath(
              o.options.route,
              { actor: mover, from: [from.low, from.high], target: [next.low, next.high], flags, maximumSteps: 200 },
              draft,
            )
            if (
              prefix === null ||
              prefix.count !== 1 ||
              prefix.partialCount !== 0 ||
              prefix.writtenDirections.length !== 1
            ) {
              clear = false
              break
            }
          }
          if (!clear) continue
          const collision = o.options.route.collisionBlocked({ location: from, rotation: direction, flags: 0 }, draft)
          if (
            collision.blocked ||
            collision.softPenalty ||
            o.options.route.destinationBlocked(next, draft) ||
            o.options.route.firstRestriction(next, draft) !== null
          )
            continue
          const destination = [next.high, next.low] as const
          if ([...targets.values()].some(p => p[0] === destination[0] && p[1] === destination[1])) continue
          chosen = DELTAS.findIndex(p => p[0] === next.high - from.high && p[1] === next.low - from.low)
          if (chosen >= 0) {
            targets.set(id, destination)
            diagnostic('chosen-greedy-adjacent-edge', {
              actorId: id,
              currentAid: aid,
              initialDirection: facing,
              chosenDirection: direction,
              usedInitialFacing: direction === facing,
              checkedDirections: checked,
              fromX: from.high,
              fromY: from.low,
              targetX: destination[0],
              targetY: destination[1],
              scriptDirectionIndex: chosen,
            })
            break
          }
        }
        assert.equal(
          chosen >= 0,
          true,
          'actual Source vicinity has one genuinely greedy-clear distinct adjacent destination for every admitted first-attempt flag combination',
        )
        indices.push(chosen)
      })
      probe.rollback()
      await new Promise<void>(resolve => setImmediate(resolve))
    }
    mark('connect-after-read-only-scout')
    lanes = await connect(initialConnection)
    assert.deepEqual(group(), initial)
    assert.equal(server.scripts.engine.snapshot().rng, initialRng)
    invoke(10 + indices[0]!)
    invoke(20 + indices[1]!)
  }
  mark('actual-multi-request-late-fault-rollback')
  const beforeRequests = image(),
    beforeMarkers = [marker(0), marker(1), marker(8)]
  assert.throws(
    () => invoke(2),
    (error: any) => error?.code === 'SCRIPT_FAILED' && error.message.includes('owned late cohort request failure'),
  )
  healthy()
  assert.deepEqual(image(), beforeRequests)
  assert.deepEqual([marker(0), marker(1), marker(8)], beforeMarkers)
  mark('scheduled-actual-two-actor-requests')
  invoke(0)
  {
    const scripts = server.scripts,
      descriptor = Object.getOwnPropertyDescriptor(scripts, 'tick'),
      tick = scripts.tick
    let observed: any = null
    Object.defineProperty(scripts, 'tick', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const result = Reflect.apply(tick, scripts, args)
        observed = core()
        return result
      },
    })
    try {
      await pump()
    } finally {
      if (descriptor) Object.defineProperty(scripts, 'tick', descriptor)
      else Reflect.deleteProperty(scripts, 'tick')
    }
    assert.ok(observed)
    assert.equal(marker(8), 1)
    const allocated = observed.cells.filter((c: any) => c.lane === 'run')
    assert.equal(allocated.length, 2)
    assert.equal(new Set(allocated.map((c: any) => c.slot)).size, 2)
    assert.deepEqual(allocated.map((c: any) => c.subject).sort(), [HUMAN, HALF].sort())
    assert.equal(observed.pending.length, 2, 'scheduled SCR requests use the actual common PENDING phase')
  }
  mark('capture-two-active-native-gaits')
  let active = false
  for (let count = 0; count < 60; count++) {
    await command(lanes[0], 'pause')
    const q = queues(),
      g = group(),
      c = core()
    if (
      q.every(s => s.active && !s.process) &&
      [HUMAN, HALF].every(id => {
        const m = g.actors.find((r: any) => r.sourcePath === id).motion
        return m.locomotion.mode !== null && m.locomotion.screenOffset.some((n: number) => n !== 0)
      }) &&
      c.inFlight === null
    ) {
      active = true
      break
    }
    assert.equal(
      q.some(s => s.active || s.process),
      true,
      'routes remain live until a real active cohort boundary',
    )
    await command(lanes[0], 'resume')
    await pump()
  }
  assert.equal(active, true, 'public pause captures independent nonzero Human/HalfOgre movement offsets')
  assertPriorities(2)
  for (const id of [HUMAN, HALF]) {
    const mask = (31 << 6) | (7 << 11) | (31 << 14),
      source = initial.actors.find((r: any) => r.sourcePath === id).motion.currentAid
    assert.equal(
      (row(id).motion.currentAid & ~mask) >>> 0,
      (source & ~mask) >>> 0,
      "actual gait retains this actor's body, equipment and palette bits",
    )
  }
  const frozen = image(),
    oldKeys = keys()
  await pump()
  assert.deepEqual(image(), frozen)
  await command(lanes[0], 'save')
  const savedPin = await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES)
  {
    let saved: any = JSON.parse(await fs.readFile(checkpointPath, 'utf8'))
    const summary = {
      version: saved.version,
      motion: saved.originalNpcMotion,
      run: saved.originalNpcRun,
      movement: saved.originalNpcMovement,
    }
    saved = null
    assert.equal(summary.version, 71)
    assert.equal(summary.motion, null)
    assert.equal(summary.run, null)
    assert.deepEqual(normalize(summary.movement), frozen.group)
    assert.equal(
      summary.movement.actors.every((r: any) => !Object.hasOwn(r.run, 'budget')),
      true,
    )
  }
  await fs.copyFile(checkpointPath, activeCopy, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE)
  mark('strict-roster-mismatch-refused')
  {
    {
      let bad: any = JSON.parse(await fs.readFile(activeCopy, 'utf8'))
      bad.originalNpcMovement.actors.pop()
      await fs.writeFile(checkpointPath, JSON.stringify(bad) + '\n')
      bad = null
    }
    const registry = server.world.entityManager.entities
    try {
      // A valid shorter roster belongs to a different declared content roster.
      const refused = await lanes[0].command('load')
      assert.deepEqual([refused.ok, refused.code], [false, 'CHECKPOINT_INCOMPATIBLE'])
      assert.deepEqual(image(), frozen)
      assert.equal(server.world.entityManager.entities === registry, true)
      // Duplicate identities are malformed even when the declared count matches.
      {
        let bad: any = JSON.parse(await fs.readFile(activeCopy, 'utf8'))
        bad.originalNpcMovement.actors[1] = bad.originalNpcMovement.actors[0]
        await fs.writeFile(checkpointPath, JSON.stringify(bad) + '\n')
        bad = null
      }
      const malformed = await lanes[0].command('load')
      assert.deepEqual([malformed.ok, malformed.code], [false, 'CHECKPOINT_INVALID'])
      assert.deepEqual(image(), frozen)
      assert.equal(server.world.entityManager.entities === registry, true)
    } finally {
      await fs.copyFile(activeCopy, checkpointPath)
    }
  }
  mark('late-aggregate-restore-undo-retry')
  {
    const pose = () =>
        [HUMAN, HALF].map(id => {
          const m = row(id).motion
          return {
            sourcePath: id,
            currentAid: m.currentAid,
            location: m.location,
            screenOffset: m.locomotion.screenOffset,
          }
        }),
      savedPose = JSON.stringify(pose())
    let advanced = false
    for (let count = 0; count < 12; count++) {
      await command(lanes[0], 'resume')
      await pump()
      await command(lanes[0], 'pause')
      if (JSON.stringify(pose()) !== savedPose) {
        advanced = true
        break
      }
    }
    assert.equal(
      advanced,
      true,
      'real accepted ingress changes at least one saved physical gait before rollback is tested',
    )
    const beforeFault = image(),
      beforeFaultKeys = keys(),
      registry = server.world.entityManager.entities,
      epoch = server.getSnapshot().scriptEpoch,
      world = server.sourceSpellWorld,
      prior = Object.getOwnPropertyDescriptor(world, 'prepareRestore'),
      original = world.prepareRestore
    let reached = false
    Object.defineProperty(world, 'prepareRestore', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const real = Reflect.apply(
          original,
          world,
          args,
        ) as import('../dist-types/server/authority/AuthorityOriginalSpellWorld').PreparedAuthorityOriginalSpellWorld
        return Object.freeze({
          ...real,
          participants: Object.freeze([
            ...real.participants,
            {
              preflightApply() {},
              apply() {
                reached = true
                throw Error('owned late cohort restore fault')
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ]),
        })
      },
    })
    try {
      const refused = await lanes[0].command('load')
      assert.deepEqual([refused.ok, refused.code], [false, 'CHECKPOINT_INVALID'])
    } finally {
      if (prior) Object.defineProperty(world, 'prepareRestore', prior)
      else Reflect.deleteProperty(world, 'prepareRestore')
    }
    assert.equal(reached, true)
    healthy()
    assert.deepEqual(image(), beforeFault)
    assert.equal(
      keys().every((k: any, i: number) => k === beforeFaultKeys[i]),
      true,
    )
    assert.equal(server.world.entityManager.entities === registry, true)
    assert.equal(server.getSnapshot().scriptEpoch, epoch)
  }
  await command(lanes[0], 'load')
  assert.deepEqual(image(), frozen)
  assert.equal(
    keys().every((k: any, i: number) => k !== oldKeys[i]),
    true,
  )
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
  assertPriorities(2)
  mark('fresh-active-cohort-load')
  await stop()
  lanes = await start()
  await command(lanes[0], 'pause')
  await command(lanes[0], 'load')
  assert.deepEqual(image(), frozen)
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
  assertPriorities(2)
  mark('complete-both-restored-routes')
  await command(lanes[0], 'resume')
  for (let count = 0; count < 300 && queues().some(s => s.active || s.process); count++) await pump()
  assert.equal(
    queues().every(s => !s.active && !s.process),
    true,
  )
  for (const id of [HUMAN, HALF]) {
    assert.deepEqual(row(id).motion.location, targets.get(id))
    assert.deepEqual(row(id).motion.locomotion.screenOffset, [0, 0])
  }
  assert.equal(
    core().cells.some((c: any) => c.lane === 'run'),
    false,
  )
  assert.equal(marker(8), 1, 'fresh Load does not replay the scheduled SCR producer')
  const expectedRevision = server.getSnapshot().revision,
    deliveryDeadline = performance.now() + 5000,
    delivered = () =>
      lanes.every(lane => Number.isSafeInteger(lane.latest?.revision) && lane.latest.revision >= expectedRevision)
  while (!delivered() && performance.now() < deliveryDeadline)
    await new Promise<void>(resolve => setTimeout(resolve, 10))
  assert.equal(
    delivered(),
    true,
    'both real socket snapshot revisions reach ' +
      expectedRevision +
      '; observed ' +
      JSON.stringify(lanes.map(lane => lane.latest?.revision ?? null)),
  )
  healthy()
  for (const lane of lanes)
    for (const id of [HUMAN, HALF]) {
      const visible = lane.latest.npcs.find((r: any) => r.id === id)
      assert.ok(visible?.sourcePose)
      assert.deepEqual(visible.location, targets.get(id))
      assert.deepEqual(visible.sourcePose.screenOffset, [0, 0])
    }
  mark('completed-save-fresh-cohort-load')
  await command(lanes[0], 'pause')
  const completed = image()
  await command(lanes[0], 'save')
  await stop()
  lanes = await start()
  await command(lanes[0], 'pause')
  await command(lanes[0], 'load')
  assert.deepEqual(image(), completed)
  await pump()
  assert.deepEqual(image(), completed)
  assertPriorities(0)
  mark('complete')
})
export type {}
