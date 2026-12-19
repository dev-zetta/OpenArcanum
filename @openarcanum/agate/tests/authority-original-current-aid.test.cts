// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored version119 source bytes; genuine source owners,
// Resources, Scripts, Manager and sparse Prototype visuals. No retail/world IO.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export * from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as Resources} from './server/authority/AuthorityResources'",
        "export * from './server/authority/AuthorityResources'",
        "export * from './server/authority/OriginalObjectLightContent'",
        "export * from './server/authority/OriginalGroundSources'",
        "export {default as SourceRestore} from './server/authority/AuthorityOriginalSourceRestore'",
        "export * from './server/authority/AuthorityOriginalSourceRestore'",
        "export {default as References} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
        "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
        "export * from './server/authority/OriginalSpellActorState'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as GameMap} from './shared/map/GameMap'",
        "export {default as GameWorld} from './shared/GameWorld'",
        "export {default as Events} from './shared/misc/EventEmitter'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export * from './shared/entity/OriginalCurrentAid'",
        "export * as formats from '@openarcanum/original-formats'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as social from './server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-current-aid-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const attrs = () => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function oid(type: number, value = 0) {
  const b = Buffer.alloc(24)
  b.writeInt16LE(type)
  b.writeUInt32LE(value, 8)
  return api.formats.decodeOriginalObjectId(b)
}
function words(values: readonly number[]) {
  const mask: number[] = [],
    entries = values.map((value, slot) => {
      while (mask.length <= slot >>> 5) mask.push(0)
      mask[slot >>> 5] = (mask[slot >>> 5]! | (2 ** (slot & 31))) >>> 0
      const bytes = Buffer.alloc(4)
      bytes.writeInt32LE(value)
      return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
    })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 17, mask, entries }
}
function sourcePc(raw: number, blitScale = 0) {
  const schema = api.formats.ORIGINAL_OBJECT_SCHEMAS[15],
    fields: any = {}
  for (const section of schema.sections)
    for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(fields, {
    FLAGS: 16432,
    BLIT_SCALE: blitScale,
    CURRENT_AID: raw,
    CRITTER_STAT_BASE_IDX: words([8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0]),
    CRITTER_EFFECTS_IDX: words([64]),
    CRITTER_EFFECT_CAUSE_IDX: words([0]),
    CRITTER_BASIC_SKILL_IDX: words(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: words(Array(4).fill(0)),
  })
  const sections = schema.sections.map((section: any) => ({
    name: section.name,
    mask: section.fields.reduce((mask: number[], _: unknown, index: number) => {
      mask[index >>> 5] = ((mask[index >>> 5] ?? 0) | (2 ** (index & 31))) >>> 0
      return mask
    }, []),
    source: { offset: 0, length: 0 },
  }))
  const input = {
    format: 'openarcanum-original-object',
    storage: 'prototype',
    version: 119,
    sourceEntry: 'owned/source-aid/16086.pro',
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: 16086,
    type: 'Pc',
    typeId: 15,
    prototypeId: oid(-1),
    serializedId: oid(1, 16086),
    fieldCount: null,
    sections,
    fields,
    fieldSpans: {},
  }
  const bytes = api.formats.encodeOriginalObject(input),
    record = api.formats.parseOriginalPrototype(bytes, input.sourceEntry)
  return { bytes, record }
}
async function fixture(t: import('node:test').TestContext, raw = 0x28002000, realMap = false) {
  const source = sourcePc(raw),
    files = new Map<string, Buffer>(),
    put = (name: string, value: unknown) => {
      const bytes = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value))
      files.set(name, bytes)
      return { path: name, sha256: hash(bytes) }
    }
  const visual = {
    ...api.formats.resolveOriginalVisualArt(raw, { mes: new Map(), missingArt: Buffer.alloc(332) }).visual,
    rawId: raw,
  }
  const doc = {
    Base: {
      type: 'Pc',
      prototype: 16086,
      location: [3, 5],
      offset: [0, 0],
      flags: ['Dynamic'],
      health: { points: 0, adjustment: 0, damage: 0 },
    },
    Critter: {
      flags: [],
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      progressionSupported: true,
      combatSupported: false,
      fatigue: { points: 0, adjustment: 0, damage: 0 },
      stats: { ...attrs(), level: 1, poisonLevel: 0, race: 'Human' },
    },
    Pc: { background: 0, flags: [] },
    Spell: { flags: [] },
    Visual: { classes: { current: visual }, render: { flags: [] } },
  }
  const prototypeRef = put('Prototypes/Pc/16086.json', doc),
    playerDoc = { Base: { prototype: 16086 } },
    controlledRef = put('16086.json', playerDoc)
  const descriptor = {
    format: 'openarcanum-original-object-lights',
    version: 1,
    profile: 'native-object-light-fields-v1',
    sectors: [],
    art: null,
    prototypes: [
      {
        source: { ...put('source/16086.pro', source.bytes), sourceEntry: source.record.sourceEntry },
        converted: prototypeRef,
      },
    ],
    owners: [
      {
        mapId: 'SourceAid',
        sourcePath: '16086.json',
        kind: 'controlled-prototype',
        source: { kind: 'prototype', prototypeId: 16086 },
        converted: controlledRef,
      },
    ],
  }
  const content = await api.loadOriginalObjectLightContent(descriptor, {
    async readBytes(name: string) {
      return files.get(name)
    },
  })
  const projected = api.converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-source-aid-fixture',
    registry: [
      {
        sourcePath: '16086.json',
        mapId: 'SourceAid',
        type: 'Pc',
        prototype: 16086,
        role: 'controlled-prototype',
        originalId: source.record.serializedId,
      },
    ],
    actors: [{ sourcePath: '16086.json', mapId: 'SourceAid', record: source.record, prototype: source.record }],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: { sourceEntry: 'owned/effects.mes', bytes: Buffer.from('{64}{}\n') },
  })
  const catalog = api.social.readOriginalSocialCatalog(projected.bytes, projected.descriptor, [
    { sourcePath: '16086.json', mapId: 'SourceAid', type: 'Pc', prototype: 16086, role: 'controlled-prototype' },
  ])
  const events = realMap ? new api.Events() : new EventEmitter(),
    gameEngine = {
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return JSON.parse(files.get(name)!.toString('utf8'))
        },
      },
    },
    world = realMap ? new api.GameWorld(gameEngine) : null,
    manager = world ? world.entityManager : new api.Manager(gameEngine)
  await manager.loadPrototype('16086', prototypeRef.path)
  const player = await manager.newEntity('0', playerDoc),
    map: any = world
      ? new api.GameMap(world, 'SourceAid')
      : {
          id: 'SourceAid',
          width: 1,
          height: 1,
          entityManager: manager,
          world: { events },
          getTile() {
            return { type: 'Grass' }
          },
        }
  if (world) {
    map.width = 1
    map.height = 1
    world.maps.set(map.id, map)
  }
  player.sourcePath = '16086.json'
  player.map = map
  api.bindAuthorityWorld(new Map([['SourceAid', map]]), map)
  const progression = new api.Progression(player, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attrs() },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const scripts = await api.Scripts.load({ map, player, dataPath: '.', descriptor: null, bindings: null, effects() {} })
  const resources = new api.Resources({
    map,
    player,
    progression,
    ownedRules: null,
    retail: { catalog, actorIds: ['0'], realtime: true },
    assertDraft: (draft: any) => scripts.engine.assertDraft(draft),
    publishVitals() {},
  })
  scripts.engine.host.finalizeDraft = (draft: any) => resources.finalizeDraft(draft)
  const options = { manager, map, player, scripts, resources, content },
    owners: any[] = [],
    make = () => {
      const owner = new api.Aid(options)
      owners.push(owner)
      return owner
    },
    aid = make()
  const f: any = {
    manager,
    map,
    player,
    progression,
    scripts,
    resources,
    content,
    source,
    doc,
    options,
    aid,
    make,
    raw,
    prepare: (action: (draft: any) => void) => scripts.engine.prepareDraft(action),
    close() {
      for (const owner of owners) owner.dispose()
      scripts.dispose()
      resources.clear()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      events.removeAllListeners()
    },
  }
  t.after(() => f.close())
  return f
}

