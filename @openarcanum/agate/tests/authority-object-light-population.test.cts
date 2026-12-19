// SPDX-License-Identifier: GPL-3.0-or-later
// Real allocation/seed/registration capabilities. Owned ART supplies pixels;
// these tests do not assert original initialization or renderer parity.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const sources =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
const masks =
  require('./fixtures/original-object-lights.cts') as import('./fixtures/original-object-lights.cts').OwnedOriginalObjectLightsFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
const recipes =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `
    export {default as Lights} from './server/authority/AuthorityObjectLights'; export * from './server/authority/AuthorityObjectLights';
    export {default as RenderState} from './server/authority/AuthorityRenderState';
    export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit';
    export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'; export * from './server/authority/AuthorityObjectLightSeeds';
    export * from './server/authority/OriginalObjectLightContent';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';`,
      loader: 'ts',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-object-light-population.ts',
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
    _compile(text: string, name: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const NAMES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key KeyRing Written Generic Pc Npc Trap'.split(
    ' ',
  )
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const inactive = () => [-1, 0, 1, 2, 3].map(slot => ({ slot, aid: 0xffffffff, flags: 0, color: 0 }))
const pose = (actor: any) => ({
  mapId: actor.map.id,
  location: [actor.base.location.x, actor.base.location.y],
  offset: [actor.base.offset.x, actor.base.offset.y],
})
async function fixture(t: import('node:test').TestContext, settings: any = {}, types: string[] = []) {
  const f = await sources.createAuthoritySourceGroundWorld(api, settings, types),
    art = masks.createOriginalObjectLightsFixture(),
    descriptor: any = {
      format: 'openarcanum-original-object-lights',
      version: 1,
      profile: 'native-object-light-fields-v1',
      prototypes: [],
      sectors: [],
      owners: [],
      art: art.descriptor.art,
    },
    files = new Map(art.dataFiles)
  // ART-only catalogs are deliberately not admitted. This independent raw
  // PC PRO is a template supplier, never an actor or controlled-PC grant.
  descriptor.prototypes.push(art.descriptor.prototypes[0])
  descriptor.owners.push({
    mapId: f.map.id,
    sourcePath: 'Templates/population-art-seed.json',
    kind: 'template',
    source: { kind: 'prototype', prototypeId: art.prototypes.pc.record.prototype },
    converted: art.descriptor.prototypes[0]!.converted,
  })
  if (settings.zeroFrames) {
    const count = settings.zeroFrames,
      raw = Buffer.alloc(1156 + count * 28 + count * 2)
    raw.writeUInt32LE(1)
    raw.writeInt32LE(8, 4)
    raw.writeUInt32LE(8, 8)
    raw.writeUInt32LE(1, 12)
    raw.writeInt32LE(count, 32)
    raw.writeUInt32LE(0x5588cc, 136)
    for (let frame = 0; frame < count; frame++) {
      const at = 1156 + frame * 28
      raw.writeUInt32LE(2, at)
      raw.writeUInt32LE(1, at + 4)
      raw.writeUInt32LE(2, at + 8)
      raw.writeInt32LE(1, at + 12)
      raw.writeInt32LE(1, at + 16)
      raw.writeInt32LE(-2, at + 20)
      raw.writeInt32LE(3, at + 24)
      raw.set([1, 0], 1156 + count * 28 + frame * 2)
    }
    const resourcePath = 'Original/tile/ownbse0a',
      sourceEntry = 'Arcanum/art/tile/ownbse0a.art',
      built = buildArtAtlases(raw, sourceEntry, resourcePath),
      sheet = built.sheets[0]!,
      prefix = 'Gfx/2D/' + resourcePath,
      put = (name: string, input: unknown) => {
        const bytes = input instanceof Uint8Array ? Buffer.from(input) : Buffer.from(JSON.stringify(input))
        files.set(name, bytes)
        return { path: name, sha256: hash(bytes) }
      }
    descriptor.art = {
      ...descriptor.art,
      literalZero: {
        tileNames: {
          ...put('source/tilename.mes', Buffer.from('{0}{drt/n 0}\r\n{300}{own 3}\r\n')),
          sourceEntry: 'art/tile/tilename.mes',
        },
        source: { ...put('source/zero.art', raw), sourceEntry },
        resourcePath,
        meta: put(prefix + '/Meta.json', built.meta),
        stages: [
          {
            rotation: 0,
            stage: put(prefix + '/0/North/Stage.json', sheet.stage),
            texture: put(prefix + '/0/North/Sprite.png', sheet.png),
          },
        ],
      },
    }
  }
  if (settings.births) {
    const original = recipes.originalInventoryRecipesFixture(api),
      template = f.catalog.templates.find((row: any) => row.basicPrototypeId === 10057),
      supplier = original.descriptor.prototypes.find((row: any) => row.prototypeId === template.prototypeId),
      raw = original.files.get(supplier.source.path)!,
      json = Buffer.from(JSON.stringify(template.sourceRaw))
    assert.equal(hash(raw), template.sourceSha256)
    files.set('owned/population-template.pro', raw)
    files.set('owned/population-template.json', json)
    const converted = { path: 'owned/population-template.json', sha256: hash(json) }
    descriptor.prototypes.push({
      source: { path: 'owned/population-template.pro', sourceEntry: template.sourceEntry, sha256: hash(raw) },
      converted,
    })
    descriptor.owners.push({
      mapId: f.map.id,
      sourcePath: converted.path,
      kind: 'template',
      source: { kind: 'prototype', prototypeId: template.prototypeId },
      converted,
    })
    original.files.clear()
  }
  const extra = await api.loadOriginalObjectLightContent(descriptor, {
      async readBytes(name: string) {
        return files.get(name)
      },
    }),
    content = api.captureOriginalObjectLightContent(f.sources, extra),
    owned = api.loadOwnedObjectLightSeeds({
      format: 'openarcanum-owned-object-light-seeds',
      version: 1,
      declarations: f.modern.map((actor: any) => {
        const slots = inactive()
        if (actor === f.player)
          slots[0] = {
            slot: -1,
            aid: settings.zeroFrames ? 0 : 0x90000000,
            flags: 0,
            color: settings.zeroFrames ? 0 : 0xe06030,
          }
        return {
          kind: 'initial',
          sourcePath: actor.sourcePath,
          templateIdentity: api.ownedInitialObjectLightTemplateIdentity(actor, f.manager),
          slots,
        }
      }),
    }),
    seeds = new api.Seeds({
      content,
      manager: f.manager,
      maps: f.maps,
      references: f.references,
      sourceRows: f.initialRows,
      owned,
      ...(f.births ? { itemBirths: f.births } : {}),
    }),
    render = new api.RenderState({ manager: f.manager, maps: f.maps, identity: content.identity }),
    lights = new api.Lights({
      content,
      manager: f.manager,
      maps: f.maps,
      player: f.player,
      renderState: render,
      initializeOwners: false,
      ...(settings.fixedInitialStructure ? { completePopulationReviews: true } : {}),
      ...(settings.sourceOffset ? { sourceOffset: settings.sourceOffset } : {}),
    })
  const cell = { current: { f, seeds, render, lights, files, art } }
  t.after(() => {
    const current = cell.current
    cell.current = null as any
    if (!current) return
    try {
      current.lights.dispose()
      current.seeds.dispose()
      current.render.dispose()
    } finally {
      current.files.clear()
      current.art.dataFiles.clear()
      current.f.close()
    }
  })
  f.lights = lights
  f.render = render
  f.seeds = seeds
  f.content = content
  f.population = (reference: any, context: any = {}, operations?: any[], restore?: any, placements?: Map<any, any>) => {
    const registry = context.registry ?? f.manager.entities,
      registration = context.registration,
      rows = api.readAuthorityRuntimeReferenceCandidate(reference.allocations, f.references, f.manager, registry),
      active = rows.filter((row: any) => row.row.active && row.actor),
      bindings = active.map((row: any) => ({
        actor: row.actor,
        seed: seeds.capture(row.actor, {
          allocations: reference.allocations,
          registry,
          registration,
          draft: context.draft,
          ownershipUniverse: context.ownershipUniverse,
        }),
        initialRenderWord: 0,
        ...(placements?.get(row.actor) ??
          (row.actor.map ? pose(row.actor) : { mapId: f.map.id, location: [131, 258], offset: [0, 0] })),
      })),
      old = new Map(lights.snapshot().owners.map((row: any) => [row.sourcePath, row])),
      ops =
        operations ??
        bindings
          .filter((binding: any) => {
            const row: any = old.get(binding.actor.sourcePath),
              ref: any = active.find((row: any) => row.actor === binding.actor)
            return !row || row.referenceIncarnation !== ref.row.incarnation
          })
          .map((binding: any) => ({ kind: 'admit', actor: binding.actor }))
    return lights.preparePopulation({
      references: f.references,
      allocations: reference.allocations,
      registry,
      registration,
      bindings,
      operations: ops,
      ...(restore === undefined ? {} : { restore }),
    })
  }
  f.prepare = (operations?: any[], placements?: Map<any, any>, restore?: any) => {
    const reference = f.references.prepareUniverse(f.manager.entities, f.universe()),
      light = f.population(reference, {}, operations, restore, placements)
    return {
      reference,
      light,
      preflight() {
        reference.preflight()
        light.preflight()
      },
      apply() {
        reference.apply()
        light.apply()
      },
      publish() {
        try {
          light.publish()
        } finally {
          reference.publish()
          light.discard()
          reference.discard()
        }
      },
      rollback() {
        light.preflightRollback()
        reference.preflightRollback()
        light.rollback()
        reference.rollback()
        light.discard()
        reference.discard()
      },
    }
  }
  f.initialize = () => {
    const tx = f.prepare()
    tx.preflight()
    tx.apply()
    tx.publish()
  }
  f.publicationErrors = []
  f.installBirthFinalizer = () =>
    f.setReferenceFinalizer((final: any) => {
      const light = f.population(final.reference, {
        registry: final.context.entityRegistry,
        registration: final.context.registration,
        draft: final.draft,
      })
      f.lastLight = light
      const participant = api.prepareAuthorityWorldCommit([final.reference, light])
      return {
        ...participant,
        publish() {
          try {
            participant.publish()
          } catch (error) {
            const describe = (value: any): any => ({
              message: String(value?.message ?? value),
              errors: value instanceof AggregateError ? value.errors.map(describe) : [],
            })
            f.publicationErrors.push(describe(error))
            throw error
          }
        },
      }
    })
  f.restoreLights = (saved: any) => {
    const tx = f.prepareBirthRestore(saved, (context: any) => {
      const light = f.population(
        context.reference,
        {
          registry: context.registration.entityRegistry,
          registration: context.registration,
          ownershipUniverse: context.item.universe,
        },
        [],
        saved.lights,
      )
      let published = false
      return {
        ...light,
        publish() {
          if (!published) {
            light.publish()
            published = true
          }
        },
      }
    })
    return {
      ...tx,
      publish() {
        tx.final.publish()
        tx.publish()
      },
    }
  }
  return f
}
function owner(f: any, actor = f.player) {
  return f.lights.snapshot().owners.find((row: any) => row.sourcePath === actor.sourcePath)
}
function sync(f: any, actor = f.player) {
  return { kind: 'synchronize', actor, ...pose(actor) }
}
function commit(tx: any) {
  tx.preflight()
  tx.apply()
  tx.publish()
}

