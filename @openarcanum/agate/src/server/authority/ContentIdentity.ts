import { createHash } from 'node:crypto'
import path from 'node:path'

export const CHECKPOINT_RULES_VERSION =
  'movement-doors-ownership-attributes-weight-scripts-ai-equipment-combat-travel-creation-original-regions-dialogue-party-generators-calendar-social-campaign-merchant-items-containers-ground-tile-sector-follower-terrain-scripts-townmaps-relocations-jump-points-object-lights-object-terrain-runtime-references-source-ground-order-light-population-townmap-notes-skill-purchases-script-health-recovery-potions-eye-candy-item-decay-canonical-resources-item-spell-goals-live-casting-cancellation-realtime-actions-source-spell-world-source-pc-idle-checkpoints-junk-pile-maintenance-ordinary-item-actions-native-dialogue-rewards-original-script-loops-actor-metadata-native-vicinity-source-npc-idle-checkpoints-scalar-null-selectors-talk-hooks-queued-actor-turns-shared-animation-scheduler-npc-run-checkpoints-npc-movement-registry-source-equipment-source-npc-recurring-agendas-native-npc-pickup-targets-original-apprentice-training-source-pc-resting-standalone-source-resources-source-pc-nonfatal-script-damage-active-native-npc-healing-checkpoints-authoritative-ammunition-defender-attack-payload-portal-frame-data-concurrent-tasks-use-object-move-near-source-npc-portal-approach-script-portal-toggle-item-use-request-source-locks-starting-clothing-native-placement-pc-corpse-expiry-npc-catalog-body-npc-death-checkpoints-npc-corpse-retirement-native-npc-gold-carry-native-pc-combat-mode-pc-action-requests-pc-strike-callbacks-pc-impact-experience-pc-strike-cleanup-npc-counterattack-pc-damage-npc-pc-attack-checkpoints-pc-strike-checkpoints-pc-attack-cancellation-npc-self-melee-pc-self-melee-pc-knockdown-npc-pc-knockdown-pc-attack-approach-planning-native-move-cancel-failure-portals-probe-native-windows-active-pc-action-checkpoints-public-native-attack-approach-npc-critical-knockdown-scripted-dialogue-native-admission-player-interruption-pc-turn-dialogue-combat-exit-authority-vicinity-source-racial-reactions-native-dialogue-session-offer-projection-native-talk-heartbeat-vicinity-scroll-distance-force-cancel-live-npc-destruction-newspaper-queue-publication-native-timer-order-newspaper-item-reading-written-text-stream-native-item-headers-map-discovery-written-bitmap-reader-script-presentations-written-starts-manual-expertise-technical-degrees-original-schematics-found-reading-canonical-critter-effects-resource-maximum-effects-causal-death-maxima-projectile-witness-alerts-native-inventory-header8-native-resource-healing-native-no-stack-invigorator-component-runtime-spell-run-events-retained-lifetime-timer-dispatch-timed-resource-components-timed-spell-forward-reverse-expiry-native-invigorator-item-use-source-self-casting-source-spell-batch-frames-native-pc-movement-native-player-running-fatigue-player-exhaustion-recovery-interruption-unconscious-healing-combat-death-getup-damage-wake-death-projectile-pending-falldown-projectile-exit-getup-entry-quest-alignment-follower-leader-check-noncombat-phase-follower-runtime-speech-facing-pose-art-standing-capture-queued-turn-party-composition-live-follower-speech-turn-request-source-actor-state-npc-admission-source-pc-dialogue-turns-independent-conversations-follower-interruption-door-navigation-player-walk-dialogue-source-combat-exit-read-independent-pc-stance-checkpoints-independent-combat-walk-source-pc-fatigue-running-independent-pc-attack-requests-duplicates-replacements-crowding-source-npc-experience-selected-strike-independent-npc-resources-independent-npc-bodies-scr133-v214'

interface JsonLoader {
  loadJsonFile(filename: string, ...args: unknown[]): Promise<unknown>
}

interface ContentCaptureContext {
  readonly loader: JsonLoader
  readonly original: JsonLoader['loadJsonFile']
  readonly wrapped: JsonLoader['loadJsonFile']
  readonly readBytes: (filename: string) => Promise<unknown>
  assertActive(): void
  resolve(filename: string): string
}
const contentCaptures = new WeakMap<object, ContentCaptureContext>()
/** Pure receipt/loader/phase check. This grants no source profile by itself. */
export function assertActiveContentIdentity(
  capture: unknown,
  loader: JsonLoader,
  original?: JsonLoader['loadJsonFile'],
): void {
  const context = capture && typeof capture === 'object' ? contentCaptures.get(capture) : undefined
  if (!context || context.loader !== loader || (original !== undefined && context.original !== original))
    throw new Error('Foreign captured content reader')
  context.assertActive()
}
function activeCapture(capture: unknown, loader: JsonLoader): ContentCaptureContext {
  assertActiveContentIdentity(capture, loader)
  return contentCaptures.get(capture as object)!
}
/** These reads stay within the exact active capture and its data root. The
 * source-specific caller must separately authenticate its real AssetLoader. */
