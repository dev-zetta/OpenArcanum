import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { getHeapStatistics } from 'node:v8'
import { createHash } from 'node:crypto'
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  net,
  protocol,
  screen,
  session,
  shell,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type WebContents,
} from 'electron'
import { readProfileRequest } from '@openarcanum/agate/microprofiler'
import {
  ClientScriptHost,
  EditorFileHost,
  evaluateDataStatus,
  MainAssetHost,
  ModAssetImporter,
  ModGitHost,
  ModPackageHost,
  ModWorkspaceHost,
  parseModuleManifest,
  SPARSE_OVERRIDE_DOMAINS,
  type CreateModWorkspaceOptions,
  type EditorCatalogCategory,
  type EditorCreateMapOptions,
  type ImportAudioOptions,
  type ImportPortraitOptions,
  type ImportSpriteAtlasOptions,
  type StudioAuthorityRequest,
} from '@openarcanum/agate/host-services'
import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'
import { HostMicroProfiler, isProfileExport, saveDesktopProfile } from './microprofiler.cjs'
import {
  protocolMimeType,
  resolveProtocolFile,
  resolveProtocolVirtualPath,
  type ProtocolFileOptions,
} from './protocol-files.cjs'
import {
  LocalServerHost,
  validateInitialScriptFlags,
  validateSourceNpcAgendaPolicies,
  sourceNativeCombatOptions,
} from './local-server.cjs'
import { LocalSessionController } from './local-session.cjs'
import {
  prepareSchematicSmokeFixture,
  prepareSoggSmokeFixture,
  allowSchematicSmokeMediaRequest,
  type SchematicSmokeFixture,
  type SoggSmokeFixture,
} from './smoke/source-schematics-options.cjs'
import { errorMessage, errorStack, type ProjectConfig } from './desktop-contracts.cjs'
import { startPlaytestHarness, type PlaytestHarnessHandle } from './playtest-harness.cjs'
import { VideoProfilerRecorder } from './video-profiler-recorder.cjs'

interface ErrorEntry {
  kind: string
  message: string
  stack?: string
}
interface FailedRequest {
  url: string
  status?: number
  message: string
}
interface ConsoleMessage {
  level: number | string
  message: string
  line: number
  source: string
}
interface RendererReport {
  qunit?: { total: number; failed: number; testCounts?: { total: number } | null }
  [detail: string]: unknown
}
interface SmokeResult extends RendererReport {
  ok?: boolean
  error?: string
  cleanupError?: string
}
interface TownmapRequestJournal {
  rows: { url: string; method: string; status: number | null }[]
  overflow: boolean
}
interface SmokeOptions {
  acquireOwnCapture?: () => () => void
  schematicFixture?: SchematicSmokeFixture
  initialSoggFixture?: SoggSmokeFixture
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
  checkpointExercise?: boolean
  screenshotPath?: string
  sourceActorId?: string
  observeAtlasTiming?: boolean
  containerOnly?: boolean
  originalJumpPoints?: boolean
  roofAcceptance?: boolean
  readTownmapRequests?: () => TownmapRequestJournal
}
interface SmokeModule {
  runSourceSchematicsSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runSourcePlayerCombatSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runSourceNativeCombatSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runSourceNpcHealingSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runCreationSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runOriginalTravelSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runWallOcclusionSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runOriginalRegionSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runSourceLukanFloatingSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runSourcePcGoldSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runSourcePcApproachSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runSourcePcMotionSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runOriginalSoggSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runTravelSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runRelocationSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runCombatSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runEquipmentSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runArtTrailerSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runMonsterArtSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runCritterArtSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runPaletteSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runArtSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runOriginalAiSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runNpcDoorsSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runPerceptionSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runFollowSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runAiSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runEconomySmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runScriptSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runGameSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runTownmapSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runWorkshopSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runDoorSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runCheckpointSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runContainerSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runPauseSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runRc1HudSmoke?: (contents: WebContents, options: SmokeOptions) => Promise<SmokeResult>
  runLocalSessionSmoke?: (contents: WebContents) => Promise<SmokeResult>
}

// Diagnostic harnesses intentionally stay executable CommonJS and consume only
// WebContents plus these small options; gameplay remains in the typed engine.
function smokeModule(name: string): SmokeModule {
  return require(path.join(projectRoot, 'ember-electron', `${name}-smoke.cts`)) as SmokeModule
}

const projectRoot = path.resolve(__dirname, '..')
const projectConfig = require(path.join(projectRoot, 'config', 'project.js')) as () => ProjectConfig
const config = projectConfig()
const uiRoot = path.join(projectRoot, 'dist')
const appUrl = 'serve://app/'
const smoke = process.argv.includes('--smoke')
const uiTest = process.argv.includes('--ui-test')
// The current suite has 175 application cases plus Ember's onerror validation.
// Missing test discovery must fail even when QUnit's own validation passes.
const minimumUiTestCount = 176
const sourceSchematicsSmoke = process.argv.includes('--smoke-source-schematics')
const sourceNpcHealingSmoke = process.argv.includes('--smoke-source-npc-healing')
const sourcePlayerCombatSmoke = process.argv.includes('--smoke-source-player-combat')
const sourceNativeCombatSmoke = process.argv.includes('--smoke-source-native-combat') || sourcePlayerCombatSmoke
const sourceLukanFloatingSmoke = process.argv.includes('--smoke-source-lukan-floating')
if (sourceLukanFloatingSmoke && !process.argv.includes('--smoke-source-pc-walk'))
  throw new Error('Lukan floating smoke requires --smoke-source-pc-walk')
const sourcePcGoldSmoke = process.argv.includes('--smoke-source-pc-gold')
const sourcePcCheckpointSmoke = process.argv.includes('--smoke-source-pc-checkpoint')
const sourcePcApproachSmoke = process.argv.includes('--smoke-source-pc-approach') || sourcePcCheckpointSmoke
const sourcePcWalkSmoke = process.argv.includes('--smoke-source-pc-walk') || sourcePcApproachSmoke || sourcePcGoldSmoke
const rc1HudSmoke = process.argv.includes('--smoke-rc1-hud')
const gameSmoke =
  rc1HudSmoke ||
  sourceSchematicsSmoke ||
  process.argv.includes('--smoke-game') ||
  sourcePcWalkSmoke ||
  sourceNpcHealingSmoke ||
  sourceNativeCombatSmoke
const economySmoke = gameSmoke && process.argv.includes('--smoke-economy')
const scriptSmoke = gameSmoke && process.argv.includes('--smoke-scripts')
const aiSmoke = gameSmoke && process.argv.includes('--smoke-ai')
const originalAiSmoke = gameSmoke && process.argv.includes('--smoke-original-ai')
const originalTravelSmoke = gameSmoke && process.argv.includes('--smoke-original-travel')
const roofOcclusionSmoke = gameSmoke && process.argv.includes('--smoke-roof-occlusion')
const wallOcclusionSmoke = gameSmoke && (process.argv.includes('--smoke-wall-occlusion') || roofOcclusionSmoke)
const originalRegionSmoke = gameSmoke && process.argv.includes('--smoke-original-region')
const originalSoggSmoke = gameSmoke && process.argv.includes('--smoke-original-sogg')
const artSmoke = gameSmoke && process.argv.includes('--smoke-art')
const paletteSmoke = gameSmoke && process.argv.includes('--smoke-palettes')
const critterArtSmoke = gameSmoke && process.argv.includes('--smoke-critter-art')
const artTrailerSmoke = gameSmoke && process.argv.includes('--smoke-art-trailers')
const creationSmoke =
  gameSmoke && (process.argv.includes('--smoke-creation') || config.moduleId === 'creation-workshop')
const travelSmoke = gameSmoke && (process.argv.includes('--smoke-travel') || config.moduleId === 'travel-workshop')
const originalJumpSmoke = gameSmoke && process.argv.includes('--smoke-original-jumps')
const relocationSmoke = gameSmoke && (process.argv.includes('--smoke-relocations') || originalJumpSmoke)
const combatSmoke = gameSmoke && (process.argv.includes('--smoke-combat') || config.moduleId === 'combat-workshop')
const equipmentSmoke = gameSmoke && process.argv.includes('--smoke-equipment')
const monsterArtSmoke = gameSmoke && process.argv.includes('--smoke-monster-art')
const followSmoke = gameSmoke && process.argv.includes('--smoke-follow')
const npcDoorsSmoke = gameSmoke && process.argv.includes('--smoke-npc-doors')
const perceptionSmoke =
  gameSmoke && (process.argv.includes('--smoke-perception') || config.moduleId === 'perception-workshop')
const automated = smoke || uiTest || gameSmoke
const loadUrl = uiTest ? `${appUrl}tests/index.html` : appUrl
const option = (name: string): string | null => {
  const prefix = `${name}=`
  const argument = process.argv.find(value => value.startsWith(prefix))
  return argument ? argument.slice(prefix.length) : null
}
// The complete native Workshop loop includes serial travel, inventory, quest,
// checkpoint and host-lifecycle checks and takes over two minutes at 30 FPS.
const defaultTimeout = gameSmoke
  ? sourceSchematicsSmoke
    ? 240000
    : sourceNativeCombatSmoke
      ? 180000
      : wallOcclusionSmoke
        ? 240000
        : originalSoggSmoke
          ? 540000
          : originalRegionSmoke
            ? 240000
            : originalTravelSmoke
              ? 180000
              : creationSmoke
                ? 300000
                : travelSmoke
                  ? 240000
                  : artSmoke || paletteSmoke || critterArtSmoke || artTrailerSmoke || monsterArtSmoke
                    ? 60000
                    : originalAiSmoke
                      ? 80000
                      : scriptSmoke ||
                          aiSmoke ||
                          followSmoke ||
                          perceptionSmoke ||
                          npcDoorsSmoke ||
                          equipmentSmoke ||
                          combatSmoke
                        ? 120000
                        : 180000
  : uiTest
    ? 60000
    : 15000