test('protected complete-population light reads retain fresh registry and reference lifetime fences', async t => {
  const f = await fixture(t, { fixedInitialStructure: true })
  f.initialize()
  const before = f.lights.snapshot()
  f.references.handleFor = () => {
    throw Error('own selected reader is not a population capability')
  }
  f.references.allocationRow = () => {
    throw Error('own row reader is not a population capability')
  }
  assert.deepEqual(f.lights.snapshot(), before)
  f.manager.entities.set('unreviewed-alias', f.player)
  assert.throws(() => f.lights.snapshot(), /membership changed|complete bounded roster/)
  f.manager.entities.delete('unreviewed-alias')
  assert.deepEqual(f.lights.snapshot(), before)
  f.references.dispose()
  assert.throws(() => f.lights.snapshot(), /disposed registry/)
})

test('protected ordinary light reads reject partial population install and undo then recover the original recipe', async t => {
  const f = await fixture(t, { fixedInitialStructure: true })
  f.initialize()
  const before = f.lights.snapshot(),
    tx = f.prepare([])
  tx.preflight()
  tx.reference.apply()
  assert.throws(() => f.lights.snapshot(), /reference population changed|population was superseded/)
  tx.light.apply()
  assert.deepEqual(f.lights.snapshot(), before)
  tx.light.preflightRollback()
  tx.reference.preflightRollback()
  tx.light.rollback()
  assert.throws(() => f.lights.snapshot(), /reference population changed|population was superseded/)
  tx.reference.rollback()
  tx.light.discard()
  tx.reference.discard()
  assert.deepEqual(f.lights.snapshot(), before)
})

