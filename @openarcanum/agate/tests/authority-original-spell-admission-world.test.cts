// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Manager/source-history/loaded-list/Resources/ScriptEngine boundaries.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const fixtures =
  require('./fixtures/original-spell-admission-world.cts') as import('./fixtures/original-spell-admission-world.cts').OriginalSpellAdmissionWorldFixtures
let api: any
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
    export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld';
    export {default as SelfAdmissionWorld} from './server/authority/AuthorityOriginalSelfSpellAdmissionWorld';
    export {default as Doors,readOriginalPortalAdmissionState} from './server/authority/DoorInteractions';
    export {default as Scripts,readAuthorityScriptsBindingMap} from './server/authority/AuthorityScripts';
    export {default as Resources} from './server/authority/AuthorityResources';
    export {default as Progression} from './server/authority/CharacterProgression';
    export {parseCombatRules} from './shared/combat/Combat';
    export {defineScript,flow} from './shared/scripting/ScriptApi';
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spell-admission-world.ts',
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
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const AT = Object.freeze({ low: 258, high: 131 }),
  ZERO = Object.freeze({ low: 0, high: 0 })
const at = (entity: any) => ({ low: entity.base.location.y, high: entity.base.location.x })
const step = { location: AT, rotation: 1, flags: 0xc }
async function fixture(t: import('node:test').TestContext, settings: any = {}) {
  const f = await fixtures.originalSpellAdmissionWorld(api, settings)
  t.after(() => f.close())
  return f
}
const clean = (adapter: any) => {
  const d = adapter.diagnostics()
  assert.equal(d.activeQueries, 0)
  assert.equal(d.sectorPins, 0)
  assert.equal(d.queriesCreated, d.queriesCleaned)
}
function selfOwner(f: any) {
  return new api.SelfAdmissionWorld({
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    references: f.references,
    resources: f.resources,
  })
}

