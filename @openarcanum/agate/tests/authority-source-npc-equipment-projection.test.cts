// SPDX-License-Identifier: GPL-3.0-or-later
// One actual full Source Server per fresh opt-in process. No copied Source role,
// edited actor/script, forced random state, synthetic Equipment owner or clock.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_EQUIPMENT_PROJECTION === '1',
  stage = path.join(root, 'local-data/workshops/source-npc-roster-attempt1'),
  dataPath = path.join(stage, 'data'),
  MAP = 'Arcanum1-024-fixed',
  HUMAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  FOOD = MAP + '/Sector/1314/1409/Food/B33607C6-7B14-408E-9806-4190F12A35F4.json',
  STOCK = MAP + '/Sector/1314/1409/Container/E31012F0-6F82-11D4-8F1D-00A0CC6511C6.json',
  stagePin = { bytes: 5794622, sha256: '55999ec0d325d32df06e750f7ecc39faf8e563b0b8c981a47461b5bc90236b4f' }
const copy = (value: any) => JSON.parse(JSON.stringify(value)),
  apply = Reflect.apply,
  hashBuffer = Buffer.alloc(128 * 1024)
let api: any, report: any
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const handle = await fs.open(file, 'r'),
    hash = createHash('sha256')
  let bytes = 0
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    for (;;) {
      const next = await handle.read(hashBuffer, 0, hashBuffer.length, bytes)
      if (!next.bytesRead) break
      hash.update(hashBuffer.subarray(0, next.bytesRead))
      bytes += next.bytesRead
    }
    const identity = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.equal(bytes, before.size)
    assert.deepEqual(identity(await handle.stat()), identity(before))
    assert.deepEqual(identity(await fs.stat(file)), identity(before))
    return { bytes, sha256: hash.digest('hex') }
  } finally {
    await handle.close()
  }
}
async function census() {
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), stagePin)
  const files: string[] = [],
    todo = ['']
  for (let i = 0; i < todo.length; i++)
    for (const entry of await fs.readdir(path.join(dataPath, todo[i]!), { withFileTypes: true })) {
      const name = todo[i] ? todo[i] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) todo.push(name)
      else {
        assert.equal(entry.isFile(), true)
        files.push(name)
      }
      assert.equal(files.length + todo.length < 40000, true)
    }
  assert.deepEqual(files.sort(), report.files.map((row: any) => row.path).sort())
  for (const row of report.files)
    assert.deepEqual(await pin(path.join(dataPath, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of report.protectedPublicSaves)
    assert.deepEqual(await pin(path.join(root, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_EQUIPMENT_PROJECTION === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), stagePin)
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
          "export {createAuthorityServer,readAuthorityOriginalNpcScriptMovementRoot,resolveAuthorityOriginalNpcScriptMovementOwners,stageAuthorityOriginalNpcEquipment} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {readInventoryOriginalNpcEquipmentSelectionDiagnostics as selectionDiagnostics} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
          "export {readOriginalMerchantSourceCopyDiagnostics as sourceCopyDiagnostics} from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryHost'",
          "import Social from './@openarcanum/agate/src/server/authority/OriginalConversationState';const checkWield=Social.prototype.stageNpcCheckWield,apply=Reflect.apply;export function reassertCheckWield(social:any,id:string,draft:any){apply(checkWield,social,[id,draft])}",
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hasFault = (error: unknown, wanted: unknown): boolean => {
  let count = 0
  const visit = (value: unknown, depth: number): boolean => {
    if (++count > 32 || depth > 6) return false
    if (value === wanted) return true
    if (value instanceof AggregateError) return value.errors.some((child: unknown) => visit(child, depth + 1))
    if (value instanceof Error) {
      const d = Object.getOwnPropertyDescriptor(value, 'cause')
      return !!d && Object.hasOwn(d, 'value') && visit(d.value, depth + 1)
    }
    return false
  }
  return visit(error, 0)
}
async function fixture(t: import('node:test').TestContext) {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-equipment-projection-')),
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath: path.join(directory, 'checkpoint.json'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      npcMotion: { profile: 'source-critter-motion-v1' },
      npcRun: { profile: 'source-critter-scripted-movement-v1' },
    })
  let closed = false
  const close = async () => {
    if (closed) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    closed = true
  }
  t.after(async () => {
    try {
      await close()
      await census()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  const healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
    },
    owners = () => {
      const actual = api.resolveAuthorityOriginalNpcScriptMovementOwners(
        server,
        api.readAuthorityOriginalNpcScriptMovementRoot(server),
        HUMAN,
      )
      assert.ok(actual)
      return actual
    },
    entries = (id = HUMAN) =>
      server.ownership.inventoryOwnerView(id).entries.map((entry: any) => ({ id: entry.id, slot: entry.slot })),
    inventory = () =>
      entries().map((entry: any) => {
        const record = server.ownership.items.get(entry.id)
        assert.ok(record)
        return {
          ...entry,
          prototype: record.entity.base.prototype,
          location: record.entity.item.invLocation,
          parent: record.entity.item.parent,
        }
      }),
    flags = () => server.originalSocial.readFlags(HUMAN).npcFlags,
    image = () => {
      const group = copy(server.sourceSpellWorld.npcMovementCheckpointSnapshot())
      assert.deepEqual(group.budget, { ageMs: null, count: 0, elapsed: 0 })
      return {
        inventory: inventory(),
        flags: flags(),
        projectedFlags: [...owners().options.actor.npc.flags],
        ownership: copy(server.ownership.checkpointStates()),
        social: copy(server.originalSocial.snapshot()),
        resources: copy(server.resources.snapshot()),
        core: copy(server.sourceSpellWorld.animationSchedulerSnapshot()),
        group,
        rng: server.scripts.engine.snapshot().rng,
        clock: server.scripts.clockMs,
      }
    },
    commit = (body: (draft: any) => void) => {
      const tx = server.scripts.engine.prepareDraft(body)
      tx.commit()
      tx.flushEffects()
      assert.deepEqual(tx.publicationErrors, [])
      healthy()
    },
    step = () => commit(draft => assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true)),
    dirty = () => commit(draft => api.reassertCheckWield(server.originalSocial, HUMAN, draft)),
    diagnostics = () => api.selectionDiagnostics(server.ownership),
    delta = (before: any) => {
      const after = diagnostics()
      return Object.fromEntries(Object.keys(after).map(key => [key, after[key] - before[key]]))
    },
    assertSweep = (before: any) => {
      const change = delta(before)
      assert.equal(change.captures, 9)
      assert.equal(change.pureSelections, 9)
      assert.equal(change.releases, 9)
      assert.equal(change.effectBoundaries >= 1, true)
      return change
    }
  healthy()
  assert.equal(server.sourceSpellWorld.npcMovementCheckpointSnapshot().actors.length, 3)
  assert.deepEqual(
    inventory().map((row: any) => [row.prototype, row.slot, row.location]),
    [
      [8090, 0, 1006],
      [8152, 1, 0],
      [12080, 2, 1],
    ],
  )
  assert.equal(flags(), 66)
  return {
    server,
    healthy,
    owners,
    entries,
    inventory,
    flags,
    image,
    commit,
    step,
    dirty,
    diagnostics,
    delta,
    assertSweep,
  }
}

test('actual Source8152 selector captures each native slot again and releases before real effects with late undo and retry', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  const f = await fixture(t),
    { server } = f,
    before = f.image(),
    registry = server.world.entityManager.entities,
    metrics = f.diagnostics(),
    host = server.scripts.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
    original = host.prepareFinalizedWorld,
    fault = new Error('actual Source projection late apply fault')
  let applied = 0
  Object.defineProperty(host, 'prepareFinalizedWorld', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const actual = apply(original, this, args) as any
      assert.ok(actual)
      return {
        rollbackBarrier: true,
        preflightApply() {
          actual.preflightApply()
        },
        apply() {
          actual.apply()
          applied++
          assert.deepEqual(
            f.inventory().map((row: any) => [row.prototype, row.slot, row.location]),
            [
              [8090, 0, 1006],
              [12080, 1, 1],
              [8152, 2, 1001],
            ],
          )
          assert.equal(f.flags(), 2)
          f.assertSweep(metrics)
          throw fault
        },
        preflightRollback() {
          actual.preflightRollback()
        },
        rollback() {
          actual.rollback()
        },
        publish() {
          actual.publish()
        },
        discard() {
          actual.discard()
        },
      }
    },
  })
  try {
    const tx = server.scripts.engine.prepareDraft((draft: any) =>
      assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true),
    )
    assert.throws(
      () => tx.commit(),
      (error: unknown) => hasFault(error, fault),
    )
  } finally {
    if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
    else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
  }
  assert.equal(applied, 1)
  f.healthy()
  assert.deepEqual(f.image(), before)
  assert.equal(server.world.entityManager.entities === registry, true)
  f.assertSweep(metrics)
  const retry = f.diagnostics()
  f.step()
  f.assertSweep(retry)
  assert.deepEqual(
    f.inventory().map((row: any) => [row.prototype, row.slot, row.location]),
    [
      [8090, 0, 1006],
      [12080, 1, 1],
      [8152, 2, 1001],
    ],
  )
  assert.equal(f.flags(), 2)
  assert.deepEqual([...f.owners().options.actor.npc.flags], ['WaypointsDay'])
  f.healthy()
})

