// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

let api: Record<string, any>

before(async () => {
  const root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export { EditorController } from './client/editor/EditorController'",
        "export { EditorAuthorityService } from './server/authority/EditorAuthorityService'",
        "export { MainAssetHost } from './shared/host/MainAssetHost'",
        "export { SPARSE_OVERRIDE_DOMAINS, buildSparseOverridePath } from './shared/modules/DatabaseOverrideMerger'",
        "export { ARCANUM_OVERLAND_LOCATIONS, OverlandWorldMapService } from './server/world/WorldTimeAndOverlandTravel'",
        "export { compileModdableRulesSnapshot, getActiveModdableRules, rollModdableOverlandEncounter, rollProceduralQuestFromTemplate, setActiveModdableRules, simulateOverlandEncounterDistribution } from './shared/editor/QuestEncounterCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'worlded-quests-bounties-and-encounters-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(`${__filename}.bundle.cjs`, module)
  compiled.filename = `${__filename}.bundle.cjs`
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('External data/rules/*.json tables load with zero hardcoded TS maps and merge multi-mod sparse db-overrides cleanly', async t => {
  const baseRules = api.setActiveModdableRules(undefined, undefined, true)
  assert.ok(baseRules.questsList.length >= 34)
  assert.equal(baseRules.questXp.xpByLevel[11], 3300)
  assert.equal(baseRules.questsById[1036].title, 'Clear the Bridge Thieves in Shrouded Hills')
  assert.equal(baseRules.overlandLocationsList.length, 13)
  assert.equal(api.ARCANUM_OVERLAND_LOCATIONS.length, 13)
  assert.equal([...api.ARCANUM_OVERLAND_LOCATIONS].length, 13)
  assert.equal(Object.keys(api.ARCANUM_OVERLAND_LOCATIONS).length, 13)
  assert.equal(baseRules.questTemplatesList.length, 5)
  assert.equal(baseRules.encountersList.length, 3)

  // Verify MainAssetHost serves data/rules/*.json fallback and merges stacked mod overlays without conflict
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-moddable-rules-'))
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }))
  const dataDir = path.join(scratch, 'game-data')
  const modADir = path.join(scratch, 'mod-a')
  const modBDir = path.join(scratch, 'mod-b')
  fs.mkdirSync(dataDir, { recursive: true })
  fs.mkdirSync(path.join(modADir, 'db-overrides', 'quests'), { recursive: true })
  fs.mkdirSync(path.join(modADir, 'db-overrides', 'overland-locations'), { recursive: true })
  fs.mkdirSync(path.join(modBDir, 'db-overrides', 'encounters'), { recursive: true })

  fs.writeFileSync(
    path.join(modADir, 'db-overrides', 'quests', '910.json'),
    JSON.stringify({
      $mode: 'create',
      questId: 910,
      title: 'The Clockwork Vault of Tarant',
      dumbTitle: 'Open Big Tick-Tock Door',
      level: 14,
      alignmentDelta: 4,
      region: 'Tarant',
      newspaperHeadline: {
        title: 'CLOCKWORK VAULT OPENED UNDER TARANT',
        body: 'Engineers discovered a sealed pre-industrial vault beneath Kensington Park.',
      },
    }),
  )
  fs.writeFileSync(
    path.join(modADir, 'db-overrides', 'overland-locations', 'loc:iron-clan.json'),
    JSON.stringify({
      $mode: 'create',
      id: 'loc:iron-clan',
      name: 'The Iron Clan Sanctuary',
      x: 890,
      y: 710,
      mapId: 'Arcanum1-024-fixed',
      terrain: 'mountains',
      discoveredByDefault: true,
      urbanPassTime: false,
    }),
  )
  fs.writeFileSync(
    path.join(modBDir, 'db-overrides', 'encounters', 'clockwork-raiders.json'),
    JSON.stringify({
      $mode: 'create',
      id: 'clockwork-raiders',
      title: 'Rogue Automaton Patrol',
      subtitle: 'Hissing steam automatons march across the highway in tight formation!',
      category: 'hostile',
      priority: 50,
      weight: 60,
      biomes: ['road', 'plains'],
      minDistanceWorld: 100,
      storyStateMin: 0,
      storyStateMax: 99,
      squad: [
        { label: 'Steam Automaton Mk II', prototypeId: 28050, level: 12, countMin: 2, countMax: 2, aiPacketId: 5 },
      ],
      lootTable: [
        { label: 'Automaton Chassis Core', prototypeId: 15110, dropChance: 1, quantityMin: 1, quantityMax: 1 },
      ],
    }),
  )

  const host = new api.MainAssetHost(dataDir, { enableWorkerPool: false })
  t.after(() => host.dispose())
  await host.setModOverlays([
    { id: 'mod-a', kind: 'dir', path: modADir },
    { id: 'mod-b', kind: 'dir', path: modBDir },
  ])

  const shippedQuestsBytes = await host.readFile('rules/quests.json')
  assert.ok(shippedQuestsBytes && shippedQuestsBytes.byteLength > 500)

  const [spQuests, spLocs, spEncs] = await Promise.all([
    host.readMergedSparseDomain('quests'),
    host.readMergedSparseDomain('overland-locations'),
    host.readMergedSparseDomain('encounters'),
  ])
  const merged = api.setActiveModdableRules(
    undefined,
    { quests: spQuests, overlandLocations: spLocs, encounters: spEncs },
    false,
  )
  t.after(() => api.setActiveModdableRules(undefined, undefined, false))

  assert.equal(merged.questsById[910].title, 'The Clockwork Vault of Tarant')
  assert.equal(api.ARCANUM_OVERLAND_LOCATIONS.length, 14)
  assert.ok(api.ARCANUM_OVERLAND_LOCATIONS.some((l: any) => l.id === 'loc:iron-clan'))
  assert.ok(merged.encountersById['clockwork-raiders'])

  // Monte Carlo distribution across tier 50 (orcs weight=40 + clockwork-raiders weight=60 on road, dist=300, disguised)
  const sim = api.simulateOverlandEncounterDistribution(
    {
      totalDistanceWorld: 300,
      totalHours: 24,
      storyState: 4,
      biome: 'road',
      wearingMolocheanAmulet: true,
    },
    200,
    merged,
  )
  assert.ok(sim.triggerRatePct > 20)
  const raidersRow = sim.breakdown.find((r: any) => r.encounterId === 'clockwork-raiders')
  const orcsRow = sim.breakdown.find((r: any) => r.encounterId === 'orcs')
  assert.ok(raidersRow && orcsRow, 'Both vanilla orcs and mod clockwork-raiders must appear in tier-50 distribution')
  assert.ok(raidersRow.sharePct > orcsRow.sharePct, 'Weight 60 encounter should appear more often than weight 40')
})

