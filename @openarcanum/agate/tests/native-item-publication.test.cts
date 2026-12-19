// SPDX-License-Identifier: GPL-3.0-or-later
// Owned public rendering fixtures; no original game payloads.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './shared/entity/NativeItemPresentation';
    export * from './shared/entity/NativeItemProjection'; export * from './server/authority/AuthorityNativeItemPublication';
    export {default as Publication} from './server/authority/AuthorityNativeItemPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-item-publication.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

function source(type = 'Food', prototype = 100001) {
  return {
    Base: {
      type,
      prototype,
      flags: ['Flat', 'NoBlock', 'Inventory'],
      location: [80, 81],
      offset: [7, -4],
      nameIndex: 3608,
      descIndex: 10057,
      material: 4,
      soundEffect: 3,
      category: 1,
      health: { points: 10, damage: 2 },
      privateScript: 'secret-source-hook',
    },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          category: type,
          subcat: 'Base',
          number: 1,
          display: 'Ground',
          stage: 'North',
          frame: 0,
          rotation: 0,
          palette: 0,
          artIdentityVersion: 1,
          rawId: 0x60100000,
          resourcePath: 'Original/items/owned-herb',
          iso: { x: 1, y: 2, z: 0 },
        },
        inventory: { privateInventoryArt: 'not-the-ground-template' },
      },
      render: { flags: [], alpha: 1, color: '#ffffff', scale: 1 },
      light: { flags: [], color: '#ffffff', radius: 1 },
      privateCache: 'not-public',
    },
    Item: { parent: 'private-stock-holder', invLocation: 79, weight: 1, flags: [], secret: 'private-item-data' },
    [type]: type === 'Gold' ? { quantity: 987654321 } : { privateEffect: 'private-family-data' },
    Script: { attachments: [{ secret: 'private-attachment' }] },
  }
}
function template(type = 'Food', prototype = 100001) {
  return api.nativeItemTemplateDeclaration(source(type, prototype))
}
function row(declaration: any, change: Record<string, unknown> = {}) {
  return {
    id: 'authority:item:1',
    prototypeId: declaration.prototypeId,
    templateHash: declaration.templateHash,
    active: true,
    destroyed: false,
    ground: true,
    mapId: 'public-map',
    location: [70, 71],
    offset: [7, -4],
    wading: false,
    ...change,
  }
}
function publicSnapshot(declaration: any, change: Record<string, unknown> = {}) {
  return {
    version: 1,
    templates: [declaration],
    objects: [
      {
        id: 'authority:item:1',
        prototypeId: declaration.prototypeId,
        templateHash: declaration.templateHash,
        mapId: 'public-map',
        location: [70, 71],
        offset: [7, -4],
        wading: false,
        state: 'ground',
        ...change,
      },
    ],
  }
}

test('public source factory hashes only canonical Base/Visual and excludes private item, Gold and attachment data', () => {
  const raw = source('Gold', 9076),
    declaration = api.nativeItemTemplateDeclaration(raw),
    text = api.nativeItemDocumentText(declaration.document)
  assert.deepEqual(Object.keys(declaration.document), ['Base', 'Visual'])
  assert.deepEqual(declaration.document.Base.location, [0, 0])
  assert.deepEqual(declaration.document.Base.offset, [0, 0])
  assert.deepEqual(declaration.document.Base.flags, ['Dynamic', 'Flat', 'NoBlock'])
  assert.equal(declaration.templateHash, createHash('sha256').update(text).digest('hex'))
  for (const privateValue of [
    'quantity',
    '987654321',
    'private-stock-holder',
    'invLocation',
    'private-item-data',
    'private-attachment',
    'health',
    'privateInventoryArt',
    'privateCache',
  ])
    assert.equal(text.includes(privateValue), false, privateValue)
  const changed: any = structuredClone(raw)
  changed.Gold.quantity = 1
  changed.Item.parent = 'another-private-holder'
  changed.Item.invLocation = 2
  changed.Base.location = [100, 101]
  changed.Base.offset = [-99, 99]
  changed.Base.flags.push('Destroyed', 'Off', 'Wading')
  assert.equal(api.nativeItemTemplateDeclaration(changed).templateHash, declaration.templateHash)
})

