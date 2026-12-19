// SPDX-License-Identifier: GPL-3.0-or-later
// Owned scripts and source-shaped geometry. This is not native raycast/AP or
// committed Portal Off certification; the production Off writer remains NPC-only.
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type DoorInteractions from '../dist-types/server/authority/DoorInteractions'
import type InventoryOwnership from '../dist-types/server/authority/InventoryOwnership'
import type OriginalPortalActions from '../dist-types/server/authority/OriginalPortalActions'
import type OriginalConversationState from '../dist-types/server/authority/OriginalConversationState'
import type {
  AuthorityEntity,
  AuthorityMap,
  ActorEntity,
  PendingUse,
  AuthorityTile,
} from '../dist-types/server/authority/AuthorityTypes'
import type { ScriptPresentation, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Scripts: typeof AuthorityScripts,
  Doors: typeof DoorInteractions,
  Ownership: typeof InventoryOwnership,
  Actions: typeof OriginalPortalActions
let bindWorld: typeof import('../dist-types/server/authority/AuthorityWorldScope').bindAuthorityWorld
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: [
        "export { default as Scripts } from './server/authority/AuthorityScripts';",
        "export { default as Doors } from './server/authority/DoorInteractions';",
        "export { default as Ownership } from './server/authority/InventoryOwnership';",
        "export { default as Actions } from './server/authority/OriginalPortalActions';",
        "export { bindAuthorityWorld as bindWorld } from './server/authority/AuthorityWorldScope';",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-portal-actions.ts',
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
  ;({ Scripts, Doors, Ownership, Actions, bindWorld } = compiled.exports)
})

const PORTAL = 'Owned/Sector/0/0/Portal/door.json'
const SOURCE_NPC = 'Owned/Sector/0/0/Npc/collider.json'
const digest = (text: string) => crypto.createHash('sha256').update(text).digest('hex')
type Mode =
  | 'run'
  | 'unlock-veto'
  | 'use-veto'
  | 'install-use'
  | 'remove-use'
  | 'replace-use'
  | 'second-unlock-off'
  | 'teleport'
  | 'wake-npc'
