// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalLockGroundWorld } =
  require('./fixtures/original-lock-ground-world.cts') as import('./fixtures/original-lock-ground-world.cts').OriginalLockGroundWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalObjectLockContent';export * from './server/authority/OriginalGroundSources';export {captureFixedAllocationStructure} from './server/authority/AuthorityFixedAllocationStructure';export {default as Manager} from './shared/entity/Manager';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-object-lock-content-tests.ts',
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
async function fixture(t: import('node:test').TestContext) {
  const f = await createOriginalLockGroundWorld(api),
    bindings = { sources: f.sources, manager: f.manager },
    content = api.captureOriginalObjectLockContent(bindings)
  t.after(() => {
    content.dispose()
    f.close()
  })
  return { ...f, bindings, content }
}
const part = (entity: any) => (entity.base.type === 'Portal' ? entity.portal : entity.container)
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(object, key, descriptor)
  else Reflect.deleteProperty(object, key)
}

test('native SEC/MOB lock content preserves whole-field inheritance, explicit zero overrides and signed fields', async t => {
  const f = await fixture(t),
    rows = f.content.objects as any[]
  assert.equal(rows.length, 6)
  for (const entity of f.entities.filter((e: any) => e.base.type === 'Portal' || e.base.type === 'Container')) {
    const source = api.readOriginalObjectLockSource(f.content, entity),
      ground = f.sources.maps[0].proof.objects.find((row: any) => row.census.relativePath === entity.sourcePath)
    const prefix = entity.base.type === 'Portal' ? 'PORTAL_' : 'CONTAINER_'
    assert.equal(source.fields.flags.value, ground.effectiveFields[prefix + 'FLAGS'])
    assert.equal(source.fields.currentAid.value, ground.effectiveFields.CURRENT_AID)
    assert.equal(source.fields.difficulty.value, ground.effectiveFields[prefix + 'LOCK_DIFFICULTY'])
    for (const [name, field] of Object.entries(source.fields) as [string, any][]) {
      const nativeName =
        name === 'flags'
          ? prefix + 'FLAGS'
          : name === 'currentAid'
            ? 'CURRENT_AID'
            : prefix + ({ difficulty: 'LOCK_DIFFICULTY', keyId: 'KEY_ID', notifyNpc: 'NOTIFY_NPC' } as any)[name]
      const original = Object.hasOwn(ground.record.fields, nativeName) ? ground.record : ground.prototype
      assert.equal(field.sourceEntry, original.sourceEntry)
      assert.equal(field.sourceSha256, original.sourceSha256)
      assert.deepEqual(field.span, original.fieldSpans[nativeName])
      assert.equal(Object.isFrozen(field), true)
    }
  }
  const inherited = rows.find(row => row.type === 'Portal' && row.fields.flags.value === 0x21),
    overridden = rows.find(row => row.type === 'Portal' && row.fields.flags.value === 0)
  assert.equal(inherited.fields.flags.origin, 'prototype')
  assert.equal(inherited.fields.difficulty.value, 17)
  assert.equal(inherited.fields.difficulty.origin, 'instance')
  assert.equal(overridden.fields.flags.origin, 'instance')
  assert.equal(overridden.fields.keyId.value, 0)
  assert.equal(overridden.fields.currentAid.origin, 'instance')
  const mobile = rows.find(row => row.source.storage === 'mobile' && row.prototypeId === 3001)
  assert.equal(mobile.fields.difficulty.value, -33)
  assert.equal(mobile.fields.keyId.value, -1)
  assert.equal(mobile.fields.keyId.origin, 'prototype')
})

test('49B290 subtracts20 from the actual canonical prototype:3043 is excluded without consulting NAME', async t => {
  const f = await fixture(t),
    junk = f.content.objects.find((row: any) => row.prototypeId === 3043)
  assert.equal(junk.basicPrototype, 0xbcf)
  assert.equal(junk.lockable, false)
  assert.ok(
    f.content.objects
      .filter((row: any) => row.prototypeId !== 3043)
      .every((row: any) => row.lockable && row.basicPrototype === row.prototypeId - 20),
  )
})

test('equal content and identical source paths in another world grant no allocation membership', async t => {
  const a = await fixture(t),
    b = await fixture(t),
    first = a.entities.find((e: any) => e.base.type === 'Portal'),
    second = b.entities.find((e: any) => e.sourcePath === first.sourcePath)
  assert.equal(a.content.identity, b.content.identity)
  assert.equal(api.readOriginalObjectLockSource(a.content, second), null)
  assert.throws(() => api.assertOriginalObjectLockContent(a.content, b.bindings), /foreign Source lock world/)
  assert.throws(() => api.prepareOriginalObjectLockSourceReview(a.content, second), /captured Source lock member/)
  assert.throws(() => api.assertOriginalObjectLockContent({ ...a.content }, a.bindings), /uncaptured/)
})

