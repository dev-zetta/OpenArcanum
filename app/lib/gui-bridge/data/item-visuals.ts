// SPDX-License-Identifier: GPL-3.0-or-later
import type { GameClient } from '../../../types/runtime'
import { preloadDynamicIconUrls } from '../../ui-sprite-cache'
import type { ResolvedItemVisual } from '../types'

/**
 * Decodes a Troika `Item.invAid` (ArtType 6 = Item) into its exact `art/item/item_inven.mes`
 * icon index using the Ghidra-verified `OriginalVisualArt.cts` bitfield layout.
 */
export function decodeItemInvAidToIconIndex(invAid: number | undefined): number | null {
  if (typeof invAid !== 'number' || !Number.isInteger(invAid) || invAid <= 0) return null
  const raw = invAid >>> 0
  const artType = (raw >>> 28) & 0xf
  if (artType !== 6) return null
  const itemNumber = (raw >>> 17) & 2047
  const subtype = (raw >>> 6) & 15
  const itemType = raw & 15
  const coverage = (raw >>> 14) & 7
  let key = itemNumber + 20 * (subtype + 50 * itemType)
  if (itemType === 2 && coverage !== 0) key += 20 * (5 * coverage + 10)
  return key
}

function recordItemVisualFallback(detail: string): void {
  const g = globalThis as {
    __oaFallbackTelemetry?: {
      actorAtlasFallbacks: number
      actorAtlasRecent: string[]
      missingWorldPropClips: number
      missingWorldPropRecent: string[]
      heuristicItemIconFallbacks: number
      heuristicItemIconRecent: string[]
    }
  }
  const t = (g.__oaFallbackTelemetry ??= {
    actorAtlasFallbacks: 0,
    actorAtlasRecent: [],
    missingWorldPropClips: 0,
    missingWorldPropRecent: [],
    heuristicItemIconFallbacks: 0,
    heuristicItemIconRecent: [],
  })
  t.heuristicItemIconFallbacks++
  if (t.heuristicItemIconRecent.length < 32 && !t.heuristicItemIconRecent.includes(detail)) {
    t.heuristicItemIconRecent.push(detail)
  }
}

