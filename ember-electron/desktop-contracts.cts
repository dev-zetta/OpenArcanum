import type { ListenHostOptions, LocalServerState, LocalSessionDescriptor } from './local-server.cjs'
import type { ProfileRequest, ProfileResponse, ProfilerSnapshot } from '@openarcanum/agate/microprofiler'
import type { ProfileExportReply } from './microprofiler.cjs'
import type { VideoProfileRecordingManifest, VideoProfileStatus } from './video-profiler-recorder.cjs'
import type {
  AssetDirectoryListing,
  ClientScriptInitReply,
  ClientScriptRunReply,
  DataStatus,
} from '@openarcanum/agate/host-services'

/** Resolved configuration from config/project.js, shared with the renderer. */
export interface ProjectConfig {
  dataPath: string
  scriptsPath: string
  appProtocol: string
  client: { serverURL: string }
  server: { listenPort: number }
  moduleId?:
    | 'inventory-workshop'
    | 'perception-workshop'
    | 'combat-workshop'
    | 'travel-workshop'
    | 'creation-workshop'
    | 'economy-workshop'
    | 'potion-expedition'
  authoredGui?: boolean
  developmentMap?: string
  moduleManifestPath?: string
  checkpointPath?: string
  scriptManifestPath?: string
}

export interface QUnitTestCounts {
  passed: number
  failed: number
  skipped: number
  todo: number
  total: number
}

export interface QUnitFailureRecord {
  test: string | null
  module: string | null
  message: string
  actual: string
  expected: string
  source: string | null
}

export interface QUnitDoneReport {
  qunit: {
    passed: number
    failed: number
    total: number
    runtime: number
    testCounts: QUnitTestCounts | null
    failures: QUnitFailureRecord[]
  }
  hasAGate: boolean
  title: string
  location: string
}

export interface DesktopAssetBridge {
  readonly direct?: boolean
  readonly initialize: () => Promise<void>
  readonly readFile: (paths: string | readonly string[]) => Promise<Uint8Array | null>
  readonly readFiles?: (paths: readonly string[]) => Promise<readonly (Uint8Array | null)[]>
  readonly exists: (path: string) => Promise<boolean>
  readonly listEntries: (dir: string) => Promise<AssetDirectoryListing>
}

export interface DesktopClientScriptBridge {
  readonly initSession: (epoch: number) => ClientScriptInitReply
  readonly dispatch: (epoch: number, event: Record<string, unknown>) => ClientScriptRunReply
  readonly dispose: () => void
}

export interface DesktopBootstrapPayload {
  readonly config: ProjectConfig
  readonly uiTest: boolean
  readonly smoke: boolean
}

export interface DesktopRendererRuntimeInfo {
  readonly pid: number | null
}

export interface DesktopDisplayResolution {
  readonly width: number
  readonly height: number
  readonly label: string
}

export interface DesktopDisplayState {
  readonly currentWidth: number
  readonly currentHeight: number
  readonly fullscreen: boolean
  readonly nativeWidth: number
  readonly nativeHeight: number
  readonly scaleFactor: number
  readonly resolutions: readonly DesktopDisplayResolution[]
}

export interface DesktopDisplaySettingsRequest {
  readonly width?: number
  readonly height?: number
  readonly fullscreen?: boolean
}

export interface DesktopBridge {
  readonly config: ProjectConfig
  readonly compatibilityMode: false
  readonly getDataStatus: () => DataStatus
  readonly getRendererRuntime: () => Promise<DesktopRendererRuntimeInfo>
  readonly assets: DesktopAssetBridge
  readonly clientScripts: DesktopClientScriptBridge
  readonly reportUiTestsDone?: (report: QUnitDoneReport) => void
  readonly startLocalServer: (requestId: string, hostOptions?: ListenHostOptions) => Promise<LocalSessionDescriptor>
  readonly stopLocalServer: (requestId: string) => Promise<LocalServerState>
  readonly getLocalServerState: () => Promise<LocalServerState>
  readonly createUdpSocket?: (url: string, options?: { readonly auth?: Record<string, unknown>; readonly timeout?: number }) => unknown
  readonly profileLocal?: (request: ProfileRequest) => ProfileResponse
  readonly profileRefreshTiming?: (ms: number) => void
  readonly profileRemote: (target: 'host' | 'authority', request: ProfileRequest) => Promise<ProfileResponse>
  readonly saveProfile: (snapshot: ProfilerSnapshot) => Promise<ProfileExportReply>
  readonly videoProfileControl?: (
    action: 'status' | 'start' | 'stop',
    options?: {
      readonly outDir?: string
      readonly name?: string
      readonly fps?: number
      readonly maxDurationSec?: number
    },
  ) => Promise<
    | VideoProfileStatus
    | {
        ok: true
        sessionId: string
        name: string
        outDir: string
        videoMp4: string
        fps: number
        maxDurationSec: number
      }
    | VideoProfileRecordingManifest
  >
  readonly getDisplayState?: () => Promise<DesktopDisplayState>
  readonly applyDisplaySettings?: (settings: DesktopDisplaySettingsRequest) => Promise<DesktopDisplayState>
  readonly softReload?: () => Promise<{ readonly ok: boolean; readonly reapedServerPid: number | null }>
  readonly platform: NodeJS.Platform
  readonly versions: Readonly<{ electron: string | undefined; node: string }>
}

export type LocalSessionReply = { ok: true; session: LocalSessionDescriptor } | { ok: false; message: string }

export function errorMessage(error: unknown): string {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
}

export function errorStack(error: unknown): string | undefined {
  return error && typeof error === 'object' && 'stack' in error && error.stack ? String(error.stack) : undefined
}
