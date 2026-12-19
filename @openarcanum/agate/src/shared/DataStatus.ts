// SPDX-License-Identifier: GPL-3.0-or-later
export interface DataStatusConfig {
  dataPath?: string
  scriptsPath?: string
  moduleId?: string
  moduleManifestPath?: string
  scriptManifestPath?: string
  developmentMap?: string
}

export interface DataStatus {
  ready: boolean
  dataPath: string
  message: string
  mapId?: string
  moduleId?: string
  ownedModule?: boolean
  alphaWorld?: true
  oamodModule?: true
}

export interface DataFileSystem {
  existsSync(path: string): boolean
  statSync(path: string): { isDirectory(): boolean; isFile?(): boolean; size?: number }
  readdirSync(path: string): string[]
  readFileSync(path: string, encoding: 'utf8'): string
}

export interface DataPaths {
  join(...parts: string[]): string
}

export function evaluateDataStatus(configuration: DataStatusConfig, fs: DataFileSystem, path: DataPaths): DataStatus {
  const dataPath = configuration.dataPath || './local-data'
  const moduleId = configuration.moduleId
  const ownedModule =
    moduleId === 'inventory-workshop' ||
    moduleId === 'perception-workshop' ||
    moduleId === 'combat-workshop' ||
    moduleId === 'travel-workshop' ||
    moduleId === 'creation-workshop' ||
    moduleId === 'economy-workshop' ||
    moduleId === 'potion-expedition'
  if (moduleId && !ownedModule) {
    return { ready: false, dataPath, moduleId, ownedModule: false, message: `Unknown bundled module: ${moduleId}.` }
  }
  if (moduleId === 'potion-expedition') return getPotionExpeditionStatus(configuration, fs, path)
  if (ownedModule) return getWorkshopStatus(configuration, fs, path)
  if (fs.existsSync(path.join(dataPath, 'alpha-world-manifest.json')))
    return getAlphaWorldStatus(configuration, dataPath, fs, path)
  const oamodModuleFile = path.join(dataPath, 'module.json')
  if (fs.existsSync(oamodModuleFile)) {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(oamodModuleFile, 'utf8'))
      if (
        isRecord(parsed) &&
        parsed.format === 'openarcanum-module' &&
        parsed.version === 1 &&
        typeof parsed.entryMapId === 'string'
      ) {
        const archivePath = path.join(dataPath, 'archives')
        const oamods =
          fs.existsSync(archivePath) && fs.statSync(archivePath).isDirectory()
            ? fs.readdirSync(archivePath).filter(n => n.toLowerCase().endsWith('.oamod'))
            : []
        const mapId = configuration.developmentMap || parsed.entryMapId
        if (oamods.length === 0) {
          return {
            ready: false,
            dataPath,
            mapId,
            message: 'Module manifest found, but archives/*.oamod is empty.',
          }
        }
        return {
          ready: true,
          dataPath,
          mapId,
          ownedModule: parsed.contentProfile === 'owned',
          oamodModule: true,
          message: `${typeof parsed.name === 'string' ? parsed.name : 'Converted .oamod module'} (${oamods.length} .oamod archive${oamods.length === 1 ? '' : 's'}) is ready to start.`,
        }
      }
    } catch {
      // Fall through to legacy loose/zip evaluation if module.json is not an openarcanum-module manifest
    }
  }
  const scriptsPath = configuration.scriptsPath || path.join(dataPath, 'scripts')
  const mapId = configuration.developmentMap || 'Bates Mansion Lev 2'
  const required = ['gui/gui-images.css', 'gui/gui-images.json', '16086.json']
  const missing = required.filter(name => !fs.existsSync(path.join(dataPath, name)))
  if (!fs.existsSync(path.join(scriptsPath, 'client/gui'))) missing.push(`${scriptsPath}/client/gui`)
  const archivePath = path.join(dataPath, 'archives')
  const archives =
    fs.existsSync(archivePath) && fs.statSync(archivePath).isDirectory()
      ? fs.readdirSync(archivePath).filter(name => {
          const lower = name.toLowerCase()
          return lower.endsWith('.zip') || lower.endsWith('.oamod')
        })
      : []
  const archiveNames = new Set(archives.map(name => name.toLowerCase()))
  const hasOamodBase = archives.some(name => name.toLowerCase().endsWith('.oamod'))
  if (!hasOamodBase) {
    for (const name of ['Prototypes.zip', 'Gfx.zip', 'Gfx-tiles.zip']) {
      if (!archiveNames.has(name.toLowerCase())) missing.push(`archives/${name}`)
    }
    if (!archiveNames.has(`${mapId}.zip`.toLowerCase()))
      missing.push(...missingLooseMapFiles(dataPath, mapId, fs, path))
  }
  return {
    ready: missing.length === 0,
    dataPath,
    mapId,
    message: missing.length
      ? `Converted data is missing: ${missing.join(', ')}.`
      : 'Converted files for the local map checkpoint were found. Their contents and campaign compatibility have not been validated.',
  }
}

