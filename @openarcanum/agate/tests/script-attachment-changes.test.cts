// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptObject,
  ScriptPresentation,
  ServerHandler,
  ScriptAttachmentSlot,
  JsonObject,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: "export {default as Engine} from './shared/scripting/ScriptEngine'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'script-attachment-changes.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  Engine = compiled.exports.Engine
})
const script = (id: string, handler: ServerHandler, fields: Partial<ScriptDefinition> = {}): ScriptDefinition =>
  ({ id, name: id, realm: 'server', entryPoints: { 0: handler }, ...fields }) as ScriptDefinition
type Header = ScriptAttachmentSlot['initial']
function fixture(definitions: ScriptDefinition[], { legacy = false, initial = new Map<string, Header>() } = {}) {
  const catalog = new Map(definitions.map(value => [value.id, value])),
    owners = new Map<string, ScriptObject>([
      ['door', { id: 'door', type: 'Portal', mapId: 'owned', location: [2, 2] }],
      ['npc', { id: 'npc', type: 'Npc', mapId: 'owned', location: [1, 2] }],
      ['16086.json', { id: '16086.json', type: 'Pc', mapId: 'owned', location: [1, 2] }],
    ]),
    stagedOwners = new Map<string, ScriptObject>(),
    effects: ScriptPresentation[] = [],
    off = new Map<string, boolean>()
  const canonical = (id: string) => (id === '0' ? '16086.json' : id)
  let sourceEpoch = 1
  const header = (id: string): Header => initial.get(id) ?? { scriptId: null, flags: 0, counters: [0, 0, 0, 0] }
  const host: ScriptHost = {
    getObject: id => {
      const object = owners.get(canonical(id))
      return object ? { ...object, id } : null
    },
    isOff: id => off.get(id) ?? false,
    prepareObjectWrites: changes => {
      const before = new Map(off)
      return {
        apply: () => {
          for (const row of changes) off.set(row.targetId, row.off)
        },
        rollback: () => {
          off.clear()
          for (const [id, value] of before) off.set(id, value)
        },
      }
    },
    emitPresentation: effect => effects.push(effect),
    ...(!legacy
      ? {
          attachmentSlot(object: ScriptObject, point: number): ScriptAttachmentSlot | null {
            const id = canonical(object.id),
              owner = stagedOwners.get(id) ?? owners.get(id)
            if (!owner || owner.type === 'Trap') return null
            const slotId = `${id}#${point}`,
              source = header(slotId),
              captured = JSON.stringify(source),
              epoch = sourceEpoch
            return {
              id: slotId,
              initial: structuredClone(source),
              validate() {
                if (
                  sourceEpoch !== epoch ||
                  (stagedOwners.get(id) ?? owners.get(id)) !== owner ||
                  JSON.stringify(header(slotId)) !== captured
                )
                  throw new Error('Owned physical slot source expired')
              },
            }
          },
        }
      : {}),
  }
  const engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-physical-slots-v1', resolve: id => catalog.get(id) },
    seed: 12345,
  })
  function register(id = 'door#3', scriptId = 'test:outer', flags = 0, counters = [0, 0, 0, 0], data = {}) {
    initial.set(id, { scriptId, flags, counters: [...counters] })
    engine.registerAttachment(id, { scriptId, flags, counters, data })
  }
  const invocation = (scriptId = 'test:outer', attachmentId = 'door#3') => ({
    scriptId,
    attachmentId,
    attachmentPoint: Number(attachmentId.slice(attachmentId.lastIndexOf('#') + 1)),
    triggererId: '0',
    attacheeId: 'door',
    playerId: '0',
  })
  return {
    engine,
    host,
    owners,
    stagedOwners,
    effects,
    initial,
    off,
    register,
    invocation,
    expire: () => {
      sourceEpoch++
    },
  }
}

test('lazy nil-slot installation uses source header bytes, fresh custom defaults and canonical PC identity', () => {
  const initial = new Map<string, Header>([['door#1', { scriptId: null, flags: 0x80000001, counters: [1, 2, 3, 4] }]])
  const f = fixture(
    [
      script('test:outer', ctx => {
        ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
        ctx.game.changeScript(ctx.triggerer!, 9, 'test:new')
      }),
      script('test:new', () => {}, {
        template: { flags: 99, counters: [9, 9, 9, 9] },
        attachmentSchema: {
          version: 1,
          defaults: { owned: 7 },
          validate: (value): value is JsonObject =>
            value !== null && typeof value === 'object' && Reflect.get(value, 'owned') === 7,
        },
      }),
    ],
    { initial },
  )
  f.register()
  const prepared = f.engine.prepare(f.invocation())
  assert.equal(f.engine.binding('door#1') === undefined, true)
  assert.equal(Object.keys(prepared.candidate.attachments).length, 3, 'unused physical slots are not preallocated')
  prepared.commit()
  const binding = f.engine.binding('door#1')!
  assert.equal(binding.flags, 0x80000001)
  assert.equal(binding.counters.join(','), '1,2,3,4')
  assert.equal(binding.data.owned, 7)
  assert.equal(f.engine.binding('16086.json#9')!.scriptId, 'test:new')
  assert.equal(f.engine.binding('0#9') === undefined, true)
})

