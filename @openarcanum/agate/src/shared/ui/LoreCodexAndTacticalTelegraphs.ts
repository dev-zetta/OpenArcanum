// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Wave M2: Inline Arcanum World Lore Codex, Authentic `.dlg` Skill-Check Tag Extractor,
 * and Turn-Based Tactical AP / AoE Telegraph Helpers.
 */

export const TROIKA_DIALOGUE_SKILL_BY_INDEX: readonly { readonly id: string; readonly label: string }[] = Object.freeze([
  { id: 'bow', label: 'Bow' },
  { id: 'dodge', label: 'Dodge' },
  { id: 'melee', label: 'Melee' },
  { id: 'throwing', label: 'Throwing' },
  { id: 'backstab', label: 'Backstab' },
  { id: 'pick-pocket', label: 'Pick Pocket' },
  { id: 'prowling', label: 'Prowling' },
  { id: 'spot-trap', label: 'Spot Trap' },
  { id: 'gambling', label: 'Gambling' },
  { id: 'haggle', label: 'Haggle' },
  { id: 'heal', label: 'Heal' },
  { id: 'persuasion', label: 'Persuasion' },
  { id: 'repair', label: 'Repair' },
  { id: 'firearms', label: 'Firearms' },
  { id: 'pick-locks', label: 'Pick Locks' },
  { id: 'disarm-traps', label: 'Disarm Traps' },
])

export interface LoreCodexEntry {
  readonly term: string
  readonly title: string
  readonly summary: string
}

export const ARCANUM_LORE_CODEX: readonly LoreCodexEntry[] = Object.freeze([
  {
    term: 'Vendigroth',
    title: 'Vendigroth Wastes',
    summary:
      'An ancient, technologically advanced civilization in northern Arcanum that vanished millennia ago during the Age of Legends.',
  },
  {
    term: 'IFS Zephyr',
    title: 'I.F.S. Zephyr',
    summary:
      'The maiden luxury passenger dirigible of the Tarant–Caladon airship line, downed over the Stonewall Range above Shrouded Hills.',
  },
  {
    term: 'Gilbert Bates',
    title: 'Gilbert Bates',
    summary:
      'Celebrated father of the Steam Engine and wealthiest industrialist in Tarant, residing within the guarded Bates Mansion.',
  },
  {
    term: 'Donn Throgg',
    title: 'Donn Throgg',
    summary:
      'Charismatic half-orc labor organizer rallying factory workers inside the Bates Factory complex in Tarant.',
  },
  {
    term: 'Nasrudin',
    title: 'Nasrudin',
    summary:
      'Legendary Elven archmage of the Elven Council who defeated Arronax during the great war of the Age of Legends and inspired the Panarii faith.',
  },
  {
    term: 'Arronax',
    title: 'Arronax',
    summary:
      'Destructive Elven mage of the Age of Legends banished to the Void by the Elven Council following the ruin of Vendigroth.',
  },
  {
    term: 'Unified Kingdom',
    title: 'The Unified Kingdom',
    summary:
      'Industrial union centered in Tarant, combining human parliamentary commerce, steam railroads, and Dwarven/Gnomish capital.',
  },
  {
    term: 'Tarant',
    title: 'City of Tarant',
    summary:
      'Capital of the Unified Kingdom—a sprawling metropolis of coal-fired factories, steam trains, universities, and aristocratic intrigue.',
  },
  {
    term: 'Shrouded Hills',
    title: 'Shrouded Hills',
    summary:
      'Remote mining village at the foot of the Stonewall Range governed by Constable Owens, near the Bessie Toone Mine.',
  },
  {
    term: 'Caladon',
    title: 'Kingdom of Caladon',
    summary:
      'Prosperous western coastal monarchy on the Razor Pointe peninsula housing the High Temple of the Panarii.',
  },
  {
    term: 'Dernholm',
    title: 'Dernholm & Cumbria',
    summary:
      'Feudal seat of King Praetor of Cumbria—once a proud knightly realm, weakened after losing magick-vs-steam wars against Tarant.',
  },
  {
    term: 'Quintarra',
    title: 'Quintarra',
    summary:
      'Hidden canopy capital of the Elves deep within the Glimmering Forest, ruled by the Silver Lady and steeped in ancient magick.',
  },
  {
    term: 'Tulla',
    title: 'Tulla',
    summary:
      'Secluded desert enclave of the sixteen Colleges of Magick beyond the Vendigroth Wastes where master mages study arcane law.',
  },
  {
    term: 'Wheel Clan',
    title: 'The Wheel Clan',
    summary:
      'Isolationist Dwarven mountain stronghold beneath Mount Kree, dedicated to stonecraft and the philosophy of Stone and Shape.',
  },
  {
    term: 'Black Mountain Clan',
    title: 'Black Mountain Clan',
    summary:
      'Lost Dwarven clan whose abrupt disappearance from their Stonewall mines remains a closely guarded mystery.',
  },
  {
    term: 'Panarii',
    title: 'The Panarii Religion',
    summary:
      'Dominant faith across Arcanum venerating Nasrudin and awaiting the prophesied return of the Living One.',
  },
  {
    term: 'Molochean Hand',
    title: 'The Molochean Hand',
    summary:
      'Secretive brotherhood of assassins wearing distinctive red-eyed amulets, hunting survivors of the IFS Zephyr.',
  },
  {
    term: 'P. Schuyler & Sons',
    title: 'P. Schuyler & Sons',
    summary:
      'Reclusive Tarant jewelers whose hallmark "G.B." appears on the brass-and-silver ring recovered at the Crash Site.',
  },
  {
    term: 'Ashbury',
    title: 'Port of Ashbury',
    summary:
      'Eastern coastal town east of Tarant, troubled by nearby necromantic unrest and renowned for philosophical debates.',
  },
  {
    term: 'Derian-Ka',
    title: 'The Derian-Ka',
    summary:
      'Ancient order of necromancers from the Age of Legends who treated death and spirit-binding as rigorous natural law.',
  },
])