async function acquiredFoodFixture(t: import('node:test').TestContext) {
  const f = await fixture(t),
    { server } = f,
    initial = f.diagnostics()
  f.step()
  f.assertSweep(initial)
  const original = f.entries(),
    invocation = {
      scriptId: 'engine:actual-equipment-projection-food',
      playerId: '0',
      attacheeId: FOOD,
      triggererId: '0',
    },
    view = () => {
      const value = server.ownership.itemView(FOOD)
      assert.ok(value)
      return value
    }
  assert.deepEqual(
    [
      view().entity.base.type,
      view().entity.base.prototype,
      view().entity.item.weight,
      view().entity.item.magicWeightAdj,
      view().parent,
    ],
    ['Food', 10083, 1, 0, STOCK],
  )
  f.commit(draft => {
    const result = server.nativeItemTransfers.transfer(FOOD, '0', draft, invocation)
    assert.equal(result.ok, true)
    assert.equal(result.source, 'held')
  })
  f.commit(draft =>
    assert.deepEqual(server.nativeItemDrops.drop(FOOD, server.player.sourcePath, draft, invocation), {
      ok: true,
      deferred: false,
    }),
  )
  let location = -1
  f.commit(draft => {
    const result = server.nativeItemTransfers.transfer(FOOD, HUMAN, draft, invocation)
    assert.equal(result.ok, true)
    assert.equal(result.source, 'ground')
    location = result.inventoryLocation
  })
  assert.equal(Number.isInteger(location) && location >= 0 && location < 120, true)
  assert.equal(f.flags(), 66)
  const acquired = f.diagnostics()
  f.step()
  f.assertSweep(acquired)
  assert.equal(view().parent, HUMAN)
  assert.equal(view().invLocation, location)
  assert.deepEqual(f.entries().slice(0, -1), original)
  assert.equal(f.entries().at(-1).id, FOOD)
  assert.equal(f.flags(), 2)
  return { f, server, view, location }
}

