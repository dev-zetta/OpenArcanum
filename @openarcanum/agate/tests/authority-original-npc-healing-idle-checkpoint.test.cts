// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in actual staged Source scene, genuine Server/Queue/Uses/Render owners.
// These are owner-boundary checkpoint gates, not public H or active-goal saves.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const ROOT = path.resolve(__dirname, '../../..'),
  MAP = 'Arcanum1-024-fixed',
  DATA = path.join(ROOT, 'local-data/workshops/source-npc-healing-attempt1/data'),
  ACTOR = MAP + '/Sector/1314/1409/Npc/77DF4103-12FE-11D4-8F1D-00E02920220C.json'
const enabled = process.env.OPENARCANUM_SOURCE_HEALING_CHECKPOINT === '1',
  options = { skip: !enabled, timeout: 300000 },
  immediate = () => new Promise<void>(resolve => setImmediate(resolve))
let api: any
before(async () => {
  if (!enabled) return
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
        resolveDir: ROOT,
        sourcefile: 'source-healing-idle-checkpoint-gates.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  assert.equal(built.outputFiles.length, 1)
  assert.equal(built.outputFiles[0]!.contents.byteLength <= 16 * 1024 * 1024, true)
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(ROOT)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function create() {
  return api.createAuthorityServer({ dataPath: DATA, mapId: MAP, tickMs: 1000, allowPause: true })
}
function healthy(server: any) {
  assert.equal(server.stopped, false)
  assert.equal(server.worldFault === null, true)
  assert.equal(server.scripts.fault === null, true)
}
async function stop(server: any) {
  await server.stop()
  await immediate()
  assert.equal(server.timer === null, true)
  assert.equal(server.world.entityManager.entities.size, 0)
  assert.equal(server.assetLoader.archives.length, 0)
}
async function load(server: any) {
  await server.loadWorld()
  healthy(server)
  assert.equal(server.scripts.engine.randomProfile, 'original-lcg15-v1')
  assert.equal(server.resources.readCurrent('0').profile, 'original-pc64')
  assert.equal(server.resources.readCurrent('0').hitPoints, 30)
  assert.equal(server.player.base.health.damage, 0)
}
async function frames(server: any, deltas: readonly number[]) {
  for (const delta of deltas) {
    assert.equal(Number.isInteger(delta) && delta >= 0 && delta <= 250, true)
    server.advanceSimulation(server.scriptTickAt + delta)
    await immediate()
    healthy(server)
  }
}
function pause(server: any) {
  const reply = server.setPaused({ id: 1, type: 'pause' })
  assert.equal(reply.ok, true)
  assert.equal(server.paused, true)
  healthy(server)
}
function resume(server: any) {
  const reply = server.setPaused({ id: 2, type: 'resume' })
  assert.equal(reply.ok, true)
  assert.equal(server.paused, false)
  healthy(server)
}
function image(server: any) {
  const saved = server.createCheckpoint()
  assert.equal(saved.version, 71)
  assert.equal(saved.originalNpcHealing !== null, true)
  return JSON.parse(JSON.stringify(saved))
}
function logical(saved: any) {
  return {
    healing: saved.originalNpcHealing,
    scripts: saved.scripts,
    resources: saved.resources,
    ownership: saved.ownership,
    currency: saved.currency,
    calendar: saved.originalCalendar,
    actor: saved.actor,
    ai: saved.ai,
  }
}
function restore(server: any, saved: any) {
  server.applyCheckpoint(server.validateCheckpoint(structuredClone(saved)))
  healthy(server)
}
function idle(saved: any) {
  const h = saved.originalNpcHealing,
    s = h.queue.scheduler
  assert.equal(h.version, 2)
  assert.equal(h.profile, 'source-npc17102-healing-checkpoint-v2')
  assert.equal(h.queue.version, 2)
  assert.equal(h.queue.profile, 'source-npc17102-healing-animation-checkpoint-v1')
  assert.equal(h.queue.cell, null)
  assert.equal(s.phase, 'idle')
  assert.deepEqual([s.cells.length, s.main.length, s.pending.length, s.inFlight], [0, 0, 0, null])
  assert.equal(Number.isInteger(s.clockNative) && s.clockNative >= 0, true)
  assert.equal(Number.isInteger(s.pumpRemainder) && s.pumpRemainder >= 0 && s.pumpRemainder <= 4, true)
  assert.deepEqual(h.uses, { version: 1, kits: [] })
  assert.equal(h.render.words.length, 1)
  assert.equal(h.render.words[0].word, 0)
}
function late(candidate: any, callback: () => void) {
  const owner = candidate.sectors,
    prepare = owner.prepare
  let calls = 0
  // The real SectorPlacement receipt still performs every physical validation,
  // apply and undo. This local observer can only fail after its real postcheck.
  Object.defineProperty(owner, 'prepare', {
    configurable: true,
    value: () => {
      const actual = Reflect.apply(prepare, owner, []) as any
      return {
        apply: () => actual.apply(),
        rollback: () => actual.rollback(),
        preflight: (after: boolean) => {
          actual.preflight(after)
          if (after && calls++ === 0) callback()
        },
      }
    },
  })
  return () => calls
}

test(
  'Source healing idle checkpoint preserves genuine independent clocks in retained and fresh Server owners',
  options,
  async () => {
    // Do not retain the first Server, Map, metadata, host closure or registry in
    // the scope which boots the fresh World. Only detached checkpoint DTOs leave.
    async function firstWorld() {
      const server = create()
      try {
        await load(server)
        await frames(server, [250, 1, 3])
        pause(server)
        const saved = image(server)
        idle(saved)
        assert.equal(saved.scripts.engine.clockMs > 0, true)
        resume(server)
        await frames(server, [250, 250])
        pause(server)
        assert.equal(image(server).scripts.engine.clockMs > saved.scripts.engine.clockMs, true)
        restore(server, saved)
        await immediate()
        assert.deepEqual(logical(image(server)), logical(saved))
        resume(server)
        await frames(server, [1, 3, 250])
        pause(server)
        idle(image(server))
        return saved
      } finally {
        await stop(server)
      }
    }
    const saved = await firstWorld()
    await immediate()
    const fresh = create()
    try {
      await load(fresh)
      pause(fresh)
      restore(fresh, saved)
      await immediate()
      assert.deepEqual(logical(image(fresh)), logical(saved))
      resume(fresh)
      await frames(fresh, [1, 3, 250])
      pause(fresh)
      idle(image(fresh))
    } finally {
      await stop(fresh)
    }
  },
)

test(
  'Source healing idle checkpoint rejects malformed idle images before mutation and permits the genuine retry',
  options,
  async () => {
    const server = create()
    try {
      await load(server)
      await frames(server, [250])
      pause(server)
      const saved = image(server),
        before = logical(saved),
        mutations: [string, (saved: any) => void][] = [
          [
            'missing profile',
            s => {
              s.originalNpcHealing = null
            },
          ],
          [
            'extra field',
            s => {
              s.originalNpcHealing.extra = 1
            },
          ],
          [
            'wrong profile',
            s => {
              s.originalNpcHealing.profile = 'foreign'
            },
          ],
          [
            'wrong inner version',
            s => {
              s.originalNpcHealing.version = 99
            },
          ],
          [
            'foreign animation content',
            s => {
              s.originalNpcHealing.queue.contentIdentity = '0'.repeat(64)
            },
          ],
          [
            'non-standing action',
            s => {
              s.originalNpcHealing.queue.currentAid = 0xd0102310
            },
          ],
          [
            'orphan in-flight event',
            s => {
              s.originalNpcHealing.queue.scheduler.phase = 'pumping'
              s.originalNpcHealing.queue.scheduler.inFlight = {
                eventId: 0,
                slot: 0,
                generation: 1,
                allocationSerial: 0,
                dueNative: 0,
              }
            },
          ],
          [
            'nonempty native slots',
            s => {
              s.originalNpcHealing.queue.scheduler.cells.push({})
            },
          ],
          [
            'nonempty native event',
            s => {
              s.originalNpcHealing.queue.scheduler.main.push({})
            },
          ],
          [
            'invalid native remainder',
            s => {
              s.originalNpcHealing.queue.scheduler.pumpRemainder = 5
            },
          ],
          [
            'foreign Source kit',
            s => {
              s.originalNpcHealing.uses.kits.push({ sourcePath: 'foreign-kit', usageCountRemaining: 9 })
            },
          ],
          [
            'render word is not an AID',
            s => {
              s.originalNpcHealing.render.words[0].word = s.originalNpcHealing.queue.currentAid
            },
          ],
          [
            'unsupported render bit',
            s => {
              s.originalNpcHealing.render.words[0].word = 0x08000000
            },
          ],
        ]
      for (const [label, mutate] of mutations) {
        const bad = structuredClone(saved)
        mutate(bad)
        assert.throws(
          () => server.validateCheckpoint(bad),
          error => (error as { code?: unknown }).code === 'CHECKPOINT_INVALID',
          label,
        )
        await immediate()
        assert.deepEqual(logical(image(server)), before, label)
        healthy(server)
      }
      restore(server, saved)
      assert.deepEqual(logical(image(server)), before)
      resume(server)
      await frames(server, [250])
      pause(server)
      idle(image(server))
    } finally {
      await stop(server)
    }
  },
)

test(
  'Source healing checkpoint discards unstarted and rewinds started genuine owners after early and late restore faults',
  options,
  async () => {
    const server = create()
    try {
      await load(server)
      await frames(server, [250])
      pause(server)
      const saved = image(server)
      resume(server)
      await frames(server, [250, 250])
      pause(server)
      const before = logical(image(server)),
        registry = server.world.entityManager.entities,
        epoch = server.scriptEpoch
      assert.equal(before.scripts.engine.clockMs > saved.scripts.engine.clockMs, true)
      const early = server.validateCheckpoint(structuredClone(saved)),
        real = early.resources
      early.resources = {
        ...real,
        apply: () => {
          real.apply()
          throw new Error('owned early restore observer')
        },
      }
      assert.throws(
        () => server.applyCheckpoint(early),
        error => (error as { code?: unknown }).code === 'CHECKPOINT_INVALID',
      )
      await immediate()
      healthy(server)
      assert.equal(server.scriptEpoch, epoch)
      assert.equal(server.world.entityManager.entities === registry, true)
      assert.deepEqual(logical(image(server)), before)
      const after = server.validateCheckpoint(structuredClone(saved)),
        calls = late(after, () => {
          throw undefined
        })
      let threw = false,
        code: unknown
      try {
        server.applyCheckpoint(after)
      } catch (error) {
        threw = true
        code = (error as { code?: unknown }).code
      }
      await immediate()
      assert.equal(threw, true)
      assert.equal(code, 'CHECKPOINT_INVALID')
      assert.equal(calls() > 0, true)
      healthy(server)
      assert.equal(server.scriptEpoch, epoch)
      assert.equal(server.world.entityManager.entities === registry, true)
      assert.deepEqual(logical(image(server)), before)
      restore(server, saved)
      assert.deepEqual(logical(image(server)), logical(saved))
      resume(server)
      await frames(server, [250])
      pause(server)
      idle(image(server))
    } finally {
      await stop(server)
    }
  },
)

test(
  'Source healing checkpoint Source guard blocks all physical rewind after a genuine late actor flag change',
  options,
  async () => {
    const server = create()
    let actor: any
    try {
      await load(server)
      await frames(server, [250])
      pause(server)
      const saved = image(server)
      resume(server)
      await frames(server, [250, 250])
      pause(server)
      const epoch = server.scriptEpoch
      actor = [...server.world.entityManager.entities.values()].find((entity: any) => entity.sourcePath === ACTOR)
      assert.equal(actor !== undefined, true)
      assert.equal(actor.base.flags.has('Off'), false)
      const candidate = server.validateCheckpoint(structuredClone(saved)),
        calls = late(candidate, () => {
          actor.base.flags.add('Off')
          throw new Error('owned Source flag observer')
        })
      assert.throws(
        () => server.applyCheckpoint(candidate),
        error => (error as { code?: unknown }).code === 'CHECKPOINT_INVALID',
      )
      assert.equal(calls() > 0, true)
      assert.equal(server.worldFault instanceof AggregateError, true)
      // The H undo barrier refuses before Script/Reference/activation rewind.
      assert.equal(server.scriptEpoch, epoch + 1)
      assert.equal(server.scripts.engine.snapshot().clockMs, saved.scripts.engine.clockMs)
      assert.equal(actor.base.flags.has('Off'), true)
      assert.throws(() => server.createCheckpoint())
    } finally {
      if (actor) actor.base.flags.remove('Off')
      await stop(server)
    }
  },
)
