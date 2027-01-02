// SPDX-License-Identifier: GPL-3.0-or-later
import type { GuiManager } from '../types/widgets'

const MAX_PINNED_SPRITES = 260
const MAX_ICON_LRU = 128
const MAX_CONCURRENT_DECODES = 12

const pinnedImages = new Map<string, HTMLImageElement>()
const iconLruImages = new Map<string, HTMLImageElement>()
const failedUrls = new Set<string>()
const inFlight = new Map<string, Promise<HTMLImageElement | null>>()

let activeDecodes = 0
const decodeQueue: Array<() => void> = []
let idleWarmupCancel: (() => void) | null = null

export interface UiSpriteCacheStats {
  readonly pinnedCount: number
  readonly iconLruCount: number
  readonly inFlightCount: number
  readonly queuedCount: number
  readonly failedCount: number
}

export function getUiSpriteCacheStats(): UiSpriteCacheStats {
  return {
    pinnedCount: pinnedImages.size,
    iconLruCount: iconLruImages.size,
    inFlightCount: inFlight.size,
    queuedCount: decodeQueue.length,
    failedCount: failedUrls.size,
  }
}

function acquireDecodeSlot(): Promise<void> {
  if (activeDecodes < MAX_CONCURRENT_DECODES) {
    activeDecodes++
    return Promise.resolve()
  }
  return new Promise<void>(resolve => {
    decodeQueue.push(() => {
      activeDecodes++
      resolve()
    })
  })
}

function releaseDecodeSlot(): void {
  activeDecodes = Math.max(0, activeDecodes - 1)
  const next = decodeQueue.shift()
  if (next) next()
}

function storeImage(url: string, img: HTMLImageElement, pin: boolean): void {
  if (pin && pinnedImages.size < MAX_PINNED_SPRITES) {
    iconLruImages.delete(url)
    pinnedImages.set(url, img)
    return
  }
  if (pinnedImages.has(url)) return
  if (iconLruImages.has(url)) {
    iconLruImages.delete(url)
  } else if (iconLruImages.size >= MAX_ICON_LRU) {
    const oldest = iconLruImages.keys().next().value
    if (oldest !== undefined) iconLruImages.delete(oldest)
  }
  iconLruImages.set(url, img)
}

export function preloadImageUrl(url: string | null | undefined, pin = true): Promise<HTMLImageElement | null> {
  if (!url || typeof Image === 'undefined') return Promise.resolve(null)
  const hit = pinnedImages.get(url) ?? iconLruImages.get(url)
  if (hit) {
    if (pin && !pinnedImages.has(url) && pinnedImages.size < MAX_PINNED_SPRITES) {
      iconLruImages.delete(url)
      pinnedImages.set(url, hit)
    } else if (!pin && iconLruImages.has(url)) {
      iconLruImages.delete(url)
      iconLruImages.set(url, hit)
    }
    return Promise.resolve(hit)
  }
  if (failedUrls.has(url)) return Promise.resolve(null)
  const pending = inFlight.get(url)
  if (pending) return pending

  const task = (async (): Promise<HTMLImageElement | null> => {
    await acquireDecodeSlot()
    try {
      const existing = pinnedImages.get(url) ?? iconLruImages.get(url)
      if (existing) return existing
      const img = new Image()
      img.decoding = 'async'
      img.crossOrigin = 'anonymous'
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Image load failed'))
        img.src = url
      })
      if (typeof img.decode === 'function') {
        try {
          await img.decode()
        } catch {
          // Already loaded via onload; retain decoded element.
        }
      }
      storeImage(url, img, pin)
      return img
    } catch {
      failedUrls.add(url)
      return null
    } finally {
      inFlight.delete(url)
      releaseDecodeSlot()
    }
  })()

  inFlight.set(url, task)
  return task
}

export function getCachedImageElement(url: string | null | undefined): HTMLImageElement | null {
  if (!url) return null
  return pinnedImages.get(url) ?? iconLruImages.get(url) ?? null
}