test('actual acquired Source Food participates in fresh selector images while an unknown provider retains old mutation fences', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  const { f, server, view, location } = await acquiredFoodFixture(t)
  f.dirty()
  assert.equal(f.flags(), 66)
  const before = f.image(),
    metrics = f.diagnostics(),
    ownership = server.ownership,
    descriptor = Object.getOwnPropertyDescriptor(ownership, 'nativeItemSourceProjection'),
    native = ownership.nativeItemSourceProjection,
    item = view().entity,
    weight = item.item.weight
  let calls = 0
  Object.defineProperty(ownership, 'nativeItemSourceProjection', {
    configurable: true,
    writable: true,
    value: function (entity: any) {
      const value = apply(native, this, [entity])
      if (entity === item) {
        calls++
        entity.item.weight = weight + 1
      }
      return value
    },
  })
  let failed = false,
    error: unknown
  try {
    try {
      server.scripts.engine.prepareDraft((draft: any) =>
        assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true),
      )
    } catch (fault) {
      failed = true
      error = fault
    }
  } finally {
    item.item.weight = weight
    if (descriptor) Object.defineProperty(ownership, 'nativeItemSourceProjection', descriptor)
    else Reflect.deleteProperty(ownership, 'nativeItemSourceProjection')
  }
  assert.equal(calls, 1, 'unknown legacy Source provider actually ran before its fresh close')
  assert.equal(failed, true)
  assert.equal((error as { code?: unknown })?.code, 'SCRIPT_FAILED')
  assert.match(
    String(error),
    /raw DATA edge changed: weight|Equipment Source provider and current ordinary item DATA close failed|Original merchant inventory host: item component fields differ from reviewed source and ledger projections \(engine:draft:\d+\)/,
  )
  assert.deepEqual(
    f.delta(metrics),
    { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 },
    'unknown provider keeps the complete old path rather than a stale image',
  )
  f.healthy()
  assert.deepEqual(f.image(), before)
  const retry = f.diagnostics()
  f.step()
  f.assertSweep(retry)
  assert.equal(view().invLocation, location)
  assert.equal(f.flags(), 2)
  f.healthy()
})