test('entity convenience reads only public fields, ignores sprite cycles and produces the raw-source document', () => {
  const raw = source(),
    flags = (values: string[]) => ({ _set: new Set(values) }),
    entity: any = {
      base: { ...raw.Base, flags: flags(raw.Base.flags) },
      visual: { ...raw.Visual, render: { ...raw.Visual.render, flags: flags(raw.Visual.render.flags) } },
    }
  Object.defineProperty(entity, 'item', {
    get() {
      throw Error('private Item must not be read')
    },
  })
  Object.defineProperty(entity, 'gold', {
    get() {
      throw Error('private Gold must not be read')
    },
  })
  Object.defineProperty(entity.base, 'health', {
    get() {
      throw Error('private health must not be read')
    },
  })
  const sprite: any = {}
  sprite.cycle = sprite
  entity.visual.classes.current.sprite = sprite
  assert.deepEqual(api.nativeItemEntityTemplateDocument(entity), api.nativeItemTemplateDocument(raw))
  const old = api.nativeItemEntityTemplateDocument(entity)
  entity.base.flags._set.add('Wading')
  entity.base.location = { x: 200, y: 201 }
  assert.deepEqual(api.nativeItemEntityTemplateDocument(entity), old)
})

test('Ammo publication discloses artwork while keeping quantity subtype cache and ownership private', () => {
  const raw: any = source('Ammo', 7058)
  raw.Ammo = { quantity: 987654321, type: 0, flags: [] }
  raw.Critter = { arrowsId: 'private-cache-alias' }
  const declaration = api.nativeItemTemplateDeclaration(raw),
    publisher = new api.Publication([declaration]),
    snapshot = publisher.project([row(declaration)], 'public-map'),
    text = JSON.stringify(snapshot)
  assert.equal(api.readNativeItemSnapshot(snapshot).templates[0].type, 'Ammo')
  assert.deepEqual(Object.keys(declaration.document), ['Base', 'Visual'])
  for (const value of [
    'quantity',
    '987654321',
    'Ammo":{"',
    'arrowsId',
    'private-cache-alias',
    'private-stock-holder',
    'invLocation',
    'private-attachment',
  ])
    assert.equal(text.includes(value), false, value)
  raw.Ammo.quantity = 1
  raw.Ammo.type = 3
  raw.Critter.arrowsId = null
  raw.Item.parent = null
  assert.equal(api.nativeItemTemplateDeclaration(raw).templateHash, declaration.templateHash)
  for (const field of ['Ammo', 'Critter']) {
    const changed = structuredClone(declaration.document)
    changed[field] = raw[field]
    assert.throws(() => api.readNativeItemTemplateDocument(changed), /native item presentation/)
  }
})

test('strict document codec rejects gameplay fields, mutable pose/flags, unknown artwork and malformed scalars', () => {
  const declaration = template(),
    changes: ((value: any) => void)[] = [
      value => {
        value.Item = { parent: 'private' }
      },
      value => {
        value.Gold = { quantity: 1 }
      },
      value => {
        value.Base.health = {}
      },
      value => {
        value.Base.location = [1, 0]
      },
      value => {
        value.Base.offset = [1, 0]
      },
      value => {
        value.Base.flags.push('Inventory')
      },
      value => {
        value.Base.flags.push('Wading')
      },
      value => {
        value.Base.type = 'Armor'
      },
      value => {
        value.Visual.classes.inventory = {}
      },
      value => {
        value.Visual.classes.current.resourcePath = '../private-file'
      },
      value => {
        value.Visual.classes.current.rawId = -1
      },
      value => {
        value.Visual.classes.current.artIdentityVersion = 2
      },
      value => {
        value.Visual.render.private = true
      },
      value => {
        value.Visual.render.alpha = 'invisible'
      },
      value => {
        value.Visual.light.radius = 'large'
      },
      value => {
        value.Visual.classes.current.iso.x = Infinity
      },
    ]
  for (const change of changes) {
    const document = structuredClone(declaration.document)
    change(document)
    assert.throws(() => api.readNativeItemTemplateDocument(document), /Invalid authoritative native item presentation/)
  }
})

test('distinct reviewed MOB presentations share a prototype while retaining their own hashes', () => {
  const first = template(),
    secondRaw: any = source()
  secondRaw.Base.nameIndex = 999
  secondRaw.Visual.render.alpha = 0.5
  const second = api.nativeItemTemplateDeclaration(secondRaw),
    publisher = new api.Publication([first, second, first])
  assert.notEqual(first.templateHash, second.templateHash)
  assert.equal(publisher.templates.length, 2)
  const snapshot = publisher.project([row(first), row(second, { id: 'source-fixed-herb' })], 'public-map')
  assert.equal(snapshot.objects.length, 2)
  assert.equal(snapshot.objects[1].templateHash, second.templateHash)
  assert.equal(api.readNativeItemSnapshot(snapshot).templates.length, 2)
})

