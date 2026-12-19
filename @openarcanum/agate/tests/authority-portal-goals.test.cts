// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type { AuthorityEntity, AuthorityMap } from '../dist-types/server/authority/AuthorityTypes'
import type { ScriptPresentation, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Scripts: typeof AuthorityScripts
let exactWrites: typeof import('../dist-types/server/authority/InventoryOwnership').prepareExactWrites
let bindWorld: typeof import('../dist-types/server/authority/AuthorityWorldScope').bindAuthorityWorld
let Manager: typeof import('../dist-types/shared/entity/Manager').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Scripts} from './server/authority/AuthorityScripts'; export {prepareExactWrites} from './server/authority/InventoryOwnership'; export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'; export {default as Manager} from './shared/entity/Manager';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-portal-goals.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  Scripts = compiled.exports.Scripts
  exactWrites = compiled.exports.prepareExactWrites
  bindWorld = compiled.exports.bindAuthorityWorld
  Manager = compiled.exports.Manager
})

const PORTAL = 'Owned portal map/Portal/door.json',
  NPC = 'Owned portal map/Npc/actor.json'
const digest = (value: string) => crypto.createHash('sha256').update(value).digest('hex')
type Mode =
  | 'run'
  | 'unlock-veto'
  | 'use-veto'
  | 'replace-self'
  | 'unsupported-use'
  | 'portal-off'
  | 'npc-pc-state'
  | 'install-use'
  | 'install-empty-use'
  | 'remove-use'
  | 'replace-use'
  | 'install-pc'
