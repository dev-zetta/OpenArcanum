// SPDX-License-Identifier: GPL-3.0-or-later
import { contextBridge, ipcRenderer } from 'electron'
import {
  MainAssetHost,
  createUdpAuthoritySocket,
  type ActiveModDescriptor,
  type AssetDirectoryListing,
  type ClientScriptInitReply,
  type ClientScriptRunReply,
  type CreateModWorkspaceOptions,
  type DataStatus,
  type EditorCatalogCategory,
  type EditorCatalogEntry,
  type EditorCreateMapOptions,
  type EditorCreateMapResult,
  type EditorDeleteResult,
  type EditorExportOamodResult,
  type EditorWriteJsonResult,
  type ExportModPackageResult,
  type ImportAudioOptions,
  type ImportAudioResult,
  type ImportPortraitOptions,
  type ImportPortraitResult,
  type ImportSpriteAtlasOptions,
  type ImportSpriteAtlasResult,
  type ModGitFileDiffReport,
  type ModGitLogReport,
  type ModGitStatusReport,
  type ModLoadOrderDocument,
  type ModOverlaySpec,
  type NetworkImpairmentConfig,
  type NetworkImpairmentPresetName,
  type StudioAuthorityReply,
  type StudioAuthorityRequest,
} from '@openarcanum/agate/host-services'
import type {
  DesktopBootstrapPayload,
  DesktopBridge,
  DesktopRendererRuntimeInfo,
  LocalSessionReply,
  QUnitDoneReport,
} from './desktop-contracts.cjs'
import type { ListenHostOptions, LocalServerState } from './local-server.cjs'
import type { ProfileRequest, ProfileResponse, ProfilerSnapshot } from '@openarcanum/agate/microprofiler'
import type { ProfileExportReply } from './microprofiler.cjs'

// Direct desktop preload (nodeIntegration: true, contextIsolation: false):
// provides zero-IPC multi-worker .oamod asset reads and native dgram UDP sockets.
function formatMessage(error: unknown): string {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
}

function formatStack(error: unknown): string | undefined {
  return error && typeof error === 'object' && 'stack' in error && error.stack ? String(error.stack) : undefined
}

const bootstrap = ipcRenderer.sendSync('openarcanum:desktop-bootstrap') as DesktopBootstrapPayload | null
if (!bootstrap || typeof bootstrap !== 'object' || !bootstrap.config) {
  throw new Error('OpenArcanum desktop bootstrap was refused by the main process')
}

let uiTestsReported = false

const directAssetHost = new MainAssetHost(bootstrap.config.dataPath)
window.addEventListener('beforeunload', () => {
  directAssetHost.dispose()
})

const assets = Object.freeze({
  direct: true as const,
  initialize: () => directAssetHost.initialize(),
  readFile: (paths: string | readonly string[]) => directAssetHost.readFile(paths),
  readFiles: (paths: readonly string[]) => directAssetHost.readFiles(paths),
  loadSectorFlatBufferBytes: async (sectorPath: string) =>
    (await directAssetHost.loadCachedSectorFlatBuffer(sectorPath))?.rawBytes ?? null,
  exists: (target: string) => directAssetHost.exists(target),
  listEntries: (dir: string) => directAssetHost.listEntries(dir),
})

const clientScripts = Object.freeze({
  initSession: (epoch: number) =>
    ipcRenderer.sendSync('openarcanum:client-script-init', epoch) as ClientScriptInitReply,
  dispatch: (epoch: number, event: Record<string, unknown>) =>
    ipcRenderer.sendSync('openarcanum:client-script-run', epoch, event) as ClientScriptRunReply,
  dispose: () => {
    ipcRenderer.sendSync('openarcanum:client-script-dispose')
  },
})

const syncDirectOverlays = async (): Promise<void> => {
  try {
    const overlays = (await ipcRenderer.invoke('openarcanum:mod-workspace-overlays')) as readonly ModOverlaySpec[]
    await directAssetHost.setModOverlays(overlays)
  } catch {
    directAssetHost.invalidateLooseCache()
  }
}
void syncDirectOverlays()

