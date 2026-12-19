// SPDX-License-Identifier: GPL-3.0-or-later
// Owned wire documents only. These tests grant no original Source allocation.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `export * from './shared/entity/NativeBloodPresentation';export * from './shared/entity/NativeBloodProjection';export * from './server/authority/AuthorityNativeBloodPublication';export {default as Publication}from'./server/authority/AuthorityNativeBloodPublication'`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-blood-publication.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const source = (): any => ({
  Base: {
    type: 'Scenery',
    prototype: 4048,
    flags: ['Flat', 'ClickThrough', 'NoBlock'],
    location: [99, 100],
    offset: [7, -4],
    health: { points: 987654321 },
  },
  Scenery: { flags: ['NoAutoAnimate', 'UnderAll'], respawnDelay: 777 },
  Spell: { flags: ['private'] },
  Script: { private: 'never public' },
  Visual: {
    classes: {
      current: {
        type: 'Scenery',
        artIdentityVersion: 1,
        resourcePath: 'Original/scenery/owned-blood',
        rawId: 0x40000000,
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
})
const template = () => api.nativeBloodTemplateDeclaration(source(), 4)
const row = (t: any, change: any = {}) => ({
  currentAid: 0x40000000,
  id: 'authority:blood:1',
  prototypeId: 4048,
  templateHash: t.templateHash,
  active: true,
  destroyed: false,
  visible: true,
  mapId: 'A',
  location: [12, 13],
  offset: [3, -4],
  wading: false,
  ...change,
})
test('blood declaration reads only public rendering fields and strips source health scripts and respawn data', () => {
  const raw = source(),
    first = template()
  for (const key of ['Spell', 'Script'])
    Object.defineProperty(raw, key, {
      enumerable: true,
      get() {
        throw Error('private source getter')
      },
    })
  assert.equal(api.nativeBloodTemplateDeclaration(raw, 4).templateHash, first.templateHash)
  const text = api.nativeBloodDocumentText(first.document)
  for (const field of ['health', '987654321', 'respawn', '777', 'Spell', 'private', 'Script'])
    assert.equal(text.includes(field), false, field)
  raw.Base.location = [1, 2]
  raw.Base.offset = [9, 10]
  raw.Base.flags.push('Off', 'Destroyed', 'Wading')
  assert.equal(api.nativeBloodTemplateDeclaration(raw, 4).templateHash, first.templateHash)
  const overbroad = structuredClone(first.document)
  overbroad.Scenery.respawnDelay = 1
  assert.throws(() => api.readNativeBloodTemplateDocument(overbroad), /Scenery rendering flags/)
})
test('blood audience freezes hidden poses, hides unseen maps and starts a fresh disclosure lifetime on reconnect', () => {
  const t = template(),
    pub = new api.Publication([t])
  assert.equal(pub.project([row(t, { mapId: 'B' })], 'A').objects.length, 0)
  const first = pub.project([row(t)], 'A')
  first.objects[0].location[0] = 999
  const hidden = pub.project(
    [row(t, { visible: false, mapId: 'private-map', location: [80, 81], offset: [-99, 88], wading: true })],
    'A',
  )
  assert.equal(hidden.objects[0].state, 'hidden')
  assert.deepEqual(hidden.objects[0].location, [12, 13])
  assert.deepEqual(hidden.objects[0].offset, [3, -4])
  assert.equal(hidden.objects[0].wading, false)
  assert.equal(new api.Publication([t]).project([row(t, { visible: false })], 'A').objects.length, 0)
})
test('a malformed later blood row cannot disclose an earlier candidate or corrupt retained history', () => {
  const t = template(),
    pub = new api.Publication([t])
  assert.throws(
    () => pub.project([row(t), row(t, { id: 'authority:blood:2', offset: [0.5, 0] })], 'A'),
    /invalid or duplicate/,
  )
  assert.equal(pub.project([row(t, { visible: false })], 'A').objects.length, 0)
  pub.project([row(t)], 'A')
  assert.throws(() => pub.project([], 'A'), /known retained source omitted/)
  const hidden = pub.project([row(t, { visible: false })], 'A')
  assert.deepEqual(hidden.objects[0].location, [12, 13])
  for (const id of ['authority:projectile:1', 'authority:container:1', 'authority:blood:0', 'authority:blood:4097'])
    assert.throws(() => pub.project([row(t, { id })], 'A'), /invalid or duplicate/)
})
test('blood wire timeline rejects missing retained identities, hidden movement and resurrection outside a new epoch', () => {
  const t = template(),
    pub = new api.Publication([t]),
    first = pub.project([row(t)], 'A'),
    hidden = pub.project([row(t, { visible: false })], 'A')
  api.validateNativeBloodTimeline(hidden, first, 1, 1, 2, 1)
  const moved = structuredClone(hidden)
  moved.objects[0].offset = [1, 2]
  assert.throws(() => api.validateNativeBloodTimeline(moved, first, 1, 1, 2, 1), /hidden pose changed/)
  assert.throws(
    () => api.validateNativeBloodTimeline(api.readNativeBloodSnapshot(undefined), first, 1, 1, 2, 1),
    /template catalog changed/,
  )
  const destroyed = pub.project([row(t, { visible: false, destroyed: true })], 'A')
  assert.throws(() => api.validateNativeBloodTimeline(first, destroyed, 1, 1, 3, 2), /resurrection/)
  api.validateNativeBloodTimeline(first, destroyed, 2, 1, 3, 2)
})
export type {}

test('blood v2 binds frame count, publishes current ART independently and freezes hidden animation', () => {
  const t = template(),
    pub = new api.Publication([t]),
    first = pub.project([row(t)], 'A'),
    next = pub.project([row(t, { currentAid: 0x40008000 })], 'A')
  assert.equal(next.version, 2)
  assert.equal(next.templates[0].templateHash, first.templates[0].templateHash)
  assert.equal(next.objects[0].currentAid, 0x40008000)
  api.validateNativeBloodTimeline(next, first, 1, 1, 2, 1)
  const hidden = pub.project([row(t, { visible: false, currentAid: 0x4000c000 })], 'A')
  assert.equal(hidden.objects[0].currentAid, 0x40008000)
  const leaked = structuredClone(hidden)
  leaked.objects[0].currentAid = 0x4000c000
  assert.throws(() => api.validateNativeBloodTimeline(leaked, next, 1, 1, 3, 2), /hidden pose/)
  for (const currentAid of [0x40010000, 0x40008001, 0x60000000, -1])
    assert.throws(() => pub.project([row(t, { currentAid })], 'A'), /ART frame/)
  assert.notEqual(api.nativeBloodTemplateDeclaration(source(), 3).templateHash, t.templateHash)
})