interface Options {
  mode?: Mode
  lateFrameFault?: boolean
  publicationFault?: boolean
  noncombat?: boolean
  sourceNpc?: boolean
  farEntities?: number
}
async function fixture(t: import('node:test').TestContext, options: Options = {}) {
  const mode = options.mode ?? 'run',
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'original-portal-actions-'))
  t.after(async () => {
    await fs.rm(directory, { recursive: true, force: true })
  })
  const flags = (...initial: string[]) => {
    const values = new Set(initial)
    return Object.assign(values, {
      hasAny(names: string[]) {
        return names.some(name => values.has(name))
      },
    })
  }
  const entities = new Map<string, AuthorityEntity>(),
    tiles = new Map<string, AuthorityTile>()
  const map = {
    id: 'Owned',
    width: 1,
    height: 1,
    entityManager: { entities },
    getTile: (x: number, y: number) => tiles.get(`${x},${y}`),
    pathFind: {
      findPath() {
        throw new Error('Immediate owned action must not request a route')
      },
    },
  } as unknown as AuthorityMap
  bindWorld(new Map([['Owned', map]]), map)
  for (let x = 0; x < 5; x++)
    for (let y = 0; y < 5; y++)
      tiles.set(`${x},${y}`, {
        type: 'Tile',
        originalArtId: 0x100,
        outdoor: true,
        blocked: false,
        originalBlocking: {
          sectorMask: false,
          artBlocked: false,
          grounded: false,
          ignoringOrdinaryTileNames: false,
          associatedTileFlags: 0,
          artCause: null,
        },
      } as unknown as AuthorityTile)
  const player = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, location: { x: 1, y: 2 }, flags: flags() },
    critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: flags() },
    spell: { flags: flags() },
  } as unknown as ActorEntity
  const art = { type: 'Portal', artIdentityVersion: 1, rawId: 0x30000400 } as const
  const portal = {
    id: 'owned-door-runtime',
    sourcePath: PORTAL,
    map,
    base: { type: 'Portal', prototype: 2028, location: { x: 2, y: 2 }, flags: flags() },
    portal: { flags: flags('NeverLocked'), keyID: 0 },
    visual: { getCurrent: () => art },
  } as unknown as AuthorityEntity
  entities.set(player.id, player)
  entities.set(portal.id, portal)
  tiles.get('1,2')!.Pc = { [player.id]: player }
  tiles.get('2,2')!.Portal = { [portal.id]: portal }
  const sourceNpc = options.sourceNpc
    ? ({
        id: 'owned-collider-runtime',
        sourcePath: SOURCE_NPC,
        map,
        base: { type: 'Npc', prototype: 16000, location: { x: 2, y: 2 }, flags: flags('Off') },
        critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: flags() },
        npc: { flags: flags() },
        scriptOff: true,
      } as unknown as AuthorityEntity)
    : undefined
  if (sourceNpc) {
    entities.set(sourceNpc.id, sourceNpc)
    tiles.get('2,2')!.Npc = { [sourceNpc.id]: sourceNpc }
  }
  if (mode === 'wake-npc' && !sourceNpc) throw new Error('Owned nested Off fixture requires its registered source NPC')
  // Register before Scripts.load so every far source identity belongs to the
  // genuine ScriptEngine host. These owned Scenery poses remain outside the
  // Portal tile; no fake object/off resolver or raised instruction cap is used.
  const farEntities: AuthorityEntity[] = []
  for (let index = 0; index < (options.farEntities ?? 0); index++) {
    const entity = {
      id: `owned-far-${index}`,
      sourcePath: `Owned/Sector/0/0/Scenery/far-${index}.json`,
      map,
      base: {
        type: 'Scenery',
        prototype: 1000,
        location: { x: 16 + (index % 32), y: 16 + (Math.floor(index / 32) % 32) },
        flags: flags(),
      },
    } as unknown as AuthorityEntity
    entities.set(entity.id, entity)
    farEntities.push(entity)
  }
  class FixtureDoors extends Doors {
    override stageGoalFrame(
      pending: PendingUse,
      actor: AuthorityEntity,
      geometry: AuthorityMap,
      open: boolean,
      draft: ScriptTransactionDraft,
    ): void {
      super.stageGoalFrame(pending, actor, geometry, open, draft)
      // Enlist while the real goal preparation owns an active draft. This
      // participant runs after the production frame participant has applied.
      if (options.lateFrameFault)
        draft.enlist({
          apply: () => {
            if (this.states.get(PORTAL)!.open !== open || portal.portalOpen !== open)
              throw new Error('Owned late fault did not follow the actual frame application')
            throw new Error('Owned failure after source frame application')
          },
          rollback() {},
        })
    }
  }
  const doors = new FixtureDoors(map),
    ownership = new Ownership(map, player)
  assert.equal(!!doors.sourcePortal(PORTAL), true, 'the real Door service recognizes exact owned native Portal ART')
  const common = (letter: string) => `
    if(ctx.localNumber(0).value!==0)throw new Error('Owned invocation locals leaked');
    ctx.localNumber(0).value=17;ctx.attachment.counter(0).value++;
    ctx.shared.variable(0).value++;ctx.shared.data.order=(ctx.shared.data.order??'')+'${letter}';
    ctx.shared.data.triggerer=ctx.triggerer.id;ctx.shared.data.attachee=ctx.attachee.id;
    ctx.shared.data.extra=ctx.extra?.id??null;ctx.game.random(1,1000000);
    ctx.game.schedule('owned:later',2);ctx.ui.message('Owned ${letter}');`
  const unlock =
    common('U') +
    (mode === 'install-use' ? "ctx.game.changeScript(ctx.attachee,1,'owned:use');" : '') +
    (mode === 'remove-use' ? 'ctx.game.changeScript(ctx.attachee,1,null);' : '') +
    (mode === 'replace-use' ? "ctx.game.changeScript(ctx.attachee,1,'owned:replacement');" : '') +
    (mode === 'second-unlock-off'
      ? 'if(ctx.attachment.counter(0).value===2)ctx.game.toggleOff(ctx.attachee,true);'
      : '') +
    (mode === 'teleport' ? "ctx.game.teleport(ctx.triggerer,'Owned',[3,2]);" : '') +
    `return {kind:'${mode === 'unlock-veto' ? 'skip-default' : 'run-default'}'};`
  const use =
    common('X') +
    (mode === 'wake-npc'
      ? `ctx.game.call('owned:wake',0,{attacheeId:'${SOURCE_NPC}',triggererId:'0',extraId:null,playerId:'0'});`
      : '') +
    (mode === 'second-unlock-off'
      ? "throw new Error('Owned Use reached after second Unlock Off');"
      : `return {kind:'${mode === 'use-veto' ? 'skip-default' : 'run-default'}'};`)
  const wake = `if(ctx.attachee?.id!=='${SOURCE_NPC}'||ctx.attachee.type!=='Npc')throw new Error('Owned nested target mismatch');
    ctx.shared.variable(1).value++;ctx.shared.data.order=(ctx.shared.data.order??'')+'N';
    ctx.shared.data.wakeTarget=ctx.attachee.id;ctx.game.toggleOff(ctx.attachee,false);return {kind:'run-default'};`
  const entries: object[] = []
  for (const [name, body] of [
    ['unlock', unlock],
    ['use', use],
    ['replacement', common('Y') + "return {kind:'run-default'};"],
    ['later', "return {kind:'run-default'};"],
    ['wake', wake],
  ] as const) {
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
  const effects: ScriptPresentation[] = [],
    initialUse = {
      scriptId: mode === 'install-use' ? null : 'owned:use',
      flags: 16,
      counters: [7, 8, 9, 10],
    }
  let teleportPreparations = 0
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
          1: initialUse,
        },
        ...(sourceNpc ? { [SOURCE_NPC]: {} } : {}),
      },
    },
    effects: effect => {
      if (options.publicationFault) throw new Error('Owned presentation delivery failed')
      effects.push(effect)
    },
    prepareTeleports() {
      teleportPreparations++
      throw new Error('Owned travel preparation reached despite rejected pending portal pose')
    },
  })
  t.after(() => scripts.dispose())
  // These PC/NeverLocked fixtures never enter party/key lookup. A missing
  // source social capability must fail rather than inventing an empty party.
  const unavailable = (): never => {
    throw new Error('Owned action unexpectedly requested party/key data')
  }
  const social = {
    pcLeaderId: unavailable,
    leaderId: unavailable,
    activeFollowers: unavailable,
  } as unknown as OriginalConversationState
  const actions = new Actions({
    map,
    doors,
    scripts,
    ownership,
    social,
    calendar: null,
    packets: new Map(),
    noncombat: () => options.noncombat !== false,
  })
  const pending = (): PendingUse => ({
    targetId: PORTAL,
    entity: portal,
    location: [2, 2],
    expectedOpen: doors.states.get(PORTAL)!.open,
  })
  const data = () => (scripts.snapshot().engine.shared.data.owned?.value ?? {}) as Record<string, unknown>
  const bounded = () => {
    const snapshot = scripts.snapshot().engine
    // An initially nil physical slot need not have an engine snapshot row
    // until changeScript first materializes it. Its source header still exists.
    const use = snapshot.attachments[PORTAL + '#1'] ?? initialUse
    return {
      open: doors.states.get(PORTAL)!.open,
      ownOpen: portal.portalOpen,
      rng: snapshot.rng,
      timers: snapshot.scheduled.length,
      unlockCounter: snapshot.attachments[PORTAL + '#3']!.counters[0],
      useCounter: use.counters[0],
      useBinding: use.scriptId || null,
      useFlags: use.flags,
      variable: snapshot.shared.variables['owned:0'] ?? 0,
      nestedWake: snapshot.shared.variables['owned:1'] ?? 0,
      order: data().order ?? '',
      teleportPreparations,
    }
  }
  return {
    actions,
    scripts,
    doors,
    map,
    player,
    portal,
    sourceNpc,
    farEntities,
    tiles,
    effects,
    pending,
    data,
    bounded,
  }
}

