// SPDX-License-Identifier: GPL-3.0-or-later
import type { VisualClass } from '../shared/entity/components/Visual'
import { snapshotVisual } from './SpriteVisual'

/** Authored owned-combat presentation policy, not native status semantics.
 * Logical Hit uses the source Stunned role; terminal bodies use FallDown.
 * Real source ART normalization requires Default/fists for Stunned and no
 * weapon/shield for FallDown. No-weapon Attack selects the actual fist ART.
 * The descriptor is detached: equipment/current source selectors stay intact,
 * so returning to Stand/Walk/Run restores the baseline without a state write.
 * Asset admission must supply every reached role; this never falls back to Stand.
 */
export const OWNED_COMBAT_PRESENTATION_PROFILE = 'owned-source-combat-presentation-v1'
export function ownedCombatSpriteVisual(visual: VisualClass, ownedCombat: boolean): VisualClass {
  if (
    !ownedCombat ||
    visual.artIdentityVersion !== 1 ||
    visual.resourcePath !== undefined ||
    !['Critter', 'Monster', 'UniqueNpc'].includes(visual.type || '')
  )
    return visual
  if (visual.animation === 'Attack' && visual.weapon === 'Unarmed')
    return { ...snapshotVisual(visual), weapon: 'Default' }
  if (visual.animation === 'Hit')
    return { ...snapshotVisual(visual), animation: 'Stunned', weapon: 'Default', shield: 'None' }
  if (visual.animation === 'Unconscious' || visual.animation === 'Death')
    return { ...snapshotVisual(visual), animation: 'FallDown', weapon: 'Unarmed', shield: 'None' }
  return visual
}
