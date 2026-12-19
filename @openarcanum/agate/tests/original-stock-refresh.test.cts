// SPDX-License-Identifier: GPL-3.0-or-later
// Authored host model and recipes exercise native orchestration through the real
// ScriptEngine and staged participants. This is not real ECS/source-world
// admission, native viewport parity, or an original-game runtime acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
type Pose = { mapId: string; x: number; y: number }
type Rect = { x: number; y: number; width: number; height: number }
type Holder = {
  type: 'Container' | 'Npc' | 'Pc' | 'Other'
  source: number
  flags: number
  location: Pose
  inventory: string[]
  dead: boolean
  pcAncestor: string | null
  leader: string | null
  substitute: string | null
  rect: Rect
}
type Item = {
  persistent: boolean
  parent: string | null
  location: Pose
  destroyed: boolean
  veto: boolean
  prototype?: number
}
type Log = { kind: string; id?: string; holder?: string; prototype?: number; value?: number; location?: Pose }
type World = {
  holders: Record<string, Holder>
  items: Record<string, Item>
  nextItem: number
  gold: Record<string, number>
  log: Log[]
}
type Recipe = {
  id: number
  sourceEntry: string
  name: string
  gold: { minimum: number; maximum: number }
  entries: { index: number; chance: number; prototype: number }[]
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine'; export * from './shared/scripting/ScriptApi'; export {default as OriginalStockRefresh,OriginalStockRefreshDue,originalStockRectanglesOverlap} from './server/trade/OriginalStockRefresh';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-stock-refresh.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const pose = (x = 12, y = 9): Pose => ({ mapId: 'Owned', x, y })
const rectangle = (x = 200, y = 200, width = 10, height = 10): Rect => ({ x, y, width, height })
const holder = (type: Holder['type'] = 'Container', source = 5): Holder => ({
  type,
  source,
  flags: 0,
  location: pose(),
  inventory: [],
  dead: false,
  pcAncestor: null,
  leader: null,
  substitute: null,
  rect: rectangle(),
})
const recipe = (
  pairs: readonly (readonly [number, number])[] = [],
  gold: readonly [number, number] = [0, 0],
  id = 5,
): Recipe => ({
  id,
  sourceEntry: 'owned/InvenSource.mes',
  name: 'Authored source',
  gold: { minimum: gold[0], maximum: gold[1] },
  entries: pairs.map(([chance, prototype], index) => ({ index, chance, prototype })),
})
const event = (holderId: string | null = 'stock') => ({
  kind: 'original-stock-refresh' as const,
  nativeType: 22 as const,
  holderId,
})
// Independent arithmetic oracle from the original fixed-byte receipt. Never
// import the production random helper as the expected implementation.
function draw(seed: number, first: number, last: number): { seed: number; value: number } {
  if (first === last) return { seed, value: first }
  const next = Number((BigInt(seed) * 1664525n + 1013904223n) & 0xffffffffn),
    lower = Math.min(first, last)
  return { seed: next, value: lower + (((next >>> 8) & 0x7fff) % (Math.abs(last - first) + 1)) }
}
function fixture(
  options: {
    seed?: number
    randomProfile?: string
    maxSteps?: number
    multiplayer?: 'singleplayer' | 'host' | 'client'
    editor?: boolean
    recipe?: Recipe
    world?: World
  } = {},
) {
  let world: World = options.world
    ? structuredClone(options.world)
    : {
        holders: {
          stock: holder(),
          other: holder(),
          npc: holder('Npc'),
          npcZ: holder('Npc'),
          npcA: holder('Npc'),
          pc: holder('Pc'),
          odd: holder('Other'),
        },
        items: {},
        nextItem: 1,
        gold: {},
        log: [],
      }
  const pending = new WeakMap<object, { candidate: World }>(),
    published: Log[] = [],
    observations: string[] = [],
    recipes = new Map<number, Recipe>([[5, options.recipe ?? recipe()]])
  const settings = {
    nearby: ['npcZ', 'npcA'],
    viewport: rectangle(0, 0, 100, 100),
    regions: [] as Rect[],
    spawnSeed: -123,
    createFailures: new Set<number>(),
    transferFailures: new Set<number>(),
    removeHook: undefined as undefined | ((state: World, itemId: string, holderId: string, draft: Draft) => void),
    createHook: undefined as undefined | ((state: World, itemId: string, draft: Draft) => void),
    destroyHook: undefined as undefined | ((state: World, itemId: string, draft: Draft) => void),
    equipmentHook: undefined as undefined | ((state: World, draft: Draft) => void),
    flagsHook: undefined as undefined | ((state: World, draft: Draft) => void),
  }
  const view = (draft?: Draft): World => (draft && pending.get(draft)?.candidate) || world
  const stage = (draft: Draft): World => {
    let value = pending.get(draft)
    if (!value) {
      const previous = world,
        candidate = structuredClone(world)
      value = { candidate }
      pending.set(draft, value)
      let applied = false
      draft.enlist({
        apply() {
          assert.equal(world, previous, 'host participant applies against its captured world')
          world = candidate
          applied = true
        },
        preflightRollback() {
          if (applied) assert.equal(world, candidate, 'host participant still owns its committed world')
        },
        rollback() {
          if (applied) {
            world = previous
            applied = false
          }
        },
        publish() {
          published.push(...candidate.log.slice(previous.log.length))
        },
      })
    }
    return value.candidate
  }
  const note = (draft: Draft, entry: Log): World => {
    const state = stage(draft)
    state.log.push(entry)
    return state
  }
  const stockHost: any = {
    multiplayer: options.multiplayer ?? 'singleplayer',
    editor: options.editor ?? false,
    holderType(id: string, draft: Draft) {
      observations.push(`type:${id}`)
      return view(draft).holders[id]?.type ?? null
    },
    inventorySource(id: string, draft: Draft) {
      observations.push(`source:${id}`)
      return view(draft).holders[id]!.source
    },
    containerFlags(id: string, draft: Draft) {
      observations.push(`flags:${id}`)
      return view(draft).holders[id]!.flags
    },
    isDead(id: string, draft: Draft) {
      observations.push(`dead:${id}`)
      return view(draft).holders[id]!.dead
    },
    pcAncestor(id: string, draft: Draft) {
      observations.push(`pc:${id}`)
      return view(draft).holders[id]!.pcAncestor
    },
    visibility: {
      profile: 'original-item-viewport-v1',
      objectRect8(id: string, draft: Draft) {
        observations.push(`rect8:${id}`)
        return view(draft).holders[id]!.rect
      },
      itemViewport() {
        observations.push('viewport')
        return settings.viewport
      },
    },
    nearbyNpcsOrdered(id: string) {
      observations.push(`vicinity:${id}`)
      return settings.nearby
    },
    substituteInventory(id: string, draft: Draft) {
      observations.push(`substitute:${id}`)
      const state = view(draft),
        npc = state.holders[id],
        target = npc?.substitute && state.holders[npc.substitute]
      return npc?.type === 'Npc' &&
        npc.leader === null &&
        target &&
        Math.max(Math.abs(npc.location.x - target.location.x), Math.abs(npc.location.y - target.location.y)) <= 20
        ? npc.substitute
        : null
    },
    location(id: string, draft: Draft) {
      observations.push(`pose:${id}`)
      return view(draft).holders[id]!.location
    },
    inventory(id: string, draft: Draft) {
      observations.push(`inventory:${id}`)
      const state = view(draft)
      return state.holders[id]!.inventory.map(itemId => ({ id: itemId, persistent: state.items[itemId]!.persistent }))
    },
    forceRemove(itemId: string, holderId: string, draft: Draft) {
      const state = note(draft, { kind: 'Remove28', id: itemId, holder: holderId }),
        owner = state.holders[holderId]!
      const index = owner.inventory.indexOf(itemId)
      assert.ok(index >= 0)
      owner.inventory.splice(index, 1)
      state.items[itemId]!.parent = null
      settings.removeHook?.(state, itemId, holderId, draft)
    },
    drop(itemId: string, location: Pose, draft: Draft) {
      const state = note(draft, { kind: 'drop', id: itemId, location: { ...location } })
      if (!state.items[itemId]!.destroyed) state.items[itemId]!.location = { ...location }
    },
    destroy(itemId: string, draft: Draft) {
      const state = note(draft, { kind: 'Destroy2', id: itemId })
      if (state.items[itemId]!.destroyed) return
      settings.destroyHook?.(state, itemId, draft)
      const item = state.items[itemId]!
      if (item.veto) return
      if (item.parent) {
        const owner = state.holders[item.parent]!
        owner.inventory.splice(owner.inventory.indexOf(itemId), 1)
        item.parent = null
      }
      item.destroyed = true
    },
    recipe(source: number, draft: Draft) {
      note(draft, { kind: 'recipe', value: source })
      const value = recipes.get(source)
      assert.ok(value, `authored recipe${source} exists`)
      return value
    },
    spawnOnceSeed(id: string, location: Pose, draft: Draft) {
      note(draft, { kind: 'spawnSeed', id, value: settings.spawnSeed, location: { ...location } })
      return settings.spawnSeed
    },
    clearInventorySource(id: string, draft: Draft) {
      note(draft, { kind: 'clearSource', id }).holders[id]!.source = 0
    },
    setContainerFlags(id: string, flags: number, draft: Draft) {
      const state = note(draft, { kind: 'setFlags', id, value: flags })
      state.holders[id]!.flags = flags
      settings.flagsHook?.(state, draft)
    },
    grantGold(id: string, amount: number, draft: Draft) {
      const state = note(draft, { kind: 'gold', id, value: amount })
      state.gold[id] = (state.gold[id] ?? 0) + amount
    },
    createBasicPrototype(prototype: number, location: Pose, draft: Draft) {
      const state = note(draft, { kind: 'create', prototype, location: { ...location } }),
        attempt = state.log.filter(row => row.kind === 'create').length
      if (settings.createFailures.has(attempt)) return null
      const itemId = `born:${state.nextItem++}`
      state.items[itemId] = {
        persistent: false,
        parent: null,
        location: { ...location },
        destroyed: false,
        veto: false,
        prototype,
      }
      note(draft, { kind: 'creationHooks', id: itemId, prototype })
      settings.createHook?.(state, itemId, draft)
      return itemId
    },
    transfer(itemId: string, holderId: string, draft: Draft) {
      const state = note(draft, { kind: 'transfer', id: itemId, holder: holderId })
      if (settings.transferFailures.has(Number(itemId.slice(5)))) return false
      state.holders[holderId]!.inventory.push(itemId)
      state.items[itemId]!.parent = holderId
      return true
    },
    bestEquipment(id: string, draft: Draft) {
      const state = note(draft, { kind: 'equip', id })
      settings.equipmentHook?.(state, draft)
    },
    requestHostRefresh(id: string, draft: Draft) {
      note(draft, { kind: 'hostRequest', id })
    },
  }
  const definitions = new Map<string, any>()
  definitions.set(
    'stock:seed',
    api.defineScript({
      id: 'stock:seed',
      name: 'Authored timer seed',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.schedule('stock:callback', 0.001, 0, { attacheeId: 'npc' })
        },
      },
    }),
  )
  definitions.set(
    'stock:callback',
    api.defineScript({
      id: 'stock:callback',
      name: 'Authored due SCR',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(7).value = ctx.game.random(1, 100)
          ctx.game.goldAmount(ctx.attachee)
          ctx.ui.message('authored callback')
        },
      },
    }),
  )
  let service: any
  const scriptHost: any = {
    getObject(id: string, draft?: Draft) {
      const row = view(draft).holders[id]
      return row ? { id, type: row.type } : null
    },
    isOff: () => false,
    items: { isDestroyed: (id: string, draft: Draft) => view(draft).items[id]?.destroyed === true },
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    dispatchHostEvent(value: any, draft: Draft) {
      service.dispatch(value, draft)
    },
    currency: {
      amount(id: string, draft: Draft) {
        note(draft, { kind: 'SCR', id })
        return view(draft).gold[id] ?? 0
      },
    },
    emitPresentation(effect: any) {
      published.push({ kind: 'presentation', id: effect.text })
    },
  }
  const engine = new api.ScriptEngine({
    host: scriptHost,
    resolver: { contentIdentity: 'owned-original-stock-refresh-v1', resolve: (id: string) => definitions.get(id) },
    randomProfile: options.randomProfile ?? 'original-lcg15-v1',
    seed: options.seed ?? 123,
    maxSteps: options.maxSteps,
  })
  service = new api.OriginalStockRefresh(stockHost)
  const addItem = (id: string, owner = 'stock', persistent = false, veto = false) => {
    world.items[id] = {
      persistent,
      veto,
      parent: owner,
      location: { ...world.holders[owner]!.location },
      destroyed: false,
    }
    world.holders[owner]!.inventory.push(id)
  }
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action)
  const queue = (id = 'stock', delay = 0) =>
    prepare(draft => {
      draft.enqueueHostEvent(event(id), delay)
    }).commit()
  return {
    engine,
    service,
    stockHost,
    scriptHost,
    settings,
    recipes,
    observations,
    published,
    stage,
    prepare,
    queue,
    addItem,
    approvedVisibility() {
      stockHost.visibility = {
        profile: 'approved-interest-regions-v1',
        objectRectangle(id: string, draft: Draft) {
          observations.push(`objectRectangle:${id}`)
          return view(draft).holders[id]!.rect
        },
        interestRegions(id: string) {
          observations.push(`interestRegions:${id}`)
          return settings.regions
        },
      }
    },
    world: () => world,
    snapshot: () => structuredClone(world),
    kinds: () => world.log.map(row => row.kind),
  }
}