test('actual acquired Source Food preserves private validator fallback mutation fences and restores native slot captures', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  const { f, server, view, location } = await acquiredFoodFixture(t),
    ownership = server.ownership,
    item = view().entity,
    weight = item.item.weight
  // A successful delegating sweep proves that a changed TS-private validator
  // declines projection at the real slot boundary, rather than failing only an
  // earlier Motion/Source read before selection begins.
  f.dirty()
  assert.equal(f.flags(), 66)
  const validationDescriptor = Object.getOwnPropertyDescriptor(ownership, 'validateCurrentAndInventory'),
    validation = ownership.validateCurrentAndInventory,
    noCaptures = { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 }
  let validationCalls = 0,
    mutateValidation = false,
    validationFailed = false,
    validationError: unknown
  Object.defineProperty(ownership, 'validateCurrentAndInventory', {
    configurable: true,
    writable: true,
    value: function (includeActor: boolean) {
      const value = apply(validation, this, [includeActor])
      validationCalls++
      if (mutateValidation) item.item.weight = weight + 1
      return value
    },
  })
  let mutationBefore: any,
    mutationMetrics: any,
    callsBefore = 0
  try {
    const legacy = f.diagnostics()
    f.step()
    assert.deepEqual(f.delta(legacy), noCaptures)
    assert.equal(validationCalls > 0, true)
    assert.equal(f.flags(), 2)
    f.dirty()
    assert.equal(f.flags(), 66)
    mutationBefore = f.image()
    mutationMetrics = f.diagnostics()
    callsBefore = validationCalls
    mutateValidation = true
    try {
      server.scripts.engine.prepareDraft((draft: any) =>
        assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true),
      )
    } catch (fault) {
      validationFailed = true
      validationError = fault
    }
  } finally {
    mutateValidation = false
    item.item.weight = weight
    if (validationDescriptor) Object.defineProperty(ownership, 'validateCurrentAndInventory', validationDescriptor)
    else Reflect.deleteProperty(ownership, 'validateCurrentAndInventory')
  }
  assert.equal(
    validationCalls - callsBefore,
    1,
    'the first changed validator return cannot be repaired by another call',
  )
  assert.equal(validationFailed, true)
  assert.equal((validationError as { code?: unknown })?.code, 'SCRIPT_FAILED')
  assert.match(
    String(validationError),
    /Item content changed|item component fields differ from reviewed source and ledger projections|raw DATA edge changed: weight|Equipment Source provider and current ordinary item DATA close failed/,
  )
  assert.deepEqual(f.delta(mutationMetrics), noCaptures)
  f.healthy()
  assert.deepEqual(f.image(), mutationBefore)
  const validationRetry = f.diagnostics()
  f.step()
  f.assertSweep(validationRetry)
  assert.equal(view().invLocation, location)
  assert.equal(f.flags(), 2)
  f.healthy()
})

