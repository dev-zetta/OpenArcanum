// SPDX-License-Identifier: GPL-3.0-or-later
// Owned public presentation only; no retail payloads or inventory permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './shared/entity/NativeContainerPresentation';
    export * from './shared/entity/NativeContainerProjection'; export * from './server/authority/AuthorityNativeContainerPublication';
    export {default as Publication} from './server/authority/AuthorityNativeContainerPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-container-publication.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function source(): any {
  return {
    Base: {
      type: 'Container',
      prototype: 300001,
      flags: ['NoBlock', 'Inventory'],
      location: [80, 81],
      offset: [7, -4],
      nameIndex: 1200,
      health: { points: 987654321 },
      privateSource: 'never-public',
    },
    Visual: {
      classes: {
        current: {
          type: 'Container',
          artIdentityVersion: 1,
          resourcePath: 'Original/container/owned-pile',
          rawId: 0x70000000,
          stage: 'North',
          rotation: 0,
          frame: 0,
          palette: 0,
          variant: 0,
          flipped: false,
          originalFlags: 0,
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
    Container: {
      flags: ['Locked'],
      keyId: 999,
      inventory: [{ id: 'private-child', slot: 0 }],
      inventoryIndex: 1,
      inventorySource: 777,
    },
    Item: { parent: 'private-owner' },
    Script: { attachments: ['private-script'] },
  }
}
const template = () => api.nativeContainerTemplateDeclaration(source())
const row = (declaration: any, change: any = {}) => ({
  id: 'authority:container:1',
  prototypeId: declaration.prototypeId,
  templateHash: declaration.templateHash,
  active: true,
  destroyed: false,
  visible: true,
  mapId: 'A',
  location: [12, 13],
  offset: [7, -4],
  wading: false,
  ...change,
})
const snapshot = (declaration: any, change: any = {}) => ({
  version: 1,
  templates: [structuredClone(declaration)],
  objects: [
    {
      id: 'authority:container:1',
      prototypeId: declaration.prototypeId,
      templateHash: declaration.templateHash,
      mapId: 'A',
      location: [12, 13],
      offset: [7, -4],
      wading: false,
      state: 'visible',
      ...change,
    },
  ],
})

test('Container declaration hashes canonical public data without reading private inventory, locks or scripts', () => {
  const raw = source(),
    first = template(),
    text = api.nativeContainerDocumentText(first.document)
  for (const key of ['Container', 'Item', 'Script'])
    Object.defineProperty(raw, key, {
      enumerable: true,
      get() {
        throw Error('private component read')
      },
    })
  assert.equal(api.nativeContainerTemplateDeclaration(raw).templateHash, first.templateHash)
  assert.equal(first.templateHash, createHash('sha256').update(text).digest('hex'))
  assert.equal(Object.keys(first.document).join(','), 'Base,Visual')
  for (const privateText of ['private', 'inventory', 'keyId', 'Locked', '987654321', 'health', 'attachments', 'parent'])
    assert.equal(text.includes(privateText), false)
  const changed = source()
  changed.Base.location = [90, 91]
  changed.Base.offset = [-9, 9]
  changed.Base.flags.push('Destroyed', 'Off', 'Wading')
  changed.Container.inventory = []
  assert.equal(api.nativeContainerTemplateDeclaration(changed).templateHash, first.templateHash)
})

test('Container publisher discloses only visible active-map births and separately bounds unseen private records', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration])
  const privateRows = Array.from({ length: 4097 }, (_, index) =>
    row(declaration, { id: `private:${index}`, visible: false, location: [99, 99] }),
  )
  privateRows.push(
    row(declaration, { id: 'other-map', mapId: 'B' }),
    row(declaration, { id: 'future', active: false, visible: false }),
    row(declaration, { id: 'destroyed', destroyed: true, visible: false }),
  )
  assert.equal(publisher.project(privateRows, 'A').objects.length, 0)
  const disclosed = publisher.project([...privateRows, row(declaration)], 'A')
  assert.equal(disclosed.objects.length, 1)
  assert.equal(disclosed.objects[0].state, 'visible')
  assert.equal(JSON.stringify(disclosed).includes('private:'), false)
})