test('cross-slot nil preserves existing header and modern data rather than resetting to a template', () => {
  const f = fixture([
    script('test:outer', ctx => {
      ctx.game.changeScript(ctx.attachee!, 1, null)
    }),
    script('test:new', () => {}),
  ])
  f.register()
  f.register('door#1', 'test:new', 0x80, [4, 3, 2, 1], { kept: 13 })
  const prepared = f.engine.prepare(f.invocation())
  prepared.commit()
  const after = f.engine.binding('door#1')!
  assert.equal(after.scriptId, '')
  assert.equal(after.flags, 0x80)
  assert.equal(after.counters.join(','), '4,3,2,1')
  assert.equal(after.data.kept, 13)
})

test('same-world and fresh-world rewinds may omit optional installs while required bootstrap slots remain exact', () => {
  const definitions = [
    script('test:outer', ctx => {
      ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
    }),
    script('test:new', () => {}),
  ]
  const f = fixture(definitions)
  f.register()
  const before = f.engine.snapshot()
  f.engine.prepare(f.invocation()).commit()
  const installed = f.engine.snapshot()
  f.engine.prepareRestore(before).commit()
  assert.equal(f.engine.binding('door#1') === undefined, true)
  const fresh = fixture(definitions)
  fresh.register()
  fresh.engine.prepareRestore(installed).commit()
  assert.equal(fresh.engine.binding('door#1')!.scriptId, 'test:new')
  fresh.engine.prepareRestore(before).commit()
  assert.equal(fresh.engine.binding('door#1') === undefined, true)
  const missing = structuredClone(before)
  delete missing.attachments['door#3']
  assert.throws(() => fresh.engine.prepareRestore(missing), { code: 'INVALID_SNAPSHOT' })
})

test('source nil header is recovered again after rewind, without stale runtime counters or template flags', () => {
  const initial = new Map<string, Header>([['door#1', { scriptId: null, flags: 8, counters: [6, 0, 0, 0] }]])
  const f = fixture(
    [
      script('test:outer', ctx => {
        ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
      }),
      script(
        'test:new',
        ctx => {
          ctx.attachment.counter(0).value = 42
        },
        { template: { flags: 99, counters: [9, 9, 9, 9] } },
      ),
    ],
    { initial },
  )
  f.register()
  const before = f.engine.snapshot()
  f.engine.prepare(f.invocation()).commit()
  f.engine.prepare(f.invocation('test:new', 'door#1')).commit()
  assert.equal(f.engine.binding('door#1')!.counters[0], 42)
  f.engine.prepareRestore(before).commit()
  f.engine.prepare(f.invocation()).commit()
  assert.equal(f.engine.binding('door#1')!.flags, 8)
  assert.equal(f.engine.binding('door#1')!.counters[0], 6)
})

test('extra checkpoint IDs require known canonical owners and cannot duplicate PC aliases', () => {
  const f = fixture([script('test:outer', () => {}), script('test:new', () => {})])
  f.register()
  for (const id of ['unknown#1', 'door#36', '0#1']) {
    const value = f.engine.snapshot()
    value.attachments[id] = { scriptId: 'test:new', flags: 0, counters: [0, 0, 0, 0], data: {} }
    assert.throws(() => f.engine.prepareRestore(value))
  }
  const duplicate = f.engine.snapshot(),
    header = { scriptId: 'test:new', flags: 0, counters: [0, 0, 0, 0], data: {} }
  duplicate.attachments['16086.json#1'] = structuredClone(header)
  duplicate.attachments['0#1'] = structuredClone(header)
  assert.throws(() => f.engine.prepareRestore(duplicate), /canonical/)
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 1)
})

test('optional owner admission uses a restore object graph while the live owner is absent', () => {
  const f = fixture([script('test:outer', () => {}), script('test:new', () => {})])
  f.register()
  const document = f.engine.snapshot()
  document.attachments['npc#1'] = { scriptId: 'test:new', flags: 0, counters: [0, 0, 0, 0], data: {} }
  const staged = f.owners.get('npc')!
  f.owners.delete('npc')
  f.stagedOwners.set('npc', staged)
  f.engine.prepareRestore(document, id => (id === 'npc' ? staged : f.host.getObject(id))).commit()
  assert.equal(f.engine.binding('npc#1')!.scriptId, 'test:new')
})