export function unavailableDataStatus(configuration: DataStatusConfig): DataStatus {
  const dataPath = configuration.dataPath || './local-data'
  const moduleId = configuration.moduleId
  const ownedModule =
    moduleId === 'inventory-workshop' ||
    moduleId === 'perception-workshop' ||
    moduleId === 'combat-workshop' ||
    moduleId === 'travel-workshop' ||
    moduleId === 'creation-workshop' ||
    moduleId === 'economy-workshop' ||
    moduleId === 'potion-expedition'
  if (moduleId && !ownedModule) {
    return { ready: false, dataPath, moduleId, ownedModule: false, message: `Unknown bundled module: ${moduleId}.` }
  }
  return {
    ready: false,
    dataPath,
    ownedModule,
    moduleId,
    mapId: ownedModule
      ? moduleId === 'perception-workshop'
        ? 'Perception workshop'
        : moduleId === 'combat-workshop'
          ? 'Combat workshop'
          : ['travel-workshop', 'creation-workshop', 'potion-expedition'].includes(moduleId!)
            ? 'Travel camp'
            : 'Inventory workshop'
      : undefined,
    message:
      moduleId === 'potion-expedition'
        ? 'Open the locally staged potion expedition in the OpenArcanum desktop runtime.'
        : ownedModule
          ? `Open the ${moduleId === 'perception-workshop' ? 'perception' : moduleId === 'combat-workshop' ? 'combat' : moduleId === 'creation-workshop' ? 'character creation' : moduleId === 'travel-workshop' ? 'travel' : 'inventory'} workshop in the OpenArcanum desktop runtime.`
          : 'Open this application in the OpenArcanum desktop runtime to access local game data.',
  }
}

function getAlphaWorldStatus(
  configuration: DataStatusConfig,
  dataPath: string,
  fs: DataFileSystem,
  path: DataPaths,
): DataStatus {
  const mapId = 'Arcanum1-024-fixed',
    templeId = 'Shrouded Hills-Panarii Temple Lev 1'
  const invalid: DataStatus = {
    ready: false,
    dataPath,
    mapId,
    alphaWorld: true,
    message: 'The local Shrouded Hills alpha manifest is invalid.',
  }
  try {
    const file = path.join(dataPath, 'alpha-world-manifest.json'),
      stat = fs.statSync(file)
    const size = stat.size
    if (
      !stat.isFile?.() ||
      typeof size !== 'number' ||
      !Number.isSafeInteger(size) ||
      size < 1 ||
      size > 16 * 1024 * 1024
    )
      return invalid
    const text = fs.readFileSync(file, 'utf8')
    if (text.length > size) return invalid
    const manifest: unknown = JSON.parse(text)
    if (
      !isRecord(manifest) ||
      manifest.format !== 'openarcanum-alpha-world' ||
      manifest.version !== 1 ||
      manifest.sourceProfile !== 'shrouded-hills-reference-1074-v1' ||
      !Array.isArray(manifest.files) ||
      !manifest.files.length
    )
      return invalid
  } catch {
    return invalid
  }
  if (configuration.developmentMap && configuration.developmentMap !== mapId) {
    return { ...invalid, message: 'The Shrouded Hills alpha must start in its declared town map.' }
  }
  const required = [
    '16086.json',
    'Prototypes/Pc/16086.json',
    'Gfx/2D',
    'rules/Travel.json',
    'rules/OriginalGroundSources.json',
    'rules/ScriptBindings.json',
    'rules/ScriptModule.json',
    'scripts/alpha/manifest.json',
  ]
  const missing = required.filter(name => !fs.existsSync(path.join(dataPath, name)))
  missing.push(
    ...missingLooseMapFiles(dataPath, mapId, fs, path),
    ...missingLooseMapFiles(dataPath, templeId, fs, path),
  )
  return {
    ready: missing.length === 0,
    dataPath,
    mapId,
    alphaWorld: true,
    message: missing.length
      ? `The Shrouded Hills alpha is missing ${missing.join(', ')}.`
      : 'Shrouded Hills alpha data is ready to start.',
  }
}

