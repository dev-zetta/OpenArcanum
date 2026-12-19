// SPDX-License-Identifier: GPL-3.0-or-later
// Authored version119 healthy PC bytes and actual one-sector Server startup.
// Real SCR60/Source coordinator integration; no retail tile, physical movement,
// complete default death/corpse, worn-resistance or public Heal acceptance is claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalMerchantFixture } = require('./fixtures/original-merchant.cts') as {
  originalMerchantFixture: import('./fixtures/original-merchant.cts').OwnedOriginalMerchantFixture
}
const { zip } = require('../../../examples/inventory-workshop/generate.cts') as {
  zip(entries: readonly (readonly [string, Buffer])[]): Buffer
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {readAuthorityOriginalPcArmorClass} from './@openarcanum/agate/src/server/authority/AuthorityOriginalPcArmorClass'",
        "export {readAuthorityResourceSourcePcArmorClass} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {prepareOwnWrites} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
        "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
        "export {readAuthorityResourceActor} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {readAuthorityResourceSourcePcHealRate,stageAuthorityResourceOriginalPcFatigueAbsolute} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {stageAuthorityResourceOriginalPcDyingVeto} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {assertAuthorityResourceOriginalPcDyingVetoReading} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {captureAuthorityResourcePlanningLife,assertAuthorityResourcePlanningLife,reviewAuthorityResourcePlanningLife,discardAuthorityResourcePlanningLife} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {assertAuthoritySourcePcDyingStage} from './@openarcanum/agate/src/server/authority/AuthoritySourcePcScriptDamage'",
        "export {originalItemDecayGameSeconds} from './@openarcanum/agate/src/server/authority/AuthorityOriginalItemDecay'",
        "export {loadOriginalSourceResourceContent} from './@openarcanum/agate/src/server/authority/OriginalSourceResourceContent'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-source-pc-script-damage-server-tests.ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const ARMOR = 'Owned/Sector/0/0/Armor/33333333-4444-4555-8666-777777777777.json'
const attributes = () =>
  Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
type FixtureOptions = {
  amount?: number
  damageType?: number
  hook?: 'run' | 'veto' | 'nested' | 'nested-veto'
  dying?: string
  worn?: boolean
  itemLocation?: number
  driver?: string
  armorSource?: boolean
  baseArmorClass?: number
  armorAdjustment?: number
  magicArmorAdjustment?: number
  magicComplexity?: number
}
async function fixture(t: import('node:test').TestContext, options: FixtureOptions = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-source-resource-server-')),
    servers: any[] = [],
    files = new Map<string, Buffer>(),
    pcDamage = 0
  t.after(async () => {
    for (const server of [...servers].reverse()) {
      await server.stop()
      assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
      assert.equal(server.assetLoader.archives.length, 0)
    }
    await fs.rm(directory, { recursive: true, force: true })
  })
  const hasHeldItem = options.worn || options.itemLocation !== undefined
  const h = originalMerchantFixture(api),
    stats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0]
  const player = h.object(15, 'prototype', {
    ...(options.armorSource ? { AC: options.baseArmorClass ?? 0 } : {}),
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    HP_DAMAGE: pcDamage,
    CRITTER_STAT_BASE_IDX: h.integers(stats),
    CRITTER_BASIC_SKILL_IDX: h.integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: h.integers(Array(4).fill(0)),
    CRITTER_EFFECTS_IDX: h.integers([64]),
    CRITTER_EFFECT_CAUSE_IDX: h.integers([0]),
    ...(hasHeldItem
      ? {
          CRITTER_INVENTORY_NUM: 1,
          CRITTER_INVENTORY_LIST_IDX: h.sparse(24, [
            { slot: 0, value: h.id('guid', '33333333-4444-4555-8666-777777777777') },
          ]),
        }
      : {}),
  })
  const registry = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: player.serializedId,
    },
    ...(hasHeldItem
      ? [
          {
            sourcePath: ARMOR,
            mapId: 'Owned',
            type: 'Armor',
            prototype: 8000,
            role: 'source',
            originalId: h.id('guid', '33333333-4444-4555-8666-777777777777'),
          },
        ]
      : []),
  ]
  const source = api.converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-standalone-source-pc64',
    registry,
    actors: [{ sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player }],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{0}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: { sourceEntry: 'owned/effect.mes', bytes: Buffer.from('{64}{}\n') },
  })
  const put = (name: string, value: unknown) => files.set(name, Buffer.from(JSON.stringify(value)))
  const pc = {
    Base: {
      type: 'Pc',
      prototype: 16086,
      ...(options.armorSource ? { armorClass: options.baseArmorClass ?? 0 } : {}),
      location: [3, 5],
      offset: [0, 0],
      flags: ['Dynamic'],
      health: { points: 0, adjustment: 0, damage: pcDamage },
      resistance: { damage: 0, fire: 0, electrical: 0, poison: 0, magic: 0 },
    },
    Critter: {
      inventory: hasHeldItem ? [{ id: ARMOR, slot: 0 }] : [],
      inventoryIndex: hasHeldItem ? 1 : 0,
      inventorySource: 0,
      flags: [],
      fatigue: { points: 0, adjustment: 0, damage: 0 },
      stats: { ...attributes(), level: 1, poisonLevel: 0, race: 'Human' },
      progressionSupported: true,
    },
    Pc: { background: 0, flags: [] },
    Spell: { flags: [] },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Underwear',
          weapon: 'Unarmed',
          shield: 'None',
          animation: 'Stand',
          stage: 'South',
          frame: 0,
        },
      },
      render: { flags: [] },
    },
  }
  if (hasHeldItem) {
    const armor = {
      Base: {
        type: 'Armor',
        prototype: 8000,
        location: [3, 5],
        offset: [0, 0],
        flags: ['Dynamic', 'Inventory', 'Flat', 'NoBlock'],
        health: { points: 10, adjustment: 0, damage: 0 },
      },
      Item: {
        parent: '16086.json',
        invLocation: options.itemLocation ?? 1006,
        weight: 10,
        magicWeightAdj: 0,
        worth: 10,
        magicTechComplexity: options.magicComplexity ?? 0,
        flags: [],
      },
      Armor: {
        flags: ['SizeMedium'],
        armorClassAdjustment: options.armorAdjustment ?? 0,
        magicArmorClassAdjustment: options.magicArmorAdjustment ?? 0,
        silentMoveAdjustment: 0,
        magicSilentMoveAdjustment: 0,
        unarmedBonusDamage: 0,
      },
      Spell: { flags: [] },
      Visual: { classes: { current: { type: 'Item', rawId: 0x10000000, frame: 0 } }, render: { flags: [] } },
    }
    put('Prototypes/Armor/8000.json', {
      ...armor,
      Base: { ...armor.Base, flags: ['Flat', 'NoBlock'] },
      Item: { ...armor.Item, parent: null, invLocation: 0 },
    })
    put(ARMOR, armor)
  }
  put('16086.json', pc)
  put('Prototypes/Pc/16086.json', pc)
  put('Owned/Map.json', { width: 1, height: 1, startLocation: [3, 5] })
  put('Owned/Sector/0/0/Sector.json', {
    tiles: Array.from({ length: 64 }, () =>
      Array.from({ length: 64 }, () => ({ type: 'Tile', resource: 'owned-floor' })),
    ),
    lights: [],
    roof: [],
  })
  put('rules/Progression.json', {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
  })
  // The production loader reads this genuine supplier as a bounded loose file.
  files.set('rules/OriginalSocialCatalog.json', Buffer.from(source.bytes))
  const rule = {
    format: 'openarcanum-original-source-resources',
    version: 1,
    profile: 'controlled-pc64-v1',
    actorId: '16086.json',
    social: { ...source.descriptor, catalog: 'rules/OriginalSocialCatalog.json', sha256: hash(source.bytes) },
  }
  put('rules/OriginalSourceResources.json', rule)
  {
    const bytes = Buffer.from('{4}{1885}{5}{15}\n')
    files.set('source/calendar.mes', bytes)
    put('rules/OriginalCalendar.json', {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: { path: 'source/calendar.mes', sha256: hash(bytes) },
    })
  }
  const driver =
    options.driver ??
    `ctx.localNumber(0).value=37;ctx.game.actions.damage(ctx.playerObject,${options.amount ?? 10},${options.damageType ?? 3});if(ctx.localNumber(0).value!==37)throw Error('outer local changed');ctx.shared.variable(90).value=ctx.game.hitPoints(ctx.playerObject).current;`
  const hook = options.hook
    ? `if(ctx.triggerer!==null||ctx.extra!==null||ctx.attachee?.id!=='0'||ctx.playerObject?.id!=='0')throw Error('TakingDamage header');if(ctx.localNumber(0).value!==0)throw Error('TakingDamage locals');ctx.localNumber(0).value=91;ctx.shared.variable(70).value++;ctx.attachment.counter(0).value++;${options.hook.startsWith('nested') ? 'ctx.game.damage(ctx.playerObject,2,3);' : ''}return {kind:${JSON.stringify(options.hook.endsWith('veto') ? 'skip-default' : 'run-default')}};`
    : ''
  const scriptSource = '// Independently authored Source PC SCR60 integration module.\n',
    compiled = `let retained;const value={id:'owned:source-pc-damage',name:'Owned Source PC damage',realm:'server',entryPoints:{0(ctx){retained=ctx.game.damage;${driver}return {kind:'run-default'}}},retainedDamage(){return retained}};module.exports=value;`
  const hookSource = '// Authored actual TakingDamage23 attachment.\n',
    hookCompiled = `module.exports={id:'owned:source-pc-taking-damage',name:'Owned TakingDamage',realm:'server',entryPoints:{0(ctx){${hook}}}}`
  files.set('scripts/source-pc-taking-damage.ts', Buffer.from(hookSource))
  files.set('scripts/source-pc-taking-damage.cjs', Buffer.from(hookCompiled))
  const dyingSource = '// Independently authored Dying12 integration module.\n',
    dyingCompiled = `module.exports={id:'owned:source-pc-dying',name:'Owned Dying',realm:'server',entryPoints:{0(ctx){${options.dying ?? "return {kind:'run-default'}"}}}}`
  files.set('scripts/source-pc-dying.ts', Buffer.from(dyingSource))
  files.set('scripts/source-pc-dying.cjs', Buffer.from(dyingCompiled))
  files.set('scripts/source-pc-damage.ts', Buffer.from(scriptSource))
  files.set('scripts/source-pc-damage.cjs', Buffer.from(compiled))
  put('scripts/manifest.json', {
    apiVersion: 1,
    scripts: [
      {
        id: 'owned:source-pc-damage',
        realm: 'server',
        source: 'source-pc-damage.ts',
        compiled: 'source-pc-damage.cjs',
        sourceSha256: hash(Buffer.from(scriptSource)),
        sha256: hash(Buffer.from(compiled)),
      },
      {
        id: 'owned:source-pc-taking-damage',
        realm: 'server',
        source: 'source-pc-taking-damage.ts',
        compiled: 'source-pc-taking-damage.cjs',
        sourceSha256: hash(Buffer.from(hookSource)),
        sha256: hash(Buffer.from(hookCompiled)),
      },
      {
        id: 'owned:source-pc-dying',
        realm: 'server',
        source: 'source-pc-dying.ts',
        compiled: 'source-pc-dying.cjs',
        sourceSha256: hash(Buffer.from(dyingSource)),
        sha256: hash(Buffer.from(dyingCompiled)),
      },
    ],
  })
  put('rules/ScriptModule.json', { format: 'openarcanum-script-module', version: 1, manifest: 'scripts/manifest.json' })
  put('rules/ScriptBindings.json', {
    format: 'openarcanum-script-bindings',
    version: 1,
    objects: {
      '16086.json': {
        ...(options.hook
          ? { 23: { scriptId: 'owned:source-pc-taking-damage', flags: 0, counters: [0, 0, 0, 0] } }
          : {}),
        ...(options.dying ? { 12: { scriptId: 'owned:source-pc-dying', flags: 0, counters: [0, 0, 0, 0] } } : {}),
      },
    },
  })
  files.set('archives/Prototypes.zip', zip([...files].filter(([name]) => name.startsWith('Prototypes/'))))
  files.set('archives/Owned.zip', zip([...files].filter(([name]) => name.startsWith('Owned/'))))
  for (const [name, bytes] of files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  const create = () => {
    const server = api.createAuthorityServer({
      dataPath: directory,
      mapId: 'Owned',
      tickMs: 1000,
      checkpointPath: path.join(directory, 'checkpoint.json'),
    })
    servers.push(server)
    return server
  }
  return { create, rule, bytes: source.bytes, world: registry.map(({ originalId, ...row }) => row) }
}
const state = (server: any) => ({ resources: server.resources.snapshot(), scripts: server.scripts.engine.snapshot() })
const reading = (server: any) => api.readAuthorityResourceActor(server.resources, server.player)
const publish = (transaction: any) => {
  transaction.commit()
  transaction.flushEffects()
  assert.equal(transaction.publicationErrors.length, 0)
}
const restore = (server: any, saved: any) => server.applyCheckpoint(server.validateCheckpoint(structuredClone(saved)))
const immediate = () => new Promise<void>(resolve => setImmediate(resolve))