test('false source/type/null schedule gates preserve existing events and native RNG without cancellation', () => {
  for (const id of [null, 'stock', 'npc', 'pc', 'odd', 'missing']) {
    const f = fixture()
    f.queue('stock', 100)
    f.queue('other', 200)
    if (id === 'stock' || id === 'npc') f.world().holders[id]!.source = 0
    const before = f.engine.snapshot(),
      world = f.snapshot()
    let result: unknown = 'not run'
    f.prepare(draft => {
      result = f.service.schedule(id, draft)
    }).commit()
    assert.equal(result, null, `${id} fails the native scheduling gate`)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.snapshot(), world)
  }
})

test('narrow saved schedule/due host delegates generation without fake reset/create/equipment capabilities', () => {
  const f = fixture()
  f.world().holders.npcZ!.substitute = 'stock'
  f.world().holders.npcZ!.source = 0
  const host = Object.fromEntries(
    [
      'multiplayer',
      'holderType',
      'inventorySource',
      'containerFlags',
      'isDead',
      'pcAncestor',
      'visibility',
      'nearbyNpcsOrdered',
      'substituteInventory',
    ].map(key => [key, f.stockHost[key]]),
  )
  let generated = 0
  const due = new api.OriginalStockRefreshDue(host, (id: string, draft: Draft) => {
    generated++
    f.service.generate(id, draft)
  })
  const queued = f.prepare(draft => {
    due.schedule('stock', draft)
  })
  queued.commit()
  assert.equal(f.engine.snapshot().scheduled.length, 1)
  assert.equal(generated, 0)
  f.prepare(draft => {
    draft.cancelHostEvents('original-stock-refresh', 'stock')
    due.dispatch(event(), draft)
  }).commit()
  assert.equal(generated, 1)
  assert.deepEqual(f.kinds(), ['recipe'])
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  const before = f.engine.snapshot(),
    bad = new api.OriginalStockRefreshDue(host, () => Promise.reject(Error('owned async delegate')))
  assert.throws(() => f.prepare(draft => bad.dispatch(event(), draft)), /synchronously/)
  assert.deepEqual(f.engine.snapshot(), before)
})