async function fixture(
  t: import('node:test').TestContext,
  mode: Mode = 'run',
  initiallyOpen = false,
  nativeAllocations = false,
) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'authority-portal-goals-'))
  t.after(async () => {
    await fs.rm(directory, { recursive: true, force: true })
  })
  const entities = new Map<string, AuthorityEntity>(),
    map = { id: 'Owned portal map', entityManager: { entities } } as unknown as AuthorityMap
  const flags = () => {
    const values = new Set<string>()
    return Object.assign(values, {
      hasAny(names: string[]) {
        return names.some(name => values.has(name))
      },
    })
  }
  const entity = (id: string, sourcePath: string, type: string, x: number): AuthorityEntity =>
    ({
      id,
      sourcePath,
      map,
      base: { type, prototype: 1, location: { x, y: 2 }, flags: flags() },
      ...(type === 'Portal'
        ? { portal: { flags: flags(), keyID: 0 } }
        : { critter: {}, ...(type === 'Npc' ? { npc: {} } : {}) }),
    }) as unknown as AuthorityEntity
  let player = entity('0', '16086.json', 'Pc', 1),
    npc = entity('npc-runtime-id', NPC, 'Npc', 1),
    portal = entity('portal-runtime-id', PORTAL, 'Portal', 2)
  if (nativeAllocations) {
    const { EventEmitter } = require('node:events') as typeof import('node:events'),
      manager = new Manager({
        options: { headless: true },
        events: new EventEmitter(),
      } as unknown as ConstructorParameters<typeof Manager>[0])
    const allocations: AuthorityEntity[] = []
    for (const row of [player, npc, portal]) {
      const allocation = await manager.newEntity(row.id, {})
      Object.assign(allocation, row)
      allocations.push(allocation as unknown as AuthorityEntity)
    }
    map.entityManager = manager as unknown as AuthorityMap['entityManager']
    ;[player, npc, portal] = [allocations[0]!, allocations[1]!, allocations[2]!]
    t.after(() => manager.clearEntities())
  }
  for (const row of [player, npc, portal]) entities.set(row.id, row)
  const common = (letter: string, prefix: string) => `
    if(ctx.localNumber(0).value!==0||ctx.localObject(0).value!==null)throw new Error('invocation locals leaked');
    ctx.localNumber(0).value=91;ctx.localObject(0).value=ctx.attachee;
    ctx.attachment.counter(0).value++;ctx.shared.variable(0).value++;
    ctx.shared.data.order=(ctx.shared.data.order??'')+'${letter}';
    ctx.shared.data.${prefix}Triggerer=ctx.triggerer.id;ctx.shared.data.${prefix}Attachee=ctx.attachee.id;
    ctx.shared.data.${prefix}Extra=ctx.extra?.id??null;ctx.shared.data.${prefix}Player=ctx.playerObject.id;
    if(ctx.playerObject.type==='Pc')ctx.player.variable(7).value++;
    ctx.game.random(1,1000000);ctx.game.schedule('owned:later',2);ctx.ui.message('${prefix} effect');`
  const bodies: Array<[string, string]> = [
    [
      'unlock',
      common('U', 'unlock') +
        (mode === 'replace-self' ? "ctx.attachment.replace('owned:unlock-next');" : '') +
        (mode === 'install-use' || mode === 'install-empty-use'
          ? "ctx.game.changeScript(ctx.attachee,1,'owned:use');"
          : '') +
        (mode === 'remove-use' ? 'ctx.game.changeScript(ctx.attachee,1,null);' : '') +
        (mode === 'replace-use' ? "ctx.game.changeScript(ctx.attachee,1,'owned:use-next');" : '') +
        (mode === 'install-pc' ? "ctx.game.changeScript(ctx.triggerer,9,'owned:later');" : '') +
        `return {kind:'${mode === 'unlock-veto' ? 'skip-default' : 'run-default'}'};`,
    ],
    ['unlock-next', common('R', 'unlock') + "return {kind:'run-default'};"],
    [
      'use',
      common('X', 'use') +
        (mode === 'replace-self' ? 'ctx.attachment.remove();' : '') +
        (mode === 'unsupported-use' ? 'ctx.game.actions.getStoryState(ctx.localNumber(0));' : '') +
        (mode === 'portal-off' ? 'ctx.game.toggleOff(ctx.attachee,true);' : '') +
        (mode === 'npc-pc-state' ? 'ctx.player.variable(0).value++;' : '') +
        `return {kind:'${mode === 'use-veto' ? 'skip-default' : 'run-default'}'};`,
    ],
    ['later', "return {kind:'run-default'};"],
    ['use-next', common('Y', 'use') + "return {kind:'run-default'};"],
  ]
  const entries: object[] = []
  for (const [name, body] of bodies) {
    const source = `export default {id:'owned:${name}',name:'Owned portal ${name}',realm:'server',entryPoints:{0(ctx){${body}}}};`
    const compiled = source.replace('export default', 'module.exports=')
    await fs.writeFile(path.join(directory, name + '.ts'), source)
    await fs.writeFile(path.join(directory, name + '.cjs'), compiled)
    entries.push({
      id: `owned:${name}`,
      realm: 'server',
      source: name + '.ts',
      compiled: name + '.cjs',
      sourceSha256: digest(source),
      sha256: digest(compiled),
    })
  }
  await fs.writeFile(path.join(directory, 'manifest.json'), JSON.stringify({ apiVersion: 1, scripts: entries }))
  const effects: ScriptPresentation[] = []
  const scripts = await Scripts.load({
    map,
    player,
    dataPath: directory,
    descriptor: { format: 'openarcanum-script-module', version: 1, manifest: 'manifest.json' },
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: {
        '16086.json': {},
        [PORTAL]: {
          3: { scriptId: 'owned:unlock', flags: 0, counters: [0, 0, 0, 0] },
          ...(mode === 'install-empty-use'
            ? {}
            : {
                1:
                  mode === 'install-use'
                    ? { scriptId: null, flags: 16, counters: [7, 8, 9, 10] }
                    : { scriptId: 'owned:use', flags: 0, counters: [0, 0, 0, 0] },
              }),
        },
      },
    },
    effects: effect => effects.push(effect),
  })
  t.after(() => scripts.dispose())
  const state = { open: initiallyOpen, published: 0 }
  function prepare(actor = player, goal: 'open' | 'close' = 'open', failDefault = false) {
    return scripts.preparePortalGoal(PORTAL, actor, goal, (draft: ScriptTransactionDraft, invoke) => ({
      isPortal: () => portal.base.type === 'Portal',
      isClosedIdle: () => !state.open,
      isAvailable: () => !draft.objectIsOff(PORTAL) && !portal.base.flags.has('Destroyed'),
      actorCanOpen: () => !draft.objectIsOff(actor === player ? player.id : actor.sourcePath),
      permission: () => invoke(3),
      use: () => invoke(1),
      canClose: () => true,
      queueAnimation: open => {
        const before = state.open,
          check = (expected: boolean) => {
            if (state.open !== expected) throw new Error('Owned default superseded')
          }
        const writes = exactWrites(
          [[state, 'open', open]],
          () => check(before),
          () => check(open),
        )
        draft.enlist({
          apply() {
            writes.apply()
            if (failDefault) throw new Error('Owned default failed after application')
          },
          rollback: () => writes.rollback(),
          preflightRollback: () => writes.preflight(true),
          publish: () => {
            state.published++
          },
        })
      },
    }))
  }
  const data = () => (scripts.snapshot().engine.shared.data.owned?.value ?? {}) as Record<string, unknown>
  return { scripts, player, npc, portal, map, entities, effects, state, prepare, data }
}