test('changed scalar aliases and inherited flag contents invalidate selected field reads and passive commit fences', async t => {
  const f = await fixture(t),
    entity = f.entities.find((e: any) => e.base.type === 'Portal'),
    component = part(entity)
  for (const name of ['lockDifficulty', 'keyID', 'notifyNPC']) {
    const fence = api.prepareOriginalObjectLockSourceReview(f.content, entity),
      descriptor = Object.getOwnPropertyDescriptor(component, name),
      before = component[name]
    try {
      component[name] = before + 1
      assert.throws(() => api.readOriginalObjectLockSource(f.content, entity))
      assert.throws(() => fence.preflightApply())
    } finally {
      restore(component, name, descriptor)
    }
    fence.apply()
    fence.rollback()
  }
  const fence = api.prepareOriginalObjectLockSourceReview(f.content, entity),
    flags = component.flags._set,
    before = new Set(flags)
  try {
    flags.add('Jammed')
    assert.throws(() => api.readOriginalObjectLockSource(f.content, entity))
    assert.throws(() => fence.apply())
  } finally {
    flags.clear()
    for (const flag of before) flags.add(flag)
  }
  assert.ok(api.readOriginalObjectLockSource(f.content, entity))
})

test('same-valued cloned canonical PRO and source components cannot replace their captured defining allocations', async t => {
  const f = await fixture(t),
    entity = f.entities.find((e: any) => e.base.type === 'Portal'),
    original = f.manager.prototypes.get('2000')
  try {
    f.manager.prototypes.set('2000', Object.assign(Object.create(Object.getPrototypeOf(original)), original))
    assert.throws(() => api.readOriginalObjectLockSource(f.content, entity), /canonical|DATA/)
  } finally {
    f.manager.prototypes.set('2000', original)
  }
  const descriptor = Object.getOwnPropertyDescriptor(entity, 'portal')
  try {
    entity.portal = Object.assign(Object.create(Object.getPrototypeOf(entity.portal)), entity.portal)
    assert.throws(() => api.readOriginalObjectLockSource(f.content, entity))
  } finally {
    restore(entity, 'portal', descriptor)
  }
  assert.ok(api.readOriginalObjectLockSource(f.content, entity))
})

test('retired or pooled/reused allocations and disposed content stay revoked even when IDs and documents match', async t => {
  const f = await fixture(t),
    entity = f.entities.find((e: any) => e.base.type === 'Portal'),
    runtimeId = entity.id,
    id = entity.sourcePath,
    document = JSON.parse(f.files.get(id)!.toString()),
    fence = api.prepareOriginalObjectLockSourceReview(f.content, entity)
  f.manager.removeEntity(entity)
  assert.throws(() => fence.apply(), /lease expired/)
  const replacement = await f.manager.newEntity(runtimeId, document)
  replacement.sourcePath = id
  replacement.map = f.map
  assert.throws(() => fence.preflightApply(), /lease expired/)
  if (replacement === entity)
    assert.throws(() => api.readOriginalObjectLockSource(f.content, replacement), /lease expired/)
  else assert.equal(api.readOriginalObjectLockSource(f.content, replacement), null)
  f.content.dispose()
  assert.throws(() => api.readOriginalObjectLockSource(f.content, replacement), /disposed/)
})

test('capture rejects a preexisting initial projection mismatch and unbranded source descriptors', async t => {
  const f = await createOriginalLockGroundWorld(api)
  t.after(() => f.close())
  const entity = f.entities.find((e: any) => e.base.type === 'Container'),
    component = part(entity),
    descriptor = Object.getOwnPropertyDescriptor(component, 'lockDifficulty')
  try {
    component.lockDifficulty++
    assert.throws(
      () => api.captureOriginalObjectLockContent({ sources: f.sources, manager: f.manager }),
      /initial converted lock fields differ/,
    )
  } finally {
    restore(component, 'lockDifficulty', descriptor)
  }
  assert.throws(
    () => api.captureOriginalObjectLockContent({ sources: { ...f.sources }, manager: f.manager }),
    /uncaptured source content/,
  )
})

test('Source binding follows trusted fixed-structure protection without relaxing descriptor identity', async t => {
  const f = await fixture(t),
    entity = f.entities.find((e: any) => e.base.type === 'Portal')
  const protectedAllocation = api.captureFixedAllocationStructure(f.manager, entity)
  assert.ok(protectedAllocation)
  assert.equal(Object.getOwnPropertyDescriptor(entity, 'id')!.writable, false)
  assert.throws(() => api.readOriginalObjectLockSource(f.content, entity), /raw DATA edge changed/)
  const capturedAfterProtection = api.captureOriginalObjectLockContent(f.bindings)
  t.after(() => capturedAfterProtection.dispose())
  assert.equal(
    capturedAfterProtection.identity,
    f.content.identity,
    'same initial bytes retain metadata identity across the defining protection step',
  )
  assert.ok(api.readOriginalObjectLockSource(capturedAfterProtection, entity))
  api.prepareOriginalObjectLockSourceReview(capturedAfterProtection, entity).apply()
})