test('schedule cancels every same-holder type22 event and draws once before multiplayer quartering', () => {
  for (const multiplayer of ['singleplayer', 'host', 'client'] as const)
    for (const [seed, reachable] of [
      [634785765, 43200000],
      [2818394853, 43232767],
    ] as const) {
      const f = fixture({ seed, multiplayer })
      f.prepare(draft => {
        draft.enqueueHostEvent(event(), 100)
        draft.invoke({ scriptId: 'stock:seed' })
        draft.enqueueHostEvent(event('other'), 100)
        draft.enqueueHostEvent(event(), 200)
      }).commit()
      const previous = f.engine.snapshot(),
        tx = f.prepare(draft => {
          assert.equal(f.service.schedule('stock', draft), 'call:5')
        })
      assert.deepEqual(f.engine.snapshot(), previous)
      tx.commit()
      const next = f.engine.snapshot()
      assert.deepEqual(
        next.scheduled.map((row: any) => row.id),
        ['call:2', 'call:3', 'call:5'],
      )
      assert.equal(next.scheduled[2].dueMs, multiplayer === 'singleplayer' ? reachable : reachable >> 2)
      assert.equal(next.rng, draw(seed, 43200000, 86400000).seed)
      tx.rollback()
      assert.deepEqual(f.engine.snapshot(), previous)
    }
})

test('strict native rectangles defer visible stock and touching edges proceed without rescheduling', () => {
  for (const [rect, visible] of [
    [rectangle(99, 1), true],
    [rectangle(100, 1), false],
    [rectangle(-10, 1), false],
    [rectangle(1, 100), false],
    [rectangle(1, -10), false],
  ] as const) {
    const f = fixture()
    f.world().holders.stock!.rect = { ...rect }
    f.world().holders.npcZ!.substitute = 'stock'
    f.world().holders.npcZ!.source = 0
    f.queue()
    const tx = f.engine.prepareAdvance(0)
    tx.commit()
    assert.equal(f.engine.snapshot().scheduled.length, visible ? 1 : 0)
    assert.deepEqual(f.kinds(), visible ? [] : ['recipe'])
    assert.equal(f.observations.includes('vicinity:stock'), !visible)
    assert.equal(f.engine.snapshot().rng, visible ? draw(123, 43200000, 86400000).seed : 123)
  }
  assert.equal(
    api.originalStockRectanglesOverlap(rectangle(0, 0, 0, 0), rectangle(-1, -1, 2, 2)),
    true,
    'native comparisons add no positive-size prerequisite',
  )
  assert.equal(
    api.originalStockRectanglesOverlap(rectangle(2147483640, 0, 20, 10), rectangle(2147483642, 0, 1, 10)),
    false,
    'signed32 right edge wraps before comparison',
  )
})