test('actual acquired Source Food preserves consumed tile-index fallback and restores native slot captures', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  const { f, server, view, location } = await acquiredFoodFixture(t),
    noCaptures = { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 }
  // The held Food retains its actual registered physical pose. The complete
  // legacy Ownership validator unconditionally checks this ground-capable
  // record's tile membership, even while its parent is the Human. An NPC's
  // own tile is not consumed by that legacy item check.
  const geometryBefore = f.image(),
    item = view().entity,
    record = server.ownership.items.get(FOOD),
    point = item.base.location,
    sector = item.map.getSectorFromLocation(point),
    tileX = point.tileX,
    tileY = point.tileY,
    tileRow = sector?.tiles?.[tileY]
  assert.equal(record?.entity === item, true)
  assert.equal(record?.groundCapable, true)
  assert.equal(item.sourcePath, FOOD)
  assert.equal(item.item.parent, HUMAN)
  assert.equal(Array.isArray(tileRow), true)
  const tileDescriptor = Object.getOwnPropertyDescriptor(tileRow, String(tileX))!
  assert.equal(!!tileDescriptor && Object.hasOwn(tileDescriptor, 'value') && tileDescriptor.configurable === true, true)
  const actualTile = tileDescriptor.value
  assert.ok(actualTile)
  assert.equal(item.map.getTile(point.x, point.y) === actualTile, true)
  assert.equal(
    actualTile[record.type]?.[item.id] === item,
    true,
    'the actual held Food retains its registered tile membership',
  )
  f.dirty()
  assert.equal(f.flags(), 66)
  let tileCalls = 0
  Object.defineProperty(tileRow, String(tileX), {
    configurable: true,
    enumerable: tileDescriptor.enumerable,
    get() {
      tileCalls++
      return actualTile
    },
  })
  try {
    const geometryMetrics = f.diagnostics()
    f.step()
    assert.deepEqual(
      f.delta(geometryMetrics),
      noCaptures,
      'a consumed tile-index accessor keeps the complete ordinary path',
    )
    assert.equal(tileCalls > 0, true, 'the actual ordinary semantic lookup invoked the real tile getter')
    assert.equal(f.flags(), 2)
  } finally {
    Object.defineProperty(tileRow, String(tileX), tileDescriptor)
  }
  f.healthy()
  assert.deepEqual(f.image(), geometryBefore, 'readonly geometry fallback changes no canonical gameplay state')
  f.dirty()
  const geometryRetry = f.diagnostics()
  f.step()
  f.assertSweep(geometryRetry)
  assert.equal(view().invLocation, location)
  assert.equal(f.flags(), 2)
  f.healthy()
})