export function resolveItemVisual(
item: { label: string; prototypeId?: number; invAid?: number },
guiManager: GameClient['guiManager'],
): ResolvedItemVisual {
  const mgr = guiManager
  const invIconIdx = decodeItemInvAidToIconIndex(item.invAid)
  const directMeta = invIconIdx !== null ? mgr.getItemIcon?.(invIconIdx) : undefined
  if (!directMeta && item.prototypeId !== undefined) {
    recordItemVisualFallback(`proto:${item.prototypeId}:${item.label}`)
  }
  const lower = item.label.toLowerCase()
  const fallbackIdx =
    lower.includes('gold') || lower.includes('coin')
      ? 3000
      : lower.includes('lockpick')
        ? 9010
        : lower.includes('passport') ||
            lower.includes('matchbook') ||
            lower.includes('note') ||
            lower.includes('letter') ||
            lower.includes('book') ||
            lower.includes('schematic') ||
            lower.includes('journal')
          ? 8008
          : lower.includes('newspaper') || lower.includes('tarantian')
            ? 8006
            : lower.includes('camera')
              ? 9052
              : lower.includes('large capacitor')
                ? 9035
                : lower.includes('capacitor')
                  ? 9029
                  : lower.includes('filament')
                    ? 9032
                    : lower.includes('metal plate')
                      ? 9028
                      : lower.includes('metal shaving')
                        ? 9054
                        : lower.includes('metal casing')
                          ? 9109
                          : lower.includes('metal can')
                            ? 9106
                            : lower.includes('sheet metal')
                              ? 9064
                              : lower.includes('dwarven steel')
                                ? 4100
                                : lower.includes('steel')
                                  ? 9065
                                  : lower.includes('hilt') || lower.includes('guard')
                                    ? 9027
                                    : lower.includes('wine') ||
                                        lower.includes('whiskey') ||
                                        lower.includes('brandy') ||
                                        lower.includes('ale') ||
                                        lower.includes('rum')
                                      ? 4009
                                      : lower.includes('ring')
                                        ? lower.includes('bates') || lower.includes('strange silver')
                                          ? 2702
                                          : lower.includes('void')
                                            ? 2714
                                            : lower.includes('copper')
                                              ? 2706
                                              : lower.includes('charged')
                                                ? 2703
                                                : lower.includes('diamond')
                                                  ? 2713
                                                  : 2700
                                        : lower.includes('amulet') ||
                                            lower.includes('medallion') ||
                                            lower.includes('necklace')
                                          ? 2802
                                          : lower.includes('dagger') || lower.includes('knife')
                                            ? 40
                                            : lower.includes('staff') || lower.includes('wand') || lower.includes('rod')
                                              ? /mage|arcane|mystic|arronax|magic/i.test(lower)
                                                ? 266
                                                : 260
                                              : lower.includes('axe') || lower.includes('cleaver')
                                                ? 80
                                                : lower.includes('hammer')
                                                  ? 100
                                                  : lower.includes('mace') || lower.includes('club') || lower.includes('flail')
                                                    ? 101
                                                    : lower.includes('bow')
                                                      ? lower.includes('elven')
                                                        ? 162
                                                        : 160
                                                      : lower.includes('boomerang') || lower.includes('chakram')
                                                        ? 20
                                                        : lower.includes('2h') || lower.includes('greatsword')
                                                          ? 60
                                                          : lower.includes('sword') ||
                                                              lower.includes('blade') ||
                                                              lower.includes('rapier') ||
                                                              lower.includes('scimitar')
                                                            ? 49
                                                            : lower.includes('rifle') || lower.includes('carbine')
                                                              ? 201
                                                              : lower.includes('gun') ||
                                                                  lower.includes('pistol') ||
                                                                  lower.includes('revolver') ||
                                                                  lower.includes('flintlock')
                                                                ? 120
                                                                : lower.includes('bullet')
                                                                  ? 1020
                                                                  : lower.includes('arrow')
                                                                    ? 1000
                                                                    : lower.includes('robe') ||
                                                                        lower.includes('cloak') ||
                                                                        lower.includes('tunic') ||
                                                                        lower.includes('garb') ||
                                                                        lower.includes('vestment')
                                                                      ? /arcane|magic|mystic|arronax/i.test(lower)
                                                                        ? 2104
                                                                        : 2100
                                                                      : lower.includes('smoking jacket') || lower.includes('tuxedo')
                                                                        ? 2160
                                                                        : lower.includes('jacket') ||
                                                                            lower.includes('suit') ||
                                                                            lower.includes('coat') ||
                                                                            lower.includes('dress') ||
                                                                            lower.includes('vest')
                                                                          ? 2020
                                                                          : lower.includes('helmet') || lower.includes('helm')
                                                                            ? 2400
                                                                            : lower.includes('hat') ||
                                                                                /\bcap\b/.test(lower) ||
                                                                                lower.includes('chapeau')
                                                                              ? 2406
                                                                              : lower.includes('glove') ||
                                                                                  lower.includes('gauntlet')
                                                                                ? 2503
                                                                                : lower.includes('shoe')
                                                                                  ? 2603
                                                                                  : lower.includes('boot')
                                                                                    ? /metal|plate|iron|steel|greave|dwarven|machined/i.test(lower)
                                                                                      ? 2600
                                                                                      : 2603
                                                                                    : lower.includes('shield')
                                                                                      ? 2300
                                                                                      : lower.includes('armor') ||
                                                                                          lower.includes('leather') ||
                                                                                          lower.includes('mail') ||
                                                                                          /\bplate\b/.test(lower)
                                                                                        ? 2040
                                                                        : lower.includes('key')
                                                                          ? 6000
                                                                          : lower.includes('pure ore')
                                                                            ? 9063
                                                                            : lower.includes('dwarven ore')
                                                                              ? 9057
                                                                              : lower.includes('iron ore') ||
                                                                                  lower.includes('ore')
                                                                                ? 9061
                                                                                : lower.includes('charcoal')
                                                                                  ? 9111
                                                                                  : lower.includes('coal')
                                                                                    ? 9093
                                                                                    : lower.includes('lantern')
                                                                                      ? 9052
                                                                                      : lower.includes('wire')
                                                                                        ? 9060
                                                                                        : lower.includes(
                                                                                              'black powder',
                                                                                            )
                                                                                          ? 9041
                                                                                          : lower.includes(
                                                                                                'saltpeter',
                                                                                              )
                                                                                            ? 9101
                                                                                            : lower.includes(
                                                                                                  'chassis',
                                                                                                )
                                                                                              ? 9045
                                                                                              : lower.includes(
                                                                                                    'barrel',
                                                                                                  )
                                                                                                ? 9117
                                                                                                : lower.includes(
                                                                                                      'large spring',
                                                                                                    )
                                                                                                  ? 9009
                                                                                                  : lower.includes(
                                                                                                        'spring',
                                                                                                      )
                                                                                                    ? 9013
                                                                                                    : lower.includes(
                                                                                                          'large gear',
                                                                                                        )
                                                                                                      ? 9008
                                                                                                      : lower.includes(
                                                                                                            'gear',
                                                                                                          )
                                                                                                        ? 9027
                                                                                                        : lower.includes(
                                                                                                              'ginka',
                                                                                                            )
                                                                                                          ? 4012
                                                                                                          : lower.includes(
                                                                                                                'kadura',
                                                                                                              )
                                                                                                            ? 4013
                                                                                                            : lower.includes(
                                                                                                                  'coca',
                                                                                                                )
                                                                                                              ? 4005
                                                                                                              : lower.includes(
                                                                                                                    'tobacco',
                                                                                                                  )
                                                                                                                ? 4017
                                                                                                                : lower.includes(
                                                                                                                      'fatigue restorer',
                                                                                                                    )
                                                                                                                  ? 4009
                                                                                                                  : lower.includes(
                                                                                                                        'venom',
                                                                                                                      )
                                                                                                                    ? 4018
                                                                                                                    : lower.includes(
                                                                                                                          'carbolic',
                                                                                                                        )
                                                                                                                      ? 4024
                                                                                                                      : lower.includes(
                                                                                                                            'bromide',
                                                                                                                          )
                                                                                                                        ? 9098
                                                                                                                        : lower.includes(
                                                                                                                              'stearic',
                                                                                                                            )
                                                                                                                          ? 9115
                                                                                                                          : lower.includes(
                                                                                                                                'pill',
                                                                                                                              ) ||
                                                                                                                              lower.includes(
                                                                                                                                'sulfur',
                                                                                                                              )
                                                                                                                            ? 4036
                                                                                                                            : lower.includes(
                                                                                                                                  'catalyst',
                                                                                                                                )
                                                                                                                              ? 4077
                                                                                                                              : lower.includes(
                                                                                                                                    'root',
                                                                                                                                  ) ||
                                                                                                                                  lower.includes(
                                                                                                                                    'stem',
                                                                                                                                  ) ||
                                                                                                                                  lower.includes(
                                                                                                                                    'herb',
                                                                                                                                  ) ||
                                                                                                                                  lower.includes(
                                                                                                                                    'leaf',
                                                                                                                                  ) ||
                                                                                                                                  lower.includes(
                                                                                                                                    'flower',
                                                                                                                                  ) ||
                                                                                                                                  lower.includes(
                                                                                                                                    'witchbane',
                                                                                                                                  )
                                                                                                                                ? 4014
                                                                                                                                : lower.includes(
                                                                                                                                      'salve',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'potion',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'heal',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'elixir',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'tonic',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'liquid',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'acid',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'poison',
                                                                                                                                    )
                                                                                                                                  ? 4000
                                                                                                                                  : 4001
  const meta = directMeta ?? mgr.getItemIcon?.(fallbackIdx) ?? mgr.getItemIcon?.(4000) ?? mgr.getItemIcon?.(20)
  const width = meta?.width ?? 28
  const height = meta?.height ?? 28
  const cols = Math.max(1, Math.min(4, Math.ceil(width / 32)))
  const rows = Math.max(1, Math.min(5, Math.ceil(height / 32)))
  const url = meta?.assetUrl ?? null
  if (url) preloadDynamicIconUrls([url])
  return {
    url,
    width,
    height,
    cols,
    rows,
  }
}