test('approved empty and disjoint regions allow the unchanged NPC-first due path without a native viewport', () => {
  for (const regions of [[], [rectangle(0, 0, 100, 100)]]) {
    const f = fixture()
    f.approvedVisibility()
    f.settings.regions = regions
    f.world().holders.npcZ!.substitute = 'stock'
    f.world().holders.npcZ!.source = 0
    f.queue()
    f.engine.prepareAdvance(0).commit()
    assert.deepEqual(f.kinds(), ['recipe'])
    assert.deepEqual(f.engine.snapshot().scheduled, [])
    assert.equal(f.engine.snapshot().rng, 123)
    assert.deepEqual(
      f.observations.filter(value => /^(objectRectangle|interestRegions):/.test(value)),
      ['objectRectangle:stock', 'interestRegions:stock'],
    )
    assert.ok(
      !f.observations.some(value => value === 'viewport' || value.startsWith('rect8:')),
      'modern policy never calls native viewport capabilities',
    )
    assert.ok(
      f.observations.indexOf('source:npcZ') < f.observations.lastIndexOf('pose:stock'),
      'source0 NPC due finishes before Container generation',
    )
  }
})

test('approved multiple or reordered regions reschedule visible stock without NPC or generation work', () => {
  const cases = [
    [rectangle(0, 0, 100, 100), rectangle(190, 190, 30, 30)],
    [rectangle(190, 190, 30, 30), rectangle(0, 0, 100, 100)],
  ]
  const results: unknown[] = []
  for (const regions of cases) {
    const f = fixture({ recipe: recipe([[100, 12001]]) })
    f.approvedVisibility()
    f.settings.regions = regions
    f.addItem('kept')
    f.stockHost.nearbyNpcsOrdered = () => {
      throw Error('visible stock must not inspect NPCs')
    }
    f.stockHost.isDead = () => {
      throw Error('visible stock must not inspect life')
    }
    f.queue()
    f.engine.prepareAdvance(0).commit()
    assert.equal(f.engine.snapshot().scheduled.length, 1)
    assert.equal(f.engine.snapshot().rng, draw(123, 43200000, 86400000).seed)
    assert.deepEqual(f.kinds(), [])
    assert.deepEqual(f.world().holders.stock!.inventory, ['kept'])
    assert.equal(f.world().items.kept!.destroyed, false)
    assert.ok(
      !f.observations.some(value => /^(vicinity|dead|pc|inventory|pose|substitute):/.test(value)),
      'visible policy stops before NPC and generation capabilities',
    )
    results.push(f.engine.snapshot())
  }
  assert.deepEqual(
    results[0],
    results[1],
    'region encounter order does not affect visible scheduling or saved native RNG',
  )
})

test('approved geometry uses ordinary positive fractional rectangles and does not wrap signed32 edges', () => {
  for (const [object, region, visible] of [
    [rectangle(200, 200, 10, 10), rectangle(210, 200, 10, 10), false],
    [rectangle(0.25, 0.5, 1.25, 1.5), rectangle(1.5, 0.5, 1, 1), false],
    [rectangle(0.25, 0.5, 1.25, 1.5), rectangle(1.499, 0.5, 1, 1), true],
    [rectangle(2147483640, 0, 20, 10), rectangle(2147483642, 0, 1, 10), true],
  ] as const) {
    const f = fixture()
    f.approvedVisibility()
    f.world().holders.stock!.rect = { ...object }
    f.settings.regions = [{ ...region }]
    f.world().holders.npcZ!.substitute = 'stock'
    f.world().holders.npcZ!.source = 0
    f.queue()
    f.engine.prepareAdvance(0).commit()
    assert.equal(f.engine.snapshot().scheduled.length, visible ? 1 : 0)
    assert.deepEqual(f.kinds(), visible ? [] : ['recipe'])
  }
})

test('every approved region is validated before an earlier visible intersection can schedule or publish', () => {
  const invalid: unknown[] = [
    rectangle(0, 0, 0, 1),
    rectangle(0, 0, -1, 1),
    rectangle(NaN, 0),
    rectangle(0, Infinity),
    rectangle(Number.MAX_SAFE_INTEGER, 0, 10, 10),
    null,
    'not a rectangle',
  ]
  for (const region of invalid) {
    const f = fixture()
    f.approvedVisibility()
    f.settings.regions = [rectangle(190, 190, 30, 30), region as Rect]
    f.queue()
    const before = f.engine.snapshot(),
      world = f.snapshot(),
      reference = f.world()
    f.stockHost.visibility.objectRectangle = (id: string, draft: Draft) => {
      f.stage(draft).gold.stock = 777
      draft.random(1, 100)
      return f.world().holders[id]!.rect
    }
    assert.throws(() => f.engine.prepareAdvance(0), /approved interest rectangle/)
    assert.ok(f.world() === reference, 'invalid later region does not replace the host world')
    assert.deepEqual(f.snapshot(), world)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.published, [])
  }
  for (const regions of [new Array(1), Array.from({ length: 4097 }, () => rectangle()), {}]) {
    const f = fixture()
    f.approvedVisibility()
    f.stockHost.visibility.interestRegions = () => regions
    const before = f.engine.snapshot()
    assert.throws(() => f.prepare(draft => f.service.due('stock', draft)), /approved interest regions/)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.kinds(), [])
  }
})

test('invalid or async geometry faults poison the real draft and roll back earlier state, RNG and timers', async () => {
  for (const profile of ['native', 'approved'] as const)
    for (const failure of ['invalid-object', 'async-object', 'async-regions'] as const) {
      const f = fixture()
      if (profile === 'approved') f.approvedVisibility()
      f.queue('stock', 100)
      const before = f.engine.snapshot(),
        world = f.snapshot(),
        reference = f.world()
      let caught = false
      const objectName = profile === 'native' ? 'objectRect8' : 'objectRectangle',
        regionsName = profile === 'native' ? 'itemViewport' : 'interestRegions'
      f.stockHost.visibility[objectName] = (_id: string, draft: Draft) => {
        f.stage(draft).gold.stock = 888
        draft.random(1, 100)
        if (failure === 'invalid-object') return rectangle(NaN, 0)
        if (failure === 'async-object') return Promise.reject(Error('authored async geometry'))
        return rectangle()
      }
      if (failure === 'async-regions')
        f.stockHost.visibility[regionsName] = () => Promise.reject(Error('authored async regions'))
      assert.throws(
        () =>
          f.prepare(draft => {
            draft.cancelHostEvents('original-stock-refresh', 'stock')
            try {
              f.service.due('stock', draft)
            } catch {
              caught = true
            }
          }),
        failure === 'invalid-object' ? /rectangle/ : /synchronously/,
      )
      await Promise.resolve()
      assert.equal(caught, true)
      assert.ok(f.world() === reference, 'caught geometry failure cannot commit the authored staged world')
      assert.deepEqual(f.snapshot(), world)
      assert.deepEqual(f.engine.snapshot(), before)
      assert.deepEqual(f.published, [])
    }
  const f = fixture()
  f.approvedVisibility()
  f.stockHost.visibility.profile = 'unreviewed-camera-policy'
  assert.throws(() => f.prepare(draft => f.service.due('stock', draft)), /visibility capability/)
  assert.deepEqual(f.kinds(), [])
  assert.deepEqual(f.published, [])
})