test('live source portal opening stages four Unlocks and one Use; closing dispatches no opening hooks', async t => {
  const f = await fixture(t),
    open = f.actions.prepare(f.pending(), f.player)
  assert.equal(open.result.permissionCalls, 4)
  assert.equal(open.result.useCalls, 1)
  assert.equal(f.bounded().open, false)
  assert.equal(f.bounded().order, '')
  open.transaction.commit()
  assert.equal(f.bounded().open, true)
  assert.equal(f.portal.portalOpen, true)
  assert.equal(f.bounded().order, 'UUUXU')
  assert.equal(f.bounded().unlockCounter, 4)
  assert.equal(f.bounded().useCounter, 8)
  assert.equal(f.bounded().timers, 5)
  assert.equal(f.effects.length, 0)
  assert.equal(f.data().triggerer, '0')
  assert.equal(f.data().attachee, PORTAL)
  open.transaction.flushEffects()
  assert.equal(f.effects.length, 5)
  const beforeClose = f.bounded(),
    close = f.actions.prepare(f.pending(), f.player)
  assert.equal(close.result.permissionCalls, 0)
  assert.equal(close.result.useCalls, 0)
  close.transaction.commit()
  close.transaction.flushEffects()
  assert.equal(f.bounded().open, false)
  assert.equal(f.portal.portalOpen, false)
  assert.equal(f.bounded().order, beforeClose.order)
  assert.equal(f.bounded().timers, beforeClose.timers)
  assert.equal(f.bounded().rng, beforeClose.rng)
  assert.equal(f.effects.length, 5)
})

