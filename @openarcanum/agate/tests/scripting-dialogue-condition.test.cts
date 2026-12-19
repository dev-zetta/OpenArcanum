// SPDX-License-Identifier: GPL-3.0-or-later
// Native4451B0:1A: NPC16 reads4C1110; other types call the application460460.
import type {
  ScriptHost,
  ScriptObject,
  ScriptDefinition,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents: "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        resolveDir: root,
        sourcefile: 'owned-dialogue-condition.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  Engine = compiled.exports.Engine
})
function fixture() {
  const objects = new Map<string, ScriptObject>(),
    effects: unknown[] = [],
    reads: string[] = [],
    selected: string[] = []
  let handler: (ctx: ServerScriptContext) => void = () => {},
    application = false,
    interlocutor: string | null = null
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff() {
      return false
    },
    select: () => selected.map(id => objects.get(id)!),
    prepareObjectWrites() {
      return { apply() {}, rollback() {} }
    },
    emitPresentation(value) {
      effects.push(value)
    },
    dialogueState: {
      npcInterlocutor(id) {
        reads.push('npc:' + id)
        return interlocutor
      },
      applicationState(id) {
        reads.push('application:' + id)
        return application
      },
    },
  }
  objects.set('pc', { id: 'pc', type: 'Pc' })
  objects.set('npc', { id: 'npc', type: 'Npc' })
  objects.set('wall', { id: 'wall', type: 'Wall' })
  const definition: ScriptDefinition = {
      id: 'owned:dialogue-condition',
      name: 'Dialogue condition',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.at(7)
          handler(ctx)
        },
      },
    },
    engine = new Engine({
      host,
      seed: 7,
      resolver: {
        contentIdentity: 'owned-dialogue-condition',
        resolve: (id: string) => (id === definition.id ? definition : undefined),
      },
    })
  const invoke = (fn: typeof handler) => {
    handler = fn
    return engine.prepare({ scriptId: definition.id, triggererId: 'pc', attacheeId: 'npc', playerId: 'pc' })
  }
  const prime = invoke(() => {})
  prime.commit()
  prime.flushEffects()
  return {
    engine,
    host,
    objects,
    reads,
    effects,
    selected,
    invoke,
    setApplication(value: boolean) {
      application = value
    },
    setInterlocutor(value: string | null) {
      interlocutor = value
    },
  }
}
function publish(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
const source26 = (error: unknown) => {
  const e = error as { source?: { line?: number; operation?: string; opcode?: number } }
  return e.source?.line === 7 && e.source?.operation === 'objIsInDialog' && e.source?.opcode === 26
}

test('condition26 uses NPC slot0 independently of application state and resolves registered type metadata', () => {
  const f = fixture()
  try {
    f.setApplication(true)
    const before = f.engine.snapshot()
    publish(
      f.invoke(ctx => {
        assert.equal(ctx.game.isInDialogue(ctx.attachee), false)
        assert.equal(ctx.game.isInDialogue({ id: 'pc', type: 'Npc' }), true)
        assert.equal(ctx.game.conditions.objIsInDialog({ id: 'wall', type: 'Npc' }), true)
      }),
    )
    f.setInterlocutor('pc')
    f.setApplication(false)
    publish(
      f.invoke(ctx => {
        assert.equal(ctx.game.isInDialogue(ctx.attachee), true)
        assert.equal(ctx.game.conditions.objIsInDialog(ctx.triggerer), false)
      }),
    )
    assert.deepEqual(f.reads, ['npc:npc', 'application:pc', 'application:wall', 'npc:npc', 'application:pc'])
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('all seventeen non-NPC original types delegate to the application callback, including noncritters', () => {
  const f = fixture()
  try {
    f.setApplication(true)
    const names = [
      'Wall',
      'Portal',
      'Container',
      'Scenery',
      'Projectile',
      'Weapon',
      'Ammo',
      'Armor',
      'Gold',
      'Food',
      'Scroll',
      'Key',
      'KeyRing',
      'Written',
      'Generic',
      'Pc',
      'Npc',
      'Trap',
    ]
    for (const type of names) {
      f.objects.set(type, { id: type, type })
      publish(f.invoke(ctx => assert.equal(ctx.game.isInDialogue({ id: type }), type !== 'Npc')))
    }
    assert.equal(f.reads.filter(s => s.startsWith('application:')).length, 17)
    assert.equal(f.reads.filter(s => s.startsWith('npc:')).length, 1)
  } finally {
    f.engine.dispose()
  }
})

test('condition26 aggregates every selected object in native order and requires a nonempty EVERY', () => {
  const f = fixture()
  try {
    f.setApplication(true)
    for (const ids of [[], ['npc', 'pc'], ['pc', 'wall']]) {
      f.selected.splice(0, f.selected.length, ...ids)
      f.reads.length = 0
      publish(
        f.invoke(ctx => {
          assert.equal(ctx.game.conditions.objIsInDialog(ctx.game.select(2)), ids.length === 2 && ids[0] === 'pc')
          assert.equal(ctx.game.conditions.objIsInDialog(ctx.game.select(3)), ids.includes('pc'))
        }),
      )
      assert.deepEqual(
        f.reads,
        [...ids, ...ids].map(id => (id === 'npc' ? 'npc:' : 'application:') + id),
      )
    }
  } finally {
    f.engine.dispose()
  }
})

test('NULL unknown and malformed type operands fault with condition26 diagnostics and poison caught failures', () => {
  const f = fixture()
  try {
    f.objects.set('unknown', { id: 'unknown', type: 'not-original' })
    f.objects.set('untyped', { id: 'untyped' })
    const before = f.engine.snapshot()
    for (const value of [null, { id: 'missing' }, { id: 'unknown' }, { id: 'untyped' }]) {
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.shared.variable(8).value = 9
            try {
              ctx.game.conditions.objIsInDialog(value)
            } catch {}
          }),
        source26,
      )
      assert.deepEqual(f.engine.snapshot(), before)
    }
  } finally {
    f.engine.dispose()
  }
})

test('missing providers and invalid asynchronous results fault atomically instead of inventing false', () => {
  const f = fixture()
  try {
    const host = f.host as any,
      before = f.engine.snapshot()
    for (const [target, provider] of [
      ['npc', undefined],
      ['pc', undefined],
      ['npc', { npcInterlocutor: () => '', applicationState: () => false }],
      ['npc', { npcInterlocutor: () => 0, applicationState: () => false }],
      ['npc', { npcInterlocutor: () => Promise.resolve(null), applicationState: () => false }],
      ['pc', { npcInterlocutor: () => null, applicationState: () => 1 }],
      ['pc', { npcInterlocutor: () => null, applicationState: () => Promise.resolve(false) }],
    ] as const) {
      host.dialogueState = provider
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.shared.flag(9).value = 1
            ctx.game.random(0, 100)
            ctx.ui.message('must roll back')
            try {
              ctx.game.isInDialogue({ id: target })
            } catch {}
          }),
        source26,
      )
      assert.deepEqual(f.engine.snapshot(), before)
      assert.deepEqual(f.effects, [])
    }
  } finally {
    f.engine.dispose()
  }
})

test('dialogue predicates remain world-owned and their named capability expires after preparation', () => {
  const f = fixture(),
    other = fixture()
  let retained: ServerScriptContext['game']['isInDialogue'] | undefined
  try {
    f.setApplication(true)
    publish(
      f.invoke(ctx => {
        retained = ctx.game.isInDialogue
        assert.equal(retained(ctx.triggerer), true)
      }),
    )
    publish(other.invoke(ctx => assert.equal(ctx.game.isInDialogue(ctx.triggerer), false)))
    assert.throws(() => retained!({ id: 'pc' }))
    assert.deepEqual(f.effects, [])
  } finally {
    f.engine.dispose()
    other.engine.dispose()
  }
})
