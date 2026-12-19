// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createSpellEyeCandyFixture } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Spell} from './server/authority/AuthoritySpellEyeCandy';
    export {default as Script} from './server/authority/AuthorityScriptEyeCandy';
    export {default as ClientSpell} from './client/ClientSpellEyeCandy';
    export {default as ClientScript} from './client/ClientScriptEyeCandy';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Engine} from './shared/scripting/ScriptEngine';
    export * from './server/authority/OriginalSpellEyeCandyContent';
    export * from './server/authority/OriginalScriptEyeCandyContent';
    export * from './shared/render/ScriptEyeCandy';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const targetId = 'owned/spell-target.mob.json'
async function fixture() {
  const source = createSpellEyeCandyFixture({ castingEntries: true }),
    content = await api.loadOriginalSpellEyeCandyContent(source.document, source.reader)
  const events = new EventEmitter(),
    prototype = {
      Base: { type: 'Npc', prototype: 900002, location: [4, 5], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
      Npc: { flags: [] },
    }
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile() {
        return structuredClone(prototype)
      },
    },
  })
  await manager.loadPrototype('900002', '900002')
  const map: any = {
    id: 'SpellFX',
    width: 2,
    height: 2,
    entityManager: manager,
    world: { events },
    getTile: () => ({ type: 'Grass' }),
  }
  const target = await manager.newEntity('target-runtime', { Base: { prototype: 900002 } })
  target.sourcePath = targetId
  target.map = map
  const engine = new api.Engine({
    resolver: { contentIdentity: 'owned-spell-fx', resolve: () => undefined },
    host: {
      getObject(id: string) {
        return id === targetId ? { id, type: 'Npc', prototype: 900002, mapId: map.id, location: [4, 5] } : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
  })
  let epoch = 1
  const options = {
    map,
    content,
    actors: [{ id: targetId, entity: target }],
    epoch: () => epoch,
    assertDraft: (draft: any) => engine.assertDraft(draft),
  }
  const service = new api.Spell(options),
    draws: { kind: string; slot: number; width: number }[] = [],
    destroyed: string[] = [],
    faults: unknown[] = []
  const lease = manager.captureEntityAllocation(target)
  const host = {
    epoch: 1,
    mapId: map.id,
    mapEpoch: 1,
    isCurrent: () => epoch === 1,
    actor: (id: string) =>
      id === targetId
        ? {
            allocation: target,
            isCurrent: () => lease.isCurrent(),
            pose: () => ({ x: 20, y: 30, depth: 4, scale: 1, visible: true }),
          }
        : null,
    async load(definition: any, layer: any) {
      return {
        sourceHash: layer.sourceHash,
        frames: Array.from({ length: definition.frameCount }, (_, i) => ({
          texture: { destroyed: false, source: { destroyed: false } },
          width: 10 + i,
          height: 8,
          hotspot: [3, 4],
        })),
        release() {},
      }
    },
    create(kind: string, slot: number) {
      return {
        update(frame: any) {
          draws.push({ kind, slot, width: frame.width })
        },
        destroy() {
          destroyed.push(kind)
        },
      }
    },
    fault(error: unknown) {
      faults.push(error)
    },
  }
  const clients: any[] = []
  const f = {
    source,
    content,
    engine,
    manager,
    target,
    map,
    service,
    options,
    host,
    draws,
    destroyed,
    faults,
    client() {
      const c = new api.ClientSpell(host)
      clients.push(c)
      return c
    },
    setEpoch(n: number) {
      epoch = n
    },
    context: () => ({ epoch, revision: 7, mapId: map.id, mapEpoch: 1 }),
    prepare(extra?: (draft: any) => void) {
      return engine.prepareDraft((draft: any) => {
        service.playComponent(targetId, 150, 2, draft)
        extra?.(draft)
      })
    },
    close() {
      for (const c of clients) c.dispose()
      engine.dispose()
      service.clear()
      content.dispose()
      manager.removeEntity(target)
      for (const p of [...manager.prototypes.values()]) manager.removeAllComponentsFromEntity(p)
      manager.prototypes.clear()
      source.files.clear()
    },
  }
  return f
}
const settle = () => new Promise<void>(resolve => setImmediate(resolve))

test('spell and script facades reject each other before granting playback or parsing wire events', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const source = createScriptEyeCandyFixture(),
    script = await api.loadOriginalScriptEyeCandyContent(source.document, source.reader)
  t.after(() => {
    script.dispose()
    source.files.clear()
  })
  assert.throws(() => new api.Script(f.options), /foreign/)
  assert.throws(() => new api.Spell({ ...f.options, content: script }), /foreign/)
  const tx = f.prepare()
  tx.commit()
  tx.flushEffects()
  const event = f.service.drain(f.context())[0]
  assert.equal(api.readSpellEyeCandyEvent(event).definitionId, 902)
  assert.throws(() => api.readScriptEyeCandyEvent(event), /selectors/)
  assert.throws(() => api.readScriptEyeCandyState(f.service.state(f.map.id)), /selectors/)
  const wrong = new api.ClientScript(f.host)
  assert.throws(() => wrong.synchronize(f.service.state(f.map.id), 7), /selectors/)
  wrong.dispose()
})

