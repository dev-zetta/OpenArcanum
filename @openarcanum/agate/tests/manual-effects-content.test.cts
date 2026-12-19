// SPDX-License-Identifier: GPL-3.0-or-later
// Owned MES/packet fixtures; genuine Source gameplay is verified separately.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalExpertiseContent'",
          "export {readOriginalExpertiseEffects,default as Effects} from './server/authority/AuthorityOriginalExpertiseEffects'",
          "export {readPrivateExpertise,privateItems,readItemUseTargets} from './client/PrivateInventory'",
          "export * from './client/PrivateInventoryTypes'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
const symbols = [
  'anatomical',
  'chemistry',
  'electric',
  'explosives',
  'gun_smithy',
  'mechanical',
  'smithy',
  'therapeutics',
]
function content(text = symbols.map((name, id) => `{${168 + id}}{expertise${name} +1}`).join('\n')) {
  const bytes = Buffer.from(text, 'ascii'),
    declaration = {
      format: 'openarcanum-original-expertise-effects',
      version: 1,
      effects: { path: 'owned/effect.mes', sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
    }
  return {
    bytes,
    declaration,
    reader: {
      async readBytes(p: string) {
        assert.equal(p, 'owned/effect.mes')
        return bytes
      },
    },
  }
}
test('owned manual effect rules preserve all eight native expertise IDs and immutable content identity', async () => {
  const f = content(),
    a = await api.loadOriginalExpertiseContent(f.declaration, f.reader),
    b = await api.loadOriginalExpertiseContent(f.declaration, f.reader)
  assert.equal(a.identity, b.identity)
  assert.ok(Object.isFrozen(a))
  for (let id = 168; id <= 175; id++) {
    const rule = a.rule(id)
    assert.deepEqual(rule.expertise, [{ id: id - 168, operator: 0, value: 1 }])
    assert.ok(Object.isFrozen(rule))
    assert.ok(Object.isFrozen(rule.expertise[0]))
  }
  assert.throws(() => a.rule(77))
  assert.throws(() => a.rule(64))
  api.assertOriginalExpertiseContent(a)
  assert.throws(() => api.assertOriginalExpertiseContent(new api.OriginalExpertiseContent(a.identity, new Map())))
})
test('resource effects require explicit v2 and the exact original318 rule', async () => {
  const text =
    symbols.map((name, id) => `{${168 + id}}{expertise${name} +1}`).join('\n') + '\n{318}{maxhps +1, maxfatigue +1}'
  const legacy = content(text),
    v1 = await api.loadOriginalExpertiseContent(legacy.declaration, legacy.reader)
  assert.equal(v1.version, 1)
  assert.throws(() => v1.rule(318))
  const modern = content(text)
  ;(modern.declaration as any).version = 2
  const v2 = await api.loadOriginalExpertiseContent(modern.declaration, modern.reader)
  assert.equal(v2.version, 2)
  assert.notEqual(v2.identity, v1.identity)
  assert.deepEqual(v2.rule(318).special, [
    { id: 0, operator: 0, value: 1 },
    { id: 1, operator: 0, value: 1 },
  ])
  assert.equal(v2.rule(168).expertise[0].id, 0)
  for (const rule of [
    'maxhps +1',
    'maxhps +2, maxfatigue +1',
    'maxfatigue +1, maxhps +1',
    'maxhps +1, maxfatigue +1, st +1',
  ]) {
    const f = content(text.replace('maxhps +1, maxfatigue +1', rule))
    ;(f.declaration as any).version = 2
    await assert.rejects(api.loadOriginalExpertiseContent(f.declaration, f.reader))
  }
})
test('declarations are captured before awaits and require complete exact expertise-only rules', async () => {
  const f = content(),
    a = await api.loadOriginalExpertiseContent(f.declaration, {
      async readBytes(p: string) {
        f.declaration.effects.path = 'changed'
        return f.reader.readBytes(p)
      },
    })
  assert.ok(a)
  for (const change of [
    (s: string) => s.replace('expertisechemistry +1', 'st +1'),
    (s: string) => s.replace('expertisechemistry +1', 'expertisechemistry +2'),
    (s: string) => s.replace('expertisechemistry +1', 'expertiseelectric +1'),
    (s: string) => s.replace('{169}{expertisechemistry +1}', ''),
    (s: string) => s.replace('expertisechemistry +1', 'expertisechemistry +1 maxhps +1'),
  ]) {
    const f = content(change(symbols.map((n, i) => `{${168 + i}}{expertise${n} +1}`).join('\n')))
    await assert.rejects(api.loadOriginalExpertiseContent(f.declaration, f.reader))
  }
  const wrong = content()
  wrong.declaration.effects.sha256 = '0'.repeat(64)
  await assert.rejects(api.loadOriginalExpertiseContent(wrong.declaration, wrong.reader), /bytes differ/)
})
test('content intake rejects callbacks, proxies and unconfined files before calling a supplier', async () => {
  for (const name of ['../outside', '/outside', 'a/../outside', 'a\\outside', 'a:outside']) {
    const f = content()
    f.declaration.effects.path = name
    await assert.rejects(
      api.loadOriginalExpertiseContent(f.declaration, {
        readBytes() {
          assert.fail('supplier')
        },
      }),
    )
  }
  let getters = 0
  const f = content()
  Object.defineProperty(f.declaration, 'effects', {
    enumerable: true,
    get() {
      getters++
      return {}
    },
  })
  await assert.rejects(api.loadOriginalExpertiseContent(f.declaration, f.reader))
  await assert.rejects(
    api.loadOriginalExpertiseContent(
      new Proxy(content().declaration, {
        ownKeys() {
          getters++
          return []
        },
      }),
      f.reader,
    ),
  )
  assert.equal(getters, 0)
  assert.equal(await api.loadOriginalExpertiseContent(null, f.reader), null)
})
function snapshot() {
  return {
    profile: 'original-manual-expertise-v1',
    version: 1,
    sourceIdentity: 'a'.repeat(64),
    contentIdentity: 'b'.repeat(64),
    effects: [
      { id: 169, cause: 2 },
      { id: 169, cause: 5 },
      { id: 174, cause: -0x80000000 },
    ],
  }
}
test('saved effect images retain duplicates, signed causes and order independently of Source seeds', () => {
  const input = snapshot(),
    saved = api.readOriginalExpertiseEffects(input)
  assert.deepEqual(saved, input)
  input.effects[0]!.cause = 0
  assert.equal(saved.effects[0].cause, 2)
  assert.ok(Object.isFrozen(saved))
  assert.ok(Object.isFrozen(saved.effects))
  assert.ok(saved.effects.every(Object.isFrozen))
})
test('effect image shape, count, IDs and own DATA are validated without executing getters', () => {
  for (const change of [
    (v: any) => (v.profile = 'wrong'),
    (v: any) => (v.version = 2),
    (v: any) => (v.extra = 1),
    (v: any) => (v.sourceIdentity = 'bad'),
    (v: any) => (v.effects[0].id = 77),
    (v: any) => (v.effects[0].cause = 0x80000000),
    (v: any) => (v.effects[0].extra = 1),
    (v: any) => delete v.effects[1],
    (v: any) => (v.effects = Array(4097).fill({ id: 169, cause: 5 })),
  ]) {
    const v = snapshot()
    change(v)
    assert.throws(() => api.readOriginalExpertiseEffects(v))
  }
  let getters = 0
  const v = snapshot()
  Object.defineProperty(v.effects[0], 'cause', {
    enumerable: true,
    get() {
      getters++
      return 5
    },
  })
  assert.throws(() => api.readOriginalExpertiseEffects(v))
  assert.equal(getters, 0)
  assert.throws(() =>
    api.readOriginalExpertiseEffects(
      new Proxy(snapshot(), {
        ownKeys() {
          getters++
          return []
        },
      }),
    ),
  )
  assert.equal(getters, 0)
})
test('private expertise is a detached eight-value projection and grants no item capability', () => {
  const input = { profile: 'original-expertise-v1', values: [0, 8, 0, 0, 0, 0, 0, 0] },
    view = api.readPrivateExpertise(input)
  input.values[1] = 99
  assert.equal(view.values[1], 8)
  assert.ok(Object.isFrozen(view.values))
  assert.deepEqual(
    api.privateExpertiseRows(view).map((r: any) => [r.id, r.label, r.value]),
    [
      [0, 'Herbology', 0],
      [1, 'Chemistry', 8],
      [2, 'Electrical', 0],
      [3, 'Explosives', 0],
      [4, 'Gunsmithy', 0],
      [5, 'Mechanical', 0],
      [6, 'Smithy', 0],
      [7, 'Therapeutics', 0],
    ],
  )
  for (const value of [
    { ...input, profile: 'wrong' },
    { ...input, values: [1] },
    { ...input, values: [0, 0, 0, 0, 0, 0, 0, NaN] },
    { ...input, extra: 1 },
  ])
    assert.throws(() => api.readPrivateExpertise(value))
  assert.equal(api.readPrivateExpertise(undefined), undefined)
  assert.deepEqual(api.privateExpertiseRows(undefined), [])
})
test('manual Use is private, owner-targeted Generic metadata and keeps document ACK semantics separate', () => {
  const item = {
    id: 'owned:manual',
    slot: 0,
    label: 'Owned manual',
    type: 'Generic',
    prototypeId: 15208,
    use: { profile: 'original-manual-use-v1', targetIds: ['0'] },
    transfer: { profile: 'original-item-transfer-v1' },
  }
  const [parsed] = api.privateItems([item]),
    targets = api.readItemUseTargets([{ id: '0', label: 'You' }], [parsed])
  assert.equal(api.hasPrivateItemUse(parsed), true)
  assert.equal(api.isPrivateReadAction(parsed.use), true)
  assert.equal(api.isPrivateReadingUse(parsed.use), false)
  assert.equal(api.privateItemUseAllowsTarget(parsed, targets, '0'), true)
  assert.equal(api.privateItemUseAllowsTarget(parsed, targets, 'npc'), false)
  for (const change of [
    (v: any) => (v.type = 'Written'),
    (v: any) => (v.prototypeId = 1),
    (v: any) => (v.quantity = 1),
    (v: any) => v.use.targetIds.push('npc'),
  ]) {
    const value = structuredClone(item)
    change(value)
    assert.throws(() => api.privateItems([value]))
  }
  assert.throws(() => api.readItemUseTargets([], [parsed]))
})
test('forged effect-owner construction and resource binding fail before caller getters execute', () => {
  let getters = 0
  const options: any = { world: {}, scripts: {}, resources: {}, ownership: {}, references: {}, content: {} }
  Object.defineProperty(options, 'world', {
    enumerable: true,
    get() {
      getters++
      return {}
    },
  })
  assert.throws(() => new api.Effects(options))
  assert.equal(getters, 0)
  assert.throws(() => api.Effects.assertResources(Object.create(api.Effects.prototype), {}, {}))
})
