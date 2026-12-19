import config from 'open-arcanum/config/environment'
import AGateBrowser, { rendererProfile } from '@openarcanum/agate/browser'
import { evaluateDataStatus, unavailableDataStatus } from '../../@openarcanum/agate/src/shared/DataStatus'
import type { AGateRuntime, DesktopBridge, RuntimeConfig, DataStatus, DesktopRequire } from '../types/runtime'

export { rendererProfile }
if (typeof globalThis !== 'undefined') {
  ;(globalThis as Record<string, unknown>).__oaRendererProfile = rendererProfile
}

let testDesktopBridge: DesktopBridge | null | undefined

export function getDesktopBridge(): DesktopBridge | undefined {
  if (testDesktopBridge !== undefined) return testDesktopBridge ?? undefined
  return globalThis.openArcanumDesktop
}

export function setDesktopBridgeForTesting(bridge: DesktopBridge | null | undefined): void {
  testDesktopBridge = bridge
}

export function createBrowserAGate(configuration: RuntimeConfig = getRuntimeConfig()): AGateRuntime {
  const BrowserConstructor = AGateBrowser as unknown as new (cfg: RuntimeConfig) => AGateRuntime
  return new BrowserConstructor(configuration)
}

export function getRuntimeConfig(): RuntimeConfig {
  return getDesktopBridge()?.config || config.AGate || {}
}

export function getAGate(): AGateRuntime | null {
  if (globalThis.AGate) return globalThis.AGate
  if (typeof globalThis.requireNode === 'function') {
    const module = globalThis.requireNode('@openarcanum/agate')
    const AGate = 'default' in module ? module.default : module
    globalThis.AGate = new AGate(getRuntimeConfig())
    return globalThis.AGate
  }
  if (!getDesktopBridge()) return null
  globalThis.AGate = createBrowserAGate(getRuntimeConfig())
  return globalThis.AGate
}

// Components resolve utilities when used, after the desktop bridge is available.
export const utils = new Proxy<AGateRuntime['Utils']>({} as AGateRuntime['Utils'], {
  get(_target, property) {
    const runtime = getAGate()
    if (!runtime) throw new Error('AGate requires the OpenArcanum desktop runtime.')
    const value = runtime.Utils[property]
    return typeof value === 'function' ? value.bind(runtime.Utils) : value
  },
})

export function getDataStatus(
  configuration: RuntimeConfig = getRuntimeConfig(),
  requireNode?: DesktopRequire | null,
): DataStatus {
  const explicitRequire = arguments.length >= 2 ? requireNode : globalThis.requireNode
  if (typeof explicitRequire === 'function') {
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
    const fs = explicitRequire('node:fs')
    const path = explicitRequire('node:path')
    return evaluateDataStatus(configuration, fs, path)
  }
  const desktop = getDesktopBridge()
  if (arguments.length === 0 && typeof desktop?.getDataStatus === 'function') {
    return desktop.getDataStatus()
  }
  return unavailableDataStatus(configuration)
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
    link.addEventListener(
      'error',
      () => {
        link.remove()
        reject(new Error('The converted GUI image stylesheet could not be loaded.'))
      },
      { once: true },
    )
  })
  document.head.append(link)
  return link.ready
}

type GuiAssetLink = HTMLLinkElement & { ready?: Promise<HTMLLinkElement> }