test('one genuine complete population admits all eighteen families without inferring synchronization', async t => {
  const f = await fixture(t, {}, NAMES)
  f.initialize()
  const saved = f.lights.snapshot()
  assert.equal(saved.version, 3)
  assert.equal(saved.storageVersion, 2)
  assert.equal(saved.owners.length, f.manager.entities.size)
  assert.equal(
    saved.owners.every((row: any) => row.state.nodes.every((node: any) => node === null)),
    true,
  )
  assert.equal(
    saved.owners.every((row: any) => row.incarnation === row.referenceIncarnation && row.seedIdentity.length === 64),
    true,
  )
  assert.equal(f.render.snapshot().words.length, saved.owners.length)
  assert.equal(f.lights.projection(f.map.id, { epoch: 1, revision: 1 }).emitters.length, 0)
})
test('missing, copied and duplicate seed/candidate bindings reject before canonical writes', async t => {
  const f = await fixture(t),
    reference = f.references.prepareUniverse(f.manager.entities, f.universe()),
    rows = api
      .readAuthorityRuntimeReferenceCandidate(reference.allocations, f.references, f.manager, f.manager.entities)
      .filter((row: any) => row.row.active && row.actor),
    bindings = rows.map((row: any) => ({
      actor: row.actor,
      seed: f.seeds.capture(row.actor, { allocations: reference.allocations, registry: f.manager.entities }),
      initialRenderWord: 0,
      ...pose(row.actor),
    })),
    input = {
      references: f.references,
      allocations: reference.allocations,
      registry: f.manager.entities,
      operations: [],
      bindings,
    }
  assert.throws(() => f.lights.preparePopulation({ ...input, bindings: bindings.slice(1) }), /every active/)
  assert.throws(() => f.lights.preparePopulation({ ...input, allocations: { ...reference.allocations } }), /unminted/)
  assert.throws(
    () => f.lights.preparePopulation({ ...input, bindings: [...bindings, bindings[0]] }),
    /source path|duplicate/,
  )
  assert.throws(
    () =>
      f.lights.preparePopulation({
        ...input,
        bindings: [{ ...bindings[0], seed: { ...bindings[0].seed } }, ...bindings.slice(1)],
      }),
    /unminted/,
  )
  assert.equal(f.render.snapshot().words.length, 0)
  reference.discard()
})
test('admit is explicit and duplicate admission cannot silently reset current mutable fields', async t => {
  const f = await fixture(t)
  assert.throws(() => f.prepare([]), /admissions\/retirements/)
  f.initialize()
  assert.throws(() => f.prepare([{ kind: 'admit', actor: f.player }]), /genuinely new/)
  assert.equal(owner(f).state.nodes[0], null)
  assert.throws(
    () =>
      f.prepare([
        { kind: 'retire', actor: f.player },
        { kind: 'admit', actor: f.player },
      ]),
    /genuinely new/,
  )
})
test('ordered synchronize, flags, capture, remove and working-word masks preserve native distinctions', async t => {
  const f = await fixture(t)
  f.initialize()
  commit(f.prepare([sync(f), { kind: 'flags', actor: f.player, flags: 2, set: true }]))
  assert.equal(owner(f).state.nodes[0].flags & 2, 2)
  assert.equal(f.lights.snapshot().timers.length, 1)
  commit(
    f.prepare([
      { kind: 'capture', actor: f.player },
      { kind: 'remove', actor: f.player },
      { kind: 'mask-render', actor: f.player, mask: 0x89ffffff },
    ]),
  )
  assert.equal(owner(f).state.nodes[0], null)
  assert.equal(owner(f).state.fields[0].aid, 0x90000000)
  assert.equal(owner(f).state.renderFlags & 0x80000000, 0)
  assert.equal(f.lights.snapshot().timers.length, 0)
  commit(f.prepare([sync(f), { kind: 'render', actor: f.player, word: 0 }, { kind: 'remove', actor: f.player }]))
  assert.notEqual(owner(f).state.nodes[0], null, 'clear bit31 makes native remove a no-op')
  assert.throws(() => f.prepare([{ kind: 'retire', actor: f.player }]), /actual remove prefix/)
})
test('operation-time movement preserves ordered independent node poses and rolls back canonical words together', async t => {
  const f = await fixture(t)
  f.initialize()
  commit(f.prepare([sync(f)]))
  const saved = f.lights.snapshot(),
    beforeWord = f.render.read(f.player),
    old = pose(f.player),
    destination = { mapId: f.map.id, location: [134, 259], offset: [5, -2] },
    tx = f.prepare(
      [
        { kind: 'move', actor: f.player, ...destination },
        { kind: 'flags', actor: f.player, flags: 1, set: true },
      ],
      new Map([[f.player, destination]]),
    )
  tx.preflight()
  f.player.base.location.set(...destination.location)
  f.player.base.offset.set(...destination.offset)
  tx.apply()
  assert.deepEqual(owner(f).state.nodes[0].location, destination.location)
  assert.deepEqual(owner(f).state.nodes[0].offset, destination.offset)
  assert.equal(owner(f).state.nodes[0].flags & 1, 1)
  tx.rollback()
  f.player.base.location.set(...old.location)
  f.player.base.offset.set(...old.offset)
  assert.equal(f.render.read(f.player), beforeWord)
  assert.deepEqual(
    owner(f).state.nodes[0].location,
    saved.owners.find((row: any) => row.sourcePath === f.player.sourcePath).state.nodes[0].location,
  )
})
test('explicit and fixed equal-LOCATION offset paths preserve each node independent LOCATION', async t => {
  const f = await fixture(t)
  f.initialize()
  commit(f.prepare([sync(f)]))
  const saved = structuredClone(f.lights.snapshot()),
    row = saved.owners.find((value: any) => value.sourcePath === f.player.sourcePath)
  row.state.nodes[0].location = [135, 260]
  row.state.nodes[0].flags &= ~0x80
  commit(f.prepare([], undefined, saved))
  const next = { ...pose(f.player), offset: [7, -3] },
    tx = f.prepare([{ kind: 'offset', actor: f.player, offset: next.offset }], new Map([[f.player, next]]))
  tx.preflight()
  f.player.base.offset.set(...next.offset)
  tx.apply()
  tx.publish()
  assert.deepEqual(owner(f).state.nodes[0].location, [135, 260])
  assert.deepEqual(owner(f).state.nodes[0].offset, [7, -3])
  assert.equal(owner(f).state.nodes[0].flags & 0x80, 0x80)
  const fixed = f.lights.prepareMoves([
    { actor: f.player, mapId: f.map.id, location: pose(f.player).location, offset: [8, -4], offsetOnly: true },
  ])
  fixed.preflight()
  f.player.base.offset.set(8, -4)
  fixed.apply()
  fixed.publish()
  fixed.discard()
  assert.deepEqual(owner(f).state.nodes[0].location, [135, 260])
  assert.deepEqual(owner(f).state.nodes[0].offset, [8, -4])
})
test('authoritative screen offset reader guards final frame pose without overwriting immutable Base offset', async t => {
  let offset: readonly [number, number] = [0, 0],
    selected: any
  const f = await fixture(t, { sourceOffset: (actor: any) => (actor === selected ? offset : null) })
  selected = f.player
  f.initialize()
  commit(f.prepare([sync(f)]))
  const destination = { ...pose(f.player), offset: [3, -4] },
    tx = f.prepare([{ kind: 'move', actor: f.player, ...destination }], new Map([[f.player, destination]]))
  tx.preflight()
  offset = [3, -4]
  tx.apply()
  tx.publish()
  assert.deepEqual(owner(f).state.nodes[0].offset, [3, -4])
  assert.deepEqual([f.player.base.offset.x, f.player.base.offset.y], [0, 0])
})
test('stale physical pose and foreign registration fail without altering canonical/light state', async t => {
  const f = await fixture(t)
  f.initialize()
  const before = f.lights.snapshot(),
    tx = f.prepare([])
  f.player.base.location.x++
  assert.throws(() => tx.preflight(), /pose was superseded/)
  tx.light.discard()
  tx.reference.discard()
  f.player.base.location.x--
  assert.equal(f.lights.snapshot() === before, true)
  const reference = f.references.prepareUniverse(f.manager.entities, f.universe()),
    real = f.manager.prepareUnchangedEntityRegistration()
  assert.throws(
    () =>
      f.lights.preparePopulation({
        references: f.references,
        allocations: reference.allocations,
        registry: f.manager.entities,
        registration: { ...real },
        bindings: [],
        operations: [],
      }),
    /genuine/,
  )
  real.discard?.()
  reference.discard()
})
test('a real partial canonical apply is undone before the enclosing reference population rewinds', async t => {
  const f = await fixture(t)
  f.initialize()
  const before = f.lights.snapshot(),
    words = f.render.snapshot(),
    original = f.render.prepareBindings.bind(f.render)
  f.render.prepareBindings = (...args: any[]) => {
    const actual = original(...args)
    return {
      ...actual,
      apply() {
        actual.apply()
        throw Error('after canonical installation')
      },
    }
  }
  const tx = f.prepare([sync(f)])
  tx.preflight()
  tx.reference.apply()
  assert.throws(() => tx.light.apply(), /after canonical/)
  tx.light.preflightRollback()
  tx.light.rollback()
  tx.reference.rollback()
  tx.light.discard()
  tx.reference.discard()
  f.render.prepareBindings = original
  assert.equal(f.lights.snapshot() === before, true)
  assert.deepEqual(f.render.snapshot().words, words.words)
})
test('canonical cleanup faults latch a barrier and cannot silently permit physical rewind or discard', async t => {
  const f = await fixture(t)
  f.initialize()
  const original = f.render.prepareBindings.bind(f.render)
  f.render.prepareBindings = (...args: any[]) => {
    const actual = original(...args)
    return {
      ...actual,
      apply() {
        actual.apply()
        throw Error('started')
      },
      rollback() {
        throw Error('cannot undo canonical')
      },
    }
  }
  const tx = f.prepare([sync(f)])
  tx.preflight()
  tx.reference.apply()
  assert.throws(() => tx.light.apply(), AggregateError)
  assert.throws(() => tx.light.preflightRollback(), AggregateError)
  assert.throws(() => tx.light.rollback(), AggregateError)
  assert.throws(() => tx.light.discard(), AggregateError)
  assert.equal(f.lights.diagnostics().pendingParticipants, 1)
  f.render.prepareBindings = original
})
test('a canonical discard fault remains sticky after rollback and blocks a composed physical rewind', async t => {
  const f = await fixture(t)
  f.initialize()
  const original = f.render.prepareBindings.bind(f.render)
  let failDiscard = true,
    physical = 1
  f.render.prepareBindings = (...args: any[]) => {
    const actual = original(...args)
    return {
      ...actual,
      discard() {
        actual.discard()
        if (failDiscard) throw Error('release still pending')
      },
    }
  }
  const tx = f.prepare([sync(f)])
  tx.preflight()
  tx.apply()
  assert.throws(() => {
    tx.light.rollback()
    physical = 0
  }, /release still pending/)
  assert.equal(physical, 1)
  assert.throws(() => tx.light.preflightRollback(), /release still pending/)
  assert.throws(() => tx.light.discard(), /release still pending/)
  assert.equal(f.lights.diagnostics().pendingParticipants, 1)
  failDiscard = false
  f.render.prepareBindings = original
})
test('publication failure releases the population facade without retaining its seed/registration candidate', async t => {
  const f = await fixture(t)
  f.initialize()
  const original = f.render.prepareBindings.bind(f.render)
  f.render.prepareBindings = (...args: any[]) => {
    const actual = original(...args)
    return {
      ...actual,
      publish() {
        actual.publish()
        throw Error('publication witness')
      },
    }
  }
  const tx = f.prepare([sync(f)])
  tx.preflight()
  tx.apply()
  assert.throws(() => tx.publish(), /publication witness/)
  f.render.prepareBindings = original
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.notEqual(owner(f).state.nodes[0], null)
})
test('v2 save/restore preserves fields, aliases, timers and canonical words instead of inferring final synchronization', async t => {
  const f = await fixture(t)
  f.initialize()
  commit(f.prepare([sync(f)]))
  f.lights.advance(0)
  f.lights.advance(20)
  const saved = f.lights.snapshot()
  commit(
    f.prepare([
      { kind: 'flags', actor: f.player, flags: 1, set: true },
      { kind: 'render', actor: f.player, word: 123 },
    ]),
  )
  const tx = f.prepare([], undefined, saved)
  tx.preflight()
  tx.apply()
  assert.deepEqual(f.lights.snapshot(), saved)
  tx.rollback()
  assert.equal(owner(f).state.renderFlags, 123)
  const forged = structuredClone(saved)
  forged.owners.find((row: any) => row.sourcePath === f.player.sourcePath).seedIdentity = '0'.repeat(64)
  assert.throws(() => f.prepare([], undefined, forged), /incarnation\/seed/)
})
test('literal zero RGB still uses real Tile ART timer metadata and unchanged-AID event19 requeues', async t => {
  const f = await fixture(t, { zeroFrames: 2 })
  f.initialize()
  commit(f.prepare([sync(f)]))
  assert.equal(owner(f).state.nodes[0].aid, 0)
  assert.equal(f.lights.snapshot().timers[0].intervalMs, 125)
  assert.equal(
    f.lights.projection(f.map.id, { epoch: 1, revision: 1 }).emitters.length,
    0,
    'zero contribution only skips GPU publication',
  )
  f.lights.advance(0)
  f.lights.advance(20)
  const saved = f.lights.snapshot()
  assert.equal(owner(f).state.nodes[0].aid, 0)
  assert.deepEqual(owner(f).state.nodes[0].offset, [0, 0])
  assert.equal(saved.timers.length, 1)
  assert.equal(saved.timers[0].dueMs, 285)
  commit(f.prepare([], undefined, saved))
  assert.deepEqual(f.lights.snapshot(), saved)
})
test('one real ScriptEngine item registration admits a newborn using the same final reference and render candidate', async t => {
  const f = await fixture(t, { births: true })
  f.initialize()
  f.installBirthFinalizer()
  const birth = f.createBirth()
  assert.equal(f.manager.entities.has(birth.id), false)
  birth.tx.commit()
  birth.tx.flushEffects()
  const current = owner(f, birth.entity)
  assert.ok(current)
  assert.equal(current.incarnation, current.referenceIncarnation)
  assert.equal(
    current.state.nodes.every((node: any) => node === null),
    true,
    'birth admission is not synchronization',
  )
  assert.equal(f.render.has(birth.entity), true)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.deepEqual(f.publicationErrors, [])
})
test('prebirth rewind excludes retained futures and replay requires a fresh binding incarnation', async t => {
  const f = await fixture(t, { births: true })
  f.initialize()
  const before = { ...f.saveBirths(), lights: f.lights.snapshot() }
  f.installBirthFinalizer()
  const born = f.createBirth()
  born.tx.commit()
  born.tx.flushEffects()
  const incarnation = owner(f, born.entity).incarnation,
    restore = f.restoreLights(before)
  restore.apply()
  restore.publish()
  assert.equal(owner(f, born.entity), undefined)
  const replay = f.createBirth()
  replay.tx.commit()
  replay.tx.flushEffects()
  assert.equal(replay.entity === born.entity, true)
  assert.ok(owner(f, replay.entity).incarnation > incarnation)
  assert.deepEqual(f.publicationErrors, [])
})
test('fresh staged restore installs saved newborn fields and rejects a saved inactive/extra owner atomically', async t => {
  const f = await fixture(t, { births: true })
  f.initialize()
  f.installBirthFinalizer()
  const born = f.createBirth()
  born.tx.commit()
  born.tx.flushEffects()
  const saved = { ...f.saveBirths(), lights: f.lights.snapshot() },
    fresh = await fixture(t, { births: true })
  fresh.initialize()
  const restore = fresh.restoreLights(saved)
  restore.apply()
  restore.publish()
  assert.deepEqual(fresh.lights.snapshot(), saved.lights)
  assert.deepEqual(f.publicationErrors, [])
  const bad = structuredClone(saved.lights)
  bad.owners[0].referenceIncarnation++
  assert.throws(() => fresh.prepare([], undefined, bad), /incarnation\/seed/)
})
test('disposed population service revokes retained pending facades without retaining a live world', async t => {
  const f = await fixture(t),
    tx = f.prepare()
  f.lights.dispose()
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
  assert.throws(() => tx.light.preflight(), /expired/)
  tx.light.discard()
  tx.reference.discard()
  assert.throws(() => f.lights.snapshot(), /disposed/)
})
test('selected seed facts join a genuine unchanged source population through apply undo and retry publication', async t => {
  const f = await fixture(t)
  f.initialize()
  f.render.write(f.player, 0x8abc1234)
  const before = JSON.stringify(f.lights.snapshot()),
    word = f.render.read(f.player),
    image = JSON.stringify(f.references.snapshot())
  const prepare = () => {
    const registration = f.manager.prepareUnchangedEntityRegistration(),
      registry = registration.entityRegistry,
      reference = f.references.prepareUniverse(registry, f.universe({ registration }), registration),
      context = { registry, registration },
      light = f.population(reference, context, [{ kind: 'mask-render', actor: f.player, mask: 0xf7ffffff }])
    return { registration, registry, reference, light }
  }
  const q = prepare()
  q.registration.preflight()
  q.reference.preflight()
  q.light.preflight()
  q.registration.apply()
  assert.equal(
    api.readAuthorityRuntimeReferenceCandidateSelectedMember(
      q.reference.allocations,
      f.references,
      f.manager,
      q.registry,
      f.player,
      'before',
      q.registration,
    ).actor === f.player,
    true,
  )
  q.reference.apply()
  q.light.apply()
  assert.equal(f.render.read(f.player), (word & 0xf7ffffff) >>> 0)
  q.light.preflightRollback()
  q.reference.preflightRollback()
  q.light.rollback()
  q.reference.rollback()
  q.registration.rollback()
  q.light.discard()
  q.reference.discard()
  assert.equal(f.render.read(f.player), word)
  assert.equal(JSON.stringify(f.lights.snapshot()), before)
  assert.equal(JSON.stringify(f.references.snapshot()), image)
  const retry = prepare()
  retry.registration.preflight()
  retry.reference.preflight()
  retry.light.preflight()
  retry.registration.apply()
  retry.reference.apply()
  retry.light.apply()
  retry.registration.publish()
  retry.light.publish()
  retry.reference.publish()
  retry.light.discard()
  retry.reference.discard()
  assert.equal(f.render.read(f.player), (word & 0xf7ffffff) >>> 0)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})

