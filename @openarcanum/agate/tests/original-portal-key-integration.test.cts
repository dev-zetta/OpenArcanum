// SPDX-License-Identifier: GPL-3.0-or-later
// Owned native MOB/PRO bytes and scripts. The delta1 currency callback below
// is an owned draft-aware test adapter, not an implementation of retail party
// opcodes or native currency. Party, inventory and key answers remain real.
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as SocialCatalog from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type * as KeyContent from '../dist-types/server/authority/OriginalKeyContent'
import type * as CalendarApi from '../dist-types/server/authority/OriginalCalendar'
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type DoorInteractions from '../dist-types/server/authority/DoorInteractions'
import type InventoryOwnership from '../dist-types/server/authority/InventoryOwnership'
import type OriginalPortalActions from '../dist-types/server/authority/OriginalPortalActions'
import type OriginalConversationState from '../dist-types/server/authority/OriginalConversationState'
import type CharacterProgression from '../dist-types/server/authority/CharacterProgression'
import type Flags from '../dist-types/shared/Flags'
import type Location from '../dist-types/shared/Location'
import type {
  AuthorityEntity,
  ActorEntity,
  ItemEntity,
  AuthorityMap,
  AuthorityTile,
  PendingUse,
} from '../dist-types/server/authority/AuthorityTypes'
import type { DialogueEffect } from '../dist-types/server/dialogue/OriginalDialogueSyntax'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native, oid, sparse, ids } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
let converter: typeof Converter,
  socialCatalog: typeof SocialCatalog,
  keysApi: typeof KeyContent,
  calendarApi: typeof CalendarApi,
  Scripts: typeof AuthorityScripts,
  Doors: typeof DoorInteractions,
  Ownership: typeof InventoryOwnership,
  Actions: typeof OriginalPortalActions,
  State: typeof OriginalConversationState,
  Progression: typeof CharacterProgression,
  FlagSet: typeof Flags,
  Point: typeof Location
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: [
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';",
        "export * as socialCatalog from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog';",
        "export * as keysApi from './@openarcanum/agate/src/server/authority/OriginalKeyContent';",
        "export * as calendarApi from './@openarcanum/agate/src/server/authority/OriginalCalendar';",
        "export {default as Scripts} from './@openarcanum/agate/src/server/authority/AuthorityScripts';",
        "export {default as Doors} from './@openarcanum/agate/src/server/authority/DoorInteractions';",
        "export {default as Ownership} from './@openarcanum/agate/src/server/authority/InventoryOwnership';",
        "export {default as Actions} from './@openarcanum/agate/src/server/authority/OriginalPortalActions';",
        "export {default as State} from './@openarcanum/agate/src/server/authority/OriginalConversationState';",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression';",
        "export {default as FlagSet} from './@openarcanum/agate/src/shared/Flags';",
        "export {default as Point} from './@openarcanum/agate/src/shared/Location';",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-portal-key-integration.ts',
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
  ;({
    converter,
    socialCatalog,
    keysApi,
    calendarApi,
    Scripts,
    Doors,
    Ownership,
    Actions,
    State,
    Progression,
    FlagSet,
    Point,
  } = compiled.exports)
})

const NPC = `Owned/Sector/0/0/Npc/${ids[0]}.json`,
  PORTAL = `Owned/Sector/0/0/Portal/${ids[2]}.json`
const hash = (value: string | Uint8Array) => crypto.createHash('sha256').update(value).digest('hex')
const ints = (values: readonly number[]) =>
  sparse(
    4,
    values.map((value, slot) => {
      const bytes = Buffer.alloc(4)
      bytes.writeInt32LE(value)
      return { slot, bytes }
    }),
  )