test('Procedural quest roller performs single-pass safe token interpolation and deterministic normal/dumb log generation', () => {
  const customTpl = {
    id: 'safe-token-test',
    name: 'Token Hygiene Contract',
    archetype: 'heist',
    enabled: true,
    repeatable: true,
    cooldownHours: 12,
    timeLimitHours: 48,
    heroLevelMin: 1,
    heroLevelMax: 50,
    alignmentDelta: -2,
    xpLevelOffset: 2,
    rewardGoldRange: [150, 150],
    regions: ['Caladon'],
    targetPool: [{ label: ' Idol of {gold} Teeth ', prototypeId: 8099, locationHint: 'Panarii Vault', weight: 10 }],
    titleTemplate: 'Heist: {target} in {region}',
    dumbTitleTemplate: 'Grab {target} ({region})',
    journalTemplate: 'Steal {target} from {locationHint} in {region} for {gold} gp.',
    dumbJournalTemplate: 'Take {target} at {locationHint} for {gold} shiny coins.',
    rumorTemplate: 'A fence in {region} wants {target}.',
  }
  const rolledA = api.rollProceduralQuestFromTemplate({ template: customTpl, heroLevel: 9, seed: 4242, questId: 90555 })
  const rolledB = api.rollProceduralQuestFromTemplate({ template: customTpl, heroLevel: 9, seed: 4242, questId: 90555 })
  assert.deepEqual(rolledA, rolledB)
  assert.equal(rolledA.level, 11)
  assert.equal(rolledA.xpReward, 3300)
  assert.equal(rolledA.goldReward, 150)
  // Single-pass token replacement must NOT expand `{gold}` embedded inside the target's own name!
  assert.ok(rolledA.title.includes('{gold}'))
  assert.ok(rolledA.description.endsWith('for 150 gp.'))
})

