// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
          "export * from './@openarcanum/original-formats/src/maps/OriginalObjectType.cts'",
          "export {ORIGINAL_OBJECT_SCHEMAS} from './@openarcanum/original-formats/src/maps/OriginalObject.cts'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'scripting-object-type-controls.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(handler: (ctx: any) => any) {
  const objects = new Map<string, any>(),
    effects: any[] = [],
    definition = api.defineScript({ id: 'owned:type', name: 'type', realm: 'server', entryPoints: { 0: handler } })
  const engine = new api.Engine({
    host: {
      getObject: (id: string) => objects.get(id) ?? null,
      isOff() {
        return false
      },
      select() {
        return [...objects.values()]
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
      emitPresentation(value: any) {
        effects.push(value)
      },
    },
    resolver: {
      contentIdentity: 'owned-object-type',
      resolve(id: string) {
        return id === definition.id ? definition : undefined
      },
    },
  })
  return {
    objects,
    effects,
    engine,
    prepare: (id?: string) => engine.prepare({ scriptId: definition.id, triggererId: id ?? null }),
  }
}
test('SCR34 returns original type identities0through17 and shares the converter schema independently of ART or prototype', () => {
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
  const f = fixture(ctx => {
    ctx.at(7)
    const result = ctx.localNumber(0)
    ctx.game.actions.getObjectType(ctx.triggerer, result)
    ctx.shared.variable(0).value = ctx.number(result)
    return api.flow.runDefault()
  })
  try {
    for (let id = 0; id < names.length; id++) {
      f.objects.set('target', { id: 'target', type: names[id], prototype: 999 })
      const tx = f.prepare('target')
      tx.commit()
      tx.flushEffects()
      assert.equal(f.engine.snapshot().shared.variables['owned:0'], id)
      assert.equal(api.originalObjectTypeId(names[id]), id)
      assert.equal(api.ORIGINAL_OBJECT_SCHEMAS[id].typeId, id)
      assert.equal(api.ORIGINAL_OBJECT_SCHEMAS[id].name, names[id])
    }
    assert.equal(api.originalObjectTypeId('pc'), null)
    assert.equal(api.originalObjectTypeId('__proto__'), null)
  } finally {
    f.engine.dispose()
  }
})
test('SCR34 uses the native first quantified producer and re-resolves host metadata instead of supplied type labels', () => {
  const f = fixture(ctx => {
    const result = ctx.localNumber(0)
    ctx.game.actions.getObjectType(ctx.game.select(3), result)
    ctx.shared.variable(0).value = ctx.number(result)
    ctx.game.actions.getObjectType({ id: 'pc', type: 'Wall' }, result)
    ctx.shared.variable(1).value = ctx.number(result)
    return api.flow.runDefault()
  })
  f.objects.set('npc', { id: 'npc', type: 'Npc' })
  f.objects.set('pc', { id: 'pc', type: 'Pc' })
  try {
    const tx = f.prepare()
    tx.commit()
    assert.equal(f.engine.snapshot().shared.variables['owned:0'], 16)
    assert.equal(f.engine.snapshot().shared.variables['owned:1'], 15)
  } finally {
    f.engine.dispose()
  }
})
test('SCR34 rejects NULL unknown types and an empty quantified producer with source diagnostics before a numeric write', () => {
  for (const kind of ['null', 'missingType', 'unknownType', 'empty']) {
    let writes = 0
    const f = fixture(ctx => {
      ctx.at(11)
      ctx.game.actions.getObjectType(kind === 'empty' ? ctx.game.select(3) : ctx.triggerer, {
        kind: 'number-reference',
        get value() {
          return 0
        },
        set value(_v: number) {
          writes++
        },
      })
      return api.flow.runDefault()
    })
    if (kind === 'missingType') f.objects.set('target', { id: 'target' })
    if (kind === 'unknownType') f.objects.set('target', { id: 'target', type: 'Actor' })
    try {
      assert.throws(
        () => f.prepare(kind === 'null' || kind === 'empty' ? undefined : 'target'),
        (error: any) =>
          error.source?.line === 11 && error.source?.operation === 'getObjectType' && error.source?.opcode === 34,
      )
      assert.equal(writes, 0)
      assert.equal(f.engine.phase, 'idle')
    } finally {
      f.engine.dispose()
    }
  }
})
test('caught SCR34 destination failures poison the actual transaction and roll back shared values RNG and queued presentation', () => {
  let caught = false
  const f = fixture(ctx => {
    ctx.shared.variable(0).value = 42
    ctx.game.random(1, 20)
    ctx.ui.message('must roll back')
    ctx.at(9)
    try {
      ctx.game.actions.getObjectType(ctx.triggerer, 12)
    } catch {
      caught = true
    }
    return api.flow.runDefault()
  })
  f.objects.set('target', { id: 'target', type: 'Pc' })
  const before = f.engine.snapshot()
  try {
    assert.throws(
      () => f.prepare('target'),
      (error: any) => error.source?.line === 9 && error.source?.opcode === 34,
    )
    assert.equal(caught, true)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
    assert.equal(f.engine.phase, 'idle')
  } finally {
    f.engine.dispose()
  }
})
