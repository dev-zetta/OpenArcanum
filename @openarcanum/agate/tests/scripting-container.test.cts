// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptObject,
  ScriptTransactionDraft,
  ServerHandler,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let flow: typeof import('../dist-types/shared/scripting/ScriptApi').flow
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-container-tests.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  ;({ Engine, flow } = compiled.exports)
})
function script(id: string, entries: ServerHandler | Record<number, ServerHandler>): ScriptDefinition {
  return { id, name: id, realm: 'server', entryPoints: typeof entries === 'function' ? { 0: entries } : entries }
}
interface Creation {
  basicPrototypeId: number
  mapId: string
  location: readonly [number, number]
  draft: ScriptTransactionDraft
  invocation: Readonly<ScriptInvocation>
}
interface HostState {
  objects: Map<string, ScriptObject>
  nextId: number
}
/** Owned reversible host spy. This fixture tests SDK staging and resolution;
 * it grants no retail prototype, terrain, registration or lifecycle permission. */
function fixture(definitions: ScriptDefinition[], missing = false) {
  const fixed = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
  ])
  const byId = new Map(definitions.map(value => [value.id, value])),
    calls: Creation[] = []
  const resolutions: { id: string; draft: ScriptTransactionDraft | undefined }[] = [],
    effects: string[] = [],
    published: string[] = []
  let state: HostState = { objects: fixed, nextId: 1 },
    applies = 0,
    discards = 0,
    implementation: ((call: Creation) => unknown) | undefined
  const candidates = new WeakMap<ScriptTransactionDraft, HostState>()
  const stage = (call: Creation, overrides: Partial<ScriptObject> = {}): string => {
    let next = candidates.get(call.draft)
    if (!next) {
      const previous = state
      next = { objects: new Map(previous.objects), nextId: previous.nextId }
      const after = next
      candidates.set(call.draft, after)
      let applied = false
      call.draft.enlist({
        apply() {
          assert.equal(state === previous, true, 'owned host baseline')
          state = after
          applied = true
          applies++
        },
        rollback() {
          if (applied) {
            assert.equal(state === after, true, 'owned host candidate')
            state = previous
            applied = false
          }
        },
        discard() {
          candidates.delete(call.draft)
          discards++
        },
        publish() {
          for (const id of after.objects.keys()) if (!previous.objects.has(id)) published.push(id)
        },
      })
    }
    const id = `owned:container:${next.nextId++}`
    next.objects.set(
      id,
      Object.freeze({
        id,
        type: 'Container',
        prototype: 3043,
        mapId: call.mapId,
        location: Object.freeze([...call.location]) as readonly [number, number],
        ...overrides,
      }),
    )
    return id
  }
  const host: ScriptHost = {
    getObject(id, draft) {
      resolutions.push({ id, draft })
      return ((draft && candidates.get(draft)) || state).objects.get(id) ?? null
    },
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation: effect => {
      assert.ok(effect.type === 'message')
      effects.push(effect.text)
    },
  }
  let engine: InstanceType<typeof Engine>
  if (!missing)
    host.containers = {
      create(basicPrototypeId, mapId, location, draft, invocation) {
        engine.assertDraft(draft)
        const call = { basicPrototypeId, mapId, location, draft, invocation }
        calls.push(call)
        return (implementation ? implementation(call) : stage(call)) as string
      },
    }
  engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-container-sdk-v1', resolve: id => byId.get(id) },
    randomProfile: 'original-lcg15-v1',
    seed: 0,
  })
  const invocation: ScriptInvocation = {
    scriptId: 'containers:main',
    entryLine: 0,
    attachmentPoint: 9,
    triggererId: 'pc',
    attacheeId: 'npc',
    extraId: null,
    playerId: 'pc',
  }
  const bornIds = () => [...state.objects.keys()].filter(id => !fixed.has(id))
  return {
    engine,
    host,
    calls,
    resolutions,
    effects,
    published,
    stage,
    invocation,
    bornIds,
    prepare: () => engine.prepare(invocation),
    setCreate(value: (call: Creation) => unknown) {
      implementation = value
    },
    get state() {
      return state
    },
    get applies() {
      return applies
    },
    get discards() {
      return discards
    },
  }
}
const creationFacts = (calls: readonly Creation[]) =>
  calls.map(({ basicPrototypeId, mapId, location }) => ({ basicPrototypeId, mapId, location: [...location] }))
const creationFault =
  (code: string, line = 17) =>
  (error: any) =>
    error.code === code &&
    error.source?.scriptId === 'containers:main' &&
    error.source?.line === line &&
    error.source?.operation === 'createContainer' &&
    error.source?.opcode === undefined