/** AssetLoader supports the same loose map namespace as its ZIP entries.
 * This checks bounded declaration/file presence only; GameMap, Sector and the
 * authority still validate the actual loaded content before starting play. */
function missingLooseMapFiles(dataPath: string, mapId: string, fs: DataFileSystem, path: DataPaths): string[] {
  const mapFile = `${mapId}/Map.json`,
    invalid = () => [`${mapFile} (invalid or incomplete loose map)`]
  if (
    !mapId ||
    mapId.length > 1024 ||
    mapId.trim() !== mapId ||
    /[\\/\x00-\x1f\x7f]/.test(mapId) ||
    mapId === '.' ||
    mapId === '..'
  )
    return invalid()
  const positive = (value: unknown): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value > 0
  try {
    const filename = path.join(dataPath, mapFile),
      stat = fs.statSync(filename),
      maximum = 1024 * 1024
    if (stat.isFile?.() !== true || !positive(stat.size) || stat.size > maximum) return invalid()
    const text = fs.readFileSync(filename, 'utf8')
    if (text.length > maximum) return invalid()
    const data: unknown = JSON.parse(text)
    if (
      !isRecord(data) ||
      !positive(data.width) ||
      !positive(data.height) ||
      !Number.isSafeInteger(data.width * 64) ||
      !Number.isSafeInteger(data.height * 64)
    )
      return invalid()
    // GameMap reverses converted width/height; declared region axes already
    // use runtime Sector/<x>/<y> and must not be transposed a second time.
    const width = data.height,
      height = data.width
    let region = { x: 0, y: 0, width, height }
    if (Object.hasOwn(data, 'loadedSectorRegion')) {
      const value = data.loadedSectorRegion
      if (
        !isRecord(value) ||
        Object.keys(value).length !== 4 ||
        !['x', 'y', 'width', 'height'].every(key => Object.hasOwn(value, key)) ||
        !['x', 'y', 'width', 'height'].every(
          key => typeof value[key] === 'number' && Number.isSafeInteger(value[key]),
        ) ||
        !Object.hasOwn(data, 'startLocation')
      )
        return invalid()
      region = value as typeof region
      if (
        region.x < 0 ||
        region.y < 0 ||
        region.width < 1 ||
        region.height < 1 ||
        region.x + region.width > width ||
        region.y + region.height > height
      )
        return invalid()
    }
    if (!Number.isSafeInteger(region.width * region.height) || region.width * region.height > 4096) return invalid()
    if (Object.hasOwn(data, 'startLocation')) {
      const start = data.startLocation
      if (
        !Array.isArray(start) ||
        start.length !== 2 ||
        !start.every(Number.isSafeInteger) ||
        start[0] < 0 ||
        start[1] < 0 ||
        start[0] >= width * 64 ||
        start[1] >= height * 64 ||
        Math.floor(start[0] / 64) < region.x ||
        Math.floor(start[1] / 64) < region.y ||
        Math.floor(start[0] / 64) >= region.x + region.width ||
        Math.floor(start[1] / 64) >= region.y + region.height
      )
        return invalid()
    }
    const missing: string[] = []
    for (let y = region.y; y < region.y + region.height; y++)
      for (let x = region.x; x < region.x + region.width; x++) {
        const name = `${mapId}/Sector/${x}/${y}/Sector.json`
        try {
          const sector = fs.statSync(path.join(dataPath, name))
          if (sector.isFile?.() !== true || !positive(sector.size)) missing.push(name)
        } catch {
          missing.push(name)
        }
      }
    return missing
  } catch {
    return invalid()
  }
}