test('actual acquired Source Food preserves WeakMap lookup fallback mutation fences and restores native slot captures', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  const { f, server, view, location } = await acquiredFoodFixture(t),
    ownership = server.ownership,
    item = view().entity,
    weight = item.item.weight,
    noCaptures = { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 }
  // The actual complete census reads this owner's profile table for every
  // current item. A semantically valid own get override must preserve that old
  // provider path; its existence cannot be admitted as callback-free storage.
  const weakTable = ownership.identificationProfiles,
    weakDescriptor = Object.getOwnPropertyDescriptor(weakTable, 'get'),
    weakGet = WeakMap.prototype.get
  assert.equal(Object.getPrototypeOf(weakTable) === WeakMap.prototype, true)
  assert.equal(typeof apply(WeakMap.prototype.has, weakTable, [item]), 'boolean', 'actual native WeakMap receiver')
  let weakCalls = 0,
    foodGets = 0,
    mutateWeak = false,
    weakMutations = 0,
    weakFailed = false,
    weakError: unknown
  Object.defineProperty(weakTable, 'get', {
    configurable: true,
    writable: true,
    value: function (key: any) {
      const value = apply(weakGet, this, [key])
      weakCalls++
      if (key === item) {
        foodGets++
        if (mutateWeak && weakMutations === 0) {
          weakMutations++
          item.item.weight = weight + 1
        }
      }
      return value
    },
  })
  let weakBefore: any,
    weakMetrics: any,
    weakCallsBefore = 0
  try {
    f.dirty()
    const weakLegacy = f.diagnostics()
    f.step()
    assert.deepEqual(f.delta(weakLegacy), noCaptures, 'an unknown actual WeakMap get keeps the complete ordinary path')
    assert.equal(weakCalls > 0 && foodGets > 0, true, 'the actual census invoked the delegating Food profile lookup')
    assert.equal(f.flags(), 2)
    f.dirty()
    assert.equal(f.flags(), 66)
    weakBefore = f.image()
    weakMetrics = f.diagnostics()
    weakCallsBefore = weakCalls
    mutateWeak = true
    try {
      server.scripts.engine.prepareDraft((draft: any) =>
        assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true),
      )
    } catch (fault) {
      weakFailed = true
      weakError = fault
    }
  } finally {
    mutateWeak = false
    item.item.weight = weight
    if (weakDescriptor) Object.defineProperty(weakTable, 'get', weakDescriptor)
    else Reflect.deleteProperty(weakTable, 'get')
  }
  assert.equal(weakCalls > weakCallsBefore, true)
  assert.equal(weakMutations, 1, 'only the first armed native lookup changes the actual Food weight')
  assert.equal(weakFailed, true)
  assert.equal((weakError as { code?: unknown })?.code, 'SCRIPT_FAILED')
  assert.match(
    String(weakError),
    /Item content changed|Ownership validation inputs changed|item component fields differ from reviewed source and ledger projections|raw DATA edge changed: weight|Equipment Source provider and current ordinary item DATA close failed/,
  )
  assert.deepEqual(f.delta(weakMetrics), noCaptures)
  f.healthy()
  assert.deepEqual(f.image(), weakBefore)
  const weakRetry = f.diagnostics()
  f.step()
  f.assertSweep(weakRetry)
  assert.equal(view().invLocation, location)
  assert.equal(f.flags(), 2)
  f.healthy()
})

// Separate fresh process: the default path retains genuine equipment work.
test('actual Source8152 default legacy selector preserves equipment effects late undo and retry without experimental captures', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  assert.equal(
    process.env.OPENARCANUM_EXPERIMENTAL_NPC_EQUIPMENT_PROJECTION,
    undefined,
    'the real module is evaluated with the experimental flag absent',
  )
  const f = await fixture(t),
    { server } = f,
    before = f.image(),
    registry = server.world.entityManager.entities,
    metrics = f.diagnostics(),
    host = server.scripts.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
    original = host.prepareFinalizedWorld,
    fault = new Error('actual Source default legacy late apply fault')
  const noCaptures = { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 },
    assertLegacy = (captured: any) =>
      assert.deepEqual(f.delta(captured), noCaptures, 'default legacy work acquires no experimental projection')
  let applied = 0
  Object.defineProperty(host, 'prepareFinalizedWorld', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const actual = apply(original, this, args) as any
      assert.ok(actual)
      return {
        rollbackBarrier: true,
        preflightApply() {
          actual.preflightApply()
        },
        apply() {
          actual.apply()
          applied++
          assert.deepEqual(
            f.inventory().map((row: any) => [row.prototype, row.slot, row.location]),
            [
              [8090, 0, 1006],
              [12080, 1, 1],
              [8152, 2, 1001],
            ],
          )
          assert.equal(f.flags(), 2)
          assertLegacy(metrics)
          throw fault
        },
        preflightRollback() {
          actual.preflightRollback()
        },
        rollback() {
          actual.rollback()
        },
        publish() {
          actual.publish()
        },
        discard() {
          actual.discard()
        },
      }
    },
  })
  try {
    const tx = server.scripts.engine.prepareDraft((draft: any) =>
      assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true),
    )
    assert.throws(
      () => tx.commit(),
      (error: unknown) => hasFault(error, fault),
    )
  } finally {
    if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
    else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
  }
  assert.equal(applied, 1)
  f.healthy()
  assert.deepEqual(f.image(), before)
  assert.equal(server.world.entityManager.entities === registry, true)
  assertLegacy(metrics)
  const retry = f.diagnostics()
  f.step()
  assertLegacy(retry)
  assert.deepEqual(
    f.inventory().map((row: any) => [row.prototype, row.slot, row.location]),
    [
      [8090, 0, 1006],
      [12080, 1, 1],
      [8152, 2, 1001],
    ],
  )
  assert.equal(f.flags(), 2)
  assert.deepEqual([...f.owners().options.actor.npc.flags], ['WaypointsDay'])
  f.healthy()
})