test('real owned Wall allocations block with native handles and every acquired query is cleaned', async t => {
  const f = await fixture(t),
    result = f.adapter.traversal(step),
    handle = f.references.handleFor(f.obstacle)
  assert.equal(result.blockerType, 0)
  assert.equal(result.cost, 0)
  assert.deepEqual(result.blocker, handle)
  assert.equal(result.blocker === f.obstacle, false)
  assert.deepEqual(Object.keys(result.blocker), ['low', 'high'])
  clean(f.adapter)
})
test('executable Wall uses current Spell flags while Passwalled still reaches projectile cover', async t => {
  const f = await fixture(t, { baseFlags: ['ShootThrough'] })
  assert.equal(f.adapter.traversal(step).blockerType, 0)
  f.obstacle.spell.flags.add('Passwalled')
  const passed = f.adapter.traversal(step)
  assert.equal(passed.blocker, null)
  assert.equal(passed.cost, 50)
  f.obstacle.base.flags.add('SeeThrough')
  assert.equal(f.adapter.traversal(step).cost, 0)
  clean(f.adapter)
})
test('NoBlock cannot manufacture Passwall and current artwork piece/rotation select actual wall branches', async t => {
  const f = await fixture(t, { baseFlags: ['NoBlock'], aid: 0x10000000 | (10 << 14) })
  assert.equal(f.adapter.traversal(step).blocker, null, 'selected window has no diagonal obstruction')
  const orthogonal = f.adapter.traversal({ ...step, originalRotation: 0 })
  assert.equal(orthogonal.blockerType, 0)
  clean(f.adapter)
})
test('genuine current Portal owner, rather than raw frame or a shadowed accessor, controls traversal', async t => {
  const f = await fixture(t, { obstacle: 'Portal' })
  assert.equal(f.adapter.traversal(step).blockerType, 1)
  assert.deepEqual(api.readOriginalPortalAdmissionState(f.doors, f.obstacle), { rawId: 0x30000400, open: false })
  f.doors.sourcePortal = () => {
    throw Error('shadowed public source reader executed')
  }
  f.doors.applyCheckpoint(new Map([[f.obstacle.sourcePath, true]]))
  assert.equal(f.adapter.traversal(step).blocker, null)
  assert.equal(f.obstacle.visual.getCurrent().rawId, 0x30000400, 'immutable source AID remains frame0')
  assert.equal(api.readOriginalPortalAdmissionState(f.doors, f.obstacle).open, true)
  clean(f.adapter)
})
test('Portal capability rejects forged owners and revoked token/current-state joins', async t => {
  const f = await fixture(t, { obstacle: 'Portal' }),
    fake = Object.assign(Object.create(api.Doors.prototype), {
      sourcePortal() {
        return { open: true }
      },
    })
  assert.throws(() => api.readOriginalPortalAdmissionState(fake, f.obstacle), /Genuine original door owner/)
  const state = f.doors.states.get(f.obstacle.sourcePath),
    token = f.doors.sourceTokens.get(state),
    read = token.read
  token.read = () => ({ rawId: 0x30000400, open: true })
  assert.equal(api.readOriginalPortalAdmissionState(f.doors, f.obstacle), null)
  assert.throws(() => f.adapter.traversal(step), /genuine current source-door/)
  clean(f.adapter)
  token.read = read
  f.obstacle.portalOpen = true
  assert.equal(api.readOriginalPortalAdmissionState(f.doors, f.obstacle), null)
})
test('canonical resource life controls living critter cover without mutating immutable health seeds', async t => {
  const f = await fixture(t, { obstacle: 'Npc', obstacleLocation: [131, 257] }),
    seed = f.obstacle.base.health.damage
  assert.equal(f.adapter.traversal(step).blockerType, 16)
  const candidate = f.resources.beginOwnedTransition()
  f.resources.ownedActor(candidate, f.obstacle.sourcePath).healthDamage = 100
  const write = f.resources.prepareOwnedTransition(candidate)
  write.preflightApply()
  write.apply()
  write.publish()
  write.discard()
  assert.equal(f.obstacle.combatLife, 'dead')
  assert.equal(f.obstacle.base.health.damage, seed)
  assert.equal(f.adapter.traversal(step).blocker, null)
  clean(f.adapter)
})
test('range reads actual target LOCATION and real nonself ray uses frozen geometry and loaded queries', async t => {
  const f = await fixture(t, { obstacle: 'none' })
  assert.equal(
    f.adapter.rangeAllows({ from: at(f.player), target: f.target, targetLocation: { low: 999, high: 999 }, range: 1 }),
    true,
  )
  assert.equal(f.adapter.rangeAllows({ from: at(f.player), target: f.target, targetLocation: ZERO, range: 0 }), false)
  assert.equal(f.adapter.rayAllows({ parent: f.player, target: f.target, targetLocation: ZERO }), true)
  assert.equal(f.adapter.diagnostics().queriesCreated > 0, true)
  clean(f.adapter)
  const count = f.adapter.diagnostics().queriesCreated
  assert.equal(f.adapter.rayAllows({ parent: f.player, target: f.player, targetLocation: ZERO }), true)
  assert.equal(f.adapter.diagnostics().queriesCreated, count, 'actual self branch performs no query')
})
test('constructor refuses foreign genuine services, forged history and mismatched geometry before granting admission', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(() => new api.AdmissionWorld({ ...f.options, history: { ...f.history } }), /history/)
  assert.throws(() => new api.AdmissionWorld({ ...f.options, resources: other.resources }), /allocation/)
  assert.throws(() => new api.AdmissionWorld({ ...f.options, scripts: other.scripts }), /binding|world/)
  assert.throws(
    () => new api.AdmissionWorld({ ...f.options, doors: Object.create(api.Doors.prototype) }),
    /Genuine original door owner/,
  )
  assert.throws(
    () => new api.AdmissionWorld({ ...f.options, geometry: { ...f.options.geometry, limits: { x: 128n, y: 128n } } }),
    /axes and limits/,
  )
  assert.throws(
    () => api.readAuthorityScriptsBindingMap(Object.create(api.Scripts.prototype), f.player),
    /Genuine script world owner/,
  )
})
test('stale Spell/Portal reads are real transaction guards and late failure leaves no query pins', async t => {
  const f = await fixture(t),
    tx = f.prepare((draft: any) => {
      assert.equal(f.adapter.traversal(step, draft).blockerType, 0)
    })
  f.obstacle.spell.flags.add('Passwalled')
  assert.throws(() => tx.commit(), /Spell flags changed/)
  clean(f.adapter)
  const portal = await fixture(t, { obstacle: 'Portal' }),
    pending = portal.prepare((draft: any) => {
      portal.adapter.traversal(step, draft)
    })
  portal.doors.applyCheckpoint(new Map([[portal.obstacle.sourcePath, true]]))
  assert.throws(() => pending.commit(), /Portal state changed/)
  clean(portal.adapter)
  const stable = f.prepare((draft: any) => {
    f.adapter.traversal(step, draft)
    draft.enlist({
      apply() {
        throw Error('late controlled fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => stable.commit(), /late controlled fault/)
  clean(f.adapter)
})
test('query-bucket changes invalidate a previously empty read even when newly linked actor was not reached', async t => {
  const f = await fixture(t, { obstacle: 'none' }),
    pending = f.prepare((draft: any) => {
      f.adapter.traversal(step, draft)
    }),
    subject = f.references.handleFor(f.target),
    token = {},
    before = [f.target.base.location.x, f.target.base.location.y],
    pose = { mapId: f.map.id, location: [131, 257] }
  f.order.stage(token, { kind: 'loaded-move', handle: subject, tile: pose })
  f.order.stage(token, { kind: 'find-relocate', handle: subject, pose })
  const movement = f.order.prepare(token)
  movement.preflightApply()
  f.target.base.location.set(...pose.location)
  movement.apply()
  assert.throws(() => pending.commit(), /bucket changed/)
  clean(f.adapter)
  movement.preflightRollback()
  movement.rollback()
  f.target.base.location.set(...before)
})
test('staged NPC Off rejects instead of using stale committed buckets; fake drafts run no guard', async t => {
  const f = await fixture(t, { obstacle: 'none' })
  let touched = 0
  const fake = {
    get guard() {
      touched++
      throw Error('fake guard executed')
    },
  }
  assert.throws(() => f.adapter.traversal(step, fake), /draft|transaction/i)
  assert.equal(touched, 0)
  const resolver = f.scripts.engine.resolver,
    original = resolver.resolve,
    definition = api.defineScript({
      id: 'owned:admission-off',
      name: 'Owned staged Off',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.toggleOff(ctx.attachee, true)
          return api.flow.runDefault()
        },
      },
    })
  resolver.resolve = (id: string) => (id === definition.id ? definition : original.call(resolver, id))
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          draft.invoke({ scriptId: definition.id, attacheeId: f.target.sourcePath, triggererId: '0', playerId: '0' })
          f.adapter.traversal(step, draft)
        }),
      /staged Off/,
    )
  } finally {
    resolver.resolve = original
  }
  assert.equal(f.target.scriptOff ?? false, false)
  clean(f.adapter)
})
test('native failed unprojection and world/reference revocation throw and still clean acquired queries', async t => {
  const f = await fixture(t, { obstacle: 'none', playerOffset: [0x7fffffff, 0x7fffffff] })
  assert.throws(() => f.adapter.rayAllows({ parent: f.player, target: f.target, targetLocation: ZERO }), /unprojection/)
  clean(f.adapter)
  f.references.dispose()
  assert.throws(() => f.adapter.rayAllows({ parent: f.player, target: f.player, targetLocation: ZERO }), /disposed/)
  f.adapter.dispose()
  assert.throws(() => f.adapter.rangeAllows({ from: ZERO, target: null, targetLocation: ZERO, range: 2 }), /disposed/)
})