test('selected seed facts never approve unrelated registration values or order for full source population writes', async t => {
  const f = await fixture(t)
  f.initialize()
  const before = JSON.stringify(f.lights.snapshot()),
    word = f.render.read(f.player),
    registration = f.manager.prepareUnchangedEntityRegistration(),
    registry = registration.entityRegistry,
    reference = f.references.prepareUniverse(registry, f.universe({ registration }), registration),
    context = { registry, registration, allocations: reference.allocations },
    rows = api.readAuthorityRuntimeReferenceCandidate(reference.allocations, f.references, f.manager, registry),
    bindings = rows
      .filter((row: any) => row.row.active && row.actor)
      .map((row: any) => ({
        actor: row.actor,
        seed: f.seeds.capture(row.actor, context),
        initialRenderWord: 0,
        ...pose(row.actor),
      })),
    selected = bindings.find((row: any) => row.actor === f.player),
    saved = [...registry],
    unrelated = saved.find((row: any) => row[1] !== f.player)!
  for (const mode of ['value', 'order']) {
    if (mode === 'value') registry.set(unrelated[0], f.player)
    else {
      registry.delete(unrelated[0])
      registry.set(unrelated[0], unrelated[1])
    }
    assert.equal(registry.size, saved.length)
    try {
      const cap = f.seeds.capture(f.player, context)
      assert.equal(
        api.readAuthorityObjectLightSeed(cap, {
          actor: f.player,
          manager: f.manager,
          references: f.references,
          ...context,
          phase: 'before',
        }).identity,
        selected.seed.identity,
      )
      assert.throws(
        () =>
          api.readAuthorityRuntimeReferenceCandidateMember(
            reference.allocations,
            f.references,
            f.manager,
            registry,
            f.player,
          ),
        /superseded/,
      )
      assert.throws(
        () => api.readAuthorityRuntimeReferenceCandidate(reference.allocations, f.references, f.manager, registry),
        /superseded/,
      )
      assert.throws(() => reference.preflight(), /superseded|membership/)
      assert.throws(
        () =>
          f.lights.preparePopulation({
            references: f.references,
            allocations: reference.allocations,
            registry,
            registration,
            bindings,
            operations: [],
          }),
        /superseded|lease/,
      )
      assert.equal(f.render.read(f.player), word, 'partial facts cannot write a canonical word')
    } finally {
      registry.clear()
      for (const [key, value] of saved) registry.set(key, value)
    }
  }
  reference.discard()
  registration.rollback()
  assert.equal(JSON.stringify(f.lights.snapshot()), before)
})
module.exports = {}

