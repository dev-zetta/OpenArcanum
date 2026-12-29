// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Dual-Layer Vanilla (`Classic 1:1` / `Vanilla 1.0.7.4`) vs. `Enhanced` Modernization Contracts.
 *
 * Separates per-player client presentation choices (zero multiplayer state drift,
 * live `F9`/`F11` instant toggle) from server-authoritative gameplay & MMO ruleset
 * policies (`enhanced` by default on both client and server, selectable in Settings).
 */

export type ClientPresentationPreset = 'enhanced-hd2d' | 'classic-1074' | 'custom'

export type ClientUpscalingMode = 'pixel-aa' | 'nearest'

export type ClientHudLayoutMode = 'enhanced-widescreen' | 'classic-800x600'

export interface ClientPresentationProfile {
  readonly preset: ClientPresentationPreset
  readonly lightingAndShadows: boolean
  readonly steampunkParticles: boolean
  readonly waterReflections: boolean
  readonly upscalingMode: ClientUpscalingMode
  readonly cameraZoomEnabled: boolean
  readonly tiltShiftDof: boolean
  readonly hudLayout: ClientHudLayoutMode
  readonly tacticalOverlays: boolean
  readonly floatingCombatText: boolean
  readonly spatialReverb: boolean
  readonly dialogueSkillTags: boolean
  readonly inventoryQol: boolean
}

export const CLIENT_PRESENTATION_ENHANCED: ClientPresentationProfile = Object.freeze({
  preset: 'enhanced-hd2d',
  lightingAndShadows: true,
  steampunkParticles: true,
  waterReflections: true,
  upscalingMode: 'pixel-aa',
  cameraZoomEnabled: true,
  tiltShiftDof: true,
  hudLayout: 'enhanced-widescreen',
  tacticalOverlays: true,
  floatingCombatText: true,
  spatialReverb: true,
  dialogueSkillTags: true,
  inventoryQol: true,
})

export const CLIENT_PRESENTATION_CLASSIC: ClientPresentationProfile = Object.freeze({
  preset: 'classic-1074',
  lightingAndShadows: false,
  steampunkParticles: false,
  waterReflections: false,
  upscalingMode: 'nearest',
  cameraZoomEnabled: false,
  tiltShiftDof: false,
  hudLayout: 'classic-800x600',
  tacticalOverlays: false,
  floatingCombatText: false,
  spatialReverb: false,
  dialogueSkillTags: false,
  inventoryQol: false,
})

function matchesProfileFlags(a: ClientPresentationProfile, b: ClientPresentationProfile): boolean {
  return (
    a.lightingAndShadows === b.lightingAndShadows &&
    a.steampunkParticles === b.steampunkParticles &&
    a.waterReflections === b.waterReflections &&
    a.upscalingMode === b.upscalingMode &&
    a.cameraZoomEnabled === b.cameraZoomEnabled &&
    a.tiltShiftDof === b.tiltShiftDof &&
    a.hudLayout === b.hudLayout &&
    a.tacticalOverlays === b.tacticalOverlays &&
    a.floatingCombatText === b.floatingCombatText &&
    a.spatialReverb === b.spatialReverb &&
    a.dialogueSkillTags === b.dialogueSkillTags &&
    a.inventoryQol === b.inventoryQol
  )
}

