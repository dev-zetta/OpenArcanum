// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/agate/src/server/combat/OriginalAttackMoveTiming'",
          "export {originalLocomotionFrameDurationMs} from './@openarcanum/agate/src/shared/ai/OriginalLocomotion'",
        ].join('\n'),
        resolveDir: root,
        sourcefile: 'owned-original-attack-move-timing.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function timing() {
  const events: unknown[][] = [],
    o = { raw: 17 as number | null, type: 2, spell: 0, body: 2, animation: 1, creature: 0, speed: 11, aid: 705699936 }
  const host: any = {
    guard(body: () => unknown) {
      events.push(['guard'])
      return body()
    },
    clipFramesPerSecond(aid: number) {
      events.push(['clip', aid])
      return o.raw
    },
    artType(aid: number) {
      events.push(['type', aid])
      return o.type
    },
    actorSpellFlags() {
      events.push(['spell'])
      return o.spell
    },
    bodyType(aid: number) {
      events.push(['body', aid])
      return o.body
    },
    animation(aid: number) {
      events.push(['animation', aid])
      return o.animation
    },
    creatureType(aid: number) {
      events.push(['creature', aid])
      return o.creature
    },
    effectiveSpeed() {
      events.push(['speed'])
      return o.speed
    },
    currentAid() {
      events.push(['aid'])
      return o.aid
    },
  }
  return {
    events,
    o,
    host,
    fps: (speed = o.speed) => api.originalAttackMoveFramesPerSecond(host, o.aid, speed),
    interval: () => api.originalAttackMoveFrameInterval(host),
  }
}
function selection() {
  const events: unknown[][] = [],
    o = { concealed: 0, tiers: [3, 3], depth: 1, fatigue: 44 }
  let index = 0
  const host: any = {
    guard(body: () => unknown) {
      events.push(['guard'])
      return body()
    },
    concealed() {
      events.push(['concealed'])
      return o.concealed
    },
    concealmentTier(skill: number) {
      events.push(['tier', skill])
      return o.tiers[Math.min(index++, o.tiers.length - 1)]!
    },
    stackDepth() {
      events.push(['depth'])
      return o.depth
    },
    currentFatigue() {
      events.push(['fatigue'])
      return o.fatigue
    },
    setAnimation(aid: number, animation: number) {
      events.push(['setAnimation', aid, animation])
      return ((aid & ~(31 << 6)) | (animation << 6)) >>> 0
    },
    clearRunRequest() {
      events.push(['clearRun'])
    },
  }
  return {
    events,
    o,
    host,
    run: (requested = true) => api.originalAttackSelectMoveAnimation(host, 0x2a102020, requested),
  }
}
test('native attack movement uses Source17208 speed11 and reads effective speed before current AID and clip', () => {
  const f = timing()
  assert.equal(f.interval(), 40)
  assert.deepEqual(f.events, [
    ['guard'],
    ['speed'],
    ['aid'],
    ['clip', 705699936],
    ['type', 705699936],
    ['spell'],
    ['body', 705699936],
    ['animation', 705699936],
    ['creature', 705699936],
  ])
  const run = timing()
  run.o.animation = 6
  assert.equal(run.fps(), 27)
  assert.equal(run.interval(), 37)
  const capped = timing()
  capped.o.speed = 100
  assert.equal(capped.interval(), 30)
})
test('native attack movement concealment selects Sneak before depth or fatigue and rechecks training for Run', () => {
  const sneak = selection()
  sneak.o.concealed = 1
  sneak.o.tiers = [1]
  assert.deepEqual(sneak.run(), { aid: 0x2a1020e0, effort: 2 })
  assert.deepEqual(sneak.events, [['guard'], ['concealed'], ['tier', 6], ['setAnimation', 0x2a102020, 3]])
  const insufficient = selection()
  insufficient.o.concealed = 1
  insufficient.o.tiers = [2, 2]
  assert.deepEqual(insufficient.run(), { aid: 0x2a102060, effort: 2 })
  assert.equal(
    insufficient.events.some(row => row[0] === 'fatigue'),
    false,
  )
  assert.equal(insufficient.events.filter(row => row[0] === 'tier').length, 2)
  const trained = selection()
  trained.o.concealed = 1
  trained.o.tiers = [2, 3]
  assert.deepEqual(trained.run(), { aid: 0x2a1021a0, effort: 1 })
  assert.deepEqual(trained.events.slice(-3), [['tier', 6], ['fatigue'], ['setAnimation', 0x2a102060, 6]])
})
test('native attack movement clears Run only on reached fatigue failure and preserves unrelated AID fields', () => {
  const tired = selection()
  tired.o.fatigue = 0
  assert.deepEqual(tired.run(), { aid: 0x2a102060, effort: 2 })
  assert.deepEqual(tired.events.slice(-2), [['fatigue'], ['clearRun']])
  const root = selection()
  root.o.depth = 0
  assert.equal(root.run().effort, 2)
  assert.equal(
    root.events.some(row => row[0] === 'fatigue' || row[0] === 'clearRun'),
    false,
  )
  const walk = selection()
  assert.equal(walk.run(false).aid, 0x2a102060)
  assert.equal(
    walk.events.some(row => row[0] === 'fatigue'),
    false,
  )
  const running = selection()
  const result = running.run()
  assert.equal((result.aid & ~(31 << 6)) >>> 0, (0x2a102020 & ~(31 << 6)) >>> 0)
  assert.equal(Object.isFrozen(result), true)
})
test('native attack movement retains raw FPS lookup failure and lazy noncritter or transformed branches', () => {
  const failed = timing()
  failed.o.raw = null
  failed.o.type = 7
  Object.defineProperty(failed.host, 'actorSpellFlags', {
    get() {
      throw Error('unreached spell')
    },
  })
  assert.equal(failed.fps(), 10)
  assert.equal(failed.interval(), 100)
  const raw = timing()
  raw.o.type = 7
  raw.o.raw = 4
  assert.equal(raw.fps(), 4)
  assert.equal(raw.interval(), 250)
  const transformed = timing()
  transformed.o.spell = 0x80000004
  transformed.o.raw = 5
  for (const key of ['bodyType', 'animation', 'creatureType'])
    Object.defineProperty(transformed.host, key, {
      get() {
        throw Error('unreached ' + key)
      },
    })
  assert.equal(transformed.fps(), 5)
  assert.equal(transformed.interval(), 200)
  const noClip = timing()
  noClip.o.raw = null
  assert.equal(noClip.fps(), 25, 'failed lookup still proceeds to native ordinary speed table')
})
test('native attack movement matches the retained ordinary Walk Run table over all approved bodies and speeds', () => {
  for (let body = 0; body <= 4; body++)
    for (let speed = 1; speed <= 100; speed++)
      for (const gait of ['walk', 'run']) {
        const f = timing()
        f.o.body = body
        f.o.speed = speed
        f.o.animation = gait === 'walk' ? 1 : 6
        assert.equal(
          f.interval(),
          api.originalLocomotionFrameDurationMs({ bodyType: body, speed }, gait),
          `body${body} speed${speed} ${gait}`,
        )
      }
  const sneak = timing()
  sneak.o.animation = 3
  assert.equal(sneak.fps(0), 8)
  assert.equal(sneak.fps(8), 14)
  assert.equal(sneak.fps(30), 20)
})
test('native attack movement preserves all native creature20 and21 speed tables and unsupported fallback', () => {
  const tables: Record<number, Record<number, readonly number[]>> = {
    20: {
      1: [7, 15, 23],
      2: [6, 10, 14],
      3: [7, 15, 23],
      4: [8, 14, 20],
      5: [8, 14, 20],
      6: [3, 8, 12],
      7: [8, 14, 20],
      8: [6, 10, 14],
      10: [3, 6, 10],
      13: [8, 12, 16],
    },
    21: {
      1: [8, 13, 18],
      2: [6, 10, 14],
      3: [8, 14, 20],
      4: [7, 11, 15],
      5: [7, 11, 15],
      6: [3, 6, 10],
      7: [9, 13, 17],
      8: [6, 10, 14],
      10: [3, 6, 10],
      13: [6, 10, 14],
    },
  }
  for (const type of [12, 13])
    for (const animation of [20, 21])
      for (const [kind, rates] of Object.entries(tables[animation]!)) {
        const f = timing()
        f.o.type = type
        f.o.animation = animation
        f.o.creature = Number(kind)
        Object.defineProperty(f.host, 'bodyType', {
          get() {
            throw Error('noncritter body must stay lazy')
          },
        })
        for (const [index, speed] of [0, 8, 30].entries())
          assert.equal(f.fps(speed), rates[index], `type${type} anim${animation} kind${kind} speed${speed}`)
      }
  const unknown = timing()
  unknown.o.type = 12
  unknown.o.animation = 20
  unknown.o.creature = 9
  assert.equal(unknown.fps(), 17)
  const stand = timing()
  stand.o.animation = 0
  assert.equal(stand.fps(), 17)
})
test('native attack movement preserves signed IMUL interpolation clamping and successful zero FPS faults', () => {
  const f = timing()
  f.o.body = 0
  assert.equal(f.fps(8), 17)
  assert.equal(f.fps(9), 20)
  assert.equal(f.fps(29), 29)
  assert.equal(f.fps(30), 30)
  assert.equal(f.fps(-1), 5)
  assert.equal(f.fps(-0x80000000), -268435450)
  const zero = timing()
  zero.o.type = 7
  zero.o.raw = 0
  assert.throws(zero.interval, /division by zero/)
  const slow = timing()
  slow.o.type = 7
  slow.o.raw = 1
  assert.equal(slow.interval(), 800)
  const negative = timing()
  negative.o.type = 7
  negative.o.raw = -1
  assert.equal(negative.interval(), 30)
})
test('native attack movement rejects async and accessor services without executing their suppliers', async () => {
  const f = timing()
  let calls = 0
  Object.defineProperty(f.host, 'effectiveSpeed', {
    get() {
      calls++
      return () => 11
    },
  })
  assert.throws(f.interval, /own DATA/)
  assert.equal(calls, 0)
  const pending = timing()
  pending.host.clipFramesPerSecond = () => Promise.reject(Error('rejected clip'))
  assert.throws(pending.interval, /synchronously/)
  const select = selection()
  select.host.clearRunRequest = () => Promise.reject(Error('rejected write'))
  select.o.fatigue = 0
  assert.throws(select.run, /synchronously/)
  const guard = selection()
  guard.host.guard = () => Promise.reject(Error('rejected guard'))
  assert.throws(guard.run, /synchronously/)
  await new Promise<void>(resolve => setImmediate(resolve))
})
