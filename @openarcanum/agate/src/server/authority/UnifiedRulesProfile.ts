// SPDX-License-Identifier: GPL-3.0-or-later
import type { ModuleManifest, ModuleRulesProfile } from '../../shared/modules/ModuleManifest'

export interface UnifiedRulesProfile {
  readonly profile: ModuleRulesProfile
  readonly nativeMovement: boolean
  readonly nativeCombat: boolean
  readonly nativeMagicTech: boolean
  readonly nativeBarter: boolean
  readonly nativeStealth: boolean
  readonly nativeCalendar: boolean
  readonly multiplayerCapable: boolean
}

/**
 * Resolves the unified Beta ruleset from a validated module manifest, replacing
 * Alpha's fragmented per-feature CLI opt-in flags with a single coherent
 * module-declared profile.
 */
export function resolveUnifiedRulesProfile(manifest: ModuleManifest | null): UnifiedRulesProfile {
  if (manifest?.rulesProfile === 'source-native-unified-v1') {
    return Object.freeze({
      profile: 'source-native-unified-v1',
      nativeMovement: true,
      nativeCombat: true,
      nativeMagicTech: true,
      nativeBarter: true,
      nativeStealth: true,
      nativeCalendar: true,
      multiplayerCapable: true,
    })
  }
  return Object.freeze({
    profile: 'owned-workshop-v1',
    nativeMovement: false,
    nativeCombat: false,
    nativeMagicTech: false,
    nativeBarter: false,
    nativeStealth: false,
    nativeCalendar: false,
    multiplayerCapable: true,
  })
}