test('explicit genuine self owner executes native self ray and signed range without consulting loaded lists', async t => {
  const f = await fixture(t, { obstacle: 'none' }),
    owner = selfOwner(f)
  t.after(() => owner.dispose())
  assert.equal(owner.rayAllows({ parent: f.player, target: f.player, targetLocation: ZERO }), true)
  assert.equal(owner.rangeAllows({ from: at(f.player), target: f.player, targetLocation: ZERO, range: 0 }), true)
  assert.equal(owner.rangeAllows({ from: at(f.player), target: f.player, targetLocation: ZERO, range: -1 }), false)
  // Disposing the full adapter and its loaded-list owner cannot turn self
  // into a guessed ray. These particular References still retain their raw
  // history admission, so that separate source capability remains alive.
  f.adapter.dispose()
  f.order.dispose()
  assert.equal(owner.rayAllows({ parent: f.player, target: f.player, targetLocation: ZERO }), true)
})
test('self owner rejects every nonself, NULL-parent, stale source LOCATION and LOCATION-only query branch', async t => {
  const f = await fixture(t, { obstacle: 'none' }),
    owner = selfOwner(f)
  t.after(() => owner.dispose())
  for (const input of [
    { parent: f.player, target: f.target, targetLocation: ZERO },
    { parent: null, target: f.player, targetLocation: ZERO },
    { parent: f.player, target: null, targetLocation: at(f.player) },
    { parent: f.player, target: f.player, targetLocation: { low: 100, high: 100 } },
  ]) {
    assert.throws(() => owner.rayAllows(input), /self|capture/)
  }
  assert.throws(
    () => owner.rangeAllows({ from: ZERO, target: f.player, targetLocation: ZERO, range: 2 }),
    /current controlled player LOCATION/,
  )
})
test('self owner authenticates real Scripts/Resources/references and rejects accessors before they execute', async t => {
  const f = await fixture(t, { obstacle: 'none' }),
    other = await fixture(t, { obstacle: 'none' })
  let touched = 0
  const options = {
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    references: f.references,
    resources: f.resources,
  }
  assert.throws(() => new api.SelfAdmissionWorld({ ...options, resources: other.resources }), /allocation/)
  assert.throws(() => new api.SelfAdmissionWorld({ ...options, scripts: other.scripts }), /binding/)
  const owner = selfOwner(f)
  t.after(() => owner.dispose())
  const input = Object.defineProperty({ parent: f.player, target: f.player }, 'targetLocation', {
    get() {
      touched++
      throw Error('accessor executed')
    },
  })
  assert.throws(() => owner.rayAllows(input), /accessor/)
  assert.equal(touched, 0)
  f.manager.removeEntity(f.player)
  assert.throws(
    () => owner.rayAllows({ parent: f.player, target: f.player, targetLocation: ZERO }),
    /controlled player|allocation|superseded/,
  )
})
test('self admission is guarded through actual Engine commit, and disposed Scripts revoke it', async t => {
  const f = await fixture(t, { obstacle: 'none' }),
    owner = selfOwner(f)
  t.after(() => owner.dispose())
  const tx = f.prepare((draft: any) => {
    assert.equal(owner.rayAllows({ parent: f.player, target: f.player, targetLocation: ZERO }, draft), true)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  const stale = f.prepare((draft: any) => {
    owner.rangeAllows({ from: at(f.player), target: f.player, targetLocation: ZERO, range: 2 }, draft)
  })
  f.player.base.location.set(132, 260)
  assert.throws(() => stale.commit(), /inputs changed|pose|movement/)
  f.player.base.location.set(131, 260)
  f.scripts.dispose()
  assert.throws(
    () => owner.rayAllows({ parent: f.player, target: f.player, targetLocation: ZERO }),
    /binding.*superseded/,
  )
})