const MAIN_MENU_URLS: readonly string[] = [
  'asset://gui/sprites/mainmenuback_wide.png',
  'asset://gui/sprites/optionsmenuback_wide.png',
  'asset://gui/sprites/woodpanelback_wide.png',
  'asset://gui/sprites/mainmenuback.png',
  'asset://gui/sprites/optionsmenuback.png',
  'asset://gui/sprites/createcharacterbase.png',
  'asset://gui/sprites/pregencharacterbase.png',
  'asset://gui/sprites/charracebase.png',
  'asset://gui/sprites/charcreatetopbar.png',
  'asset://gui/sprites/charcreatebottombar.png',
  'asset://gui/sprites/backbut.png',
  'asset://gui/sprites/nextbut.png',
  'asset://gui/sprites/lilcancel.png',
  'asset://gui/sprites/mpoptionsbackground.png',
  'asset://gui/sprites/mpcreatechatroombackground.png',
  'asset://gui/sprites/mplyplaquea.png',
  'asset://gui/sprites/mplyplaqueb.png',
  'asset://gui/sprites/mupbut.png',
  'asset://gui/sprites/mdnbut.png',
  'asset://gui/sprites/mprefreshbutton.png',
  'asset://gui/sprites/hktshon.png',
  'asset://gui/sprites/hktshoff.png',
  'asset://gui/sprites/optionmultichoice.png',
  'asset://gui/sprites/sldrbuttlarrow.png',
  'asset://gui/sprites/sldrbuttrarrow.png',
  'asset://gui/sprites/biggrnl.png',
  'asset://gui/sprites/biggrnr.png',
  'asset://gui/sprites/saveloadpclens.png',
  'asset://gui/sprites/racedwarficon.png',
  'asset://gui/sprites/raceelficon.png',
  'asset://gui/sprites/racegnomeicon.png',
  'asset://gui/sprites/racehalflingicon.png',
  'asset://gui/sprites/racehelficon.png',
  'asset://gui/sprites/racehogreicon.png',
  'asset://gui/sprites/racehorcicon.png',
  'asset://gui/sprites/racehumanicon.png',
  'asset://gui/portraits/hum1.png',
  'asset://gui/portraits/hum1_b.png',
  'asset://gui/portraits/hum2.png',
  'asset://gui/portraits/hum2_b.png',
  'asset://gui/portraits/huf1.png',
  'asset://gui/portraits/huf1_b.png',
  'asset://gui/portraits/elf1.png',
  'asset://gui/portraits/elf1_b.png',
  'asset://gui/portraits/elm1.png',
  'asset://gui/portraits/elm1_b.png',
  'asset://gui/portraits/dwm1.png',
  'asset://gui/portraits/dwm1_b.png',
  'asset://gui/portraits/gnm1.png',
  'asset://gui/portraits/gnm1_b.png',
  'asset://gui/portraits/ham1.png',
  'asset://gui/portraits/ham1_b.png',
  'asset://gui/portraits/hom1.png',
  'asset://gui/portraits/hom1_b.png',
  'asset://gui/portraits/hgm1.png',
  'asset://gui/portraits/hgm1_b.png',
]

export function preloadLauncherUiSprites(): void {
  for (const url of MAIN_MENU_URLS) {
    void preloadImageUrl(url, true)
  }
}