const diagnostic = {
  dialogueId: 1,
  sourceEntry: 'owned/key-party.dlg',
  sourceProfile: 'owned-key-party-v1',
  sourceSha256: 'a'.repeat(64),
  recordId: 1,
  source: { offset: 0, line: 1, column: 1 },
  fieldIndex: 6,
  fieldOffset: 0,
}
function effect(kind: 'join' | 'dismiss' | 'wait'): DialogueEffect {
  return kind === 'join' ? { kind, ignoreCapacity: false, successLine: 2, diagnostic } : { kind, diagnostic }
}
type Mutation = 'none' | 'join' | 'dismiss' | 'wait' | 'remove-key'
interface Options {
  mutation?: Mutation
  following?: boolean
  ring?: readonly { slot: number; keyId: number }[]
}
async function fixture(t: import('node:test').TestContext, options: Options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'original-portal-key-integration-'))
  t.after(async () => {
    await fs.rm(directory, { recursive: true, force: true })
  })
  const type = options.ring ? 'KeyRing' : 'Key',
    prototypeId = options.ring ? 13080 : 12080,
    keyId = `Owned/Sector/0/0/${type}/${ids[1]}.json`,
    files = new Map<string, Buffer>()
  const put = (name: string, value: unknown): KeyContent.OriginalKeyFile => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0],
    npcStats = [...pcStats]
  npcStats[0] = 10
  npcStats[1] = 10
  npcStats[17] = 2
  npcStats[18] = 2100
  npcStats[19] = 100
  npcStats[21] = 0
  npcStats[27] = 7
  const common = {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_BASIC_SKILL_IDX: ints(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: ints(Array(4).fill(0)),
  }
  const name = 'Owned player'
  const pcSource = native('Pc', 16086, 'owned/16086.pro', 'prototype', {
    ...common,
    NAME: 100,
    DESCRIPTION: 200,
    PC_PLAYER_NAME: { kind: 'string', text: name, bytes: Buffer.from(name).toString('hex') },
    CRITTER_STAT_BASE_IDX: ints(pcStats),
    CRITTER_EFFECTS_IDX: ints([64]),
    CRITTER_EFFECT_CAUSE_IDX: ints([0]),
  })
  const npcPrototype = native('Npc', 17256, 'owned/17256.pro', 'prototype', {
    ...common,
    NAME: 300,
    DESCRIPTION: 400,
    CRITTER_STAT_BASE_IDX: ints(npcStats),
    CRITTER_FLAGS: 0x08000000,
    NPC_FLAGS: 2,
    NPC_AI_DATA: 31,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 7,
    NPC_WAIT: 2,
    CRITTER_EFFECTS_IDX: ints([82, 71]),
    CRITTER_EFFECT_CAUSE_IDX: ints([2, 0]),
  })
  const npcSource = native(
    'Npc',
    17256,
    `owned/${ids[0]}.mob`,
    'mobile',
    {
      LOCATION: { kind: 'int64', low: 1, high: 3 },
      CRITTER_INVENTORY_NUM: 1,
      CRITTER_INVENTORY_LIST_IDX: sparse(24, [{ slot: 0, bytes: formats.encodeOriginalObjectId(oid(2, ids[1]!)) }]),
    },
    ids[0]!,
  )
  const keyPrototype = native(type, prototypeId, `owned/${prototypeId}.pro`, 'prototype', {
    KEY_KEY_ID: 7,
    KEY_RING_FLAGS: 1,
  })
  const ring = options.ring?.map(row => ({ ...row }))
  const keySource = native(
    type,
    prototypeId,
    `owned/${ids[1]}.mob`,
    'mobile',
    {
      LOCATION: { kind: 'int64', low: 1, high: 3 },
      FLAGS: 0x1000,
      ITEM_PARENT: oid(2, ids[0]!),
      ITEM_INV_LOCATION: 0,
      ...(ring
        ? {
            KEY_RING_LIST_IDX: sparse(
              4,
              ring.map(row => {
                const bytes = Buffer.alloc(4)
                bytes.writeInt32LE(row.keyId)
                return { slot: row.slot, bytes }
              }),
            ),
          }
        : { KEY_KEY_ID: 90 }),
    },
    ids[1]!,
  )
  const registry: Converter.OriginalSocialRegistryEntry[] = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: pcSource.record.serializedId,
    },
    {
      sourcePath: NPC,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 17256,
      role: 'source',
      originalId: npcSource.record.serializedId,
    },
    {
      sourcePath: keyId,
      mapId: 'Owned',
      type,
      prototype: prototypeId,
      role: 'source',
      originalId: keySource.record.serializedId,
    },
    {
      sourcePath: PORTAL,
      mapId: 'Owned',
      type: 'Portal',
      prototype: 2028,
      role: 'source',
      originalId: oid(2, ids[2]!),
    },
  ]
  const world = registry.map(({ originalId, ...row }) => row)
  const socialOutput = converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-key-party-v1',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: pcSource.record, prototype: pcSource.record },
      { sourcePath: NPC, mapId: 'Owned', record: npcSource.record, prototype: npcPrototype.record },
    ],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from('{64}{}\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}\n'),
    },
  })
  const catalog = socialCatalog.readOriginalSocialCatalog(socialOutput.bytes, socialOutput.descriptor, world)
  const keyDescriptor: KeyContent.OriginalKeyDocument = {
    format: 'openarcanum-original-keys',
    version: 1,
    profile: 'fixed-source-keys-v1',
    sourceProfile: 'archive-editor-mob-v1',
    prototypes: [
      {
        prototypeId,
        source: put(`source/${prototypeId}.pro`, keyPrototype.bytes),
        facts: put(`facts/${prototypeId}.json`, keyPrototype.record),
      },
    ],
    items: [
      {
        sourceId: keyId,
        source: put('source/key.mob', keySource.bytes),
        facts: put('facts/key.json', {
          format: 'openarcanum-original-key-object-facts',
          version: 1,
          sourcePath: keyId,
          type,
          prototypeId,
          mobile: keySource.record,
          prototype: keyPrototype.record,
          effectiveFields: formats.resolveOriginalEntityFields(keySource.record, keyPrototype.record),
        }),
      },
    ],
  }
  const keyContent = await keysApi.loadOriginalKeyContent(keyDescriptor, {
    world,
    readBytes: async file => files.get(file),
    readJson: async file => JSON.parse(files.get(file)!.toString()),
  })
  assert.ok(keyContent)
  const entities = new Map<string, AuthorityEntity>(),
    tiles = new Map<string, AuthorityTile>(),
    map = {
      id: 'Owned',
      width: 1,
      height: 1,
      entityManager: { entities },
      getTile: (x: number, y: number) => tiles.get(`${x},${y}`),
      pathFind: {
        findPath() {
          throw new Error('Owned key action is already adjacent')
        },
      },
    } as unknown as AuthorityMap
  for (let x = 0; x < 6; x++)
    for (let y = 0; y < 6; y++)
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
  const inventory = () => ({ inventory: [], inventoryIndex: 0, inventorySource: 0 })
  const flags = (values: string[]) => {
    const value = new FlagSet()
    value.set(values)
    return value
  }
  const player = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, location: new Point(1, 2), flags: new FlagSet() },
    critter: {
      ...inventory(),
      flags: new FlagSet(),
      progressionSupported: true,
      stats: { magicPoints: 0, techPoints: 0 },
    },
    pc: { background: 0 },
    spell: { flags: new FlagSet() },
    visual: { getCurrent: () => ({ armor: 'Underwear' }) },
  } as unknown as ActorEntity
  const npc = {
    id: ids[0]!,
    sourcePath: NPC,
    map,
    base: { type: 'Npc', prototype: 17256, location: new Point(1, 3), flags: new FlagSet() },
    critter: { inventory: [{ id: keyId, slot: 0 }], inventoryIndex: 1, inventorySource: 0, flags: new FlagSet() },
    npc: { flags: new FlagSet(), aiData: 31 },
  } as unknown as ActorEntity
  const art = { type: 'Portal', artIdentityVersion: 1, rawId: 0x30000400 } as const
  const portal = {
    id: ids[2]!,
    sourcePath: PORTAL,
    map,
    base: { type: 'Portal', prototype: 2028, location: new Point(2, 2), flags: new FlagSet() },
    portal: { flags: flags(['Locked', 'AlwaysLocked']), keyID: 90 },
    visual: { getCurrent: () => art },
  } as unknown as AuthorityEntity
  const key = {
    id: ids[1]!,
    sourcePath: keyId,
    map,
    base: {
      type,
      prototype: prototypeId,
      location: new Point(1, 3),
      offset: { x: 0, y: 0 },
      flags: flags(['Inventory']),
    },
    item: { parent: NPC, flags: new FlagSet(), invLocation: 0 },
    ...(ring
      ? { keyRing: { flags: flags(['PrimaryRing']), keys: ring } }
      : { key: { flags: new FlagSet(), keyId: 90 } }),
  } as unknown as ItemEntity
  for (const entity of [player, npc, portal, key]) {
    entities.set(entity.id, entity)
    const tile = tiles.get(`${entity.base.location.x},${entity.base.location.y}`)!,
      bucket = tile[entity.base.type] as Record<string, AuthorityEntity> | undefined
    tile[entity.base.type] = { ...bucket, [entity.id]: entity }
  }
  const keys = keysApi.captureOriginalKeyItems(keyContent, new Map([[keyId, key]])),
    ownership = new Ownership(map, player)
  ownership.bindDestructionProfile(entity => {
    if (entity !== key) return false
    keys.assertCurrent(keyId)
    return true
  })
  assert.equal(portal.portal!.flags.has('Locked'), true)
  assert.equal(portal.portal!.flags.has('AlwaysLocked'), true)
  assert.equal(key.base.flags.has('Inventory'), true)
  ownership.validateCurrent()
  assert.equal(
    ownership.itemView(keyId)?.entity === key,
    true,
    'the actual ownership ledger retained this fixed source allocation',
  )
  assert.equal(ownership.itemView(keyId)?.parent, NPC)
  assert.equal(ownership.inventoryOwnerView(NPC).inventoryIndex, 1)
  assert.equal(ownership.inventoryOwnerView(NPC).entries[0]!.id, keyId)
  const attributes = Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
  const progression = new Progression(player, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  let followerCount = 0
  const social = new State({
    map,
    player,
    catalog,
    progression,
    targetIds: [NPC],
    clockMs: () => scripts.clockMs,
    areaId: () => 1,
    npcName: () => 'Owned key holder',
    prepareFollowers: candidate => {
      const before = followerCount,
        after = candidate.leaders.find(row => row.id === '0')!.followers.length
      return [
        {
          apply() {
            followerCount = after
          },
          rollback() {
            followerCount = before
          },
        },
      ]
    },
  })
  const commonScript = (letter: string) =>
    `ctx.attachment.counter(0).value++;ctx.shared.variable(0).value++;ctx.shared.data.order=(ctx.shared.data.order??'')+'${letter}';ctx.game.random(1,1000000);ctx.game.schedule('owned:later',2);ctx.ui.message('Owned key ${letter}');`
  const entries: object[] = []
  for (const [name, body] of [
    [
      'unlock',
      commonScript('U') +
        (options.mutation && options.mutation !== 'none'
          ? 'if(ctx.attachment.counter(0).value===1)ctx.game.adjustGold(ctx.triggerer,1);'
          : '') +
        "return {kind:'run-default'};",
    ],
    ['use', commonScript('X') + "return {kind:'run-default'};"],
    ['later', "return {kind:'run-default'};"],
  ] as const) {
    const source = `export default {id:'owned:${name}',name:'Owned key ${name}',realm:'server',entryPoints:{0(ctx){${body}}}};`,
      compiled = source.replace('export default', 'module.exports=')
    await fs.writeFile(path.join(directory, name + '.ts'), source)
    await fs.writeFile(path.join(directory, name + '.cjs'), compiled)
    entries.push({
      id: `owned:${name}`,
      realm: 'server',
      source: name + '.ts',
      compiled: name + '.cjs',
      sourceSha256: hash(source),
      sha256: hash(compiled),
    })
  }
  await fs.writeFile(path.join(directory, 'manifest.json'), JSON.stringify({ apiVersion: 1, scripts: entries }))
  let effects = 0,
    adapterCalls = 0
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
        [NPC]: {},
        [PORTAL]: {
          3: { scriptId: 'owned:unlock', flags: 0, counters: [0, 0, 0, 0] },
          1: { scriptId: 'owned:use', flags: 0, counters: [0, 0, 0, 0] },
        },
      },
    },
    effects: () => {
      effects++
    },
    currency: {
      amount() {
        throw new Error('Owned delta1 adapter supplies no currency balance')
      },
      transfer() {
        throw new Error('Owned delta1 adapter supplies no currency transfer')
      },
      adjust(targetId, delta, draft) {
        if (targetId !== player.id || delta !== 1)
          throw new Error('Owned party mutation requires its explicit delta1 trigger')
        adapterCalls++
        if (options.mutation === 'remove-key') {
          const drop = ownership.removeForDestruction(keyId, draft)
          ownership.finishDestruction(keyId, drop, draft)
          social.stageNpcCheckWield(NPC, draft)
        } else if (options.mutation === 'join' || options.mutation === 'dismiss' || options.mutation === 'wait') {
          const outcome = social.draft(player, draft).effect(NPC, effect(options.mutation))
          if (options.mutation === 'join' && (!outcome || outcome.kind !== 'admitted'))
            throw new Error('Owned candidate join was refused')
        } else throw new Error('Unexpected owned party mutation')
      },
    },
    finalizeDraft: draft => {
      social.finalizeDraft(draft)
      ownership.finalizeDraft(draft)
    },
  })
  social.bindScriptEngine(scripts.engine)
  t.after(() => scripts.dispose())
  if (options.following) {
    const join = scripts.engine.prepareDraft(draft => {
      const outcome = social.draft(player, draft).effect(NPC, effect('join'))
      assert.equal(outcome ? outcome.kind : undefined, 'admitted')
    })
    join.commit()
    join.flushEffects()
  }
  const calendarBytes = Buffer.from('{4}{1885}\n{5}{15}\n'),
    calendarContent = await calendarApi.loadOriginalCalendar(
      {
        format: 'openarcanum-original-calendar',
        version: 1,
        profile: 'source-arcanum-calendar-v1',
        sourceEntry: 'rules/gameinit.mes',
        source: { path: 'source/calendar.mes', sha256: hash(calendarBytes) },
      },
      { readBytes: async filename => (filename === 'source/calendar.mes' ? calendarBytes : undefined) },
    )
  assert.ok(calendarContent)
  const calendar = new calendarApi.default(calendarContent),
    doors = new Doors(map)
  t.after(() => calendar.dispose())
  const actions = new Actions({
    map,
    doors,
    scripts,
    ownership,
    social,
    calendar,
    packets: new Map([[31, true]]),
    keys,
    noncombat: () => true,
  })
  const pending = (): PendingUse => ({
    targetId: PORTAL,
    entity: portal,
    location: [2, 2],
    expectedOpen: doors.states.get(PORTAL)!.open,
  })
  const bounded = () => ({
    open: doors.states.get(PORTAL)!.open,
    parent: ownership.itemView(keyId)?.parent ?? null,
    destroyed: ownership.isDestroyed(keyId),
    party: social.activeFollowers('0').join('|'),
    leader: social.leaderId(NPC),
    followerCount,
    rng: scripts.snapshot().engine.rng,
    timers: scripts.snapshot().engine.scheduled.length,
    variable: scripts.snapshot().engine.shared.variables['owned:0'] ?? 0,
    unlocks: scripts.snapshot().engine.attachments[PORTAL + '#3']!.counters[0],
    uses: scripts.snapshot().engine.attachments[PORTAL + '#1']!.counters[0],
    order: (scripts.snapshot().engine.shared.data.owned?.value as Record<string, unknown> | undefined)?.order ?? '',
    effects,
    adapterCalls,
  })
  return {
    actions,
    scripts,
    doors,
    social,
    ownership,
    key,
    keyId,
    keys,
    keyContent,
    keyDescriptor,
    portal,
    player,
    pending,
    bounded,
  }
}