const invocation = {
  scriptId: 'owned:source-pc-damage',
  entryLine: 0,
  attachmentPoint: 1,
  triggererId: '0',
  attacheeId: null,
  extraId: null,
  playerId: '0',
}
const prepare = (server: any) => server.scripts.engine.prepare(invocation)
const sourceHealth = (server: any) => ({
  hp: reading(server).hitPoints,
  rawHpDamage: server.player.base.health.damage,
  rawFatigueDamage: server.player.critter.fatigue.damage,
  rawPoison: server.player.critter.stats.poisonLevel,
})
const row = (server: any) => server.resources.snapshot().actors[0]
const hookCount = (server: any) => server.scripts.engine.snapshot().shared.variables['owned:70'] ?? 0
const dyingVeto = (hp: number) =>
  `if(ctx.triggerer!==null||ctx.extra!==null||ctx.attachee?.id!=='0'||ctx.playerObject?.id!=='0')throw Error('Dying header');if(ctx.game.hitPoints(ctx.attachee).current!==${hp})throw Error('Dying must observe lethal HP');if(ctx.localNumber(0).value!==0)throw Error('Dying locals');ctx.localNumber(0).value=81;ctx.shared.variable(71).value++;ctx.shared.variable(72).value=ctx.game.random(1,100);ctx.attachment.counter(0).value++;return {kind:'skip-default'};`