test('owned createContainer resolves staged immutable objects in one draft and exactly reverses committed creation', () => {
  const location: [number, number] = [12, 13],
    returned: ScriptObject[] = []
  const f = fixture([
    script('containers:main', ctx => {
      returned.push(ctx.game.createContainer(3023, 'Owned', location))
      location[0] = 99
      returned.push(ctx.game.createContainer(2147483647, 'Other', [0, 2147483647]))
      assert.equal(Object.isFrozen(returned[0]), true)
      assert.equal(Object.isFrozen(returned[0]!.location), true)
      assert.deepEqual(
        returned.map(row => ({ id: row.id, type: row.type, mapId: row.mapId, location: [...row.location!] })),
        [
          { id: 'owned:container:1', type: 'Container', mapId: 'Owned', location: [12, 13] },
          { id: 'owned:container:2', type: 'Container', mapId: 'Other', location: [0, 2147483647] },
        ],
      )
      ctx.shared.variable(1).value = 9
      return flow.runDefault()
    }),
  ])
  const previous = f.state,
    before = f.engine.snapshot(),
    tx = f.prepare()
  assert.equal(tx.runDefault, true)
  assert.equal(f.state === previous, true)
  assert.equal(f.bornIds().length, 0)
  assert.equal(f.applies, 0)
  assert.deepEqual(creationFacts(f.calls), [
    { basicPrototypeId: 3023, mapId: 'Owned', location: [12, 13] },
    { basicPrototypeId: 2147483647, mapId: 'Other', location: [0, 2147483647] },
  ])
  assert.equal(
    f.calls.every(
      call =>
        call.draft === f.calls[0]!.draft &&
        call.invocation === f.calls[0]!.invocation &&
        Object.isFrozen(call.invocation),
    ),
    true,
  )
  assert.equal(f.calls[0]!.location === location, false)
  assert.equal(Object.isFrozen(f.calls[0]!.location), true)
  assert.equal(
    f.resolutions.filter(row => row.id.startsWith('owned:container:')).every(row => row.draft === f.calls[0]!.draft),
    true,
  )
  assert.equal(f.host.getObject(returned[0]!.id), null)
  assert.throws(
    () => f.calls[0]!.draft.random(1, 2),
    (error: any) => error.code === 'EXPIRED_DRAFT',
  )
  tx.commit()
  assert.deepEqual(f.bornIds(), ['owned:container:1', 'owned:container:2'])
  assert.equal(f.engine.snapshot().shared.variables['containers:1'], 9)
  tx.rollback()
  assert.equal(f.state === previous, true)
  assert.equal(f.bornIds().length, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.effects.length, 0)
  assert.equal(f.published.length, 0)
})

test('nested modules share creation candidates but have fresh locals and discarded drafts cannot leak objects', () => {
  const extraIds: string[] = []
  const f = fixture([
    script('containers:main', ctx => {
      assert.equal(ctx.localNumber(0).value, 0)
      assert.equal(ctx.localObject(0).value, null)
      ctx.localNumber(0).value = 77
      const born = ctx.game.createContainer(3023, 'Owned', [12, 13])
      ctx.localObject(0).value = born
      ctx.game.call('containers:nested', 0, { extraId: born.id })
      assert.equal(ctx.localNumber(0).value, 77)
      assert.equal(ctx.localObject(0).value?.id, born.id)
      return flow.runDefault()
    }),
    script('containers:nested', ctx => {
      assert.equal(ctx.localNumber(0).value, 0)
      assert.equal(ctx.localObject(0).value, null)
      assert.equal(ctx.extra?.type, 'Container')
      extraIds.push(ctx.extra!.id)
      ctx.game.createContainer(3023, 'Owned', [14, 13])
      return flow.runDefault()
    }),
  ])
  const first = f.prepare()
  assert.equal(f.calls.length, 2)
  assert.equal(f.calls[0]!.draft === f.calls[1]!.draft, true)
  assert.equal(f.calls[1]!.invocation.scriptId, 'containers:nested')
  first.rollback()
  assert.equal(f.bornIds().length, 0)
  assert.equal(f.host.getObject(extraIds[0]!), null)
  assert.equal(f.discards, 1)
  const second = f.prepare()
  assert.equal(f.calls[2]!.draft === f.calls[0]!.draft, false)
  second.commit()
  assert.deepEqual(extraIds, ['owned:container:1', 'owned:container:1'])
  assert.deepEqual(f.bornIds(), ['owned:container:1', 'owned:container:2'])
})