test('normal source permission and Use vetoes commit earlier hooks without a default frame', async t => {
  for (const [mode, order, stop] of [
    ['unlock-veto', 'UU', 'outer-denied'],
    ['use-veto', 'UUUX', 'use-veto'],
  ] as const) {
    const f = await fixture(t, { mode }),
      action = f.actions.prepare(f.pending(), f.player)
    assert.equal(action.result.stop, stop)
    assert.equal(action.transaction.runDefault, false)
    action.transaction.commit()
    action.transaction.flushEffects()
    assert.equal(f.bounded().order, order)
    assert.equal(f.bounded().open, false)
    assert.equal(f.bounded().variable, order.length)
    assert.equal(f.bounded().timers, order.length)
    assert.equal(f.effects.length, order.length)
  }
})

test('source Unlock installs, removes or replaces the Use slot in the same candidate', async t => {
  for (const [mode, order, scriptId, counter] of [
    ['install-use', 'UUUXU', 'owned:use', 8],
    ['remove-use', 'UUUU', null, 7],
    ['replace-use', 'UUUYU', 'owned:replacement', 8],
  ] as const) {
    const f = await fixture(t, { mode }),
      action = f.actions.prepare(f.pending(), f.player)
    assert.equal(f.bounded().useBinding, mode === 'install-use' ? null : 'owned:use')
    action.transaction.commit()
    action.transaction.flushEffects()
    assert.equal(f.bounded().open, true)
    assert.equal(f.bounded().order, order)
    assert.equal(f.bounded().useBinding, scriptId)
    assert.equal(f.bounded().useCounter, counter)
    assert.equal(f.bounded().useFlags, 16, 'changing code preserves the physical slot header')
  }
})

test('unsupported Portal Off during second Unlock faults before Use and discards all pending effects', async t => {
  const f = await fixture(t, { mode: 'second-unlock-off' }),
    before = f.bounded()
  // Portal Off is rejected by the actual Off capability during the hook, before
  // source goal traversal can resume. The kernel separately proves native
  // availability ordering; this case makes no committed Portal Off claim.
  assert.throws(() => f.actions.prepare(f.pending(), f.player), /Unsupported script Off target/)
  assert.equal(f.bounded().open, before.open)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, before.timers)
  assert.equal(f.bounded().unlockCounter, before.unlockCounter)
  assert.equal(f.bounded().useCounter, before.useCounter)
  assert.equal(f.bounded().variable, 0)
  assert.equal(f.portal.scriptOff === undefined, true)
  assert.equal(f.effects.length, 0)
})