// A second genuine Reference owner uses fresh Universes from the SAME native
// source rows. Its no-history profile matches normal registration; the old
// fixture owner remains alive until this owner and its real receipts close.
async function nativeSeedPopulationFixture(t: import('node:test').TestContext) {
  const f = await fixture(t, { fixedInitialStructure: true }),
    references = new api.References({
      manager: f.manager,
      maps: f.maps,
      universe: f.universe(),
      initialRows: f.initialRows,
      contentIdentity: 'a'.repeat(64),
      namespace: '8'.repeat(32),
      currentMap: () => ({ mapId: f.map.id, nativeMapId: 1 }),
    }),
    owned = api.loadOwnedObjectLightSeeds({
      format: 'openarcanum-owned-object-light-seeds',
      version: 1,
      declarations: f.modern.map((actor: any) => ({
        kind: 'initial',
        sourcePath: actor.sourcePath,
        templateIdentity: api.ownedInitialObjectLightTemplateIdentity(actor, f.manager),
        slots: inactive(),
      })),
    }),
    seeds = new api.Seeds({
      content: f.content,
      manager: f.manager,
      maps: f.maps,
      references,
      sourceRows: f.initialRows,
      owned,
    }),
    render = new api.RenderState({ manager: f.manager, maps: f.maps, identity: f.content.identity }),
    lights = new api.Lights({
      content: f.content,
      manager: f.manager,
      maps: f.maps,
      player: f.player,
      renderState: render,
      initializeOwners: false,
      completePopulationReviews: true,
    }),
    ordinary = <T,>(body: () => T): T => body()
  const prepareLight = (reference: any, registry: any, registration?: any, admit = false) => {
    const context = { allocations: reference.allocations, registry, registration },
      rows = api.readAuthorityRuntimeReferenceCandidate(reference.allocations, references, f.manager, registry),
      bindings = rows
        .filter((entry: any) => entry.row.active && entry.actor)
        .map((entry: any) => ({
          actor: entry.actor,
          seed: seeds.capture(entry.actor, context),
          initialRenderWord: 0,
          ...pose(entry.actor),
        }))
    return {
      bindings,
      light: lights.preparePopulation({
        references,
        allocations: reference.allocations,
        registry,
        registration,
        bindings,
        operations: admit ? bindings.map((entry: any) => ({ kind: 'admit', actor: entry.actor })) : [],
      }),
    }
  }
  let registration: any,
    prepared: any,
    light: any,
    referenceApplied = false,
    lightApplied = false,
    managerApplied = false,
    closed = false
  const close = () => {
    if (closed) return
    closed = true
    try {
      if (prepared && lightApplied)
        api.withAuthorityRuntimeReferenceRegistrationUniverse(references, prepared, ordinary, () => {
          light.preflightRollback()
          light.rollback()
          lightApplied = false
        })
    } finally {
      try {
        if (prepared && referenceApplied)
          api.withAuthorityRuntimeReferenceRegistrationUniverse(references, prepared, ordinary, () => {
            prepared.preflightRollback()
            prepared.rollback()
            referenceApplied = false
          })
      } finally {
        try {
          light?.discard()
          prepared?.discard()
          registration?.rollback()
          managerApplied = false
        } finally {
          lights.dispose()
          seeds.dispose()
          render.dispose()
          references.dispose()
        }
      }
    }
  }
  try {
    const first = references.prepareUniverse(f.manager.entities, f.universe()),
      initial = prepareLight(first, f.manager.entities, undefined, true).light
    first.preflight()
    initial.preflight()
    first.apply()
    initial.apply()
    initial.publish()
    first.publish()
    initial.discard()
    first.discard()
    registration = f.manager.prepareStagedEntities([])
    const registry = registration.entityRegistry,
      universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initialWorld, registration }, ordinary)
    prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      references,
      registry,
      universe,
      registration,
      ordinary,
    )
    const run = (review: any, body: () => any) =>
        api.withAuthorityRuntimeReferenceRegistrationUniverse(references, prepared, review, body),
      population = run(ordinary, () => prepareLight(prepared, registry, registration))
    light = population.light
    const source = population.bindings.find((entry: any) => f.entities.includes(entry.actor)),
      input = source && {
        actor: source.actor,
        manager: f.manager,
        references,
        registry,
        allocations: prepared.allocations,
        registration,
        phase: 'before',
      }
    assert.ok(source && input, 'actual native Source light seed is present')
    return {
      f,
      references,
      seeds,
      render,
      lights,
      registration,
      registry,
      prepared,
      light,
      source,
      input,
      ordinary,
      run,
      install() {
        registration.preflight()
        run(ordinary, () => prepared.preflight())
        registration.apply()
        managerApplied = true
        run(ordinary, () => prepared.apply())
        referenceApplied = true
      },
      apply(review: any) {
        run(review, () => light.apply())
        lightApplied = true
      },
      rewind() {
        if (lightApplied)
          run(ordinary, () => {
            light.preflightRollback()
            light.rollback()
            lightApplied = false
          })
        if (referenceApplied)
          run(ordinary, () => {
            prepared.preflightRollback()
            prepared.rollback()
            referenceApplied = false
          })
        registration.rollback()
        managerApplied = false
      },
      close,
    }
  } catch (error) {
    close()
    throw error
  }
}
const seedFactsProjection = (value: any) => ({
  identity: value.identity,
  type: value.seed.type,
  typeId: value.seed.typeId,
  prototype: value.seed.prototypeId,
  slots: value.seed.slots.map((slot: any) => ({
    slot: slot.slot,
    aid: slot.aid,
    flags: slot.flags,
    color: slot.color,
  })),
})
function seedProtocolFaultContains(value: unknown, expected: unknown, depth = 0): boolean {
  if (Object.is(value, expected)) return true
  return (
    depth < 16 &&
    value instanceof AggregateError &&
    value.errors.some((child: unknown) => seedProtocolFaultContains(child, expected, depth + 1))
  )
}
function seedPopulationObserver(
  counts: { whole: number; ordinary: number; tail: number },
  mode: 'native' | 'fallback',
  visit?: (body: () => any, request: any, info: any) => { handled: boolean; value: any },
) {
  return (body: () => any, request?: any): any => {
    const info = request ? api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) : null
    if (info?.kind === 'light-seed-population-run') counts.whole++
    if (!request) {
      counts.ordinary++
      if (new Error().stack?.includes('reviewBoundLightSeedFactsTail')) counts.tail++
    }
    const special = visit?.(body, request, info)
    if (special?.handled) return special.value
    if (request) {
      if (info.kind === 'light-seed-population-run' && mode === 'fallback') return body()
      return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
    }
    return body()
  }
}