const POTION_EXPEDITION_REQUIRED = [
  '16086.json',
  'rules/Creation.json',
  'rules/CharacterSkills.json',
  'rules/Travel.json',
  'rules/Combat.json',
  'rules/Equipment.json',
  'rules/Progression.json',
  'rules/AiProfiles.json',
  'rules/Conversations.json',
  'rules/ScriptBindings.json',
  'rules/ScriptModule.json',
  'rules/OriginalPotions.json',
  'rules/OriginalScriptEyeCandy.json',
  'rules/MagicTech.json',
  'rules/ItemDecay.json',
  'rules/OwnedInventoryGeometry.json',
  'scripts/manifest.json',
  'Portraits/Owned-0-0.png',
  'Gfx/2D/Critter/Human/Female/Coat/None/Unarmed/Stand/Meta.json',
  'Gfx/2D/Tile/tiles.json',
  'Gfx/2D/Tile/tiles.png',
  'archives/Prototypes.zip',
  'archives/Gfx.zip',
  ...['Travel camp', 'Travel expedition'].flatMap(map => [
    `${map}/Map.json`,
    `${map}/Sector/0/0/Sector.json`,
    `archives/${map}.zip`,
  ]),
  ...[10094, 10154, 10155, 10156].map(id => `Prototypes/Food/${id}.json`),
  'Travel camp/Sector/0/0/Container/owned-travel-armory.json',
  'Travel camp/Sector/0/0/Container/owned-travel-storage.json',
  'Travel expedition/Sector/0/0/Container/owned-travel-relic-box.json',
  'Travel expedition/Sector/0/0/Generic/owned-travel-relic.json',
  'Travel camp/Sector/0/0/Npc/owned-travel-guide.mob.json',
  'Travel expedition/Sector/0/0/Npc/owned-travel-hostile.mob.json',
  ...[
    [10094, 'Travel camp'],
    [10155, 'Travel camp'],
    [10154, 'Travel expedition'],
    [10156, 'Travel expedition'],
  ].map(([id, map]) => `${map}/Sector/0/0/Food/private-potion-${id}.json`),
]