test('genuine source PC current AID is retained independently of render names on a sparse Prototype visual', async t => {
  const f = await fixture(t),
    current = f.player.visual.classes.current
  assert.equal(Object.hasOwn(current, 'rawId'), false)
  assert.equal(current.rawId, 0x28002000)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.player).profile, 'original-pc64')
  assert.equal(f.aid.readCurrentAid(f.player), 0x28002000)
  assert.equal(api.originalCurrentAidAnimation(f.aid.readCurrentAid(f.player)), 0)
  assert.equal(f.aid.profile, 'unchanged-source-controlled-current-aid-v1')
  assert.equal(current.animation, 'Stand')
  assert.throws(() => f.aid.readCurrentAid({ ...f.player }), /captured controlled/)
  assert.throws(() => new api.Aid({ ...f.options, content: { ...f.content } }), /unminted/)
  assert.equal(f.player.critter.combatSupported, false)
  assert.throws(() => api.readAuthorityOriginalCurrentAid(Object.create(api.Aid.prototype), f.player), TypeError)
  f.aid.readCurrentAid = () => 0
  f.aid.assertCurrent = () => {}
  assert.equal(
    api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    f.raw,
    'captured class method ignores public shadows',
  )
  current.rawId ^= 64
  assert.throws(() => api.assertAuthorityOriginalCurrentAid(f.aid), /descriptor changed/)
})
test('the native prone kernel reads the admitted word lazily and never infers a source role from Stand', async t => {
  const f = await fixture(t, 0x280021c0)
  let reads = 0
  const read = () => {
    reads++
    return f.aid.readCurrentAid(f.player)
  }
  assert.equal(api.originalIsProne(0, 15, read), true)
  assert.equal(reads, 1)
  for (const [flags, type] of [
    [1, 15],
    [2, 15],
    [0, 14],
  ])
    assert.equal(api.originalIsProne(flags, type, read), false)
  assert.equal(reads, 1, 'unreached current-AID callbacks stay unreached')
  f.player.visual.classes.current.animation = 'Stand'
  assert.throws(() => f.aid.assertCurrent(), /descriptor changed/)
})
test('actual GameMap entityManager getter is admitted only through its exact backing world data edges', async t => {
  for (const mode of ['healthy', 'getter', 'world', 'worldManager']) {
    const f = await fixture(t, 0x28002000, true)
    assert.equal(Object.hasOwn(f.map, 'entityManager'), false)
    assert.equal(Object.getOwnPropertyDescriptor(api.GameMap.prototype, 'entityManager')?.get !== undefined, true)
    assert.equal(f.map instanceof api.GameMap, true)
    assert.equal(f.map.world instanceof api.GameWorld, true)
    assert.equal(f.aid.readCurrentAid(f.player), f.raw)
    const world = f.map.world,
      previousMapManager = Object.getOwnPropertyDescriptor(f.map, 'entityManager'),
      previousWorld = Object.getOwnPropertyDescriptor(f.map, 'world'),
      previousWorldManager = Object.getOwnPropertyDescriptor(world, 'entityManager')
    let touched = 0
    if (mode === 'getter')
      Object.defineProperty(f.map, 'entityManager', {
        get() {
          touched++
          throw new Error('injected map manager getter')
        },
        configurable: true,
      })
    if (mode === 'world')
      Object.defineProperty(f.map, 'world', {
        value: new Proxy(
          {},
          {
            get() {
              touched++
              throw new Error('foreign world get')
            },
            getOwnPropertyDescriptor() {
              touched++
              throw new Error('foreign world descriptor')
            },
            getPrototypeOf() {
              touched++
              throw new Error('foreign world prototype')
            },
          },
        ),
        configurable: true,
        writable: true,
      })
    if (mode === 'worldManager')
      Object.defineProperty(f.map.world, 'entityManager', {
        get() {
          touched++
          throw new Error('injected world manager getter')
        },
        configurable: true,
      })
    try {
      if (mode === 'healthy') {
        const tx = f.prepare((draft: any) => {
          f.aid.readCurrentAid(f.player, draft)
        })
        tx.commit()
        tx.flushEffects()
        assert.equal(tx.publicationErrors.length, 0)
      } else {
        assert.throws(() => api.assertAuthorityOriginalCurrentAid(f.aid), /descriptor changed/)
        assert.equal(touched, 0, 'replacement getter/Proxy stayed unreached')
      }
    } finally {
      if (previousMapManager) Object.defineProperty(f.map, 'entityManager', previousMapManager)
      else Reflect.deleteProperty(f.map, 'entityManager')
      Object.defineProperty(f.map, 'world', previousWorld!)
      Object.defineProperty(world, 'entityManager', previousWorldManager!)
    }
  }
})
test('a foreign replacement Proxy is rejected by captured identity before any of its traps execute', async t => {
  for (const edge of ['current', 'classes', 'visual']) {
    const f = await fixture(t)
    let touched = 0
    const foreign = new Proxy(
      {},
      {
        get() {
          touched++
          throw new Error('foreign get')
        },
        getOwnPropertyDescriptor() {
          touched++
          throw new Error('foreign descriptor')
        },
        getPrototypeOf() {
          touched++
          throw new Error('foreign prototype')
        },
      },
    )
    const target = edge === 'visual' ? f.player : edge === 'classes' ? f.player.visual : f.player.visual.classes
    const previous = Object.getOwnPropertyDescriptor(target, edge)
    Object.defineProperty(target, edge, { value: foreign, configurable: true, writable: true, enumerable: true })
    try {
      assert.throws(() => f.aid.assertCurrent(), /descriptor changed/)
      assert.equal(touched, 0, edge + ' replacement was never reflected')
    } finally {
      if (previous) Object.defineProperty(target, edge, previous)
      else Reflect.deleteProperty(target, edge)
    }
  }
})
test('injected selector/getCurrent accessors and canonical selector/prototype drift reject without invoking a visual getter', async t => {
  for (const [which, key] of [
    ['current', 'rawId'],
    ['visual', 'getCurrent'],
  ]) {
    const f = await fixture(t)
    let touched = 0
    const target = which === 'current' ? f.player.visual.classes.current : f.player.visual,
      previous = Object.getOwnPropertyDescriptor(target, key)
    Object.defineProperty(target, key, {
      get() {
        touched++
        throw new Error('injected visual getter')
      },
      configurable: true,
    })
    try {
      assert.throws(() => f.aid.assertCurrent(), /descriptor changed/)
      assert.equal(touched, 0)
    } finally {
      if (previous) Object.defineProperty(target, key, previous)
      else Reflect.deleteProperty(target, key)
    }
  }
  const f = await fixture(t),
    current = f.player.visual.classes.current
  Object.setPrototypeOf(current, Object.create(Object.getPrototypeOf(current)))
  assert.throws(() => f.aid.assertCurrent(), /prototype changed/)
  const other = await fixture(t)
  other.manager.prototypes.get('16086').visual.classes.current.rawId ^= 64
  assert.throws(() => other.aid.assertCurrent(), /descriptor changed/)
})
test('a real progression resource provider cannot change source selectors after the first AID review', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot()),
    original = f.progression.stateForDraft.bind(f.progression)
  let mutate = true
  f.progression.stateForDraft = (draft: any) => {
    const state = original(draft)
    if (mutate) {
      mutate = false
      f.player.visual.classes.current.rawId ^= 64
    }
    return state
  }
  assert.throws(() => f.aid.readCurrentAid(f.player), /descriptor changed/)
  assert.equal(mutate, false, 'the genuine canonical provider was reached')
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
})
test('a late genuine progression provider cannot inject public Map.get callbacks into the pure final review', async t => {
  for (const key of ['entities', 'prototypes', 'worldMaps']) {
    const f = await fixture(t),
      map = key === 'worldMaps' ? f.map.authorityWorld.maps : f.manager[key],
      method = key === 'worldMaps' ? 'values' : 'get',
      original = f.progression.stateForDraft.bind(f.progression)
    let touched = 0
    f.progression.stateForDraft = (draft: any) => {
      const state = original(draft)
      Object.defineProperty(map, method, {
        get() {
          touched++
          throw new Error('injected Map method')
        },
        configurable: true,
      })
      return state
    }
    f.progression.stateForDraft()
    try {
      assert.throws(() => api.assertAuthorityOriginalCurrentAid(f.aid), /descriptor changed/)
      assert.equal(touched, 0)
    } finally {
      Reflect.deleteProperty(map, method)
    }
  }
})
test('genuine source read guards survive draft revocation and late transaction failure without source writes', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot())
  let published = 0
  const tx = f.prepare((draft: any) => {
    assert.equal(f.aid.readCurrentAid(f.player, draft), f.raw)
    draft.enlist({
      apply() {
        f.aid.assertCurrent()
      },
      rollback() {},
      publish() {
        f.aid.assertCurrent()
        published++
      },
    })
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(published, 1)
  const fail = f.prepare((draft: any) => {
    f.aid.readCurrentAid(f.player, draft)
    draft.enlist({
      apply() {
        throw new Error('late genuine source fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => fail.commit(), /late genuine source fault/)
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  assert.equal(f.aid.readCurrentAid(f.player), f.raw)
  const g = await fixture(t),
    original = g.progression.stateForDraft.bind(g.progression)
  const late = g.prepare((draft: any) => {
    g.aid.readCurrentAid(g.player, draft)
    draft.enlist({
      apply() {},
      rollback() {},
      publish() {
        let mutate = true
        g.progression.stateForDraft = (d: any) => {
          const state = original(d)
          if (mutate) {
            mutate = false
            g.player.visual.classes.current.rawId ^= 64
          }
          return state
        }
        g.resources.readCurrent('0')
        api.assertAuthorityOriginalCurrentAid(g.aid) // consumer's final pure fence
      },
    })
  })
  late.commit()
  late.flushEffects()
  assert.equal(late.publicationErrors.length, 1)
  assert.equal(late.publicationErrors[0].code, 'PUBLICATION_FAILED')
  assert.equal(
    late.publicationErrors[0].message,
    'Original current AID owner: captured source visual descriptor changed: rawId',
  )
})
test('resource restore revokes an older source baseline even when values match, and genuine fresh composition re-admits it', async t => {
  const f = await fixture(t),
    tx = f.prepare((draft: any) => {
      f.aid.readCurrentAid(f.player, draft)
    }),
    saved = f.resources.snapshot()
  const restore = f.resources.prepareRestore(saved, saved.clockMs)
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.throws(() => f.aid.assertCurrent(), /restore epoch changed/)
  assert.throws(() => tx.commit(), /restore epoch changed|canonical resource inputs became stale/)
  const fresh = f.make()
  assert.equal(fresh.readCurrentAid(f.player), f.raw)
})
test('same-ID allocation and canonical PRO replacement cannot rebind a source owner', async t => {
  const f = await fixture(t),
    old = f.player
  f.manager.removeEntity(old)
  const fresh = await f.manager.newEntity('0', { Base: { prototype: 16086 } })
  fresh.sourcePath = '16086.json'
  fresh.map = f.map
  assert.equal(f.manager.entities.get('0') === fresh, true)
  assert.throws(() => f.aid.assertCurrent(), /descriptor changed|allocation|binding|expired/)
  const other = await fixture(t),
    canonical = other.manager.prototypes.get('16086')
  other.manager.prototypes.set('16086', {})
  assert.throws(() => other.aid.assertCurrent(), /allocation|binding|expired/)
  other.manager.prototypes.set('16086', canonical)
})
test('world teardown, Manager-map substitution and owner disposal revoke current and prepared reads', async t => {
  const a = await fixture(t),
    tx = a.prepare((draft: any) => {
      a.aid.readCurrentAid(a.player, draft)
    })
  a.scripts.dispose()
  assert.throws(() => a.aid.assertCurrent(), /descriptor changed|Script world|binding|superseded/)
  assert.throws(() => tx.commit(), /disposed|binding|superseded/)
  const b = await fixture(t)
  b.map.entityManager = {}
  assert.throws(() => b.aid.assertCurrent(), /descriptor changed/)
  const c = await fixture(t)
  c.resources.clear()
  assert.throws(() => c.aid.assertCurrent(), /ended|expired/)
  const d = await fixture(t)
  d.aid.dispose()
  assert.throws(() => d.aid.readCurrentAid(d.player), /disposed/)
})
test('a retained disposed current-AID owner releases the genuine source world', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('run this bounded lifetime case with --expose-gc')
    return
  }
  let retained: any,
    weak: WeakRef<object>[] = []
  await (async () => {
    const cleanup: (() => void)[] = [],
      lifecycle = {
        after(action: () => void) {
          cleanup.push(action)
        },
      } as unknown as import('node:test').TestContext
    const f = await fixture(lifecycle)
    retained = f.aid
    weak = [f.manager, f.map, f.player, f.progression, f.resources, f.scripts].map(value => new WeakRef<object>(value))
    assert.equal(retained.readCurrentAid(f.player), f.raw)
    while (cleanup.length) cleanup.pop()!()
    assert.throws(() => api.assertAuthorityOriginalCurrentAid(retained), /disposed/)
  })()
  for (let attempt = 0; attempt < 4; attempt++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  assert.equal(
    weak.every(reference => reference.deref() === undefined),
    true,
    'disposed current-AID owner releases Manager/map/player and source services',
  )
  assert.throws(() => retained.readCurrentAid(null), /disposed/)
})

const TARGET_MAP = 'Arcanum1-024-fixed',
  TARGET_GUID = 'AB557CA0-158F-11D4-8F1D-00E02920220C',
  TARGET_PATH = `${TARGET_MAP}/Sector/1315/1409/Npc/${TARGET_GUID}.json`
function sourceNpcRecord(storage: 'prototype' | 'mobile', fields: Record<string, unknown>) {
  const schema = api.formats.ORIGINAL_OBJECT_SCHEMAS[16],
    values: any = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) values[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(values, fields)
  const sections = schema.sections.map((section: any) => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field: any, index: number) => {
      if (Object.hasOwn(values, field.name)) mask[index >>> 5] = (mask[index >>> 5]! | (2 ** (index & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const guid = () => {
    const b = Buffer.alloc(24),
      [a, c, d, e, f] = TARGET_GUID.split('-')
    b.writeInt16LE(2)
    b.writeUInt32LE(parseInt(a!, 16), 8)
    b.writeUInt16LE(parseInt(c!, 16), 12)
    b.writeUInt16LE(parseInt(d!, 16), 14)
    Buffer.from(e! + f!, 'hex').copy(b, 16)
    return api.formats.decodeOriginalObjectId(b)
  }
  const record = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry: `authored/17190.${storage === 'prototype' ? 'pro' : 'mob'}`,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: 17190,
    type: 'Npc',
    typeId: 16,
    prototypeId: storage === 'prototype' ? oid(-1) : oid(1, 17190),
    serializedId: storage === 'prototype' ? oid(1, 17190) : guid(),
    fieldCount: storage === 'prototype' ? null : Object.keys(values).length,
    sections,
    fields: values,
    fieldSpans: {},
  }
  const bytes = api.formats.encodeOriginalObject(record)
  return { bytes, record: api.formats.parseOriginalObject(bytes, { storage, sourceEntry: record.sourceEntry }) }
}
async function targetFixture(
  t: import('node:test').TestContext,
  options: { construct?: boolean; declaredOnly?: boolean; presentationScale?: number } = {},
) {
  const pc = sourcePc(0x28002000, options.presentationScale ?? 0),
    npcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 5, 0, 0, 0, 20, 1, 4],
    prototype = sourceNpcRecord('prototype', {
      FLAGS: 16432,
      BLIT_SCALE: options.presentationScale ?? 0,
      CURRENT_AID: 0x2a002000,
      AID: 0x2a002000,
      NPC_AI_DATA: 31,
      HP_ADJ: 2,
      CRITTER_STAT_BASE_IDX: words(npcStats),
      CRITTER_EFFECTS_IDX: words([82, 68]),
      CRITTER_EFFECT_CAUSE_IDX: words([2, 0]),
      CRITTER_BASIC_SKILL_IDX: words(Array(12).fill(0)),
      CRITTER_TECH_SKILL_IDX: words(Array(4).fill(0)),
    }),
    mobile = sourceNpcRecord('mobile', {
      LOCATION: { kind: 'int64', low: 90219, high: 84164 },
      CURRENT_AID: 0xd0302000 | 0,
      HP_DAMAGE: 3,
    }),
    mes = new Map([
      ['art/unique_npc/unique_npc.mes', new Map(Array.from({ length: 40 }, (_, index) => [index, 'fixture' + index]))],
    ]),
    resolveArt = (raw: number) => api.formats.resolveOriginalVisualArt(raw, { mes, missingArt: Buffer.alloc(332) }),
    props = Buffer.alloc(24),
    dwords = (rows: readonly number[]) => {
      const b = Buffer.alloc(rows.length * 4)
      rows.forEach((v, i) => b.writeUInt32LE(v >>> 0, i * 4))
      return b
    }
  props.writeBigInt64LE(90240n, 8)
  props.writeBigInt64LE(84224n, 16)
  const tileAid = api.formats.encodeOriginalGroundArtId({
      type: 0,
      base: 0,
      transition: 0,
      points: 15,
      random: 0,
      outdoor: 1,
      flippableBase: 1,
      flippableTransition: 1,
      palette: 0,
      opaque: 0,
      flip: 0,
    }),
    sector = {
      sourceEntry: `authored/maps/${TARGET_MAP}/${1409n + (1315n << 26n)}.sec`,
      bytes: Buffer.concat([dwords([0]), dwords(Array(4096).fill(tileAid)), dwords([1, 0xaa0000]), dwords([0])]),
    },
    aggregate = {
      sourceEntry: `authored/maps/${api.originalMobileAggregateBasename(TARGET_MAP)}`,
      bytes: Buffer.concat([Buffer.alloc(16), mobile.bytes]),
    },
    output = api.writer.prepareOriginalNativeAggregateRegion({
      sourceProfile: 'authored-selected-target-aid',
      mapName: TARGET_MAP,
      registry: api.parseOriginalMapList(`{5000}{${TARGET_MAP},2,1,Type:START_MAP}`, 'authored/rules/MapList.mes'),
      propertiesSource: { sourceEntry: `authored/maps/${TARGET_MAP}/map.prp`, bytes: props },
      sectorSources: [sector],
      aggregateSource: aggregate,
      prototypes: new Map([[17190, prototype.record]]),
      loadedSectorRegion: { x: 1315, y: 1409, width: 1, height: 1 },
      startLocation: [84163, 90219],
      tileNames: api.formats.parseOriginalTileNames('{0}{aaa/n 0}'),
      facadeNames: api.formats.parseOriginalFacadeNames('{0}{AuthoredFacade}'),
      resolveArt,
    }),
    files = new Map<string, Buffer>([...output.files].map(([name, bytes]: any) => [name, Buffer.from(bytes)])),
    put = (name: string, value: unknown) => {
      const b = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      files.set(name, b)
      return { path: name, sha256: hash(b) }
    },
    pcVisual = { ...resolveArt(0x28002000).visual, rawId: 0x28002000 },
    pcDoc = {
      Base: {
        type: 'Pc',
        prototype: 16086,
        location: [84163, 90219],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 0, damage: 0 },
      },
      Critter: {
        flags: [],
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        progressionSupported: true,
        combatSupported: false,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attrs(), level: 1, poisonLevel: 0, race: 'Human' },
      },
      Pc: { background: 0, flags: [] },
      Spell: { flags: [] },
      Visual: {
        classes: { current: pcVisual },
        render: { flags: [], ...(options.presentationScale === undefined ? {} : { scale: options.presentationScale }) },
      },
    },
    pcRef = put('Prototypes/Pc/16086.json', pcDoc),
    pcInstance = { Base: { prototype: 16086 } },
    controlledRef = put('16086.json', pcInstance)
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return JSON.parse(files.get(name)!.toString())
        },
      },
    })
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  await manager.loadPrototype('16086', pcRef.path)
  const map: any = {
      id: TARGET_MAP,
      width: 1316,
      height: 1410,
      entityManager: manager,
      world: { events },
      getTile() {
        return { type: 'Grass' }
      },
    },
    player = await manager.newEntity('0', pcInstance),
    row = output.entities.entities[0],
    npcDoc = JSON.parse(files.get(row.relativePath)!.toString()),
    npc = await manager.newEntity('source-target-npc', npcDoc)
  player.sourcePath = '16086.json'
  player.map = map
  npc.sourcePath = row.relativePath
  npc.map = map
  assert.equal(npc.sourcePath, TARGET_PATH)
  api.bindAuthorityWorld(new Map([[TARGET_MAP, map]]), map)
  const inputs = [sector, aggregate, { sourceEntry: prototype.record.sourceEntry, bytes: prototype.bytes }],
    groundDescriptor = {
      format: 'openarcanum-original-ground-sources',
      version: 2,
      maps: [
        {
          mapId: TARGET_MAP,
          census: put(`${TARGET_MAP}/OriginalGroundCensus.json`, output.groundCensus),
          sources: inputs.map((input, index) => ({
            ...put(`source/ground/${index}.bin`, input.bytes),
            sourceEntry: input.sourceEntry,
          })),
        },
      ],
    },
    sources = await api.loadOriginalGroundSources(groundDescriptor, {
      world: () => [{ entity: npc, role: 'source' }],
      region: (id: string) => (id === TARGET_MAP ? output.groundCensus.loadedSectorRegion : null),
      readBytes: async (name: string) => files.get(name),
      readJson: async (name: string) => {
        const b = files.get(name)
        return b && JSON.parse(b.toString())
      },
    }),
    extra = await api.loadOriginalObjectLightContent(
      {
        format: 'openarcanum-original-object-lights',
        version: 1,
        profile: 'native-object-light-fields-v1',
        sectors: [],
        art: null,
        prototypes: [
          { source: { ...put('source/16086.pro', pc.bytes), sourceEntry: pc.record.sourceEntry }, converted: pcRef },
        ],
        owners: [
          {
            mapId: TARGET_MAP,
            sourcePath: '16086.json',
            kind: 'controlled-prototype',
            source: { kind: 'prototype', prototypeId: 16086 },
            converted: controlledRef,
          },
        ],
      },
      { readBytes: async (name: string) => files.get(name) },
    ),
    captured = api.captureOriginalObjectLightContent(sources, extra)
  let content = captured
  if (options.declaredOnly) {
    const npcProRef = put('source/declared-17190.pro', prototype.bytes),
      npcMobRef = put('source/declared-17190.mob', mobile.bytes),
      npcRef = { path: row.relativePath, sha256: hash(files.get(row.relativePath)!) },
      canonical = output.entities.prototypes[0]
    // This is genuine declared raw content, deliberately lacking GroundSources.
    content = await api.loadOriginalObjectLightContent(
      {
        format: 'openarcanum-original-object-lights',
        version: 1,
        profile: 'native-object-light-fields-v1',
        sectors: [],
        art: null,
        prototypes: [
          { source: { ...put('source/16086.pro', pc.bytes), sourceEntry: pc.record.sourceEntry }, converted: pcRef },
          {
            source: { ...npcProRef, sourceEntry: prototype.record.sourceEntry },
            converted: { path: canonical.relativePath, sha256: hash(files.get(canonical.relativePath)!) },
          },
        ],
        owners: [
          {
            mapId: TARGET_MAP,
            sourcePath: '16086.json',
            kind: 'controlled-prototype',
            source: { kind: 'prototype', prototypeId: 16086 },
            converted: controlledRef,
          },
          {
            mapId: TARGET_MAP,
            sourcePath: TARGET_PATH,
            kind: 'source',
            source: { kind: 'mobile', file: { ...npcMobRef, sourceEntry: mobile.record.sourceEntry } },
            converted: npcRef,
          },
        ],
      },
      { readBytes: async (name: string) => files.get(name) },
    )
    assert.equal(content.owner(TARGET_PATH).join, 'declared-raw-owner-json')
  }
  const registry = [
      {
        sourcePath: '16086.json',
        mapId: TARGET_MAP,
        type: 'Pc',
        prototype: 16086,
        role: 'controlled-prototype',
        originalId: pc.record.serializedId,
      },
      {
        sourcePath: TARGET_PATH,
        mapId: TARGET_MAP,
        type: 'Npc',
        prototype: 17190,
        role: 'source',
        originalId: mobile.record.serializedId,
      },
    ],
    projected = api.converter.prepareOriginalSocialCatalog({
      sourceProfile: 'authored-selected-target-aid',
      registry,
      actors: [
        { sourcePath: '16086.json', mapId: TARGET_MAP, record: pc.record, prototype: pc.record },
        { sourcePath: TARGET_PATH, mapId: TARGET_MAP, record: mobile.record, prototype: prototype.record },
      ],
      aiPackets: {
        sourceEntry: 'authored/ai.mes',
        bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
      },
      effectRules: {
        sourceEntry: 'authored/effects.mes',
        bytes: Buffer.from('{64}{}\n{82}{st +1, in -1}\n{68}{wp +2, haggle +2, badreactionadj +10, cn -2, age +70}\n'),
      },
    }),
    catalog = api.social.readOriginalSocialCatalog(
      projected.bytes,
      projected.descriptor,
      registry.map(({ originalId, ...row }: any) => row),
    ),
    progression = new api.Progression(player, {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attrs() },
    })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const scripts = await api.Scripts.load({
      map,
      player,
      dataPath: '.',
      descriptor: null,
      bindings: null,
      effects() {},
    }),
    resources = new api.Resources({
      map,
      player,
      progression,
      ownedRules: null,
      retail: { catalog, actorIds: ['0', TARGET_PATH], realtime: true },
      assertDraft: (draft: any) => scripts.engine.assertDraft(draft),
      publishVitals() {},
    })
  scripts.engine.host.finalizeDraft = (draft: any) => resources.finalizeDraft(draft)
  const opts = { manager, map, player, scripts, resources, content, target: npc },
    owners: any[] = [],
    make = (overrides: Record<string, unknown> = {}) => {
      const value = new api.Aid({ ...opts, ...overrides })
      owners.push(value)
      return value
    },
    f: any = {
      ...opts,
      aid: null,
      make,
      sources,
      captured,
      npcDoc,
      prototype,
      mobile,
      files,
      progression,
      opts,
      prepare: (action: (draft: any) => void) => scripts.engine.prepareDraft(action),
      close() {
        for (const owner of owners) owner.dispose()
        scripts.dispose()
        resources.clear()
        for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
        for (const canonical of [...manager.prototypes.values()]) manager.removeAllComponentsFromEntity(canonical)
        manager.prototypes.clear()
        files.clear()
        events.removeAllListeners()
      },
    }
  t.after(() => f.close())
  if (options.construct !== false) f.aid = make()
  return f
}