const editor = Object.freeze({
  readJson<T = unknown>(relPath: string): Promise<T | null> {
    return ipcRenderer.invoke('openarcanum:editor-read-json', relPath) as Promise<T | null>
  },
  readMergedSparseDomain(domain: string): Promise<Record<string, Record<string, unknown>>> {
    return ipcRenderer.invoke('openarcanum:editor-read-merged-sparse', domain) as Promise<
      Record<string, Record<string, unknown>>
    >
  },
  writeJson: async (relPath: string, data: unknown) => {
    const res = (await ipcRenderer.invoke('openarcanum:editor-write-json', relPath, data)) as EditorWriteJsonResult
    directAssetHost.invalidateLooseCache()
    return res
  },
  readText: (relPath: string) => ipcRenderer.invoke('openarcanum:editor-read-text', relPath) as Promise<string | null>,
  writeText: async (relPath: string, content: string) => {
    const res = (await ipcRenderer.invoke('openarcanum:editor-write-text', relPath, content)) as EditorWriteJsonResult
    directAssetHost.invalidateLooseCache()
    return res
  },
  deleteFile: async (relPath: string, recordTombstone = false) => {
    const res = (await ipcRenderer.invoke(
      'openarcanum:editor-delete-file',
      relPath,
      recordTombstone,
    )) as EditorDeleteResult
    directAssetHost.invalidateLooseCache()
    return res
  },
  listMaps: () => ipcRenderer.invoke('openarcanum:editor-list-maps') as Promise<readonly string[]>,
  createMap: async (options: EditorCreateMapOptions) => {
    const res = (await ipcRenderer.invoke('openarcanum:editor-create-map', options)) as EditorCreateMapResult
    directAssetHost.invalidateLooseCache()
    return res
  },
  listCatalog: (category: EditorCatalogCategory, query?: string, limit?: number) =>
    ipcRenderer.invoke('openarcanum:editor-list-catalog', category, query, limit) as Promise<
      readonly EditorCatalogEntry[]
    >,
  exportOamod: (outFileName: string, options?: { readonly compression?: 'store' | 'deflate' | 'zstd' }) =>
    ipcRenderer.invoke('openarcanum:editor-export-oamod', outFileName, options) as Promise<EditorExportOamodResult>,
  studioAuthority: (request: StudioAuthorityRequest) =>
    ipcRenderer.invoke('openarcanum:studio-authority', request) as Promise<StudioAuthorityReply>,
  modWorkspaces: Object.freeze({
    ensureWritable: async () => {
      const mod = (await ipcRenderer.invoke('openarcanum:mod-workspace-ensure')) as ActiveModDescriptor
      await syncDirectOverlays()
      return mod
    },
    list: () => ipcRenderer.invoke('openarcanum:mod-workspace-list') as Promise<readonly ActiveModDescriptor[]>,
    getOverlays: () => ipcRenderer.invoke('openarcanum:mod-workspace-overlays') as Promise<readonly ModOverlaySpec[]>,
    create: async (options: CreateModWorkspaceOptions) => {
      const mod = (await ipcRenderer.invoke('openarcanum:mod-workspace-create', options)) as ActiveModDescriptor
      await syncDirectOverlays()
      return mod
    },
    setActive: async (modId: string | null) => {
      const doc = (await ipcRenderer.invoke('openarcanum:mod-workspace-set-active', modId)) as ModLoadOrderDocument
      await syncDirectOverlays()
      return doc
    },
    setEnabled: async (modId: string, enabled: boolean) => {
      const list = (await ipcRenderer.invoke(
        'openarcanum:mod-workspace-set-enabled',
        modId,
        enabled,
      )) as readonly ActiveModDescriptor[]
      await syncDirectOverlays()
      return list
    },
    reorder: async (orderedIds: readonly string[]) => {
      const list = (await ipcRenderer.invoke(
        'openarcanum:mod-workspace-reorder',
        orderedIds,
      )) as readonly ActiveModDescriptor[]
      await syncDirectOverlays()
      return list
    },
    exportPackage: (modId: string, outPath?: string) =>
      ipcRenderer.invoke('openarcanum:mod-package-export', modId, outPath) as Promise<ExportModPackageResult>,
    importPackage: async (archivePath: string, unpackToWorkspace = false) => {
      const mod = (await ipcRenderer.invoke(
        'openarcanum:mod-package-import',
        archivePath,
        unpackToWorkspace,
      )) as ActiveModDescriptor
      await syncDirectOverlays()
      return mod
    },
    delete: async (modId: string) => {
      const list = (await ipcRenderer.invoke(
        'openarcanum:mod-workspace-delete',
        modId,
      )) as readonly ActiveModDescriptor[]
      await syncDirectOverlays()
      return list
    },
    pickOamodFile: () =>
      ipcRenderer.invoke('openarcanum:mod-pick-oamod-file') as Promise<{
        readonly canceled: boolean
        readonly filePath: string | null
      }>,
    openModsFolder: () =>
      ipcRenderer.invoke('openarcanum:mod-open-folder') as Promise<{
        readonly ok: boolean
        readonly path: string
        readonly error?: string
      }>,
  }),
  modGit: Object.freeze({
    status: (modId?: string) => ipcRenderer.invoke('openarcanum:mod-git-status', modId) as Promise<ModGitStatusReport>,
    diff: (filepath: string, modId?: string) =>
      ipcRenderer.invoke('openarcanum:mod-git-diff', filepath, modId) as Promise<ModGitFileDiffReport>,
    commit: (message: string, authorName?: string, modId?: string) =>
      ipcRenderer.invoke('openarcanum:mod-git-commit', message, authorName, modId) as Promise<{ readonly oid: string }>,
    log: (depth?: number, modId?: string) =>
      ipcRenderer.invoke('openarcanum:mod-git-log', depth, modId) as Promise<ModGitLogReport>,
    createBranch: (branch: string, checkout = true, modId?: string) =>
      ipcRenderer.invoke('openarcanum:mod-git-branch-create', branch, checkout, modId) as Promise<{
        readonly ok: boolean
      }>,
    switchBranch: async (branch: string, modId?: string) => {
      const res = (await ipcRenderer.invoke('openarcanum:mod-git-branch-switch', branch, modId)) as {
        readonly ok: boolean
      }
      directAssetHost.invalidateLooseCache()
      return res
    },
    createTag: (tag: string, modId?: string) =>
      ipcRenderer.invoke('openarcanum:mod-git-tag-create', tag, modId) as Promise<{ readonly ok: boolean }>,
    restoreFile: async (filepath: string, ref?: string, modId?: string) => {
      const res = (await ipcRenderer.invoke('openarcanum:mod-git-restore-file', filepath, ref, modId)) as {
        readonly ok: boolean
      }
      directAssetHost.invalidateLooseCache()
      return res
    },
    checkoutCommit: async (oid: string, modId?: string) => {
      const res = (await ipcRenderer.invoke('openarcanum:mod-git-checkout', oid, modId)) as { readonly ok: boolean }
      directAssetHost.invalidateLooseCache()
      return res
    },
  }),
  modAssets: Object.freeze({
    importSpriteAtlas: async (options: ImportSpriteAtlasOptions) => {
      const res = (await ipcRenderer.invoke('openarcanum:mod-asset-sprite', options)) as ImportSpriteAtlasResult
      directAssetHost.invalidateLooseCache()
      return res
    },
    importPortrait: async (options: ImportPortraitOptions) => {
      const res = (await ipcRenderer.invoke('openarcanum:mod-asset-portrait', options)) as ImportPortraitResult
      directAssetHost.invalidateLooseCache()
      return res
    },
    importAudio: async (options: ImportAudioOptions) => {
      const res = (await ipcRenderer.invoke('openarcanum:mod-asset-audio', options)) as ImportAudioResult
      directAssetHost.invalidateLooseCache()
      return res
    },
  }),
})

