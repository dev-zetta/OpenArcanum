// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'), Module = require('node:module') as typeof import('node:module')
let runtime
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const result = await build({ stdin: { contents: [
    "export {snapshotNpcs} from './client/ClientNpcTypes'",
    "export {default as ClientEngine} from './client/ClientEngine'",
    "export {default as Location} from './shared/Location'",
    "export {default as Flags} from './shared/Flags'",
    "export {default as Projector} from './client/isometric/Projector'",
  ].join('\n'), resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'npc-movement-mode.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename); runtime = compiled.exports
})
const ID = 'Owned/Sector/0/0/Npc/runner.json'
const pose = (mode: 'walk' | 'run' | null = 'walk') => ({ id: ID, location: [2, 2],
  movement: mode ? { from: [2, 2], to: [3, 2], elapsedMs: 20, durationMs: 100, mode } : null, sourcePose: null })
const deferred = () => { let resolve!: () => void, reject!: (error: Error) => void; const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
function fixture() {
  const calls: string[] = [], errors: Error[] = [], positions: number[][] = [], stopped: boolean[] = [], frames: number[] = [], updates: number[] = []
  const client = Object.create(runtime.ClientEngine.prototype), map = { getTile: () => ({ outdoor: true }), moveEntity() {} }
  const sprite = { iso: { visible: true, renderable: true, eventMode: 'static', parent: { kept: true } }, loading: false, stage: 'SouthEast', frame: 0,
    meta: {}, totalFrames: 10, textureCache: { retained: true }, setPosition(x: number, y: number) { positions.push([x, y]) },
    setFrame(frame: number) { this.frame = frame; frames.push(frame) }, update(elapsed: number) { updates.push(elapsed) },
    async change(visual) { calls.push(visual.animation); this.stage = visual.stage } }
  const entity = { id: 'owned-runner', sourcePath: ID, map, base: { type: 'Npc', location: new runtime.Location([2, 2]), offset: { x: 0, y: 0 }, flags: new runtime.Flags() },
    visual: { classes: { current: { animation: 'Stand', stage: 'SouthEast', sprite } } }, prototype: { retained: true } }
  client.gameEngine = { events: new EventEmitter() }; client.options = {}; client.ready = true; client.stopped = false
  client.map = map; client.mapGeneration = 0; client.npcVisualEpoch = 0; client.authorityReceivedAt = performance.now()
  client.authorityState = { pause: { paused: false } }; client.scene = { roofLayer: { isCovered: () => false }, stop() { stopped.push(true) } }
  for (const field of ['npcPoses', 'npcEntities', 'npcDirections', 'npcSpriteLoads', 'scriptSpriteLoads']) client[field] = new Map()
  client.onRuntimeError = error => { errors.push(error) }
  const apply = (mode: 'walk' | 'run' | null) => client.applyNpcPoses(runtime.snapshotNpcs([pose(mode)]), new Map([[ID, entity]]))
  return { client, entity, sprite, apply, calls, errors, positions, stopped, frames, updates }
}

test('NPC movement requires an explicit walk/run mode and preserves copied authoritative timing', () => {
  const raw = pose('run'), [value] = runtime.snapshotNpcs([raw])
  raw.movement.mode = 'walk'; raw.movement.to[0] = 9; raw.movement.durationMs = 999
  assert.equal(value.movement.mode, 'run'); assert.equal(value.movement.durationMs, 100); assert.deepEqual(value.movement.to, [3, 2])
  assert.equal(runtime.snapshotNpcs([pose(null)])[0].movement, null)
  for (const mode of [undefined, null, 'Run', 'sprint', 6, true]) {
    const bad: any = pose('walk'); if (mode === undefined) delete bad.movement.mode; else bad.movement.mode = mode
    assert.throws(() => runtime.snapshotNpcs([bad]), /NPC movement/)
  }
  const privateMode: any = pose(); privateMode.movement.intent = 'catch-leader'
  assert.throws(() => runtime.snapshotNpcs([privateMode]), /NPC movement/)
})

test('server walk/run/idle modes choose their clips on one cached sprite without predicting duration or occupancy', async () => {
  const f = fixture(), cached = f.sprite, texture = f.sprite.textureCache, prototype = f.entity.prototype
  f.apply('walk'); await f.client.npcVisualReady; assert.equal(f.entity.visual.classes.current.animation, 'Walk')
  f.apply('run'); await f.client.npcVisualReady; assert.equal(f.entity.visual.classes.current.animation, 'Run')
  f.apply('walk'); await f.client.npcVisualReady
  f.apply(null); await f.client.npcVisualReady
  assert.deepEqual(f.calls, ['Walk', 'Run', 'Walk', 'Stand'])
  assert.equal(f.entity.visual.classes.current.sprite, cached); assert.equal(f.sprite.textureCache, texture); assert.equal(f.entity.prototype, prototype)
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [2, 2]); assert.deepEqual(f.errors, [])
})

test('a newer mode supersedes a pending clip load and the original promise reconciles the latest gait', async () => {
  const f = fixture(), gate = deferred()
  f.sprite.change = async visual => { f.calls.push(visual.animation); if (visual.animation === 'Walk') await gate.promise }
  f.apply('walk'); f.apply('run'); assert.deepEqual(f.calls, ['Walk'])
  gate.resolve(); await f.client.npcVisualReady
  assert.deepEqual(f.calls, ['Walk', 'Run']); assert.equal(f.entity.visual.classes.current.animation, 'Run')
  assert.equal(f.client.npcSpriteLoads.size, 0); assert.deepEqual(f.errors, [])
})

test('a restored presentation epoch discards an old gait and waits for its replacement cached clip', async () => {
  const f = fixture(), gate = deferred()
  f.sprite.change = async visual => { f.calls.push(visual.animation); if (visual.animation === 'Walk') await gate.promise }
  f.apply('walk'); f.client.npcVisualEpoch++; f.apply('run')
  gate.resolve(); await f.client.npcVisualReady
  assert.deepEqual(f.calls, ['Walk', 'Run']); assert.equal(f.entity.visual.classes.current.animation, 'Run')
  assert.equal(f.client.npcSpriteLoads.size, 0); assert.deepEqual(f.errors, [])
})

test('teardown suppresses late clip failures and never queues a stale replacement mode', async () => {
  const f = fixture(), gate = deferred()
  f.sprite.change = async visual => { f.calls.push(visual.animation); await gate.promise }
  f.apply('walk'); const pending = f.client.npcVisualReady
  f.apply('run'); f.client.stop(); gate.reject(new Error('Owned obsolete clip load'))
  await pending
  assert.deepEqual(f.calls, ['Walk']); assert.equal(f.client.npcSpriteLoads.size, 0); assert.equal(f.client.npcEntities.size, 0)
  assert.equal(Object.hasOwn(f.entity, 'authoritativeNpc'), false); assert.equal(f.entity.visual.classes.current.sprite, f.sprite)
  assert.deepEqual(f.errors, []); assert.deepEqual(f.stopped, [true])
})

test('life and combat poses retain priority over movement gait', () => {
  const { client } = fixture()
  assert.equal(client.combatAnimation({ life: 'dead', pose: 'Death' }, true, 'run'), 'Death')
  assert.equal(client.combatAnimation({ life: 'unconscious', pose: 'Unconscious' }, true, 'run'), 'Unconscious')
  assert.equal(client.combatAnimation({ life: 'conscious', pose: 'Hit' }, true, 'run'), 'Hit')
  assert.equal(client.combatAnimation({ life: 'conscious', pose: 'Stand' }, true, 'run'), 'Run')
  assert.equal(client.combatAnimation(undefined, false, 'run'), 'Stand')
})

const sourcePose = () => ({ screenOffset: [23, -12], direction: 1, animation: { mode: 'run', frame: 7, frameDurationMs: 43, elapsedFrameMs: 12 } })
test('source poses are mandatory nullable data with copied offsets and bounded exact frame timing', () => {
  const raw: any = { ...pose(null), sourcePose: sourcePose() }, [row] = runtime.snapshotNpcs([raw])
  raw.sourcePose.screenOffset[0] = 99; raw.sourcePose.animation.frame = 1
  assert.deepEqual(row.sourcePose.screenOffset, [23, -12]); assert.equal(row.sourcePose.animation.frame, 7)
  for (const corrupt of [value => { delete value.sourcePose }, value => { value.sourcePose.direction = 8 },
    value => { value.sourcePose.screenOffset[0] = 1.5 }, value => { value.sourcePose.animation.frame = 32 },
    value => { value.sourcePose.animation.frameDurationMs = 29 }, value => { value.sourcePose.animation.elapsedFrameMs = 43 },
    value => { value.sourcePose.animation.mode = 'sprint' }, value => { value.sourcePose.route = [] },
    value => { value.movement = pose('run').movement }]) {
    const bad: any = { ...pose(null), sourcePose: sourcePose() }; corrupt(bad)
    assert.throws(() => runtime.snapshotNpcs([bad]), /NPC pose|NPC source|conflicting movement/)
  }
})

test('announced source frame and screen offset stay coupled without base offset duplication or local extrapolation', async () => {
  const f = fixture(); f.entity.base.offset = { x: 12, y: -3 }; (f.sprite.iso as any).offset = { x: 12, y: -3 }
  const row: any = { ...pose(null), sourcePose: sourcePose() }
  f.client.applyNpcPoses(runtime.snapshotNpcs([row]), new Map([[ID, f.entity]])); await f.client.npcVisualReady
  assert.equal(f.entity.visual.classes.current.animation, 'Run'); assert.equal(f.entity.visual.classes.current.stage, 'NorthEast'); assert.equal(f.sprite.frame, 7)
  const projector = new runtime.Projector({ width: 0, height: 0 }, 0), [x, y] = f.positions.at(-1)
  const screen = projector.project({ x, y, z: 0 }, (f.sprite.iso as any).offset)
  assert.equal(screen.x, 23); assert.equal(screen.y, 68, 'tile center80 plus announced sourceY-12')
  f.client.authorityReceivedAt -= 100000; f.client.updateNpcPresentation(100000)
  assert.equal(f.sprite.frame, 7); assert.deepEqual(f.updates, []); assert.deepEqual(f.positions.at(-1), [x, y])
  f.client.authorityState.pause.paused = true; f.client.updateNpcPresentation(100000)
  assert.equal(f.sprite.frame, 7); assert.deepEqual(f.positions.at(-1), [x, y])
  row.sourcePose.animation = null; row.sourcePose.direction = 7
  f.client.applyNpcPoses(runtime.snapshotNpcs([row]), new Map([[ID, f.entity]])); await f.client.npcVisualReady
  assert.equal(f.entity.visual.classes.current.animation, 'Stand'); assert.equal(f.entity.visual.classes.current.stage, 'NorthWest')
  assert.equal(f.sprite.frame, 0); assert.deepEqual(f.positions.at(-1), [x, y]); assert.deepEqual(f.errors, [])
})

test('a late source Run clip resolves into the newest Walk frame and direction on the same sprite', async () => {
  const f = fixture(), gate = deferred()
  f.sprite.change = async visual => { f.calls.push(visual.animation); if (visual.animation === 'Run') await gate.promise }
  const first: any = { ...pose(null), sourcePose: sourcePose() }, second = structuredClone(first)
  f.client.applyNpcPoses(runtime.snapshotNpcs([first]), new Map([[ID, f.entity]]))
  second.sourcePose.direction = 0; second.sourcePose.animation = { mode: 'walk', frame: 8, frameDurationMs: 47, elapsedFrameMs: 0 }
  f.client.applyNpcPoses(runtime.snapshotNpcs([second]), new Map([[ID, f.entity]])); gate.resolve(); await f.client.npcVisualReady
  assert.deepEqual(f.calls, ['Run', 'Walk']); assert.equal(f.sprite.frame, 8); assert.equal(f.entity.visual.classes.current.stage, 'North')
  assert.equal(f.entity.visual.classes.current.sprite, f.sprite); assert.deepEqual(f.errors, [])
})
