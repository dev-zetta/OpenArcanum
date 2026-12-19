// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const fixtures =
  require('./fixtures/object-light-removal-world.cts') as import('./fixtures/object-light-removal-world.cts').ObjectLightRemovalWorldFixtures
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
    export {default as Lights} from './server/authority/AuthorityObjectLights';
    export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'; export * from './server/authority/AuthorityObjectLightSeeds';
    export * from './server/authority/OriginalObjectLightContent';
    export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit';
    export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld';
    export {default as Doors} from './server/authority/DoorInteractions';
    export {default as Scripts} from './server/authority/AuthorityScripts';
    export {default as Resources} from './server/authority/AuthorityResources';
    export {default as Progression} from './server/authority/CharacterProgression';
    export {parseCombatRules} from './shared/combat/Combat';
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-object-light-removal.ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext, settings: any = {}) {
  const q = await fixtures.objectLightRemovalWorld(api, settings)
  t.after(() => q.close())
  return q
}
function owner(q: any) {
  return q.lights.snapshot().owners.find((row: any) => row.sourcePath === q.f.player.sourcePath)
}
function commit(prepared: any) {
  prepared.preflightApply()
  prepared.apply()
  prepared.publish()
  prepared.discard()
}
function commitScript(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
const encoded = (q: any) => JSON.stringify(q.lights.snapshot())

test('actual animated overlay removal stops its timer and resets fields before all-five sync1', async t => {
  const q = await fixture(t),
    before = owner(q),
    image = q.lights.snapshot(),
    base = before.state.nodes[0],
    overlay = before.state.nodes[1]
  assert.ok(base)
  assert.ok(overlay)
  assert.equal(overlay.flags & 4, 4)
  assert.equal(image.timers.length, 2)
  const overlayId = image.timers.find((timer: any) => timer.nodeId.includes(':0:')).nodeId,
    baseId = image.timers.find((timer: any) => timer.nodeId.includes(':-1:')).nodeId
  commit(q.lights.prepareOverlayLightRemoval(q.f.player, 0))
  const after = owner(q),
    saved = q.lights.snapshot()
  assert.deepEqual(after.state.fields[1], { slot: 0, flags: 0, aid: 0xffffffff, color: 0 })
  assert.equal(after.state.nodes[1], null)
  assert.equal(after.state.nodes[0].generation, base.generation)
  assert.equal((after.state.renderFlags & 0x80000000) >>> 0, 0x80000000)
  assert.equal(
    saved.timers.some((timer: any) => timer.nodeId === overlayId),
    false,
  )
  assert.deepEqual(
    saved.timers.map((timer: any) => timer.nodeId),
    [baseId],
  )
  assert.equal(
    saved.lists.some((list: any) => list.nodes.includes(overlayId)),
    false,
  )
  assert.equal(
    saved.lists.some((list: any) => list.nodes.includes(baseId)),
    true,
  )
})
test('NULL overlay handle still writes nonzero inactive fields and synchronizes remaining owner storage', async t => {
  const q = await fixture(t, { active: [-1], inactiveFlags: 0x20 }),
    before = owner(q)
  assert.equal(before.state.nodes[1], null)
  assert.equal(before.state.fields[1].flags, 0x20)
  assert.equal(before.state.fields[1].color, 0x905020)
  commit(q.lights.prepareOverlayLightRemoval(q.f.player, 0))
  assert.deepEqual(owner(q).state.fields[1], { slot: 0, flags: 0, aid: 0xffffffff, color: 0 })
  assert.equal(q.lights.snapshot().timers.length, 1)
})
test('clearing render31 forces sync1 to recreate remaining live fields after a real whole-owner remove', async t => {
  const q = await fixture(t),
    old = owner(q).state.nodes[0].generation,
    reference = q.f.references.prepareUniverse(q.f.manager.entities, q.f.mint()),
    light = q.population(reference, { operations: [{ kind: 'remove', actor: q.f.player }] })
  commit(api.prepareAuthorityWorldCommit([reference, light]))
  assert.equal(
    owner(q).state.nodes.every((node: any) => node === null),
    true,
  )
  assert.equal(q.lights.snapshot().timers.length, 0)
  commit(q.lights.prepareOverlayLightRemoval(q.f.player, 0))
  assert.equal(owner(q).state.nodes[0].generation > old, true)
  assert.equal(owner(q).state.nodes[1], null)
  assert.equal(q.lights.snapshot().timers.length, 1)
})
test('all four overlay indexes use their actual slots while base light stays live', async t => {
  const q = await fixture(t, { active: [-1, 0, 1, 2, 3] })
  assert.equal(q.lights.snapshot().timers.length, 5)
  for (const index of [3, 1, 2, 0]) {
    commit(q.lights.prepareOverlayLightRemoval(q.f.player, index))
    assert.deepEqual(owner(q).state.fields[index + 1], { slot: index, flags: 0, aid: 0xffffffff, color: 0 })
    assert.equal(owner(q).state.nodes[index + 1], null)
  }
  assert.ok(owner(q).state.nodes[0])
  assert.equal(q.lights.snapshot().timers.length, 1)
})
test('two reached script removals join one genuine reference/population batch with no early mutation', async t => {
  const q = await fixture(t),
    before = encoded(q),
    revision = q.f.references.allocationRevision()
  const tx = q.prepare((draft: any) => {
    q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
    q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
  })
  assert.equal(encoded(q), before)
  commitScript(tx)
  assert.equal(q.f.references.allocationRevision() === revision, false)
  assert.deepEqual(owner(q).state.fields[1], { slot: 0, flags: 0, aid: 0xffffffff, color: 0 })
  assert.equal(q.lights.snapshot().timers.length, 1)
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
})
test('an omitted source population join rejects instead of losing the reached native write', async t => {
  const q = await fixture(t),
    before = encoded(q)
  q.setJoin(false)
  const tx = q.prepare((draft: any) => {
    q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
  })
  assert.throws(() => tx.commit(), /world finalizer/)
  assert.equal(encoded(q), before)
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
})
test('late derived failure restores actual source timer/list/fields/render and the reference epoch', async t => {
  const q = await fixture(t),
    before = encoded(q),
    reference = JSON.stringify(q.f.references.snapshot()),
    word = q.lights.renderState.read(q.f.player)
  q.setLateFault(true)
  const tx = q.prepare((draft: any) => {
    q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
  })
  assert.throws(() => tx.commit(), /late derived light failure/)
  assert.equal(encoded(q), before)
  assert.equal(JSON.stringify(q.f.references.snapshot()), reference)
  assert.equal(q.lights.renderState.read(q.f.player), word)
})
test('source removal state and surviving timer restore in a fresh genuine world', async t => {
  const q = await fixture(t)
  commitScript(
    q.prepare((draft: any) => {
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
    }),
  )
  const saved = q.lights.snapshot(),
    fresh = await fixture(t),
    reference = fresh.f.references.prepareUniverse(fresh.f.manager.entities, fresh.f.mint()),
    light = fresh.population(reference, { operations: [], restore: saved })
  commit(api.prepareAuthorityWorldCommit([reference, light]))
  assert.equal(JSON.stringify(fresh.lights.snapshot()), JSON.stringify(saved))
  assert.equal(fresh.lights.snapshot().timers.length, 1)
})
test('owned policy stores five declared empty fields and NULL handles with canonical render147', async t => {
  const q = await fixture(t, { owned: true }),
    image = q.lights.snapshot(),
    state = owner(q).state
  assert.equal(image.version, 3)
  assert.equal(image.storageVersion, 1)
  assert.deepEqual(
    state.fields,
    [-1, 0, 1, 2, 3].map(slot => ({ slot, aid: 0xffffffff, flags: 0, color: 0 })),
  )
  assert.deepEqual(state.nodes, [null, null, null, null, null])
  assert.deepEqual(image.timers, [])
  assert.deepEqual(image.lists, [])
  assert.equal(state.renderFlags, 0x80000000)
  const projection = q.lights.projection(q.f.map.id, { epoch: 1, revision: 1 })
  assert.deepEqual(projection.resources, [])
  assert.deepEqual(projection.emitters, [])
})
test('owned cleanup finalizes one real participant and canonical render transitions roll back after a late fault', async t => {
  const q = await fixture(t, { owned: true })
  q.lights.renderState.write(q.f.player, 0x123)
  const before = encoded(q),
    tx = q.prepare((draft: any) => {
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
      draft.enlist({
        apply() {
          throw Error('late owned failure')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /late owned failure/)
  assert.equal(encoded(q), before)
  assert.equal(q.lights.renderState.read(q.f.player), 0x123)
  commitScript(
    q.prepare((draft: any) => {
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
    }),
  )
  assert.equal(q.lights.renderState.read(q.f.player), 0x80000123)
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
})
test('owned partial render apply is included in the undo barrier even before the light world installs', async t => {
  const q = await fixture(t, { owned: true })
  q.lights.renderState.write(q.f.player, 0x456)
  const render = q.lights.renderState,
    prepare = render.prepareChanges.bind(render),
    before = encoded(q)
  render.prepareChanges = (...args: any[]) => {
    const actual = prepare(...args)
    return {
      ...actual,
      apply() {
        actual.apply()
        throw Error('render threw after real apply')
      },
    }
  }
  const tx = q.prepare((draft: any) => {
    q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
  })
  assert.throws(() => tx.commit(), /render threw after real apply/)
  assert.equal(encoded(q), before)
  assert.equal(render.read(q.f.player), 0x456)
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
})
test('owned policy restore works across genuine fresh Managers and rejects undeclared ART/fields', async t => {
  const q = await fixture(t, { owned: true })
  q.lights.renderState.write(q.f.player, 0x987)
  commitScript(
    q.prepare((draft: any) => {
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
    }),
  )
  const saved = q.lights.snapshot(),
    fresh = await fixture(t, { owned: true })
  assert.equal(fresh.lights.identity, q.lights.identity)
  commit(fresh.lights.prepareRestore(saved))
  assert.equal(encoded(fresh), JSON.stringify(saved))
  assert.equal(fresh.lights.renderState.read(fresh.f.player), 0x80000987)
  const bad = structuredClone(saved)
  bad.owners[0].state.fields[1].flags = 8
  assert.throws(() => fresh.lights.prepareRestore(bad), /owned empty-field policy/)
  const art = structuredClone(saved)
  art.owners[0].state.fields[1].aid = 0x90000000
  assert.throws(() => fresh.lights.prepareRestore(art), /owned empty-field policy/)
})

test('owned fresh checkpoint restore threads the common registration through canonical render and undoes a late fault', async t => {
  const old = await fixture(t, { owned: true })
  old.lights.renderState.write(old.f.player, 0x987)
  commitScript(
    old.prepare((draft: any) => {
      old.lights.stageOverlayLightRemoval(old.f.player, 0, draft)
    }),
  )
  const saved = old.lights.snapshot(),
    fresh = await fixture(t, { owned: true }),
    manager = fresh.f.manager,
    registry = manager.entities,
    before = encoded(fresh),
    renderBefore = JSON.stringify(fresh.lights.renderState.snapshot())
  // An empty genuine checkpoint registration still installs a distinct map.
  // Omitting that capability must continue to fail the canonical render guard.
  const omittedRegistration = manager.prepareStagedEntities([]),
    omitted = fresh.lights.prepareRestore(saved)
  assert.equal(omittedRegistration.entityRegistry !== registry, true, 'checkpoint registration owns a new registry')
  omitted.preflightApply()
  omittedRegistration.preflight()
  omittedRegistration.apply()
  assert.throws(() => omitted.apply(), /apply requires early preflight and installed registration/)
  omitted.preflightRollback()
  omitted.rollback()
  omitted.discard()
  omittedRegistration.rollback()
  assert.equal(manager.entities === registry, true, 'failed restore returns the exact original registry')
  assert.equal(encoded(fresh), before)
  assert.equal(JSON.stringify(fresh.lights.renderState.snapshot()), renderBefore)

  const registration = manager.prepareStagedEntities([]),
    light = fresh.lights.prepareRestore(saved, { registration }),
    lateFault = {
      preflightApply() {},
      apply() {
        throw Error('late owned checkpoint light fault')
      },
      preflightRollback() {},
      rollback() {},
      publish() {},
      discard() {},
    },
    pending = api.prepareAuthorityWorldCommit([light, lateFault])
  pending.preflightApply()
  registration.preflight()
  registration.apply()
  assert.throws(() => pending.apply(), /late owned checkpoint light fault/)
  assert.equal(
    fresh.lights.renderState.read(fresh.f.player),
    0x80000987,
    'real render restore applied before the late fault',
  )
  pending.preflightRollback()
  pending.rollback()
  registration.rollback()
  pending.discard()
  assert.equal(manager.entities === registry, true, 'late rollback restores the exact registration baseline')
  assert.equal(encoded(fresh), before)
  assert.equal(JSON.stringify(fresh.lights.renderState.snapshot()), renderBefore)

  const retryRegistration = manager.prepareStagedEntities([]),
    retry = fresh.lights.prepareRestore(saved, { registration: retryRegistration }),
    committed = api.prepareAuthorityWorldCommit([retry])
  committed.preflightApply()
  retryRegistration.preflight()
  retryRegistration.apply()
  committed.apply()
  assert.equal(
    manager.entities === retryRegistration.entityRegistry,
    true,
    'light restore uses the installed genuine registry',
  )
  assert.equal(encoded(fresh), JSON.stringify(saved))
  assert.equal(fresh.lights.renderState.read(fresh.f.player), 0x80000987)
  assert.deepEqual(fresh.lights.snapshot().owners[0].state.nodes, [null, null, null, null, null])
  committed.publish()
  retryRegistration.publish()
  committed.discard()
  assert.equal(fresh.lights.diagnostics().pendingParticipants, 0)
})

test('owned declarations and staged calls reject foreign resources, nonmembers, malformed indices and forged drafts', async t => {
  const q = await fixture(t, { owned: true }),
    other = await fixture(t, { owned: true }),
    options = { manager: q.f.manager, maps: q.f.raw.maps, player: q.f.player, scripts: q.f.scripts }
  assert.throws(
    () =>
      new api.Lights({
        ...options,
        ownedEmpty: {
          profile: 'owned-five-empty-light-slots-v1',
          resources: other.f.resources,
          bindings: [{ actor: q.f.player, initialRenderWord: 0 }],
        },
      }),
    /allocation/,
  )
  assert.throws(
    () =>
      new api.Lights({
        ...options,
        ownedEmpty: {
          profile: 'owned-five-empty-light-slots-v1',
          resources: Object.create(api.Resources.prototype),
          bindings: [{ actor: q.f.player, initialRenderWord: 0 }],
        },
      }),
    /genuine resource owner/,
  )
  for (const index of [-1, 4, 1.5])
    assert.throws(() => q.lights.prepareOverlayLightRemoval(q.f.player, index), /index0\.\.3/)
  assert.throws(() => q.lights.prepareOverlayLightRemoval(q.f.target, 0), /owner/)
  let touched = 0
  const fake = {
    get guard() {
      touched++
      throw Error('caller guard executed')
    },
  }
  assert.throws(() => q.lights.stageOverlayLightRemoval(q.f.player, 0, fake), /draft|transaction/i)
  assert.equal(touched, 0)
})
test('owned unjoined/disposed operations and canonical prototype drift cannot commit', async t => {
  const q = await fixture(t, { owned: true }),
    before = encoded(q)
  q.setJoin(false)
  const unjoined = q.prepare((draft: any) => {
    q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
  })
  assert.throws(() => unjoined.commit(), /world finalizer/)
  assert.equal(encoded(q), before)
  q.setJoin(true)
  const pending = q.prepare((draft: any) => {
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
    }),
    prototype = q.f.manager.prototypes.get(String(q.f.player.base.prototype))
  q.f.manager.prototypes.set(
    String(q.f.player.base.prototype),
    q.f.manager.prototypes.get(String(q.f.target.base.prototype)),
  )
  assert.throws(() => pending.commit(), /prototype|superseded|seed/)
  q.f.manager.prototypes.set(String(q.f.player.base.prototype), prototype)
  const disposed = q.prepare((draft: any) => {
    q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
  })
  q.lights.dispose()
  assert.throws(() => disposed.commit(), /expired|disposed/)
})

// These tests cover only the fixed render-word transaction seam. They do not
// invent native overlay slots, playback, actor flags or checkpoint support.
test('a source overlay-word invalidation clears only bit27 in the same canonical light population candidate', async t => {
  const q = await fixture(t),
    render = q.lights.renderState,
    initial = 0x9abcdef1
  render.write(q.f.player, initial)
  const before = q.lights.snapshot(),
    oldOwner = owner(q),
    prepare = render.prepareBindings
  let candidates = 0
  t.mock.method(render, 'prepareBindings', function (this: any, ...args: any[]) {
    candidates++
    return prepare.apply(this, args)
  })
  const tx = q.prepare((draft: any) => {
    q.lights.stageOverlayWordInvalidation(q.f.player, draft)
  })
  assert.equal(candidates, 1, 'the world finalizer reserved one canonical render candidate')
  assert.equal(render.read(q.f.player), initial, 'preparation does not write the render word')
  assert.equal(owner(q).state.renderFlags, initial)
  commitScript(tx)
  assert.equal(render.read(q.f.player), (initial & 0xf7ffffff) >>> 0)
  const after = q.lights.snapshot(),
    next = owner(q)
  assert.equal(
    next.state.renderFlags,
    render.read(q.f.player),
    'light snapshot and canonical storage share the committed word',
  )
  assert.deepEqual(next.state.fields, oldOwner.state.fields)
  assert.deepEqual(next.state.nodes, oldOwner.state.nodes)
  assert.deepEqual(after.timers, before.timers)
  assert.deepEqual(after.lists, before.lists)
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
})

test('repeated overlay-word writes and reached light removals share one prefix without early timer or node changes', async t => {
  for (const invalidationFirst of [false, true]) {
    const q = await fixture(t, { active: [-1, 0, 1] }),
      initial = 0xfedcba98
    q.lights.renderState.write(q.f.player, initial)
    const before = encoded(q),
      prepare = q.lights.renderState.prepareBindings
    let candidates = 0
    t.mock.method(q.lights.renderState, 'prepareBindings', function (this: any, ...args: any[]) {
      candidates++
      return prepare.apply(this, args)
    })
    const tx = q.prepare((draft: any) => {
      if (invalidationFirst) q.lights.stageOverlayWordInvalidation(q.f.player, draft)
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
      q.lights.stageOverlayWordInvalidation(q.f.player, draft)
      q.lights.stageOverlayLightRemoval(q.f.player, 1, draft)
      if (!invalidationFirst) q.lights.stageOverlayWordInvalidation(q.f.player, draft)
    })
    assert.equal(encoded(q), before)
    assert.equal(candidates, 1)
    commitScript(tx)
    const state = owner(q).state
    assert.equal(state.renderFlags, (initial & 0xf7ffffff) >>> 0)
    assert.equal(q.lights.renderState.read(q.f.player), state.renderFlags)
    for (const index of [1, 2]) {
      assert.equal(state.nodes[index], null)
      assert.equal(state.fields[index].aid, 0xffffffff)
    }
    assert.ok(state.nodes[0])
    assert.equal(q.lights.snapshot().timers.length, 1)
    assert.equal(q.lights.diagnostics().pendingParticipants, 0)
  }
})

/** An independently authored real script invokes the existing Off API while
 * the genuine draft is active, then host orchestration stages the render mask. */
function prepareOffWithWordInvalidation(q: any, off: boolean) {
  const engine = q.f.scripts.engine,
    resolver = engine.resolver,
    previous = resolver.resolve,
    definition = {
      id: off ? 'owned:overlay-word-off' : 'owned:overlay-word-on',
      name: 'Owned Off plus render invalidation',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.toggleOff(ctx.attachee, off)
          return { kind: 'run-default' }
        },
      },
    }
  resolver.resolve = (id: string) => (id === definition.id ? definition : previous.call(resolver, id))
  try {
    return q.prepare((draft: any) => {
      draft.invoke({ scriptId: definition.id, attacheeId: q.f.target.sourcePath, triggererId: '0', playerId: '0' })
      assert.equal(
        draft.objectIsOff(q.f.target.sourcePath),
        off,
        'the mask stage sees the genuine staged Off candidate',
      )
      q.lights.stageOverlayWordInvalidation(q.f.target, draft)
    })
  } finally {
    resolver.resolve = previous
  }
}

test('render-word invalidation does not drop a genuine same-transaction NPC Off write', async t => {
  const q = await fixture(t),
    initial = 0x8abc1234,
    flags = q.f.target.base.flags
  q.lights.renderState.write(q.f.target, initial)
  const off = q.f.target.scriptOff,
    tx = prepareOffWithWordInvalidation(q, true)
  assert.equal(q.f.target.scriptOff, off, 'Off remains unapplied during preparation')
  assert.equal(q.lights.renderState.read(q.f.target), initial)
  commitScript(tx)
  assert.equal(q.f.target.scriptOff, true)
  assert.equal(q.f.target.base.flags === flags, true, 'the render operation does not replace Base flags storage')
  assert.equal(q.lights.renderState.read(q.f.target), (initial & 0xf7ffffff) >>> 0)
  assert.equal(
    q.lights.snapshot().owners.find((row: any) => row.sourcePath === q.f.target.sourcePath).state.renderFlags,
    (initial & 0xf7ffffff) >>> 0,
  )
})

test('a late shared-world fault rolls render invalidation, real Off, lights, timers and references back together', async t => {
  const q = await fixture(t),
    initial = 0x9abc1234
  q.lights.renderState.write(q.f.target, initial)
  const before = encoded(q),
    references = JSON.stringify(q.f.references.snapshot()),
    off = q.f.target.scriptOff
  q.setLateFault(true)
  const tx = prepareOffWithWordInvalidation(q, true)
  assert.throws(() => tx.commit(), /late derived light failure/)
  assert.equal(q.f.target.scriptOff, off)
  assert.equal(encoded(q), before)
  assert.equal(q.lights.renderState.read(q.f.target), initial)
  assert.equal(JSON.stringify(q.f.references.snapshot()), references)
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
  q.setLateFault(false)
  commitScript(prepareOffWithWordInvalidation(q, true))
  assert.equal(q.f.target.scriptOff, true)
  assert.equal(q.lights.renderState.read(q.f.target), (initial & 0xf7ffffff) >>> 0)
})

test('word-only prefixes require their source world finalizer and reject forged, foreign or revoked owners and drafts', async t => {
  const q = await fixture(t),
    other = await fixture(t),
    initial = 0x8abcdef0
  q.lights.renderState.write(q.f.player, initial)
  const before = encoded(q)
  q.setJoin(false)
  const unjoined = q.prepare((draft: any) => {
    q.lights.stageOverlayWordInvalidation(q.f.player, draft)
  })
  assert.throws(() => unjoined.commit(), /world finalizer/)
  assert.equal(encoded(q), before)
  q.setJoin(true)
  assert.throws(
    () =>
      q.prepare((draft: any) => {
        q.lights.stageOverlayWordInvalidation(other.f.player, draft)
      }),
    /owner|binding/,
  )
  let touched = 0
  const fake = {
    get guard() {
      touched++
      throw Error('forged guard executed')
    },
  }
  assert.throws(() => q.lights.stageOverlayWordInvalidation(q.f.player, fake), /draft|transaction/i)
  assert.equal(touched, 0)
  let retained: any
  const expired = q.prepare((draft: any) => {
    retained = draft
  })
  assert.throws(() => q.lights.stageOverlayWordInvalidation(q.f.player, retained), /active draft|expired/i)
  commitScript(expired)
  assert.equal(encoded(q), before)
})

test('word invalidation retains canonical owner and disposal guards through prepared apply', async t => {
  const q = await fixture(t),
    before = encoded(q)
  const pending = q.prepare((draft: any) => {
      q.lights.stageOverlayWordInvalidation(q.f.player, draft)
    }),
    id = String(q.f.player.base.prototype),
    original = q.f.manager.prototypes.get(id)
  q.f.manager.prototypes.set(id, q.f.manager.prototypes.get(String(q.f.target.base.prototype)))
  assert.throws(() => pending.commit(), /prototype|superseded|seed/)
  q.f.manager.prototypes.set(id, original)
  assert.equal(encoded(q), before)
  const disposed = q.prepare((draft: any) => {
    q.lights.stageOverlayWordInvalidation(q.f.player, draft)
  })
  q.lights.dispose()
  assert.throws(() => disposed.commit(), /expired|disposed/)
})

test('the owned empty-light subset consumes the fixed word mask without changing its default storage policy', async t => {
  const q = await fixture(t, { owned: true }),
    initial = 0xfedcba98
  q.lights.renderState.write(q.f.player, initial)
  const before = owner(q).state
  commitScript(
    q.prepare((draft: any) => {
      q.lights.stageOverlayWordInvalidation(q.f.player, draft)
      q.lights.stageOverlayLightRemoval(q.f.player, 0, draft)
      q.lights.stageOverlayWordInvalidation(q.f.player, draft)
    }),
  )
  const after = owner(q).state
  assert.equal(after.renderFlags, (initial & 0xf7ffffff) >>> 0)
  assert.deepEqual(after.fields, before.fields)
  assert.deepEqual(after.nodes, [null, null, null, null, null])
  assert.equal(q.lights.snapshot().timers.length, 0)
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
})

test('prefix metadata accepts only its captured revoked key while a real Off and word setter join the finalizer', async t => {
  const q = await fixture(t),
    engine = q.f.scripts.engine,
    host = engine.host,
    previous = host.prepareFinalizedWorld,
    initial = 0x8abc1234
  let retained: any,
    observed = 0,
    touched = 0
  q.lights.renderState.write(q.f.target, initial)
  host.prepareFinalizedWorld = (draft: any, context: any) => {
    retained = draft
    observed++
    assert.throws(
      () => engine.assertDraft(draft),
      /active draft|expired/i,
      'the real finalizer receives a revoked public draft',
    )
    assert.equal(q.lights.hasOverlayLightOperations(draft), true)
    const fake = new Proxy(
      {},
      {
        get() {
          touched++
          throw Error('forged prefix key read')
        },
        getPrototypeOf() {
          touched++
          throw Error('forged prefix prototype read')
        },
      },
    )
    assert.equal(q.lights.hasOverlayLightOperations(fake), false)
    assert.equal(q.lights.hasOverlayLightOperations(Object.create(draft)), false)
    assert.equal(touched, 0, 'prefix lookup never reflects on a supplied key')
    return previous.call(host, draft, context)
  }
  try {
    commitScript(prepareOffWithWordInvalidation(q, true))
  } finally {
    host.prepareFinalizedWorld = previous
  }
  assert.equal(observed, 1)
  assert.equal(q.f.target.scriptOff, true)
  assert.equal(q.lights.renderState.read(q.f.target), (initial & 0xf7ffffff) >>> 0)
  assert.throws(
    () => q.lights.hasOverlayLightOperations(retained),
    /prefix expired/,
    'a published key cannot expose a live prefix',
  )
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
})

test('prefix metadata refuses a genuinely superseded reference population despite a shadowed revision method', async t => {
  const q = await fixture(t)
  let retained: any
  commitScript(
    q.prepare((draft: any) => {
      retained = draft
    }),
  )
  assert.equal(q.lights.hasOverlayLightOperations(retained), false)
  const references = q.f.references,
    before = references.allocationRevision(),
    previous = Object.getOwnPropertyDescriptor(references, 'allocationRevision'),
    reference = references.prepareUniverse(q.f.manager.entities, q.f.mint())
  commit(reference)
  let shadowCalls = 0
  Object.defineProperty(references, 'allocationRevision', {
    configurable: true,
    value() {
      shadowCalls++
      return before
    },
  })
  try {
    assert.throws(() => q.lights.hasOverlayLightOperations(retained), /reference population changed/)
    assert.equal(shadowCalls, 0, 'the query uses the genuine captured reference reader')
  } finally {
    if (previous) Object.defineProperty(references, 'allocationRevision', previous)
    else delete references.allocationRevision
  }
})

test('prefix metadata skips unrelated owner reviews but full readers and mutations retain them and old epochs expire', async t => {
  const q = await fixture(t)
  q.setJoin(false)
  let retained: any
  const pending = q.prepare((draft: any) => {
      retained = draft
      q.lights.stageOverlayWordInvalidation(q.f.player, draft)
    }),
    visual = q.f.target.visual
  q.f.target.visual = {}
  try {
    assert.equal(
      q.lights.hasOverlayLightOperations(retained),
      true,
      'a private prefix query grants no unrelated actor approval',
    )
    assert.throws(() => q.lights.snapshot(), /owner allocation|component|superseded/)
    assert.throws(() => q.lights.prepareRefresh(q.f.player), /owner allocation|component|superseded/)
  } finally {
    q.f.target.visual = visual
  }
  commit(q.lights.prepareAmbient({ indoor: 0x123456, outdoor: 0x654321 }))
  assert.throws(
    () => q.lights.hasOverlayLightOperations(retained),
    /prefix expired/,
    'the captured work cannot cross a real light mutation epoch',
  )
  pending.rollback()
  assert.equal(q.lights.diagnostics().pendingParticipants, 0)
  q.lights.dispose()
  assert.throws(() => q.lights.hasOverlayLightOperations(retained), /disposed/)
})