test('real loaded PC and NPC portal goals execute four Unlocks and one Use with fresh locals and source identities', async t => {
  for (const kind of ['pc', 'npc']) {
    const f = await fixture(t),
      actor = kind === 'pc' ? f.player : f.npc,
      actorId = kind === 'pc' ? '0' : NPC
    const prepared = f.prepare(actor)
    assert.equal(prepared.result.permissionCalls, 4)
    assert.equal(prepared.result.useCalls, 1)
    assert.equal(f.state.open, false, 'preparation stages rather than applies the default')
    assert.equal(f.scripts.engine.binding(PORTAL + '#3')!.counters[0], 0)
    prepared.transaction.commit()
    const saved = f.scripts.snapshot().engine,
      data = f.data()
    assert.equal(f.state.open, true)
    assert.equal(f.state.published, 0)
    assert.equal(data.order, 'UUUXU')
    assert.equal(saved.shared.variables['owned:0'], 5)
    assert.equal(saved.attachments[PORTAL + '#3']!.counters[0], 4)
    assert.equal(saved.attachments[PORTAL + '#1']!.counters[0], 1)
    for (const prefix of ['unlock', 'use']) {
      assert.equal(data[prefix + 'Triggerer'], actorId)
      assert.equal(data[prefix + 'Attachee'], PORTAL)
      assert.equal(data[prefix + 'Player'], actorId)
    }
    assert.equal(data.unlockExtra, null)
    assert.equal(data.useExtra, actorId)
    assert.equal(saved.players[NPC] === undefined, true, 'an NPC cannot acquire PC script scope')
    if (kind === 'pc') assert.equal(saved.players['0']!.variables['owned:7'], 5)
    else assert.equal(saved.players['0'] === undefined, true)
    assert.equal(f.effects.length, 0)
    prepared.transaction.flushEffects()
    assert.equal(f.state.published, 1)
    assert.equal(f.effects.length, kind === 'pc' ? 5 : 0, 'NPC context does not impersonate the private PC audience')
  }
})

test('ordinary Unlock veto commits both initial and ignored-feedback hook effects without Use or default', async t => {
  const f = await fixture(t, 'unlock-veto'),
    prepared = f.prepare()
  assert.equal(prepared.result.stop, 'outer-denied')
  assert.equal(prepared.transaction.runDefault, false)
  prepared.transaction.commit()
  prepared.transaction.flushEffects()
  assert.equal(f.data().order, 'UU')
  assert.equal(f.scripts.snapshot().engine.shared.variables['owned:0'], 2)
  assert.equal(f.scripts.engine.binding(PORTAL + '#3')!.counters[0], 2)
  assert.equal(f.scripts.engine.binding(PORTAL + '#1')!.counters[0], 0)
  assert.equal(f.effects.length, 2)
  assert.equal(f.state.open, false)
  assert.equal(f.state.published, 0)
})

test('ordinary Use veto retains three Unlock effects and Use effects while omitting post permission and default', async t => {
  const f = await fixture(t, 'use-veto'),
    prepared = f.prepare()
  assert.equal(prepared.result.stop, 'use-veto')
  assert.equal(prepared.result.permissionCalls, 3)
  prepared.transaction.commit()
  prepared.transaction.flushEffects()
  assert.equal(f.data().order, 'UUUX')
  assert.equal(f.scripts.snapshot().engine.shared.variables['owned:0'], 4)
  assert.equal(f.effects.length, 4)
  assert.equal(f.state.open, false)
  assert.equal(f.state.published, 0)
})

