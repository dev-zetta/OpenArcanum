// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Sub-map portal & scenery transition catalog backed by external moddable
 * `data/rules/submap_transitions.json` + `db-overrides/transitions/<id>.json`.
 */
import { matchSubMapTransitionRecord } from '@openarcanum/agate/moddable-rules'

export interface SubMapTransition {
  readonly id?: string
  readonly objectName: string
  readonly targetMapId: string
  readonly tileX: number
  readonly tileY: number
  readonly label: string
}

export function lookupSubMapTransition(ent: unknown, fallbackMapId = ''): SubMapTransition | null {
  const matched = matchSubMapTransitionRecord(ent, fallbackMapId)
  if (!matched) return null
  return {
    id: matched.id,
    objectName: matched.objectName,
    targetMapId: matched.targetMapId,
    tileX: matched.tileX,
    tileY: matched.tileY,
    label: matched.label,
  }
}
