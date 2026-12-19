// SPDX-License-Identifier: GPL-3.0-or-later
import type { VisualClass } from '../shared/entity/components/Visual'

// Converted instances may inherit these values through Prototype's get trap;
// spreading the descriptor would copy only its sparse instance overrides.
// Capture the render contract by reading properties, without circular engine refs.
export function snapshotVisual(source: Record<string, unknown>): VisualClass {
  const visual: VisualClass = {}
  for (const key of [
    'type',
    'name',
    'category',
    'subcat',
    'number',
    'race',
    'gender',
    'armor',
    'shield',
    'weapon',
    'animation',
    'version',
    'side',
    'stage',
    'frame',
    'rotation',
    'part',
    'display',
    'layer',
    'flipped',
    'variant',
    'palette',
    'artIdentityVersion',
    'resourcePath',
    'rawId',
    'authoritativeBodyContentIdentity',
  ]) {
    const value = source[key]
    if (value !== undefined) visual[key] = value
  }
  for (const key of ['start', 'end'] as const) {
    const value = source[key]
    if (value && typeof value === 'object') {
      const transition = value as Record<string, unknown>
      visual[key] = { category: transition.category, version: transition.version }
    }
  }
  visual.stage ??= 'North'
  return visual
}