test('real source-backed matching follower key permits the controlled PC while preserving ownership and lock', async t => {
  const f = await fixture(t, { following: true }),
    before = f.bounded()
  assert.equal(f.keyContent.items[0]!.sourceSha256, f.keyDescriptor.items[0]!.source.sha256)
  assert.equal(f.keys.contentIdentity, f.keyContent.identity)
  assert.equal(f.keys.item(f.keyId).type, 'Key')
  assert.equal(f.social.activeFollowers('0').join('|'), NPC)
  const action = f.actions.prepare(f.pending(), f.player)
  assert.equal(action.result.permissionCalls, 4)
  assert.equal(action.result.useCalls, 1)
  assert.equal(f.bounded().open, false)
  action.transaction.commit()
  action.transaction.flushEffects()
  assert.equal(f.bounded().open, true)
  assert.equal(f.bounded().order, 'UUUXU')
  assert.equal(f.bounded().parent, NPC)
  assert.equal(f.bounded().destroyed, false)
  assert.equal(f.portal.portal!.flags.has('Locked'), true, 'key opening does not consume a key or clear Locked')
  assert.equal(f.bounded().party, before.party)
  assert.equal(f.bounded().uses, 1)
  f.keys.assertCurrent(f.keyId)
})

test('loaded Unlock uses an owned draft-aware adapter to join the real key holder before same-action permission', async t => {
  const f = await fixture(t, { mutation: 'join' }),
    before = f.bounded(),
    action = f.actions.prepare(f.pending(), f.player)
  assert.equal(action.result.stop, 'queued')
  assert.equal(f.bounded().party, '')
  assert.equal(f.bounded().adapterCalls, 1, 'the owned callback actually ran inside Unlock')
  action.transaction.commit()
  assert.equal(f.bounded().open, true)
  assert.equal(f.bounded().party, NPC)
  assert.equal(f.bounded().leader, '0')
  assert.equal(f.bounded().followerCount, 1)
  assert.equal(f.bounded().order, 'UUUXU')
  action.transaction.rollback()
  assert.equal(f.bounded().open, false)
  assert.equal(f.bounded().party, before.party)
  assert.equal(f.bounded().leader, before.leader)
  assert.equal(f.bounded().followerCount, before.followerCount)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, before.timers)
})