test('unrelated dynamic registration preserves active optional installs and drops an explicitly inactive owner on rewind', () => {
  const f = fixture([
    script('test:outer', ctx => {
      ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
      ctx.game.changeScript({ id: 'npc', type: 'Npc' }, 1, 'test:new')
    }),
    script('test:new', () => {}),
  ])
  f.register()
  f.engine.prepare(f.invocation()).commit()
  const rows = [{ id: 'npc#9', binding: { scriptId: 'test:new', flags: 0, counters: [0, 0, 0, 0] } }]
  f.engine.prepareAttachmentUniverse(rows).commit()
  assert.equal(f.engine.binding('door#1')!.scriptId, 'test:new')
  assert.equal(f.engine.binding('npc#1')!.scriptId, 'test:new')
  const restored = f.engine.snapshot()
  assert.throws(
    () => f.engine.prepareAttachmentUniverse([], { restoreSnapshot: restored, inactiveObjectIds: ['npc'] }),
    { code: 'INVALID_SNAPSHOT' },
  )
  delete restored.attachments['npc#1']
  delete restored.attachments['npc#9']
  f.engine.prepareAttachmentUniverse([], { restoreSnapshot: restored, inactiveObjectIds: ['npc'] }).commit()
  assert.equal(f.engine.binding('npc#1') === undefined, true)
  assert.equal(f.engine.binding('npc#9') === undefined, true)
  assert.equal(f.engine.binding('door#1')!.scriptId, 'test:new')
  assert.equal(f.engine.binding('door#3')!.scriptId, 'test:outer')
})

test('legacy hosts retain strict attachment identities and cannot use an unattested changeScript capability', () => {
  const f = fixture(
    [
      script('test:outer', ctx => {
        ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
      }),
      script('test:new', () => {}),
    ],
    { legacy: true },
  )
  f.register()
  assert.throws(() => f.engine.prepare(f.invocation()), { code: 'UNSUPPORTED_OPERATION' })
  const value = f.engine.snapshot()
  value.attachments['door#1'] = { scriptId: 'test:new', flags: 0, counters: [0, 0, 0, 0], data: {} }
  assert.throws(() => f.engine.prepareRestore(value), { code: 'INVALID_SNAPSHOT' })
})

test('missing/malformed/asynchronous slot proofs fail without installing state or publishing script effects', () => {
  for (const mode of ['missing', 'async-lookup', 'async-validate', 'bad-header'] as const) {
    const f = fixture([
      script('test:outer', ctx => {
        ctx.ui.message('pending')
        ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
      }),
      script('test:new', () => {}),
    ])
    f.register()
    if (mode === 'missing') f.host.attachmentSlot = () => null
    else if (mode === 'async-lookup')
      f.host.attachmentSlot = (() => Promise.resolve(null)) as unknown as NonNullable<ScriptHost['attachmentSlot']>
    else
      f.host.attachmentSlot = () => ({
        id: 'door#1',
        initial: { scriptId: null, flags: 0, counters: mode === 'bad-header' ? [0] : [0, 0, 0, 0] },
        validate: mode === 'async-validate' ? ((() => Promise.resolve()) as unknown as () => void) : () => {},
      })
    assert.throws(() => f.engine.prepare(f.invocation()))
    assert.equal(f.engine.binding('door#1') === undefined, true)
    assert.equal(f.effects.length, 0)
  }
})

test('source proof expiry before commit prevents pending slot, RNG, shared and presentation effects from committing', () => {
  const f = fixture([
    script('test:outer', ctx => {
      ctx.shared.variable(1).value = 7
      ctx.game.random(1, 1000)
      ctx.ui.message('pending')
      ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
    }),
    script('test:new', () => {}),
  ])
  f.register()
  const before = f.engine.snapshot(),
    prepared = f.engine.prepare(f.invocation())
  f.expire()
  assert.throws(() => prepared.commit(), /source expired/)
  const after = f.engine.snapshot()
  assert.equal(after.rng, before.rng)
  assert.equal(after.shared.variables['test:1'], undefined)
  assert.equal(f.engine.binding('door#1') === undefined, true)
  assert.equal(f.effects.length, 0)
})

test('missing modules and incompatible retained custom data veto the whole script transaction', () => {
  for (const missing of [true, false]) {
    const f = fixture([
      script('test:outer', ctx => {
        ctx.shared.variable(1).value = 7
        ctx.game.changeScript(ctx.attachee!, 1, missing ? 'test:missing' : 'test:strict')
      }),
      script('test:new', () => {}),
      script('test:strict', () => {}, {
        attachmentSchema: {
          version: 1,
          defaults: { strict: 1 },
          validate: (value): value is JsonObject =>
            value !== null && typeof value === 'object' && Reflect.get(value, 'strict') === 1,
        },
      }),
    ])
    f.register()
    f.register('door#1', 'test:new', 3, [1, 2, 3, 4], { kept: 2 })
    assert.throws(() => f.engine.prepare(f.invocation()), { code: missing ? 'SCRIPT_NOT_FOUND' : 'INVALID_SCHEMA' })
    assert.equal(f.engine.binding('door#1')!.scriptId, 'test:new')
    assert.equal(f.engine.binding('door#1')!.data.kept, 2)
    assert.equal(f.engine.snapshot().shared.variables['test:1'], undefined)
  }
})