test('approved rectangle accessors cannot shrink the region list and hide an invalid later region', () => {
  for (const target of ['region', 'object'] as const) {
    const f = fixture()
    f.approvedVisibility()
    let reads = 0
    const first = rectangle(190, 190, 30, 30),
      object = rectangle(200, 200),
      regions = [first, rectangle(NaN, 0)]
    f.settings.regions = regions
    const accessor = target === 'region' ? first : object
    Object.defineProperty(accessor, 'x', {
      enumerable: true,
      configurable: true,
      get() {
        reads++
        regions.length = 1
        return 190
      },
    })
    f.queue()
    const before = f.engine.snapshot(),
      reference = f.world(),
      world = f.snapshot()
    f.stockHost.visibility.objectRectangle = (id: string, draft: Draft) => {
      f.stage(draft).gold.stock = 999
      draft.random(1, 100)
      return target === 'object' ? object : f.world().holders[id]!.rect
    }
    assert.throws(() => f.engine.prepareAdvance(0), /approved interest rectangle data fields/)
    assert.equal(reads, 0, 'rejected geometry never invokes the shrinking accessor')
    assert.equal(regions.length, 2, 'invalid later region remains in the source array')
    assert.ok(f.world() === reference, 'invalid geometry preserves the exact authored world')
    assert.deepEqual(f.snapshot(), world)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.published, [])
  }
})

test('the first matching dead NPC blocks later matches; accessor failures continue in encounter order', () => {
  const dead = fixture()
  dead.world().holders.npcZ!.substitute = 'stock'
  dead.world().holders.npcZ!.dead = true
  dead.world().holders.npcA!.substitute = 'stock'
  dead.queue()
  dead.engine.prepareAdvance(0).commit()
  assert.deepEqual(dead.kinds(), [])
  assert.deepEqual(dead.engine.snapshot().scheduled, [])
  assert.deepEqual(
    dead.observations.filter(value => value.startsWith('substitute:')),
    ['substitute:npcZ'],
  )
  for (const reason of ['no-link', 'leader', 'distance'] as const) {
    const f = fixture()
    f.world().holders.npcZ!.substitute = reason === 'no-link' ? null : 'stock'
    f.world().holders.npcZ!.dead = true
    if (reason === 'leader') f.world().holders.npcZ!.leader = 'pc'
    if (reason === 'distance') f.world().holders.npcZ!.location = pose(33, 9)
    f.world().holders.npcA!.substitute = 'stock'
    f.world().holders.npcA!.source = 0
    f.queue()
    f.engine.prepareAdvance(0).commit()
    assert.deepEqual(f.kinds(), ['recipe'], reason)
    assert.deepEqual(
      f.observations.filter(value => value.startsWith('substitute:')),
      ['substitute:npcZ', 'substitute:npcA'],
    )
  }
})

test('source-zero substitute leaves its own inventory untouched and container generation follows the NPC refresh', () => {
  const f = fixture()
  f.world().holders.npcZ!.substitute = 'stock'
  f.world().holders.npcZ!.source = 0
  f.addItem('npc-kept', 'npcZ')
  f.addItem('stock-old')
  f.queue()
  f.engine.prepareAdvance(0).commit()
  assert.deepEqual(f.world().holders.npcZ!.inventory, ['npc-kept'])
  assert.equal(f.world().items['npc-kept']!.destroyed, false)
  assert.deepEqual(f.kinds(), ['Remove28', 'drop', 'Destroy2', 'recipe'])
  assert.ok(!f.kinds().includes('equip'))
  const g = fixture()
  g.world().holders.npcZ!.substitute = 'stock'
  g.recipes.set(7, recipe([], [0, 0], 7))
  g.world().holders.npcZ!.source = 7
  g.queue()
  g.engine.prepareAdvance(0).commit()
  assert.deepEqual(
    g.world().log.map(row => [row.kind, row.value ?? row.id]),
    [
      ['recipe', 7],
      ['equip', 'npcZ'],
      ['recipe', 5],
    ],
  )
})

test('current source, NPC death/recursive-PC gates and independent-container bypass consume due events correctly', () => {
  for (const gate of ['source', 'dead', 'pcAncestor'] as const) {
    const f = fixture()
    f.addItem('npc-old', 'npc')
    f.queue('npc')
    if (gate === 'source') f.world().holders.npc!.source = 0
    if (gate === 'dead') f.world().holders.npc!.dead = true
    if (gate === 'pcAncestor') f.world().holders.npc!.pcAncestor = 'pc'
    f.engine.prepareAdvance(0).commit()
    assert.deepEqual(f.kinds(), [])
    assert.deepEqual(f.engine.snapshot().scheduled, [])
    assert.deepEqual(f.world().holders.npc!.inventory, ['npc-old'])
  }
  const f = fixture()
  f.world().holders.stock!.flags = 0x400
  f.world().holders.stock!.rect = rectangle(1, 1)
  for (const name of ['objectRect8', 'itemViewport'])
    f.stockHost.visibility[name] = () => {
      throw Error(`unexpected geometry${name}`)
    }
  for (const name of ['nearbyNpcsOrdered', 'substituteInventory'])
    f.stockHost[name] = () => {
      throw Error(`unexpected geometry${name}`)
    }
  f.queue()
  f.engine.prepareAdvance(0).commit()
  assert.deepEqual(f.kinds(), ['recipe'])
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  const noMatch = fixture()
  noMatch.queue()
  noMatch.engine.prepareAdvance(0).commit()
  assert.deepEqual(noMatch.kinds(), [])
  assert.deepEqual(noMatch.engine.snapshot().scheduled, [])
})