const bridge: DesktopBridge = Object.freeze({
  config: Object.freeze({
    ...bootstrap.config,
    client: Object.freeze({ ...bootstrap.config.client }),
    server: Object.freeze({ ...bootstrap.config.server }),
  }),
  compatibilityMode: false as const,
  legacyFloorSprites: Boolean(bootstrap.legacyFloorSprites),
  getDataStatus: () => ipcRenderer.sendSync('openarcanum:data-status') as DataStatus,
  getRendererRuntime: () => ipcRenderer.invoke('openarcanum:renderer-runtime') as Promise<DesktopRendererRuntimeInfo>,
  assets,
  editor,
  clientScripts,
  ...(bootstrap.uiTest
    ? {
        reportUiTestsDone: (report: QUnitDoneReport) => {
          if (uiTestsReported) return
          uiTestsReported = true
          ipcRenderer.send('openarcanum:ui-tests-done', report)
        },
      }
    : {}),
  startLocalServer: async (requestId: string, hostOptions?: ListenHostOptions) => {
    const result = (await ipcRenderer.invoke(
      'openarcanum:local-server-start',
      requestId,
      hostOptions,
    )) as LocalSessionReply
    if (!result.ok) throw new Error(result.message)
    return result.session
  },
  stopLocalServer: (requestId: string) =>
    ipcRenderer.invoke('openarcanum:local-server-stop', requestId) as Promise<LocalServerState>,
  getLocalServerState: () => ipcRenderer.invoke('openarcanum:local-server-state') as Promise<LocalServerState>,
  createUdpSocket: (
    url: string,
    options?: {
      readonly auth?: Record<string, unknown>
      readonly timeout?: number
      readonly impairment?: NetworkImpairmentConfig | NetworkImpairmentPresetName | null
    },
  ) => createUdpAuthoritySocket(url, options),
  profileRemote: (target: 'host' | 'authority', request: ProfileRequest) =>
    ipcRenderer.invoke('openarcanum:microprofiler-control', target, request) as Promise<ProfileResponse>,
  saveProfile: (snapshot: ProfilerSnapshot) =>
    ipcRenderer.invoke('openarcanum:microprofiler-save', snapshot) as Promise<ProfileExportReply>,
  videoProfileControl: (
    action: 'status' | 'start' | 'stop',
    options?: {
      readonly outDir?: string
      readonly name?: string
      readonly fps?: number
      readonly maxDurationSec?: number
    },
  ) => ipcRenderer.invoke('openarcanum:video-profile-control', action, options),
  getDisplayState: () => ipcRenderer.invoke('openarcanum:display-get-state'),
  applyDisplaySettings: (settings: {
    readonly width?: number
    readonly height?: number
    readonly fullscreen?: boolean
  }) => ipcRenderer.invoke('openarcanum:display-apply', settings),
  softReload: async () => {
    try {
      directAssetHost.dispose()
    } catch {
      /* ignore */
    }
    return (await ipcRenderer.invoke('openarcanum:soft-reload')) as {
      readonly ok: boolean
      readonly reapedServerPid: number | null
    }
  },
  platform: process.platform,
  versions: Object.freeze({ electron: process.versions.electron, node: process.versions.node }),
})

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('openArcanumDesktop', bridge)
} else {
  ;(globalThis as unknown as { openArcanumDesktop: DesktopBridge }).openArcanumDesktop = bridge
}

function reportError(kind: string, value: unknown): void {
  ipcRenderer.send('openarcanum:renderer-error', {
    kind,
    message: formatMessage(value),
    stack: formatStack(value) || null,
  })
}

window.addEventListener('error', event => {
  if (event.error || event.message) reportError('error', event.error || event.message)
})
window.addEventListener('unhandledrejection', event => reportError('unhandledrejection', event.reason))

if (bootstrap.smoke && !bootstrap.uiTest) {
  window.addEventListener(
    'DOMContentLoaded',
    () => {
      const timer = setInterval(() => {
        const marker = document.querySelector('[data-app-ready]')
        if (!marker || marker.getAttribute('data-app-ready') === 'false') return
        const assetsMarker = document.querySelector('[data-assets-state]')
        ipcRenderer.send('openarcanum:renderer-ready', {
          marker: marker.getAttribute('data-app-ready'),
          assetsState: assetsMarker ? assetsMarker.getAttribute('data-assets-state') : null,
          emberViewCount: document.querySelectorAll('.ember-view').length,
          hasAGate: false,
          title: document.title,
          location: window.location.href,
        })
        clearInterval(timer)
      }, 100)
    },
    { once: true },
  )
}
