// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcRouteWorld } =
  require('./fixtures/original-npc-route-world.cts') as import('./fixtures/original-npc-route-world.cts').OriginalNpcRouteWorldFixtures
const { addOwnedNativeAttackRules } =
  require('./fixtures/original-native-attack-rules.cts') as import('./fixtures/original-native-attack-rules.cts').OwnedNativeAttackRulesFixtures
const { installOwnedNpcAttackMotionAssets } =
  require('./fixtures/original-npc-attack-motion-art.cts') as import('./fixtures/original-npc-attack-motion-art.cts').OwnedNpcAttackMotionArtFixtures
const { addOwnedPcMotionAssets } =
  require('./fixtures/original-pc-motion-assets.cts') as import('./fixtures/original-pc-motion-assets.cts').OriginalPcMotionAssetFixtures

let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `
      export {createAuthorityServer,readAuthorityServerNativeCombatOwners,readAuthorityServerAttackPlanningServiceCount} from './server/authority/AuthorityServer'
      export {requestAuthorityOriginalSourceAttack,stageAuthorityOriginalAnimationClock,stepAuthorityOriginalAnimationEvent,observeNativeRayInTests} from './server/authority/AuthorityOriginalSpellWorld'
      export {readAuthorityOriginalAttackNativePlanningDiagnostics} from './server/authority/AuthorityOriginalAttackNative'
      export {traceAuthorityOriginalSourceAttackRay} from './server/authority/AuthorityEditorSpellAdmissionWorld'
      export {loadOriginalCalendar} from './server/authority/OriginalCalendar'
      export {loadOriginalCampaignContent} from './server/dialogue/OriginalCampaignContent'
      export {loadOriginalGenerators} from './server/authority/OriginalGenerators'
      export {loadOriginalMerchantInventory} from './server/authority/OriginalMerchantInventoryContent'
      export {loadOriginalInventorySources} from './server/authority/OriginalInventorySources'
      export {loadOriginalInventoryRecipes} from './server/authority/OriginalInventoryRecipeContent'
      export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain'
      export {loadOriginalProjectileBirthContent} from './server/authority/OriginalProjectileBirthContent'
      export * from '@openarcanum/original-formats'
      export * as formats from '@openarcanum/original-formats'
      export {parseArt} from '@openarcanum/original-formats/art/BinaryArt'
      export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'
      export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'
      export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'
      export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'
      export * as social from './server/dialogue/OriginalSocialCatalog'
      `,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
    plugins: [
      {
        name: 'observe-the-actual-native-ray',
        setup(builder) {
          // Observe the real call after it has authenticated and read its inputs.
          // The test bundle keeps the defining methods and receipt minting intact.
          builder.onLoad({ filter: /[/\\]AuthorityOriginalSpellWorld\.ts$/ }, async args => {
            const source = await fs.readFile(args.path, 'utf8')
            const call =
              'return traceAuthorityOriginalSourceAttackRay(admission,{parent:row.actor,target,targetLocation,ground:owners.ground,image},draft)'
            assert.equal(source.split(call).length, 2, 'observe exactly one defining Native ray call')
            const contents =
              source.replace(
                call,
                `
          const input={parent:row.actor,target,targetLocation,ground:owners.ground,image}
          const result=traceAuthorityOriginalSourceAttackRay(admission,input,draft)
          nativeRayTestObserver?.(admission,input,draft,result)
          return result
        `,
              ) +
              `\nlet nativeRayTestObserver: ((...args:any[])=>void)|undefined
          export function observeNativeRayInTests(observer: typeof nativeRayTestObserver){nativeRayTestObserver=observer}\n`
            return { contents, loader: 'ts', resolveDir: path.dirname(args.path) }
          })
        },
      },
    ],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