function privateExpeditionPath(name: unknown): name is string {
  if (
    typeof name !== 'string' ||
    !name ||
    name.length > 1024 ||
    name.trim() !== name ||
    /[:\\\x00-\x1f\x7f?#%]/.test(name) ||
    name.split('/').some(part => !part || part === '.' || part === '..')
  )
    return false
  if (name.startsWith('scripts/'))
    return (
      name === 'scripts/manifest.json' ||
      name === 'scripts/.typecheck.json' ||
      /^scripts\/modules\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[a-f0-9]{16}\.(?:cjs|mjs)$/.test(name) ||
      /^scripts\/source\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[a-f0-9]{16}\.ts$/.test(name)
    )
  return (
    /\.(?:json|png|gif|zip)$/.test(name) ||
    (name.startsWith('source/') && /\.(?:pro|art|sec|mes|mob|mobs|tmi|bmp|jmp|scr)$/i.test(name))
  )
}

/** Readiness checks only local file presence. The authority separately admits
 * exact suppliers and executable script manifests before starting this world. */
function getPotionExpeditionStatus(configuration: DataStatusConfig, fs: DataFileSystem, path: DataPaths): DataStatus {
  const dataPath = configuration.dataPath || '',
    mapId = 'Travel camp',
    status = { dataPath, mapId, moduleId: 'potion-expedition', ownedModule: true }
  const invalid = () => ({
    ...status,
    ready: false,
    message:
      'The locally staged potion expedition manifest or file catalog is missing or invalid. Restage a fresh local candidate.',
  })
  const read = (filename: string, maximum: number): unknown => {
    const stat = fs.statSync(filename)
    if (stat.isFile?.() !== true || !Number.isSafeInteger(stat.size) || stat.size! < 1 || stat.size! > maximum)
      throw new Error('bounded regular metadata required')
    const text = fs.readFileSync(filename, 'utf8')
    if (text.length > maximum) throw new Error('metadata grew beyond its bound')
    return JSON.parse(text)
  }
  let names: Set<string>
  try {
    const manifestPath = configuration.moduleManifestPath
    if (
      !dataPath ||
      configuration.developmentMap !== mapId ||
      !manifestPath ||
      path.join(manifestPath, '..', 'data') !== dataPath ||
      configuration.scriptManifestPath !== path.join(dataPath, 'scripts/manifest.json')
    )
      return invalid()
    const manifest = read(manifestPath, 65536)
    if (
      !isRecord(manifest) ||
      manifest.format !== 'openarcanum-private-research-workshop' ||
      manifest.version !== 1 ||
      manifest.id !== status.moduleId ||
      manifest.name !== 'Created-character potion expedition' ||
      manifest.mapId !== mapId ||
      manifest.data !== 'data' ||
      JSON.stringify(manifest.spawn) !== '[3,5]' ||
      manifest.redistribution !== 'local suppliers only; do not redistribute retail data'
    )
      return invalid()
    const report = read(path.join(manifestPath, '..', 'staging-report.json'), 32 * 1024 * 1024)
    if (
      !isRecord(report) ||
      report.format !== 'openarcanum-potion-expedition-staging' ||
      report.version !== 1 ||
      report.completed !== true ||
      report.mapId !== mapId ||
      JSON.stringify(report.mapIds) !== '["Travel camp","Travel expedition"]' ||
      report.originalInputsUnchanged !== true ||
      !/^[a-f0-9]{64}$/.test(String(report.potionIdentity)) ||
      !/^[a-f0-9]{64}$/.test(String(report.fxIdentity)) ||
      !Array.isArray(report.files) ||
      !report.files.length ||
      report.files.length > 16384
    )
      return invalid()
    names = new Set()
    let total = 0
    for (const row of report.files) {
      if (
        !isRecord(row) ||
        Object.keys(row).length !== 3 ||
        !privateExpeditionPath(row.path) ||
        names.has(row.path) ||
        !Number.isSafeInteger(row.bytes) ||
        Number(row.bytes) < 1 ||
        Number(row.bytes) > 64 * 1024 * 1024 ||
        (total += Number(row.bytes)) > 256 * 1024 * 1024 ||
        typeof row.sha256 !== 'string' ||
        !/^[a-f0-9]{64}$/.test(row.sha256)
      )
        return invalid()
      names.add(row.path)
    }
    if (POTION_EXPEDITION_REQUIRED.some(name => !names.has(name))) return invalid()
    const scripts = read(configuration.scriptManifestPath, 2 * 1024 * 1024)
    if (
      !isRecord(scripts) ||
      scripts.apiVersion !== 1 ||
      !Array.isArray(scripts.scripts) ||
      !scripts.scripts.length ||
      scripts.scripts.length > 4096 ||
      scripts.scripts.some(
        entry =>
          !isRecord(entry) ||
          !['server', 'client'].includes(String(entry.realm)) ||
          typeof entry.source !== 'string' ||
          !entry.source.startsWith('source/') ||
          !entry.source.endsWith('.ts') ||
          typeof entry.compiled !== 'string' ||
          !entry.compiled.startsWith('modules/') ||
          !/\.(?:cjs|mjs)$/.test(entry.compiled) ||
          !names.has('scripts/' + entry.source) ||
          !names.has('scripts/' + entry.compiled),
      )
    )
      return invalid()
  } catch {
    return invalid()
  }
  const missing = [...names].filter(name => !fs.existsSync(path.join(dataPath, name)))
  return {
    ...status,
    ready: missing.length === 0,
    message: missing.length
      ? `Locally staged expedition files are missing: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? '…' : ''}.`
      : 'The owned expedition and locally imported private potion supplies are present. The authority validates their content before play; original game data remains private.',
  }
}

// Only the explicitly selected bundled workshop uses this metadata. The
// manifest describes asset files; it cannot select paths, modules or scripts.
function getWorkshopStatus(configuration: DataStatusConfig, fs: DataFileSystem, path: DataPaths): DataStatus {
  const dataPath = configuration.dataPath || ''
  const moduleId =
    configuration.moduleId === 'economy-workshop'
      ? 'economy-workshop'
      : configuration.moduleId === 'perception-workshop'
        ? 'perception-workshop'
        : configuration.moduleId === 'combat-workshop'
          ? 'combat-workshop'
          : configuration.moduleId === 'creation-workshop'
            ? 'creation-workshop'
            : configuration.moduleId === 'travel-workshop'
              ? 'travel-workshop'
              : 'inventory-workshop'
  const mapId =
    moduleId === 'perception-workshop'
      ? 'Perception workshop'
      : moduleId === 'combat-workshop'
        ? 'Combat workshop'
        : moduleId === 'travel-workshop' || moduleId === 'creation-workshop'
          ? 'Travel camp'
          : 'Inventory workshop'
  const label =
    moduleId === 'economy-workshop'
      ? 'currency workshop'
      : moduleId === 'perception-workshop'
        ? 'perception workshop'
        : moduleId === 'combat-workshop'
          ? 'combat workshop'
          : moduleId === 'creation-workshop'
            ? 'character creation workshop'
            : moduleId === 'travel-workshop'
              ? 'travel workshop'
              : 'inventory workshop'
  const status = { dataPath, mapId, moduleId, ownedModule: true }
  const manifestPath = configuration.moduleManifestPath
  const required =
    moduleId === 'travel-workshop' || moduleId === 'creation-workshop'
      ? [
          ...(moduleId === 'creation-workshop'
            ? [
                'rules/Creation.json',
                'Portraits/Owned-0-0.png',
                'Gfx/2D/Critter/Human/Female/Coat/None/Unarmed/Stand/Meta.json',
              ]
            : []),
          '16086.json',
          'Travel camp/Map.json',
          'Travel camp/Sector/0/0/Sector.json',
          'Travel expedition/Map.json',
          'Travel expedition/Sector/0/0/Sector.json',
          'Travel camp/Sector/0/0/Container/owned-travel-armory.json',
          'Travel camp/Sector/0/0/Container/owned-travel-storage.json',
          'Travel expedition/Sector/0/0/Container/owned-travel-relic-box.json',
          'Travel expedition/Sector/0/0/Generic/owned-travel-relic.json',
          'Travel camp/Sector/0/0/Npc/owned-travel-guide.mob.json',
          'Travel expedition/Sector/0/0/Npc/owned-travel-hostile.mob.json',
          'rules/Travel.json',
          'rules/Combat.json',
          'rules/Equipment.json',
          'rules/Progression.json',
          'rules/AiProfiles.json',
          'rules/Conversations.json',
          'rules/ScriptBindings.json',
          'rules/ScriptModule.json',
          'Gfx/2D/Tile/tiles.json',
          'Gfx/2D/Tile/tiles.png',
          'archives/Prototypes.zip',
          'archives/Travel camp.zip',
          'archives/Travel expedition.zip',
          'archives/Gfx.zip',
        ]
      : moduleId === 'combat-workshop'
        ? [
            '16086.json',
            `${mapId}/Map.json`,
            `${mapId}/Sector/0/0/Sector.json`,
            `${mapId}/Sector/0/0/Npc/owned-combat-sparring-partner.mob.json`,
            `${mapId}/Sector/0/0/Container/owned-combat-armory.json`,
            'rules/Combat.json',
            'rules/Equipment.json',
            'rules/Progression.json',
            'rules/AiProfiles.json',
            'Gfx/2D/Tile/tiles.json',
            'Gfx/2D/Tile/tiles.png',
            'archives/Prototypes.zip',
            `archives/${mapId}.zip`,
            'archives/Gfx.zip',
          ]
        : moduleId === 'perception-workshop'
          ? [
              '16086.json',
              `${mapId}/Map.json`,
              `${mapId}/Sector/0/0/Sector.json`,
              'Prototypes/Pc/900101.json',
              'Prototypes/Portal/900102.json',
              'Prototypes/Npc/900103.json',
              'Prototypes/Wall/900104.json',
              `${mapId}/Sector/0/0/Portal/owned-perception-door.json`,
              `${mapId}/Sector/0/0/Npc/owned-perception-sentinel.json`,
              'rules/AiProfiles.json',
              'Gfx/2D/Tile/tiles.json',
              'Gfx/2D/Tile/tiles.png',
              'Gfx/2D/Wall/Perception/Panel/0/0/Meta.json',
              'Gfx/2D/Wall/Perception/Panel/0/0/0/North/Stage.json',
              'Gfx/2D/Wall/Perception/Panel/0/0/0/North/Sprite.png',
              'Gfx/2D/Portal/Door/Workshop/0/Meta.json',
              'Gfx/2D/Portal/Door/Workshop/0/0/North/Stage.json',
              'Gfx/2D/Portal/Door/Workshop/0/0/North/Sprite.png',
              ...['Workshop', 'PerceptionSentinel'].flatMap(race =>
                ['Stand', 'Walk'].flatMap(animation => {
                  const base = `Gfx/2D/Critter/${race}/Male/Coat/None/Unarmed/${animation}`
                  return [`${base}/Meta.json`, `${base}/0/South/Stage.json`, `${base}/0/South/Sprite.png`]
                }),
              ),
              'archives/Prototypes.zip',
              `archives/${mapId}.zip`,
              'archives/Gfx.zip',
            ]
          : [
              '16086.json',
              `${mapId}/Map.json`,
              `${mapId}/Sector/0/0/Sector.json`,
              'Prototypes/Pc/900001.json',
              'Prototypes/Container/900002.json',
              'Prototypes/Generic/900003.json',
              'Prototypes/Portal/900004.json',
              `${mapId}/Sector/0/0/Container/owned-workshop-box.json`,
              `${mapId}/Sector/0/0/Generic/owned-workshop-token.json`,
              `${mapId}/Sector/0/0/Portal/owned-workshop-door.json`,
              'Gfx/2D/Tile/tiles.json',
              'Gfx/2D/Tile/tiles.png',
              'Gfx/2D/Container/Workshop/Box/Meta.json',
              'Gfx/2D/Container/Workshop/Box/0/North/Stage.json',
              'Gfx/2D/Container/Workshop/Box/0/North/Sprite.png',
              'Gfx/2D/Portal/Door/Workshop/0/Meta.json',
              'Gfx/2D/Portal/Door/Workshop/0/0/North/Stage.json',
              'Gfx/2D/Portal/Door/Workshop/0/0/North/Sprite.png',
              ...['Stand', 'Walk'].flatMap(animation => {
                const base = `Gfx/2D/Critter/Workshop/Male/Coat/None/Unarmed/${animation}`
                return [`${base}/Meta.json`, `${base}/0/South/Stage.json`, `${base}/0/South/Sprite.png`]
              }),
              'archives/Prototypes.zip',
              `archives/${mapId}.zip`,
              'archives/Gfx.zip',
            ]
  let manifest: { files: string[] }
  if (moduleId === 'economy-workshop')
    required.push(
      'rules/Gold.json',
      'rules/ScriptBindings.json',
      'rules/ScriptModule.json',
      'Prototypes/Gold/9076.json',
      `${mapId}/Sector/0/0/Scenery/owned-workshop-recycler.json`,
    )
  try {
    if (
      typeof dataPath !== 'string' ||
      !dataPath ||
      configuration.developmentMap !== mapId ||
      typeof manifestPath !== 'string' ||
      !manifestPath ||
      !fs.existsSync(manifestPath)
    )
      throw new Error('missing configuration')
    const value: unknown = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    if (
      !isRecord(value) ||
      value.format !== 'openarcanum-owned-module' ||
      value.version !== 1 ||
      value.id !== moduleId ||
      value.mapId !== mapId ||
      value.data !== 'data' ||
      !Array.isArray(value.files) ||
      !value.files.length ||
      value.files.length > (moduleId === 'creation-workshop' ? 16384 : 4096) ||
      value.files.some(
        (name: unknown) =>
          typeof name !== 'string' ||
          /[:\\\x00-\x1f]/.test(name) ||
          name.split('/').some(part => !part || part === '.' || part === '..') ||
          (!/\.(?:json|png|gif|zip)$/.test(name) &&
            !(name.startsWith('source/') && /\.(?:pro|art|sec|mes|mob|mobs|tmi|bmp|jmp)$/i.test(name))),
      ) ||
      new Set(value.files).size !== value.files.length ||
      required.some(name => !(value.files as unknown[]).includes(name))
    ) {
      throw new Error('invalid manifest')
    }
    manifest = { files: value.files as string[] }
  } catch {
    return { ...status, ready: false, message: `The bundled ${label} manifest is missing or invalid.` }
  }
  const missing = manifest.files.filter(name => !fs.existsSync(path.join(dataPath, name)))
  return {
    ...status,
    ready: missing.length === 0,
    message: missing.length
      ? `Bundled workshop files are missing: ${missing.join(', ')}.`
      : `The bundled ${label} is ready. No original game data is required.`,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