const configuredTimeout = Number(
  option('--game-smoke-timeout') || option('--ui-test-timeout') || option('--smoke-timeout') || defaultTimeout,
)
const smokeTimeout = Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? configuredTimeout : defaultTimeout
const smokeReport = option('--game-smoke-report') || option('--ui-test-report') || option('--smoke-report')
const playtestSession = option('--playtest-session')
let playtestHarness: PlaytestHarnessHandle | null = null
const errors: ErrorEntry[] = []
const messages: ConsoleMessage[] = []
const failedRequests: FailedRequest[] = []
// Activated only around the automated townmap witness. Unlike ResourceTiming,
// this records custom asset protocol attempts independently of its buffer.
let townmapRequestJournal: TownmapRequestJournal | null = null
let mainWindow: BrowserWindow | null = null
let smokeFinished = false
let smokeTimer: ReturnType<typeof setTimeout> | undefined
let smokeSettleTimer: ReturnType<typeof setTimeout> | undefined
let gameSmokeStarted = false
let schematicOwnCapture = false
const schematicCaptureEvents: Record<string, unknown>[] = []
const ownRecordingSmoke = sourceSchematicsSmoke || (originalSoggSmoke && process.argv.includes('--show'))
function captureEvent(row: Record<string, unknown>): void {
  if (ownRecordingSmoke && schematicOwnCapture && schematicCaptureEvents.length < 16) schematicCaptureEvents.push(row)
}
function acquireSchematicOwnCapture(): () => void {
  if (!ownRecordingSmoke || schematicOwnCapture || smokeFinished)
    throw new Error('Own-window capture requires an active native recording smoke')
  schematicOwnCapture = true
  return () => {
    schematicOwnCapture = false
  }
}
let quitting = false
let quitReady = false
// Automated scene checks get their own slot and never replace a user's save.
const checkpointFixture = gameSmoke ? fs.mkdtempSync(path.join(os.tmpdir(), 'openarcanum-checkpoint-smoke-')) : null
// The native H smoke starts through the ordinary UI, then publicly loads this
// exact already-accepted paid image. This option never enables ordinary saves
// or a path supplier, and cannot replace the user's configured checkpoint.
const healingCheckpointSource = option('--healing-checkpoint-source')
if (healingCheckpointSource && !sourceNpcHealingSmoke) throw new Error('Healing checkpoint seed is smoke-only')
if (sourceNpcHealingSmoke) {
  const expectedSource = path.join(
      projectRoot,
      'local-data/test-results/2026-10-26-npc-healing/public-paid-wound-save4-checkpoint.json',
    ),
    expectedData = path.join(projectRoot, 'local-data/workshops/source-npc-healing-attempt1/data')
  if (
    uiTest ||
    smoke ||
    process.argv.includes('--game-lifecycle') ||
    process.argv.some(
      value => value.startsWith('--smoke-') && value !== '--smoke-source-npc-healing' && value !== '--smoke-game',
    ) ||
    sourcePcWalkSmoke ||
    process.argv.includes('--source-pc-walk') ||
    process.argv.includes('--source-npc-agenda') ||
    !process.argv.includes('--show') ||
    config.moduleId ||
    !checkpointFixture ||
    !healingCheckpointSource ||
    path.resolve(healingCheckpointSource) !== expectedSource ||
    config.dataPath !== expectedData ||
    config.developmentMap !== 'Arcanum1-024-fixed' ||
    config.scriptManifestPath !== path.join(expectedData, 'scripts/arcanum/manifest.json')
  )
    throw new Error('Healing smoke requires its genuine standalone Source data and exact Save4 seed')
  const fd = fs.openSync(expectedSource, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    const before = fs.fstatSync(fd)
    if (!before.isFile() || before.size !== 12168058) throw new Error('Healing Save4 seed size differs')
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const n = fs.readSync(fd, bytes, count, bytes.length - count, count)
      if (!n) break
      count += n
    }
    const stamp = (v: fs.Stats) => [v.dev, v.ino, v.size, v.mtimeMs, v.ctimeMs].join(':'),
      after = fs.fstatSync(fd),
      current = fs.lstatSync(expectedSource)
    if (
      count !== before.size ||
      stamp(before) !== stamp(after) ||
      stamp(before) !== stamp(current) ||
      createHash('sha256').update(bytes.subarray(0, count)).digest('hex') !==
        '366a0a6c0454eba28a9738edf505721b195b8074ede7688c58a12b938b66b69d'
    )
      throw new Error('Healing Save4 seed changed')
    fs.writeFileSync(path.join(checkpointFixture, 'checkpoint.json'), bytes.subarray(0, count), {
      flag: 'wx',
      mode: 0o600,
    })
  } finally {
    fs.closeSync(fd)
  }
}
// A private fixture may initialize original global flags for this bounded
// reference check. Ordinary startup never reads this argument or exposes it.
const scriptFlagsFile = scriptSmoke ? option('--script-test-flags') : null
const initialScriptFlags = scriptFlagsFile
  ? (() => {
      const filename = path.resolve(scriptFlagsFile)
      if (fs.statSync(filename).size > 65536) throw new Error('Script smoke flag fixture is too large')
      return validateInitialScriptFlags(JSON.parse(fs.readFileSync(filename, 'utf8')) as unknown)
    })()
  : undefined
const pcMotion =
  process.argv.includes('--source-pc-walk') || sourcePcWalkSmoke
    ? { profile: 'selected-source-pc16086-private-walk-v1' as const }
    : undefined
const sourceNpcAgenda = process.argv.includes('--source-npc-agenda')
  ? validateSourceNpcAgendaPolicies(pcMotion, {
      npcMotion: { profile: 'source-critter-motion-v1' },
      npcRun: { profile: 'source-critter-scripted-movement-v1' },
      npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
    })
  : undefined
const sourceNativeCombat = sourceNativeCombatOptions(process.argv.slice(2), pcMotion)
if (
  sourceNativeCombatSmoke &&
  (!sourceNativeCombat ||
    (sourcePlayerCombatSmoke
      ? sourceNativeCombat.nativeCombatAi || process.argv.includes('--smoke-source-native-combat')
      : !sourceNativeCombat.nativeCombatAi) ||
    sourcePcWalkSmoke ||
    sourceNpcHealingSmoke ||
    sourceNpcAgenda ||
    !process.argv.includes('--show'))
)
  throw new Error(
    'Native combat smoke requires --source-pc-walk and --show; player smoke uses the passive profile, NPC smoke requires its explicit native AI policy',
  )
const schematicPacket = option('--schematics-smoke-packet')
if (schematicPacket && !sourceSchematicsSmoke) throw new Error('Schematic checkpoint packet is smoke-only')
const schematicFixture = sourceSchematicsSmoke
  ? (() => {
      if (
        !schematicPacket ||
        !checkpointFixture ||
        !pcMotion ||
        !sourceNativeCombat ||
        sourceNativeCombat.nativeCombatAi ||
        config.moduleId ||
        uiTest ||
        smoke ||
        sourcePcWalkSmoke ||
        sourceNativeCombatSmoke ||
        sourceNpcHealingSmoke ||
        sourceNpcAgenda ||
        !process.argv.includes('--show') ||
        process.argv.includes('--game-lifecycle') ||
        !config.scriptManifestPath
      )
        throw new Error(
          'Schematic smoke requires its original-data passive Source PC/native combat profile, a private packet and native input',
        )
      return prepareSchematicSmokeFixture(path.resolve(schematicPacket), {
        dataPath: config.dataPath,
        scriptManifestPath: config.scriptManifestPath,
        mapId: config.developmentMap || '',
        checkpointPath: path.join(checkpointFixture, 'checkpoint.json'),
      })
    })()
  : undefined
const soggPacket = option('--sogg-smoke-packet')
if (soggPacket && (!originalSoggSmoke || !process.argv.includes('--sogg-record-main-map')))
  throw new Error('Sogg preparation packet is native main-map recording only')
const initialSoggFixture = soggPacket
  ? (() => {
      if (
        !checkpointFixture ||
        !pcMotion ||
        !sourceNativeCombat ||
        sourceNativeCombat.nativeCombatAi ||
        config.moduleId ||
        uiTest ||
        smoke ||
        sourceSchematicsSmoke ||
        sourcePcWalkSmoke ||
        sourceNativeCombatSmoke ||
        sourceNpcHealingSmoke ||
        sourceNpcAgenda ||
        !process.argv.includes('--show') ||
        process.argv.includes('--game-lifecycle') ||
        !config.scriptManifestPath
      )
        throw new Error('Sogg seed requires the actual current passive Native profile and native recording controls')
      return prepareSoggSmokeFixture(path.resolve(soggPacket), {
        dataPath: config.dataPath,
        scriptManifestPath: config.scriptManifestPath,
        mapId: config.developmentMap || '',
        checkpointPath: path.join(checkpointFixture, 'checkpoint.json'),
      })
    })()
  : undefined
const localServer = new LocalServerHost({
  entryPath: path.join(projectRoot, '@openarcanum/agate/dist/authority.cjs'),
  dataPath: config.dataPath,
  ...(initialScriptFlags ? { initialScriptFlags } : {}),
  ...(pcMotion ? { pcMotion } : {}),
  ...(sourceNpcAgenda ?? {}),
  ...(sourceNativeCombat ?? {}),
  mapId: config.developmentMap || 'Bates Mansion Lev 2',
  ...(config.scriptManifestPath ? { scriptManifestPath: config.scriptManifestPath } : {}),
  ...(checkpointFixture
    ? { checkpointPath: path.join(checkpointFixture, 'checkpoint.json') }
    : config.checkpointPath
      ? { checkpointPath: config.checkpointPath }
      : {}),
})
localServer.on('failure', error => recordError('local-server', error))
const localSessions = new LocalSessionController(localServer)
let assetHost = new MainAssetHost(config.dataPath)
let editorFileHost = new EditorFileHost(config.dataPath, assetHost)
const clientScriptHost = new ClientScriptHost({
  scriptManifestPath: config.scriptManifestPath,
  moduleId: config.moduleId,
})
const hostMicroProfiler = new HostMicroProfiler()
const videoProfilerRecorder = new VideoProfilerRecorder({
  projectRoot,
  getWindow: () => mainWindow,
  hostProfiler: hostMicroProfiler,
  requestAuthorityProfile: request => localServer.requestProfile(request),
})
let profileExportActive = false

app.setName('OpenArcanum')
if (process.argv.includes('--uncapped') || process.env.OPENARCANUM_UNCAPPED === '1' || playtestSession) {
  app.commandLine.appendSwitch('disable-renderer-backgrounding')
  app.commandLine.appendSwitch('disable-background-timer-throttling')
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
}
if (process.argv.includes('--uncapped') || process.env.OPENARCANUM_UNCAPPED === '1') {
  app.commandLine.appendSwitch('disable-frame-rate-limit')
  app.commandLine.appendSwitch('disable-gpu-vsync')
}
if (
  process.platform === 'linux' &&
  !app.commandLine.hasSwitch('enable-unsafe-swiftshader') &&
  app.commandLine.getSwitchValue('use-angle') !== 'swiftshader' &&
  !app.commandLine.hasSwitch('disable-webgpu')
) {
  // Chromium's Wayland Ozone surface factory does not support Vulkan yet;
  // prefer X11/XWayland when DISPLAY is available unless the caller pinned ozone-platform.
  if (process.env.DISPLAY && !app.commandLine.hasSwitch('ozone-platform')) {
    app.commandLine.appendSwitch('ozone-platform', 'x11')
  }
  app.commandLine.appendSwitch('enable-unsafe-webgpu')
  const existingFeatures = app.commandLine
    .getSwitchValue('enable-features')
    .split(',')
    .map(feature => feature.trim())
    .filter(Boolean)
  for (const feature of ['Vulkan', 'VulkanFromANGLE', 'DefaultANGLEVulkan']) {
    if (!existingFeatures.includes(feature)) existingFeatures.push(feature)
  }
  app.commandLine.appendSwitch('enable-features', existingFeatures.join(','))
}
if (automated) {
  const smokeUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'openarcanum-electron-smoke-'))
  app.setPath('userData', smokeUserData)
  process.once('exit', () => {
    try {
      fs.rmSync(smokeUserData, { recursive: true, force: true })
    } catch {}
  })
}
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'serve',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
  {
    scheme: 'asset',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
])

function recordError(kind: string, error: unknown): void {
  hostMicroProfiler.fault()
  const entry: ErrorEntry = { kind, message: errorMessage(error) }
  const stack = errorStack(error)
  if (stack) entry.stack = stack
  errors.push(entry)
  console.error(`[OpenArcanum:${kind}] ${entry.message}`)
}