function escapeAttr(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

const LORE_TERM_LOOKUP = new Map<string, LoreCodexEntry>(
  ARCANUM_LORE_CODEX.map(entry => [entry.term.toLowerCase(), entry]),
)

const LORE_REGEX = new RegExp(
  `\\b(${ARCANUM_LORE_CODEX.map(e => e.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length)
    .join('|')})\\b`,
  'gi',
)

/**
 * Wraps known Arcanum lore terms inside already-escaped HTML text with hover codex tooltips.
 * Avoids matching inside HTML tags/attributes by splitting on `<...>` tag tokens first.
 * Returns `escapedHtml` untouched when `enabled === false` (`Classic 1:1`).
 */
export function annotateHtmlWithLoreCodex(escapedHtml: string, enabled: boolean): string {
  if (!enabled || !escapedHtml) return escapedHtml
  const seen = new Set<string>()
  const segments = escapedHtml.split(/(<[^>]*>)/g)
  return segments
    .map(segment => {
      if (segment.startsWith('<') && segment.endsWith('>')) return segment
      return segment.replace(LORE_REGEX, match => {
        const key = match.toLowerCase()
        const entry = LORE_TERM_LOOKUP.get(key)
        if (!entry || seen.has(key)) return match
        seen.add(key)
        return `<span class="oa-lore-term" title="${escapeAttr(`${entry.title} — ${entry.summary}`)}">${match}</span>`
      })
    })
    .join('')
}

const STAT_ABBR: Readonly<Record<string, string>> = {
  st: 'STR',
  dx: 'DEX',
  cn: 'CON',
  be: 'BE',
  iq: 'INT',
  wp: 'WP',
  pe: 'PER',
}

/**
 * Extracts human-readable skill/attribute/aptitude check badges directly from
 * authentic Troika `.dlg` condition strings (`ps`, `sk`, `tr`, `ch`, `iq`, `ma`, `ta`, `$$`).
 */
export function extractRetailDialogueCheckTags(conditions?: string, iq?: number): readonly string[] {
  const tags: string[] = []
  const pushUnique = (tag: string) => {
    if (tag && !tags.includes(tag)) tags.push(tag)
  }

  if (typeof iq === 'number') {
    if (iq >= 11) pushUnique(`INT ${iq}`)
    else if (iq < 0) pushUnique('Low INT')
  }

  if (conditions && conditions.trim()) {
    const clauses = conditions
      .split(',')
      .map(c => c.trim())
      .filter(Boolean)

    for (const clause of clauses) {
      const psM = /^ps\s*(-?\d+)$/i.exec(clause)
      if (psM) {
        const val = Number(psM[1])
        if (val > 0) pushUnique(`Persuasion ${Math.max(1, Math.round((val / 4) * 10) / 10)}`)
        continue
      }
      const skM = /^sk\s*(\d+)\s+(-?\d+)$/i.exec(clause)
      if (skM) {
        const skIdx = Number(skM[1])
        const thr = Number(skM[2])
        const meta = TROIKA_DIALOGUE_SKILL_BY_INDEX[skIdx]
        if (meta && thr > 0) {
          pushUnique(`${meta.label} ${Math.max(1, Math.round((thr / 4) * 10) / 10)}`)
        }
        continue
      }
      const trM = /^tr\s*(\d+)\s+(-?\d+)$/i.exec(clause)
      if (trM) {
        const skIdx = Number(trM[1])
        const tier = Number(trM[2])
        const meta = TROIKA_DIALOGUE_SKILL_BY_INDEX[skIdx]
        if (meta && tier > 0) {
          const tierName = tier >= 3 ? 'Master' : tier === 2 ? 'Expert' : 'Apprentice'
          pushUnique(`${tierName} ${meta.label}`)
        }
        continue
      }
      const chM = /^ch\s*(\d+)$/i.exec(clause)
      if (chM && Number(chM[1]) >= 10) {
        pushUnique(`CHA ${chM[1]}`)
        continue
      }
      const statM = /^(st|dx|cn|be|iq|wp|pe)\s*(\d+)$/i.exec(clause)
      if (statM && Number(statM[2]) >= 10) {
        pushUnique(`${STAT_ABBR[statM[1]!.toLowerCase()] ?? statM[1]!.toUpperCase()} ${statM[2]}`)
        continue
      }
      const maM = /^ma\s*(\d+)$/i.exec(clause)
      if (maM && Number(maM[1]) > 0) {
        pushUnique(`Magick +${maM[1]}`)
        continue
      }
      const taM = /^ta\s*(\d+)$/i.exec(clause)
      if (taM && Number(taM[1]) > 0) {
        pushUnique(`Tech +${taM[1]}`)
        continue
      }
      const goldM = /^\$\$\s*(\d+)$/.exec(clause)
      if (goldM && Number(goldM[1]) > 0) {
        pushUnique(`${goldM[1]}g`)
        continue
      }
      const alM = /^al\s*(\d+)$/i.exec(clause)
      if (alM && Number(alM[1]) >= 10) {
        pushUnique(`Good +${alM[1]}`)
        continue
      }
      const naM = /^na\s*(-\d+)$/i.exec(clause)
      if (naM && Number(naM[1]) <= -10) {
        pushUnique(`Evil ${naM[1]}`)
      }
    }
  }
  return Object.freeze(tags)
}

export interface TacticalPathStep {
  readonly tileX: number
  readonly tileY: number
  readonly cumulativeAp: number
  readonly status: 'can-attack' | 'move-only' | 'exceeds-ap'
}

/**
 * Computes a bounded Bresenham/Chebyshev isometric tile movement preview with
 * per-step AP budget classification (`can-attack`, `move-only`, `exceeds-ap`).
 */
export function buildTurnBasedApPathPreview(input: {
  readonly fromTile: readonly [number, number]
  readonly toTile: readonly [number, number]
  readonly remainingAp: number
  readonly attackApCost?: number
  readonly maxSteps?: number
}): readonly TacticalPathStep[] {
  const maxSteps = input.maxSteps ?? 18
  const attackCost = Math.max(1, input.attackApCost ?? 4)
  const dx = input.toTile[0] - input.fromTile[0]
  const dy = input.toTile[1] - input.fromTile[1]
  const totalDist = Math.max(Math.abs(dx), Math.abs(dy))
  if (totalDist <= 0) return []
  const clampedSteps = Math.min(maxSteps, totalDist)
  const steps: TacticalPathStep[] = []

  for (let s = 1; s <= clampedSteps; s++) {
    const frac = s / totalDist
    const tx = Math.round(input.fromTile[0] + dx * frac)
    const ty = Math.round(input.fromTile[1] + dy * frac)
    const cumulativeAp = s
    const status: TacticalPathStep['status'] =
      cumulativeAp > input.remainingAp
        ? 'exceeds-ap'
        : input.remainingAp - cumulativeAp >= attackCost
          ? 'can-attack'
          : 'move-only'
    steps.push({ tileX: tx, tileY: ty, cumulativeAp, status })
  }
  return Object.freeze(steps)
}

/**
 * Detects whether an active hotbar or cursor item/spell has an AoE blast radius in tiles.
 */
export function inferAoeBlastRadiusTiles(label: string | null | undefined): number {
  if (!label) return 0
  const norm = label.toLowerCase()
  if (/fireflash|fireball|concussion|dynamite|plastique|knockout gas|mustard gas|wall of fire/i.test(norm)) {
    return 3
  }
  if (/molotov|grenade|flashbang|explosive|paralysis|entangle|squall|icequake/i.test(norm)) {
    return 2
  }
  return 0
}