test('close stages its default without executing either loaded opening attachment', async t => {
  const f = await fixture(t, 'unsupported-use', true),
    prepared = f.prepare(f.player, 'close')
  assert.equal(prepared.result.permissionCalls, 0)
  assert.equal(prepared.result.useCalls, 0)
  prepared.transaction.commit()
  prepared.transaction.flushEffects()
  assert.equal(f.state.open, false)
  assert.equal(f.state.published, 1)
  assert.equal(f.scripts.engine.binding(PORTAL + '#3')!.counters[0], 0)
  assert.equal(f.scripts.engine.binding(PORTAL + '#1')!.counters[0], 0)
  assert.equal(f.data().order, undefined)
  assert.equal(f.effects.length, 0)
})

test('late default application fault restores scopes, replaced/removed bindings, RNG, timers and the pending default', async t => {
  const f = await fixture(t, 'replace-self'),
    before = f.scripts.snapshot().engine,
    prepared = f.prepare(f.player, 'open', true)
  assert.equal(prepared.transaction.candidate.attachments[PORTAL + '#3']!.scriptId, 'owned:unlock-next')
  assert.equal(prepared.transaction.candidate.attachments[PORTAL + '#1']!.scriptId, '')
  assert.equal(prepared.transaction.candidate.scheduled.length, 5)
  assert.throws(() => prepared.transaction.commit(), /Owned default failed after application/)
  const after = f.scripts.snapshot().engine
  assert.equal(f.state.open, false)
  assert.equal(f.state.published, 0)
  assert.equal(f.effects.length, 0)
  assert.equal(after.shared.variables['owned:0'], undefined)
  assert.equal(after.players['0'] === undefined, true)
  assert.equal(after.attachments[PORTAL + '#3']!.scriptId, 'owned:unlock')
  assert.equal(after.attachments[PORTAL + '#1']!.scriptId, 'owned:use')
  assert.equal(after.attachments[PORTAL + '#3']!.counters[0], 0)
  assert.equal(after.attachments[PORTAL + '#1']!.counters[0], 0)
  assert.equal(after.rng, before.rng)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, before.scheduled.length)
})

test('unsupported Use operations and Portal Off writes roll back the entire loaded opening goal', async t => {
  for (const mode of ['unsupported-use', 'portal-off', 'npc-pc-state'] as const) {
    const f = await fixture(t, mode),
      before = f.scripts.snapshot().engine
    assert.throws(
      () => f.prepare(mode === 'npc-pc-state' ? f.npc : f.player),
      mode === 'portal-off'
        ? /Unsupported script Off target/
        : mode === 'npc-pc-state'
          ? /PC variables require a PC/
          : /getStoryState/,
    )
    const after = f.scripts.snapshot().engine
    assert.equal(after.shared.variables['owned:0'], undefined)
    assert.equal(after.players['0'] === undefined, true)
    assert.equal(after.attachments[PORTAL + '#3']!.counters[0], 0)
    assert.equal(after.attachments[PORTAL + '#1']!.counters[0], 0)
    assert.equal(after.rng, before.rng)
    assert.equal(after.nextCall, before.nextCall)
    assert.equal(after.scheduled.length, 0)
    assert.equal(f.state.open, false)
    assert.equal(f.state.published, 0)
    assert.equal(f.effects.length, 0)
    assert.equal(
      f.portal.scriptOff === undefined,
      true,
      'Portal Off is an unsupported host write, not claimed runtime behavior',
    )
  }
})

test('foreign actor/world and replaced registry identities cannot prepare a portal goal', async t => {
  const f = await fixture(t),
    originalMap = f.player.map
  assert.throws(() => f.prepare({ ...f.player } as AuthorityEntity), /unavailable|identity|registry/)
  const foreign = { id: f.map.id, entityManager: { entities: new Map() } } as unknown as AuthorityMap
  f.player.map = foreign
  assert.throws(() => f.prepare(), /unavailable|identity|registry/)
  f.player.map = originalMap
  f.entities.set(f.player.id, { ...f.player } as AuthorityEntity)
  assert.throws(() => f.prepare(), /unavailable|identity|registry/)
  f.entities.set(f.player.id, f.player)
  f.entities.set(f.portal.id, { ...f.portal } as AuthorityEntity)
  assert.throws(() => f.prepare(), /unavailable|identity|registry/)
  assert.equal(f.state.open, false)
  assert.equal(f.effects.length, 0)
  assert.equal(f.scripts.engine.binding(PORTAL + '#3')!.counters[0], 0)
})