test('loaded Unlock dismissal or waiting removes the real holder from this action key sharing', async t => {
  for (const mutation of ['dismiss', 'wait'] as const) {
    const f = await fixture(t, { following: true, mutation }),
      action = f.actions.prepare(f.pending(), f.player)
    assert.equal(action.result.stop, 'outer-denied')
    assert.equal(action.result.useCalls, 0)
    assert.equal(f.bounded().adapterCalls, 1)
    action.transaction.commit()
    action.transaction.flushEffects()
    assert.equal(f.bounded().open, false)
    assert.equal(f.bounded().order, 'UU')
    assert.equal(f.bounded().party, '')
    assert.equal(f.bounded().leader, mutation === 'wait' ? '0' : null)
    assert.equal(f.bounded().parent, NPC)
    assert.equal(f.bounded().destroyed, false)
    assert.equal(f.social.party.member(NPC)!.state, mutation === 'wait' ? 'waiting' : 'unaffiliated')
  }
})

test('real same-draft owned key destruction removes it from permission before live ownership commits', async t => {
  const f = await fixture(t, { following: true, mutation: 'remove-key' }),
    action = f.actions.prepare(f.pending(), f.player)
  assert.equal(action.result.stop, 'outer-denied')
  assert.equal(f.bounded().destroyed, false)
  assert.equal(f.bounded().parent, NPC)
  assert.equal(f.bounded().adapterCalls, 1)
  action.transaction.commit()
  action.transaction.flushEffects()
  assert.equal(f.bounded().destroyed, true)
  assert.equal(f.bounded().parent, null)
  assert.equal(f.bounded().open, false)
  assert.equal(f.bounded().order, 'UU')
  assert.equal(f.ownership.inventoryOwnerView(NPC).inventoryIndex, 0)
  assert.equal(f.social.activeFollowers('0').join('|'), NPC, 'ownership mutation does not invent a party change')
})