test('selected source NPC17190 reads its own UniqueNpc AID independently from the genuine different Critter PRO', async t => {
  const f = await targetFixture(t),
    canonical = f.manager.prototypes.get('17190'),
    current = f.target.visual.classes.current
  assert.equal(f.content.owner(TARGET_PATH).join, 'verified-ground-source')
  assert.equal(f.sources.prototypeDocument(TARGET_MAP, 17190).prototypeId, 17190)
  assert.equal(canonical.visual.classes.current.type, 'Critter')
  assert.equal(canonical.visual.classes.current.rawId, 0x2a002000)
  assert.equal(current.type, 'UniqueNpc')
  assert.equal(current.name, 'GnomeVillager')
  assert.equal(current.stage, 'South')
  assert.equal(current.frame, 0)
  assert.equal(current.race, 'Gnome', 'irrelevant canonical Critter fields may remain inherited')
  assert.equal(api.readAuthorityResourceActor(f.resources, f.target).profile, 'original-npc82-68')
  assert.equal(f.resources.readCurrent(TARGET_PATH).hitPoints, 55)
  assert.equal(f.aid.readCurrentAid(f.player), 0x28002000)
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
  assert.equal(f.aid.profile, 'unchanged-source-controlled-current-aid-v1')
  const tx = f.prepare((draft: any) => {
    assert.equal(f.aid.readCurrentAid(f.target, draft), 0xd0302000)
    f.resources.healHp(TARGET_PATH, 20, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(f.resources.readCurrent(TARGET_PATH).hitPoints, 58)
  api.assertAuthorityOriginalCurrentAid(f.aid, f.resources)
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
})
test('NPC target AID requires the explicit exact GroundSources binding and rejects declared-only or foreign actors', async t => {
  const f = await targetFixture(t),
    pcOnly = f.make({ target: undefined })
  assert.throws(() => pcOnly.readCurrentAid(f.target), /captured controlled/)
  assert.throws(() => f.aid.readCurrentAid({ ...f.target }), /captured controlled/)
  const foreign = await targetFixture(t)
  assert.throws(() => f.make({ target: foreign.target }), /exact source NPC17190/)
  const declared = await targetFixture(t, { construct: false, declaredOnly: true })
  assert.throws(() => declared.make(), /GroundSources converted PRO witness/)
  const source = f.target.sourcePath
  f.target.sourcePath = 'foreign/17190.json'
  try {
    assert.throws(() => f.make(), /exact source NPC17190/)
  } finally {
    f.target.sourcePath = source
  }
})
test('NPC name-only initial drift and current or canonical selector changes cannot become a raw AID read', async t => {
  const first = await targetFixture(t, { construct: false })
  first.target.visual.classes.current.name = 'GnomeVillager2'
  assert.throws(() => first.make(), /selector differs: name/)
  for (const [where, key, value] of [
    ['current', 'name', 'GnomeVillager2'],
    ['current', 'stage', 'North'],
    ['current', 'frame', 1],
    ['current', 'rawId', 0xd0302040],
    ['canonical', 'rawId', 0x2a002040],
  ] as const) {
    const f = await targetFixture(t),
      current =
        where === 'current' ? f.target.visual.classes.current : f.manager.prototypes.get('17190').visual.classes.current
    current[key] = value
    assert.throws(() => f.aid.readCurrentAid(f.target), /descriptor changed/)
  }
})
test('NPC replacement Proxy and late selector getter are rejected before any replacement trap executes', async t => {
  for (const mode of ['current', 'getter', 'critter'] as const) {
    const f = await targetFixture(t)
    let calls = 0
    const foreign = new Proxy(
        {},
        {
          get() {
            calls++
            throw Error('foreign get')
          },
          getOwnPropertyDescriptor() {
            calls++
            throw Error('foreign descriptor')
          },
          getPrototypeOf() {
            calls++
            throw Error('foreign prototype')
          },
        },
      ),
      object =
        mode === 'current' ? f.target.visual.classes : mode === 'getter' ? f.target.visual.classes.current : f.target,
      key = mode === 'getter' ? 'name' : mode,
      previous = Object.getOwnPropertyDescriptor(object, key)
    Object.defineProperty(
      object,
      key,
      mode === 'getter'
        ? {
            get() {
              calls++
              throw Error('foreign name getter')
            },
            configurable: true,
          }
        : { value: foreign, writable: true, configurable: true },
    )
    try {
      assert.throws(() => api.assertAuthorityOriginalCurrentAid(f.aid), /descriptor changed/)
      assert.equal(calls, 0)
    } finally {
      if (previous) Object.defineProperty(object, key, previous)
      else Reflect.deleteProperty(object, key)
    }
  }
})
test('a genuine canonical resource provider cannot change the NPC name after the first target AID review', async t => {
  const f = await targetFixture(t),
    original = f.progression.stateForDraft.bind(f.progression)
  let armed = true
  f.progression.stateForDraft = (draft: any) => {
    const state = original(draft)
    if (armed) {
      armed = false
      f.target.visual.classes.current.name = 'GnomeVillager2'
    }
    return state
  }
  assert.throws(() => f.aid.readCurrentAid(f.target), /descriptor changed/)
  assert.equal(armed, false)
})
test('NPC current AID receipt survives revoked drafts and rollback while source restore revokes both actor baselines', async t => {
  const f = await targetFixture(t),
    healthy = f.prepare((draft: any) => {
      f.aid.readCurrentAid(f.target, draft)
      f.aid.readCurrentAid(f.player, draft)
    })
  healthy.commit()
  healthy.flushEffects()
  assert.equal(healthy.publicationErrors.length, 0)
  const failed = f.prepare((draft: any) => {
    f.aid.readCurrentAid(f.target, draft)
    draft.enlist({
      apply() {
        throw Error('late target AID failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /late target AID failure/)
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
  const stale = f.prepare((draft: any) => {
      f.aid.readCurrentAid(f.target, draft)
    }),
    saved = f.resources.snapshot(),
    restore = f.resources.prepareRestore(saved, saved.clockMs)
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.throws(() => f.aid.readCurrentAid(f.player), /restore epoch changed/)
  assert.throws(() => stale.commit(), /restore epoch changed|canonical resource/)
  const fresh = f.make()
  assert.equal(fresh.readCurrentAid(f.target), 0xd0302000)
})
test('NPC allocation, canonical replacement and Script world teardown revoke the optional binding without rebinding', async t => {
  const f = await targetFixture(t),
    old = f.target,
    id = old.id
  f.manager.removeEntity(old)
  const fresh = await f.manager.newEntity(id, f.npcDoc)
  fresh.sourcePath = TARGET_PATH
  fresh.map = f.map
  assert.equal(f.manager.entities.get(id) === fresh, true)
  assert.throws(() => f.aid.assertCurrent(), /descriptor changed|allocation|binding|expired/)
  const g = await targetFixture(t),
    canonical = g.manager.prototypes.get('17190')
  g.manager.prototypes.set('17190', {})
  try {
    assert.throws(() => g.aid.assertCurrent(), /binding|expired/)
  } finally {
    g.manager.prototypes.set('17190', canonical)
  }
  const h = await targetFixture(t),
    tx = h.prepare((draft: any) => {
      h.aid.readCurrentAid(h.target, draft)
    })
  h.scripts.dispose()
  assert.throws(() => h.aid.assertCurrent(), /descriptor changed|Script world|binding/)
  assert.throws(() => tx.commit(), /disposed|binding|superseded/)
  const disposed = await targetFixture(t)
  disposed.aid.dispose()
  assert.throws(() => disposed.aid.readCurrentAid(disposed.target), /disposed/)
})
test('a retained disposed target-AID owner releases the selected NPC and genuine source world', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('run this bounded lifetime case with --expose-gc')
    return
  }
  let retained: any,
    weak: WeakRef<object>[] = []
  await (async () => {
    const cleanup: (() => void)[] = [],
      lifecycle = {
        after(action: () => void) {
          cleanup.push(action)
        },
      } as unknown as import('node:test').TestContext,
      f = await targetFixture(lifecycle)
    retained = f.aid
    weak = [f.target, f.manager, f.map, f.player, f.progression, f.resources, f.scripts].map(
      value => new WeakRef<object>(value),
    )
    assert.equal(retained.readCurrentAid(f.target), 0xd0302000)
    while (cleanup.length) cleanup.pop()!()
    assert.throws(() => api.assertAuthorityOriginalCurrentAid(retained), /disposed/)
  })()
  for (let n = 0; n < 4; n++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  assert.equal(
    weak.every(value => value.deref() === undefined),
    true,
    'disposed target AID owner releases NPC and source service graphs',
  )
})

// Selected presentation consumes genuine native BLIT_SCALE, not race/stats or
// the client pose. These inputs are supplied before projection/Manager load.
test('genuine source PC and captured NPC expose native BLIT_SCALE100 with dry current flags only', async t => {
  const f = await targetFixture(t, { presentationScale: 100 })
  for (const actor of [f.player, f.target]) {
    assert.equal(f.content.owner(actor.sourcePath).blitScale, 100)
    const row = api.readAuthorityOriginalCurrentAidPresentation(f.aid, actor)
    assert.deepEqual(row, { actorPercent: 100, shrunk: false, wading: false, waterWalking: false })
    assert.equal(Object.isFrozen(row), true)
  }
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
  assert.equal(f.manager.prototypes.get('17190').visual.classes.current.rawId, 0x2a002000)
  f.aid.readPresentation = () => ({ actorPercent: 1 })
  assert.equal(api.readAuthorityOriginalCurrentAidPresentation(f.aid, f.target).actorPercent, 100)
  assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation({ ...f.aid }, f.target), TypeError)
  assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation(f.aid, { ...f.target }), /captured source actor/)
  f.aid.dispose()
  assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation(f.aid, f.target), /disposed/)
})
test('source presentation refuses non100 native scale and current render or terrain/flag drift without invoking injected getters', async t => {
  const other = await targetFixture(t, { presentationScale: 99 })
  assert.equal(other.aid.readCurrentAid(other.target), 0xd0302000)
  assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation(other.aid, other.target), /BLIT_SCALE100/)
  const f = await targetFixture(t, { presentationScale: 100 }),
    actor = f.target,
    render = actor.visual.render,
    scale = Object.getOwnPropertyDescriptor(render, 'scale'),
    terrain = Object.getOwnPropertyDescriptor(actor, 'terrainWading')
  let calls = 0
  Object.defineProperty(render, 'scale', {
    get() {
      calls++
      throw Error('injected scale getter')
    },
    configurable: true,
  })
  try {
    assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation(f.aid, actor), /descriptor changed/)
    assert.equal(calls, 0)
  } finally {
    if (scale) Object.defineProperty(render, 'scale', scale)
    else Reflect.deleteProperty(render, 'scale')
  }
  for (const flag of ['Shrunk', 'Wading', 'WaterWalking']) {
    actor.base.flags.add(flag)
    try {
      assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation(f.aid, actor), /geometry flags/)
    } finally {
      actor.base.flags.remove(flag)
    }
  }
  Object.defineProperty(actor, 'terrainWading', { value: false, writable: true, configurable: true })
  assert.equal(api.readAuthorityOriginalCurrentAidPresentation(f.aid, actor).actorPercent, 100)
  Object.defineProperty(actor, 'terrainWading', { value: true, writable: true, configurable: true })
  assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation(f.aid, actor), /terrain/)
  Object.defineProperty(actor, 'terrainWading', {
    get() {
      calls++
      throw Error('injected terrain getter')
    },
    configurable: true,
  })
  try {
    assert.throws(() => api.readAuthorityOriginalCurrentAidPresentation(f.aid, actor), /terrain/)
    assert.equal(calls, 0)
  } finally {
    if (terrain) Object.defineProperty(actor, 'terrainWading', terrain)
    else Reflect.deleteProperty(actor, 'terrainWading')
  }
  assert.equal(api.readAuthorityOriginalCurrentAidPresentation(f.aid, actor).actorPercent, 100)
})

function sourceReferenceFixture(f: any) {
  const maps = f.map.authorityWorld.maps,
    actors = [f.target],
    baseline = api.captureOriginalGroundReferences(f.sources, f.manager, actors),
    initial = api.captureOriginalRuntimeReferences(f.sources, baseline, f.manager, actors),
    initialRows = api.captureOriginalRuntimeInitialRows(initial),
    history = api.captureOriginalSourceHistory(f.sources, initialRows, f.manager),
    world = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.player,
      sourceRows: initialRows,
      modernInitial: [],
      contentIdentity: 'a'.repeat(64),
    }),
    mint = (registration?: any) =>
      api.captureAuthorityReferenceUniverse({ initial: world, ...(registration ? { registration } : {}) }),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: mint(),
      initialRows,
      sourceHistory: history,
      namespace: '7'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: TARGET_MAP, nativeMapId: 1 }),
    })
  return {
    references,
    mint,
    close() {
      references.dispose()
      world.dispose()
      history.dispose()
      initial.dispose()
      baseline.dispose()
    },
  }
}
function selectedGeneration(f: any, refs: any, saved = refs.references.snapshot()) {
  const beforeRegistry = f.manager.entities,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    resources = f.resources.prepareRestore(f.resources.snapshot(), f.resources.snapshot().clockMs),
    references = refs.references.prepareRestore(saved, registry, refs.mint(registration), registration),
    context = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.target,
      resources: f.resources,
      preparedResources: resources,
      references: refs.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    },
    generation = new api.SourceRestore(context)
  return { beforeRegistry, registration, registry, resources, references, context, generation }
}
test('prepared genuine source generation publishes after registry/Resource install and keeps proof for later owner publication', async t => {
  const f = await targetFixture(t, { presentationScale: 100 }),
    refs = sourceReferenceFixture(f)
  t.after(() => refs.close())
  const g = selectedGeneration(f, refs),
    binding = f.aid.prepareRestoreBinding(g.generation)
  assert.equal(g.registry === g.beforeRegistry, false, 'real zero-birth registration swaps the registry Map')
  assert.throws(() => f.aid.readCurrentAid(f.target), /reserves/)
  g.resources.preflightApply()
  g.references.preflightApply()
  g.generation.preflightApply()
  binding.preflightApply()
  g.registration.preflight()
  g.registration.apply()
  g.resources.apply()
  g.references.apply()
  g.generation.apply()
  binding.apply()
  api.assertAuthorityOriginalCurrentAid(f.aid, f.resources)
  g.references.publish()
  g.resources.publish()
  g.registration.publish()
  g.generation.publish()
  binding.publish()
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
  assert.equal(api.readAuthorityOriginalCurrentAidPresentation(f.aid, f.target).actorPercent, 100)
  g.generation.discard()
  binding.discard()
  g.references.discard()
  g.resources.discard()
  assert.equal(
    f.aid.readCurrentAid(f.player),
    0x28002000,
    'ordinary post-publication reads no longer depend on a retained generation',
  )
})
test('prepared source binding quarantines derived undo until real outer Resource and registry rollback completes', async t => {
  const f = await targetFixture(t),
    refs = sourceReferenceFixture(f)
  t.after(() => refs.close())
  const g = selectedGeneration(f, refs),
    binding = f.aid.prepareRestoreBinding(g.generation),
    before = api.readAuthorityResourceRevision(f.resources)
  g.resources.preflightApply()
  g.references.preflightApply()
  g.generation.preflightApply()
  binding.preflightApply()
  g.registration.preflight()
  g.registration.apply()
  g.resources.apply()
  g.references.apply()
  g.generation.apply()
  binding.apply()
  binding.preflightRollback()
  g.generation.preflightRollback()
  binding.rollback()
  g.generation.rollback()
  binding.discard()
  g.generation.discard()
  assert.throws(() => f.aid.assertCurrent(), /outer rollback/)
  g.references.rollback()
  g.resources.rollback()
  g.registration.rollback()
  assert.equal(f.manager.entities === g.beforeRegistry, true, 'outer registry identity is actually restored')
  assert.equal(api.readAuthorityResourceRevision(f.resources).split('/')[0], before.split('/')[0])
  assert.notEqual(
    api.readAuthorityResourceRevision(f.resources),
    before,
    'Resource rollback changes revision without keeping the future epoch',
  )
  binding.rollbackComplete()
  g.generation.rollbackComplete()
  binding.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
})
test('genuine provider callbacks cannot steal an AID preparation or prepare restore halfway through a current read', async t => {
  const f = await targetFixture(t),
    refs = sourceReferenceFixture(f)
  t.after(() => refs.close())
  const g = selectedGeneration(f, refs),
    registrationCheck = f.manager.assertStagedRegistration.bind(f.manager),
    original = f.progression.stateForDraft.bind(f.progression)
  let armed = true,
    nested = 0
  f.manager.assertStagedRegistration = (registration: any) => {
    registrationCheck(registration)
    if (armed) {
      armed = false
      nested++
      assert.throws(() => f.aid.prepareRestoreBinding(g.generation), /quiescent/)
    }
  }
  const binding = f.aid.prepareRestoreBinding(g.generation)
  assert.equal(nested, 1)
  binding.discard()
  f.manager.assertStagedRegistration = registrationCheck
  armed = true
  f.progression.stateForDraft = (draft: any) => {
    const state = original(draft)
    if (armed) {
      armed = false
      nested++
      assert.throws(() => f.aid.prepareRestoreBinding(g.generation), /quiescent/)
    }
    return state
  }
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
  assert.equal(nested, 2)
  f.progression.stateForDraft = original
  g.references.discard()
  g.resources.discard()
  g.registration.rollback()
  g.generation.discard()
})
test('source generation rejects copied/foreign owners and a pending genuine draft before publishing a binding', async t => {
  const f = await targetFixture(t),
    refs = sourceReferenceFixture(f)
  t.after(() => refs.close())
  const g = selectedGeneration(f, refs)
  assert.throws(
    () => api.readAuthorityOriginalSourceRestore({ ...g.generation }, g.context, 'before'),
    /genuine source restore/,
  )
  assert.throws(
    () => api.readAuthorityOriginalSourceRestore(g.generation, { ...g.context, target: f.player }, 'before'),
    /another source composition/,
  )
  const tx = f.prepare((draft: any) => {
    f.aid.readCurrentAid(f.target, draft)
  })
  assert.throws(() => f.aid.prepareRestoreBinding(g.generation), /quiescent/)
  tx.rollback()
  const binding = f.aid.prepareRestoreBinding(g.generation)
  binding.discard()
  g.references.discard()
  g.resources.discard()
  g.registration.rollback()
  g.generation.discard()
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
})