function addScripts(files: Map<string, Buffer>) {
  const hash = (text: string) => createHash('sha256').update(text).digest('hex')
  const scripts = ['arcanum:1644', 'arcanum:2816', 'owned:native-ray-off-true', 'owned:native-ray-off-false'].map(
    (id, index) => {
      const body = index < 2 ? '' : `ctx.game.toggleOff(ctx.attachee,${index === 2})\n`
      const contents = `const {defineScript,flow}=require('@openarcanum/script-api')\nmodule.exports.default=defineScript({apiVersion:1,id:${JSON.stringify(id)},name:'Owned ray setup',realm:'server',entryPoints:{0(ctx){${body}return flow.runDefault()}}})\n`
      const source = `ray-${index}.ts`,
        compiled = `ray-${index}.cjs`
      files.set(`scripts/${source}`, Buffer.from(contents))
      files.set(`scripts/${compiled}`, Buffer.from(contents))
      return { id, realm: 'server', source, compiled, sourceSha256: hash(contents), sha256: hash(contents) }
    },
  )
  files.set('scripts/manifest.json', Buffer.from(JSON.stringify({ apiVersion: 1, scripts })))
  files.set(
    'rules/ScriptModule.json',
    Buffer.from(JSON.stringify({ format: 'openarcanum-script-module', version: 1, manifest: 'scripts/manifest.json' })),
  )
}

async function fixture(t: import('node:test').TestContext, { portal = false, cover = false } = {}) {
  return createOriginalNpcRouteWorld(t, api, {
    routeObjects: portal,
    routePortalRotation: 2,
    sourceBlitScale: 100,
    nativeRayModule: {
      cover,
      addRules: (files, mapId, terrain) =>
        addOwnedNativeAttackRules(api, files, { mapId, terrain, stockLocation: [84178, 90225] }),
      async start(files, { mapId, attackerId, targetId, pcPrototypeSha256 }) {
        installOwnedNpcAttackMotionAssets(files, { actorPath: attackerId, family: 17092, initialAid: 0x28501820 })
        addOwnedPcMotionAssets(files, pcPrototypeSha256, { combatStand: true })
        addScripts(files)
        const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-owned-attack-ray-'))
        let server: any
        t.after(async () => {
          try {
            await server?.stop()
          } finally {
            await fs.rm(dataPath, { recursive: true, force: true })
          }
        })
        for (const [name, bytes] of files) {
          const file = path.join(dataPath, name)
          await fs.mkdir(path.dirname(file), { recursive: true })
          await fs.writeFile(file, bytes)
        }
        server = api.createAuthorityServer({
          dataPath,
          mapId,
          port: 0,
          tickMs: 1000,
          pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
          nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: attackerId },
        })
        await server.start()
        clearInterval(server.timer)
        server.timer = null
        const world = server.sourceSpellWorld,
          { actor, native } = api.readAuthorityServerNativeCombatOwners(server, world)
        const coverActor = [...server.world.entityManager.entities.values()].find(
          (entity: any) => entity.sourcePath === targetId,
        )
        assert.ok(coverActor)
        return {
          server,
          world,
          native,
          actor,
          coverActor,
          player: server.player,
          engine: server.scripts.engine,
          order: server.sourceGroundOrder,
          references: server.liveReferences,
          admission: server.originalSpellAdmission,
        }
      },
    },
  })
}

type Prepared = import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
type RayObservation = { editor: any; input: any; draft: Draft; value: any }
type RayOptions = {
  beforeStep?(draft: Draft): void
  afterRay?(observation: RayObservation): void
  afterStep?(draft: Draft): void
}