test('genuine staged spell150 destination overlays publish after the complete commit and render both verified layers', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const client = f.client(),
    tx = f.prepare()
  assert.equal(f.service.drain(f.context()).length, 0)
  tx.commit()
  assert.equal(f.service.drain(f.context()).length, 0)
  tx.flushEffects()
  tx.flushEffects()
  const rows = f.service.drain(f.context())
  assert.equal(rows.length, 1)
  assert.deepEqual([rows[0].definitionId, rows[0].actorId, rows[0].sequence], [902, targetId, 1])
  assert.equal(JSON.stringify(rows).includes('source/SpellFX'), false)
  client.synchronize(f.service.state(f.map.id), 7)
  assert.equal(client.accept(rows[0]), true)
  await settle()
  assert.deepEqual(
    f.draws.map(row => [row.kind, row.slot, row.width]),
    [
      ['fore', 0, 10],
      ['back', 0, 10],
    ],
  )
  assert.equal(f.faults.length, 0)
  assert.equal(client.accept(rows[0]), false)
  assert.equal(f.service.drain(f.context()).length, 0)
})

test('a late authoritative failure and explicit undo discard pending spell presentation without consuming a sequence', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const failed = f.prepare(draft =>
    draft.enlist({
      apply() {
        throw Error('owned late cast failure')
      },
      rollback() {},
    }),
  )
  assert.throws(() => failed.commit(), /owned late cast failure/)
  assert.equal(f.service.drain(f.context()).length, 0)
  const undone = f.prepare()
  undone.commit()
  undone.rollback()
  assert.equal(f.service.drain(f.context()).length, 0)
  const okay = f.prepare()
  okay.commit()
  okay.flushEffects()
  assert.equal(f.service.drain(f.context())[0].sequence, 1)
})

test('spell animation uses the pause-gated clock and releases the paired overlays at the original frame deadline', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const client = f.client(),
    tx = f.prepare()
  tx.commit()
  tx.flushEffects()
  client.synchronize(f.service.state(f.map.id), 7)
  client.accept(f.service.drain(f.context())[0])
  await settle()
  f.service.advance(200, true)
  client.synchronize(f.service.state(f.map.id), 8)
  assert.equal(f.service.state(f.map.id).animationMs, 0)
  assert.equal(f.destroyed.length, 0)
  f.service.advance(131, false)
  client.synchronize(f.service.state(f.map.id), 9)
  assert.equal(f.draws.at(-1)?.width, 11)
  assert.equal(f.destroyed.length, 0)
  f.service.advance(1, false)
  client.synchronize(f.service.state(f.map.id), 10)
  assert.deepEqual([...f.destroyed].sort(), ['back', 'fore'])
  assert.equal(f.faults.length, 0)
})

test('checkpoint epochs revoke staged spell plays and retire the old client without replaying presentation', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const client = f.client(),
    tx = f.prepare()
  tx.commit()
  tx.flushEffects()
  client.synchronize(f.service.state(f.map.id), 7)
  const old = f.service.drain(f.context())[0]
  client.accept(old)
  await settle()
  const stale = f.prepare()
  f.setEpoch(2)
  assert.equal(f.service.state(f.map.id).animationMs, 0)
  assert.throws(() => stale.commit(), /expired/)
  client.advance(1)
  assert.deepEqual([...f.destroyed].sort(), ['back', 'fore'])
  assert.equal(client.accept(old), false)
  const fresh = f.prepare()
  fresh.commit()
  fresh.flushEffects()
  const event = f.service.drain(f.context())[0]
  assert.deepEqual([event.epoch, event.sequence, event.beginAnimationMs], [2, 1, 0])
  assert.equal(f.faults.length, 0)
})

test('unknown components, private/nonactor targets and substituted drafts cannot stage destination playback', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.throws(
    () => f.engine.prepareDraft((draft: any) => f.service.playComponent(targetId, 150, 0, draft)),
    /unsupported/i,
  )
  assert.throws(
    () => f.engine.prepareDraft((draft: any) => f.service.playComponent('private/held-salve', 150, 2, draft)),
    /public actor/,
  )
  assert.throws(() => f.service.playComponent(targetId, 150, 2, {}), /draft/)
  assert.equal(f.service.drain(f.context()).length, 0)
})