export function resolveClientPresentationProfile(
  patch?: Partial<ClientPresentationProfile> | ClientPresentationPreset | null,
  prev: ClientPresentationProfile = CLIENT_PRESENTATION_ENHANCED,
): ClientPresentationProfile {
  if (!patch) return prev
  if (typeof patch === 'string') {
    if (patch === 'classic-1074') return CLIENT_PRESENTATION_CLASSIC
    if (patch === 'enhanced-hd2d') return CLIENT_PRESENTATION_ENHANCED
    return prev
  }

  let base = prev
  if (patch.preset === 'classic-1074') base = CLIENT_PRESENTATION_CLASSIC
  else if (patch.preset === 'enhanced-hd2d') base = CLIENT_PRESENTATION_ENHANCED

  const merged: ClientPresentationProfile = {
    preset: base.preset,
    lightingAndShadows:
      typeof patch.lightingAndShadows === 'boolean' ? patch.lightingAndShadows : base.lightingAndShadows,
    steampunkParticles:
      typeof patch.steampunkParticles === 'boolean' ? patch.steampunkParticles : base.steampunkParticles,
    waterReflections: typeof patch.waterReflections === 'boolean' ? patch.waterReflections : base.waterReflections,
    upscalingMode:
      patch.upscalingMode === 'pixel-aa' || patch.upscalingMode === 'nearest'
        ? patch.upscalingMode
        : base.upscalingMode,
    cameraZoomEnabled:
      typeof patch.cameraZoomEnabled === 'boolean' ? patch.cameraZoomEnabled : base.cameraZoomEnabled,
    tiltShiftDof: typeof patch.tiltShiftDof === 'boolean' ? patch.tiltShiftDof : base.tiltShiftDof,
    hudLayout:
      patch.hudLayout === 'enhanced-widescreen' || patch.hudLayout === 'classic-800x600'
        ? patch.hudLayout
        : base.hudLayout,
    tacticalOverlays: typeof patch.tacticalOverlays === 'boolean' ? patch.tacticalOverlays : base.tacticalOverlays,
    floatingCombatText:
      typeof patch.floatingCombatText === 'boolean' ? patch.floatingCombatText : base.floatingCombatText,
    spatialReverb: typeof patch.spatialReverb === 'boolean' ? patch.spatialReverb : base.spatialReverb,
    dialogueSkillTags:
      typeof patch.dialogueSkillTags === 'boolean' ? patch.dialogueSkillTags : base.dialogueSkillTags,
    inventoryQol: typeof patch.inventoryQol === 'boolean' ? patch.inventoryQol : base.inventoryQol,
  }

  const inferredPreset: ClientPresentationPreset = matchesProfileFlags(merged, CLIENT_PRESENTATION_CLASSIC)
    ? 'classic-1074'
    : matchesProfileFlags(merged, CLIENT_PRESENTATION_ENHANCED)
      ? 'enhanced-hd2d'
      : 'custom'

  return Object.freeze({
    ...merged,
    preset: inferredPreset,
  })
}

export function toggleClientPresentationPreset(current: ClientPresentationProfile): ClientPresentationProfile {
  return current.preset === 'classic-1074' ? CLIENT_PRESENTATION_ENHANCED : CLIENT_PRESENTATION_CLASSIC
}

export function formatClientPresentationLabel(preset: ClientPresentationPreset): string {
  if (preset === 'classic-1074') return 'Classic 1:1'
  if (preset === 'custom') return 'Custom'
  return 'Enhanced HD-2D'
}

export {
  SERVER_RULESET_ENHANCED,
  SERVER_RULESET_PERSISTENT_WORLD,
  SERVER_RULESET_VANILLA_1074,
  presetToServerRulesetPolicy,
  resolveServerRulesetPolicy,
  type ServerRulesPreset,
  type ServerRulesetPolicy,
} from './character/MultiplayerPvpRules'
import type { ServerRulesPreset } from './character/MultiplayerPvpRules'

export function formatServerRulesetLabel(preset: ServerRulesPreset): string {
  if (preset === 'vanilla-1074') return 'Vanilla 1.0.7.4'
  if (preset === 'persistent-world') return 'Persistent World'
  return 'Enhanced'
}

export function parseServerRulesetLabel(label: string): ServerRulesPreset {
  const norm = label.trim().toLowerCase()
  if (norm.includes('vanilla') || norm.includes('1.0.7.4') || norm === 'vanilla-1074') return 'vanilla-1074'
  if (norm.includes('persistent') || norm.includes('mmo') || norm === 'persistent-world') return 'persistent-world'
  return 'enhanced'
}
