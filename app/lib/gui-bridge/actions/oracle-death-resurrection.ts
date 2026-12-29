// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Death & Co-op Resurrection Flow:
 * - Single-player (or full co-op party wipe when 0 other human players are alive):
 *   Stops combat/movement, plays Death pose, drops maintained spells, and displays
 *   the Arcanum Death / Game Over modal (Quick Load, Load Game, Main Menu).
 * - Multiplayer Co-op (1+ other living human players on server):
 *   Enters a non-blocking Downed/Fallen state awaiting ally resurrection via
 *   Resurrect (White Necromantic Tier 5), Resurrect Scroll, or Reanimator, with
 *   an optional "Respawn at Nearest Town" fallback.
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import { stopLiveCombatLoop } from './live-combat-loop'
import { getHeroTile, playWorldSfx, spawnFloatingCombatText, spawnImpactBurst } from './combat-vfx-overlay'
import { syncSummonedAllySprites } from '../data/retail-entity-helpers'
import { getLoadedRetailSpeechSet } from '../data/retail-audio-resolver'
import { resolveOracleSlideVoiceCue } from './oracle-audio-dialogue-rules'
import { skipActiveRetailMovie } from './movie-cutscene-player'
import { escapeHtml } from '../dom-helpers'
import {
  computeUnconsciousRecoveryPerTick,
  evaluatePlayerDeathMode,
  type DeathPeerSummary,
  type PlayerDeathEvaluation,
  type PlayerDeathMode,
} from './oracle-death-rules'

export {
  computeUnconsciousRecoveryPerTick,
  evaluatePlayerDeathMode,
  type DeathPeerSummary,
  type PlayerDeathEvaluation,
  type PlayerDeathMode,
}

const DEATH_OVERLAY_ID = 'oa-player-death-overlay'
const lastDeathModeByBridge = new WeakMap<AuthoritativeGuiBridge, PlayerDeathMode>()
const unconsciousRecoveryTimerByBridge = new WeakMap<AuthoritativeGuiBridge, ReturnType<typeof setInterval>>()

function clearUnconsciousTimer(b: AuthoritativeGuiBridge): void {
  const existing = unconsciousRecoveryTimerByBridge.get(b)
  if (existing !== undefined) {
    clearInterval(existing)
    unconsciousRecoveryTimerByBridge.delete(b)
  }
}

function dropMaintainedSpellsAndSummons(b: AuthoritativeGuiBridge): void {
  const maintained = b.controller.viewModel.snapshot?.actor.maintainedSpells ?? []
  for (const m of maintained) {
    const cancelKey = m.instanceId ?? String(m.spellId)
    void b.dispatchGameplay('cancel-maintained-spell', { instanceId: cancelKey }).catch(() => {})
  }
  let removedMagical = false
  for (let i = b.summonedAllies.length - 1; i >= 0; i--) {
    const ally = b.summonedAllies[i]!
    // Mechanical constructs remain deployed; magical summons dissolve when the caster dies or faints.
    if (ally.kind !== 'automaton' && ally.kind !== 'arachnid') {
      b.summonedAllies.splice(i, 1)
      removedMagical = true
    }
  }
  if (removedMagical) {
    syncSummonedAllySprites(b)
  }
}

function setHeroDeathPose(b: AuthoritativeGuiBridge, dead: boolean): void {
  const clientAny = b.client as unknown as {
    player?: {
      visual?: {
        classes?: {
          current?: {
            animation?: string
            sprite?: { change?: (v: unknown) => Promise<void>; iso?: { alpha?: number } }
          }
        }
      }
    }
  }
  const cur = clientAny.player?.visual?.classes?.current
  if (!cur) return
  const targetAnim = dead ? 'Death' : 'Stand'
  if (cur.animation !== targetAnim) {
    cur.animation = targetAnim
    void cur.sprite?.change?.(cur)?.catch?.(() => {})
  }
  if (cur.sprite?.iso) {
    cur.sprite.iso.alpha = dead ? 0.78 : 1
  }
}