test('a genuine registration reviewer cannot publish a generation reentrantly during its apply review', async t => {
  const f = await targetFixture(t),
    refs = sourceReferenceFixture(f)
  t.after(() => refs.close())
  const g = selectedGeneration(f, refs),
    binding = f.aid.prepareRestoreBinding(g.generation),
    original = f.manager.assertStagedRegistration.bind(f.manager)
  g.resources.preflightApply()
  g.references.preflightApply()
  g.generation.preflightApply()
  binding.preflightApply()
  g.registration.preflight()
  g.registration.apply()
  g.resources.apply()
  g.references.apply()
  let calls = 0,
    armed = true,
    ownerArmed = false
  f.manager.assertStagedRegistration = (registration: any) => {
    original(registration)
    if (armed) {
      armed = false
      calls++
      assert.throws(() => g.generation.publish(), /nonreentrant/)
      if (ownerArmed) {
        assert.throws(() => binding.discard(), /nonreentrant/)
        assert.throws(() => f.aid.dispose(), /nonreentrant/)
      }
    }
  }
  g.generation.apply()
  assert.equal(calls, 1)
  armed = true
  ownerArmed = true
  binding.apply()
  assert.equal(calls, 2)
  f.manager.assertStagedRegistration = original
  g.references.publish()
  g.resources.publish()
  g.registration.publish()
  g.generation.publish()
  binding.publish()
  g.generation.discard()
  binding.discard()
  g.references.discard()
  g.resources.discard()
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
})
test('retained completed source binding receipts do not retain predecessor registry Maps after repeated real restores', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('run bounded registry-retention case with --expose-gc')
    return
  }
  const f = await targetFixture(t),
    refs = sourceReferenceFixture(f)
  t.after(() => refs.close())
  const retained: any[] = [],
    old: WeakRef<object>[] = []
  for (let index = 0; index < 3; index++)
    await (async () => {
      const g = selectedGeneration(f, refs),
        binding = f.aid.prepareRestoreBinding(g.generation)
      old.push(new WeakRef(g.beforeRegistry))
      g.resources.preflightApply()
      g.references.preflightApply()
      g.generation.preflightApply()
      binding.preflightApply()
      g.registration.preflight()
      g.registration.apply()
      g.resources.apply()
      g.references.apply()
      g.generation.apply()
      binding.apply()
      g.references.publish()
      g.resources.publish()
      g.registration.publish()
      g.generation.publish()
      binding.publish()
      g.generation.discard()
      binding.discard()
      g.references.discard()
      g.resources.discard()
      retained.push(binding, g.generation)
    })()
  for (let index = 0; index < 4; index++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  // GroundSources intentionally pins its constructor registry in its native
  // world-admission witness. It is not an accumulated successor owner pin.
  // Keep that genuine authority live and test both later predecessor Maps.
  assert.equal(old.length, 3)
  assert.equal(
    old.slice(1).every(row => row.deref() === undefined),
    true,
    'source owner and retained terminal receipts release both non-baseline predecessor registries',
  )
  assert.equal(retained.length, 6)
  assert.equal(f.aid.readCurrentAid(f.target), 0xd0302000)
})