// Source Walk diagnostics measure this actual Electron process. Kernel env and
// cmdline may omit Chromium's retained JavaScript flags; neither proves V8's cap.
function readSourcePcWalkRuntimeLimits() {
  const read = (file: string, maximum = 65536): string => {
    const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
    try {
      const buffer = Buffer.alloc(maximum + 1)
      let count = 0
      while (count < buffer.length) {
        const size = fs.readSync(fd, buffer, count, buffer.length - count, null)
        if (!size) break
        count += size
      }
      if (count > maximum) throw new Error('Source PC Walk kernel cap observation exceeded its bound')
      return buffer.subarray(0, count).toString('utf8')
    } finally {
      fs.closeSync(fd)
    }
  }
  const limits = read('/proc/self/limits'),
    data = /^Max data size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),
    core = /^Max core file size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),
    stat = read('/proc/self/stat', 4096),
    heap = getHeapStatistics(),
    nodeOptions = process.env.NODE_OPTIONS,
    selected = (values: string[]) =>
      values
        .filter(value =>
          /^(?:--max[-_]old[-_]space[-_]size|--max[-_]semi[-_]space[-_]size|--js-flags)(?:=|$)/.test(value),
        )
        .slice(0, 16)
        .map(value => value.slice(0, 1024))
  return {
    role: 'main',
    pid: process.pid,
    processGroup: Number(
      stat
        .slice(stat.lastIndexOf(')') + 1)
        .trim()
        .split(/\s+/)[2],
    ),
    rendererPid:
      mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()
        ? mainWindow.webContents.getOSProcessId()
        : null,
    heapLimitBytes: heap.heap_size_limit,
    totalHeapBytes: heap.total_heap_size,
    usedHeapBytes: heap.used_heap_size,
    dataSoftBytes: data ? Number(data[1]) : null,
    dataHardBytes: data ? Number(data[2]) : null,
    coreSoftBytes: core ? Number(core[1]) : null,
    coreHardBytes: core ? Number(core[2]) : null,
    nodeOptions: nodeOptions === undefined ? null : nodeOptions.slice(0, 512),
    nodeOptionsTruncated: typeof nodeOptions === 'string' && nodeOptions.length > 512,
    selectedArgv: selected(process.argv),
    selectedExecArgv: selected(process.execArgv),
    jsFlags: app.commandLine.getSwitchValue('js-flags'),
  }
}

