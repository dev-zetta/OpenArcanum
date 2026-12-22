// SPDX-License-Identifier: GPL-3.0-or-later
import { contextBridge, ipcRenderer } from 'electron'
import {
  MainAssetHost,
  createUdpAuthoritySocket,
  type AssetDirectoryListing,
  type ClientScriptInitReply,
  type ClientScriptRunReply,
  type DataStatus,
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

const bridge: DesktopBridge = Object.freeze({
  config: Object.freeze({
    ...bootstrap.config,
    client: Object.freeze({ ...bootstrap.config.client }),
    server: Object.freeze({ ...bootstrap.config.server }),
  }),
  compatibilityMode: false as const,
  getDataStatus: () => ipcRenderer.sendSync('openarcanum:data-status') as DataStatus,
  getRendererRuntime: () => ipcRenderer.invoke('openarcanum:renderer-runtime') as Promise<DesktopRendererRuntimeInfo>,
  assets,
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
  createUdpSocket: (url: string, options?: { readonly auth?: Record<string, unknown>; readonly timeout?: number }) =>
    createUdpAuthoritySocket(url, options),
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
  applyDisplaySettings: (settings: { readonly width?: number; readonly height?: number; readonly fullscreen?: boolean }) =>
    ipcRenderer.invoke('openarcanum:display-apply', settings),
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