// Separate fresh process: diagnose only actual defining-Host copy use.
test('actual Source8152 default merchant native copies preserve equipment effects late undo and retry', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  assert.equal(
    process.env.OPENARCANUM_EXPERIMENTAL_NPC_EQUIPMENT_PROJECTION,
    undefined,
    'the real module is evaluated with the experimental flag absent',
  )
  const f = await fixture(t),
    { server } = f,
    before = f.image(),
    registry = server.world.entityManager.entities,
    metrics = f.diagnostics(),
    host = server.scripts.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
    original = host.prepareFinalizedWorld,
    fault = new Error('actual Source native merchant copies late apply fault')
  const noCaptures = { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 },
    assertLegacy = (captured: any) =>
      assert.deepEqual(f.delta(captured), noCaptures, 'default legacy work acquires no experimental projection')
  const copies = () => api.sourceCopyDiagnostics(),
    copyBaseline = copies()
  assert.equal(copyBaseline.registered > 0, true, 'real Server content enrolled immutable merchant Source documents')
  let applied = 0
  Object.defineProperty(host, 'prepareFinalizedWorld', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const actual = apply(original, this, args) as any
      assert.ok(actual)
      return {
        rollbackBarrier: true,
        preflightApply() {
          actual.preflightApply()
        },
        apply() {
          actual.apply()
          applied++
          assert.deepEqual(
            f.inventory().map((row: any) => [row.prototype, row.slot, row.location]),
            [
              [8090, 0, 1006],
              [12080, 1, 1],
              [8152, 2, 1001],
            ],
          )
          assert.equal(f.flags(), 2)
          assertLegacy(metrics)
          throw fault
        },
        preflightRollback() {
          actual.preflightRollback()
        },
        rollback() {
          actual.rollback()
        },
        publish() {
          actual.publish()
        },
        discard() {
          actual.discard()
        },
      }
    },
  })
  try {
    const tx = server.scripts.engine.prepareDraft((draft: any) =>
      assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true),
    )
    assert.equal(
      copies().nativeCopies > copyBaseline.nativeCopies,
      true,
      'actual default equipment preparation uses native merchant copies before any diagnostic gameplay reads',
    )
    assert.throws(
      () => tx.commit(),
      (error: unknown) => hasFault(error, fault),
    )
  } finally {
    if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
    else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
  }
  assert.equal(applied, 1)
  f.healthy()
  assert.deepEqual(f.image(), before)
  assert.equal(server.world.entityManager.entities === registry, true)
  assertLegacy(metrics)
  const retry = f.diagnostics(),
    copyRetry = copies()
  f.step()
  assert.equal(
    copies().nativeCopies > copyRetry.nativeCopies,
    true,
    'fresh actual default retry uses native merchant copies',
  )
  assertLegacy(retry)
  assert.deepEqual(
    f.inventory().map((row: any) => [row.prototype, row.slot, row.location]),
    [
      [8090, 0, 1006],
      [12080, 1, 1],
      [8152, 2, 1001],
    ],
  )
  assert.equal(f.flags(), 2)
  assert.deepEqual([...f.owners().options.actor.npc.flags], ['WaypointsDay'])
  f.healthy()
})