test('Unlock installs, removes and replaces the Use hook resolved later in the same portal goal', async t => {
  for (const mode of ['install-use', 'install-empty-use', 'remove-use', 'replace-use'] as const) {
    const f = await fixture(t, mode),
      prepared = f.prepare()
    assert.equal(
      f.scripts.hasUseHook(PORTAL),
      !mode.startsWith('install'),
      'live state remains untouched during preparation',
    )
    prepared.transaction.commit()
    prepared.transaction.flushEffects()
    assert.equal(f.state.open, true)
    assert.equal(prepared.result.permissionCalls, 4)
    assert.equal(f.data().order, mode === 'remove-use' ? 'UUUU' : mode === 'replace-use' ? 'UUUYU' : 'UUUXU')
    const slot = f.scripts.snapshot().engine.attachments[PORTAL + '#1']!
    assert.equal(slot.scriptId, mode === 'remove-use' ? '' : mode === 'replace-use' ? 'owned:use-next' : 'owned:use')
    assert.equal(slot.flags, mode === 'install-use' ? 16 : 0)
    assert.deepEqual(slot.counters, mode === 'install-use' ? [8, 8, 9, 10] : [mode === 'remove-use' ? 0 : 1, 0, 0, 0])
    assert.equal(f.effects.length, mode === 'remove-use' ? 4 : 5)
  }
})

test('optional source slots survive checkpoint restoration and disappear on rewind before installation', async t => {
  for (const mode of ['install-use', 'install-empty-use'] as const) {
    const f = await fixture(t, mode),
      before = f.scripts.snapshot(),
      action = f.prepare()
    action.transaction.commit()
    action.transaction.flushEffects()
    const installed = f.scripts.snapshot()
    for (const target of [before, installed]) {
      const restored = f.scripts.prepareRestore(target)
      f.scripts.restore(restored)
      assert.equal(f.scripts.hasUseHook(PORTAL), target === installed)
      assert.equal(f.scripts.snapshot().engine.attachments[PORTAL + '#1'] === undefined, target === before)
    }
    const fresh = await fixture(t, mode),
      restored = fresh.scripts.prepareRestore(installed)
    fresh.scripts.restore(restored)
    assert.equal(fresh.scripts.hasUseHook(PORTAL), true)
    assert.deepEqual(
      fresh.scripts.snapshot().engine.attachments[PORTAL + '#1']!.counters,
      mode === 'install-use' ? [8, 8, 9, 10] : [1, 0, 0, 0],
    )
  }
})

test('late default failure rolls back optional installation and cross-slot replacement/removal', async t => {
  for (const mode of ['install-use', 'install-empty-use', 'remove-use', 'replace-use'] as const) {
    const f = await fixture(t, mode),
      before = f.scripts.snapshot(),
      action = f.prepare(f.player, 'open', true)
    assert.throws(() => action.transaction.commit(), /Owned default failed after application/)
    assert.deepEqual(f.scripts.snapshot(), before)
    assert.equal(f.state.open, false)
    assert.equal(f.effects.length, 0)
  }
})

test('canonical physical slots reject aliases, unknown owners and late recovered-header changes', async t => {
  const f = await fixture(t, 'install-use'),
    before = f.scripts.snapshot(),
    action = f.prepare()
  f.scripts.bindings.get(PORTAL)!.get(1)!.counters[0] = 99
  assert.throws(() => action.transaction.commit(), /Physical script slot source was superseded/)
  assert.deepEqual(f.scripts.snapshot(), before)
  assert.equal(f.state.open, false)
  assert.equal(f.effects.length, 0)
  f.scripts.bindings.get(PORTAL)!.get(1)!.counters[0] = 7
  const installed = f.prepare()
  installed.transaction.commit()
  installed.transaction.flushEffects()
  for (const owner of ['missing-owner', '0']) {
    const invalid = f.scripts.snapshot(),
      value = invalid.engine.attachments[PORTAL + '#1']!
    delete invalid.engine.attachments[PORTAL + '#1']
    invalid.engine.attachments[owner + '#1'] = value
    assert.throws(() => f.scripts.prepareRestore(invalid), {
      code: owner === 'missing-owner' ? 'OBJECT_NOT_FOUND' : 'INVALID_ATTACHMENT',
    })
  }
})

