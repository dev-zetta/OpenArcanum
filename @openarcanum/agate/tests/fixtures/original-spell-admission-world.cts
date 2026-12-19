// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine raw source history plus explicitly authored executable allocations.
// The Wall/Portal below are owned initial declarations, not a claimed retail
// source-only Wall bootstrap witness. No tests or game process run on import.
const rawFixture =
  require('./original-source-history.cts') as import('./original-source-history.cts').OwnedOriginalSourceHistoryFixtures
const attributes = {
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  willpower: 8,
  perception: 8,
  charisma: 8,
}
interface Settings {
  readonly obstacle?: 'Wall' | 'Portal' | 'Scenery' | 'Npc' | 'none'
  readonly baseFlags?: readonly string[]
  readonly spellFlags?: readonly string[]
  readonly aid?: number
  readonly obstacleLocation?: readonly [number, number]
  readonly playerOffset?: readonly [number, number]
}
const address = (actor: any) => ({ mapId: actor.map.id, location: [actor.base.location.x, actor.base.location.y] })
const partition = (pose: any) => ({
  mapId: pose.mapId,
  sector: pose.location.map((value: number) => Math.floor(value / 64)),
})
async function originalSpellAdmissionWorld(api: any, settings: Settings = {}) {
  const raw = await rawFixture.createOriginalSourceHistoryFixture(api),
    map = raw.map,
    manager = raw.manager,
    modern: any[] = []
  map.width = 32
  map.height = 32
  map.loadedSectorRegion = raw.census.loadedSectorRegion
  const documents = new Map<string, any>()
  const obstacleType = settings.obstacle ?? 'Wall'
  const declarations = [
    { type: 'Pc', id: '0', sourcePath: '16086.json', location: [131, 260] },
    { type: 'Npc', id: 'owned:target', sourcePath: 'Owned/Admission/target.json', location: [131, 261] },
    ...(obstacleType === 'none'
      ? []
      : [
          {
            type: obstacleType,
            id: 'owned:obstacle',
            sourcePath: 'Owned/Admission/obstacle.json',
            location: settings.obstacleLocation ?? [131, 258],
          },
        ]),
  ]
  for (const [index, row] of declarations.entries()) {
    const prototype = 910000 + index,
      critter = row.type === 'Pc' || row.type === 'Npc',
      artType = row.type === 'Wall' || row.type === 'Portal' ? row.type : 'Scenery',
      aid =
        row.id === 'owned:obstacle' && settings.aid !== undefined
          ? settings.aid
          : row.type === 'Wall'
            ? 0x10000000
            : row.type === 'Portal'
              ? 0x30000400
              : 0x20000000,
      document = {
        Base: {
          type: row.type,
          prototype,
          location: row.location,
          offset: row.type === 'Pc' ? (settings.playerOffset ?? [0, 0]) : [0, 0],
          flags: row.id === 'owned:obstacle' ? (settings.baseFlags ?? []) : ['Dynamic'],
          health: { points: 0, adjustment: 0, damage: 0 },
        },
        ...(critter
          ? {
              Critter: {
                flags: [],
                inventory: [],
                inventoryIndex: 0,
                inventorySource: 0,
                goldId: null,
                progressionSupported: row.type === 'Pc',
                combatSupported: true,
                fatigue: { points: 0, adjustment: 0, damage: 0 },
                stats: { ...attributes, level: 1, poisonLevel: 0, race: 'Human' },
              },
            }
          : {}),
        [row.type]: { flags: [], ...(row.type === 'Portal' ? { keyID: 0 } : {}) },
        Spell: { flags: row.id === 'owned:obstacle' ? (settings.spellFlags ?? []) : [] },
        Visual: {
          classes: {
            current: {
              type: artType,
              artIdentityVersion: 1,
              rawId: aid,
              resourcePath: `Owned/Admission/${row.type}`,
              side: 0,
              stage: 0,
              frame: 0,
            },
          },
        },
      }
    const file = `Owned/Admission/Prototypes/${prototype}.json`
    documents.set(file, document)
    raw.files.set(file, Buffer.from(JSON.stringify(document)))
    await manager.loadPrototype(String(prototype), file)
    const actor = await manager.newEntity(row.id, { Base: { prototype } })
    actor.sourcePath = row.sourcePath
    actor.map = map
    modern.push(actor)
  }
  api.bindAuthorityWorld(raw.maps, map)
  const player = modern[0],
    target = modern[1],
    obstacle = modern[2] ?? null,
    history = api.captureOriginalSourceHistory(raw.sources, raw.initialRows, manager),
    initialWorld = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps: raw.maps,
      player,
      modernInitial: modern.slice(1),
      sourceRows: raw.initialRows,
      contentIdentity: 'a'.repeat(64),
    }),
    mint = () => api.captureAuthorityReferenceUniverse({ initial: initialWorld }),
    references = new api.References({
      manager,
      maps: raw.maps,
      universe: mint(),
      initialRows: raw.initialRows,
      sourceHistory: history,
      namespace: '7'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: map.id, nativeMapId: 1 }),
    }),
    order = new api.Ground({
      manager,
      maps: raw.maps,
      references,
      history,
      initialRows: raw.initialRows,
      modernInsertions: modern.map(actor => ({ actor, loaded: address(actor), find: partition(address(actor)) })),
    }),
    scripts = await api.Scripts.load({ map, player, dataPath: '.', descriptor: null, bindings: null, effects() {} }),
    progression = new api.Progression(player, {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
    })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const actors = [
      { id: '0', label: 'Player', side: 'player', meleeSkill: 0, dodgeSkill: 0, normalResistance: 0 },
      ...modern
        .slice(1)
        .filter(actor => actor.base.type === 'Npc')
        .map(actor => ({
          id: actor.sourcePath,
          label: actor.id,
          side: 'hostile',
          meleeSkill: 0,
          dodgeSkill: 0,
          normalResistance: 0,
          armorClass: 0,
          attributes,
          level: 1,
        })),
    ],
    rules = api.parseCombatRules({
      format: 'openarcanum-combat',
      version: 1,
      actorId: '16086.json',
      seed: 1,
      actors,
      animations: [{ weapon: 'Unarmed', frameCount: 4, actionFrame: 2 }],
      encounters: [],
      criticalEffects: {
        profile: 'owned-mundane',
        damage: [],
        stunChance: 0,
        stunDurationMs: 1,
        knockdownChance: 0,
        knockdownDurationMs: 1,
        knockoutChance: 0,
      },
    }),
    published: any[] = [],
    resources = new api.Resources({
      map,
      player,
      progression,
      ownedRules: rules,
      assertDraft: (draft: any) => scripts.engine.assertDraft(draft),
      publishVitals(rows: readonly any[]) {
        published.push(...rows)
      },
    }),
    doors = new api.Doors(map),
    geometry = { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 2048n, y: 2048n }, zoom: 1 }
  scripts.engine.host.finalizeDraft = (draft: any) => resources.finalizeDraft(draft)
  const options = {
      manager,
      map,
      player,
      scripts,
      references,
      order,
      history,
      initialRows: raw.initialRows,
      resources,
      doors,
      geometry,
    },
    adapter = new api.AdmissionWorld(options),
    f: any = {
      raw,
      manager,
      map,
      player,
      target,
      obstacle,
      modern,
      history,
      initialWorld,
      references,
      order,
      scripts,
      progression,
      resources,
      doors,
      options,
      adapter,
      mint,
      published,
      documents,
      prepare: (action: (draft: any) => void) => scripts.engine.prepareDraft(action),
      close() {
        try {
          adapter.dispose()
          scripts.dispose()
          resources.clear()
          order.dispose()
          references.dispose()
          initialWorld.dispose()
          history.dispose()
          raw.close()
        } finally {
          modern.length = 0
          documents.clear()
          raw.files.clear()
          for (const key of Object.keys(f)) delete f[key]
        }
      },
    }
  return f
}
export interface OriginalSpellAdmissionWorldFixtures {
  originalSpellAdmissionWorld: typeof originalSpellAdmissionWorld
}
module.exports = { originalSpellAdmissionWorld }