test('clean ancestor preserves nested physical replacement even after an explicit self assignment equal to entry', () => {
  const f = fixture([
    script('test:outer', ctx => {
      ctx.attachment.data.before = 1
      ctx.game.call('test:inner')
      ctx.game.changeScript(ctx.attachee!, 3, 'test:outer')
      ctx.attachment.data.after = 2
    }),
    script('test:inner', ctx => {
      ctx.game.changeScript(ctx.attachee!, 3, 'test:new')
    }),
    script('test:new', () => {}),
  ])
  f.register()
  f.engine.prepare(f.invocation()).commit()
  const after = f.engine.binding('door#3')!
  // Primary441980 compares final three DWORDs, excluding these custom data
  // references. A setter instruction alone does not force native writeback.
  assert.equal(after.scriptId, 'test:new')
  assert.equal(after.data.before, 1)
  assert.equal(after.data.after, 2)
})

test('changed ancestor counter overwrites the whole nested physical header, while equal final counters/flags do not', () => {
  for (const finalChange of [false, true]) {
    const f = fixture([
      script('test:outer', ctx => {
        ctx.game.call('test:inner')
        ctx.attachment.counter(0).value = 9
        if (!finalChange) {
          ctx.attachment.counter(0).value = 0
          ctx.attachment.flag(3).value = 1
          ctx.attachment.flag(3).value = 0
        }
      }),
      script('test:inner', ctx => {
        ctx.game.changeScript(ctx.attachee!, 3, 'test:new')
      }),
      script('test:new', () => {}),
    ])
    f.register()
    f.engine.prepare(f.invocation()).commit()
    const after = f.engine.binding('door#3')!
    assert.equal(after.scriptId, finalChange ? 'test:outer' : 'test:new')
    assert.equal(after.counters[0], finalChange ? 9 : 0)
    assert.equal(after.flags, 0)
  }
})

test('auto-removal followed by explicit original script selection may finish equal and preserve a nested replacement', () => {
  const f = fixture([
    script(
      'test:outer',
      ctx => {
        ctx.game.call('test:inner')
        ctx.attachment.replace('test:outer')
      },
      { scriptFlags: 4 },
    ),
    script('test:inner', ctx => {
      ctx.game.changeScript(ctx.attachee!, 3, 'test:new')
    }),
    script('test:new', () => {}),
  ])
  f.register()
  f.engine.prepare(f.invocation()).commit()
  assert.equal(f.engine.binding('door#3')!.scriptId, 'test:new')
})

test('opcode99 uses module numeric IDs, permits unchanged self only, and handles local header flags', () => {
  const f = fixture([
    script('test:outer', ctx => {
      ctx.game.actions.changeScript(ctx.attachee!, 1, 99)
      ctx.game.actions.changeScript(ctx.attachee!, 3, -1)
      ctx.game.actions.setLocalFlag(7)
      ctx.game.actions.clearLocalFlag(0)
    }),
    script('test:99', () => {}),
  ])
  f.register('door#3', 'test:outer', 1)
  f.engine.prepare(f.invocation()).commit()
  assert.equal(f.engine.binding('door#1')!.scriptId, 'test:99')
  assert.equal(f.engine.binding('door#3')!.flags, 128)
  const bad = fixture([
    script('test:outer', ctx => {
      ctx.game.actions.changeScript(ctx.attachee!, 1, -1)
    }),
  ])
  bad.register()
  assert.throws(() => bad.engine.prepare(bad.invocation()), { code: 'UNSUPPORTED_OPERATION' })
  assert.equal(bad.engine.binding('door#1') === undefined, true)
})

test('direct-call attachment context remains ephemeral while an explicitly targeted attested slot is persistent', () => {
  const f = fixture([
    script('test:direct', ctx => {
      ctx.attachment.counter(0).value = 4
      ctx.attachment.replace('test:new')
      ctx.game.changeScript(ctx.attachee!, 1, 'test:new')
    }),
    script('test:new', () => {}),
  ])
  f.engine.prepare({ scriptId: 'test:direct', attacheeId: 'door', playerId: '0' }).commit()
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 1)
  assert.equal(f.engine.binding('door#1')!.scriptId, 'test:new')
  assert.equal(f.engine.binding('door#1')!.counters[0], 0)
})