test('restored optional PC slots retain canonical identity across validated same-world placement', async t => {
  const f = await fixture(t, 'install-pc'),
    secondMap = { id: 'Owned second map', entityManager: f.map.entityManager } as unknown as AuthorityMap
  bindWorld(
    new Map([
      [f.map.id!, f.map],
      [secondMap.id!, secondMap],
    ]),
    f.map,
  )
  const action = f.prepare()
  action.transaction.commit()
  action.transaction.flushEffects()
  assert.equal(f.scripts.engine.binding('0#9') === undefined, true)
  assert.equal(f.scripts.engine.binding('16086.json#9')!.scriptId, 'owned:later')
  const saved = f.scripts.snapshot(),
    restored = f.scripts.prepareRestore(saved)
  f.player.map = secondMap
  f.scripts.restore(restored)
  assert.equal(f.scripts.engine.binding('16086.json#9')!.scriptId, 'owned:later')
  const bad = f.scripts.prepareRestore(saved)
  f.player.map = { id: secondMap.id, entityManager: { entities: f.entities } } as unknown as AuthorityMap
  assert.throws(() => f.scripts.restore(bad), /Physical script slot source was superseded/)
  f.player.map = secondMap
  assert.equal(f.scripts.engine.binding('16086.json#9')!.scriptId, 'owned:later')
})

test('same-draft Native Portal hooks preserve Use veto effects and original actor identities', async t => {
  for (const kind of ['pc', 'npc'] as const) {
    const f = await fixture(t, 'use-veto', false, true),
      actor = kind === 'pc' ? f.player : f.npc,
      actorId = kind === 'pc' ? '0' : NPC,
      before = f.scripts.snapshot()
    const action = f.scripts.engine.prepareHostDraft(
      draft => {
        assert.equal(f.scripts.invokePortalUnlockInDraft(PORTAL, actor, f.player, draft), true)
        return f.scripts.invokePortalUseInDraft(PORTAL, actor, f.player, draft)
      },
      { scriptId: 'engine:owned-native-portal-use', line: 0 },
    )
    assert.deepEqual(f.scripts.snapshot(), before, 'hook effects stay in the current draft')
    assert.equal(action.runDefault, false)
    action.commit()
    action.flushEffects()
    const saved = f.scripts.snapshot().engine,
      data = f.data()
    assert.equal(data.order, 'UX')
    assert.equal(data.unlockExtra, null)
    assert.equal(data.useExtra, actorId)
    assert.equal(data.useTriggerer, actorId)
    assert.equal(data.useAttachee, PORTAL)
    assert.equal(data.usePlayer, actorId)
    assert.equal(saved.attachments[PORTAL + '#1']!.counters[0], 1)
    assert.equal(saved.attachments[PORTAL + '#3']!.counters[0], 1)
    assert.equal(f.state.open, false)
    assert.equal(saved.players[NPC] === undefined, true)
    assert.equal(f.effects.length, kind === 'pc' ? 2 : 0)
  }
})

test('same-draft Native Portal Use reads attachment changes made by Unlock immediately', async t => {
  for (const mode of ['install-use', 'install-empty-use', 'remove-use', 'replace-use'] as const) {
    const f = await fixture(t, mode, false, true),
      action = f.scripts.engine.prepareHostDraft(
        draft => {
          assert.equal(f.scripts.invokePortalUnlockInDraft(PORTAL, f.npc, f.player, draft), true)
          return f.scripts.invokePortalUseInDraft(PORTAL, f.npc, f.player, draft)
        },
        { scriptId: 'engine:owned-native-portal-use', line: 0 },
      )
    assert.equal(action.runDefault, true)
    action.commit()
    action.flushEffects()
    assert.equal(f.data().order, mode === 'remove-use' ? 'U' : mode === 'replace-use' ? 'UY' : 'UX')
    assert.equal(f.state.open, false, 'Use alone does not synthesize an animation or final frame')
  }
})

test('same-draft Native Portal Use fault rolls back preceding Unlock and all hook effects', async t => {
  const f = await fixture(t, 'unsupported-use', false, true),
    before = f.scripts.snapshot()
  assert.throws(
    () =>
      f.scripts.engine.prepareHostDraft(
        draft => {
          assert.equal(f.scripts.invokePortalUnlockInDraft(PORTAL, f.npc, f.player, draft), true)
          return f.scripts.invokePortalUseInDraft(PORTAL, f.npc, f.player, draft)
        },
        { scriptId: 'engine:owned-native-portal-use', line: 0 },
      ),
    /getStoryState/,
  )
  assert.deepEqual(f.scripts.snapshot(), before)
  assert.equal(f.effects.length, 0)
  assert.equal(f.state.open, false)
})