test('live source permission respects sparse ring stored-count semantics rather than enumerating every key row', async t => {
  for (const [ring, expected] of [
    [
      [
        { slot: 0, keyId: 41 },
        { slot: 7, keyId: 90 },
      ],
      false,
    ],
    [
      [
        { slot: 1, keyId: 90 },
        { slot: 7, keyId: 1 },
      ],
      true,
    ],
  ] as const) {
    const f = await fixture(t, { following: true, ring }),
      action = f.actions.prepare(f.pending(), f.player)
    assert.equal(action.result.stop, expected ? 'queued' : 'outer-denied')
    action.transaction.commit()
    action.transaction.flushEffects()
    assert.equal(f.bounded().open, expected)
    assert.equal(f.bounded().order, expected ? 'UUUXU' : 'UU')
    assert.equal(f.bounded().parent, NPC)
    f.keys.assertCurrent(f.keyId)
  }
})

test('late same-value key component replacement rejects commit and rolls back staged party, script and default effects', async t => {
  const f = await fixture(t, { mutation: 'join' }),
    before = f.bounded(),
    action = f.actions.prepare(f.pending(), f.player)
  const original = f.key.key!
  f.key.key = { ...original }
  assert.throws(() => action.transaction.commit(), /Selected ownership reference changed|key.*changed|key.*identity/i)
  assert.equal(f.bounded().open, false)
  assert.equal(f.bounded().party, before.party)
  assert.equal(f.bounded().leader, before.leader)
  assert.equal(f.bounded().followerCount, before.followerCount)
  assert.equal(f.bounded().parent, before.parent)
  assert.equal(f.bounded().rng, before.rng)
  assert.equal(f.bounded().timers, before.timers)
  assert.equal(f.bounded().unlocks, before.unlocks)
  assert.equal(f.bounded().uses, before.uses)
  assert.equal(f.bounded().variable, before.variable)
  assert.equal(f.bounded().effects, before.effects)
  f.key.key = original
  f.keys.assertCurrent(f.keyId)
})
