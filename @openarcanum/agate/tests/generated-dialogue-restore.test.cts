// SPDX-License-Identifier: GPL-3.0-or-later
// Real ScriptEngine/AuthorityScripts and target participants over lightweight
// owned identities. This is an attachment-restore regression, not retail NPC
// source/byte admission or the complete AuthorityServer checkpoint witness.
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type { GeneratedScriptObjects } from '../dist-types/server/authority/AuthorityScripts'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path'),
  Module = require('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as Conversations} from './server/authority/OriginalConversations';
    export {default as Flags} from './shared/Flags'; export * from './shared/scripting/ScriptApi';
    export * from './server/authority/AuthorityWorldScope';
    export * as syntax from './server/dialogue/OriginalDialogueSyntax';
    export * as text from './server/dialogue/OriginalDialogueText';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'generated-dialogue-restore.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const NPC = 'authority:generated:owned:1',
  ATTACHMENT = `${NPC}#9`,
  SOURCE = 'Owned/Npc/owned-source.json',
  BASE = 'arcanum:2816',
  REPLACEMENT = 'arcanum:9999'
function fixture() {
  const registry = new Map<string, any>(),
    map: any = {
      id: 'Owned',
      width: 1,
      height: 1,
      entityManager: { entities: registry },
      getTile: () => ({ type: 'floor' }),
    }
  api.bindAuthorityWorld(new Map([['Owned', map]]), map)
  const entity = (id: string, type: string, parent?: string) => ({
    id,
    sourcePath: id,
    map,
    base: {
      type,
      prototype: type === 'Pc' ? 16086 : type === 'Npc' ? 17139 : 2000,
      location: { x: 2, y: 2 },
      flags: new api.Flags(),
    },
    ...(type === 'Pc' || type === 'Npc'
      ? { critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 } }
      : { item: { parent } }),
    ...(type === 'Npc' ? { npc: {} } : {}),
  })
  const player = entity('0', 'Pc')
  registry.set(player.id, player)
  const definitions = new Map(
    [BASE, REPLACEMENT, 'owned:unadmitted'].map(id => [
      id,
      api.defineScript({ id, name: `Owned ${id}`, realm: 'server', entryPoints: { 0() {} } }),
    ]),
  )
  definitions.set(
    'owned:install',
    api.defineScript({
      id: 'owned:install',
      name: 'Owned optional slot installer',
      realm: 'server',
      entryPoints: {
        0(ctx: import('../dist-types/shared/scripting/ScriptApi').ServerScriptContext) {
          ctx.game.changeScript(ctx.attachee!, 1, BASE)
        },
      },
    }),
  )
  const scripts = Reflect.construct(api.AuthorityScripts, [
    map,
    player,
    { contentIdentity: 'owned-generated-dialogue-restore-v1', resolve: (id: string) => definitions.get(id) },
    undefined,
    () => {},
  ]) as AuthorityScripts
  const kinds = ['Npc', 'Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    objects = kinds.map((kind, index) => entity(index ? `${NPC}#child:${index}` : NPC, kind, index ? NPC : undefined))
  for (const object of objects) registry.set(object.id, object)
  const generated = {
    objects,
    entityRegistry: registry,
    attachments: objects.map((object, index) => ({
      objectId: object.id,
      slots: index ? {} : { 9: { scriptId: BASE, flags: 0, counters: [0, 0, 0, 0] } },
    })),
  } as unknown as GeneratedScriptObjects
  const registration = scripts.prepareGeneratedRegistration(generated)
  registration.apply()
  registration.publish()
  const program = (id: number) =>
    api.syntax.compileOriginalDialogue({
      format: 'openarcanum-original-dialogue',
      version: 1,
      id,
      sourceEntry: `owned/${id}.dlg`,
      sourceProfile: 'owned-generated-restore-v1',
      sha256: 'a'.repeat(64),
      records: [
        {
          kind: 'npc',
          id: 1,
          iq: 0,
          text: 'Owned greeting',
          femaleText: '',
          speechIdText: '',
          effects: '',
          target: 0,
          source: { offset: 0, line: 1, column: 1 },
        },
        {
          kind: 'pc',
          id: 2,
          iq: 1,
          gender: null,
          text: 'Owned close',
          conditions: '',
          effects: '',
          target: 0,
          source: { offset: 1, line: 2, column: 1 },
        },
      ],
    })
  const programs = new Map([
    [BASE, program(2816)],
    [REPLACEMENT, program(9999)],
  ])
  const world = {
    leaderId: () => null,
    pcLeaderId: () => null,
    isJilted: () => false,
    draft() {
      throw Error('This target restore test never executes gameplay dialogue')
    },
  }
  const conversations = new api.Conversations({
    map,
    scripts,
    world,
    definitions: [],
    programs,
    text: api.text.createOriginalDialogueTextResolver({
      format: 'openarcanum-original-dialogue-text',
      version: 1,
      sourceProfile: 'owned-generated-restore-v1',
      mes: [],
    }),
    mapEpoch: () => 1,
    mutationRevision: () => 1,
  })
  const npc = objects[0]!
  assert.ok('critter' in npc && npc.npc, 'the first owned generated identity is an NPC with its required components')
  const base = npc.base,
    critter = npc.critter,
    npcComponent = npc.npc
  let lineageAvailable = true
  const targets = (attachments: Record<string, any>) => {
    // The same captured validated candidate supplies both declaration and
    // binding guard. Native slot metadata must not reintroduce a removed hook.
    const bindings = new Map(Object.entries(attachments).map(([id, row]) => [id, row.scriptId as string]))
    const binding = (id: string) => {
        const scriptId = bindings.get(id)
        return scriptId ? { scriptId } : null
      },
      slot = binding(ATTACHMENT)
    return conversations.prepareGeneratedTargets({
      definitions:
        slot && programs.has(slot.scriptId)
          ? [{ id: NPC, sourcePath: SOURCE, scriptId: slot.scriptId, label: 'Owned generated speaker' }]
          : [],
      entityRegistry: registry,
      binding,
      assertLineage(definition: any, entity: any) {
        if (
          !lineageAvailable ||
          definition.sourcePath !== SOURCE ||
          entity !== npc ||
          npc.base !== base ||
          npc.critter !== critter ||
          npc.npc !== npcComponent ||
          registry.get(NPC) !== npc
        )
          throw Error('Owned source lineage changed')
      },
    })
  }
  const initial = targets(scripts.engine.snapshot().attachments)
  initial.apply()
  initial.publish()
  const baseline = scripts.snapshot()
  const checkpoint = (scriptId: string) => {
    const value = structuredClone(baseline)
    value.engine.attachments[ATTACHMENT]!.scriptId = scriptId
    return value
  }
  const prepare = (saved: any) => {
    const restored = scripts.prepareRestore(saved, undefined, generated)
    let target: any
    try {
      target = targets(restored.transaction.candidate.attachments)
    } catch (error) {
      restored.transaction.rollback()
      throw error
    }
    return {
      restored,
      target,
      apply() {
        scripts.restore(restored)
        try {
          target.apply()
        } catch (error) {
          target.rollback()
          scripts.rollbackRestore(restored)
          target.discard?.()
          throw error
        }
      },
      rollback() {
        target.preflightRollback?.()
        target.rollback()
        scripts.rollbackRestore(restored)
        target.discard?.()
      },
      publish() {
        restored.transaction.flushEffects()
        target.publish?.()
      },
      discard() {
        target.discard?.()
        restored.transaction.rollback()
      },
    }
  }
  return {
    scripts,
    conversations,
    generated,
    npc,
    baseline,
    checkpoint,
    prepare,
    targets,
    binding: () => scripts.engine.peekBinding(ATTACHMENT)?.scriptId,
    visible: () => conversations.snapshots().map((row: any) => row.id),
    failLineage: () => {
      lineageAvailable = false
    },
  }
}

test('generated recovered empty slots install lazily and survive registration, same-world rewind and fresh restoration', () => {
  const f = fixture(),
    before = f.scripts.snapshot()
  const installed = f.scripts.engine.prepare({
    scriptId: 'owned:install',
    attacheeId: NPC,
    triggererId: '0',
    playerId: '0',
  })
  installed.commit()
  installed.flushEffects()
  const saved = f.scripts.snapshot(),
    extra = `${NPC}#1`
  assert.equal(saved.engine.attachments[extra]!.scriptId, BASE)
  const registration = f.scripts.prepareGeneratedRegistration(f.generated)
  registration.apply()
  registration.publish()
  assert.equal(f.scripts.engine.binding(extra)!.scriptId, BASE)
  f.scripts.restore(f.scripts.prepareRestore(before, undefined, f.generated))
  assert.equal(f.scripts.engine.binding(extra) === undefined, true)
  f.scripts.restore(f.scripts.prepareRestore(saved, undefined, f.generated))
  assert.equal(f.scripts.engine.binding(extra)!.scriptId, BASE)
  const fresh = fixture()
  fresh.scripts.restore(fresh.scripts.prepareRestore(saved, undefined, fresh.generated))
  assert.equal(fresh.scripts.engine.binding(extra)!.scriptId, BASE)
  assert.equal(Object.keys(fresh.scripts.snapshot().engine.attachments).length, 2)
  const pending = fresh.scripts.prepareRestore(saved, undefined, fresh.generated)
  fresh.npc.sourcePath = 'replaced-source'
  assert.throws(() => fresh.scripts.restore(pending), /identity|metadata|source|registry/i)
  fresh.npc.sourcePath = NPC
  pending.transaction.rollback()
  assert.equal(fresh.scripts.engine.binding(extra)!.scriptId, BASE)
  f.scripts.dispose()
  fresh.scripts.dispose()
})

test('removed Dialog9 is a valid generated script checkpoint and creates no conversation target or publication fault', () => {
  const f = fixture(),
    restored = f.prepare(f.checkpoint(''))
  assert.equal(restored.restored.transaction.candidate.attachments[ATTACHMENT]!.scriptId, '')
  restored.apply()
  assert.equal(f.binding(), '')
  assert.equal(f.conversations.targets.has(NPC), false)
  assert.deepEqual(f.visible(), [])
  assert.doesNotThrow(() => restored.publish())
})

test('a baseline checkpoint restores Dialog9 after its live removal, applying targets after the script candidate', () => {
  const f = fixture(),
    removed = f.prepare(f.checkpoint(''))
  removed.apply()
  removed.publish()
  const restored = f.prepare(f.baseline)
  assert.equal(f.binding(), '')
  restored.apply()
  restored.publish()
  assert.equal(f.binding(), BASE)
  assert.deepEqual(f.visible(), [NPC])
  assert.equal(f.conversations.targets.get(NPC).scriptId, BASE)
})

test('an admitted loaded replacement changes code identity while preserving generated entity and source lineage', () => {
  const f = fixture(),
    old = f.conversations.targets.get(NPC),
    restored = f.prepare(f.checkpoint(REPLACEMENT))
  restored.apply()
  restored.publish()
  assert.equal(f.binding(), REPLACEMENT)
  assert.equal(f.conversations.targets.get(NPC).scriptId, REPLACEMENT)
  assert.ok(f.conversations.targets.get(NPC).entity === f.npc, 'replacement retains the same generated allocation')
  assert.ok(f.conversations.targets.get(NPC) !== old, 'changed code creates a fresh target identity')
  assert.deepEqual(f.visible(), [NPC])
  const baseline = f.prepare(f.baseline)
  baseline.apply()
  baseline.publish()
  assert.equal(f.binding(), BASE)
})

test('a loaded server script without an admitted dialogue program remains a script binding and grants no Talk target', () => {
  const f = fixture(),
    restored = f.prepare(f.checkpoint('owned:unadmitted'))
  restored.apply()
  restored.publish()
  assert.equal(f.binding(), 'owned:unadmitted')
  assert.equal(f.conversations.targets.has(NPC), false)
  assert.deepEqual(f.visible(), [])
})

test('target apply checks committed bindings and cannot precede the restored ScriptEngine transaction', () => {
  const f = fixture(),
    old = f.conversations.targets.get(NPC),
    restored = f.prepare(f.checkpoint(REPLACEMENT))
  assert.throws(() => restored.target.apply(), /committed script attachments/)
  assert.equal(f.binding(), BASE)
  assert.ok(f.conversations.targets.get(NPC) === old, 'failed apply preserves the exact old target')
  restored.discard()
})

test('late restore failure preflights and rewinds target metadata before the old ScriptEngine bindings return', () => {
  const f = fixture(),
    old = f.conversations.targets.get(NPC),
    before = f.scripts.snapshot(),
    restored = f.prepare(f.checkpoint(REPLACEMENT))
  restored.apply()
  assert.equal(f.binding(), REPLACEMENT)
  assert.equal(f.conversations.targets.get(NPC).scriptId, REPLACEMENT)
  restored.rollback()
  assert.equal(f.binding(), BASE)
  assert.ok(f.conversations.targets.get(NPC) === old, 'rollback restores the exact prior target')
  assert.deepEqual(f.scripts.snapshot(), before)
  assert.deepEqual(f.visible(), [NPC])
})

test('discarded or failed source-lineage preparation cannot publish target or binding changes', () => {
  const f = fixture(),
    old = f.conversations.targets.get(NPC),
    before = f.scripts.snapshot(),
    discarded = f.prepare(f.checkpoint(''))
  discarded.discard()
  assert.ok(f.conversations.targets.get(NPC) === old, 'discard leaves the old target intact')
  assert.deepEqual(f.scripts.snapshot(), before)
  const restored = f.prepare(f.checkpoint(REPLACEMENT))
  f.failLineage()
  assert.throws(() => restored.apply(), /source lineage changed/)
  assert.equal(f.binding(), BASE)
  assert.ok(f.conversations.targets.get(NPC) === old, 'source failure preserves the prior target')
  assert.deepEqual(f.scripts.snapshot(), before)
})
