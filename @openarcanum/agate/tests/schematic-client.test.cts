// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    built = await build({
      stdin: {
        contents:
          "export * from './client/ClientSchematicTypes';export * from './client/PrivateInventory';export {default as Session} from './client/SchematicSession';export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module)
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const view = (ready = true) => ({
  kind: 'schematics',
  supported: true,
  rows: [
    {
      id: 2000,
      label: 'Healing Salve',
      description: 'Combine two herbs.',
      kind: 'learned',
      discipline: 0,
      degree: 1,
      supported: true,
      canCraft: ready,
      ...(ready ? {} : { reason: 'Missing components.' }),
      components: [10, 6].map((requiredExpertise, i) => ({
        label: 'Herb ' + i,
        hasItem: ready,
        discipline: 0,
        requiredExpertise,
        expertise: 10,
        hasExpertise: true,
      })),
      product: 'Healing Salve',
      quantity: 5,
    },
  ],
})
const deferred = () => {
  let resolve!: (v: any) => void
  const promise = new Promise<any>(r => (resolve = r))
  return { promise, resolve }
}
function fixture() {
  const calls: string[] = [],
    inventory = { status: 'ready', known: true, items: [], revision: 2 },
    c: any = {
      stopped: false,
      ready: true,
      player: { id: '0' },
      world: {},
      schematicState: null,
      authorityState: { revision: 1, mutationRevision: 1, mapId: 'owned', mapEpoch: 1, scriptEpoch: 1 },
      events: { emit() {} },
      townmapReadReady() {
        return c.ready && !c.stopped
      },
      captureSchematicContext() {
        const world = c.world
        return () => world === c.world
      },
      assertAuthorityCommandReady() {
        if (s.busy) throw Object.assign(Error('busy'), { code: 'BUSY' })
        if (c.paused) throw Object.assign(Error('paused'), { code: 'PAUSED' })
      },
      invalidateConversation() {},
      clearContainerInspection() {},
      readPrivateInventory(v: any, r: number) {
        if (v !== inventory) throw Error('Invalid inventory')
        return { ...v, revision: r }
      },
      setInventoryState(v: any) {
        c.inventoryState = v
      },
      invalidateInventory() {
        calls.push('invalidate')
      },
      async refreshInventory() {
        calls.push('inventory')
        return inventory
      },
      authority: {
        nextId: 11,
        async schematics() {
          calls.push('read')
          return {
            ok: true,
            version: api.AUTHORITY_PROTOCOL_VERSION,
            id: 11,
            actorId: '0',
            status: 'completed',
            revision: c.authorityState.revision,
            result: view(false),
          }
        },
        async craft() {
          calls.push('craft')
          return ack()
        },
      },
    }
  const s = new api.Session(c),
    ack = () => ({
      ok: true,
      version: api.AUTHORITY_PROTOCOL_VERSION,
      id: 11,
      actorId: '0',
      status: 'completed',
      revision: 2,
      result: {
        kind: 'craft',
        schematicId: 2000,
        outputs: ['a', 'b', 'c', 'd', 'e'],
        inventory,
        schematics: view(false),
      },
    })
  s.apply(view(), 1)
  return { c, s, calls, ack }
}
test('schematic projection is detached, exact and checks native identities and readiness', () => {
  const raw = view(),
    parsed = api.readSchematicsView(raw)
  raw.rows[0]!.label = 'changed'
  assert.equal(parsed.rows[0].label, 'Healing Salve')
  assert.equal(Object.isFrozen(parsed.rows[0].components), true)
  for (const mutate of [
    (v: any) => (v.rows[0].id = 2010),
    (v: any) => (v.rows[0].components[0].hasExpertise = false),
    (v: any) => (v.rows[0].canCraft = false),
    (v: any) => v.rows.push(v.rows[0]),
    (v: any) => (v.rows[0].quantity = 257),
    (v: any) => (v.rows[0].extra = true),
  ]) {
    const bad = view()
    mutate(bad)
    assert.throws(() => api.readSchematicsView(bad))
  }
  let ran = false
  const trap = {
    get rows() {
      ran = true
      return []
    },
    kind: 'schematics',
    supported: true,
  }
  assert.throws(() => api.readSchematicsView(trap))
  assert.equal(ran, false)
  const sparse = view()
  delete (sparse.rows as any)[0]
  assert.throws(() => api.readSchematicsView(sparse))
})
test('found learning receipt requires a known found recipe and a run default', () => {
  const v = {
    kind: 'schematics',
    supported: true,
    rows: [
      {
        id: 4000,
        label: 'Found schematic',
        description: '',
        kind: 'found',
        discipline: 6,
        degree: null,
        supported: false,
        canCraft: false,
        reason: 'In development.',
        components: [],
        product: '',
        quantity: 1,
      },
    ],
  }
  const parsed = api.readSchematicsView(v)
  assert.deepEqual(api.readSchematicLearning({ schematicId: 4000, learned: true }, 'run', parsed), {
    schematicId: 4000,
    learned: true,
  })
  assert.throws(() => api.readSchematicLearning({ schematicId: 4000, learned: true }, 'skip', parsed))
  assert.throws(() => api.readSchematicLearning({ schematicId: 4010, learned: true }, 'run', parsed))
})
test('Combine accepts its preceding commit and applies private inventory and recipe readiness together', async () => {
  const f = fixture(),
    pending = deferred()
  f.c.authority.craft = () => {
    f.calls.push('craft')
    return pending.promise
  }
  const action = f.s.craft(2000)
  assert.equal(f.c.schematicState.status, 'pending')
  assert.equal(f.c.inventoryState, undefined)
  await assert.rejects(f.s.craft(2000), { code: 'BUSY' })
  f.c.authorityState.revision = f.c.authorityState.mutationRevision = 2
  f.s.observe()
  pending.resolve(f.ack())
  await action
  assert.equal(f.c.schematicState.view.rows[0].canCraft, false)
  assert.equal(f.c.inventoryState.revision, 2)
  assert.deepEqual(f.calls, ['craft'])
  assert.equal(f.s.busy, false)
})
test('lost Combine acknowledgement reads inventory and knowledge once and never retries Combine', async () => {
  const f = fixture()
  f.c.authority.craft = async () => {
    f.calls.push('craft')
    f.c.authorityState.revision = f.c.authorityState.mutationRevision = 2
    throw Error('ACK lost')
  }
  await assert.rejects(f.s.craft(2000), /ACK lost/)
  assert.deepEqual(f.calls, ['craft', 'invalidate', 'inventory', 'read'])
  assert.equal(f.c.schematicState.status, 'ready')
})
test('malformed output batches reject before inventory publication and recover read only', async () => {
  for (const change of [
    (r: any) => (r.result.outputs = ['a', 'a', 'c', 'd', 'e']),
    (r: any) => (r.result.outputs = ['a']),
    (r: any) => (r.actorId = 'observer'),
    (r: any) => (r.result.schematics.rows[0].id = 2010),
  ]) {
    const f = fixture(),
      r = f.ack()
    change(r)
    f.c.authority.craft = async () => {
      f.calls.push('craft')
      return r
    }
    await assert.rejects(f.s.craft(2000))
    assert.equal(f.c.inventoryState, undefined)
    assert.deepEqual(f.calls, ['craft', 'invalidate', 'inventory', 'read'])
  }
})
test('world epochs and retired allocations cancel pending Combine without recovery in the new world', async () => {
  for (const change of [
    (c: any) => c.authorityState.scriptEpoch++,
    (c: any) => c.authorityState.mapEpoch++,
    (c: any) => (c.world = {}),
    (c: any) => (c.player = { id: '0' }),
  ]) {
    const f = fixture(),
      p = deferred()
    f.c.authority.craft = () => p.promise
    const action = f.s.craft(2000)
    change(f.c)
    f.s.observe()
    await assert.rejects(action, { code: 'SCHEMATICS_SUPERSEDED' })
    p.resolve(f.ack())
    assert.equal(f.c.inventoryState, undefined)
    assert.deepEqual(f.calls, [])
  }
})
test('teardown cancels a hung reply and releases the session client reference', async () => {
  const f = fixture()
  f.c.authority.craft = () => new Promise(() => {})
  const action = f.s.craft(2000)
  f.s.dispose()
  await assert.rejects(action, { code: 'SCHEMATICS_SUPERSEDED' })
  assert.equal(f.s.client, null)
  assert.equal(f.c.schematicState, null)
})
test('paused reads work while Combine and stale ingredient projections never reach transport', async () => {
  const f = fixture()
  f.c.paused = true
  await assert.rejects(f.s.craft(2000), { code: 'PAUSED' })
  await f.s.refresh()
  assert.deepEqual(f.calls, ['read'])
  f.c.paused = false
  f.c.authorityState.mutationRevision = 3
  f.s.observe()
  assert.equal(f.c.schematicState.status, 'stale')
  await assert.rejects(f.s.craft(2000), { code: 'SCHEMATICS_UNAVAILABLE' })
  assert.deepEqual(f.calls, ['read'])
})