const clearRay = { cost: 0, blocker: null, blockerType: null }
function commit(work: Prepared) {
  work.commit()
  work.flushEffects()
  assert.deepEqual(work.publicationErrors, [])
}
function unchanged(f: any) {
  return {
    rng: f.engine.snapshot().rng,
    clock: f.engine.clockMs,
    poses: [f.player, f.actor, f.coverActor].map(actor => [
      actor.base.location.x,
      actor.base.location.y,
      actor.base.offset.x,
      actor.base.offset.y,
      actor.visual.classes.current.rawId,
    ]),
    resources: f.server.resources.snapshot(),
    social: f.server.originalSocial.snapshot(),
  }
}
function clean(f: any) {
  const native = api.readAuthorityOriginalAttackNativePlanningDiagnostics(f.native),
    editor = f.admission.diagnostics()
  assert.equal(f.server.worldFault, null)
  assert.equal(f.engine.failure, null)
  assert.equal(native.open, 0)
  assert.equal(native.captured, native.released)
  assert.equal(api.readAuthorityServerAttackPlanningServiceCount(f.server), 0)
  assert.equal(editor.activeQueries, 0)
  assert.equal(editor.queriesCreated, editor.queriesCleaned)
  assert.equal(editor.sectorPins, 0)
}
function prepareStep(f: any, { beforeStep, afterRay, afterStep }: RayOptions = {}) {
  const { scheduler } = f.world.sourceAttackExecutionView(f.native)
  const elapsed = scheduler.main[0]
    ? Math.min(250, Math.max(5, Math.ceil((scheduler.main[0].dueNative - scheduler.clockNative) / 8)))
    : 5
  let observed: RayObservation | undefined
  api.observeNativeRayInTests((editor: any, input: any, draft: Draft, value: any) => {
    assert.equal(observed, undefined, 'one ordered ray per continuation')
    observed = { editor, input, draft, value }
    afterRay?.(observed)
  })
  try {
    const work: Prepared = f.engine.prepareHostDraft((draft: Draft) => {
      beforeStep?.(draft)
      if (scheduler.phase === 'idle') api.stageAuthorityOriginalAnimationClock(f.world, elapsed, false, draft)
      assert.ok(api.stepAuthorityOriginalAnimationEvent(f.world, draft), 'actual due Native event')
      afterStep?.(draft)
    })
    return { work, observed }
  } finally {
    api.observeNativeRayInTests(undefined)
  }
}
async function reachRay(f: any) {
  commit(
    f.engine.prepareHostDraft((draft: Draft) => {
      assert.equal(api.requestAuthorityOriginalSourceAttack(f.world, f.native, f.player, 0, draft), 1)
    }),
  )
  for (let step = 0; step < 12; step++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    const { scheduler } = f.world.sourceAttackExecutionView(f.native)
    if (
      scheduler.phase === 'pumping' &&
      !scheduler.inFlight &&
      (!scheduler.main[0] || scheduler.main[0].dueNative > scheduler.clockNative)
    ) {
      f.world.drainAnimationScheduler()
      continue
    }
    const { work, observed } = prepareStep(f)
    if (observed) {
      work.rollback()
      clean(f)
      return (options?: RayOptions) => {
        const next = prepareStep(f, options)
        if (!next.observed) next.work.rollback()
        assert.ok(next.observed, 'native retry reaches the ordered Source ray')
        return { work: next.work, observation: next.observed }
      }
    }
    commit(work)
  }
  assert.fail('the real Native scheduler did not reach an ordered attack ray')
}

test('genuine ordered Source attack ray joins actual Ground and PC target without committing resources or RNG', async t => {
  const f = await fixture(t)
  const prepareRay = await reachRay(f),
    before = unchanged(f),
    ground = JSON.stringify(f.order.snapshot()),
    epoch = f.order.queryRevision()
  const { work, observation } = prepareRay()
  assert.equal(observation.input.parent === f.actor, true)
  assert.equal(observation.input.target === f.player, true)
  assert.equal(observation.input.ground === f.order, true)
  assert.equal(observation.editor === f.admission, true)
  assert.deepEqual(observation.value, clearRay)
  commit(work)
  assert.deepEqual(unchanged(f), before)
  assert.equal(JSON.stringify(f.order.snapshot()), ground)
  assert.equal(f.order.queryRevision(), epoch)
  assert.throws(
    () => api.traceAuthorityOriginalSourceAttackRay(observation.editor, observation.input, observation.draft),
    /draft|transaction/i,
  )
  clean(f)
})