test('owned seed population runs preserve genuine before and installed Source facts private results and physical undo', async t => {
  const p = await nativeSeedPopulationFixture(t),
    generic = { whole: 0, ordinary: 0, tail: 0 },
    native = { whole: 0, ordinary: 0, tail: 0 },
    fallback = { whole: 0, ordinary: 0, tail: 0 },
    before = JSON.stringify(p.lights.snapshot()),
    registry = p.f.manager.entities
  try {
    let genericCalls = 0
    p.run(
      (body: () => any) => {
        genericCalls++
        return body()
      },
      () => p.light.preflight(),
    )
    p.run(seedPopulationObserver(fallback, 'fallback'), () => p.light.preflight())
    p.run(seedPopulationObserver(native, 'native'), () => p.light.preflight())
    assert.equal(fallback.whole, 1)
    assert.equal(native.whole, 1)
    assert.ok(native.tail > 0, 'actual initial Source facts tails ran')
    assert.ok(genericCalls > 0)
    const facts = p.run(p.ordinary, () => api.readAuthorityObjectLightSeed(p.source.seed, p.input))
    assert.equal(facts.identity, p.source.seed.identity)
    assert.equal(facts.seed.provenance, 'original-fields')
    assert.equal(JSON.stringify(p.lights.snapshot()), before)
    p.install()
    const installed = p.run(p.ordinary, () =>
      api.readAuthorityObjectLightSeed(p.source.seed, { ...p.input, phase: 'installed' }),
    )
    assert.deepEqual(seedFactsProjection(installed), seedFactsProjection(facts))
    p.apply(seedPopulationObserver(native, 'native'))
    assert.equal(native.whole, 2)
    assert.equal(p.f.manager.entities === p.registry, true, 'real candidate Manager registry installed')
    assert.equal(
      p.run(p.ordinary, () => p.references.allocationRow(p.references.handleFor(p.source.actor))).actor ===
        p.source.actor,
      true,
    )
    p.rewind()
    assert.equal(p.f.manager.entities === registry, true, 'actual original Manager registry restored')
    assert.equal(JSON.stringify(p.lights.snapshot()), before)
    assert.equal(p.lights.diagnostics().pendingParticipants, 0)
  } finally {
    p.close()
  }
})