test('missing container capability faults by readable operation name without an original opcode', () => {
  const f = fixture(
      [
        script('containers:main', ctx => {
          ctx.shared.variable(1).value = 8
          ctx.game.random(1, 100)
          ctx.ui.message('not published', 'pc')
          ctx.at(17, 'prior original marker', 41)
          try {
            ctx.game.createContainer(3023, 'Owned', [12, 13])
          } catch {
            ctx.shared.variable(1).value = 99
          }
          return flow.runDefault()
        }),
      ],
      true,
    ),
    before = f.engine.snapshot()
  assert.throws(() => f.prepare(), creationFault('UNSUPPORTED_OPERATION'))
  assert.equal(f.calls.length, 0)
  assert.equal(f.effects.length, 0)
  assert.equal(f.bornIds().length, 0)
  assert.deepEqual(f.engine.snapshot(), before)
})

test('invalid readable parameters never invoke the host or evaluate coordinate getters and poison prior SDK effects', () => {
  let getterReads = 0
  const accessor = [12, 13]
  Object.defineProperty(accessor, '0', {
    get() {
      getterReads++
      return 12
    },
  })
  const sparse = new Array(2)
  const cases: { label: string; basic?: unknown; map?: unknown; location?: unknown }[] = [
    ...[0, -1, 1.5, 2147483648, NaN, Infinity, '3023'].map(basic => ({ label: `basic:${String(basic)}`, basic })),
    ...['', 'constructor', 'bad\u0000map', 'x'.repeat(1025), 4, null].map(map => ({
      label: `map:${String(map)}`,
      map,
    })),
    ...[
      null,
      [1],
      [1, 2, 3],
      [-1, 2],
      [1, 2147483648],
      [1, 0.5],
      [NaN, 1],
      [1, Infinity],
      ['1', 2],
      sparse,
      accessor,
      { 0: 1, 1: 2, length: 2 },
    ].map((location, index) => ({ label: `location:${index}`, location })),
  ]
  for (const entry of cases) {
    const f = fixture([
        script('containers:main', ctx => {
          ctx.shared.variable(1).value = 3
          ctx.game.random(1, 100)
          ctx.ui.message('not published', 'pc')
          ctx.at(17)
          try {
            ctx.game.createContainer(
              ('basic' in entry ? entry.basic : 3023) as number,
              ('map' in entry ? entry.map : 'Owned') as string,
              ('location' in entry ? entry.location : [12, 13]) as readonly [number, number],
            )
          } catch {
            ctx.shared.variable(1).value = 99
          }
          return flow.runDefault()
        }),
      ]),
      before = f.engine.snapshot()
    assert.throws(() => f.prepare(), creationFault('INVALID_OPERAND'), entry.label)
    assert.equal(f.calls.length, 0, entry.label)
    assert.equal(f.bornIds().length, 0, entry.label)
    assert.equal(f.effects.length, 0, entry.label)
    assert.deepEqual(f.engine.snapshot(), before)
  }
  assert.equal(getterReads, 0)
})

test('a host failure discards enlisted creation, script state, RNG and messages even if caught by the module', () => {
  const f = fixture([
    script('containers:main', ctx => {
      ctx.shared.variable(1).value = 3
      ctx.game.random(1, 100)
      ctx.ui.message('not published', 'pc')
      ctx.at(17)
      try {
        ctx.game.createContainer(3023, 'Owned', [12, 13])
      } catch {
        ctx.shared.variable(1).value = 99
      }
      return flow.runDefault()
    }),
  ])
  f.setCreate(call => {
    f.stage(call)
    call.draft.random(1, 100)
    throw new Error('owned source admission failed')
  })
  const before = f.engine.snapshot(),
    previous = f.state
  assert.throws(
    () => f.prepare(),
    (error: any) => creationFault('SCRIPT_FAILED')(error) && error.message.includes('owned source admission failed'),
  )
  assert.equal(f.state === previous, true)
  assert.equal(f.bornIds().length, 0)
  assert.equal(f.applies, 0)
  assert.equal(f.discards, 1)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.effects.length, 0)
  assert.equal(f.published.length, 0)
})