test('Dying12 veto observes lethal HP after all setters and retains actual dead state without forcing32000 or restoring HP', async t => {
  const f = await fixture(t, { amount: 35, hook: 'run', dying: dyingVeto(-5) }),
    server = f.create()
  await server.loadWorld()
  const rng = server.scripts.engine.snapshot().rng
  publish(prepare(server))
  assert.deepEqual(sourceHealth(server), { hp: -5, rawHpDamage: 0, rawFatigueDamage: 0, rawPoison: 0 })
  assert.equal(reading(server).life, 'dead')
  assert.equal(server.player.combatLife, 'dead')
  assert.equal(row(server).healthDamage, 35)
  assert.deepEqual(
    [server.resources.snapshot().sequence, row(server).healthSequence, row(server).fatigueSequence],
    [3, 2, 1],
  )
  const script = server.scripts.engine.snapshot()
  assert.equal(script.shared.variables['owned:71'], 1)
  assert.equal(script.shared.variables['owned:90'], -5)
  assert.notEqual(script.rng, rng)
  assert.equal(server.scripts.engine.binding('16086.json#12').counters[0], 1)
  assert.equal(hookCount(server), 1)
  assert.deepEqual(
    script.scheduled,
    [
      {
        id: 'call:1',
        dueMs: 3600000,
        event: { kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: 54000 },
      },
    ],
    'a Dying veto never schedules corpse24',
  )
  publish(prepare(server))
  assert.equal(reading(server).hitPoints, -5)
  assert.equal(row(server).healthDamage, 35)
  assert.equal(hookCount(server), 2, 'already-dead check remains after TakingDamage and resistance queries')
  assert.equal(
    server.scripts.engine.binding('16086.json#12').counters[0],
    1,
    'already-dead damage never runs Dying again',
  )
  assert.throws(() => server.createCheckpoint(), /Dying-veto.*checkpoint/)
  const raw = server.resources.snapshot()
  assert.throws(() => server.resources.prepareRestore(raw, raw.clockMs), /damage.*writer scope/)
})