test('private births, unrelated maps and unknown retained futures are never announced', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration])
  const snapshot = publisher.project(
    [
      row(declaration, { id: 'private-held', ground: false, mapId: 'private-stock-map', location: [200, 201] }),
      row(declaration, { id: 'private-destroyed', ground: false, destroyed: true }),
      row(declaration, { id: 'private-future', ground: false, active: false }),
      row(declaration, { id: 'other-map-ground', mapId: 'other-map' }),
    ],
    'public-map',
  )
  assert.deepEqual(snapshot.objects, [])
  assert.equal(JSON.stringify(snapshot).includes('private-stock-map'), false)
})

test('private retained populations have a separate input bound from the public roster', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration]),
    records = Array.from({ length: api.NATIVE_ITEM_OBJECT_LIMIT + 1 }, (_, index) =>
      row(declaration, { id: `private:${index}`, ground: false }),
    )
  assert.deepEqual(publisher.project(records, 'public-map').objects, [])
})

test('known pickup, destruction and rewind preserve the last public pose without revealing private movement', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration]),
    initial = publisher.project([row(declaration)], 'public-map')
  const hidden = publisher.project(
    [row(declaration, { ground: false, mapId: 'secret-map', location: [199, 198], offset: [-88, 66], wading: true })],
    'public-map',
  )
  assert.deepEqual(hidden.objects[0], { ...initial.objects[0], state: 'hidden' })
  const destroyed = publisher.project(
    [row(declaration, { ground: false, destroyed: true, mapId: 'secret-map', location: [200, 200] })],
    'public-map',
  )
  assert.deepEqual(destroyed.objects[0], { ...initial.objects[0], state: 'destroyed' })
  const inactive = publisher.project(
    [row(declaration, { ground: false, active: false, mapId: 'secret-map', location: [5, 5] })],
    'public-map',
  )
  assert.deepEqual(inactive.objects[0], { ...initial.objects[0], state: 'inactive' })
  const ground = publisher.project(
    [row(declaration, { location: [90, 91], offset: [-8, 6], wading: true })],
    'public-map',
  )
  assert.equal(ground.objects[0].state, 'ground')
  assert.deepEqual(ground.objects[0].location, [90, 91])
  assert.deepEqual(ground.objects[0].offset, [-8, 6])
  assert.equal(ground.objects[0].wading, true)
})

test('late-joining or reconnected audiences learn no identities that are now held privately', () => {
  const declaration = template(),
    oldAudience = new api.Publication([declaration])
  oldAudience.project([row(declaration)], 'public-map')
  const held = row(declaration, { ground: false, mapId: 'secret-map', location: [210, 211] })
  assert.equal(oldAudience.project([held], 'public-map').objects[0].state, 'hidden')
  const newAudience = new api.Publication([declaration])
  assert.deepEqual(newAudience.project([held], 'public-map').objects, [])
  oldAudience.clear()
  assert.deepEqual(oldAudience.project([held], 'public-map').objects, [])
})

test('invalid later records cannot partly announce earlier valid records', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration])
  for (const bad of [
    row(declaration, { id: 'bad', templateHash: '0'.repeat(64) }),
    row(declaration, { id: 'bad', offset: [1.5, 0] }),
    row(declaration, { id: 'bad', quantity: 987654321 }),
    row(declaration, { id: 'bad', ownerId: 'private-stock' }),
    row(declaration, { id: 'bad', active: false }),
    row(declaration, { id: 'bad', destroyed: true }),
    row(declaration),
  ]) {
    assert.throws(
      () => publisher.project([row(declaration), bad], 'public-map'),
      /invalid or duplicate retained source record/,
    )
    assert.deepEqual(publisher.project([row(declaration, { ground: false })], 'public-map').objects, [])
  }
})

test('known source omission or changed variants reject without corrupting the retained cache', () => {
  const first = template(),
    raw: any = source()
  raw.Base.nameIndex = 999
  const second = api.nativeItemTemplateDeclaration(raw),
    publisher = new api.Publication([first, second])
  const initial = publisher.project([row(first)], 'public-map')
  assert.throws(() => publisher.project([], 'public-map'), /known retained source omitted/)
  assert.throws(() => publisher.project([row(second)], 'public-map'), /retained source identity changed/)
  assert.deepEqual(publisher.project([row(first, { ground: false })], 'public-map').objects[0], {
    ...initial.objects[0],
    state: 'hidden',
  })
})