test('owned Source seed facts tail clears borrowed permissions through reviewer pre body post and still executes original hashes', async t => {
  const p = await nativeSeedPopulationFixture(t),
    counts = { whole: 0, ordinary: 0, tail: 0 },
    crypto = require('node:crypto') as typeof import('node:crypto'),
    hashDescriptor = Object.getOwnPropertyDescriptor(crypto, 'createHash')!,
    nativeHash = crypto.createHash,
    stages = { pre: 0, body: 0, post: 0 },
    hashes: string[] = [],
    checks: number[] = [],
    bodyChecks: number[] = []
  let independentRequests = 0,
    observingTail = false
  const observer = seedPopulationObserver(counts, 'native', (body, request) => {
    if (request) {
      independentRequests++
      return { handled: false, value: undefined }
    }
    if (observingTail || !new Error().stack?.includes('reviewBoundLightSeedFactsTail'))
      return { handled: false, value: undefined }
    observingTail = true
    try {
      const probe = (stage: keyof typeof stages) => {
        const before = counts.ordinary + independentRequests,
          beforeOrdinary = counts.ordinary
        stages[stage]++
        p.references.allocationRevision()
        checks.push(counts.ordinary + independentRequests - before)
        if (stage === 'body') bodyChecks.push(counts.ordinary - beforeOrdinary)
      }
      probe('pre')
      let inHash = false
      Object.defineProperty(crypto, 'createHash', {
        ...hashDescriptor,
        value: function (this: unknown, ...args: any[]) {
          const hash = Reflect.apply(nativeHash, this, args),
            update = hash.update
          hash.update = function (this: unknown, value: any, ...rest: any[]): any {
            if (
              !inHash &&
              typeof value === 'string' &&
              (value.startsWith('["initial-source"') || value.startsWith('["authority-object-light-seed-v1"'))
            ) {
              inHash = true
              try {
                hashes.push(value.startsWith('["initial-source"') ? 'initial-source' : 'authority-object-light-seed-v1')
                probe('body')
              } finally {
                inHash = false
              }
            }
            return Reflect.apply(update, this, [value, ...rest])
          }
          return hash
        },
      })
      let result: any
      try {
        result = body()
      } finally {
        Object.defineProperty(crypto, 'createHash', hashDescriptor)
      }
      assert.equal(result === undefined, true, 'facts tail returns no private Source result to reviewer')
      probe('post')
      return { handled: true, value: undefined }
    } finally {
      observingTail = false
      Object.defineProperty(crypto, 'createHash', hashDescriptor)
    }
  })
  try {
    p.run(observer, () => p.light.preflight())
    assert.equal(counts.whole, 1)
    assert.ok(stages.pre > 0 && stages.body > 0 && stages.post > 0)
    assert.ok(
      hashes.includes('initial-source') && hashes.includes('authority-object-light-seed-v1'),
      'original Source path and final identity hash both execute',
    )
    assert.ok(
      checks.every(value => value > 0),
      'every probe performs fresh Reference supplier checks rather than borrowing the row permission',
    )
    assert.ok(
      bodyChecks.every(value => value > 0),
      'hash body probe takes ordinary suppliers while the actual tail is executing',
    )
    assert.equal(
      p.run(p.ordinary, () => api.readAuthorityObjectLightSeed(p.source.seed, p.input)).identity,
      p.source.seed.identity,
    )
  } finally {
    Object.defineProperty(crypto, 'createHash', hashDescriptor)
    p.close()
  }
})

test('owned seed population perform rechecks real iterator metadata after info refuses unknown dispatch and revokes escaped requests', async t => {
  const p = await nativeSeedPopulationFixture(t),
    counts = { whole: 0, ordinary: 0, tail: 0 },
    descriptor = Object.getOwnPropertyDescriptor(Array.prototype, Symbol.iterator)!,
    token: any = {}
  let attempted = false,
    unknown = 0,
    escaped: any,
    caught = false
  try {
    const observer = seedPopulationObserver(counts, 'native', (_body, request, info) => {
      if (info?.kind !== 'light-seed-population-run') return { handled: false, value: undefined }
      escaped = request
      Object.defineProperty(Array.prototype, Symbol.iterator, {
        configurable: descriptor.configurable,
        enumerable: descriptor.enumerable,
        get() {
          unknown++
          return descriptor.value
        },
      })
      try {
        attempted = true
        api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request)
      } finally {
        Object.defineProperty(Array.prototype, Symbol.iterator, descriptor)
      }
      return { handled: true, value: undefined }
    })
    try {
      p.run(observer, () => p.light.preflight())
    } catch {
      caught = true
    }
    assert.equal(caught, true)
    assert.equal(attempted, true)
    assert.equal(unknown, 0, 'metadata refusal invokes no inspected iterator getter')
    assert.equal(counts.whole, 1)
    assert.throws(
      () => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation({ ...escaped }),
      /foreign|expired|genuine|request/,
    )
    assert.throws(
      () => api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(escaped),
      /foreign|expired|genuine|request/,
    )
    assert.throws(() => api.readAuthorityObjectLightSeedPopulationOperationMetadata(token), /foreign|expired|operation/)
    const honest = { whole: 0, ordinary: 0, tail: 0 }
    p.run(seedPopulationObserver(honest, 'native'), () => p.light.preflight())
    assert.equal(honest.whole, 1)
    assert.ok(honest.tail > 0)
  } finally {
    Object.defineProperty(Array.prototype, Symbol.iterator, descriptor)
    p.close()
  }
})

test('owned seed loop and ordinary tail faults stay sticky after swallowed errors revoke callbacks and retry the same genuine receipt', async t => {
  const p = await nativeSeedPopulationFixture(t),
    before = JSON.stringify(p.lights.snapshot())
  try {
    for (const location of ['loop', 'tail'] as const)
      for (const mode of ['missing', 'duplicate', 'undefined', 'promise'] as const) {
        const counts = { whole: 0, ordinary: 0, tail: 0 }
        let armed = true,
          late = 0,
          expired: (() => any) | undefined,
          first: unknown,
          caught = false,
          outer: unknown
        const observer = seedPopulationObserver(counts, 'native', (body, request, info) => {
          const target =
            location === 'loop'
              ? info?.kind === 'light-seed-population-run'
              : !request && new Error().stack?.includes('reviewBoundLightSeedFactsTail')
          if (!armed || !target) return { handled: false, value: undefined }
          armed = false
          expired = body
          if (mode === 'missing') return { handled: true, value: undefined }
          if (mode === 'undefined') throw undefined
          if (mode === 'promise') {
            body()
            return { handled: true, value: Promise.resolve(undefined) }
          }
          body()
          try {
            body()
          } catch (error) {
            first = error
          }
          try {
            body()
            late++
          } catch (error) {
            assert.equal(Object.is(error, first), true, 'latched duplicate identity repeats')
          }
          return { handled: true, value: undefined }
        })
        try {
          p.run(observer, () => p.light.preflight())
        } catch (error) {
          caught = true
          outer = error
        }
        assert.equal(caught, true, location + ' ' + mode + ' refuses')
        assert.equal(armed, false, location + ' ' + mode + ' actual target reached')
        assert.equal(late, 0)
        if (mode === 'undefined')
          assert.equal(
            seedProtocolFaultContains(outer, undefined),
            true,
            'actual undefined fault remains in the thrown tree',
          )
        if (mode === 'duplicate')
          assert.equal(
            seedProtocolFaultContains(outer, first),
            true,
            'first duplicate fault remains in the thrown tree',
          )
        assert.ok(expired)
        let expiredRefused = false
        try {
          expired!()
        } catch {
          expiredRefused = true
        }
        assert.equal(expiredRefused, true, 'escaped supplier is refused after its original frame closes')
        const retry = { whole: 0, ordinary: 0, tail: 0 }
        p.run(seedPopulationObserver(retry, 'native'), () => p.light.preflight())
        assert.equal(retry.whole, 1)
        assert.ok(retry.tail > 0)
        assert.equal(JSON.stringify(p.lights.snapshot()), before, 'failed review made no canonical/light writes')
      }
  } finally {
    p.close()
  }
})

