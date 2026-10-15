import config from 'open-arcanum/config/environment'
import type { AGateRuntime, RuntimeConfig, DataStatus, DataFileSystem, DataPaths, DesktopRequire } from '../types/runtime'

export function getRuntimeConfig(): RuntimeConfig {
  return globalThis.openArcanumDesktop?.config || config.AGate || {}
}

export function getAGate(): AGateRuntime | null {
  if (globalThis.AGate) return globalThis.AGate
  if (typeof globalThis.requireNode !== 'function') return null
  const module = globalThis.requireNode('@openarcanum/agate')
  const AGate = 'default' in module ? module.default : module
  globalThis.AGate = new AGate(getRuntimeConfig())
  return globalThis.AGate
}

// Components resolve utilities when used, after the desktop bridge is available.
export const utils = new Proxy<AGateRuntime['Utils']>({} as AGateRuntime['Utils'], {
  get(_target, property) {
    const runtime = getAGate()
    if (!runtime) throw new Error('AGate requires the OpenArcanum desktop runtime.')
    const value = runtime.Utils[property]
    return typeof value === 'function' ? value.bind(runtime.Utils) : value
  }
})

export function getDataStatus(configuration: RuntimeConfig = getRuntimeConfig(), requireNode: DesktopRequire | null | undefined = globalThis.requireNode): DataStatus {
  const dataPath = configuration.dataPath || './local-data'
  const moduleId = configuration.moduleId
  const ownedModule = moduleId === 'inventory-workshop' || moduleId === 'perception-workshop' || moduleId === 'combat-workshop' || moduleId === 'travel-workshop' || moduleId === 'creation-workshop' || moduleId === 'economy-workshop'
  if (moduleId && !ownedModule) {
    return { ready: false, dataPath, moduleId, ownedModule: false, message: `Unknown bundled module: ${moduleId}.` }
  }
  if (typeof requireNode !== 'function') {
    return { ready: false, dataPath, ownedModule,
      moduleId, mapId: ownedModule ? (moduleId === 'perception-workshop' ? 'Perception workshop' : moduleId === 'combat-workshop' ? 'Combat workshop' : (moduleId === 'travel-workshop' || moduleId === 'creation-workshop') ? 'Travel camp' : 'Inventory workshop') : undefined,
      message: ownedModule ? `Open the ${moduleId === 'perception-workshop' ? 'perception' : moduleId === 'combat-workshop' ? 'combat' : moduleId === 'creation-workshop' ? 'character creation' : moduleId === 'travel-workshop' ? 'travel' : 'inventory'} workshop in the OpenArcanum desktop runtime.` :
        'Open this application in the OpenArcanum desktop runtime to access local game data.' }
  }
  const fs = requireNode('node:fs')
  const path = requireNode('node:path')
  if (ownedModule) return getWorkshopStatus(configuration, fs, path)
  const scriptsPath = configuration.scriptsPath || path.join(dataPath, 'scripts')
  const mapId = configuration.developmentMap || 'Bates Mansion Lev 2'
  const required = ['gui/gui-images.css', 'gui/gui-images.json', '16086.json']
  const missing = required.filter(name => !fs.existsSync(path.join(dataPath, name)))
  if (!fs.existsSync(path.join(scriptsPath, 'client/gui'))) missing.push(`${scriptsPath}/client/gui`)
  const archivePath = path.join(dataPath, 'archives')
  const archives = fs.existsSync(archivePath) && fs.statSync(archivePath).isDirectory()
    ? fs.readdirSync(archivePath).filter(name => name.toLowerCase().endsWith('.zip')) : []
  const archiveNames = new Set(archives.map(name => name.toLowerCase()))
  for (const name of ['Prototypes.zip', 'Gfx.zip', 'Gfx-tiles.zip', `${mapId}.zip`]) {
    if (!archiveNames.has(name.toLowerCase())) missing.push(`archives/${name}`)
  }
  return {
    ready: missing.length === 0,
    dataPath,
    mapId,
    message: missing.length
      ? `Converted data is missing: ${missing.join(', ')}.`
      : 'Converted files for the local map checkpoint were found. Their contents and campaign compatibility have not been validated.'
  }
}