test('caller mutation cannot alter frozen templates or future retained public poses', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration]),
    result = publisher.project([row(declaration)], 'public-map')
  result.objects[0].location[0] = 200
  result.templates[0].document.Base.nameIndex = 888
  declaration.document.Base.nameIndex = 999
  const hidden = publisher.project([row(declaration, { ground: false })], 'public-map')
  assert.deepEqual(hidden.objects[0].location, [70, 71])
  assert.equal(hidden.templates[0].document.Base.nameIndex, 3608)
  const pinned = publisher.templates[0].document.Base
  assert.equal(Object.isFrozen(publisher.templates), true)
  assert.equal(Object.isFrozen(publisher.templates[0]), true)
  assert.equal(Object.isFrozen(pinned), true)
  assert.equal(Object.isFrozen(pinned.flags), true)
  // CommonJS callers can execute in non-strict mode, where an assignment to
  // frozen data fails silently. Reflect reports the immutable write directly.
  assert.equal(Reflect.set(pinned, 'nameIndex', 777), false)
  assert.equal(pinned.nameIndex, 3608)
})

test('public object IDs remain opaque Map keys including inherited-object property names', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration])
  const snapshot = publisher.project(
    [row(declaration, { id: '__proto__' }), row(declaration, { id: 'constructor' })],
    'public-map',
  )
  assert.deepEqual(
    snapshot.objects.map((value: any) => value.id),
    ['__proto__', 'constructor'],
  )
})

test('timeline first disclosure requires ground even across an initial join or checkpoint epoch', () => {
  const declaration = template(),
    previous = publicSnapshot(declaration)
  for (const state of ['hidden', 'destroyed', 'inactive']) {
    const first = structuredClone(previous)
    first.objects[0].state = state
    assert.throws(() => api.validateNativeItemTimeline(first, undefined, 1), /first disclosure/)
    const next = structuredClone(previous)
    next.objects.push({ ...next.objects[0], id: 'never-public', state })
    assert.throws(() => api.validateNativeItemTimeline(next, previous, 2, 1, 2, 1), /first disclosure/)
  }
  const accepted = structuredClone(previous)
  accepted.objects[0].state = 'hidden'
  api.validateNativeItemTimeline(accepted, previous, 1, 1, 2, 1)
})

test('public codec rejects duplicate hashes/IDs, unknown templates, private fields and invalid native integer projections', () => {
  const declaration = template(),
    corrupt: ((value: any) => void)[] = [
      value => {
        value.templates.push(structuredClone(value.templates[0]))
      },
      value => {
        value.objects.push(structuredClone(value.objects[0]))
      },
      value => {
        value.objects[0].templateHash = '0'.repeat(64)
      },
      value => {
        value.objects[0].prototypeId++
      },
      value => {
        value.objects[0].parent = 'private-holder'
      },
      value => {
        value.objects[0].quantity = 2
      },
      value => {
        value.objects[0].inventoryLocation = 3
      },
      value => {
        value.objects[0].location = [-1, 0]
      },
      value => {
        value.objects[0].offset = [0.5, 0]
      },
      value => {
        value.objects[0].offset = [0x80000000, 0]
      },
      value => {
        value.objects[0].mapId = '../secret'
      },
      value => {
        value.objects[0].wading = 1
      },
      value => {
        value.objects[0].state = 'held'
      },
      value => {
        value.templates[0].document.Item = {}
      },
      value => {
        value.templates[0].type = 'Gold'
      },
      value => {
        value.version = 2
      },
      value => {
        value.privateAllocator = 100
      },
    ]
  for (const change of corrupt) {
    const snapshot = publicSnapshot(declaration)
    change(snapshot)
    assert.throws(() => api.readNativeItemSnapshot(snapshot), /Invalid authoritative native item/)
  }
})

test('template definitions independently verify hashes and forbid raw/private document fields', () => {
  const declaration = template()
  assert.throws(
    () => new api.Publication([{ ...declaration, templateHash: '0'.repeat(64) }]),
    /identity or hash changed/,
  )
  assert.throws(() => new api.Publication([{ ...declaration, quantity: 400 }]), /invalid public template definition/)
  assert.throws(() => new api.Publication([{ ...declaration, type: 'Gold' }]), /identity or hash changed/)
  assert.throws(() => new api.Publication([{ ...declaration, document: source() }]), /presentation/)
})