test('Container hidden, destroyed and inactive rows freeze the last public pose; visible updates remain explicit', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration]),
    first = publisher.project([row(declaration)], 'A')
  for (const [state, change] of [
    ['hidden', {}],
    ['destroyed', { destroyed: true }],
    ['inactive', { active: false }],
  ] as const) {
    const result = publisher.project(
      [
        row(declaration, {
          visible: false,
          mapId: 'private-map',
          location: [101, 102],
          offset: [-44, 55],
          wading: true,
          ...change,
        }),
      ],
      'A',
    )
    assert.equal(result.objects[0].state, state)
    assert.equal(result.objects[0].mapId, 'A')
    assert.equal(result.objects[0].location.join(','), first.objects[0].location.join(','))
    assert.equal(result.objects[0].offset.join(','), '7,-4')
    assert.equal(result.objects[0].wading, false)
  }
  const moved = publisher.project([row(declaration, { location: [22, 23], offset: [-8, 6], wading: true })], 'A')
  assert.equal(moved.objects[0].state, 'visible')
  assert.equal(moved.objects[0].location.join(','), '22,23')
  assert.equal(moved.objects[0].wading, true)
})

test('Container reconnects know no currently hidden identity and caller mutation cannot poison retained history', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration]),
    result = publisher.project([row(declaration)], 'A')
  result.objects[0].location[0] = 99
  result.templates[0].document.Base.nameIndex = 888
  declaration.document.Base.nameIndex = 999
  const hidden = publisher.project([row(declaration, { visible: false })], 'A')
  assert.equal(hidden.objects[0].location[0], 12)
  assert.equal(hidden.templates[0].document.Base.nameIndex, 1200)
  assert.equal(new api.Publication([template()]).project([row(template(), { visible: false })], 'A').objects.length, 0)
  publisher.clear()
  assert.equal(publisher.project([row(declaration, { visible: false })], 'A').objects.length, 0)
})

test('Container publisher rejects malformed later rows atomically before changing disclosure history', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration])
  for (const change of [
    { templateHash: '0'.repeat(64) },
    { inventory: [] },
    { parent: 'private' },
    { keyId: 1 },
    { health: 10 },
    { visible: true, destroyed: true },
    { active: false },
    { offset: [0.5, 0] },
    { location: Array(2) },
    { id: 'authority:container:1' },
  ]) {
    assert.throws(
      () => publisher.project([row(declaration), row(declaration, { id: 'bad-later', ...change })], 'A'),
      /invalid or duplicate/,
    )
    assert.equal(publisher.project([row(declaration, { visible: false })], 'A').objects.length, 0)
  }
  const first = publisher.project([row(declaration)], 'A')
  assert.throws(() => publisher.project([], 'A'), /known retained source omitted/)
  assert.equal(
    publisher.project([row(declaration, { visible: false })], 'A').objects[0].location[0],
    first.objects[0].location[0],
  )
})

test('Container lifetime budget counts all known states and failure at4097 does not announce the extra identity', () => {
  const declaration = template(),
    publisher = new api.Publication([declaration]),
    records = Array.from({ length: 4096 }, (_, index) => row(declaration, { id: `budget:${index}` }))
  assert.equal(api.NATIVE_CONTAINER_OBJECT_LIMIT, 4096)
  assert.equal(publisher.project(records, 'A').objects.length, 4096)
  const hidden = records.map(value => ({ ...value, visible: false })),
    extra = row(declaration, { id: 'budget:extra' })
  assert.throws(
    () => publisher.project([...hidden, extra], 'A'),
    (error: any) =>
      error instanceof api.NativeContainerAudienceLimitError &&
      error.code === 'NATIVE_CONTAINER_AUDIENCE_LIMIT' &&
      error.limit === 4096 &&
      error.identities === 4097,
  )
  const retained = publisher.project([...hidden, { ...extra, visible: false }], 'A')
  assert.equal(retained.objects.length, 4096)
  assert.equal(
    retained.objects.some((value: any) => value.id === extra.id),
    false,
  )
  assert.throws(
    () => publisher.project([...hidden, extra, row(declaration, { id: 'bad', inventorySource: 99 })], 'A'),
    (error: any) =>
      !(error instanceof api.NativeContainerAudienceLimitError) && /invalid or duplicate/.test(error.message),
  )
})