test('a suspended Source facts tail lets another genuine seed world read ordinarily before the parent native population resumes', async t => {
  const p = await nativeSeedPopulationFixture(t),
    stackLimit = Object.getOwnPropertyDescriptor(Error, 'stackTraceLimit')!
  let q: any
  try {
    q = await nativeSeedPopulationFixture(t)
    Object.defineProperty(Error, 'stackTraceLimit', { ...stackLimit, value: 64 })
    const parent = { whole: 0, ordinary: 0, tail: 0 }
    let armed = true,
      nestedWhole = 0,
      nestedOrdinary = 0,
      nestedOwnedTail = 0,
      nestedCompleted = 0,
      parentBodyCompleted = 0
    const tailDepth = () => new Error().stack?.match(/reviewBoundLightSeedFactsTail/g)?.length ?? 0
    const observer = seedPopulationObserver(parent, 'native', (body, request) => {
      if (!armed || request || !new Error().stack?.includes('reviewBoundLightSeedFactsTail'))
        return { handled: false, value: undefined }
      armed = false
      const originalDepth = tailDepth(),
        inner = (nestedBody: () => any, nestedRequest?: any): any => {
          if (nestedRequest) {
            const info = api.readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(nestedRequest)
            if (info.kind === 'light-seed-population-run') nestedWhole++
            return api.performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(nestedRequest)
          }
          nestedOrdinary++
          if (tailDepth() > originalDepth) nestedOwnedTail++
          return nestedBody()
        }
      q.run(inner, () => q.light.preflight())
      nestedCompleted++
      const nestedFacts = q.run(q.ordinary, () => api.readAuthorityObjectLightSeed(q.source.seed, q.input))
      assert.equal(
        nestedFacts.identity,
        q.source.seed.identity,
        'the other actual Source reader preserves its original fact identity',
      )
      const result = body()
      parentBodyCompleted++
      assert.equal(result === undefined, true, 'parent facts stay private after nested world returns')
      return { handled: true, value: undefined }
    })
    p.run(observer, () => p.light.preflight())
    assert.equal(armed, false, 'actual parent Source facts tail was reached')
    assert.equal(parent.whole, 1)
    assert.ok(parent.tail > 0)
    assert.equal(nestedWhole, 1, 'the other actual population request executes')
    assert.ok(nestedOrdinary > 0, 'busy other-world rows keep original ordinary suppliers')
    assert.equal(nestedOwnedTail, 0, 'no second Source native row borrows the busy parent permission')
    assert.equal(nestedCompleted, 1)
    assert.equal(parentBodyCompleted, 1)
    assert.equal(
      p.run(p.ordinary, () => api.readAuthorityObjectLightSeed(p.source.seed, p.input)).identity,
      p.source.seed.identity,
    )
    const retry = { whole: 0, ordinary: 0, tail: 0 }
    q.run(seedPopulationObserver(retry, 'native'), () => q.light.preflight())
    assert.equal(retry.whole, 1)
    assert.ok(retry.tail > 0, 'busy state is cleared after parent return')
  } finally {
    Object.defineProperty(Error, 'stackTraceLimit', stackLimit)
    q?.close()
    p.close()
  }
})

test('checkpoint color roster restores the exact color145 render147 pair and rejects omissions duplicates and old schema', async t => {
  const f = await fixture(t)
  f.initialize()
  const set = (word: number, color: number | null) => {
    const tx = f.render.prepareWrites([{ actor: f.player, word, color }])
    commit(tx)
    tx.discard()
  }
  set(0x03000000, 0x123456)
  const saved = f.lights.snapshot()
  assert.equal(saved.objectColors.length, saved.owners.length)
  set(0x01000000, 0x654321)
  const before = f.lights.snapshot(),
    tx = f.prepare([], undefined, saved)
  tx.preflight()
  tx.apply()
  assert.equal(f.render.read(f.player), 0x03000000)
  assert.equal(f.render.readColor(f.player), 0x123456)
  assert.deepEqual(f.lights.snapshot(), saved)
  tx.rollback()
  assert.deepEqual(f.lights.snapshot(), before)
  assert.equal(f.render.readColor(f.player), 0x654321)
  for (const mutate of [
    (v: any) => v.objectColors.pop(),
    (v: any) => v.objectColors.push(v.objectColors[0]),
    (v: any) => (v.objectColors[0].color = 0x1000000),
    (v: any) => (v.version = 2),
  ]) {
    const bad = structuredClone(saved)
    mutate(bad)
    assert.throws(() => f.prepare([], undefined, bad))
    assert.deepEqual(f.lights.snapshot(), before)
  }
})
test('headless lighting invalidates admitted color caches on ambient emitter and position changes with reversible words', async t => {
  const f = await fixture(t)
  f.initialize()
  commit(f.prepare([sync(f)]))
  const set = () => {
    const tx = f.render.prepareWrites([
      { actor: f.player, word: (f.render.read(f.player) | 0x03000000) >>> 0, color: 0xffffff },
    ])
    commit(tx)
    tx.discard()
  }
  set()
  const before = f.lights.snapshot(),
    ambient = f.lights.prepareAmbient({ indoor: 0x111111, outdoor: 0x222222 })
  ambient.preflight()
  ambient.apply()
  assert.equal(f.render.read(f.player) & 0x02000000, 0)
  assert.equal(f.render.readColor(f.player), 0xffffff)
  ambient.rollback()
  ambient.discard()
  assert.deepEqual(f.lights.snapshot(), before)
  const old = pose(f.player),
    next = { ...old, offset: [1, 2] },
    moving = f.prepare([{ kind: 'move', actor: f.player, ...next }], new Map([[f.player, next]]))
  moving.preflight()
  f.player.base.offset.set(...next.offset)
  moving.apply()
  assert.equal(f.render.read(f.player) & 0x02000000, 0)
  moving.rollback()
  f.player.base.offset.set(...old.offset)
  assert.deepEqual(f.lights.snapshot(), before)
  commit(f.prepare([{ kind: 'flags', actor: f.player, flags: 1, set: true }]))
  assert.equal(f.render.read(f.player) & 0x02000000, 0)
})

test('idle animated light frames invalidate color caches while paused animation preserves them', async t => {
  const f = await fixture(t)
  f.initialize()
  commit(f.prepare([sync(f)]))
  assert.equal(f.content.art(0x90000000).numFrames > 1, true)
  const tx = f.render.prepareWrites([
    { actor: f.player, word: (f.render.read(f.player) | 0x03000000) >>> 0, color: 0xffffff },
  ])
  commit(tx)
  tx.discard()
  const before = owner(f).state.nodes[0].aid
  f.lights.advance(0)
  f.lights.advance(20, { paused: true })
  assert.equal(owner(f).state.nodes[0].aid, before)
  assert.equal(f.render.read(f.player) & 0x02000000, 0x02000000)
  f.lights.advance(40)
  assert.notEqual(owner(f).state.nodes[0].aid, before)
  assert.equal(f.render.read(f.player) & 0x02000000, 0)
  assert.equal(f.render.readColor(f.player), 0xffffff)
  assert.equal(f.lights.diagnostics().pendingParticipants, 0)
})