export async function readCapturedContentJson(
  capture: unknown,
  loader: JsonLoader,
  filename: string,
): Promise<unknown> {
  const context = activeCapture(capture, loader),
    resolved = context.resolve(filename)
  const value = await context.wrapped.call(loader, resolved)
  context.assertActive()
  return value
}
export async function readCapturedContentBytes(
  capture: unknown,
  loader: JsonLoader,
  filename: string,
): Promise<unknown> {
  const context = activeCapture(capture, loader),
    value = await context.readBytes(context.resolve(filename))
  context.assertActive()
  return value
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [key, canonical((value as Record<string, unknown>)[key])]),
    )
  }
  return value
}

// Fingerprint the JSON the authority actually loads, including loose overlays
// and the player template. Texture archives and ZIP timestamps do not affect
// this identity. Capture before legacy prototype loading mutates raw objects.
export function captureContentIdentity(loader: JsonLoader, { dataPath }: { dataPath?: string } = {}) {
  const original = loader.loadJsonFile
  const root = dataPath === undefined ? null : path.resolve(dataPath)
  const records = new Map<string, string>()
  let pending = 0
  let finished = false
  const digest = (mapId: string) => {
    const hash = createHash('sha256')
    hash.update(JSON.stringify(['openarcanum-content-v1', CHECKPOINT_RULES_VERSION, mapId]))
    for (const entry of [...records].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)))
      hash.update(JSON.stringify(entry))
    return hash.digest('hex')
  }
  const wrapped = async function (this: JsonLoader, filename: string, ...args: unknown[]) {
    pending++
    try {
      const data = await original.call(this, filename, ...args)
      let name = String(filename)
      if (root && path.isAbsolute(name)) {
        name = path.relative(root, name)
        if (name === '..' || name.startsWith(`..${path.sep}`) || path.isAbsolute(name)) {
          throw new Error('Converted JSON resolved outside the authoritative data root')
        }
      }
      const key = name.replaceAll('\\', '/').replace(/^\.\//, '')
      const encoded = JSON.stringify(data === undefined ? { missing: true } : { data: canonical(data) })
      if (records.has(key) && records.get(key) !== encoded) {
        throw new Error('Converted content changed while loading the authoritative world')
      }
      records.set(key, encoded)
      return data
    } finally {
      pending--
    }
  }
  loader.loadJsonFile = wrapped
  const capturedJsonDescriptor = Object.getOwnPropertyDescriptor(loader, 'loadJsonFile')
  const capture = {
    /** Pins the documents loaded so far without closing capture. Startup
     * allocations must remain distinct from the original loaded instances. */
    snapshotIdentity(mapId: string) {
      if (finished || pending || !records.size || typeof mapId !== 'string' || !mapId) {
        throw new Error('Authoritative content identity is not ready')
      }
      return digest(mapId)
    },
    finish(mapId: string) {
      if (finished || pending || !records.size || typeof mapId !== 'string' || !mapId) {
        throw new Error('Authoritative content identity is not ready')
      }
      finished = true
      if (loader.loadJsonFile === wrapped) loader.loadJsonFile = original
      return digest(mapId)
    },
  }
  const fileLoader = loader as JsonLoader & { loadFile?: (filename: string) => Promise<unknown> }
  let originalFile: typeof fileLoader.loadFile,
    fileBound = false
  const assertActive = () => {
    if (
      finished ||
      !capturedJsonDescriptor ||
      Object.getOwnPropertyDescriptor(loader, 'loadJsonFile')?.value !== wrapped ||
      (fileBound && fileLoader.loadFile !== originalFile)
    )
      throw new Error('Captured content reader finalized or replaced')
  }
  contentCaptures.set(capture, {
    loader,
    original,
    wrapped,
    assertActive,
    resolve(filename) {
      assertActive()
      if (
        !root ||
        typeof filename !== 'string' ||
        !filename ||
        filename.length > 1024 ||
        /[\\:\x00-\x1f\x7f]/.test(filename) ||
        filename.split('/').some(part => !part || part === '.' || part === '..')
      )
        throw new Error('Captured content requires a bounded relative path and data root')
      return path.join(root, filename)
    },
    async readBytes(filename) {
      assertActive()
      if (!fileBound) {
        originalFile = fileLoader.loadFile
        fileBound = true
      }
      if (typeof originalFile !== 'function') throw new Error('Captured loader has no byte reader')
      pending++
      try {
        const value = await originalFile.call(loader, filename)
        assertActive()
        return value
      } finally {
        pending--
      }
    },
  })
  return capture
}