export function dismissPlayerDeathOverlay(): void {
  if (typeof document === 'undefined') return
  document.getElementById(DEATH_OVERLAY_ID)?.remove()
}

export async function resurrectFallenPlayer(
  b: AuthoritativeGuiBridge,
  targetActorId: string,
  source: 'spell:resurrect' | 'scroll:resurrect' | 'tech:reanimator' | 'host:respawn' = 'spell:resurrect',
): Promise<{ ok: boolean; hp?: number; error?: string }> {
  const res = (await b.dispatchGameplay('resurrect', { targetId: targetActorId, source })) as {
    hp?: number
  } | null
  if (!res) return { ok: false, error: 'Resurrection failed' }
  const [hx, hy] = getHeroTile(b)
  playWorldSfx(b, 'sfx:resurrect', [hx, hy])
  spawnImpactBurst(b, hx, hy, 'heal')
  spawnFloatingCombatText(b, hx, hy, 'RESURRECTED!', 'heal')
  b.pushLog(
    source === 'host:respawn'
      ? `Respawned with ${res.hp ?? 10} HP!`
      : `Resurrected ${targetActorId} (${source}, ${res.hp ?? 10} HP)!`,
  )
  b.scheduleSync(0)
  return { ok: true, hp: res.hp }
}

/**
 * Synchronizes the live player Death / Co-op Downed state on every HUD sync cycle.
 */
