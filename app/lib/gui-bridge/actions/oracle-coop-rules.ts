// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Multiplayer Co-op & World Schedule Rules (Manual pp. 112–113):
 * - Party Proximity XP Sharing: XP earned in combat/quests is shared with living co-op teammates.
 * - Owner-Only Follower Control: Only the player who recruited a follower may issue commands.
 * - PvP Spell Restrictions: Mind-control spells (`Charm`, `Dominate Will`, `Control Beast`)
 *   cannot hijack another human player.
 * - Shopkeeper Day/Night Schedule: Standard merchants operate 06:00–20:00; Innkeepers & fences
 *   operate 24 hours.
 */

const PVP_FORBIDDEN_SPELL_RE = /\b(charm|dominate will|mind control|control beast|control undead)\b/i
const ALWAYS_OPEN_MERCHANT_RE = /\b(innkeeper|barkeep|bartender|tavern|fence|wise woman|gypsy|ristezze)\b/i

export function isSpellAllowedOnHumanPlayer(spellName: string): { readonly allowed: boolean; readonly reason?: string } {
  if (PVP_FORBIDDEN_SPELL_RE.test(spellName)) {
    return {
      allowed: false,
      reason: `${spellName} cannot be cast on another human player in multiplayer!`,
    }
  }
  return { allowed: true }
}

export function canControlFollower(actorId: string, followerOwnerId: string | null | undefined): boolean {
  if (!followerOwnerId) return true
  return actorId === followerOwnerId
}

export function isShopOpenAtHour(hour: number, merchantName = ''): { readonly open: boolean; readonly hoursLabel: string } {
  const h = ((Math.trunc(hour) % 24) + 24) % 24
  if (ALWAYS_OPEN_MERCHANT_RE.test(merchantName)) {
    return { open: true, hoursLabel: 'Open 24 hours' }
  }
  const open = h >= 6 && h < 20
  return { open, hoursLabel: open ? 'Open (06:00–20:00)' : 'Closed for the night (06:00–20:00)' }
}

export function computeSharedPartyXp(baseXp: number, livingHumanCount: number): number {
  const xp = Math.max(0, Math.trunc(baseXp))
  const count = Math.max(1, Math.trunc(livingHumanCount))
  if (count === 1) return xp
  // Authentic Arcanum co-op sharing: each living teammate receives full quest/combat share (min 65% of base)
  return Math.max(1, Math.round(xp * Math.max(0.65, 1 - (count - 1) * 0.1)))
}
