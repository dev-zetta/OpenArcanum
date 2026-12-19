// SPDX-License-Identifier: GPL-3.0-or-later
// Authored version119 PC bytes and a one-sector world. Positive HP damage is
// authored before capture; this is no retail injury, combat or public Heal claim.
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
        "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
        "export {readAuthorityResourceActor} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {originalItemDecayGameSeconds} from './@openarcanum/agate/src/server/authority/AuthorityOriginalItemDecay'",
        "export {loadOriginalSourceResourceContent} from './@openarcanum/agate/src/server/authority/OriginalSourceResourceContent'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-source-resource-server-tests.ts',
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
const attributes = () =>
  Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
type FixtureOptions = {
  pcDamage?: number
  absent?: boolean
  calendar?: boolean
  mutate?: (files: Map<string, Buffer>, rule: any) => void
}
async function fixture(t: import('node:test').TestContext, options: FixtureOptions = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-source-resource-server-')),
    servers: any[] = [],
    files = new Map<string, Buffer>(),
    pcDamage = options.pcDamage ?? 0
  t.after(async () => {
    for (const server of [...servers].reverse()) {
      await server.stop()
      assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
      assert.equal(server.assetLoader.archives.length, 0)
    }
    await fs.rm(directory, { recursive: true, force: true })
  })
  const h = originalMerchantFixture(api),
    stats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0]
  const player = h.object(15, 'prototype', {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    HP_DAMAGE: pcDamage,
    CRITTER_STAT_BASE_IDX: h.integers(stats),
    CRITTER_BASIC_SKILL_IDX: h.integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: h.integers(Array(4).fill(0)),
    CRITTER_EFFECTS_IDX: h.integers([64]),
    CRITTER_EFFECT_CAUSE_IDX: h.integers([0]),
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
      location: [3, 5],
      offset: [0, 0],
      flags: ['Dynamic'],
      health: { points: 0, adjustment: 0, damage: pcDamage },
    },
    Critter: {
      inventory: [],
      inventoryIndex: 0,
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
  if (!options.absent) put('rules/OriginalSourceResources.json', rule)
  if (options.calendar !== false) {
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
  options.mutate?.(files, rule)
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

test('standalone Source PC64 enrollment uses actual Server startup without merchant, spell or conversation setup', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  assert.equal(server.world.entityManager.entities.size, 1)
  assert.deepEqual(
    [server.player.id, server.player.sourcePath, server.player.base.prototype],
    ['0', '16086.json', 16086],
  )
  assert.deepEqual(
    [
      reading(server).profile,
      reading(server).hitPoints,
      reading(server).maxHitPoints,
      server.player.base.health.damage,
    ],
    ['original-pc64', 30, 30, 0],
  )
  assert.equal(server.resources.snapshot().actors.length, 1)
  assert.equal(server.itemSpellContent === null, true)
  assert.equal(server.originalConversations === null, true)
  assert.equal(server.options.pcMotion === undefined, true)
  assert.equal(server.scripts.engine.snapshot().scheduled.length, 0)
  const saved = server.createCheckpoint()
  assert.deepEqual(saved.resources, server.resources.snapshot())
  restore(server, saved)
  assert.equal(reading(server).hitPoints, 30)
})

test('authored positive Source PC64 damage reaches the production Resting hook, rollback and retained/fresh checkpoint pipeline', async t => {
  const f = await fixture(t, { pcDamage: 10 }),
    server = f.create()
  await server.loadWorld()
  assert.deepEqual(
    [reading(server).profile, reading(server).hitPoints, server.player.base.health.damage],
    ['original-pc64', 20, 10],
  )
  const before = state(server),
    draft = () => server.scripts.engine.prepareDraft((work: any) => server.resources.healHp('0', 3, work))
  const first = draft()
  first.commit()
  assert.equal(reading(server).hitPoints, 23)
  assert.equal(server.scripts.engine.snapshot().scheduled.length, 1)
  first.rollback()
  assert.deepEqual(state(server), before)
  publish(draft())
  const partial = state(server),
    queued = partial.scripts.scheduled[0]
  assert.deepEqual(queued, {
    id: 'call:1',
    dueMs: 3600000,
    event: { kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: 54000 },
  })
  assert.equal(api.originalItemDecayGameSeconds(server.calendar.dateTimeAt(server.scripts.clockMs)), 54000)
  assert.equal(server.player.base.health.damage, 10)
  const saved = server.createCheckpoint()
  restore(server, saved)
  assert.deepEqual(state(server), partial)
  await server.stop()
  await immediate()
  const fresh = f.create()
  await fresh.loadWorld()
  restore(fresh, saved)
  assert.deepEqual(state(fresh), partial)
  assert.equal(reading(fresh).hitPoints, 23)
  publish(fresh.scripts.engine.prepareDraft((work: any) => fresh.resources.healHp('0', 7, work)))
  assert.equal(reading(fresh).hitPoints, 30)
  assert.deepEqual(fresh.scripts.engine.snapshot().scheduled, [queued])
  const rng = fresh.scripts.engine.snapshot().rng,
    health = fresh.resources.snapshot().actors[0],
    anchor = fresh.scriptTickAt
  // Public normal frames coadvance Scripts, Calendar and Resources. Each is an
  // ordinary Node job; no private clock write, synthetic jump or forced GC.
  for (let frame = 1; frame <= 1800; frame++) {
    fresh.advanceSimulation(anchor + frame * 250)
    await immediate()
    assert.equal(fresh.stopped, false, 'normal Server frame stays healthy')
    assert.equal(fresh.scripts.clockMs, frame * 2000)
    if (frame === 1799) assert.deepEqual(fresh.scripts.engine.snapshot().scheduled, [queued])
  }
  assert.equal(fresh.scripts.clockMs, 3600000)
  assert.equal(fresh.resources.snapshot().clockMs, 3600000)
  assert.equal(fresh.calendar.snapshot().clockGameMs, 3600000)
  assert.deepEqual(fresh.scripts.engine.snapshot().scheduled, [])
  assert.equal(fresh.scripts.engine.snapshot().rng, rng)
  assert.deepEqual(fresh.resources.snapshot().actors[0], health)
  assert.equal(reading(fresh).hitPoints, 30)
  assert.equal(fresh.player.base.health.damage, 10)
  const consumed = fresh.createCheckpoint()
  restore(fresh, consumed)
  assert.equal(fresh.scripts.engine.snapshot().scheduled.length, 0)
})

test('standalone enrollment stays optional and partial healing still needs the real Calendar-backed production hook', async t => {
  const absent = await fixture(t, { absent: true }),
    ordinary = absent.create()
  await ordinary.loadWorld()
  assert.equal(ordinary.resources.has('0'), false)
  await ordinary.stop()
  await immediate()
  const f = await fixture(t, { pcDamage: 10, calendar: false }),
    server = f.create()
  await server.loadWorld()
  const before = state(server)
  assert.throws(
    () => server.scripts.engine.prepareDraft((work: any) => server.resources.healHp('0', 1, work)),
    /Resting/,
  )
  assert.deepEqual(state(server), before)
  assert.equal(server.player.base.health.damage, 10)
})

test('actual Server enrollment rejects malformed, foreign and overlapping source declarations before granting resources', async t => {
  for (const mode of ['profile', 'hash', 'foreign-map', 'seed-mismatch', 'overlap'] as const) {
    const f = await fixture(t, {
        mutate(files, rule) {
          if (mode === 'profile') rule.profile = 'unreviewed'
          else if (mode === 'hash') rule.social.sha256 = '0'.repeat(64)
          else if (mode === 'foreign-map') {
            const catalog = JSON.parse(files.get('rules/OriginalSocialCatalog.json')!.toString('utf8'))
            catalog.registry[0].mapId = 'Foreign'
            const bytes = Buffer.from(JSON.stringify(catalog))
            files.set('rules/OriginalSocialCatalog.json', bytes)
            rule.social.sha256 = hash(bytes)
          } else if (mode === 'seed-mismatch') {
            const pc = JSON.parse(files.get('16086.json')!.toString('utf8'))
            pc.Base.health.damage = 1
            files.set('16086.json', Buffer.from(JSON.stringify(pc)))
          } else
            files.set(
              'rules/OriginalResourceActors.json',
              Buffer.from(JSON.stringify({ format: 'openarcanum-original-resource-actors', version: 1, actorIds: [] })),
            )
          files.set('rules/OriginalSourceResources.json', Buffer.from(JSON.stringify(rule)))
        },
      }),
      server = f.create()
    await assert.rejects(server.loadWorld(), /Source resources|catalog|source|resource/i, mode)
    await server.stop()
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    await immediate()
  }
})

test('standalone content declaration readers reject unknown accessors without invoking them or weakening full-world identity', async t => {
  const f = await fixture(t)
  let reads = 0,
    getters = 0
  const reader = {
    world: f.world,
    async readBytes() {
      reads++
      return f.bytes
    },
  }
  const content = await api.loadOriginalSourceResourceContent(f.rule, reader)
  assert.equal(content.profile, 'controlled-pc64-v1')
  assert.equal(Object.isFrozen(content), true)
  assert.equal(reads, 1)
  await assert.rejects(
    api.loadOriginalSourceResourceContent(
      {
        ...f.rule,
        get social() {
          getters++
          return f.rule.social
        },
      },
      reader,
    ),
    /DATA/,
  )
  assert.equal(getters, 0)
  assert.equal(reads, 1)
  await assert.rejects(
    api.loadOriginalSourceResourceContent(f.rule, {
      ...reader,
      world: f.world.map(row => ({ ...row, prototype: 16087 })),
    }),
    /catalog|world|source|PC16086/i,
  )
})