test('46 ordered entries retain duplicates and every rate100 still consumes its own original RNG roll', () => {
  const pairs = Array.from({ length: 46 }, (_, index) => [100, 10001 + (index % 7)] as const),
    f = fixture({ seed: 0, recipe: recipe(pairs, [500, 1200]) })
  let expected = draw(0, 500, 1200)
  const gold = expected.value
  for (let index = 0; index < 46; index++) expected = draw(expected.seed, 1, 100)
  f.prepare(draft => f.service.generate('npc', draft)).commit()
  assert.equal(f.world().gold.npc, gold)
  assert.equal(f.engine.snapshot().rng, expected.seed)
  assert.deepEqual(
    f
      .world()
      .log.filter(row => row.kind === 'create')
      .map(row => row.prototype),
    pairs.map(pair => pair[1]),
  )
  assert.equal(f.world().holders.npc!.inventory.length, 46)
  assert.equal(new Set(f.world().holders.npc!.inventory).size, 46)
  assert.deepEqual(f.kinds(), [
    'recipe',
    'gold',
    ...pairs.flatMap(() => ['create', 'creationHooks', 'transfer']),
    'equip',
  ])
})

test('mixed chances use ordered rolls without normalization and equal gold ranges do not advance RNG', () => {
  const pairs = Array.from(
    { length: 46 },
    (_, index) => [[-1, 0, 1, 50, 66, 100, 101][index % 7]!, 11001 + (index % 3)] as const,
  )
  const f = fixture({ seed: 123, recipe: recipe(pairs, [-2, -2]) }),
    accepted: number[] = []
  let expected = { seed: 123, value: -2 }
  for (const [chance, prototype] of pairs) {
    expected = draw(expected.seed, 1, 100)
    if (expected.value <= chance) accepted.push(prototype)
  }
  f.prepare(draft => f.service.generate('stock', draft)).commit()
  assert.equal(f.engine.snapshot().rng, expected.seed)
  assert.equal(f.world().gold.stock, undefined)
  assert.deepEqual(
    f
      .world()
      .log.filter(row => row.kind === 'create')
      .map(row => row.prototype),
    accepted,
  )
  assert.ok(!f.kinds().includes('equip'))
})

test('generation captures source before reset hooks and captures generation pose after they finish', () => {
  const f = fixture({ recipe: recipe([[100, 12001]]) })
  f.addItem('old')
  f.recipes.set(7, recipe([[100, 17001]], [0, 0], 7))
  f.settings.removeHook = state => {
    state.holders.stock!.source = 7
    state.holders.stock!.location = pose(30, 40)
  }
  f.prepare(draft => f.service.generate('stock', draft)).commit()
  assert.deepEqual(f.world().log.find(row => row.kind === 'drop')!.location, pose())
  assert.equal(f.world().log.find(row => row.kind === 'recipe')!.value, 5)
  assert.deepEqual(
    f.world().log.find(row => row.kind === 'create'),
    { kind: 'create', prototype: 12001, location: pose(30, 40) },
  )
  assert.equal(f.world().holders.stock!.source, 7)
})

test('reset re-reads the current compacted list, preserves Persistent identities and leaves Destroy2 vetoes alive on the ground', () => {
  const f = fixture()
  f.addItem('persistent', 'stock', true)
  f.addItem('veto', 'stock', false, true)
  f.addItem('old')
  f.settings.removeHook = (state, id) => {
    if (id === 'veto') {
      state.holders.stock!.location = pose(80, 90)
      state.items.inserted = {
        persistent: false,
        veto: false,
        parent: 'stock',
        location: pose(80, 90),
        destroyed: false,
      }
      state.holders.stock!.inventory.push('inserted')
    }
  }
  f.prepare(draft => f.service.reset('stock', true, draft)).commit()
  assert.deepEqual(f.world().holders.stock!.inventory, ['persistent'])
  assert.equal(f.world().items.persistent!.parent, 'stock')
  assert.equal(f.world().items.persistent!.destroyed, false)
  assert.equal(f.world().items.veto!.parent, null)
  assert.equal(f.world().items.veto!.destroyed, false)
  assert.deepEqual(f.world().items.veto!.location, pose())
  assert.equal(f.world().items.old!.destroyed, true)
  assert.equal(f.world().items.inserted!.destroyed, true)
  assert.deepEqual(
    f.world().log.map(row => [row.kind, row.id]),
    ['veto', 'old', 'inserted'].flatMap(id => [
      ['Remove28', id],
      ['drop', id],
      ['Destroy2', id],
    ]),
  )
  assert.ok(
    f
      .world()
      .log.filter(row => row.kind === 'drop')
      .every(row => JSON.stringify(row.location) === JSON.stringify(pose())),
    'all drops use the pose captured before Remove28',
  )
  f.prepare(draft => f.service.reset('stock', false, draft)).commit()
  assert.deepEqual(f.world().holders.stock!.inventory, [])
  assert.equal(f.world().items.persistent!.destroyed, true)
  assert.deepEqual(
    f
      .world()
      .log.slice(-3)
      .map(row => [row.kind, row.id]),
    [
      ['Remove28', 'persistent'],
      ['drop', 'persistent'],
      ['Destroy2', 'persistent'],
    ],
  )
  assert.deepEqual(f.world().log.at(-2)!.location, pose(80, 90), 'a new forced reset captures the current holder pose')
})

test('reset rejects unsupported and absent holder types before observing pose or inventory', () => {
  for (const id of ['odd', 'missing'])
    for (const preservePersistent of [true, false]) {
      const f = fixture()
      f.addItem('kept', 'odd', true)
      const previousWorld = f.world(),
        previousEngine = JSON.stringify(f.engine.snapshot())
      f.stockHost.location = () => {
        throw Error('unsupported reset must not read pose')
      }
      f.stockHost.inventory = () => {
        throw Error('unsupported reset must not read inventory')
      }
      f.prepare(draft => f.service.reset(id, preservePersistent, draft)).commit()
      assert.equal(f.world() === previousWorld, true)
      assert.equal(JSON.stringify(f.engine.snapshot()) === previousEngine, true)
      assert.deepEqual(f.observations, [`type:${id}`])
      assert.equal(f.world().log.length, 0)
      assert.equal(f.published.length, 0)
      assert.equal(f.world().items.kept!.parent, 'odd')
      assert.equal(f.world().items.kept!.destroyed, false)
    }
})