test('genuine ordered Source attack ray returns real closed Portal and ignores Ground shadows while refusing forged roles', async t => {
  const f = await fixture(t, { portal: true }),
    portal = [...f.server.world.entityManager.entities.values()].find(
      (actor: any) => actor.base.type === 'Portal',
    ) as any
  assert.ok(portal)
  assert.equal(portal.portalOpen, false)
  const expected = f.references.handleFor(portal)
  assert.ok(expected)
  const prepareRay = await reachRay(f)
  const prior = Object.getOwnPropertyDescriptor(f.order, 'queryLoadedRows')
  let shadow = 0
  try {
    Object.defineProperty(f.order, 'queryLoadedRows', {
      configurable: true,
      value() {
        shadow++
        return []
      },
    })
    const { work, observation } = prepareRay()
    assert.deepEqual(observation.value, { cost: 0, blocker: expected, blockerType: 1 })
    work.rollback()
  } finally {
    if (prior) Object.defineProperty(f.order, 'queryLoadedRows', prior)
    else Reflect.deleteProperty(f.order, 'queryLoadedRows')
  }
  assert.equal(shadow, 0, 'the Native image uses the defining Ground implementation')
  let touches = 0
  const proxy = new Proxy(f.order, {
    get() {
      touches++
      throw Error('forged Ground getter')
    },
    getPrototypeOf() {
      touches++
      throw Error('forged Ground prototype')
    },
  })
  const reject = (changes: object, message: RegExp) => {
    assert.throws(
      () =>
        prepareRay({
          afterRay({ editor, input, draft }) {
            api.traceAuthorityOriginalSourceAttackRay(editor, { ...input, ...changes }, draft)
          },
        }),
      error => containsFailure(error, message),
    )
    clean(f)
  }
  for (const ground of [{}, Object.create(Object.getPrototypeOf(f.order)), proxy])
    reject({ ground }, /foreign or disposed Native ray image tuple/i)
  assert.equal(touches, 0)
  reject(
    { targetLocation: { low: f.player.base.location.y + 1, high: f.player.base.location.x } },
    /captured native target LOCATION/i,
  )
  reject(
    { target: f.coverActor, targetLocation: { low: f.coverActor.base.location.y, high: f.coverActor.base.location.x } },
    /selected source\/target tuple/i,
  )
  const retry = prepareRay()
  assert.deepEqual(retry.observation.value, { cost: 0, blocker: expected, blockerType: 1 })
  commit(retry.work)
  clean(f)
})