test('Dying12 veto rolls back private provenance HP timer RNG attachment state and globals before a successful retry', async t => {
  const f = await fixture(t, { amount: 30, dying: dyingVeto(0) }),
    server = f.create()
  await server.loadWorld()
  const before = state(server),
    effects = structuredClone(server.scriptEffects)
  assert.throws(
    () => api.assertAuthorityResourceOriginalPcDyingVetoReading(server.resources, server.player),
    /Dying-veto reading/,
  )
  const failed = server.scripts.engine.prepareDraft((draft: any) => {
    draft.invoke(invocation)
    draft.enlist({
      apply() {
        assert.equal(reading(server).life, 'dead')
        throw Error('late Dying participant')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /late Dying participant/)
  assert.deepEqual(state(server), before)
  assert.equal(server.player.combatLife, 'conscious')
  assert.deepEqual(server.scriptEffects, effects)
  assert.equal(Object.getOwnPropertyDescriptor(server, 'vitalsChanged')?.value, false)
  const undo = prepare(server)
  undo.commit()
  assert.equal(reading(server).hitPoints, 0)
  assert.doesNotThrow(() => api.assertAuthorityResourceOriginalPcDyingVetoReading(server.resources, server.player))
  undo.preflightRollback()
  undo.rollback()
  assert.deepEqual(state(server), before)
  assert.equal(server.player.combatLife, 'conscious')
  assert.throws(
    () => api.assertAuthorityResourceOriginalPcDyingVetoReading(server.resources, server.player),
    /Dying-veto reading/,
  )
  publish(prepare(server))
  assert.equal(reading(server).hitPoints, 0)
  assert.equal(server.scripts.engine.binding('16086.json#12').counters[0], 1)
  assert.equal(server.resources.snapshot().sequence, 3)
})

test('Dying12 default-tail refusal and script faults undo the entire provisional lethal invocation', async t => {
  for (const tail of ["return {kind:'run-default'};", "throw Error('authored Dying fault');"]) {
    const f = await fixture(t, {
        amount: 30,
        dying:
          'ctx.shared.variable(71).value++;ctx.shared.variable(72).value=ctx.game.random(1,100);ctx.attachment.counter(0).value++;' +
          tail,
      }),
      server = f.create()
    await server.loadWorld()
    const before = state(server)
    assert.throws(() => prepare(server), /SCRIPT_FAILED|Dying|Poison|script/i)
    assert.deepEqual(state(server), before)
    assert.equal(reading(server).hitPoints, 30)
    assert.equal(server.player.combatLife, 'conscious')
    assert.equal(server.scripts.engine.binding('16086.json#12').counters[0], 0)
    await server.stop()
    await immediate()
  }
})

test('Dying12 provenance cannot cross worlds be restored from DATA or be borrowed by a forged coordinator', async t => {
  const f = await fixture(t, { amount: 30, dying: dyingVeto(0) }),
    first = f.create(),
    second = f.create()
  await first.loadWorld()
  await second.loadWorld()
  const alive = first.createCheckpoint(),
    otherBefore = state(second)
  publish(prepare(first))
  const dead = first.resources.snapshot()
  assert.throws(() => second.resources.prepareRestore(dead, dead.clockMs), /damage.*writer scope/)
  let traps = 0
  const forged = new Proxy(
    {},
    {
      get() {
        traps++
        throw Error('forged provider touched')
      },
      getOwnPropertyDescriptor() {
        traps++
        throw Error('forged descriptor touched')
      },
    },
  )
  assert.throws(
    () =>
      second.scripts.engine.prepareHostDraft((draft: any) =>
        api.stageAuthorityResourceOriginalPcDyingVeto(second.resources, forged, second.player, 30, 2, draft),
      ),
    /coordinator/,
  )
  assert.throws(
    () =>
      second.scripts.engine.prepareHostDraft((draft: any) =>
        api.assertAuthoritySourcePcDyingStage(forged, second.resources, second.player, draft, 'hp', 30, 0),
      ),
    /coordinator/,
  )
  assert.equal(traps, 0)
  assert.deepEqual(state(second), otherBefore)
  restore(first, alive)
  assert.equal(reading(first).hitPoints, 30)
  assert.equal(first.player.combatLife, 'conscious')
  assert.doesNotThrow(() => first.createCheckpoint())
  publish(prepare(first))
  assert.equal(reading(first).hitPoints, 0)
  assert.equal(reading(second).hitPoints, 30)
})

test('Dying12 nested damage has fresh invocation locals and cannot borrow the outer provisional setter', async t => {
  const body = dyingVeto(0).replace(
    "return {kind:'skip-default'};",
    "ctx.game.damage(ctx.playerObject,5,3);if(ctx.localNumber(0).value!==81)throw Error('Dying local leaked');return {kind:'skip-default'};",
  )
  const f = await fixture(t, { amount: 30, hook: 'run', dying: body }),
    server = f.create()
  await server.loadWorld()
  publish(prepare(server))
  assert.equal(reading(server).hitPoints, 0)
  assert.equal(row(server).healthDamage, 30)
  assert.equal(hookCount(server), 2)
  assert.equal(server.scripts.engine.binding('16086.json#12').counters[0], 1)
  assert.deepEqual(
    [server.resources.snapshot().sequence, row(server).healthSequence, row(server).fatigueSequence],
    [3, 2, 1],
  )
})

test('Dying12 veto retains an earlier type8 event which later expires without recovering a dead PC', async t => {
  const f = await fixture(t, {
      driver: 'ctx.game.damage(ctx.playerObject,3,4);ctx.game.damage(ctx.playerObject,30,3);',
      dying: dyingVeto(0),
    }),
    server = f.create()
  await server.loadWorld()
  publish(prepare(server))
  const fatigue = reading(server).fatiguePoints
  assert.equal(
    server.scripts.engine.snapshot().scheduled.filter((r: any) => r.event.kind === 'original-fatigue').length,
    1,
  )
  assert.deepEqual([row(server).healthDamage, row(server).fatigueDamage], [30, 3])
  assert.equal(reading(server).life, 'dead')
  for (let i = 0; i < 39; i++) {
    publish(server.scripts.engine.prepareAdvance(250))
    await immediate()
  }
  const before = state(server),
    expiry = server.scripts.engine.prepareAdvance(250)
  expiry.commit()
  assert.equal(reading(server).fatiguePoints, fatigue)
  assert.equal(reading(server).hitPoints, 0)
  assert.equal(
    server.scripts.engine.snapshot().scheduled.some((r: any) => r.event.kind === 'original-fatigue'),
    false,
  )
  expiry.preflightRollback()
  expiry.rollback()
  assert.deepEqual(state(server), before)
  publish(server.scripts.engine.prepareAdvance(250))
  assert.equal(reading(server).fatiguePoints, fatigue)
  assert.equal(
    server.scripts.engine.snapshot().scheduled.some((r: any) => r.event.kind === 'original-fatigue'),
    false,
  )
  assert.equal(server.scripts.engine.binding('16086.json#12').counters[0], 1)
})

test('Dying12 planning receipts retain the exact observed prefix while stale life cannot authorize a subsequent query', async t => {
  const f = await fixture(t, { amount: 30, dying: dyingVeto(0) }),
    server = f.create()
  await server.loadWorld()
  const before = state(server)
  let old: any, fresh: any, draft: any
  const prepareReceipt = () =>
    server.scripts.engine.prepareDraft((current: any) => {
      draft = current
      old = api.captureAuthorityResourcePlanningLife(server.resources, current, [server.player])
      current.invoke(invocation)
      assert.doesNotThrow(() => api.assertAuthorityResourcePlanningLife(old.proof, server.resources, current))
      assert.throws(
        () => api.reviewAuthorityResourcePlanningLife(old.proof, server.resources, current),
        /stale planning life/,
      )
      fresh = api.captureAuthorityResourcePlanningLife(server.resources, current, [server.player])
      assert.equal(old.rows[0].life, 'conscious')
      assert.equal(fresh.rows[0].life, 'dead')
      assert.equal(fresh.rows[0].hitPoints, 0)
    })
  const transaction = prepareReceipt()
  try {
    assert.equal(
      api.reviewAuthorityResourcePlanningLife(old.proof, server.resources, draft).phase,
      'prepared',
      'sealed revoked drafts review retained inputs, never start another numeric query',
    )
    transaction.commit()
    assert.equal(api.assertAuthorityResourcePlanningLife(old.proof, server.resources, draft).phase, 'applied')
    transaction.preflightRollback()
    transaction.rollback()
    assert.equal(api.assertAuthorityResourcePlanningLife(old.proof, server.resources, draft).phase, 'undone')
    assert.deepEqual(state(server), before)
  } finally {
    if (old) api.discardAuthorityResourcePlanningLife(old.proof, server.resources)
    if (fresh) api.discardAuthorityResourcePlanningLife(fresh.proof, server.resources)
  }
  const retry = prepareReceipt()
  try {
    publish(retry)
    assert.equal(reading(server).life, 'dead')
  } finally {
    api.discardAuthorityResourcePlanningLife(old.proof, server.resources)
    api.discardAuthorityResourcePlanningLife(fresh.proof, server.resources)
  }
  const otherFixture = await fixture(t),
    other = otherFixture.create()
  await other.loadWorld()
  const otherBefore = state(other)
  let unrelated: any
  try {
    assert.throws(
      () =>
        other.scripts.engine.prepareDraft((current: any) => {
          unrelated = api.captureAuthorityResourcePlanningLife(other.resources, current, [other.player])
          current.invoke(invocation)
          api.assertAuthorityResourcePlanningLife(unrelated.proof, other.resources, current)
        }),
      /planning Resource\/progression candidate prefix changed/,
    )
    assert.deepEqual(state(other), otherBefore)
  } finally {
    if (unrelated) api.discardAuthorityResourcePlanningLife(unrelated.proof, other.resources)
  }
})

test('actual Server SCR60 Fire damage uses healthy Source PC64, all zero setters, Resting and retained/fresh checkpoint owners', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  const before = state(server),
    source = sourceHealth(server)
  assert.deepEqual(source, { hp: 30, rawHpDamage: 0, rawFatigueDamage: 0, rawPoison: 0 })
  assert.equal(reading(server).profile, 'original-pc64')
  assert.equal(before.scripts.randomProfile, 'original-lcg15-v1')
  assert.equal(Object.getOwnPropertyDescriptor(server, 'vitalsChanged')?.value, false)
  const transaction = prepare(server)
  transaction.commit()
  assert.deepEqual(sourceHealth(server), { ...source, hp: 20 })
  assert.deepEqual(
    [row(server).healthDamage, row(server).fatigueDamage, row(server).fatigueRecoveryAtMs],
    [10, 0, null],
  )
  assert.deepEqual(
    [server.resources.snapshot().sequence, row(server).healthSequence, row(server).fatigueSequence],
    [3, 2, 1],
    'the same-value FT and Poison setters retain their own notifications',
  )
  assert.equal(server.scripts.engine.snapshot().rng, before.scripts.rng)
  assert.equal(
    Object.getOwnPropertyDescriptor(server, 'vitalsChanged')?.value,
    false,
    'notifications publish only after successful commit',
  )
  transaction.flushEffects()
  assert.equal(transaction.publicationErrors.length, 0)
  assert.equal(Object.getOwnPropertyDescriptor(server, 'vitalsChanged')?.value, true)
  const accepted = state(server),
    queued = accepted.scripts.scheduled[0]
  assert.deepEqual(queued, {
    id: 'call:1',
    dueMs: 3600000,
    event: { kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: 54000 },
  })
  assert.equal(accepted.scripts.scheduled.length, 1)
  const saved = server.createCheckpoint()
  restore(server, saved)
  assert.deepEqual(state(server), accepted)
  assert.equal(reading(server).hitPoints, 20)
  await server.stop()
  await immediate()
  const fresh = f.create()
  await fresh.loadWorld()
  restore(fresh, saved)
  assert.deepEqual(state(fresh), accepted)
  assert.equal(reading(fresh).profile, 'original-pc64')
  assert.deepEqual(sourceHealth(fresh), { ...source, hp: 20 })
  publish(fresh.scripts.engine.prepareDraft((draft: any) => fresh.resources.healHp('0', 10, draft)))
  assert.equal(reading(fresh).hitPoints, 30)
  assert.equal(fresh.player.base.health.damage, 0)
  assert.deepEqual(
    fresh.scripts.engine.snapshot().scheduled,
    [queued],
    'full healing does not cancel the genuine Resting request',
  )
})

test('actual TakingDamage23 has null attacker and fresh locals, vetoes before unsupported channels and suppresses only nested hooks', async t => {
  const denied = await fixture(t, { amount: 1, damageType: 1, hook: 'veto' }),
    veto = denied.create()
  await veto.loadWorld()
  const before = veto.resources.snapshot()
  publish(prepare(veto))
  assert.deepEqual(veto.resources.snapshot(), before)
  assert.equal(hookCount(veto), 1)
  assert.equal(veto.scripts.engine.snapshot().scheduled.length, 0)
  assert.equal(veto.scripts.engine.binding('16086.json#23').counters[0], 1)
  await veto.stop()
  await immediate()
  const f = await fixture(t, { hook: 'nested' }),
    server = f.create()
  await server.loadWorld()
  publish(prepare(server))
  assert.equal(reading(server).hitPoints, 18, 'one nested Fire2 plus the outer Fire10')
  assert.equal(hookCount(server), 1)
  assert.deepEqual(
    [server.resources.snapshot().sequence, row(server).healthSequence, row(server).fatigueSequence],
    [6, 4, 2],
  )
  const first = server.scripts.engine.snapshot().scheduled[0]
  publish(prepare(server))
  assert.equal(reading(server).hitPoints, 6)
  assert.equal(hookCount(server), 2, 'a later operation enters the actual hook again')
  assert.deepEqual(
    server.scripts.engine.snapshot().scheduled,
    [first],
    'nested and subsequent requests coalesce without new call ID or deadline',
  )
  await server.stop()
  await immediate()
  const nestedDenied = await fixture(t, { amount: 1, damageType: 4, hook: 'nested-veto' }),
    last = nestedDenied.create()
  await last.loadWorld()
  publish(prepare(last))
  assert.equal(reading(last).hitPoints, 28)
  assert.equal(hookCount(last), 1, 'veto keeps genuine nested damage and suppresses the outer unsupported channel')
})

test('actual Source damage late participant faults undo HP, zero setters, timer, RNG, globals and publication before honest retry', async t => {
  const f = await fixture(t, {
      hook: 'run',
      driver:
        "ctx.shared.variable(91).value=ctx.game.random(1,100);ctx.game.damage(ctx.playerObject,10,3);ctx.ui.message('accepted source damage');",
    }),
    server = f.create()
  await server.loadWorld()
  const before = state(server),
    effects = server.scriptEffects.map((value: any) => structuredClone(value))
  let late = 0
  const failed = server.scripts.engine.prepareDraft((draft: any) => {
    draft.invoke(invocation)
    draft.enlist({
      apply() {
        late++
        assert.equal(reading(server).hitPoints, 20)
        throw undefined
      },
      rollback() {},
    })
  })
  let threw = false,
    observed: unknown = 'no failure'
  try {
    failed.commit()
  } catch (error) {
    threw = true
    observed = error
  }
  assert.equal(threw, true)
  assert.equal(observed === undefined, true, 'the genuine common transaction preserves a thrown undefined')
  assert.equal(late, 1)
  assert.deepEqual(state(server), before)
  assert.deepEqual(server.scriptEffects, effects)
  assert.equal(Object.getOwnPropertyDescriptor(server, 'vitalsChanged')?.value, false)
  publish(prepare(server))
  assert.equal(reading(server).hitPoints, 20)
  assert.equal(hookCount(server), 1)
  assert.equal(server.scripts.engine.snapshot().scheduled.length, 1)
  assert.equal(server.scriptEffects.filter((effect: any) => effect.text === 'accepted source damage').length, 1)
})

test('actual Source SCR60 keeps null targets inert and executes all zero channel notifications without adding an injury timer', async t => {
  const absent = await fixture(t, { driver: 'ctx.game.damage(null,10,3);' }),
    nullServer = absent.create()
  await nullServer.loadWorld()
  const before = state(nullServer)
  publish(prepare(nullServer))
  assert.deepEqual(
    state(nullServer),
    { ...before, scripts: { ...before.scripts, data: { 'owned:source-pc-damage': { version: 1, value: {} } } } },
    'invocation creates its empty script store and leaves unused shared module data lazy; NULL damage changes no resources, timer or RNG',
  )
  await nullServer.stop()
  await immediate()
  const f = await fixture(t, { driver: 'for(const type of [0,1,2,3,4])ctx.game.damage(ctx.playerObject,0,type);' }),
    server = f.create()
  await server.loadWorld()
  const rng = server.scripts.engine.snapshot().rng
  publish(prepare(server))
  assert.deepEqual(sourceHealth(server), { hp: 30, rawHpDamage: 0, rawFatigueDamage: 0, rawPoison: 0 })
  assert.deepEqual(
    [server.resources.snapshot().sequence, row(server).healthSequence, row(server).fatigueSequence],
    [15, 10, 5],
  )
  assert.deepEqual(server.scripts.engine.snapshot().scheduled, [])
  assert.equal(server.scripts.engine.snapshot().rng, rng)
  assert.equal(Object.getOwnPropertyDescriptor(server, 'vitalsChanged')?.value, true)
})

test('actual Source damage refuses positive Poison, unconscious Fatigue, fatal HP and genuine worn items without partial state', async t => {
  for (const options of [
    { amount: 1, damageType: 1 },
    { amount: 1000, damageType: 4 },
    { amount: 30, damageType: 3 },
    { worn: true },
  ]) {
    const f = await fixture(t, options),
      server = f.create()
    await server.loadWorld()
    const before = state(server)
    if (options.worn) {
      const item = server.ownership.itemView(ARMOR)
      assert.equal(item.parent, '16086.json')
      assert.equal(item.invLocation, 1006)
      assert.equal(item.projectedInventory, true)
    }
    assert.throws(() => prepare(server), /Poison|Fatigue|fatal|nonfatal|worn|damage|SCRIPT_FAILED|Source/i)
    assert.deepEqual(state(server), before)
    assert.equal(reading(server).hitPoints, 30)
    assert.equal(server.player.base.health.damage, 0)
    assert.deepEqual(server.scripts.engine.snapshot().scheduled, [])
    await server.stop()
    await immediate()
  }
})

test('actual Source damage capabilities expire and reject foreign world drafts while preserving the other live world', async t => {
  const f = await fixture(t),
    first = f.create()
  await first.loadWorld()
  const prepared = prepare(first),
    definition = first.scripts.engine.resolver.resolve('owned:source-pc-damage', 'server'),
    retained = definition.retainedDamage()
  assert.equal(typeof retained, 'function')
  assert.throws(() => retained(null, 0, 3), { code: 'EXPIRED_DRAFT' })
  prepared.rollback()
  const g = await fixture(t),
    other = g.create()
  await other.loadWorld()
  const before = state(other),
    port = first.scripts.engine.host.resources.damage
  assert.throws(
    () => other.scripts.engine.prepareDraft((draft: any) => port('0', 10, 3, draft, invocation)),
    /draft|invocation|engine|Source|damage/i,
  )
  assert.deepEqual(state(other), before)
  assert.equal(reading(first).hitPoints, 30)
  await first.stop()
  await immediate()
  assert.throws(
    () => other.scripts.engine.prepareDraft((draft: any) => port('0', 10, 3, draft, invocation)),
    /ended|expired|Source|damage|initialized/i,
  )
  assert.deepEqual(state(other), before)
  publish(prepare(other))
  assert.equal(reading(other).hitPoints, 20)
})

test('actual Source damage accepts inventory contents outside worn slots and preserves their reciprocal ownership', async t => {
  const f = await fixture(t, { itemLocation: 0 }),
    server = f.create()
  await server.loadWorld()
  const before = server.ownership.itemView(ARMOR)
  assert.equal(before.parent, '16086.json')
  assert.equal(before.invLocation, 0)
  assert.equal(before.projectedInventory, true)
  publish(prepare(server))
  assert.equal(reading(server).hitPoints, 20)
  const after = server.ownership.itemView(ARMOR)
  assert.equal(after.entity === before.entity, true)
  assert.equal(after.parent, '16086.json')
  assert.equal(after.invLocation, 0)
  assert.equal(after.projectedInventory, true)
  assert.equal(server.ownership.inventoryOwnerView('0').inventoryIndex, 1)
})

const armorFixture = async (t: import('node:test').TestContext, options: FixtureOptions = {}) => {
  const f = await fixture(t, options),
    server = f.create()
  await server.loadWorld()
  return { ...f, server }
}
const armorOptions = (server: any) => ({
  manager: server.world.entityManager,
  map: server.map,
  player: server.player,
  engine: server.scripts.engine,
  resources: server.resources,
  ownership: server.ownership,
})
const armorRead = (server: any, aptitude = () => 0) => {
  let reading: any
  const tx = server.scripts.engine.prepareHostDraft((draft: any) => {
    reading = api.readAuthorityOriginalPcArmorClass(armorOptions(server), draft, aptitude)
  })
  tx.rollback()
  return reading
}
test('genuine Source PC armor class includes actual worn Armor but ignores the same carried item', async t => {
  for (const worn of [false, true]) {
    const { server } = await armorFixture(t, {
        armorSource: true,
        baseArmorClass: 12,
        itemLocation: worn ? 1006 : 0,
        armorAdjustment: 7,
      }),
      before = state(server),
      reading = armorRead(server)
    assert.equal(reading.base, 12)
    assert.equal(reading.derivedAdjustment, -2)
    assert.equal(reading.value, worn ? 17 : 10)
    assert.deepEqual(
      reading.worn,
      worn ? [{ slot: 1006, id: ARMOR, armor: true, ordinary: 7, magic: 0, adjusted: 0 }] : [],
    )
    assert.deepEqual(state(server), before)
  }
})
test('genuine Source armor queries reached magic aptitude even for a zero magic scalar and late scalar drift poisons previous RNG', async t => {
  const { server } = await armorFixture(t, {
      armorSource: true,
      worn: true,
      armorAdjustment: 7,
      magicArmorAdjustment: 10,
      magicComplexity: 20,
    }),
    before = state(server)
  let calls = 0
  assert.equal(
    armorRead(server, () => {
      calls++
      return 0
    }).value,
    10,
  )
  assert.equal(calls, 1)
  const armor = server.ownership.itemView(ARMOR).entity.armor,
    previous = armor.armorClassAdjustment
  let caught = false
  try {
    assert.throws(
      () =>
        server.scripts.engine.prepareHostDraft((draft: any) => {
          draft.random(1, 100)
          try {
            api.readAuthorityOriginalPcArmorClass(armorOptions(server), draft, () => {
              armor.armorClassAdjustment = 8
              return 0
            })
          } catch {
            caught = true
          }
        }),
      /changed|Source|armor|SCRIPT_FAILED/i,
    )
    assert.equal(caught, true)
  } finally {
    armor.armorClassAdjustment = previous
  }
  assert.deepEqual(state(server), before)
  assert.equal(armorRead(server).value, 10)
  const zero = await armorFixture(t, {
    armorSource: true,
    worn: true,
    armorAdjustment: 7,
    magicArmorAdjustment: 0,
    magicComplexity: 20,
  })
  let zeroCalls = 0
  assert.equal(
    armorRead(zero.server, () => {
      zeroCalls++
      return 0
    }).value,
    5,
  )
  assert.equal(zeroCalls, 1)
})
test('Source armor reader refuses missing initial projection forged roles and foreign drafts without upgrading its read', async t => {
  const { server } = await armorFixture(t, { armorSource: true }),
    other = await armorFixture(t, { armorSource: true }),
    missing = await armorFixture(t),
    o = armorOptions(server)
  for (const change of [
    { resources: {} },
    { ownership: {} },
    { player: other.server.player },
    { map: other.server.map },
    { manager: other.server.world.entityManager },
  ])
    assert.throws(() =>
      server.scripts.engine.prepareHostDraft((draft: any) =>
        api.readAuthorityOriginalPcArmorClass({ ...o, ...change }, draft, () => 0),
      ),
    )
  assert.throws(() => api.readAuthorityOriginalPcArmorClass(o, {}, () => 0), /draft|transaction/i)
  assert.throws(() => armorRead(missing.server), /projection/i)
  missing.server.player.base.armorClass = 0
  assert.throws(() => armorRead(missing.server), /projection/i)
  assert.equal(armorRead(server).value, 0)
})

test('Source PC armor uses current canonical Dexterity purchases while raw prototype and inventory stay unchanged', async t => {
  const { server } = await armorFixture(t, { armorSource: true, baseArmorClass: 12, worn: true, armorAdjustment: 7 }),
    before = state(server),
    character = server.progression.view(),
    purchase = api.prepareOwnWrites(server.progression.purchaseWrites('dexterity'))
  assert.equal(armorRead(server).value, 17)
  purchase.apply()
  try {
    assert.equal(server.player.critter.stats.dexterity, 8)
    assert.equal(armorRead(server).derivedAdjustment, -1)
    assert.equal(armorRead(server).value, 18)
  } finally {
    purchase.rollback()
  }
  assert.deepEqual(server.progression.view(), character)
  assert.deepEqual(state(server), before)
  assert.equal(armorRead(server).value, 17)
})

test('actual Source SCR60 Fatigue commits and rewinds native event8, coalesces damage, and restores on a fresh Server', async t => {
  const f = await fixture(t, { amount: 7, damageType: 4, hook: 'run' }),
    server = f.create()
  await server.loadWorld()
  const before = state(server),
    maximum = reading(server).maxFatigue,
    tx = prepare(server)
  tx.commit()
  assert.equal(reading(server).fatiguePoints, maximum - 7)
  assert.equal(reading(server).hitPoints, 30)
  assert.equal(server.player.critter.fatigue.damage, 0)
  const queued = {
    id: 'call:1',
    dueMs: 80000,
    event: { kind: 'original-fatigue', nativeType: 8, holderId: '0', subtype: 0, scheduledAtSeconds: 54000 },
  }
  assert.deepEqual(server.scripts.engine.snapshot().scheduled, [queued])
  assert.equal(row(server).fatigueRecoveryAtMs, null)
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(state(server), before)
  assert.equal(hookCount(server), 0)
  publish(prepare(server))
  publish(prepare(server))
  assert.equal(reading(server).fatiguePoints, maximum - 14)
  assert.equal(hookCount(server), 2)
  assert.deepEqual(server.scripts.engine.snapshot().scheduled, [queued])
  assert.equal(server.scripts.engine.snapshot().nextCall, 2)
  const accepted = state(server),
    saved = server.createCheckpoint()
  restore(server, saved)
  assert.deepEqual(state(server), accepted)
  await server.stop()
  await immediate()
  const fresh = f.create()
  await fresh.loadWorld()
  restore(fresh, saved)
  assert.deepEqual(state(fresh), accepted)
  assert.equal(reading(fresh).life, 'conscious')
})

test('actual Source fatigue recovers while idle with pause, same-draft clock rollback and no TakingDamage or RNG on recovery', async t => {
  const f = await fixture(t, { amount: 7, damageType: 4, hook: 'run' }),
    server = f.create()
  await server.loadWorld()
  publish(prepare(server))
  const rng = server.scripts.engine.snapshot().rng,
    max = reading(server).maxFatigue
  let now = server.scriptTickAt
  server.paused = true
  for (let i = 0; i < 5; i++) server.advanceSimulation((now += 300))
  assert.equal(server.scripts.clockMs, 0)
  assert.equal(reading(server).fatiguePoints, max - 7)
  server.paused = false
  for (let i = 0; i < 39; i++) server.advanceSimulation((now += 300))
  assert.equal(server.stopped, false)
  assert.equal(server.scripts.fault, null)
  assert.equal(server.scripts.clockMs, 78000)
  const before = state(server),
    due = server.scripts.engine.prepareAdvance(250)
  due.commit()
  assert.equal(reading(server).fatiguePoints, max - 4)
  assert.equal(server.scripts.engine.snapshot().scheduled[0].dueMs, 160000)
  due.preflightRollback()
  due.rollback()
  assert.deepEqual(state(server), before)
  server.advanceSimulation((now += 300))
  assert.equal(server.scripts.clockMs, 80000)
  assert.equal(reading(server).fatiguePoints, max - 4)
  assert.equal(hookCount(server), 1)
  for (let i = 0; i < 80; i++) server.advanceSimulation((now += 300))
  assert.equal(server.stopped, false)
  assert.equal(server.scripts.fault, null)
  assert.equal(server.scripts.clockMs, 240000)
  assert.equal(reading(server).fatiguePoints, max)
  assert.equal(reading(server).hitPoints, 30)
  assert.equal(hookCount(server), 1)
  assert.equal(server.scripts.engine.snapshot().rng, rng)
  assert.deepEqual(server.scripts.engine.snapshot().scheduled, [])
  assert.equal(server.player.critter.fatigue.damage, 0)
  const saved = server.createCheckpoint()
  restore(server, saved)
  assert.equal(reading(server).fatiguePoints, max)
})

test('Source fatigue checkpoints reject missing duplicate and calendar-mismatched native timers before Resource installation', async t => {
  const f = await fixture(t, { amount: 5, damageType: 4 }),
    server = f.create()
  await server.loadWorld()
  publish(prepare(server))
  const saved = server.createCheckpoint(),
    before = state(server)
  for (const mutate of [
    (s: any) => {
      s.scripts.engine.scheduled = []
    },
    (s: any) => {
      s.scripts.engine.scheduled[0].event.scheduledAtSeconds++
    },
    (s: any) => {
      s.scripts.engine.scheduled[0].dueMs += 1000
    },
    (s: any) => {
      s.scripts.engine.nextCall = 3
      s.scripts.engine.scheduled.push({ ...structuredClone(s.scripts.engine.scheduled[0]), id: 'call:2' })
    },
  ]) {
    const candidate = structuredClone(saved)
    mutate(candidate)
    assert.throws(() => restore(server, candidate))
    assert.deepEqual(state(server), before)
  }
  const cancel = () =>
    server.scripts.engine.prepareHostDraft((draft: any) => {
      draft.cancelHostEvents('original-fatigue', '0')
    })
  assert.throws(cancel, /fatigue|recovery/i)
  assert.deepEqual(state(server), before)
})

test('native fatigue setter rejects fake coordinators and event dispatch cannot borrow another live World', async t => {
  const f = await fixture(t, { amount: 5, damageType: 4 }),
    first = f.create()
  await first.loadWorld()
  publish(prepare(first))
  const g = await fixture(t, { amount: 5, damageType: 4 }),
    other = g.create()
  await other.loadWorld()
  let touches = 0
  const foreign = new Proxy(
      {},
      {
        get() {
          touches++
          throw Error('foreign coordinator getter')
        },
      },
    ),
    otherBefore = state(other)
  assert.throws(
    () =>
      other.scripts.engine.prepareHostDraft((draft: any) =>
        api.stageAuthorityResourceOriginalPcFatigueAbsolute(other.resources, foreign, other.player, 1, 0, draft),
      ),
    /coordinator/,
  )
  assert.equal(touches, 0)
  assert.deepEqual(state(other), otherBefore)
  let now = first.scriptTickAt
  for (let i = 0; i < 39; i++) first.advanceSimulation((now += 300))
  const before = state(first),
    dispatch = first.scripts.engine.host.dispatchHostEvent
  first.scripts.engine.host.dispatchHostEvent = other.scripts.engine.host.dispatchHostEvent
  try {
    assert.throws(() => first.scripts.engine.prepareAdvance(250), /exact currently dispatched/)
    assert.deepEqual(state(first), before)
    assert.deepEqual(state(other), otherBefore)
  } finally {
    first.scripts.engine.host.dispatchHostEvent = dispatch
  }
  const retry = first.scripts.engine.prepareAdvance(250)
  retry.commit()
  retry.preflightRollback()
  retry.rollback()
  assert.deepEqual(state(first), before)
})

test('native fatigue HealRate follows canonical Constitution purchases without changing immutable Source stats', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  const before = state(server),
    purchases: any[] = []
  assert.equal(api.readAuthorityResourceSourcePcHealRate(server.resources, server.player), 3)
  Object.defineProperty(server.resources, 'readSourcePcHealRate', {
    value() {
      throw Error('public healing-rate shadow dispatched')
    },
  })
  try {
    for (let i = 0; i < 3; i++) {
      const tx = api.prepareOwnWrites(server.progression.purchaseWrites('constitution'))
      tx.apply()
      purchases.push(tx)
    }
    assert.equal(server.player.critter.stats.constitution, 8)
    assert.equal(api.readAuthorityResourceSourcePcHealRate(server.resources, server.player), 4)
  } finally {
    for (const tx of purchases.reverse()) tx.rollback()
  }
  assert.equal(api.readAuthorityResourceSourcePcHealRate(server.resources, server.player), 3)
  assert.deepEqual(state(server), before)
})

test('Dying12 fatigue healing on the provisional dead actor is an original no-op', async t => {
  const f = await fixture(t, { amount: 30, dying: 'ctx.game.healFatigue(ctx.playerObject,1);' + dyingVeto(0) }),
    server = f.create()
  await server.loadWorld()
  publish(prepare(server))
  assert.equal(reading(server).life, 'dead')
  assert.equal(reading(server).hitPoints, 0)
  assert.equal(reading(server).fatiguePoints, 30)
  assert.equal(server.resources.snapshot().sequence, 3, 'dead healing adds no resource setter')
  assert.equal(server.scripts.engine.binding('16086.json#12').counters[0], 1)
})