test('failed creation skips transfer, failed insertion destroys after creation hooks, and later entries still run', () => {
  const f = fixture({
    recipe: recipe([
      [100, 13001],
      [100, 13002],
      [100, 13003],
    ]),
  })
  f.settings.createFailures.add(1)
  f.settings.transferFailures.add(1)
  f.prepare(draft => f.service.generate('npc', draft)).commit()
  assert.deepEqual(f.kinds(), [
    'recipe',
    'create',
    'create',
    'creationHooks',
    'transfer',
    'Destroy2',
    'create',
    'creationHooks',
    'transfer',
    'equip',
  ])
  assert.equal(f.world().items['born:1']!.destroyed, true)
  assert.equal(f.world().items['born:1']!.parent, null)
  assert.deepEqual(f.world().holders.npc!.inventory, ['born:2'])
  assert.equal(f.world().items['born:2']!.prototype, 13003)
  const g = fixture({ recipe: recipe([[100, 13001]]) })
  g.settings.transferFailures.add(1)
  g.settings.createHook = (state, id) => {
    state.items[id]!.veto = true
  }
  g.prepare(draft => g.service.generate('stock', draft)).commit()
  assert.equal(g.world().items['born:1']!.destroyed, false)
  assert.equal(g.world().items['born:1']!.parent, null)
})

test('Remove28 can destroy the detached item before outer drop/destroy calls, which then preserve its final pose', () => {
  const f = fixture()
  f.addItem('old')
  f.settings.removeHook = (state, id, _holder, draft) => {
    state.items[id]!.location = pose(70, 80)
    f.stockHost.destroy(id, draft)
  }
  f.settings.destroyHook = (state, id) => {
    state.log.push({ kind: 'actualDestroyHook', id })
  }
  f.prepare(draft => f.service.reset('stock', true, draft)).commit()
  assert.deepEqual(f.kinds(), ['Remove28', 'Destroy2', 'actualDestroyHook', 'drop', 'Destroy2'])
  assert.equal(f.world().items.old!.destroyed, true)
  assert.equal(f.world().items.old!.parent, null)
  assert.deepEqual(
    f.world().items.old!.location,
    pose(70, 80),
    'drop observes the earlier destruction and skips its position write',
  )
  assert.deepEqual(f.world().holders.stock!.inventory, [])
})

test('SpawnOnce seeds the saved native RNG, clears source then current flag, and editor/client gates precede reset', () => {
  const f = fixture({ seed: 99, recipe: recipe([[100, 14001]], [10, 20]) })
  f.world().holders.stock!.flags = 0x80000205
  f.addItem('old')
  f.settings.removeHook = state => {
    state.holders.stock!.location = pose(24, 30)
    state.holders.stock!.flags = (state.holders.stock!.flags | 0x400) >>> 0
  }
  f.prepare(draft => f.service.generate('stock', draft)).commit()
  let expected = draw(-123 >>> 0, 10, 20)
  assert.equal(f.world().gold.stock, expected.value)
  expected = draw(expected.seed, 1, 100)
  assert.equal(f.engine.snapshot().rng, expected.seed)
  assert.equal(f.world().holders.stock!.source, 0)
  assert.equal(f.world().holders.stock!.flags, 0x80000405)
  assert.deepEqual(f.world().log.find(row => row.kind === 'spawnSeed')!.location, pose(24, 30))
  assert.deepEqual(f.kinds().slice(-2), ['clearSource', 'setFlags'])
  const editor = fixture({ editor: true })
  editor.world().holders.stock!.flags = 0x200
  editor.addItem('old')
  const before = editor.snapshot()
  editor.prepare(draft => editor.service.generate('stock', draft)).commit()
  assert.deepEqual(editor.snapshot(), before)
  assert.equal(editor.engine.snapshot().rng, 123)
  const client = fixture({ multiplayer: 'client', editor: true })
  client.world().holders.stock!.flags = 0x200
  client.addItem('old')
  client.prepare(draft => client.service.generate('stock', draft)).commit()
  assert.deepEqual(client.kinds(), ['hostRequest'])
  assert.deepEqual(client.world().holders.stock!.inventory, ['old'])
  assert.equal(client.engine.snapshot().rng, 123)
  const zero = fixture()
  zero.world().holders.npc!.source = 0
  zero.addItem('old', 'npc')
  zero.prepare(draft => zero.service.generate('npc', draft)).commit()
  assert.deepEqual(zero.kinds(), ['Remove28', 'drop', 'Destroy2'])
  assert.ok(!zero.kinds().includes('equip'))
})

test('signed and unsigned native bit31 SpawnOnce words preserve the same remaining flag bits', () => {
  const states: unknown[] = []
  for (const flags of [0x80000205, 0x80000205 | 0]) {
    const f = fixture({ recipe: recipe([[100, 14001]]) })
    f.world().holders.stock!.flags = flags
    f.prepare(draft => f.service.generate('stock', draft)).commit()
    assert.equal(f.world().holders.stock!.flags, 0x80000005)
    assert.equal(f.world().holders.stock!.source, 0)
    assert.equal(f.engine.snapshot().rng, draw(-123 >>> 0, 1, 100).seed)
    assert.deepEqual(f.kinds().slice(-2), ['clearSource', 'setFlags'])
    states.push({ engine: f.engine.snapshot(), world: f.snapshot() })
  }
  assert.deepEqual(
    states[0],
    states[1],
    'signed host storage and an unsigned native word produce identical committed state',
  )
})

test('last generation-hook and final participant faults restore queue, RNG, state and publish nothing', () => {
  for (const failure of ['last-hook', 'last-participant'] as const) {
    const f = fixture({
      recipe: recipe(
        [
          [100, 15001],
          [100, 15001],
        ],
        [10, 20],
      ),
    })
    f.addItem('old', 'npc')
    f.queue('npc')
    const saved = f.engine.snapshot(),
      before = f.snapshot(),
      reference = f.world()
    if (failure === 'last-hook') {
      f.settings.equipmentHook = (_state, draft) => {
        draft.invoke({ scriptId: 'stock:callback', attacheeId: 'npc' })
        throw Error('last equipment fault')
      }
      assert.throws(() => f.engine.prepareAdvance(0), /last equipment fault/)
    } else {
      const tx = f.prepare(draft => {
        f.service.dispatch(event('npc'), draft)
        draft.cancelHostEvents('original-stock-refresh', 'npc')
        draft.invoke({ scriptId: 'stock:callback', attacheeId: 'npc' })
        draft.enlist({
          apply() {
            throw Error('final apply fault')
          },
          rollback() {},
        })
      })
      assert.throws(() => tx.commit(), /final apply fault/)
    }
    assert.equal(f.world(), reference)
    assert.deepEqual(f.snapshot(), before)
    assert.deepEqual(f.engine.snapshot(), saved)
    assert.deepEqual(f.published, [])
  }
})