export function syncPlayerDeathFlow(b: AuthoritativeGuiBridge): PlayerDeathEvaluation {
  const snap = b.controller.viewModel.snapshot
  const selfActorId = snap?.actor.actorId ?? 'player-1'
  const heroHp = b.controller.viewModel.healthVial.current
  const heroFatigue = b.controller.viewModel.fatigueVial.current
  const heroMaxFatigue = Math.max(1, b.controller.viewModel.fatigueVial.max)
  const heroAlive = snap ? snap.actor.alive !== false && heroHp > 0 : true
  const heroUnconscious = snap ? snap.actor.unconscious === true || heroFatigue <= 0 : false
  const partyActors = (snap as unknown as { partyActors?: readonly Record<string, unknown>[] } | null)?.partyActors
  const evalResult = evaluatePlayerDeathMode({
    selfActorId,
    heroAlive,
    heroHp,
    heroUnconscious,
    heroFatigue,
    partyActors: partyActors as Parameters<typeof evaluatePlayerDeathMode>[0]['partyActors'],
  })

  const prevMode = lastDeathModeByBridge.get(b) ?? 'alive'
  lastDeathModeByBridge.set(b, evalResult.mode)

  if (evalResult.mode === 'alive') {
    clearUnconsciousTimer(b)
    if (prevMode !== 'alive') {
      skipActiveRetailMovie(true)
      dismissPlayerDeathOverlay()
      setHeroDeathPose(b, false)
      const [hx, hy] = getHeroTile(b)
      spawnImpactBurst(b, hx, hy, 'heal')
      spawnFloatingCombatText(b, hx, hy, prevMode === 'unconscious' ? 'RECOVERED!' : 'RESURRECTED!', 'heal')
      if (prevMode === 'unconscious') {
        b.pushLog('You regain consciousness as your fatigue recovers.')
      }
    }
    return evalResult
  }

  if (evalResult.mode === 'unconscious') {
    if (prevMode !== 'unconscious') {
      stopLiveCombatLoop(b)
      dropMaintainedSpellsAndSummons(b)
      setHeroDeathPose(b, true)
      const [hx, hy] = getHeroTile(b)
      playWorldSfx(b, 'sfx:knockdown', [hx, hy])
      spawnFloatingCombatText(b, hx, hy, 'KNOCKED UNCONSCIOUS!', 'enemy-hit')
      b.pushLog('Fatigue exhausted — you collapse unconscious! Recovering stamina...')
    }
    if (!unconsciousRecoveryTimerByBridge.has(b) && typeof setInterval !== 'undefined') {
      const cn = snap?.actor.attributes?.constitution ?? 8
      const recoveryAmt = computeUnconsciousRecoveryPerTick(cn)
      const timer = setInterval(() => {
        if (b.disposed) {
          clearUnconsciousTimer(b)
          return
        }
        const curSnap = b.controller.viewModel.snapshot
        if (!curSnap || !curSnap.actor.alive || (!curSnap.actor.unconscious && curSnap.actor.fatiguePoints > 0)) {
          clearUnconsciousTimer(b)
          return
        }
        void b
          .dispatchGameplay('drain-fatigue', { recover: true, amount: recoveryAmt, reason: 'unconscious-recovery' })
          .then(() => b.scheduleSync(0))
          .catch(() => {})
      }, 2200)
      unconsciousRecoveryTimerByBridge.set(b, timer)
    }
  } else {
    clearUnconsciousTimer(b)
    if (prevMode === 'alive' || prevMode === 'unconscious') {
      stopLiveCombatLoop(b)
      dropMaintainedSpellsAndSummons(b)
      setHeroDeathPose(b, true)
      const [hx, hy] = getHeroTile(b)
      playWorldSfx(b, 'sfx:death', [hx, hy])
      if (evalResult.mode !== 'coop-awaiting-resurrection') {
        b.controller.audio.stopVoice()
        const deathSlideVoice = resolveOracleSlideVoiceCue('death', getLoadedRetailSpeechSet())
        if (deathSlideVoice) {
          void b.controller.receiveAudioCue({ version: 53, category: 'voice', soundId: deathSlideVoice })
        }
      }
      spawnFloatingCombatText(
        b,
        hx,
        hy,
        evalResult.mode === 'coop-awaiting-resurrection' ? 'FALLEN — AWAITING RESURRECT' : 'YOU HAVE DIED',
        'enemy-hit',
      )
      b.pushLog(
        evalResult.mode === 'coop-awaiting-resurrection'
          ? `You have fallen! ${evalResult.livingOtherPlayers.map(p => p.displayName).join(', ')} can revive you with Resurrect or a Reanimator.`
          : 'You have died! Load a saved game or return to the Main Menu.',
      )
    }
  }

  if (typeof document === 'undefined') return evalResult
  let overlay = document.getElementById(DEATH_OVERLAY_ID)
  const topBanner = evalResult.mode === 'coop-awaiting-resurrection' || evalResult.mode === 'unconscious'
  if (!overlay) {
    overlay = document.createElement('div')
    overlay.id = DEATH_OVERLAY_ID
    overlay.style.position = 'fixed'
    overlay.style.left = '50%'
    overlay.style.zIndex = '9000'
    overlay.style.minWidth = '380px'
    overlay.style.maxWidth = '480px'
    overlay.style.padding = '18px 22px'
    overlay.style.background = 'linear-gradient(180deg, rgba(28,20,14,0.96), rgba(16,11,8,0.97))'
    overlay.style.border = '2px solid #b58d46'
    overlay.style.boxShadow = '0 12px 36px rgba(0,0,0,0.85), inset 0 0 18px rgba(181,141,70,0.2)'
    overlay.style.color = '#e8dcc2'
    overlay.style.fontFamily = 'Georgia, serif'
    overlay.style.textAlign = 'center'
    overlay.style.borderRadius = '4px'
    const host = document.getElementById('gui') ?? document.body
    host.appendChild(overlay)
  }
  overlay.style.top = topBanner ? '64px' : '50%'
  overlay.style.transform = topBanner ? 'translateX(-50%)' : 'translate(-50%, -50%)'

  const isCoop = evalResult.mode === 'coop-awaiting-resurrection'
  const isUnconscious = evalResult.mode === 'unconscious'
  const alliesList = evalResult.livingOtherPlayers.map(p => escapeHtml(p.displayName)).join(', ')
  overlay.setAttribute('data-death-mode', evalResult.mode)
  overlay.innerHTML = isUnconscious
    ? `
      <div style="font-size:19px;font-weight:700;color:#e8b34a;letter-spacing:0.5px;margin-bottom:6px">Knocked Unconscious</div>
      <div style="font-size:13px;line-height:1.45;margin-bottom:12px">
        Your fatigue is exhausted (<strong>FT ${heroFatigue}/${heroMaxFatigue}</strong>). Maintained spells dropped — recovering stamina automatically…
      </div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button type="button" class="oa-sprite-mini-btn" data-unconscious-recover="1" style="padding:6px 14px">Recover Stamina</button>
      </div>`
    : isCoop
      ? `
      <div style="font-size:19px;font-weight:700;color:#e56b55;letter-spacing:0.5px;margin-bottom:6px">Fallen in Battle</div>
      <div style="font-size:13px;line-height:1.45;margin-bottom:12px">
        Waiting for a living ally (<strong>${alliesList}</strong>) to revive you with <em>Resurrect</em>, a <em>Resurrect Scroll</em>, or a <em>Reanimator</em>.
      </div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button type="button" class="oa-sprite-mini-btn" data-death-respawn="1" style="padding:6px 12px">Respawn Now</button>
        <button type="button" class="oa-sprite-mini-btn" data-death-load="1" style="padding:6px 12px">Load Save</button>
      </div>`
      : `
      <div style="font-size:22px;font-weight:700;color:#d9534f;letter-spacing:0.6px;margin-bottom:8px">You Have Perished</div>
      <div style="font-size:13px;line-height:1.5;color:#d8cbb0;margin-bottom:16px">
        ${evalResult.totalHumanPlayers > 1 ? 'All party heroes have fallen in the lands of Arcanum.' : 'Your journey across the lands of Arcanum has come to an untimely end.'}
      </div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button type="button" class="oa-sprite-mini-btn" data-death-quickload="1" style="padding:6px 14px">Load Last Save</button>
        <button type="button" class="oa-sprite-mini-btn" data-death-load="1" style="padding:6px 14px">Load Game</button>
        <button type="button" class="oa-sprite-mini-btn" data-death-mainmenu="1" style="padding:6px 14px">Main Menu</button>
      </div>`

  overlay.querySelector<HTMLButtonElement>('[data-unconscious-recover]')?.addEventListener('click', e => {
    e.stopPropagation()
    const cn = snap?.actor.attributes?.constitution ?? 8
    const amt = computeUnconsciousRecoveryPerTick(cn)
    void b
      .dispatchGameplay('drain-fatigue', { recover: true, amount: amt, reason: 'unconscious-recovery' })
      .then(() => b.scheduleSync(0))
  })

  overlay.querySelector<HTMLButtonElement>('[data-death-quickload]')?.addEventListener('click', e => {
    e.stopPropagation()
    dismissPlayerDeathOverlay()
    void b.loadCampaignSlot('quicksave')
  })
  overlay.querySelector<HTMLButtonElement>('[data-death-load]')?.addEventListener('click', e => {
    e.stopPropagation()
    dismissPlayerDeathOverlay()
    b.openWindow('load')
  })
  overlay.querySelector<HTMLButtonElement>('[data-death-respawn]')?.addEventListener('click', e => {
    e.stopPropagation()
    void resurrectFallenPlayer(b, selfActorId, 'host:respawn')
  })
  overlay.querySelector<HTMLButtonElement>('[data-death-mainmenu]')?.addEventListener('click', e => {
    e.stopPropagation()
    dismissPlayerDeathOverlay()
    void b.callbacks.quitToMenu()
  })

  return evalResult
}