function containsFailure(error: unknown, expected: Error | RegExp): boolean {
  const queue = [error]
  for (let index = 0; index < queue.length && index < 16; index++) {
    const item = queue[index]
    if (item === expected) return true
    if (!(item instanceof Error)) continue
    if (expected instanceof RegExp && expected.test(item.message)) return true
    if (item.cause) queue.push(item.cause)
    if (item instanceof AggregateError) queue.push(...item.errors.slice(0, 8))
  }
  return false
}
test('genuine ordered Source attack ray rejects changed Ground epoch and late participant faults before an honest retry', async t => {
  const f = await fixture(t),
    prepareRay = await reachRay(f),
    before = unchanged(f),
    ground = JSON.stringify(f.order.snapshot()),
    epoch = f.order.queryRevision()
  const attackBefore = f.world.sourceAttackExecutionView(f.native)
  const checkRewind = () => {
    assert.deepEqual(unchanged(f), before)
    assert.equal(JSON.stringify(f.order.snapshot()), ground)
    assert.deepEqual(f.world.sourceAttackExecutionView(f.native), attackBefore)
    clean(f)
  }
  const handle = f.references.handleFor(f.actor)
  assert.ok(handle)
  let planned: number | undefined
  const pending = prepareRay({
    beforeStep(draft) {
      planned = draft.random(1, 100)
    },
  })
  assert.deepEqual(pending.observation.value, clearRay)
  // A real journal changes the query revision with the same facts and poses.
  const token = {},
    row = f.order.read(handle)
  f.order.stage(token, { kind: 'facts', handle, facts: row.facts })
  const changed = f.order.prepare(token)
  let applied = false
  try {
    changed.preflightApply()
    changed.apply()
    applied = true
    assert.notEqual(f.order.queryRevision(), epoch)
    assert.throws(
      () => pending.work.commit(),
      error => containsFailure(error, /ground|prefix/i),
    )
  } finally {
    if (applied) {
      changed.preflightRollback()
      changed.rollback()
    }
    changed.discard()
  }
  checkRewind()
  const marker = Error('late Native ray participant fault before World installation')
  const faulty = prepareRay({
    beforeStep(draft) {
      assert.equal(draft.random(1, 100), planned)
    },
    afterStep(draft) {
      draft.enlist({
        apply() {
          throw marker
        },
        rollback() {},
      })
    },
  })
  assert.deepEqual(faulty.observation.value, clearRay)
  assert.throws(
    () => faulty.work.commit(),
    error => error === marker,
  )
  checkRewind()

  // The host finalizer runs after draft participants. Fail after its genuine
  // Payload and scheduler receipts install to exercise the other undo prefix.
  const host = f.engine.host,
    finalize = host.prepareFinalizedWorld
  const installedFault = Error('late Native ray participant fault after World installation')
  let installed = false
  host.prepareFinalizedWorld = function (...args: any[]) {
    const world = Reflect.apply(
      finalize,
      this,
      args,
    ) as import('../dist-types/shared/scripting/ScriptApi').PreparedScriptParticipant
    assert.ok(world, 'a real Native scheduler step prepares a World commit')
    return {
      ...world,
      apply() {
        world.apply()
        installed = true
        throw installedFault
      },
    }
  }
  try {
    const applied = prepareRay({
      beforeStep(draft) {
        assert.equal(draft.random(1, 100), planned)
      },
    })
    assert.deepEqual(applied.observation.value, clearRay)
    assert.throws(
      () => applied.work.commit(),
      error => error === installedFault,
    )
  } finally {
    host.prepareFinalizedWorld = finalize
  }
  assert.equal(installed, true)
  checkRewind()
  const retry = prepareRay()
  assert.deepEqual(retry.observation.value, clearRay)
  commit(retry.work)
  assert.deepEqual(unchanged(f), before)
  clean(f)
})

test('genuine ordered Source attack ray retains native Off NPC cover enabled by committed Script Off false', async t => {
  const f = await fixture(t, { cover: true }),
    subject = f.coverActor,
    prepareRay = await reachRay(f)
  assert.deepEqual([f.actor.base.location.x, subject.base.location.x, f.player.base.location.x], [84172, 84164, 84163])
  assert.equal(subject.base.flags.has('Off'), true, 'Off is part of the authored MOB before admission')
  const invoke = (draft: Draft, off: boolean) =>
    draft.invoke({
      scriptId: `owned:native-ray-off-${off}`,
      attacheeId: subject.sourcePath,
      triggererId: '0',
      playerId: '0',
    })
  const toggle = (off: boolean) => commit(f.engine.prepareDraft((draft: Draft) => invoke(draft, off)))
  const checkCost = (cost: number) => {
    const next = prepareRay()
    assert.deepEqual(next.observation.value, { ...clearRay, cost })
    next.work.rollback()
    clean(f)
  }
  checkCost(0)
  toggle(false)
  assert.equal(subject.base.flags.has('Off'), true)
  assert.equal(subject.scriptOff, false)
  checkCost(20)
  toggle(true)
  assert.equal(subject.scriptOff, true)
  checkCost(0)
  toggle(false)
  const before = unchanged(f)
  assert.throws(
    () =>
      prepareRay({
        beforeStep(draft) {
          draft.random(1, 100)
          invoke(draft, true)
        },
      }),
    error => containsFailure(error, /uninstalled|staged Off|candidate Off/i),
  )
  assert.equal(subject.scriptOff, false)
  assert.deepEqual(unchanged(f), before)
  clean(f)
  checkCost(20)
})

export type {}