const CRITICAL_HUD_AND_MODAL_KEYS: readonly string[] = [
  // Top & Bottom HUD bars + gauges + sockets
  'inttop',
  'intbotom',
  'meshealthbar',
  'mesfatiguebar',
  'clktimestrip',
  'apbar',
  'splslt1',
  'splslt2',
  'splslt3',
  'splslt4',
  'splslt5',
  'spplugged1',
  'spplugged2',
  'spplugged3',
  'spplugged4',
  'spplugged5',
  'charbut',
  'invbut',
  'logbut',
  'mapbut',
  'fatebutt',
  'sleepbut',
  'skillbut',
  'spellbut',
  'schembut',
  'combatbut',
  'calledshotbut',
  // Window chrome & porthole bezels
  'charcreatetopbar',
  'lilcancel',
  'charpcc',
  'lnspapr',
  'lnsloot',
  'lnsbart',
  'schmpclens',
  'pcwincvr',
  'optionspclens',
  'saveloadpclens',
  // All 14 Modal Window backdrops
  'charmaint',
  'charspells',
  'techwindow',
  'skillswindow',
  'pdoll',
  'inventor',
  'loot',
  'barter',
  'bookmain',
  'bookside',
  'schematicbase',
  'mapmain',
  'writensidebar',
  'bookbackground',
  'notebackground',
  'newsbackground',
  'telebackground',
  'saveloadbackground',
  'saveshotcover',
  'optionsmenuback',
  'fatebase',
  'rest',
  'worldmap',
  'worldmapwhole',
  'follwercomandmenu',
  // Drums, tabs, gauges, buttons & cursors
  'dialogpanel',
  'skillro',
  'spellro',
  'combinerot',
  'alignindicator',
  'mtapt',
  'sklgauge',
  'sklplus',
  'sklminus',
  'charplus',
  'charminus',
  'totalattack',
  'totaldefens',
  'takeallbutt',
  'identifybut',
  'dropbut',
  'autoarrange',
  'cvrgauntlet',
  'cvrhelmet',
  'cvrring1',
  'cvrring2',
  'cvrmedalion',
  'cvrweapon',
  'cvrarmor',
  'cvrshield',
  'cvrboot',
  'invenlilbutt',
  'useboxoff',
  'useboxon',
  'dropoff',
  'dropon',
  'containericon',
  'tabnote',
  'tabnoteup',
  'tabquest',
  'tabquestup',
  'tabrep',
  'tabrepup',
  'tabrumor',
  'tabrumorup',
  'tabkills',
  'tabkillsup',
  'tabinj',
  'tabinjup',
  'tabkeys',
  'tabkeysup',
  'anatomicaltab',
  'anatomicalup',
  'chemistrytab',
  'chemistryup',
  'electrictab',
  'electricup',
  'explosivestab',
  'explosivesup',
  'gunsmithtab',
  'gunsmithup',
  'mechanicaltab',
  'mechanicalup',
  'smithingtab',
  'smithingup',
  'theraputicstab',
  'theraputicsup',
  'pageturnl',
  'pageturnr',
  'schmlarrow',
  'schmrarrow',
  'wrtnbooklarro',
  'wrtnbookrarro',
  'bookmarkbutt',
  'compassn',
  'maptravelbut',
  'mapzoombut',
  // Standard Troika bitmap font strips
  'rollerfont',
  'morph15font',
  'cloister18font',
  'latinxcn30font',
  'casablancaantique30font',
  'arialb12font',
  'arial10font',
]

export async function preloadAllInterfaceSprites(mgr: GuiManager | null | undefined): Promise<void> {
  if (!mgr || typeof mgr.getSprite !== 'function' || typeof Image === 'undefined') return
  if (typeof globalThis !== 'undefined') {
    ;(globalThis as Record<string, unknown>).__oaGetUiSpriteCacheStats = getUiSpriteCacheStats
  }

  // Tier 1: Critical HUD, Modal backdrops, tabs, buttons, bezels & font strips
  const criticalUrls: string[] = []
  const seen = new Set<string>()
  for (const key of CRITICAL_HUD_AND_MODAL_KEYS) {
    const url = mgr.getSprite(key)?.url
    if (url && !seen.has(url)) {
      seen.add(url)
      criticalUrls.push(url)
    }
  }
  const desktopAssets = (
    globalThis as {
      openArcanumDesktop?: { assets?: { exists?: (relPath: string) => Promise<boolean> } }
    }
  ).openArcanumDesktop?.assets
  for (const key of [
    'saveloadbackground',
    'saveshotcover',
    'optionsmenuback',
    'follwercomandmenu',
    'worldmap',
    'worldmapwhole',
  ]) {
    const spriteUrl = mgr.getSprite(key)?.url
    const resolvedUrl =
      spriteUrl ??
      (desktopAssets?.exists && (await desktopAssets.exists(`gui/sprites/${key}.png`))
        ? `asset://gui/sprites/${key}.png`
        : null)
    if (resolvedUrl && !seen.has(resolvedUrl)) {
      seen.add(resolvedUrl)
      criticalUrls.push(resolvedUrl)
    }
  }

  await Promise.all(criticalUrls.map(url => preloadImageUrl(url, true)))

  // Cancel any prior idle warmup; avoid bulk-decoding hundreds of unused sprites
  // that can saturate Chromium/Skia's GPU ImageDecodeCache on WebGPU/Vulkan.
  if (idleWarmupCancel) {
    idleWarmupCancel()
    idleWarmupCancel = null
  }
}

export function preloadDynamicIconUrls(urls: Iterable<string | null | undefined>): void {
  for (const url of urls) {
    if (url) void preloadImageUrl(url, false)
  }
}

/** Releases all cached DOM image decodes and cancels pending warmups on soft reload. */
export function clearUiSpriteCache(): void {
  if (idleWarmupCancel) {
    idleWarmupCancel()
    idleWarmupCancel = null
  }
  pinnedImages.clear()
  iconLruImages.clear()
  inFlight.clear()
  failedUrls.clear()
}