async function finishSmoke(renderer: RendererReport | null = null, reason: string | null = null): Promise<void> {
  if (smokeFinished) return
  smokeFinished = true
  schematicOwnCapture = false
  clearTimeout(smokeTimer)
  clearTimeout(smokeSettleTimer)
  let sourcePcWalkRuntimeLimits: ReturnType<typeof readSourcePcWalkRuntimeLimits> | null = null
  if (sourceSchematicsSmoke || sourceNativeCombatSmoke || sourcePcWalkSmoke || sourceNpcHealingSmoke || combatSmoke) {
    try {
      sourcePcWalkRuntimeLimits = readSourcePcWalkRuntimeLimits()
    } catch (error) {
      recordError('source-pc-walk-limits', error)
    }
  }
  try {
    // Disconnect the replica first so an intentional server shutdown is quiet.
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
      let deadline: ReturnType<typeof setTimeout> | undefined
      await Promise.race([
        mainWindow.webContents.executeJavaScript('globalThis.AGate?._engine?.client?.stop()').catch(() => {}),
        new Promise(resolve => {
          deadline = setTimeout(resolve, 500)
        }),
      ]).finally(() => clearTimeout(deadline))
    }
    await localSessions.invalidate({ closed: true })
    clientScriptHost.dispose()
    assetHost.dispose()
    if (checkpointFixture) fs.rmSync(checkpointFixture, { recursive: true, force: true })
  } catch (error) {
    recordError('local-server-cleanup', error)
  }
  if (uiTest && renderer && (!renderer.qunit || renderer.qunit.total === 0))
    reason = 'QUnit completed without any assertions'
  if (uiTest && renderer?.qunit && (renderer.qunit.testCounts?.total ?? 0) < minimumUiTestCount) {
    reason = `QUnit discovered ${renderer.qunit.testCounts?.total ?? 0} tests; expected at least ${minimumUiTestCount}`
  }
  if (uiTest && renderer && renderer.qunit && renderer.qunit.failed > 0) reason = 'QUnit reported failing assertions'
  if (
    (sourceSchematicsSmoke || sourceNativeCombatSmoke || sourcePcWalkSmoke || sourceNpcHealingSmoke) &&
    /Object reference publication failed:|World restore (?:registration )?publication failed:|World commit publication or release failed|Source PC motion publication failed:|Authoritative [^\n]{0,192}(?:halted|failed):|(?:^|\n)(?:[A-Za-z]*Error|AggregateError):|FATAL ERROR|heap out of memory|std::bad_alloc|Segmentation fault|Assertion failed/i.test(
      localServer.diagnostics,
    )
  ) {
    reason ||= 'Source PC Walk server diagnostics contain a runtime or publication failure'
  }
  let ok = Boolean(renderer) && errors.length === 0 && failedRequests.length === 0 && !reason
  const report = {
    ok,
    mode: uiTest ? 'ui-test' : gameSmoke ? 'game-smoke' : 'smoke',
    reason,
    versions: { electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome },
    application: {
      url: loadUrl,
      uiRoot,
      dataPath: config.dataPath,
      dataDirectoryExists: fs.existsSync(config.dataPath),
    },
    compatibility: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true },
    graphics: {
      switches: Object.fromEntries(
        [
          'use-gl',
          'use-angle',
          'enable-unsafe-webgpu',
          'enable-features',
          'enable-unsafe-swiftshader',
          'disable-gpu-vsync',
          'disable-frame-rate-limit',
          'disable-backgrounding-occluded-windows',
          'disable-renderer-backgrounding',
          'disable-background-timer-throttling',
          'force-device-scale-factor',
          'ozone-platform',
        ].map(name => [
          name,
          { present: app.commandLine.hasSwitch(name), value: app.commandLine.getSwitchValue(name) },
        ]),
      ),
      featureStatus: app.getGPUFeatureStatus(),
    },
    renderer,
    ...(ownRecordingSmoke ? { schematicCaptureEvents } : {}),
    ...(sourcePcWalkSmoke ? { sourcePcWalkRuntimeLimits } : {}),
    ...(sourceNpcHealingSmoke ? { sourceNpcHealingRuntimeLimits: sourcePcWalkRuntimeLimits } : {}),
    ...(sourceNativeCombatSmoke ? { nativeCombatRuntimeLimits: sourcePcWalkRuntimeLimits } : {}),
    ...(combatSmoke ? { combatRuntimeLimits: sourcePcWalkRuntimeLimits } : {}),
    localServer: localServer.getState(),
    localServerDiagnostics: localServer.diagnostics,
    localServerLifecycle: localServer.lifecycle,
    errors,
    console: messages,
    failedRequests,
  }
  if (smokeReport) {
    try {
      const file = path.resolve(smokeReport)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`)
    } catch (error) {
      recordError('smoke-report', error)
      ok = report.ok = false
    }
  }
  const prefix = uiTest ? 'OPENARCANUM_UI_TEST' : gameSmoke ? 'OPENARCANUM_GAME_SMOKE' : 'OPENARCANUM_SMOKE'
  process.stdout.write(`${prefix} ${JSON.stringify(report)}\n`, () => app.exit(ok ? 0 : 1))
}

let retailSpeechVfsPromise: Promise<RetailDatVirtualFs | null> | null = null
let retailSpeechVfsInstance: RetailDatVirtualFs | null = null
let retailSpeechManifestJson: Uint8Array | null = null

function getRetailSpeechVfs(): Promise<RetailDatVirtualFs | null> {
  if (retailSpeechVfsPromise) return retailSpeechVfsPromise
  const candidateRoot = process.env.OPENARCANUM_RETAIL_SOURCE
    ? path.resolve(process.env.OPENARCANUM_RETAIL_SOURCE)
    : path.resolve(projectRoot, '..', 'Arcanum')
  if (!fs.existsSync(candidateRoot)) {
    retailSpeechVfsPromise = Promise.resolve(null)
    return retailSpeechVfsPromise
  }
  retailSpeechVfsPromise = RetailDatVirtualFs.open(candidateRoot, { maxCacheBytes: 16 * 1024 * 1024 })
    .then(vfs => {
      retailSpeechVfsInstance = vfs
      return vfs
    })
    .catch(() => null)
  return retailSpeechVfsPromise
}

async function getRetailSpeechManifestBytes(): Promise<Uint8Array> {
  if (retailSpeechManifestJson) return retailSpeechManifestJson
  const vfs = await getRetailSpeechVfs()
  const available = vfs
    ? vfs
        .list('sound/speech')
        .map(entry => entry.normalizedPath.replace(/^sound\/speech\//i, '').toLowerCase())
        .filter(rel => rel.endsWith('.mp3') || rel.endsWith('.wav') || rel.endsWith('.opus'))
    : []
  retailSpeechManifestJson = Buffer.from(JSON.stringify({ available }), 'utf8')
  return retailSpeechManifestJson
}

async function serveLocal(
  request: Request,
  settings: ProtocolFileOptions & { root: string; cacheImmutable?: boolean },
): Promise<Response> {
  let journalRow: TownmapRequestJournal['rows'][number] | undefined
  if (automated && townmapRequestJournal) {
    try {
      if (new URL(request.url).hostname.toLowerCase() === 'originaltownmaps') {
        if (townmapRequestJournal.rows.length < 512) {
          journalRow = { url: request.url, method: request.method, status: null }
          townmapRequestJournal.rows.push(journalRow)
        } else townmapRequestJournal.overflow = true
      }
    } catch {
      /* Malformed URLs retain the existing resolver rejection below. */
    }
  }
  const recorded = (response: Response): Response => {
    if (journalRow) journalRow.status = response.status
    return response
  }
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return recorded(new Response('Method not allowed', { status: 405 }))
  try {
    const virtualPath = settings.scheme === 'asset' ? resolveProtocolVirtualPath(request.url, settings) : null
    const firstSegment = virtualPath ? (virtualPath.split('/')[0] ?? '') : ''
    const hasModOverlays = settings.scheme === 'asset' && assetHost.getModOverlays().length > 0
    const isDynamicRulePath =
      settings.scheme === 'asset' &&
      (firstSegment.toLowerCase() === 'rules' ||
        firstSegment.toLowerCase() === 'db-overrides' ||
        firstSegment.toLowerCase() === 'dialogue')
    const checkDisk =
      settings.scheme !== 'asset' ||
      (!hasModOverlays &&
        !isDynamicRulePath &&
        Boolean(firstSegment) &&
        assetHost.hasLooseTopSegmentCaseInsensitive(firstSegment))
    let file = checkDisk ? resolveProtocolFile(settings.root, request.url, settings) : null
    if (!file) {
      if (settings.scheme === 'asset') {
        if (virtualPath) {
          const bytes = await assetHost.readFile(virtualPath)
          if (bytes) {
            const headers = new Headers({
              'Content-Type': protocolMimeType(virtualPath),
              'Content-Length': String(bytes.byteLength),
              'Access-Control-Allow-Origin': 'serve://app',
              'Cross-Origin-Resource-Policy': 'cross-origin',
              'Cache-Control': hasModOverlays || isDynamicRulePath ? 'no-store' : 'public, max-age=31536000, immutable',
            })
            return recorded(
              new Response(request.method === 'HEAD' ? null : (bytes as BodyInit), { status: 200, headers }),
            )
          }
          // When running a packed .oamod under `<data>/modules/<modId>`, check converted modern assets
          // (`mes`, `mes-catalog`, `players`, `facades`, `townmaps`, `sound`, `movies`) on disk FIRST
          // so converted `.opus` speech, `.json` tables, and `.webp` townmaps never fall back to raw `.dat`/`.mp3`.
          const lowerSeg = firstSegment.toLowerCase()
          const lowerVirtual = virtualPath.toLowerCase()
          const isSharedModernAssetSeg =
            lowerSeg === 'mes' ||
            lowerSeg === 'mes-catalog' ||
            lowerSeg === 'players' ||
            lowerSeg === 'facades' ||
            lowerSeg === 'townmaps' ||
            lowerSeg === 'sound' ||
            lowerSeg === 'movies'
          const tryResolveConvertedAsset = (rootDir: string): string | null => {
            if (!fs.existsSync(rootDir)) return null
            const direct = resolveProtocolFile(rootDir, request.url, settings)
            if (direct) return direct
            if (lowerVirtual.startsWith('sound/speech/') && lowerVirtual.endsWith('.mp3')) {
              const opusUrl = request.url.replace(/\.mp3(?=$|[?#])/i, '.opus')
              const opusFile = resolveProtocolFile(rootDir, opusUrl, settings)
              if (opusFile) return opusFile
              if (lowerVirtual.endsWith('_f.mp3')) {
                const maleOpusUrl = request.url.replace(/_f\.mp3(?=$|[?#])/i, '_m.opus')
                const maleOpusFile = resolveProtocolFile(rootDir, maleOpusUrl, settings)
                if (maleOpusFile) return maleOpusFile
              }
            } else if (lowerVirtual.startsWith('sound/speech/') && lowerVirtual.endsWith('_f.opus')) {
              const maleOpusUrl = request.url.replace(/_f\.opus(?=$|[?#])/i, '_m.opus')
              const maleOpusFile = resolveProtocolFile(rootDir, maleOpusUrl, settings)
              if (maleOpusFile) return maleOpusFile
            }
            return null
          }
          if (isSharedModernAssetSeg && path.basename(path.dirname(settings.root)) === 'modules') {
            const parentDataRoot = path.resolve(settings.root, '..', '..')
            file = tryResolveConvertedAsset(parentDataRoot)
          }
          if (!file && isSharedModernAssetSeg) {
            const localDataRoot = path.join(projectRoot, 'local-data')
            file = tryResolveConvertedAsset(localDataRoot)
          }
          if (!file && lowerVirtual === 'sound/speech/manifest.json') {
            const manifestBytes = await getRetailSpeechManifestBytes()
            const headers = new Headers({
              'Content-Type': 'application/json; charset=utf-8',
              'Content-Length': String(manifestBytes.byteLength),
              'Access-Control-Allow-Origin': 'serve://app',
              'Cross-Origin-Resource-Policy': 'cross-origin',
              'Cache-Control': 'public, max-age=3600',
            })
            return recorded(
              new Response(request.method === 'HEAD' ? null : (manifestBytes as BodyInit), { status: 200, headers }),
            )
          }
          if (!file && lowerVirtual.startsWith('sound/speech/')) {
            const vfs = await getRetailSpeechVfs()
            if (vfs) {
              let speechEntry = vfs.getEntry(lowerVirtual)
              // Arcanum.exe 0x005688d0: when PC is female (_f.mp3) and line has no distinct female recording,
              // transparently fall back to the default (_m.mp3) voiceover clip.
              if (!speechEntry && lowerVirtual.endsWith('_f.mp3')) {
                speechEntry = vfs.getEntry(`${lowerVirtual.slice(0, -6)}_m.mp3`)
              }
              if (speechEntry) {
                const speechBytes = await vfs.readBytes(speechEntry.normalizedPath)
                const headers = new Headers({
                  'Content-Type': protocolMimeType(speechEntry.normalizedPath),
                  'Content-Length': String(speechBytes.byteLength),
                  'Access-Control-Allow-Origin': 'serve://app',
                  'Cross-Origin-Resource-Policy': 'cross-origin',
                  'Cache-Control': 'public, max-age=31536000, immutable',
                })
                return recorded(
                  new Response(request.method === 'HEAD' ? null : (speechBytes as BodyInit), { status: 200, headers }),
                )
              }
            }
          }
        }
      }
      if (!file) {
        if (automated) failedRequests.push({ url: request.url, status: 404, message: 'Local resource not found' })
        return recorded(new Response('Local resource not found', { status: 404 }))
      }
    }
    const response = await net.fetch(pathToFileURL(file).toString(), { headers: request.headers })
    const headers = new Headers(response.headers)
    if (settings.scheme === 'asset') {
      headers.set('Access-Control-Allow-Origin', 'serve://app')
      headers.set('Cross-Origin-Resource-Policy', 'cross-origin')
      headers.set('Cache-Control', 'public, max-age=3600')
    } else if (settings.scheme === 'serve') {
      if (settings.cacheImmutable) {
        headers.set('Cache-Control', 'public, max-age=3600')
      } else {
        // Never cache local Ember/Vite index.html or UI bundles across launches.
        headers.set('Cache-Control', 'no-store, no-cache, must-revalidate')
      }
    }
    return recorded(
      new Response(request.method === 'HEAD' ? null : response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      }),
    )
  } catch (error) {
    if (automated || playtestSession) failedRequests.push({ url: request.url, message: errorMessage(error) })
    return recorded(new Response('Invalid local resource request', { status: 403 }))
  }
}

function createWindow(): void {
  const showWindow =
    (!automated && !playtestSession) || process.argv.includes('--show') || Boolean(option('--game-screenshot'))
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    show: showWindow,
    title: 'OpenArcanum',
    backgroundColor: '#191611',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: true,
      contextIsolation: false,
      sandbox: false,
      webSecurity: true,
      webviewTag: false,
      nodeIntegrationInWorker: true,
      backgroundThrottling: false,
      additionalArguments: uiTest ? ['--ui-test'] : gameSmoke ? ['--smoke-game'] : smoke ? ['--smoke'] : [],
    },
  })
  if (showWindow) {
    mainWindow.once('ready-to-show', () => {
      mainWindow?.show()
      mainWindow?.focus()
    })
  }

  const contents = mainWindow.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event, target) => {
    if (!target.startsWith(appUrl)) event.preventDefault()
  })
  contents.on('will-attach-webview', event => event.preventDefault())
  contents.on('console-message', details => {
    const record = {
      level: details.level,
      message: details.message,
      line: details.lineNumber,
      source: details.sourceId,
    }
    if ((automated || playtestSession) && messages.length < 200) messages.push(record)
    if ((automated || playtestSession) && record.level === 'error') recordError('renderer-console', record.message)
  })
  contents.on('did-fail-load', (event, code, description, url, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      recordError('load', `${description} (${code}) at ${url}`)
      if (automated) finishSmoke(null, 'Main application document failed to load')
    }
  })
  contents.on('render-process-gone', (event, details) => {
    hostMicroProfiler.stop()
    clientScriptHost.dispose()
    recordError('renderer-process', details.reason)
    localSessions.invalidate().catch(error => recordError('local-server-cleanup', error))
    if (automated) finishSmoke(null, 'Renderer process exited')
  })
  mainWindow.on('unresponsive', () => {
    recordError('renderer-process', 'Window became unresponsive')
    if (automated) finishSmoke(null, 'Renderer became unresponsive')
  })
  contents.on('did-start-navigation', (event, url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace) hostMicroProfiler.stop()
    if (isMainFrame && !isInPlace) clientScriptHost.dispose()
    if (isMainFrame && !isInPlace) localSessions.invalidate().catch(error => recordError('local-server-cleanup', error))
  })
  mainWindow.on('closed', () => {
    hostMicroProfiler.stop()
    clientScriptHost.dispose()
    mainWindow = null
    localSessions.invalidate().catch(error => recordError('local-server-cleanup', error))
  })
  if (process.argv.includes('--devtools')) contents.openDevTools({ mode: 'detach' })
  if (automated)
    smokeTimer = setTimeout(
      () =>
        finishSmoke(
          null,
          uiTest
            ? 'Timed out waiting for QUnit to finish'
            : 'Timed out waiting for the real Ember application readiness marker',
        ),
      smokeTimeout,
    )
  mainWindow.loadURL(loadUrl).catch(error => {
    recordError('load', error)
    if (automated) finishSmoke(null, 'Application load rejected')
  })
}

function isMainApplication(contents: WebContents | null, url: string | undefined): boolean {
  return Boolean(
    mainWindow &&
      !mainWindow.isDestroyed() &&
      contents === mainWindow.webContents &&
      typeof url === 'string' &&
      url.startsWith(appUrl),
  )
}

function authorizeLocalServer(event: IpcMainInvokeEvent | IpcMainEvent): void {
  if (!isMainApplication(event.sender, event.senderFrame?.url) || event.senderFrame !== event.sender.mainFrame) {
    throw new Error('Only the main application can control its local server')
  }
}

ipcMain.on('openarcanum:desktop-bootstrap', event => {
  try {
    authorizeLocalServer(event)
    event.returnValue = {
      config,
      uiTest,
      smoke: smoke || gameSmoke,
      legacyFloorSprites: Boolean(
        originalRegionSmoke || originalSoggSmoke || sourceLukanFloatingSmoke || sourcePcWalkSmoke,
      ),
    }
  } catch {
    event.returnValue = null
  }
})
ipcMain.on('openarcanum:data-status', event => {
  authorizeLocalServer(event)
  event.returnValue = evaluateDataStatus(config, fs, path)
})
ipcMain.handle('openarcanum:renderer-runtime', event => {
  authorizeLocalServer(event)
  return {
    pid:
      mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()
        ? mainWindow.webContents.getOSProcessId()
        : null,
  }
})
ipcMain.handle('openarcanum:asset-initialize', event => {
  authorizeLocalServer(event)
  return assetHost.initialize()
})
ipcMain.handle('openarcanum:asset-read', (event, paths: unknown) => {
  authorizeLocalServer(event)
  return assetHost.readFile(paths)
})
ipcMain.handle('openarcanum:asset-read-batch', async (event, paths: unknown) => {
  authorizeLocalServer(event)
  if (!Array.isArray(paths) || paths.length > 512) {
    throw new Error('Asset batch read expects an array of at most 512 paths')
  }
  return await Promise.all(paths.map(p => assetHost.readFile(p)))
})
ipcMain.handle('openarcanum:asset-exists', (event, target: unknown) => {
  authorizeLocalServer(event)
  return assetHost.exists(target)
})
ipcMain.handle('openarcanum:asset-list-entries', (event, dir: unknown) => {
  authorizeLocalServer(event)
  return assetHost.listEntries(dir)
})
let modWorkspaceHost: ModWorkspaceHost | null = null
const modGitHost = new ModGitHost()
const modPackageHost = new ModPackageHost()
const modAssetImporter = new ModAssetImporter()

function getModWorkspaceHost(): ModWorkspaceHost {
  if (!modWorkspaceHost) {
    const userRoot = app.getPath('userData')
    modWorkspaceHost = new ModWorkspaceHost({
      modsRoot: path.join(userRoot, 'mods'),
      bundledModsRoots: [path.join(projectRoot, 'mods')],
      profilesRoot: path.join(userRoot, 'mod-profiles'),
      baseManifestSupplier: async () => {
        const baseFile = path.join(config.dataPath, 'module.json')
        const text = await fs.promises.readFile(baseFile, 'utf8').catch(() => null)
        if (!text) return null
        return parseModuleManifest(JSON.parse(text))
      },
    })
  }
  return modWorkspaceHost
}

async function syncMainModStack(ensureStudioWritable = false): Promise<string> {
  const ws = getModWorkspaceHost()
  if (ensureStudioWritable) {
    const mod = await ws.ensureWritableStudioMod()
    await modGitHost.ensureRepo(mod.sourcePath).catch(() => {})
  }
  const resolved = await ws.resolveActiveStack(undefined, {
    forceIsolatedSaveProfile: ensureStudioWritable,
  })
  await assetHost.setModOverlays(resolved.overlays)
  if (resolved.activeStudioModDir) {
    editorFileHost.setTargetRoot(resolved.activeStudioModDir)
  } else {
    editorFileHost.invalidateCatalogCache()
  }
  void localServer.studioRequest({ type: 'studio:set-mod-overlays', overlays: resolved.overlays }).catch(() => {})
  return resolved.activeStudioModDir ?? editorFileHost.rootDir
}

async function resolveModDirById(modId?: unknown): Promise<string> {
  const ws = getModWorkspaceHost()
  if (typeof modId === 'string' && modId.trim()) {
    const mods = await ws.listMods()
    const match = mods.find(m => m.id === modId.trim())
    if (!match || !match.writable) throw new Error(`Writable mod workspace "${modId}" not found`)
    return match.sourcePath
  }
  const active = await ws.ensureWritableStudioMod()
  await modGitHost.ensureRepo(active.sourcePath).catch(() => {})
  return active.sourcePath
}

ipcMain.handle('openarcanum:editor-read-json', (event, relPath: unknown) => {
  authorizeLocalServer(event)
  if (typeof relPath !== 'string') throw new Error('relPath must be a string')
  return editorFileHost.readJson(relPath)
})
ipcMain.handle('openarcanum:editor-read-merged-sparse', async (event, domain: unknown) => {
  authorizeLocalServer(event)
  if (typeof domain !== 'string' || !(SPARSE_OVERRIDE_DOMAINS as readonly string[]).includes(domain)) {
    throw new Error(`Unsupported sparse override domain: ${String(domain)}`)
  }
  const map = await assetHost.readMergedSparseDomain(domain as Parameters<typeof assetHost.readMergedSparseDomain>[0])
  return Object.fromEntries(map.entries())
})
ipcMain.handle('openarcanum:editor-write-json', async (event, relPath: unknown, data: unknown) => {
  authorizeLocalServer(event)
  if (typeof relPath !== 'string') throw new Error('relPath must be a string')
  await syncMainModStack(true)
  return editorFileHost.writeJsonAtomic(relPath, data)
})
ipcMain.handle('openarcanum:editor-read-text', (event, relPath: unknown) => {
  authorizeLocalServer(event)
  if (typeof relPath !== 'string') throw new Error('relPath must be a string')
  return editorFileHost.readText(relPath)
})
ipcMain.handle('openarcanum:editor-write-text', async (event, relPath: unknown, content: unknown) => {
  authorizeLocalServer(event)
  if (typeof relPath !== 'string' || typeof content !== 'string') throw new Error('relPath and content must be strings')
  await syncMainModStack(true)
  return editorFileHost.writeTextAtomic(relPath, content)
})
ipcMain.handle('openarcanum:editor-delete-file', async (event, relPath: unknown, recordTombstone?: unknown) => {
  authorizeLocalServer(event)
  if (typeof relPath !== 'string') throw new Error('relPath must be a string')
  await syncMainModStack(true)
  return recordTombstone === true
    ? editorFileHost.deleteSectorEntity(relPath, true)
    : editorFileHost.deleteLooseFile(relPath)
})
ipcMain.handle('openarcanum:editor-list-maps', event => {
  authorizeLocalServer(event)
  return editorFileHost.listMaps()
})
ipcMain.handle('openarcanum:editor-create-map', async (event, options: unknown) => {
  authorizeLocalServer(event)
  if (!options || typeof options !== 'object') throw new Error('createMap options must be an object')
  await syncMainModStack(true)
  return editorFileHost.createMap(options as EditorCreateMapOptions)
})
ipcMain.handle('openarcanum:editor-list-catalog', (event, category: unknown, query?: unknown, limit?: unknown) => {
  authorizeLocalServer(event)
  if (typeof category !== 'string') throw new Error('category must be a string')
  return editorFileHost.listCatalog(
    category as EditorCatalogCategory,
    typeof query === 'string' ? query : '',
    typeof limit === 'number' ? limit : 200,
  )
})
ipcMain.handle('openarcanum:editor-export-oamod', async (event, outFileName: unknown, options?: unknown) => {
  authorizeLocalServer(event)
  if (typeof outFileName !== 'string') throw new Error('outFileName must be a string')
  await syncMainModStack(true)
  const compression =
    options && typeof options === 'object' && 'compression' in options
      ? ((options as { compression?: 'store' | 'deflate' | 'zstd' }).compression ?? 'zstd')
      : 'zstd'
  return editorFileHost.exportOamod(outFileName, { compression })
})
ipcMain.handle('openarcanum:studio-authority', (event, request: unknown) => {
  authorizeLocalServer(event)
  if (!request || typeof request !== 'object' || typeof (request as { type?: unknown }).type !== 'string') {
    throw new Error('Invalid Studio authority request')
  }
  return localServer.studioRequest(request as StudioAuthorityRequest)
})
ipcMain.handle('openarcanum:mod-workspace-ensure', async event => {
  authorizeLocalServer(event)
  const mod = await getModWorkspaceHost().ensureWritableStudioMod()
  await modGitHost.ensureRepo(mod.sourcePath).catch(() => {})
  await syncMainModStack(false)
  return mod
})
ipcMain.handle('openarcanum:mod-workspace-list', event => {
  authorizeLocalServer(event)
  return getModWorkspaceHost().listMods()
})
ipcMain.handle('openarcanum:mod-workspace-overlays', async event => {
  authorizeLocalServer(event)
  const resolved = await getModWorkspaceHost()
    .resolveActiveStack()
    .catch(() => null)
  return resolved ? resolved.overlays : []
})
ipcMain.handle('openarcanum:mod-workspace-create', async (event, options: unknown) => {
  authorizeLocalServer(event)
  if (!options || typeof options !== 'object') throw new Error('createMod options must be an object')
  const created = await getModWorkspaceHost().createMod(options as CreateModWorkspaceOptions)
  await modGitHost.ensureRepo(created.sourcePath).catch(() => {})
  await syncMainModStack(false)
  return created
})
ipcMain.handle('openarcanum:mod-workspace-set-active', async (event, modId: unknown) => {
  authorizeLocalServer(event)
  if (modId !== null && typeof modId !== 'string') throw new Error('modId must be string or null')
  const doc = await getModWorkspaceHost().setActiveStudioMod(modId)
  await syncMainModStack(false)
  return doc
})
ipcMain.handle('openarcanum:mod-workspace-set-enabled', async (event, modId: unknown, enabled: unknown) => {
  authorizeLocalServer(event)
  if (typeof modId !== 'string' || typeof enabled !== 'boolean') throw new Error('Invalid setEnabled parameters')
  const list = await getModWorkspaceHost().setModEnabled(modId, enabled)
  await syncMainModStack(false)
  return list
})
ipcMain.handle('openarcanum:mod-workspace-reorder', async (event, orderedIds: unknown) => {
  authorizeLocalServer(event)
  if (!Array.isArray(orderedIds) || !orderedIds.every(x => typeof x === 'string')) {
    throw new Error('orderedIds must be string[]')
  }
  const list = await getModWorkspaceHost().reorderMods(orderedIds)
  await syncMainModStack(false)
  return list
})
ipcMain.handle('openarcanum:mod-package-export', async (event, modId: unknown, outPath?: unknown) => {
  authorizeLocalServer(event)
  const modDir = await resolveModDirById(modId)
  return modPackageHost.exportModPackage(modDir, typeof outPath === 'string' && outPath.trim() ? outPath : undefined)
})
ipcMain.handle('openarcanum:mod-package-import', async (event, archivePath: unknown, unpackToWorkspace?: unknown) => {
  authorizeLocalServer(event)
  if (typeof archivePath !== 'string' || !archivePath.trim()) throw new Error('archivePath is required')
  const ws = getModWorkspaceHost()
  const imported = await modPackageHost.importModPackage(archivePath, ws.modsRoot, {
    unpackToWorkspace: unpackToWorkspace === true,
    scratchRoot: path.join(projectRoot, 'local-tmp'),
  })
  if (imported.writable) {
    await modGitHost.ensureRepo(imported.sourcePath).catch(() => {})
  }
  await syncMainModStack(false)
  return imported
})
ipcMain.handle('openarcanum:mod-workspace-delete', async (event, modId: unknown) => {
  authorizeLocalServer(event)
  if (typeof modId !== 'string' || !modId.trim()) throw new Error('modId is required')
  const list = await getModWorkspaceHost().deleteMod(modId.trim())
  await syncMainModStack(false)
  return list
})
ipcMain.handle('openarcanum:mod-pick-oamod-file', async event => {
  authorizeLocalServer(event)
  const ws = getModWorkspaceHost()
  await fs.promises.mkdir(ws.modsRoot, { recursive: true })
  const result = await dialog.showOpenDialog(mainWindow!, {
    title: 'Select OpenArcanum Mod Archive (.oamod)',
    defaultPath: ws.modsRoot,
    properties: ['openFile'],
    filters: [{ name: 'OpenArcanum Mod Archive (.oamod)', extensions: ['oamod'] }],
  })
  return {
    canceled: result.canceled || !result.filePaths[0],
    filePath: result.canceled ? null : (result.filePaths[0] ?? null),
  }
})
ipcMain.handle('openarcanum:mod-open-folder', async event => {
  authorizeLocalServer(event)
  const ws = getModWorkspaceHost()
  await fs.promises.mkdir(ws.modsRoot, { recursive: true })
  const err = await shell.openPath(ws.modsRoot)
  return { ok: err === '', path: ws.modsRoot, ...(err ? { error: err } : {}) }
})
ipcMain.handle('openarcanum:mod-git-status', async (event, modId?: unknown) => {
  authorizeLocalServer(event)
  const dir = await resolveModDirById(modId)
  return modGitHost.getStatus(dir)
})
ipcMain.handle('openarcanum:mod-git-diff', async (event, filepath: unknown, modId?: unknown) => {
  authorizeLocalServer(event)
  if (typeof filepath !== 'string') throw new Error('filepath must be a string')
  const dir = await resolveModDirById(modId)
  return modGitHost.getFileDiff(dir, filepath)
})
ipcMain.handle('openarcanum:mod-git-commit', async (event, message: unknown, authorName?: unknown, modId?: unknown) => {
  authorizeLocalServer(event)
  if (typeof message !== 'string') throw new Error('commit message must be a string')
  const dir = await resolveModDirById(modId)
  const oid = await modGitHost.commit(dir, message, {
    name: typeof authorName === 'string' && authorName.trim() ? authorName.trim() : 'WorldEd Creator',
    email: 'creator@openarcanum.local',
  })
  return { oid }
})
ipcMain.handle('openarcanum:mod-git-log', async (event, depth?: unknown, modId?: unknown) => {
  authorizeLocalServer(event)
  const dir = await resolveModDirById(modId)
  return modGitHost.getLog(dir, typeof depth === 'number' ? depth : 50)
})
ipcMain.handle(
  'openarcanum:mod-git-branch-create',
  async (event, branch: unknown, checkout?: unknown, modId?: unknown) => {
    authorizeLocalServer(event)
    if (typeof branch !== 'string') throw new Error('branch must be a string')
    const dir = await resolveModDirById(modId)
    await modGitHost.createBranch(dir, branch, checkout !== false)
    return { ok: true }
  },
)
ipcMain.handle('openarcanum:mod-git-branch-switch', async (event, branch: unknown, modId?: unknown) => {
  authorizeLocalServer(event)
  if (typeof branch !== 'string') throw new Error('branch must be a string')
  const dir = await resolveModDirById(modId)
  await modGitHost.switchBranch(dir, branch)
  assetHost.invalidateLooseCache()
  return { ok: true }
})
ipcMain.handle('openarcanum:mod-git-tag-create', async (event, tag: unknown, modId?: unknown) => {
  authorizeLocalServer(event)
  if (typeof tag !== 'string') throw new Error('tag must be a string')
  const dir = await resolveModDirById(modId)
  await modGitHost.createTag(dir, tag)
  return { ok: true }
})
ipcMain.handle('openarcanum:mod-git-restore-file', async (event, filepath: unknown, ref?: unknown, modId?: unknown) => {
  authorizeLocalServer(event)
  if (typeof filepath !== 'string') throw new Error('filepath must be a string')
  const dir = await resolveModDirById(modId)
  await modGitHost.restoreFile(dir, filepath, typeof ref === 'string' ? ref : 'HEAD')
  assetHost.invalidateLooseCache()
  editorFileHost.invalidateCatalogCache()
  return { ok: true }
})
ipcMain.handle('openarcanum:mod-git-checkout', async (event, oid: unknown, modId?: unknown) => {
  authorizeLocalServer(event)
  if (typeof oid !== 'string') throw new Error('oid must be a string')
  const dir = await resolveModDirById(modId)
  await modGitHost.checkoutCommit(dir, oid)
  assetHost.invalidateLooseCache()
  editorFileHost.invalidateCatalogCache()
  return { ok: true }
})
ipcMain.handle('openarcanum:mod-asset-sprite', async (event, options: unknown) => {
  authorizeLocalServer(event)
  if (!options || typeof options !== 'object') throw new Error('Invalid sprite atlas import options')
  const dir = await syncMainModStack(true)
  const res = await modAssetImporter.importSpriteAtlas(dir, options as ImportSpriteAtlasOptions)
  assetHost.invalidateLooseCache()
  editorFileHost.invalidateCatalogCache()
  return res
})
ipcMain.handle('openarcanum:mod-asset-portrait', async (event, options: unknown) => {
  authorizeLocalServer(event)
  if (!options || typeof options !== 'object') throw new Error('Invalid portrait import options')
  const dir = await syncMainModStack(true)
  const res = await modAssetImporter.importPortrait(dir, options as ImportPortraitOptions)
  assetHost.invalidateLooseCache()
  editorFileHost.invalidateCatalogCache()
  return res
})
ipcMain.handle('openarcanum:mod-asset-audio', async (event, options: unknown) => {
  authorizeLocalServer(event)
  if (!options || typeof options !== 'object') throw new Error('Invalid audio import options')
  const dir = await syncMainModStack(true)
  const res = await modAssetImporter.importAudio(dir, options as ImportAudioOptions)
  assetHost.invalidateLooseCache()
  editorFileHost.invalidateCatalogCache()
  return res
})
ipcMain.on('openarcanum:client-script-init', (event, epoch: unknown) => {
  authorizeLocalServer(event)
  event.returnValue = clientScriptHost.initSession(epoch)
})
ipcMain.on('openarcanum:client-script-run', (event, epoch: unknown, payload: unknown) => {
  authorizeLocalServer(event)
  event.returnValue = clientScriptHost.dispatch(epoch, payload)
})
ipcMain.on('openarcanum:client-script-dispose', event => {
  authorizeLocalServer(event)
  clientScriptHost.dispose()
  event.returnValue = true
})
ipcMain.handle('openarcanum:local-server-start', async (event, requestId: unknown, hostOptions?: unknown) => {
  authorizeLocalServer(event)
  // A cancelled navigation/start is an expected result. Return it explicitly
  // instead of making Electron print an IPC handler exception for a stale page.
  try {
    return {
      ok: true,
      session: await localSessions.start(
        requestId,
        hostOptions as import('./local-server.cjs').ListenHostOptions | undefined,
      ),
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
})
ipcMain.handle('openarcanum:local-server-stop', async (event, requestId: unknown) => {
  authorizeLocalServer(event)
  return localSessions.stop(requestId)
})
ipcMain.handle('openarcanum:local-server-state', event => {
  authorizeLocalServer(event)
  return localServer.getState()
})

let softReloadInFlight = false
ipcMain.handle('openarcanum:soft-reload', async event => {
  authorizeLocalServer(event)
  if (softReloadInFlight) return { ok: false, reapedServerPid: null }
  softReloadInFlight = true
  try {
    hostMicroProfiler.stop()
    if (videoProfilerRecorder.getStatus().active) {
      await videoProfilerRecorder.stop('manual').catch(() => {})
    }
    clientScriptHost.dispose()
    const priorPid = localServer.getState().pid ?? null
    await localSessions.invalidate().catch(error => recordError('local-server-cleanup', error))
    assetHost.dispose()
    assetHost = new MainAssetHost(config.dataPath)
    editorFileHost = new EditorFileHost(config.dataPath, assetHost)
    await assetHost.initialize().catch(() => {})
    if (mainWindow && !mainWindow.isDestroyed()) {
      await mainWindow.webContents.session.clearCache().catch(() => {})
      setImmediate(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.reloadIgnoringCache()
        }
      })
    }
    return { ok: true, reapedServerPid: priorPid }
  } finally {
    softReloadInFlight = false
  }
})

ipcMain.handle('openarcanum:microprofiler-control', (event, target: unknown, value: unknown) => {
  authorizeLocalServer(event)
  const request = readProfileRequest(value)
  if (!request || (target !== 'host' && target !== 'authority')) throw Error('Invalid MicroProfiler control')
  return target === 'host' ? hostMicroProfiler.request(request) : localServer.requestProfile(request)
})

ipcMain.handle('openarcanum:microprofiler-save', async (event, snapshot: unknown) => {
  authorizeLocalServer(event)
  if (!isProfileExport(snapshot) || profileExportActive)
    return { ok: false, message: 'Invalid or overlapping capture export.' }
  profileExportActive = true
  try {
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: 'Save MicroProfiler capture',
      properties: ['openDirectory', 'createDirectory'],
    })
    if (result.canceled || !result.filePaths[0]) return { ok: false, message: 'Save cancelled.' }
    authorizeLocalServer(event)
    return await saveDesktopProfile(
      path.join(projectRoot, '@openarcanum/agate/dist/microprofiler-export.cjs'),
      result.filePaths[0],
      snapshot,
    )
  } finally {
    profileExportActive = false
  }
})

ipcMain.handle('openarcanum:video-profile-control', async (event, action: unknown, rawOpts: unknown) => {
  authorizeLocalServer(event)
  if (action === 'status') return videoProfilerRecorder.getStatus()
  if (action === 'start') {
    const opts =
      rawOpts && typeof rawOpts === 'object' && !Array.isArray(rawOpts) ? (rawOpts as Record<string, unknown>) : {}
    return await videoProfilerRecorder.start({
      ...(typeof opts.outDir === 'string' ? { outDir: opts.outDir } : {}),
      ...(typeof opts.name === 'string' ? { name: opts.name } : {}),
      ...(typeof opts.fps === 'number' ? { fps: opts.fps } : {}),
      ...(typeof opts.maxDurationSec === 'number' ? { maxDurationSec: opts.maxDurationSec } : {}),
    })
  }
  if (action === 'stop') {
    return await videoProfilerRecorder.stop('manual')
  }
  throw new Error('Invalid video-profile-control action')
})

const STANDARD_GAME_RESOLUTIONS: readonly (readonly [number, number])[] = [
  [800, 600],
  [1024, 768],
  [1280, 720],
  [1280, 800],
  [1280, 900],
  [1366, 768],
  [1440, 900],
  [1600, 900],
  [1600, 1200],
  [1680, 1050],
  [1920, 1080],
  [1920, 1200],
  [2560, 1080],
  [2560, 1440],
  [3440, 1440],
  [3840, 2160],
]

let cachedLinuxXrandrModes: readonly (readonly [number, number])[] | null = null

function queryLinuxXrandrModes(): readonly (readonly [number, number])[] {
  if (cachedLinuxXrandrModes) return cachedLinuxXrandrModes
  if (process.platform !== 'linux') {
    cachedLinuxXrandrModes = []
    return cachedLinuxXrandrModes
  }
  try {
    const out = execFileSync('xrandr', ['--query'], {
      encoding: 'utf8',
      timeout: 500,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const seen = new Set<string>()
    const modes: [number, number][] = []
    for (const line of out.split(/\r?\n/)) {
      const m = /^\s+(\d{3,4})x(\d{3,4})\s+[\d.]/.exec(line)
      if (!m) continue
      const w = Number(m[1])
      const h = Number(m[2])
      if (!Number.isFinite(w) || !Number.isFinite(h) || w < 800 || h < 600) continue
      const key = `${w}x${h}`
      if (!seen.has(key)) {
        seen.add(key)
        modes.push([w, h])
      }
    }
    cachedLinuxXrandrModes = modes
  } catch {
    cachedLinuxXrandrModes = []
  }
  return cachedLinuxXrandrModes
}

function getWindowDisplayState(win: BrowserWindow) {
  const display = screen.getDisplayMatching(win.getBounds()) ?? screen.getPrimaryDisplay()
  const scaleFactor = display.scaleFactor || 1
  const nativeWidth = Math.max(800, Math.round(display.size.width))
  const nativeHeight = Math.max(600, Math.round(display.size.height))
  const [contentWidth, contentHeight] = win.getContentSize()
  const currentWidth = Math.max(800, contentWidth || nativeWidth)
  const currentHeight = Math.max(600, contentHeight || nativeHeight)

  const modeMap = new Map<string, { width: number; height: number }>()
  const addMode = (w: number, h: number) => {
    if (w < 800 || h < 600 || w > nativeWidth || h > nativeHeight) return
    const key = `${w}x${h}`
    if (!modeMap.has(key)) modeMap.set(key, { width: w, height: h })
  }
  for (const [w, h] of queryLinuxXrandrModes()) addMode(w, h)
  for (const [w, h] of STANDARD_GAME_RESOLUTIONS) addMode(w, h)
  addMode(nativeWidth, nativeHeight)
  addMode(currentWidth, currentHeight)

  const resolutions = [...modeMap.values()]
    .sort((a, b) => a.width * a.height - b.width * b.height || a.width - b.width)
    .map(m => ({ width: m.width, height: m.height, label: `${m.width}x${m.height}` }))

  return {
    currentWidth,
    currentHeight,
    fullscreen: win.isFullScreen(),
    nativeWidth,
    nativeHeight,
    scaleFactor,
    resolutions,
  }
}

ipcMain.handle('openarcanum:display-get-state', event => {
  authorizeLocalServer(event)
  if (!mainWindow) throw new Error('Main window is unavailable')
  return getWindowDisplayState(mainWindow)
})

ipcMain.handle('openarcanum:display-apply', (event, rawSettings: unknown) => {
  authorizeLocalServer(event)
  if (!mainWindow) throw new Error('Main window is unavailable')
  const opts =
    rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings)
      ? (rawSettings as { width?: unknown; height?: unknown; fullscreen?: unknown })
      : {}
  const wantFullscreen = typeof opts.fullscreen === 'boolean' ? opts.fullscreen : undefined
  const wantWidth = typeof opts.width === 'number' && Number.isFinite(opts.width) ? Math.round(opts.width) : undefined
  const wantHeight =
    typeof opts.height === 'number' && Number.isFinite(opts.height) ? Math.round(opts.height) : undefined

  if (wantFullscreen === true) {
    if (!mainWindow.isFullScreen()) mainWindow.setFullScreen(true)
  } else {
    if (wantFullscreen === false && mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false)
    }
    if (!mainWindow.isFullScreen() && wantWidth && wantHeight) {
      const display = screen.getDisplayMatching(mainWindow.getBounds()) ?? screen.getPrimaryDisplay()
      const maxW = Math.max(800, Math.round(display.size.width))
      const maxH = Math.max(600, Math.round(display.size.height))
      const clampedW = Math.min(maxW, Math.max(800, wantWidth))
      const clampedH = Math.min(maxH, Math.max(600, wantHeight))
      mainWindow.setContentSize(clampedW, clampedH)
      mainWindow.center()
    }
  }
  return getWindowDisplayState(mainWindow)
})

ipcMain.on('openarcanum:renderer-error', (event, error: unknown) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) return
  const kind =
    error && typeof error === 'object' && 'kind' in error && typeof error.kind === 'string' ? error.kind : 'renderer'
  // Renderer errors arrive as serialized objects rather than Error instances.
  recordError(kind, error)
})
ipcMain.on('openarcanum:renderer-ready', (event, renderer: RendererReport) => {
  if ((!smoke && !gameSmoke) || uiTest || smokeFinished || !mainWindow || event.sender !== mainWindow.webContents)
    return
  if (gameSmoke) {
    if (gameSmokeStarted) return
    gameSmokeStarted = true
    const workshop = config.moduleId === 'inventory-workshop'
    const runGameSmoke = rc1HudSmoke
      ? smokeModule('rc1-hud').runRc1HudSmoke!
      : sourceSchematicsSmoke
        ? smokeModule('source-schematics').runSourceSchematicsSmoke!
        : sourcePlayerCombatSmoke
          ? smokeModule('source-player-combat').runSourcePlayerCombatSmoke!
          : sourceNativeCombatSmoke
            ? smokeModule('source-native-combat').runSourceNativeCombatSmoke!
            : sourceNpcHealingSmoke
              ? smokeModule('source-npc-healing').runSourceNpcHealingSmoke!
              : sourceLukanFloatingSmoke
                ? smokeModule('source-lukan-floating').runSourceLukanFloatingSmoke!
                : sourcePcGoldSmoke
                  ? smokeModule('source-pc-gold').runSourcePcGoldSmoke!
                  : sourcePcApproachSmoke
                    ? smokeModule('source-pc-approach').runSourcePcApproachSmoke!
                    : sourcePcWalkSmoke
                      ? smokeModule('source-pc-motion').runSourcePcMotionSmoke!
                      : wallOcclusionSmoke
                        ? smokeModule('wall-occlusion').runWallOcclusionSmoke!
                        : relocationSmoke
                          ? smokeModule('relocation').runRelocationSmoke!
                          : economySmoke
                            ? smokeModule('economy').runEconomySmoke!
                            : originalSoggSmoke
                              ? smokeModule('original-sogg').runOriginalSoggSmoke!
                              : originalRegionSmoke
                                ? smokeModule('original-region').runOriginalRegionSmoke!
                                : creationSmoke
                                  ? smokeModule('creation').runCreationSmoke!
                                  : originalTravelSmoke
                                    ? smokeModule('original-travel').runOriginalTravelSmoke!
                                    : travelSmoke
                                      ? smokeModule('travel').runTravelSmoke!
                                      : combatSmoke
                                        ? smokeModule('combat').runCombatSmoke!
                                        : equipmentSmoke
                                          ? smokeModule('equipment').runEquipmentSmoke!
                                          : monsterArtSmoke
                                            ? smokeModule('art-trailer').runMonsterArtSmoke!
                                            : artTrailerSmoke
                                              ? smokeModule('art-trailer').runArtTrailerSmoke!
                                              : critterArtSmoke
                                                ? smokeModule('critter-art').runCritterArtSmoke!
                                                : paletteSmoke
                                                  ? smokeModule('palette').runPaletteSmoke!
                                                  : artSmoke
                                                    ? smokeModule('art').runArtSmoke!
                                                    : originalAiSmoke
                                                      ? smokeModule('original-ai').runOriginalAiSmoke!
                                                      : npcDoorsSmoke
                                                        ? smokeModule('npc-doors').runNpcDoorsSmoke!
                                                        : perceptionSmoke
                                                          ? smokeModule('perception').runPerceptionSmoke!
                                                          : followSmoke
                                                            ? smokeModule('follow').runFollowSmoke!
                                                            : aiSmoke
                                                              ? smokeModule('ai').runAiSmoke!
                                                              : scriptSmoke
                                                                ? smokeModule('script').runScriptSmoke!
                                                                : workshop
                                                                  ? smokeModule('workshop').runWorkshopSmoke!
                                                                  : smokeModule('game').runGameSmoke!
    // Keep this owned window throughout asynchronous smoke checks.
    const smokeWindow = mainWindow
    if (process.argv.includes('--show')) mainWindow.focus()
    runGameSmoke(smokeWindow.webContents, {
      timeout: smokeTimeout - 1000,
      testInput: process.argv.includes('--show'),
      ...(schematicFixture ? { schematicFixture, acquireOwnCapture: acquireSchematicOwnCapture } : {}),
      ...(originalSoggSmoke && process.argv.includes('--show')
        ? { acquireOwnCapture: acquireSchematicOwnCapture }
        : {}),
      ...(initialSoggFixture ? { initialSoggFixture } : {}),
      ...(sourceNativeCombatSmoke ? { sourceActorId: sourceNativeCombat!.nativeCombat.actorId } : {}),
      ...(sourcePlayerCombatSmoke && process.argv.includes('--smoke-observe-atlas')
        ? { observeAtlasTiming: true }
        : {}),
      ...(roofOcclusionSmoke ? { roofAcceptance: true } : {}),
      ...(originalJumpSmoke ? { originalJumpPoints: true } : {}),
      ...(workshop && process.argv.includes('--smoke-container-only') ? { containerOnly: true } : {}),
      ...((rc1HudSmoke ||
        sourceSchematicsSmoke ||
        sourceNativeCombatSmoke ||
        sourceNpcHealingSmoke ||
        sourcePcWalkSmoke ||
        wallOcclusionSmoke ||
        relocationSmoke ||
        originalSoggSmoke ||
        originalRegionSmoke ||
        artSmoke ||
        paletteSmoke ||
        critterArtSmoke ||
        artTrailerSmoke ||
        monsterArtSmoke) &&
      option('--game-screenshot')
        ? { screenshotPath: option('--game-screenshot')! }
        : {}),
      ...(sourcePcCheckpointSmoke ? { checkpointExercise: true } : {}),
      ...(sourceSchematicsSmoke ||
      sourceNativeCombatSmoke ||
      sourceNpcHealingSmoke ||
      sourcePcWalkSmoke ||
      wallOcclusionSmoke ||
      relocationSmoke ||
      economySmoke ||
      originalSoggSmoke ||
      originalRegionSmoke ||
      creationSmoke ||
      originalTravelSmoke ||
      travelSmoke ||
      combatSmoke ||
      equipmentSmoke ||
      scriptSmoke ||
      aiSmoke ||
      originalAiSmoke ||
      artSmoke ||
      paletteSmoke ||
      critterArtSmoke ||
      artTrailerSmoke ||
      monsterArtSmoke ||
      followSmoke ||
      perceptionSmoke ||
      npcDoorsSmoke
        ? { moduleId: config.moduleId, checkpointPath: path.join(checkpointFixture!, 'checkpoint.json') }
        : {}),
    })
      .then(async result => {
        if (
          !rc1HudSmoke &&
          !sourceSchematicsSmoke &&
          !sourceNativeCombatSmoke &&
          !sourceNpcHealingSmoke &&
          !sourcePcWalkSmoke &&
          !wallOcclusionSmoke &&
          !relocationSmoke &&
          !economySmoke &&
          !originalSoggSmoke &&
          !originalRegionSmoke &&
          !creationSmoke &&
          !originalTravelSmoke &&
          !travelSmoke &&
          !combatSmoke &&
          !equipmentSmoke &&
          !scriptSmoke &&
          !aiSmoke &&
          !originalAiSmoke &&
          !artSmoke &&
          !paletteSmoke &&
          !critterArtSmoke &&
          !artTrailerSmoke &&
          !monsterArtSmoke &&
          !followSmoke &&
          !perceptionSmoke &&
          !npcDoorsSmoke &&
          !workshop &&
          !result.error
        ) {
          const runDoorSmoke = smokeModule('door').runDoorSmoke!
          const runTownmapSmoke = smokeModule('townmap').runTownmapSmoke!
          const journal: TownmapRequestJournal = { rows: [], overflow: false }
          townmapRequestJournal = journal
          const townmaps = await runTownmapSmoke(smokeWindow.webContents, {
            testInput: process.argv.includes('--show'),
            readTownmapRequests: () => ({ rows: journal.rows.map(row => ({ ...row })), overflow: journal.overflow }),
            ...(option('--townmap-screenshot') ? { screenshotPath: option('--townmap-screenshot')! } : {}),
          }).finally(() => {
            townmapRequestJournal = null
          })
          result.townmaps = townmaps
          if (!townmaps.ok) result.error = townmaps.error || 'Townmap exploration check failed'
          if (!result.error) {
            const doors = await runDoorSmoke(smokeWindow.webContents, { testInput: process.argv.includes('--show') })
            result.doors = doors
            if (!doors.ok) result.error = doors.error || 'Door interaction check failed'
          }
        }
        if (
          !rc1HudSmoke &&
          !sourceSchematicsSmoke &&
          !sourceNativeCombatSmoke &&
          !sourceNpcHealingSmoke &&
          !sourcePcWalkSmoke &&
          !wallOcclusionSmoke &&
          !relocationSmoke &&
          !economySmoke &&
          !originalSoggSmoke &&
          !originalRegionSmoke &&
          !creationSmoke &&
          !originalTravelSmoke &&
          !travelSmoke &&
          !combatSmoke &&
          !equipmentSmoke &&
          !scriptSmoke &&
          !aiSmoke &&
          !originalAiSmoke &&
          !artSmoke &&
          !paletteSmoke &&
          !critterArtSmoke &&
          !artTrailerSmoke &&
          !monsterArtSmoke &&
          !followSmoke &&
          !perceptionSmoke &&
          !npcDoorsSmoke &&
          !workshop &&
          !result.error
        ) {
          const runCheckpointSmoke = smokeModule('checkpoint').runCheckpointSmoke!
          const checkpoint = await runCheckpointSmoke(smokeWindow.webContents, {
            testInput: process.argv.includes('--show'),
          })
          result.checkpoint = checkpoint
          if (!checkpoint.ok) result.error = checkpoint.error || 'Checkpoint check failed'
        }
        if (
          !rc1HudSmoke &&
          !sourceSchematicsSmoke &&
          !sourceNativeCombatSmoke &&
          !sourceNpcHealingSmoke &&
          !sourcePcWalkSmoke &&
          !wallOcclusionSmoke &&
          !relocationSmoke &&
          !economySmoke &&
          !originalSoggSmoke &&
          !originalRegionSmoke &&
          !creationSmoke &&
          !originalTravelSmoke &&
          !travelSmoke &&
          !combatSmoke &&
          !equipmentSmoke &&
          !scriptSmoke &&
          !aiSmoke &&
          !originalAiSmoke &&
          !artSmoke &&
          !paletteSmoke &&
          !critterArtSmoke &&
          !artTrailerSmoke &&
          !monsterArtSmoke &&
          !followSmoke &&
          !perceptionSmoke &&
          !npcDoorsSmoke &&
          !workshop &&
          !result.error
        ) {
          const runContainerSmoke = smokeModule('container').runContainerSmoke!
          const containers = await runContainerSmoke(smokeWindow.webContents, {
            testInput: process.argv.includes('--show'),
          })
          result.containers = containers
          if (!containers.ok) result.error = containers.error || 'Container inspection check failed'
        }
        if (
          !rc1HudSmoke &&
          !sourceSchematicsSmoke &&
          !sourceNativeCombatSmoke &&
          !sourceNpcHealingSmoke &&
          !sourcePcWalkSmoke &&
          !wallOcclusionSmoke &&
          !relocationSmoke &&
          !economySmoke &&
          !originalSoggSmoke &&
          !originalRegionSmoke &&
          !creationSmoke &&
          !originalTravelSmoke &&
          !travelSmoke &&
          !combatSmoke &&
          !equipmentSmoke &&
          !scriptSmoke &&
          !aiSmoke &&
          !originalAiSmoke &&
          !artSmoke &&
          !paletteSmoke &&
          !critterArtSmoke &&
          !artTrailerSmoke &&
          !monsterArtSmoke &&
          !followSmoke &&
          !perceptionSmoke &&
          !npcDoorsSmoke &&
          !workshop &&
          !result.error
        ) {
          const runPauseSmoke = smokeModule('pause').runPauseSmoke!
          const pause = await runPauseSmoke(smokeWindow.webContents, {
            testInput: process.argv.includes('--show'),
          })
          result.pause = pause
          if (!pause.ok) result.error = pause.error || 'Local pause check failed'
        }
        const screenshot = option('--game-screenshot')
        if (screenshot) {
          const file = path.resolve(screenshot)
          fs.mkdirSync(path.dirname(file), { recursive: true })
          // These diagnostics capture before disposing their presentation fixtures.
          const ownedCapture =
            rc1HudSmoke ||
            sourceSchematicsSmoke ||
            sourceNativeCombatSmoke ||
            sourceNpcHealingSmoke ||
            sourcePcWalkSmoke ||
            wallOcclusionSmoke ||
            artSmoke ||
            paletteSmoke ||
            critterArtSmoke ||
            artTrailerSmoke ||
            monsterArtSmoke ||
            relocationSmoke
          if (!ownedCapture || (!rc1HudSmoke && result.screenshot !== file && result.screenshotPath !== file))
            fs.writeFileSync(file, (await smokeWindow.webContents.capturePage()).toPNG())
          // Preserve the Lukan harness's captured bitmap hash/geometry proof.
          if (
            (!sourceLukanFloatingSmoke && !sourceNpcHealingSmoke) ||
            result.screenshotPath !== file ||
            result.screenshot === null ||
            typeof result.screenshot !== 'object'
          )
            result.screenshot = file
        }
        if (
          !sourceSchematicsSmoke &&
          !sourceNativeCombatSmoke &&
          !sourceNpcHealingSmoke &&
          !sourcePcWalkSmoke &&
          !result.error &&
          process.argv.includes('--game-lifecycle')
        ) {
          const runLocalSessionSmoke = smokeModule('local-session').runLocalSessionSmoke!
          const lifecycle = await runLocalSessionSmoke(smokeWindow.webContents)
          result.lifecycle = lifecycle
          if (!lifecycle.ok)
            result.error = lifecycle.error || lifecycle.cleanupError || 'Local session lifecycle check failed'
        }
        finishSmoke(result, result.error || null)
      })
      .catch(error => {
        recordError('game-smoke', error)
        finishSmoke(null, 'Game session check failed')
      })
    return
  }
  // Give errors from initial rendering a short opportunity to surface.
  const readyWindow = mainWindow
  smokeSettleTimer = setTimeout(async () => {
    let hasAGate = Boolean(renderer?.hasAGate)
    try {
      if (readyWindow && !readyWindow.isDestroyed() && !readyWindow.webContents.isDestroyed()) {
        hasAGate = Boolean(await readyWindow.webContents.executeJavaScript('Boolean(globalThis.AGate)'))
      }
    } catch {
      /* retain reported flag */
    }
    finishSmoke({ ...renderer, hasAGate })
  }, 400)
})
ipcMain.on('openarcanum:ui-tests-done', (event, renderer: RendererReport) => {
  if (!uiTest || smokeFinished || !mainWindow || event.sender !== mainWindow.webContents) return
  smokeSettleTimer = setTimeout(() => finishSmoke(renderer), 400)
})

app
  .whenReady()
  .then(async () => {
    if (!fs.existsSync(path.join(uiRoot, uiTest ? 'tests/index.html' : 'index.html'))) {
      throw new Error('Built Ember UI is missing. Run npm run build before launching Electron.')
    }
    await syncMainModStack(false).catch(() => {})
    protocol.handle('serve', request => {
      let isWebArchive = false
      try {
        const pathname = new URL(request.url).pathname
        isWebArchive = pathname === '/arcanum1' || pathname.startsWith('/arcanum1/')
      } catch {
        isWebArchive = false
      }
      if (isWebArchive) {
        return serveLocal(request, {
          root: path.join(projectRoot, 'data'),
          scheme: 'serve',
          host: 'app',
          index: false,
          caseInsensitive: true,
          cacheImmutable: true,
        })
      }
      return serveLocal(request, { root: uiRoot, scheme: 'serve', host: 'app', index: true })
    })
    protocol.handle('asset', request =>
      serveLocal(request, { root: config.dataPath, scheme: 'asset', caseInsensitive: true }),
    )
    session.defaultSession.setPermissionCheckHandler((contents, permission, origin, details) => {
      captureEvent({
        event: 'check',
        permission,
        origin,
        isMainFrame: details.isMainFrame,
        url: details.requestingUrl,
        mainApplication: isMainApplication(contents, details.requestingUrl),
      })
      return (
        permission === 'display-capture' && details.isMainFrame && isMainApplication(contents, details.requestingUrl)
      )
    })
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
      captureEvent({
        event: 'request',
        permission,
        isMainFrame: details.isMainFrame,
        url: details.requestingUrl,
        mainApplication: isMainApplication(contents, details.requestingUrl),
        mediaTypes: 'mediaTypes' in details ? details.mediaTypes : null,
      })
      callback(
        (permission === 'display-capture' ||
          allowSchematicSmokeMediaRequest(
            permission,
            'mediaTypes' in details ? details.mediaTypes : undefined,
            schematicOwnCapture && ownRecordingSmoke,
          )) &&
          details.isMainFrame &&
          isMainApplication(contents, details.requestingUrl),
      )
    })
    session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
      const frame = request.frame
      captureEvent({
        event: 'display',
        userGesture: request.userGesture,
        video: request.videoRequested,
        audio: request.audioRequested,
        frame: !!frame,
        mainFrame: !!frame && frame === mainWindow?.webContents.mainFrame,
        url: frame?.url,
      })
      if (
        (!automated || (ownRecordingSmoke && schematicOwnCapture)) &&
        request.userGesture &&
        request.videoRequested &&
        !request.audioRequested &&
        frame &&
        mainWindow &&
        !mainWindow.isDestroyed() &&
        frame === mainWindow.webContents.mainFrame &&
        frame === frame.top &&
        frame.url.startsWith(appUrl)
      ) {
        // Record this application's WebContents only, never an arbitrary desktop.
        callback({ video: frame })
      } else callback({})
    })
    createWindow()
    if (playtestSession) {
      playtestHarness = await startPlaytestHarness({
        sessionFile: playtestSession,
        projectRoot,
        dataPath: config.dataPath,
        uiRoot,
        getWindow: () => mainWindow,
        videoRecorder: videoProfilerRecorder,
        getDiagnostics: () => ({
          errors: [...errors],
          failedRequests: [...failedRequests],
          recentConsole: messages.slice(-25).map(m => ({ level: m.level, message: m.message })),
          localServerState: localServer.getState(),
          localServerDiagnostics: localServer.diagnostics,
        }),
        requestQuit: () => app.quit(),
      })
    }
  })
  .catch(error => {
    recordError('startup', error)
    if (automated) finishSmoke(null, 'Electron startup failed')
    else app.exit(1)
  })

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' || automated) app.quit()
})
app.on('before-quit', event => {
  if (quitReady) return
  event.preventDefault()
  if (quitting) return
  quitting = true
  Promise.resolve(videoProfilerRecorder.getStatus().active ? videoProfilerRecorder.stop('shutdown') : null)
    .catch(() => {})
    .then(() => Promise.resolve(playtestHarness?.stop()))
    .catch(() => {})
    .then(() => localSessions.invalidate({ closed: true }))
    .then(() => Promise.resolve(retailSpeechVfsInstance?.close()))
    .catch(() => {})
    .then(
      () => {
        retailSpeechVfsInstance = null
        retailSpeechVfsPromise = null
        clientScriptHost.dispose()
        assetHost.dispose()
        quitReady = true
        app.quit()
      },
      error => {
        recordError('local-server-cleanup', error)
        app.exit(1)
      },
    )
})
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && fs.existsSync(path.join(uiRoot, 'index.html'))) createWindow()
})
process.on('uncaughtException', error => {
  recordError('main-uncaught-exception', error)
  if (automated) finishSmoke(null, 'Unhandled main-process exception')
  else app.exit(1)
})
process.on('unhandledRejection', error => {
  recordError('main-unhandled-rejection', error)
  if (automated) finishSmoke(null, 'Unhandled main-process rejection')
})
