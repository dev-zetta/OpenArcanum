// SPDX-License-Identifier: GPL-3.0-or-later
// Owned host behavior, without claims of actor/run/timer authority or retail Use.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { ownedItemSpell189Source, ownedItemSpell189Names } =
  require('./fixtures/original-item-spell189.cts') as import('./fixtures/original-item-spell189.cts').OwnedItemSpell189Fixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    Module = require('node:module') as any
  const built = await build({
    stdin: {
      contents:
        "export {default as Runtime} from './@openarcanum/agate/src/server/authority/OriginalSpell189Runtime'; export * from './@openarcanum/agate/src/server/authority/OriginalItemSpellContent'; export {parseOriginalItemSpell150} from '@openarcanum/original-formats/mes/OriginalItemSpell150'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(process.cwd())
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex')
async function content(version = 2, change?: ReadonlyMap<number, string | null>) {
  const spell = ownedItemSpell189Source(change),
    names = ownedItemSpell189Names(),
    sources = {
      spellList: { path: 'owned/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(spell) },
      componentNames: { path: 'owned/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
    },
    document = {
      format: 'openarcanum-original-item-spells',
      version,
      profile: version === 1 ? 'original-item-spell-150-v1' : 'original-item-spell-150-189-v2',
      sources,
    },
    files = new Map([
      [sources.spellList.path, spell],
      [sources.componentNames.path, names],
    ])
  return {
    spell,
    names,
    sources,
    document,
    files,
    value: await api.loadOriginalItemSpellContent(document, { readBytes: async (name: string) => files.get(name) }),
  }
}
async function fixture(t: import('node:test').TestContext) {
  const c = await content(),
    runtime = new api.Runtime(c.value),
    source = {},
    parent = {},
    target = {},
    trace: string[] = [],
    token = {},
    invocation = {
      token,
      definitionId: 189,
      sourceType: 9,
      source,
      parent,
      target,
      attacker: null,
      itemTriggerMask: 0x1000,
    },
    begin = { ...invocation, source: null, sourceType: -1, runId: 1, action: 0, flags: 1 },
    end = { ...begin, action: 2, flags: 0x15 }
  const state = {
    dead: false,
    flags: 0,
    critter: 0,
    db: 0,
    sleeping: false,
    noStack: null as number | null,
    turn: true,
    range: true,
    ray: true,
    bypass: false,
    fail: '',
  }
  const record = (name: string) => {
    trace.push(name)
    if (state.fail === name) throw Error('owned ' + name + ' fault')
  }
  const host: any = {
    validate: (value: any, phase: string) => {
      assert.equal(value.token === token, true)
      record('validate:' + phase)
    },
    objectType: () => 16,
    objectFlags: () => state.flags,
    objectLocation: () => ({ low: 7, high: 9 }),
    spellFlags: () => 0,
    critterFlags: () => state.critter,
    critterFlags2: () => state.db,
    hitPointDamage: () => {
      throw Error('189 must not read injury')
    },
    isSleeping: () => state.sleeping,
    isDead: () => state.dead,
    initialTurnAllows: () => {
      record('turn')
      return state.turn
    },
    initialRangeAllows: (_v: any, r: number) => {
      assert.equal(r, 2)
      record('range')
      return state.range
    },
    initialRayAllows: () => {
      record('ray')
      return state.ray
    },
    bypassesInitialTargetPredicate: () => state.bypass,
    startProcessing: (_r: any, a: number) => record('processing:' + a),
    findNoStack: (_r: any, a: any) => {
      assert.equal(a === target || a === source, true)
      record('no-stack')
      return state.noStack
    },
    addEffect: (_r: any, a: any, id: number, cause: number) => {
      assert.equal(a === target, true)
      assert.deepEqual([id, cause], [318, 6])
      record('add')
    },
    removeEffect: (_r: any, a: any, id: number) => {
      assert.equal(a === target, true)
      assert.equal(id, 318)
      record('remove')
    },
    heal: (_r: any, a: any, amount: number, p: any, flags: number, type: number) => {
      assert.equal(a === target && p === parent, true)
      assert.deepEqual([amount, flags], [25, 0])
      record('heal:' + type)
    },
    playSpellEyeCandy: (_r: any, a: any, id: number, component: number, flags: number) => {
      assert.equal(a === target, true)
      assert.deepEqual([id, component], [189, 2])
      record('fx:' + flags)
    },
    scheduleDuration: (_r: any, p: number) => {
      assert.equal(p, 60)
      record('duration')
    },
    deferRejectedBegin: (r: any, delay: number, mode: number) => {
      assert.equal(r.runId, 1)
      assert.deepEqual([delay, mode], [1000, 2])
      record('interrupt')
    },
    retire: (_r: any, a: number) => {
      assert.equal(a, 2)
      record('retire')
    },
  }
  t.after(() => {
    runtime.dispose()
    c.value.dispose()
  })
  return { ...c, runtime, source, parent, target, trace, token, invocation, begin, end, state, host }
}
test('v1 does not admit189 and preserves its original content identity formula', async () => {
  const c = await content(1),
    d = api.parseOriginalItemSpell150(c.spell, c.names)
  assert.equal(c.value.definition(189), null)
  assert.equal(c.value.definition(150).id, 150)
  assert.equal(
    c.value.identity,
    hash(
      JSON.stringify({
        profile: c.document.profile,
        sources: [c.sources.spellList, c.sources.componentNames],
        definition: d,
      }),
    ),
  )
  assert.throws(() => new api.Runtime(c.value), /version2/)
  c.value.dispose()
})
test('v2 binds both complete definitions and refuses changed189 grammar', async () => {
  const c = await content()
  assert.equal(c.value.definition(150).id, 150)
  assert.equal(c.value.definition(189).id, 189)
  assert.equal(c.value.definition(188), null)
  await assert.rejects(content(2, new Map([[12459, '[End], Type: Effect, 318, Remove, Count: 24']])), /189/)
  const id = c.value.identity
  c.value.dispose()
  assert.throws(() => c.value.definition(189), /disposed/)
  assert.equal(typeof id, 'string')
})
test('189 admission permits full health and retains turn range ray and target checks', async t => {
  const f = await fixture(t)
  assert.equal(f.runtime.admit(f.invocation, f.host), true)
  assert.deepEqual(f.trace, ['validate:admit', 'turn', 'range', 'ray'])
  for (const gate of ['turn', 'range', 'ray'] as const) {
    f.trace.length = 0
    f.state[gate] = false
    assert.equal(f.runtime.admit(f.invocation, f.host), false)
    assert.equal(f.trace.at(-1), gate)
    f.state[gate] = true
  }
  f.state.dead = true
  assert.equal(f.runtime.admit(f.invocation, f.host), false)
  f.state.dead = false
  f.state.critter = 0x20000000
  assert.equal(f.runtime.admit(f.invocation, f.host), false)
})
test('Begin installs25 entries before separate HP fatigue and forward FX then requests duration', async t => {
  const f = await fixture(t),
    result = f.runtime.begin(f.begin, f.host)
  assert.deepEqual(result, { status: 'waiting-duration', components: 4, effectMutations: 25 })
  assert.deepEqual(f.trace, [
    'validate:begin',
    'processing:0',
    'no-stack',
    ...Array(25).fill('add'),
    'heal:0',
    'heal:4',
    'fx:0',
    'duration',
  ])
})
test('NoStack slot0 defers only the new processed run and executes no components or duration', async t => {
  const f = await fixture(t)
  f.state.noStack = 0
  assert.deepEqual(f.runtime.begin(f.begin, f.host), { status: 'waiting-interrupt', components: 0, effectMutations: 0 })
  assert.deepEqual(f.trace, ['validate:begin', 'processing:0', 'no-stack', 'interrupt'])
  f.trace.length = 0
  f.runtime.finishRejectedBegin({ ...f.begin, flags: 5 }, f.host)
  assert.deepEqual(f.trace, ['validate:interrupted', 'processing:4', 'retire'])
})
test('a returned self-match does not reject the current run', async t => {
  const f = await fixture(t)
  f.state.noStack = 1
  assert.equal(f.runtime.begin(f.begin, f.host).status, 'waiting-duration')
})
test('a native timer-selected action4 executes only empty EndCallback processing and final retirement', async t => {
  const f = await fixture(t)
  f.runtime.finishRejectedBegin({ ...f.begin, action: 4, flags: 5 }, f.host)
  assert.deepEqual(f.trace, ['validate:interrupted', 'processing:4', 'retire'])
  for (const bad of [
    { action: 4, flags: 1 },
    { action: 4, flags: 0x15 },
    { action: 2, flags: 5 },
  ])
    assert.throws(() => f.runtime.finishRejectedBegin({ ...f.begin, ...bad }, f.host), /active/)
})
test('trigger0 components are unconditional while explicit ItemUsed components retain their mask', async t => {
  const f = await fixture(t),
    result = f.runtime.begin({ ...f.begin, itemTriggerMask: 0 }, f.host)
  assert.deepEqual(result, { status: 'waiting-duration', components: 1, effectMutations: 25 })
  assert.equal(f.trace.includes('heal:0'), false)
  assert.equal(f.trace.includes('fx:0'), false)
  f.trace.length = 0
  f.runtime.end({ ...f.end, itemTriggerMask: 0 }, f.host)
  assert.deepEqual(f.trace, ['validate:end', 'processing:2', ...Array(25).fill('remove'), 'fx:1', 'retire'])
})
test('End removes25 first matches and plays reverse FX on a dead target without rerunning Begin checks', async t => {
  const f = await fixture(t)
  f.state.dead = true
  f.state.critter = 0x20000000
  f.state.noStack = 0
  assert.deepEqual(f.runtime.end(f.end, f.host), { components: 2, effectMutations: 25 })
  assert.deepEqual(f.trace, ['validate:end', 'processing:2', ...Array(25).fill('remove'), 'fx:1', 'retire'])
})
test('empty or rejected action target lists still retain the selected duration and End retirement', async t => {
  const f = await fixture(t)
  for (const flags of [1, 2, 0x400000]) {
    f.trace.length = 0
    f.state.flags = flags
    assert.equal(f.runtime.begin(f.begin, f.host).components, 0)
    assert.equal(f.trace.at(-1), 'duration')
    f.trace.length = 0
    f.runtime.end(f.end, f.host)
    assert.equal(f.trace.at(-1), 'retire')
    assert.equal(f.trace.includes('remove'), false)
  }
  f.state.flags = 0
  f.trace.length = 0
  assert.equal(f.runtime.begin({ ...f.begin, target: null }, f.host).components, 0)
  assert.equal(f.trace.includes('no-stack'), false)
})
test('component faults identify the original row and prevent later scheduling or retirement', async t => {
  const f = await fixture(t)
  f.state.fail = 'heal:4'
  assert.throws(() => f.runtime.begin(f.begin, f.host), /row12457 heal failed/)
  assert.equal(f.trace.includes('duration'), false)
  assert.equal(f.trace.includes('fx:0'), false)
  f.trace.length = 0
  f.state.fail = 'fx:1'
  assert.throws(() => f.runtime.end(f.end, f.host), /row12460 eye-candy failed/)
  assert.equal(f.trace.includes('retire'), false)
})
test('foreign content malformed input async results reentrancy and disposal fail closed', async t => {
  const f = await fixture(t)
  assert.throws(() => new api.Runtime({ ...f.value }), /foreign/)
  assert.throws(() => f.runtime.begin({ ...f.begin, extra: 0 }, f.host), /own-data/)
  assert.throws(() => f.runtime.begin({ ...f.begin, flags: 0x15 }, f.host), /active/)
  assert.throws(() => f.runtime.finishRejectedBegin(f.begin, f.host), /processed/)
  assert.throws(() => f.runtime.begin(f.begin, { ...f.host, findNoStack: () => Promise.resolve(null) }), /NoStack/)
  assert.throws(
    () => f.runtime.begin(f.begin, { ...f.host, scheduleDuration: () => f.runtime.begin(f.begin, f.host) }),
    /reentrant/,
  )
  f.value.dispose()
  assert.throws(() => f.runtime.begin(f.begin, f.host), /foreign|disposed/)
})