test('a participant fault after the real frame write rolls back RNG, timers, slot headers and default state', async t => {
  const f = await fixture(t, { lateFrameFault: true }),
    before = f.bounded()
  const action = f.actions.prepare(f.pending(), f.player)
  assert.throws(() => action.transaction.commit(), /Owned failure after source frame application/)
  assert.equal(f.bounded().open, before.open)
  assert.equal(f.bounded().ownOpen, before.ownOpen)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, before.timers)
  assert.equal(f.bounded().unlockCounter, before.unlockCounter)
  assert.equal(f.bounded().useCounter, before.useCounter)
  assert.equal(f.bounded().useBinding, before.useBinding)
  assert.equal(f.bounded().variable, before.variable)
  assert.equal(f.bounded().order, before.order)
  assert.equal(f.effects.length, 0)
})

test('missing source floor provenance faults instead of granting Use permission or retaining pending hooks', async t => {
  const f = await fixture(t),
    before = f.bounded()
  Reflect.deleteProperty(f.tiles.get('2,2')!, 'originalBlocking')
  assert.throws(() => f.actions.prepare(f.pending(), f.player), /original.*floor|original.*target|original.*geometry/i)
  assert.equal(f.bounded().open, false)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, 0)
  assert.equal(f.bounded().variable, 0)
  assert.equal(f.effects.length, 0)
})

test('source Use outside the explicit noncombat scope is unsupported and rolls back its earlier hooks', async t => {
  const f = await fixture(t, { noncombat: false }),
    before = f.bounded()
  assert.throws(() => f.actions.prepare(f.pending(), f.player), /combat|AP|scope/i)
  assert.equal(f.bounded().open, false)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, 0)
  assert.equal(f.bounded().variable, 0)
  assert.equal(f.effects.length, 0)
})

test('pending teleport cannot use the old live cardinal pose to open a source portal', async t => {
  const f = await fixture(t, { mode: 'teleport' }),
    before = f.bounded()
  assert.throws(() => f.actions.prepare(f.pending(), f.player), /pending|teleport|placement|pose/i)
  assert.equal(f.bounded().open, false)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, 0)
  assert.equal(f.player.base.location.x, 1)
  assert.equal(f.effects.length, 0)
  assert.equal(f.bounded().teleportPreparations, 0, 'pending pose rejects before world travel is prepared')
})

test('external actor or selected collider Off drift rejects a successful prepared opening without committing any hooks', async t => {
  for (const collider of [false, true]) {
    const f = await fixture(t, { sourceNpc: collider }),
      before = f.bounded()
    const action = f.actions.prepare(f.pending(), f.player)
    assert.equal(action.result.outcome, 'queued')
    assert.equal(action.result.permissionCalls, 4)
    assert.equal(action.result.useCalls, 1)
    assert.deepEqual(f.bounded(), before, 'preparation leaves the bounded live state untouched')
    if (collider) {
      assert.equal(f.sourceNpc!.scriptOff, true)
      f.sourceNpc!.scriptOff = false
    } else f.player.scriptOff = true
    assert.throws(() => action.transaction.commit(), /Off projection changed/)
    assert.deepEqual(f.bounded(), before, 'RNG, timers, headers, shared state and final frame stay at baseline')
    assert.equal(f.effects.length, 0)
    if (collider) assert.equal(f.sourceNpc!.scriptOff, false, 'rollback preserves the external change it rejected')
    else assert.equal(f.player.scriptOff, true, 'rollback preserves the external change it rejected')
  }
})