test('invalid and asynchronous host identities discard staged work and consume later rejections', async () => {
  const returns: (() => unknown)[] = [
    () => undefined,
    () => null,
    () => false,
    () => 12,
    () => ({}),
    () => '',
    () => 'bad\u0000id',
    () => Promise.resolve('owned:container:1'),
    () => Promise.reject(new Error('asynchronous creation rejected')),
    () => ({
      then(_resolve: unknown, reject: (error: Error) => void) {
        reject(new Error('thenable creation rejected'))
      },
    }),
  ]
  for (const returned of returns) {
    const f = fixture([
      script('containers:main', ctx => {
        ctx.shared.variable(1).value = 7
        ctx.game.random(1, 100)
        ctx.at(17)
        try {
          ctx.game.createContainer(3023, 'Owned', [12, 13])
        } catch {
          /* poison remains */
        }
        return flow.runDefault()
      }),
    ])
    f.setCreate(call => {
      f.stage(call)
      return returned()
    })
    const before = f.engine.snapshot(),
      previous = f.state
    assert.throws(() => f.prepare(), creationFault('INVALID_EFFECT'))
    assert.equal(f.state === previous, true)
    assert.equal(f.bornIds().length, 0)
    assert.equal(f.applies, 0)
    assert.equal(f.discards, 1)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.published.length, 0)
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('creation must resolve the returned identity as a Container at its exact requested map and tile', () => {
  const cases: {
    label: string
    overrides?: Partial<ScriptObject>
    missing?: boolean
    alias?: boolean
    code: string
  }[] = [
    { label: 'unresolved', missing: true, code: 'OBJECT_NOT_FOUND' },
    { label: 'identity alias', alias: true, code: 'OBJECT_NOT_FOUND' },
    { label: 'type', overrides: { type: 'Key' }, code: 'INVALID_EFFECT' },
    { label: 'map', overrides: { mapId: 'Other' }, code: 'INVALID_EFFECT' },
    { label: 'tile', overrides: { location: [13, 13] }, code: 'INVALID_EFFECT' },
    { label: 'missing pose', overrides: { location: undefined }, code: 'INVALID_EFFECT' },
  ]
  for (const entry of cases) {
    const f = fixture([
      script('containers:main', ctx => {
        ctx.at(17)
        ctx.game.createContainer(3023, 'Owned', [12, 13])
        return flow.runDefault()
      }),
    ])
    f.setCreate(call => {
      const id = f.stage(call, entry.overrides)
      return entry.missing ? 'owned:missing' : id
    })
    if (entry.alias) {
      const get = f.host.getObject.bind(f.host)
      f.host.getObject = (id, draft) => {
        const object = get(id, draft)
        return id.startsWith('owned:container:') && object ? { ...object, id: 'owned:other' } : object
      }
    }
    const previous = f.state
    assert.throws(() => f.prepare(), creationFault(entry.code), entry.label)
    assert.equal(f.state === previous, true)
    assert.equal(f.bornIds().length, 0)
    assert.equal(f.discards, 1)
  }
})

test('a late participant fault reverses real SDK creation and retry publishes each staged identity once', () => {
  const f = fixture([
      script('containers:main', ctx => {
        ctx.shared.variable(1).value++
        ctx.game.random(1, 100)
        ctx.game.createContainer(3023, 'Owned', [12, 13])
        ctx.ui.message('created', 'pc')
        return flow.runDefault()
      }),
    ]),
    previous = f.state,
    before = f.engine.snapshot()
  const failed = f.engine.prepareDraft(draft => {
    draft.invoke(f.invocation)
    draft.enlist({
      apply() {
        throw new Error('late owned failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /late owned failure/)
  assert.equal(f.state === previous, true)
  assert.equal(f.bornIds().length, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.effects.length, 0)
  assert.equal(f.published.length, 0)
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  retry.flushEffects()
  assert.deepEqual(f.bornIds(), ['owned:container:1'])
  assert.equal(f.engine.snapshot().shared.variables['containers:1'], 1)
  assert.deepEqual(f.published, ['owned:container:1'])
  assert.deepEqual(f.effects, ['created'])
})

test('retained createContainer methods expire and cannot enlist work into another current draft', () => {
  let retained: ServerScriptContext | undefined
  const f = fixture([
    script('containers:main', ctx => {
      retained = ctx
      ctx.game.createContainer(3023, 'Owned', [12, 13])
      return flow.runDefault()
    }),
  ])
  const prepared = f.prepare(),
    calls = f.calls.length,
    oldContext = retained!
  assert.throws(
    () => oldContext.game.createContainer(3023, 'Owned', [14, 13]),
    (error: any) => error.code === 'EXPIRED_DRAFT',
  )
  assert.equal(f.calls.length, calls)
  prepared.rollback()
  const second = f.engine.prepareDraft(() => {
    assert.throws(
      () => oldContext.game.createContainer(3023, 'Owned', [14, 13]),
      (error: any) => error.code === 'EXPIRED_DRAFT',
    )
  })
  assert.equal(f.calls.length, calls)
  second.commit()
  assert.equal(f.bornIds().length, 0)
})