test('timeline retains hashes/IDs and forbids hidden pose changes, stale epochs and same-epoch resurrection', () => {
  const declaration = template(),
    previous = publicSnapshot(declaration),
    hidden = publicSnapshot(declaration, { state: 'hidden' })
  api.validateNativeItemTimeline(hidden, previous, 1, 1, 2, 1)
  for (const next of [
    publicSnapshot(declaration, { state: 'hidden', location: [99, 99] }),
    { ...previous, objects: [] },
  ]) {
    assert.throws(
      () => api.validateNativeItemTimeline(next, previous, 1, 1, 2, 1),
      /hidden pose changed|retained identity changed or omitted/,
    )
  }
  const destroyed = publicSnapshot(declaration, { state: 'destroyed' })
  assert.throws(
    () => api.validateNativeItemTimeline(previous, destroyed, 1, 1, 3, 2),
    /resurrection outside checkpoint epoch/,
  )
  api.validateNativeItemTimeline(publicSnapshot(declaration, { location: [100, 101] }), destroyed, 2, 1, 3, 2)
  assert.throws(() => api.validateNativeItemTimeline(hidden, previous, 1, 2, 3, 2), /ordered epoch or revision/)
  assert.throws(() => api.validateNativeItemTimeline(hidden, previous, 2, 2, 1, 2), /ordered epoch or revision/)
})

test('rewind deactivation requires a newer epoch; matching inactive birth replay requires a later normal revision', () => {
  const declaration = template(),
    ground = publicSnapshot(declaration),
    inactive = publicSnapshot(declaration, { state: 'inactive' })
  assert.throws(
    () => api.validateNativeItemTimeline(inactive, ground, 1, 1, 2, 1),
    /deactivation outside checkpoint epoch/,
  )
  api.validateNativeItemTimeline(inactive, ground, 2, 1, 2, 1)
  assert.throws(
    () => api.validateNativeItemTimeline(ground, inactive, 2, 2, 2, 2),
    /activation requires a later revision/,
  )
  api.validateNativeItemTimeline(ground, inactive, 2, 2, 3, 2)
  api.validateNativeItemTimeline(publicSnapshot(declaration, { state: 'hidden' }), inactive, 2, 2, 3, 2)
})

test('timeline rejects changed public catalogs or birth lineage while tolerating catalog row order', () => {
  const first = template(),
    raw: any = source()
  raw.Base.nameIndex = 999
  const second = api.nativeItemTemplateDeclaration(raw),
    previous = publicSnapshot(first)
  assert.throws(
    () => api.validateNativeItemTimeline({ ...previous, templates: [first, second] }, previous, 1, 1, 2, 1),
    /template catalog changed/,
  )
  const both = { ...previous, templates: [first, second] }
  api.validateNativeItemTimeline({ ...both, templates: [second, first] }, both, 1, 1, 2, 1)
  assert.throws(
    () =>
      api.validateNativeItemTimeline(
        { ...both, objects: [{ ...both.objects[0], templateHash: second.templateHash }] },
        both,
        1,
        1,
        2,
        1,
      ),
    /retained identity changed or omitted/,
  )
})

test('protocol8 lifetime identity budget counts hidden known rows and rejects atomically at4097', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration]),
    limit = api.NATIVE_ITEM_OBJECT_LIMIT
  assert.equal(limit, 4096)
  const ground = Array.from({ length: limit }, (_, index) => row(declaration, { id: 'budget:' + index }))
  assert.equal(publisher.project(ground, 'public-map').objects.length, limit)
  const held = ground.map(value => ({ ...value, ground: false, mapId: 'private-map', location: [210, 211] }))
  const hidden = publisher.project(held, 'public-map')
  assert.equal(hidden.objects.length, limit)
  assert.ok(hidden.objects.every((value: any) => value.state === 'hidden'))
  const extra = row(declaration, { id: 'new-public-after-budget' })
  assert.throws(
    () => publisher.project([...held, extra], 'public-map'),
    (error: any) =>
      error instanceof api.NativeItemAudienceLimitError &&
      error.code === 'NATIVE_ITEM_AUDIENCE_LIMIT' &&
      error.limit === limit &&
      error.identities === limit + 1,
  )
  // The failed first disclosure must not make the new private identity known.
  const unchanged = publisher.project([...held, { ...extra, ground: false }], 'public-map')
  assert.equal(unchanged.objects.length, limit)
  assert.equal(
    unchanged.objects.some((value: any) => value.id === extra.id),
    false,
  )
  assert.deepEqual(unchanged.objects[0].location, [70, 71])
  assert.throws(
    () =>
      publisher.project(
        [...held, extra, row(declaration, { id: 'invalid-source', templateHash: '0'.repeat(64) })],
        'public-map',
      ),
    (error: any) => !(error instanceof api.NativeItemAudienceLimitError) && /invalid or duplicate/.test(error.message),
    'shared source validation takes precedence over audience capacity',
  )
})