test('a nested Use module may activate a previously Off source collider after initial geometry and reverse the whole action', async t => {
  const f = await fixture(t, { sourceNpc: true, mode: 'wake-npc' }),
    before = f.bounded()
  const offDescriptor = Object.getOwnPropertyDescriptor(f.sourceNpc!, 'scriptOff')!
  const action = f.actions.prepare(f.pending(), f.player)
  assert.equal(action.result.outcome, 'queued')
  assert.equal(action.result.permissionCalls, 4)
  assert.equal(action.result.useCalls, 1)
  assert.equal(action.transaction.objectWrites.length, 1)
  assert.deepEqual(action.transaction.objectWrites[0], { targetId: SOURCE_NPC, off: false })
  assert.equal(f.sourceNpc!.scriptOff, true)
  assert.deepEqual(f.bounded(), before)
  // Native opening does not repeat collision after Use. The guard must compare
  // the final candidate Off projection rather than its earlier geometry read.
  action.transaction.commit()
  assert.equal(f.sourceNpc!.scriptOff, false)
  assert.equal(f.portal.portalOpen, true)
  assert.equal(f.bounded().order, 'UUUXNU')
  assert.equal(f.bounded().nestedWake, 1)
  assert.equal(f.data().wakeTarget, SOURCE_NPC)
  assert.equal(f.bounded().timers, 5)
  assert.notEqual(f.bounded().rng, before.rng)
  assert.equal(f.effects.length, 0)
  action.transaction.preflightRollback()
  action.transaction.rollback()
  assert.deepEqual(f.bounded(), before)
  assert.equal(f.sourceNpc!.scriptOff, true)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.sourceNpc!, 'scriptOff'), offDescriptor)
  assert.equal(f.effects.length, 0)
})

test('original PC click conditions reject Stoned, Polymorphed, Stunned and Paralyzed before any Unlock effect', async t => {
  for (const [component, flag] of [
    ['spell', 'Stoned'],
    ['spell', 'Polymorphed'],
    ['critter', 'Stunned'],
    ['critter', 'Paralyzed'],
  ] as const) {
    const f = await fixture(t),
      before = f.bounded()
    ;(f.player[component]!.flags as unknown as Set<string>).add(flag)
    assert.throws(() => f.actions.prepare(f.pending(), f.player), /original player click entry/)
    assert.deepEqual(f.bounded(), before, 'forbidden click never stages or commits an Unlock')
    assert.equal(f.effects.length, 0)
    assert.equal(f.portal.portalOpen, false)
  }
})

test('source Near permission executes one Unlock and no Use or frame action', async t => {
  const f = await fixture(t),
    action = f.actions.preparePermission(f.player, f.portal, 2)
  assert.equal(action.result, 0)
  action.transaction.commit()
  action.transaction.flushEffects()
  assert.equal(f.bounded().order, 'U')
  assert.equal(f.bounded().unlockCounter, 1)
  assert.equal(f.bounded().useCounter, 7)
  assert.equal(f.bounded().timers, 1)
  assert.equal(f.bounded().open, false)
  assert.equal(f.effects.length, 1)
})

test('postcommit presentation faults preserve the opened door and committed hooks without replay', async t => {
  const f = await fixture(t, { publicationFault: true }),
    action = f.actions.prepare(f.pending(), f.player)
  action.transaction.commit()
  action.transaction.flushEffects()
  assert.equal(action.transaction.publicationErrors.length, 5)
  assert.equal(f.bounded().open, true)
  assert.equal(f.portal.portalOpen, true)
  assert.equal(f.bounded().order, 'UUUXU')
  assert.equal(f.bounded().timers, 5)
  assert.equal(f.bounded().variable, 5)
  action.transaction.flushEffects()
  assert.equal(action.transaction.publicationErrors.length, 5)
  assert.equal(f.bounded().timers, 5)
  assert.throws(() => action.transaction.rollback(), /Published script effects/)
  assert.equal(f.bounded().open, true)
  assert.equal(f.bounded().variable, 5)
})