// Only the explicitly selected bundled workshop uses this metadata. The
// manifest describes asset files; it cannot select paths, modules or scripts.
function getWorkshopStatus(configuration: RuntimeConfig, fs: DataFileSystem, path: DataPaths): DataStatus {
  const dataPath = configuration.dataPath || ''
  const moduleId = configuration.moduleId === 'economy-workshop' ? 'economy-workshop' : configuration.moduleId === 'perception-workshop' ? 'perception-workshop' : configuration.moduleId === 'combat-workshop' ? 'combat-workshop' : configuration.moduleId === 'creation-workshop' ? 'creation-workshop' : configuration.moduleId === 'travel-workshop' ? 'travel-workshop' : 'inventory-workshop'
  const mapId = moduleId === 'perception-workshop' ? 'Perception workshop' : moduleId === 'combat-workshop' ? 'Combat workshop' : (moduleId === 'travel-workshop' || moduleId === 'creation-workshop') ? 'Travel camp' : 'Inventory workshop'
  const label = moduleId === 'economy-workshop' ? 'currency workshop' : moduleId === 'perception-workshop' ? 'perception workshop' : moduleId === 'combat-workshop' ? 'combat workshop' : moduleId === 'creation-workshop' ? 'character creation workshop' : moduleId === 'travel-workshop' ? 'travel workshop' : 'inventory workshop'
  const status = { dataPath, mapId, moduleId, ownedModule: true }
  const manifestPath = configuration.moduleManifestPath
  const required = (moduleId === 'travel-workshop' || moduleId === 'creation-workshop') ? [
    ...(moduleId === 'creation-workshop' ? ['rules/Creation.json', 'Portraits/Owned-0-0.png', 'Gfx/2D/Critter/Human/Female/Coat/None/Unarmed/Stand/Meta.json'] : []),
    '16086.json', 'Travel camp/Map.json', 'Travel camp/Sector/0/0/Sector.json',
    'Travel expedition/Map.json', 'Travel expedition/Sector/0/0/Sector.json',
    'Travel camp/Sector/0/0/Container/owned-travel-armory.json',
    'Travel camp/Sector/0/0/Container/owned-travel-storage.json',
    'Travel expedition/Sector/0/0/Container/owned-travel-relic-box.json',
    'Travel expedition/Sector/0/0/Generic/owned-travel-relic.json',
    'Travel camp/Sector/0/0/Npc/owned-travel-guide.mob.json',
    'Travel expedition/Sector/0/0/Npc/owned-travel-hostile.mob.json',
    'rules/Travel.json', 'rules/Combat.json', 'rules/Equipment.json', 'rules/Progression.json',
    'rules/AiProfiles.json', 'rules/Conversations.json', 'rules/ScriptBindings.json', 'rules/ScriptModule.json',
    'Gfx/2D/Tile/tiles.json', 'Gfx/2D/Tile/tiles.png',
    'archives/Prototypes.zip', 'archives/Travel camp.zip', 'archives/Travel expedition.zip', 'archives/Gfx.zip'
  ] : moduleId === 'combat-workshop' ? [
    '16086.json', `${mapId}/Map.json`, `${mapId}/Sector/0/0/Sector.json`,
    `${mapId}/Sector/0/0/Npc/owned-combat-sparring-partner.mob.json`,
    `${mapId}/Sector/0/0/Container/owned-combat-armory.json`,
    'rules/Combat.json', 'rules/Equipment.json', 'rules/Progression.json', 'rules/AiProfiles.json',
    'Gfx/2D/Tile/tiles.json', 'Gfx/2D/Tile/tiles.png',
    'archives/Prototypes.zip', `archives/${mapId}.zip`, 'archives/Gfx.zip'
  ] : moduleId === 'perception-workshop' ? [
    '16086.json', `${mapId}/Map.json`, `${mapId}/Sector/0/0/Sector.json`,
    'Prototypes/Pc/900101.json', 'Prototypes/Portal/900102.json', 'Prototypes/Npc/900103.json', 'Prototypes/Wall/900104.json',
    `${mapId}/Sector/0/0/Portal/owned-perception-door.json`, `${mapId}/Sector/0/0/Npc/owned-perception-sentinel.json`,
    'rules/AiProfiles.json', 'Gfx/2D/Tile/tiles.json', 'Gfx/2D/Tile/tiles.png',
    'Gfx/2D/Wall/Perception/Panel/0/0/Meta.json', 'Gfx/2D/Wall/Perception/Panel/0/0/0/North/Stage.json', 'Gfx/2D/Wall/Perception/Panel/0/0/0/North/Sprite.png',
    'Gfx/2D/Portal/Door/Workshop/0/Meta.json', 'Gfx/2D/Portal/Door/Workshop/0/0/North/Stage.json', 'Gfx/2D/Portal/Door/Workshop/0/0/North/Sprite.png',
    ...['Workshop', 'PerceptionSentinel'].flatMap(race => ['Stand', 'Walk'].flatMap(animation => {
      const base = `Gfx/2D/Critter/${race}/Male/Coat/None/Unarmed/${animation}`
      return [`${base}/Meta.json`, `${base}/0/South/Stage.json`, `${base}/0/South/Sprite.png`]
    })), 'archives/Prototypes.zip', `archives/${mapId}.zip`, 'archives/Gfx.zip'
  ] : ['16086.json', `${mapId}/Map.json`, `${mapId}/Sector/0/0/Sector.json`,
    'Prototypes/Pc/900001.json', 'Prototypes/Container/900002.json', 'Prototypes/Generic/900003.json',
    'Prototypes/Portal/900004.json', `${mapId}/Sector/0/0/Container/owned-workshop-box.json`,
    `${mapId}/Sector/0/0/Generic/owned-workshop-token.json`, `${mapId}/Sector/0/0/Portal/owned-workshop-door.json`,
    'Gfx/2D/Tile/tiles.json', 'Gfx/2D/Tile/tiles.png',
    'Gfx/2D/Container/Workshop/Box/Meta.json', 'Gfx/2D/Container/Workshop/Box/0/North/Stage.json',
    'Gfx/2D/Container/Workshop/Box/0/North/Sprite.png',
    'Gfx/2D/Portal/Door/Workshop/0/Meta.json', 'Gfx/2D/Portal/Door/Workshop/0/0/North/Stage.json',
    'Gfx/2D/Portal/Door/Workshop/0/0/North/Sprite.png',
    ...['Stand', 'Walk'].flatMap(animation => {
      const base = `Gfx/2D/Critter/Workshop/Male/Coat/None/Unarmed/${animation}`
      return [`${base}/Meta.json`, `${base}/0/South/Stage.json`, `${base}/0/South/Sprite.png`]
    }),
    'archives/Prototypes.zip', `archives/${mapId}.zip`, 'archives/Gfx.zip']
  let manifest: { files: string[] }
  if (moduleId === 'economy-workshop') required.push('rules/Gold.json', 'rules/ScriptBindings.json', 'rules/ScriptModule.json',
    'Prototypes/Gold/9076.json', `${mapId}/Sector/0/0/Scenery/owned-workshop-recycler.json`)
  try {
    if (typeof dataPath !== 'string' || !dataPath || configuration.developmentMap !== mapId ||
        typeof manifestPath !== 'string' || !manifestPath || !fs.existsSync(manifestPath)) throw new Error('missing configuration')
    const value: unknown = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    if (!isRecord(value) || value.format !== 'openarcanum-owned-module' || value.version !== 1 ||
        value.id !== moduleId || value.mapId !== mapId || value.data !== 'data' ||
        !Array.isArray(value.files) || !value.files.length || value.files.length > (moduleId === 'creation-workshop' ? 16384 : 4096) ||
        value.files.some((name: unknown) => typeof name !== 'string' || /[:\\\x00-\x1f]/.test(name) ||
          name.split('/').some(part => !part || part === '.' || part === '..') ||
          !/\.(?:json|png|gif|zip)$/.test(name)) || new Set(value.files).size !== value.files.length ||
        required.some(name => !(value.files as unknown[]).includes(name))) {
      throw new Error('invalid manifest')
    }
    manifest = { files: value.files as string[] }
  } catch {
    return { ...status, ready: false, message: `The bundled ${label} manifest is missing or invalid.` }
  }
  const missing = manifest.files.filter(name => !fs.existsSync(path.join(dataPath, name)))
  return { ...status, ready: missing.length === 0,
    message: missing.length ? `Bundled workshop files are missing: ${missing.join(', ')}.` :
      `The bundled ${label} is ready. No original game data is required.` }
}

// GUI sprite metadata supplies frame geometry; the adjacent stylesheet holds
// the original converted images. Load both before showing authored widgets.
export function loadGuiStylesheet(url: string, document: Document = globalThis.document): Promise<HTMLLinkElement> {
  const existing = document.querySelector<GuiAssetLink>('link[data-arcanum-gui-assets]')
  if (existing?.href === url && existing.ready) return existing.ready
  existing?.remove()
  const link: GuiAssetLink = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = url
  link.dataset.arcanumGuiAssets = 'true'
  link.ready = new Promise((resolve, reject) => {
    link.addEventListener('load', () => resolve(link), { once: true })
    link.addEventListener('error', () => {
      link.remove()
      reject(new Error('The converted GUI image stylesheet could not be loaded.'))
    }, { once: true })
  })
  document.head.append(link)
  return link.ready
}

type GuiAssetLink = HTMLLinkElement & { ready?: Promise<HTMLLinkElement> }
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