test('saved/fresh and rewound due passes share SCR sequence, native RNG, candidate clock and deferred publication', () => {
  const f = fixture({ recipe: recipe([[100, 16001]], [2, 4]) })
  f.world().holders.stock!.flags = 0x400
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 1)
    draft.invoke({ scriptId: 'stock:seed' })
    draft.enqueueHostEvent(event('npc'), 1)
  }).commit()
  const saved = f.engine.snapshot(),
    before = f.snapshot(),
    reference = f.world(),
    due = f.engine.prepareAdvance(1)
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.equal(f.world(), reference)
  assert.deepEqual(f.published, [])
  due.commit()
  const result = f.engine.snapshot(),
    world = f.snapshot()
  // Native45B8C0 inserts before equal deadlines, so the NPC runs before SCR and the container.
  assert.deepEqual(f.kinds(), [
    'recipe',
    'gold',
    'create',
    'creationHooks',
    'transfer',
    'equip',
    'SCR',
    'recipe',
    'gold',
    'create',
    'creationHooks',
    'transfer',
  ])
  const npcGold = draw(123, 2, 4),
    npcRoll = draw(npcGold.seed, 1, 100),
    scriptRoll = draw(npcRoll.seed, 1, 100),
    stockGold = draw(scriptRoll.seed, 2, 4),
    stockRoll = draw(stockGold.seed, 1, 100)
  assert.deepEqual(world.gold, { npc: npcGold.value, stock: stockGold.value })
  assert.equal(result.shared.variables['stock:7'], scriptRoll.value)
  assert.equal(result.rng, stockRoll.seed)
  assert.equal(result.clockMs, 8)
  assert.deepEqual(result.scheduled, [])
  assert.deepEqual(f.published, [])
  due.rollback()
  assert.equal(f.world(), reference)
  assert.deepEqual(f.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), saved)
  const fresh = fixture({ seed: 0, recipe: recipe([[100, 16001]], [2, 4]), world: before })
  fresh.engine.prepareRestore(saved).commit()
  fresh.engine.prepareAdvance(1).commit()
  assert.deepEqual(fresh.engine.snapshot(), result)
  assert.deepEqual(fresh.snapshot(), world)
  const retry = f.engine.prepareAdvance(1)
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.engine.snapshot(), result)
  assert.deepEqual(f.snapshot(), world)
  assert.equal(f.published.filter(row => row.kind === 'presentation').length, 1)
})

test('idle delivery preserves pending deadlines and wrong saved RNG/async host failures cannot publish partial work', async () => {
  const f = fixture()
  f.prepare(draft => {
    f.service.schedule('stock', draft)
  }).commit()
  const saved = f.engine.snapshot()
  f.engine.prepareAdvance(0).commit()
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.deepEqual(f.kinds(), [])
  const legacy = fixture({ randomProfile: 'xorshift32-v1' }),
    before = legacy.engine.snapshot()
  assert.throws(
    () =>
      legacy.prepare(draft => {
        try {
          legacy.service.schedule('stock', draft)
        } catch {}
      }),
    /original saved RNG/,
  )
  assert.deepEqual(legacy.engine.snapshot(), before)
  const asyncHost = fixture({ recipe: recipe([[100, 17001]]) })
  asyncHost.stockHost.bestEquipment = () => Promise.reject(Error('async equipment'))
  const asyncBefore = asyncHost.engine.snapshot(),
    world = asyncHost.snapshot()
  assert.throws(() => asyncHost.prepare(draft => asyncHost.service.generate('npc', draft)), /synchronously/)
  await Promise.resolve()
  assert.deepEqual(asyncHost.engine.snapshot(), asyncBefore)
  assert.deepEqual(asyncHost.snapshot(), world)
  assert.deepEqual(asyncHost.published, [])
})

test('a malformed host that never compacts the reset list reaches the work limit and caught failure still poisons the draft', () => {
  const f = fixture({ maxSteps: 50000 })
  f.addItem('stuck', 'stock', false, true)
  f.queue('stock', 100)
  const previousWorld = f.world(),
    previousEngine = JSON.stringify(f.engine.snapshot())
  let attempts = 0,
    caught = false
  f.stockHost.forceRemove = (_item: string, _holder: string, draft: Draft) => {
    attempts++
    f.stage(draft).log.push({ kind: 'malformedRemove' })
    // Deliberately violate the required compaction contract. Destroy2 vetoes
    // preserve the malformed parent/list, so this iteration cannot progress.
  }
  assert.throws(
    () =>
      f.prepare(draft => {
        draft.random(1, 100)
        try {
          f.service.reset('stock', true, draft)
        } catch {
          caught = true
        }
      }),
    /inventory generation work limit/,
  )
  assert.equal(caught, true)
  assert.ok(attempts > 0 && attempts <= 4096, 'reset work is bounded without relying on the host to make progress')
  assert.equal(f.world() === previousWorld, true, 'host state never escaped preparation')
  assert.equal(
    JSON.stringify(f.engine.snapshot()) === previousEngine,
    true,
    'queue and earlier native RNG draw were discarded',
  )
  assert.equal(f.world().log.length, 0)
  assert.equal(f.published.length, 0)
})

test('recursive normal creation hooks share the same draft and depth limit discards every allocation and RNG draw', () => {
  const f = fixture({ maxSteps: 50000, recipe: recipe([[100, 18001]]) })
  f.queue('stock', 100)
  const previousWorld = f.world(),
    previousEngine = JSON.stringify(f.engine.snapshot())
  let hooks = 0,
    caught = false
  f.settings.createHook = (_state, _id, draft) => {
    hooks++
    f.service.generate('stock', draft)
  }
  assert.throws(
    () =>
      f.prepare(draft => {
        try {
          f.service.generate('stock', draft)
        } catch {
          caught = true
        }
      }),
    /recursive inventory generation limit/,
  )
  assert.equal(caught, true)
  assert.ok(hooks > 0 && hooks <= 128, 'creation reentrancy has a bounded service depth')
  assert.equal(f.world() === previousWorld, true, 'retained allocator, items and staged host log rolled back together')
  assert.equal(JSON.stringify(f.engine.snapshot()) === previousEngine, true, 'saved queue and native RNG were restored')
  assert.equal(f.world().nextItem, 1)
  assert.equal(Object.keys(f.world().items).length, 0)
  assert.equal(f.published.length, 0)
})