test('EditorAuthorityService and worlded_quest_encounter automation dispatch live quest states, encounter spawns, DVR pins, and baseline reset', async () => {
  const entities = new Map<string, any>()
  const mockServer: any = {
    options: { host: '127.0.0.1' },
    stopped: false,
    paused: true,
    revision: 1,
    mutationRevision: 0,
    mapId: 'Arcanum1-024-fixed',
    map: {
      id: 'Arcanum1-024-fixed',
      entityManager: { entities },
    },
    maps: new Map(),
    actorStates: {
      actors: new Map([['player-1', { location: [20, 20], alignment: 10 }]]),
    },
    publish() {
      this.revision += 1
    },
  }
  mockServer.maps.set('Arcanum1-024-fixed', mockServer.map)

  const auth = new api.EditorAuthorityService(mockServer)
  try {
    await auth.handleRequest({ type: 'studio:snapshot-baseline' })

    const diskFiles = new Map<string, any>()
    const bridge: any = {
      async readJson(rel: string) {
        return diskFiles.has(rel) ? structuredClone(diskFiles.get(rel)) : null
      },
      async readMergedSparseDomain(domain: string) {
        const out: Record<string, any> = {}
        const prefix = `db-overrides/${domain}/`
        for (const [k, v] of diskFiles.entries()) {
          if (k.startsWith(prefix) && k.endsWith('.json')) {
            out[k.slice(prefix.length, -5)] = structuredClone(v)
          }
        }
        return out
      },
      async writeJson(rel: string, data: any) {
        diskFiles.set(rel, structuredClone(data))
        return { written: true, path: rel, bytes: JSON.stringify(data).length }
      },
      async deleteFile(rel: string) {
        const existed = diskFiles.delete(rel)
        return { deleted: existed, path: rel }
      },
      async listMaps() {
        return ['Arcanum1-024-fixed']
      },
      async createMap() {
        return { mapId: 'Test', width: 1, height: 1, sectorsWritten: 1 }
      },
      async listCatalog() {
        return []
      },
      async exportOamod(name: string) {
        return { outPath: `${name}.oamod`, entryCount: 1, totalBytes: 64 }
      },
      studioAuthority: (req: any) => auth.handleRequest(req),
      modWorkspaces: {
        async ensureWritable() {
          return { id: 'studio-workspace', name: 'Studio Workspace', writable: true }
        },
        async list() {
          return []
        },
        async create(o: any) {
          return { id: o.id, name: o.name, writable: true }
        },
        async setActive() {},
        async setEnabled() {
          return []
        },
        async reorder() {
          return []
        },
      },
    }

    const ctrl = new api.EditorController({
      getClient: () => ({ authorityState: { mapId: 'Arcanum1-024-fixed' } }),
      getDesktopEditor: () => bridge,
      isSpriteHudHidden: () => false,
      setSpriteHudHidden: () => {},
    })

    // 1. Upsert a new custom quest (#925) via worlded_quest_encounter dispatcher
    const upserted = await ctrl.executeAutomationTool('quest_encounter', {
      action: 'upsert-quest',
      questId: 925,
      patch: {
        title: 'Clear the Steam Tunnels',
        dumbTitle: 'Smash Pipe Rats',
        level: 8,
        alignmentDelta: 5,
        region: 'Tarant',
      },
    })
    assert.equal(upserted.ok, true)
    assert.equal(upserted.overridePath, 'db-overrides/quests/925.json')

    // 2. Complete quest #925 live -> awards Lv 8 XP (2500) and records a 'quest' pin in DVR
    const completed = await ctrl.executeAutomationTool('quest_encounter', {
      action: 'set-quest-state',
      questId: 925,
      state: 4,
    })
    assert.equal(completed.ok, true)
    assert.equal(completed.report.status, 'completed')
    assert.equal(completed.report.xpAwarded, 2500)
    assert.ok(completed.timeline.events.some((e: any) => e.kind === 'quest' && e.label.includes('#925')))

    // 3. Upsert & spawn a custom overland encounter squad live, then verify baseline reset cleans it up
    const encUpsert = await ctrl.executeAutomationTool('quest_encounter', {
      action: 'upsert-encounter',
      encounterId: 'steam-spiders',
      patch: {
        title: 'Clockwork Arachnid Pack',
        priority: 60,
        weight: 50,
        squad: [{ label: 'Steam Spider', prototypeId: 28050, level: 6, countMin: 2, countMax: 2, aiPacketId: 2 }],
      },
    })
    assert.equal(encUpsert.ok, true)

    const spawned = await ctrl.executeAutomationTool('quest_encounter', {
      action: 'spawn-encounter',
      encounterId: 'steam-spiders',
      tile: [24, 24],
    })
    assert.equal(spawned.ok, true)
    assert.equal(spawned.spawnedEntityIds.length, 2)
    assert.equal(auth.getStatusSnapshot().authoredEntityCount, 2)

    const reset = await auth.handleRequest({ type: 'studio:reset-baseline' })
    assert.equal(reset.ok, true)
    assert.equal(auth.getStatusSnapshot().authoredEntityCount, 0)
  } finally {
    auth.dispose()
    api.setActiveModdableRules(undefined, undefined, false)
  }
})