// Scale coverage uses the same real Scripts/Portal services above, with owned
// source-shaped objects. It makes no Source7 runtime/native rendering claim.
test('Portal close with 1200 registered far objects keeps the genuine default script budget', async t => {
  const f = await fixture(t, { farEntities: 1200 })
  assert.equal(f.map.entityManager.entities.size, 1202)
  assert.equal(
    f.farEntities.every(entity => f.scripts.engine.host.getObject(entity.sourcePath)?.id === entity.sourcePath),
    true,
    'all far source IDs are registered by the genuine Script host',
  )
  const budget = (f.scripts.engine as unknown as { maxSteps: number }).maxSteps
  assert.equal(budget, 1000)
  assert.equal(
    f.farEntities.length > budget,
    true,
    'the former all-row Off loop necessarily charged more operations than this unchanged budget',
  )
  const opening = f.actions.prepare(f.pending(), f.player)
  opening.transaction.commit()
  opening.transaction.flushEffects()
  const opened = f.bounded(),
    closing = f.actions.prepare(f.pending(), f.player)
  assert.equal(closing.result.permissionCalls, 0)
  assert.equal(closing.result.useCalls, 0)
  closing.transaction.commit()
  closing.transaction.flushEffects()
  assert.equal(f.bounded().open, false)
  assert.equal(f.portal.portalOpen, false)
  assert.equal(f.bounded().rng, opened.rng)
  assert.equal(f.bounded().timers, opened.timers)
  assert.equal(f.bounded().order, opened.order)
  assert.equal(f.effects.length, 5)
})
test('Portal close still refuses an actual on-tile occupant among 1200 registered far objects', async t => {
  const f = await fixture(t, { farEntities: 1200 }),
    opening = f.actions.prepare(f.pending(), f.player)
  opening.transaction.commit()
  opening.transaction.flushEffects()
  const entity = f.farEntities[0]!,
    before = f.bounded()
  entity.base.location.x = 2
  entity.base.location.y = 2
  assert.throws(() => f.actions.prepare(f.pending(), f.player), /cannot close an occupied Portal tile/)
  assert.deepEqual(f.bounded(), before)
  assert.equal(f.portal.portalOpen, true)
  assert.equal(f.effects.length, 5)
  assert.deepEqual([entity.base.location.x, entity.base.location.y], [2, 2])
})
test('Portal close retains every far pose guard and rejects a late entrant before commit without changing gameplay', async t => {
  const f = await fixture(t, { farEntities: 1200 }),
    opening = f.actions.prepare(f.pending(), f.player)
  opening.transaction.commit()
  opening.transaction.flushEffects()
  const entity = f.farEntities[0]!,
    origin = [entity.base.location.x, entity.base.location.y],
    before = f.bounded(),
    closing = f.actions.prepare(f.pending(), f.player)
  entity.base.location.x = 2
  entity.base.location.y = 2
  assert.throws(() => closing.transaction.commit(), /close occupancy changed/)
  closing.transaction.rollback()
  assert.deepEqual(f.bounded(), before)
  assert.equal(f.portal.portalOpen, true)
  assert.equal(f.effects.length, 5)
  assert.deepEqual(
    [entity.base.location.x, entity.base.location.y],
    [2, 2],
    'rollback preserves the external entrant it refused',
  )
  entity.base.location.x = origin[0]!
  entity.base.location.y = origin[1]!
  const retry = f.actions.prepare(f.pending(), f.player)
  retry.transaction.commit()
  retry.transaction.flushEffects()
  assert.equal(f.bounded().open, false)
  assert.equal(f.portal.portalOpen, false)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, before.timers)
  assert.equal(f.effects.length, 5)
})

test('portal geometry separates social recheck markers from physical critter drift', async t => {
  for (const marker of ['CheckReactionBad', 'CheckAlignGood', 'CheckAlignBad', 'Stunned']) {
    const f = await fixture(t, { sourceNpc: true }),
      before = f.bounded(),
      action = f.actions.prepare(f.pending(), f.player)
    ;(f.player.critter!.flags as unknown as Set<string>).add(marker)
    if (marker === 'Stunned') {
      assert.throws(() => action.transaction.commit(), /selected action objects changed/)
    } else {
      action.transaction.commit()
      action.transaction.preflightRollback()
      action.transaction.rollback()
    }
    assert.deepEqual(f.bounded(), before)
    assert.equal(f.player.critter!.flags.has(marker), true, 'the action does not own the external social marker')
  }
})