test('Container codec rejects private fields, malformed selectors, unknown state and sparse or accessor wire arrays', () => {
  const declaration = template(),
    changes: ((value: any) => void)[] = [
      value => {
        value.objects[0].inventory = []
      },
      value => {
        value.objects[0].locked = false
      },
      value => {
        value.objects[0].itemId = 'private'
      },
      value => {
        value.objects[0].state = 'ground'
      },
      value => {
        value.objects[0].location = [-1, 0]
      },
      value => {
        value.objects[0].offset = [0x80000000, 0]
      },
      value => {
        value.objects[0].mapId = '../private'
      },
      value => {
        value.objects[0].templateHash = '0'.repeat(64)
      },
      value => {
        value.templates.push(value.templates[0])
      },
      value => {
        value.objects.push(value.objects[0])
      },
      value => {
        value.templates[0].document.Container = {}
      },
      value => {
        value.templates[0].type = 'Food'
      },
      value => {
        value.objects[0].location = Array(2)
      },
      value => {
        value.objects = Array(1)
      },
      value => {
        value.templates = Array(1)
      },
    ]
  for (const change of changes) {
    const value = snapshot(declaration)
    change(value)
    assert.throws(() => api.readNativeContainerSnapshot(value), /Invalid authoritative native container/)
  }
  let reads = 0
  for (const target of ['snapshot', 'row', 'array']) {
    const value = snapshot(declaration),
      object = target === 'snapshot' ? value : target === 'row' ? value.objects[0] : value.objects,
      key = target === 'snapshot' ? 'objects' : target === 'row' ? 'location' : '0'
    Object.defineProperty(object, key, {
      enumerable: true,
      get() {
        reads++
        throw Error('wire getter must not run')
      },
    })
    assert.throws(() => api.readNativeContainerSnapshot(value), /Invalid authoritative native container/)
  }
  assert.equal(reads, 0)
})

test('Container timeline requires visible first disclosure, retains every identity and freezes hidden pose', () => {
  const declaration = template(),
    first = snapshot(declaration)
  for (const state of ['hidden', 'destroyed', 'inactive'])
    assert.throws(
      () => api.validateNativeContainerTimeline(snapshot(declaration, { state }), undefined, 1),
      /first disclosure/,
    )
  api.validateNativeContainerTimeline(snapshot(declaration, { state: 'hidden' }), first, 1, 1, 2, 1)
  assert.throws(
    () => api.validateNativeContainerTimeline({ ...first, objects: [] }, first, 2, 1, 2, 1),
    /retained identity changed or omitted/,
  )
  assert.throws(
    () =>
      api.validateNativeContainerTimeline(
        snapshot(declaration, { state: 'hidden', location: [99, 99] }),
        first,
        2,
        1,
        2,
        1,
      ),
    /hidden pose changed/,
  )
})

test('Container resurrection/deactivation needs checkpoint epoch and retained future replay needs a later revision', () => {
  const declaration = template(),
    visible = snapshot(declaration),
    destroyed = snapshot(declaration, { state: 'destroyed' }),
    inactive = snapshot(declaration, { state: 'inactive' })
  assert.throws(
    () => api.validateNativeContainerTimeline(visible, destroyed, 1, 1, 3, 2),
    /resurrection outside checkpoint epoch/,
  )
  api.validateNativeContainerTimeline(visible, destroyed, 2, 1, 3, 2)
  assert.throws(
    () => api.validateNativeContainerTimeline(inactive, visible, 1, 1, 2, 1),
    /deactivation outside checkpoint epoch/,
  )
  api.validateNativeContainerTimeline(inactive, visible, 2, 1, 2, 1)
  assert.throws(
    () => api.validateNativeContainerTimeline(visible, inactive, 2, 2, 2, 2),
    /activation requires a later revision/,
  )
  api.validateNativeContainerTimeline(visible, inactive, 2, 2, 3, 2)
  assert.throws(() => api.validateNativeContainerTimeline(visible, inactive, 1, 2, 3, 2), /ordered epoch or revision/)
})

test('Container public catalogs pin canonical hashes and permit only order changes across a connection', () => {
  const first = template(),
    other = source()
  other.Base.nameIndex++
  const second = api.nativeContainerTemplateDeclaration(other),
    publisher = new api.Publication([first, second, first])
  assert.equal(publisher.templates.length, 2)
  assert.equal(Object.isFrozen(publisher.templates[0].document.Visual.classes.current), true)
  assert.throws(() => new api.Publication([{ ...first, templateHash: '0'.repeat(64) }]), /identity or hash/)
  assert.throws(() => new api.Publication([{ ...first, inventory: [] }]), /public template definition/)
  const one = snapshot(first),
    both = { ...one, templates: [first, second] }
  assert.throws(() => api.validateNativeContainerTimeline(both, one, 1, 1, 2, 1), /template catalog changed/)
  api.validateNativeContainerTimeline({ ...both, templates: [second, first] }, both, 1, 1, 2, 1)
  const hostile = row(first)
  Object.defineProperty(hostile, 'visible', {
    enumerable: true,
    get() {
      throw Error('private callback')
    },
  })
  assert.throws(() => publisher.project([hostile], 'A'), /invalid or duplicate/)
})
