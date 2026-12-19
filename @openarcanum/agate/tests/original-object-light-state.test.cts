// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/shared/render/OriginalObjectLightState')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/shared/render/OriginalObjectLightState.ts')],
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const ABSENT = 0xffffffff
const AMBIENT = { indoor: 0x123456, outdoor: 0x654321 }
function definition() {
  return [-1, 0, 1, 2, 3].map(slot => ({ slot: slot as -1 | 0 | 1 | 2 | 3, aid: ABSENT, flags: 0, color: 0 }))
}
function fixture() {
  const fields = definition()
  fields[0] = { slot: -1, aid: 0xb0000000, flags: 8, color: 0xaa123456 }
  fields[2] = { slot: 1, aid: 0xb0000040, flags: 0x10, color: 0x654321 }
  const initial = api.createOriginalObjectLightState(fields, 0x02000100)
  return { fields, initial, created: api.synchronizeOriginalObjectLights(initial, [100, 200], [7, -4], AMBIENT) }
}
test('base plus four literal slots create distinct owned nodes without rewriting imported fields', () => {
  const fields = definition()
  fields.forEach((row, index) => {
    row.aid = index === 1 ? 0 : 0xb0000000 + index
    row.flags = index
    row.color = 0xab234567
  })
  const before = structuredClone(fields),
    state = api.synchronizeOriginalObjectLights(
      api.createOriginalObjectLightState(fields, 0),
      [93, 99],
      [-3, 6],
      AMBIENT,
    )
  assert.deepEqual(
    state.nodes.map(node => node?.generation),
    [1, 2, 3, 4, 5],
  )
  assert.deepEqual(
    state.nodes.map(node => node?.flags),
    [0x08000000, 0x10000001, 0x20000002, 0x40000003, 0x80000004],
  )
  assert.equal(state.nodes[1]!.aid, 0, 'literal AID zero is not absent')
  assert.equal(
    state.nodes.every(node => node!.color === 0x234567),
    true,
  )
  assert.deepEqual(state.fields, before)
  assert.deepEqual(fields, before)
  assert.equal(state.renderFlags, 0x80000000)
  assert.equal(state.nextGeneration, 6)
  fields[0]!.color = 0
  assert.equal(state.fields[0]!.color, 0xab234567)
})
test('entry-captured render word governs sync and the outer refresh can clear its cache bit', () => {
  const f = fixture(),
    original = f.created
  assert.equal(api.synchronizeOriginalObjectLights(original, [9, 9], [1, 1], AMBIENT) === original, true)
  const written = api.writeOriginalObjectLightRenderFlags(original, f.initial.renderFlags & 0xf9ffffff)
  const synchronized = api.synchronizeOriginalObjectLights(written, [9, 9], [1, 1], AMBIENT)
  assert.deepEqual(synchronized.nodes[0]!.location, [100, 200], 'resync never moves an existing node')
  assert.deepEqual(synchronized.nodes[0]!.offset, [7, -4])
  assert.equal(synchronized.nodes[0]!.generation, original.nodes[0]!.generation)
  assert.equal(synchronized.renderFlags, 0x80000100)
  assert.equal(synchronized.fields[0]!.color, 0x123456, 'custom color writeback strips the unused high byte')
  assert.equal(synchronized.nodes[0]!.flags, 0x08000080)
  assert.equal(synchronized.nodes[2]!.flags, 0x20000080)
  assert.equal(synchronized.fields[0]!.flags, 0x08000080)
  assert.equal(synchronized.fields[2]!.flags, 0x20000080)
  assert.equal(original.fields[0]!.flags, 8)
  assert.equal(original.fields[2]!.flags, 0x10)
})
test('flag selectors obey native Indoor precedence and OR preserves existing flags', () => {
  const f = fixture(),
    selected = api.setOriginalObjectLightFlags(f.created, 1, 0x18 | 2 | 0x40, AMBIENT)
  assert.equal(selected.nodes[2]!.flags, 0x200000ca)
  assert.equal(selected.fields[2]!.flags, selected.nodes[2]!.flags)
  assert.equal(selected.nodes[2]!.color, 0x123456)
  const cleared = api.clearOriginalObjectLightFlags(selected, 1, 8 | 0x40, AMBIENT)
  assert.equal(cleared.nodes[2]!.flags, 0x20000082)
  assert.equal(cleared.nodes[2]!.color, 0x123456, 'clearing ambient follow retains its cached RGB')
})
test('custom color clears ambient selectors but preserves source descriptors and other node flags', () => {
  const f = fixture(),
    changed = api.setOriginalObjectLightColor(f.created, -1, 0xfe0a2030, AMBIENT)
  assert.equal(changed.nodes[0]!.flags, 0x08000080)
  assert.equal(changed.nodes[0]!.color, 0x0a2030)
  assert.equal(changed.fields[0]!.flags, 0x08000080)
  assert.equal(changed.fields[0]!.color, 0x0a2030)
  assert.equal(f.fields[0]!.flags, 8)
  assert.equal(f.fields[0]!.color, 0xaa123456)
  assert.equal(f.created.nodes[0]!.color, 0x123456)
})
test('movement commits only successfully written slots and never rewrites owner fields', () => {
  const f = fixture(),
    moved = api.writeOriginalObjectLightPositions(f.created, [{ slot: -1, location: [101, 202], offset: [-10, 5] }])
  assert.deepEqual(moved.nodes[0]!.location, [101, 202])
  assert.deepEqual(moved.nodes[0]!.offset, [-10, 5])
  assert.equal(moved.nodes[0]!.flags, 0x08000088)
  assert.equal(moved.nodes[2] === f.created.nodes[2], true, 'unwritten overlay remains at its original pose')
  assert.deepEqual(moved.fields, f.created.fields)
  const same = api.writeOriginalObjectLightPositions(moved, [{ slot: -1, location: [101, 202], offset: [-10, 5] }])
  assert.equal(same === moved, true)
  assert.throws(
    () => api.writeOriginalObjectLightPositions(moved, [{ slot: 0, location: [1, 1], offset: [0, 0] }]),
    /no live node/,
  )
})
test('animation frame deltas wrap signed node offsets and only ART writes back to the owner', () => {
  const f = fixture(),
    moved = api.writeOriginalObjectLightPositions(f.created, [
      { slot: -1, location: [100, 200], offset: [0x7fffffff, -0x80000000] },
    ])
  const same = api.advanceOriginalObjectLightFrame(moved, -1, moved.nodes[0]!.aid, [5, 6])
  assert.equal(same === moved, true)
  const frame = api.advanceOriginalObjectLightFrame(moved, -1, 0xb0000001, [2, -3])
  assert.deepEqual(frame.nodes[0]!.offset, [-0x7fffffff, 0x7ffffffd])
  assert.deepEqual(frame.nodes[0]!.location, [100, 200])
  assert.equal(frame.fields[0]!.aid, 0xb0000001)
  assert.equal(frame.fields[0]!.flags, 8)
  assert.equal(frame.nodes[0]!.generation, f.created.nodes[0]!.generation)
})
test('the first ownership marker controls cross-slot writeback rather than the storage slot', () => {
  const fields = definition()
  fields[2] = { slot: 1, aid: 0xb0000000, flags: 0x08000000, color: 0x123456 }
  const created = api.synchronizeOriginalObjectLights(
    api.createOriginalObjectLightState(fields, 0),
    [1, 2],
    [0, 0],
    AMBIENT,
  )
  const updated = api.setOriginalObjectLightColor(created, 1, 0xabcdef, AMBIENT)
  assert.equal(updated.nodes[2]!.color, 0xabcdef)
  assert.equal(updated.fields[0]!.color, 0xabcdef, 'base role wins over the overlay role')
  assert.equal(updated.fields[2]!.color, 0x123456)
})
test('removing an animating node clears the owner bit and replacement gets a fresh allocation generation', () => {
  const f = fixture(),
    animating = api.setOriginalObjectLightFlags(f.created, -1, 4, AMBIENT)
  const removed = api.removeOriginalObjectLight(animating, -1, AMBIENT)
  assert.equal(removed.nodes[0], null)
  assert.equal(removed.fields[0]!.flags & 4, 0)
  const replacement = api.synchronizeOriginalObjectLights(
    api.writeOriginalObjectLightRenderFlags(removed, 0),
    [3, 4],
    [0, 0],
    AMBIENT,
  )
  assert.equal(replacement.nodes[0]!.generation, 3)
  assert.equal(replacement.nodes[0]!.generation !== f.created.nodes[0]!.generation, true)
  assert.equal(animating.nodes[0]!.flags & 4, 4)
})
test('animation admission respects both blocking bits and retains native zero-delay for high FPS', () => {
  const f = fixture(),
    node = f.created.nodes[0]!
  assert.equal(api.originalObjectLightAnimationInterval(node, 24, 3), 41)
  assert.equal(api.originalObjectLightAnimationInterval(node, 2000, 3), 0)
  assert.equal(api.originalObjectLightAnimationInterval(node, 0, 1), null)
  assert.throws(() => api.originalObjectLightAnimationInterval(node, 0, 2), /divide by zero/)
  for (const flags of [4, 0x20, 0x24])
    assert.equal(api.originalObjectLightAnimationInterval({ ...node, flags }, 24, 3), null)
  assert.equal(
    api.originalObjectLightAnimationInterval({ ...node, flags: 1 }, 24, 3),
    41,
    'Off does not stop animation admission',
  )
})
test('checkpoint round trip detaches state and rejects aliasing, forged state and unsafe owner writeback', () => {
  const f = fixture(),
    document = JSON.parse(JSON.stringify(f.created)),
    restored = api.restoreOriginalObjectLightState(document)
  assert.deepEqual(restored, f.created)
  document.nodes[0].offset[0] = 999
  assert.equal(restored.nodes[0]!.offset[0], 7)
  assert.equal(Object.isFrozen(restored.nodes[0]!.offset), true)
  const aliased = JSON.parse(JSON.stringify(f.created))
  aliased.nodes[2].generation = aliased.nodes[0].generation
  assert.throws(() => api.restoreOriginalObjectLightState(aliased), /aliased/)
  assert.throws(() => api.synchronizeOriginalObjectLights({ ...f.created }, [0, 0], [0, 0], AMBIENT), /uncaptured/)
  assert.throws(() => api.clearOriginalObjectLightFlags(restored, -1, 0x08000000, AMBIENT), /unmarked owned-light/)
  assert.equal(restored.nodes[0]!.flags, f.created.nodes[0]!.flags, 'failed operations leave admitted state unchanged')
})
test('ambient refresh caches RGB without changing owner color and clearing follow keeps that exact cache', () => {
  const f = fixture(),
    ambient = { indoor: 0x0a0b0c, outdoor: 0x90a0b0 }
  const refreshed = api.refreshOriginalObjectLightColors(f.created, ambient)
  assert.equal(refreshed.nodes[0]!.color, ambient.indoor)
  assert.equal(refreshed.nodes[2]!.color, ambient.outdoor)
  assert.deepEqual(refreshed.fields, f.created.fields)
  const cleared = api.clearOriginalObjectLightFlags(refreshed, -1, 8, ambient)
  assert.equal(cleared.nodes[0]!.color, ambient.indoor)
  assert.equal(cleared.fields[0]!.color, 0xaa123456)
  const changedAmbient = api.refreshOriginalObjectLightColors(cleared, AMBIENT)
  assert.equal(changedAmbient.nodes[0]!.color, ambient.indoor, 'custom node retains the last ambient RGB')
  assert.equal(changedAmbient.nodes[2]!.color, AMBIENT.outdoor)
  const custom = api.setOriginalObjectLightColor(changedAmbient, -1, 0xdeadbe, AMBIENT)
  assert.equal(custom.nodes[0]!.color, 0xdeadbe)
  assert.equal(custom.fields[0]!.color, 0xdeadbe)
})
