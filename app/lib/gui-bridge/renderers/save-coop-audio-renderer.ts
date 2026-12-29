// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumHudController } from '@openarcanum/agate/browser'
import type GuiWidget from '../../../pods/components/gui-widget/component'
import type { GameClient } from '../../../types/runtime'
import { ensureOverlayHost, escapeHtml, setOverlayHtml } from '../dom-helpers'
import { resolveOracleQuestDisplay } from '../actions/oracle-quest-progression'
import type { ExtendedWindowId, GuiBridgeCallbacks, SelectedHeroIdentity, SummonedConstructAlly } from '../types'

export interface SaveCoopAudioRendererHost {
  readonly activeWindow: ExtendedWindowId
  readonly callbacks: GuiBridgeCallbacks
  readonly coopChatMessages: ReadonlyArray<{
    readonly id: string
    readonly senderName: string
    readonly channel: string
    readonly text: string
  }>
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly currentOverlandAreaId: number
  readonly heroIdentity: SelectedHeroIdentity
  readonly recruitedNpcNames: ReadonlySet<string>
  readonly recruitedFollowerOrders: Map<string, 'follow' | 'wait' | 'back-off'>
  readonly summonedAllies: readonly SummonedConstructAlly[]
  readonly retailGameAreas: Record<string, { readonly name: string }>
  readonly retailStoryState: number
  readonly state: { saveSlotName: string; saveLoadMode: 'save' | 'load' }
  readonly closeAllModalWindows: () => void
  readonly openWindow: (win: ExtendedWindowId) => void
  readonly dispatchGameplay: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly getPortraitAssetUrl: (big?: boolean, portraitBaseOverride?: string) => string | null
  readonly getSavedCampaignSlots: () => readonly {
    readonly slot: string
    readonly savedAt: string
    readonly mapId?: string
    readonly locationLabel?: string
    readonly storyState?: number
    readonly level?: number
    readonly heroName?: string
    readonly portraitBase?: string
  }[]
  readonly describeStoryStateSummary: (storyState: number, mapId: string) => string
  readonly saveCampaignSlot: (rawSlot: string) => Promise<unknown>
  readonly loadCampaignSlot: (rawSlot: string) => Promise<unknown>
  readonly deleteCampaignSlot: (rawSlot: string) => Promise<unknown>
  readonly startCoopDialogueVote: () => Promise<unknown>
  readonly openWrittenDocument?: (doc: { readonly title: string; readonly kind: 'newspaper'; readonly pages: readonly string[] }) => void
  readonly scheduleSync: (delayMs?: number) => void
}

export function renderPartyAndCoopModal(ctx: SaveCoopAudioRendererHost, saveWin: GuiWidget): void {
  saveWin.element?.setAttribute('data-arcanum-window', 'party')
  const host = ensureOverlayHost(saveWin, 'save-system', { left: 0, top: 0, width: 800, height: 600 })
  if (!host) return
  const snap = ctx.controller.viewModel.snapshot
  const peers = snap?.partyActors ?? []
  const activeDlg = snap?.activeDialogue ?? null
  const restPending = snap?.worldClock.restPending === true
  const restReadyIds = snap?.worldClock.restReadyActorIds ?? []
  const sharedQuests = snap?.sharedQuests ?? []
  const companions = [...ctx.recruitedNpcNames]
  const summons = ctx.summonedAllies
  const hostRules = snap?.hostRules ?? {
    gameType: 'cooperative',
    allowPlayerKilling: false,
    friendlyFireDamage: false,
    realtimeOnly: false,
    minLevel: 1,
    maxLevel: 50,
    maxPlayers: 16,
  }
  const partyMembers = new Set(snap?.partyMemberIds ?? [snap?.actor.actorId ?? '0'])

  const peersHtml =
    peers.length > 0
      ? peers
          .map(p => {
            const isSelf = p.actorId === snap?.actor.actorId
            const isHost = p.playerId === 'owner' || p.actorId === '0'
            const inMyParty = partyMembers.has(p.actorId) && partyMembers.size > 1
            const badgeLabel = isSelf
              ? isHost
                ? 'Host / You'
                : 'Player / You'
              : isHost
                ? 'Host'
                : inMyParty
                  ? '✓ Party Member'
                  : 'Player'
            return `
          <div class="oa-coop-member-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
              <div><strong>${escapeHtml(p.displayName)}</strong> <span class="oa-coop-badge">${badgeLabel}</span></div>
              ${
                isSelf
                  ? ''
                  : `<div style="display:flex;gap:4px;flex-wrap:wrap">
                      <button type="button" class="oa-coop-btn" style="padding:1px 6px;font-size:10px" data-coop-party-toggle="${escapeHtml(p.actorId)}" data-in-party="${inMyParty ? '1' : '0'}">${inMyParty ? 'Disband' : '+ Join Party'}</button>
                      <button type="button" class="oa-coop-btn" style="padding:1px 6px;font-size:10px" data-coop-open-trade="${escapeHtml(p.actorId)}" data-coop-peer-name="${escapeHtml(p.displayName)}">⇄ Trade</button>
                      <button type="button" class="oa-coop-btn" style="padding:1px 6px;font-size:10px" data-coop-gift-gold="${escapeHtml(p.actorId)}" data-coop-peer-name="${escapeHtml(p.displayName)}">Gift 50g</button>
                      ${
                        hostRules.allowPlayerKilling && (!inMyParty || hostRules.gameType === 'free-for-all')
                          ? `<button type="button" class="oa-coop-btn" style="padding:1px 6px;font-size:10px;border-color:#b4473a;color:#ff9e8e" data-coop-pvp-attack="${escapeHtml(p.actorId)}">⚔ Duel</button>`
                          : ''
                      }
                    </div>`
              }
            </div>
            <div class="oa-coop-meta">HP ${p.hp}/${p.maxHp} · Map ${escapeHtml(p.mapId)} · Tile [${p.location[0]}, ${p.location[1]}]</div>
          </div>`
          })
          .join('')
      : `<div class="oa-coop-member-card">
          <div><strong>${escapeHtml(ctx.heroIdentity.name)}</strong> <span class="oa-coop-badge">Host / Lv ${snap?.actor.level ?? 1}</span></div>
          <div class="oa-coop-meta">${escapeHtml(ctx.heroIdentity.race)} · Aptitude ${snap?.actor.aptitude ?? 0} · Gold ${snap?.actor.gold ?? 0}g</div>
        </div>`

  const followersHtml =
    companions.length === 0 && summons.length === 0
      ? '<div class="oa-coop-muted">No NPC companions or constructs currently following.</div>'
      : [
          ...companions.map(
            c =>
              `<div class="oa-coop-member-card"><strong>${escapeHtml(c)}</strong> <span class="oa-coop-badge">Companion (${escapeHtml((ctx.recruitedFollowerOrders.get(c) ?? 'follow').toUpperCase())})</span></div>`,
          ),
          ...summons.map(
            s =>
              `<div class="oa-coop-member-card"><strong>${escapeHtml(s.name)}</strong> <span class="oa-coop-badge">${s.kind === 'automaton' || s.kind === 'arachnid' ? '⚙ Construct' : '✦ Summon'} (${s.hp}/${s.maxHp} HP)</span></div>`,
          ),
        ].join('')

  const voteHtml = activeDlg?.pendingVote
    ? `<div class="oa-coop-vote-box" data-coop-active-vote="true">
        <div class="oa-coop-vote-prompt"><strong>Active Party Branch Vote (${escapeHtml(activeDlg.npcId)}):</strong> ${escapeHtml(activeDlg.pendingVote.prompt)}</div>
        <div class="oa-coop-vote-opts">
          ${activeDlg.pendingVote.options
            .map(opt => {
              const count = Object.values(activeDlg.pendingVote?.votes ?? {}).filter(v => v === opt).length
              return `<button type="button" class="oa-coop-btn" data-cast-coop-vote="${escapeHtml(opt)}" data-vote-npc="${escapeHtml(activeDlg.npcId)}">🗳 ${escapeHtml(opt)} (${count})</button>`
            })
            .join('')}
        </div>
      </div>`
    : `<div class="oa-coop-vote-box">
        <div class="oa-coop-muted">No major quest branch vote is pending.</div>
        <button type="button" class="oa-coop-btn" data-start-coop-vote="1">⚖ Propose Shared Quest Decision Vote</button>
      </div>`

  const restHtml = restPending
    ? `<div class="oa-coop-vote-box">
        <div><strong>Pending Co-op Camp Proposal:</strong> (${restReadyIds.length} party members ready)</div>
        <button type="button" class="oa-coop-btn" data-confirm-coop-rest="1">✓ Confirm Ready to Camp</button>
      </div>`
    : `<div class="oa-coop-muted">Co-op camp ready-check idle (all party members synchronized · Day ${snap?.worldClock.day ?? 1}, ${String(snap?.worldClock.hour ?? 10).padStart(2, '0')}:${String(snap?.worldClock.minute ?? 0).padStart(2, '0')}).</div>`

  const activeTrade = snap?.activeTrade ?? null
  const selfId = snap?.actor.actorId ?? '0'
  const myOffer = activeTrade
    ? activeTrade.initiator.actorId === selfId
      ? activeTrade.initiator
      : activeTrade.partner
    : null
  const theirOffer = activeTrade
    ? activeTrade.initiator.actorId === selfId
      ? activeTrade.partner
      : activeTrade.initiator
    : null
  const myInv = snap?.actor.inventory ?? []
  const tradeHtml =
    activeTrade && myOffer && theirOffer
      ? `<div class="oa-coop-vote-box" data-coop-active-trade="${escapeHtml(activeTrade.tradeId)}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <strong>⇄ Active Player Trade (${escapeHtml(myOffer.actorName)} ↔ ${escapeHtml(theirOffer.actorName)})</strong>
            <button type="button" class="oa-coop-btn" style="padding:1px 6px;font-size:10px" data-trade-cancel="1">✕ Cancel</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11px;margin-bottom:6px">
            <div style="background:rgba(0,0,0,0.35);padding:6px;border:1px solid #6b532f">
              <div><strong>Your Offer</strong> ${myOffer.ready ? '<span class="oa-coop-badge">✓ LOCKED</span>' : '<span class="oa-coop-muted">(editing)</span>'}</div>
              <div>Gold: <strong>${myOffer.gold}g</strong>
                <button type="button" class="oa-coop-btn" style="padding:0 5px;font-size:10px;margin-left:4px" data-trade-add-gold="25">+25g</button>
                <button type="button" class="oa-coop-btn" style="padding:0 5px;font-size:10px" data-trade-reset-gold="1">0g</button>
              </div>
              <div style="margin-top:4px">Items: ${myOffer.itemLabels.length > 0 ? escapeHtml(myOffer.itemLabels.join(', ')) : '<em>none</em>'}${typeof myOffer.totalWeight === 'number' && myOffer.totalWeight > 0 ? ` <span class="oa-coop-muted">(${myOffer.totalWeight} st)</span>` : ''}</div>
            </div>
            <div style="background:rgba(0,0,0,0.35);padding:6px;border:1px solid #6b532f">
              <div><strong>${escapeHtml(theirOffer.actorName)}'s Offer</strong> ${theirOffer.ready ? '<span class="oa-coop-badge">✓ LOCKED</span>' : '<span class="oa-coop-muted">(editing)</span>'}</div>
              <div>Gold: <strong>${theirOffer.gold}g</strong></div>
              <div style="margin-top:4px">Items: ${theirOffer.itemLabels.length > 0 ? escapeHtml(theirOffer.itemLabels.join(', ')) : '<em>none</em>'}${typeof theirOffer.totalWeight === 'number' && theirOffer.totalWeight > 0 ? ` <span class="oa-coop-muted">(${theirOffer.totalWeight} st)</span>` : ''}</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;max-height:84px;overflow-y:auto;margin-bottom:6px">
            ${myInv
              .map(it => {
                const offered = myOffer.itemIds.includes(it.id)
                const offeredQty = myOffer.itemQuantities?.[it.id] ?? it.quantity
                return `<button type="button" class="oa-coop-btn" style="padding:1px 6px;font-size:10px;${offered ? 'border-color:#e8c468;color:#f4d258' : ''}" data-trade-toggle-item="${escapeHtml(it.id)}">${offered ? '✓ ' : '+ '}${escapeHtml(it.name)}${it.quantity > 1 ? ` (${offered ? `${offeredQty}/` : ''}${it.quantity})` : ''}</button>${
                  offered && it.quantity > 1
                    ? `<button type="button" class="oa-coop-btn" style="padding:1px 5px;font-size:10px" data-trade-step-qty="${escapeHtml(it.id)}" data-cur-qty="${offeredQty}" data-max-qty="${it.quantity}" title="Cycle stack quantity">±Qty</button>`
                    : ''
                }`
              })
              .join('')}
          </div>
          <button type="button" class="oa-coop-btn" data-trade-toggle-ready="${myOffer.ready ? '0' : '1'}">${myOffer.ready ? 'Unlock Offer' : '✓ Lock & Accept Trade'}</button>
        </div>`
      : `<div class="oa-coop-muted" style="margin-top:6px">Player-to-Player Trade idle — click <strong>⇄ Trade</strong> next to any co-op teammate to swap items &amp; gold atomically.</div>`

  host.innerHTML = `
    <div class="oa-saveload-stage oa-coop-stage" data-arcanum-coop-modal="true">
      <div class="oa-saveload-topbar"></div>
      <div class="oa-coop-grid">
        <div class="oa-coop-panel">
          <h4>Authoritative Co-op Party (${Math.max(1, peers.length)}/30 Players · UDP)</h4>
          ${peersHtml}
          <h4 style="margin-top:10px">Player-to-Player Escrow Trade</h4>
          ${tradeHtml}
          <h4 style="margin-top:10px">Party Chat</h4>
          <div data-coop-chat-feed="1" style="margin-top:4px;max-height:74px;overflow-y:auto;background:rgba(12,9,6,0.55);border:1px solid #4e3b20;padding:4px 6px;font-size:11px">
            ${
              ctx.coopChatMessages.length > 0
                ? ctx.coopChatMessages
                    .slice(-6)
                    .map(
                      m =>
                        `<div style="margin-bottom:2px"><strong style="color:#e8c468">${escapeHtml(m.senderName)}:</strong> <span style="color:#f4e6c1">${escapeHtml(m.text)}</span></div>`,
                    )
                    .join('')
                : `<div class="oa-coop-muted">No party messages yet.</div>`
            }
          </div>
          <div style="display:flex;gap:4px;margin-top:4px">
            <input type="text" data-coop-chat-input="1" placeholder="Send message to party..." style="flex:1;background:#120f0b;color:#f4e6c1;border:1px solid #6b532f;padding:3px 6px;font-size:11px" />
            <button type="button" class="oa-coop-btn" data-coop-chat-send="1">Send</button>
          </div>
          <h4 style="margin-top:10px">Companions &amp; Summons (${companions.length + summons.length})</h4>
          ${followersHtml}
        </div>
        <div class="oa-coop-panel">
          <h4>Multiplayer Host Options (Arcanum 1.0.7.4)</h4>
          <div class="oa-coop-vote-box" style="margin-bottom:8px">
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">
              <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mp-cycle-gametype="${escapeHtml(hostRules.gameType)}"${(snap?.actor.actorId ?? '0') !== '0' ? ' disabled title="Host only"' : ''}>Mode: ${escapeHtml(hostRules.gameType.toUpperCase())}</button>
              <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px;border-color:#b58d46;color:#f4df9e" data-mp-cycle-rulespreset="${escapeHtml(hostRules.rulesPreset ?? 'enhanced')}"${(snap?.actor.actorId ?? '0') !== '0' ? ' disabled title="Host only"' : ''}>Ruleset: ${escapeHtml((hostRules.rulesPreset ?? 'enhanced') === 'vanilla-1074' ? 'VANILLA 1.0.7.4' : (hostRules.rulesPreset ?? 'enhanced') === 'persistent-world' ? 'PERSISTENT WORLD' : 'ENHANCED')}</button>
              <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px;${hostRules.allowPlayerKilling ? 'border-color:#c85242;color:#ff9e8e' : ''}" data-mp-toggle-pk="${hostRules.allowPlayerKilling ? '0' : '1'}"${(snap?.actor.actorId ?? '0') !== '0' ? ' disabled title="Host only"' : ''}>Player Killing: ${hostRules.allowPlayerKilling ? 'ON' : 'OFF'}</button>
              <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px;${hostRules.friendlyFireDamage ? 'border-color:#d89c42;color:#ffd08a' : ''}" data-mp-toggle-ff="${hostRules.friendlyFireDamage ? '0' : '1'}"${(snap?.actor.actorId ?? '0') !== '0' ? ' disabled title="Host only"' : ''}>Friendly Fire: ${hostRules.friendlyFireDamage ? 'ON' : 'OFF'}</button>
            </div>
            <div class="oa-coop-muted" style="margin-top:4px">Vicinity Party XP Split: equal share within 24 tiles · Players immune to Charm/Dominate Will · Ctrl+Click world to Ping.</div>
          </div>
          ${
            (hostRules.rulesPreset ?? 'enhanced') !== 'vanilla-1074'
              ? `<div class="oa-coop-vote-box" style="margin-bottom:8px;border-color:#8a6d3b">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                    <strong>⚙ Persistent World, Clockwork Vendors &amp; Live DM</strong>
                    <span class="oa-coop-badge">${snap?.dmShroudActive ? '🎭 DM SHROUD ON' : `${(snap?.clockworkVendors ?? []).length} Vendors · ${(snap?.combatBubbles ?? []).length} Bubbles`}</span>
                  </div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-deploy-vendor="1">⚙ Deploy Vendor</button>
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-stock-vendor="1">+ Stock Salve (45g)</button>
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-collect-vendor="1">🪙 Collect Escrow</button>
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-open-bubble="1">⚔ Combat Bubble</button>
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-shift-polarity="-20">🏭 +Industrial</button>
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-shift-polarity="20">✦ +Arcane</button>
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-dm-shroud="1">🎭 DM Shroud</button>
                    <button type="button" class="oa-coop-btn" style="padding:2px 6px;font-size:10px" data-mmo-dm-broadcast="1">📣 DM NPC Speak</button>
                  </div>
                  ${
                    (snap?.clockworkVendors ?? []).length > 0
                      ? `<div style="margin-top:5px;font-size:10.5px;color:#e8d9b5">
                          ${(snap?.clockworkVendors ?? [])
                            .slice(0, 2)
                            .map(
                              v =>
                                `<div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-top:2px">
                                  <span><strong>${escapeHtml(v.stallTitle)}</strong> (${v.listings.length} listings · Escrow ${v.earningsGold}g)</span>
                                  ${
                                    v.listings[0]
                                      ? `<button type="button" class="oa-coop-btn" style="padding:1px 5px;font-size:9.5px" data-mmo-buy-vendor="${escapeHtml(v.vendorId)}" data-mmo-buy-listing="${escapeHtml(v.listings[0].listingId)}">Buy ${escapeHtml(v.listings[0].itemName)} (${v.listings[0].unitPriceGold}g)</button>`
                                      : ''
                                  }
                                </div>`,
                            )
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>`
              : ''
          }
          <h4>Shared Dialogue Voting &amp; Camp Sync</h4>
          ${voteHtml}
          <div style="margin-top:8px">${restHtml}</div>
          <h4 style="margin-top:10px">Shared Party Quests (${sharedQuests.length})</h4>
          <div class="oa-coop-quest-list">
            ${
              sharedQuests.length === 0
                ? '<div class="oa-coop-muted">No shared party quests logged yet.</div>'
                : sharedQuests
                    .slice(0, 5)
                    .map(q => {
                      const label = /^quest-\d+$/i.test(q.title.trim())
                        ? resolveOracleQuestDisplay({
                            questId: q.title,
                            rawStatus: q.status,
                            heroIntelligence: snap?.actor.attributes.intelligence ?? 8,
                          }).title
                        : q.title
                      const dispStatus = q.status === 'failed' ? 'BOTCHED' : q.status.toUpperCase()
                      return `<div class="oa-coop-quest-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(dispStatus)}</strong></div>`
                    })
                    .join('')
            }
          </div>
        </div>
      </div>
      <div class="oa-saveload-bottombar">
        <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--back" data-coop-close="1" title="Back / Close (Esc)"></button>
        <div class="oa-saveload-msgbox">
          <div class="oa-save-new-row">
            <button type="button" class="oa-sprite-mini-btn" data-open-audio-modal="1">🔊 Audio Mixer</button>
            <button type="button" class="oa-sprite-mini-btn" data-open-saves-modal="1">💾 Save / Load</button>
          </div>
        </div>
        <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--next" data-coop-close="1" title="Return to Arcanum"></button>
      </div>
    </div>`

  host.querySelectorAll<HTMLButtonElement>('[data-coop-close]').forEach(btn => {
    btn.onclick = () => ctx.closeAllModalWindows()
  })
  host
    .querySelector<HTMLButtonElement>('[data-open-audio-modal]')
    ?.addEventListener('click', () => ctx.openWindow('audio'))
  host
    .querySelector<HTMLButtonElement>('[data-open-saves-modal]')
    ?.addEventListener('click', () => ctx.openWindow('saves'))
  host.querySelector<HTMLButtonElement>('[data-start-coop-vote]')?.addEventListener('click', () => {
    void ctx.startCoopDialogueVote()
  })
  host.querySelectorAll<HTMLButtonElement>('[data-cast-coop-vote]').forEach(btn => {
    btn.onclick = () => {
      const choiceId = btn.getAttribute('data-cast-coop-vote')
      const npcId = btn.getAttribute('data-vote-npc')
      if (choiceId && npcId) {
        void ctx.dispatchGameplay('coop-dialogue-vote', { npcId, choiceId })
      }
    }
  })
  host.querySelector<HTMLButtonElement>('[data-confirm-coop-rest]')?.addEventListener('click', () => {
    void ctx.dispatchGameplay('rest-ready', {})
  })
  host.querySelectorAll<HTMLButtonElement>('[data-coop-open-trade]').forEach(btn => {
    btn.onclick = () => {
      const pid = btn.getAttribute('data-coop-open-trade')
      if (!pid) return
      void ctx
        .dispatchGameplay('trade-propose', { partnerActorId: pid })
        .then(() => ctx.scheduleSync(0))
        .catch(() => {})
    }
  })
  host.querySelector<HTMLButtonElement>('[data-trade-cancel]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('trade-cancel', {})
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-trade-add-gold]')?.addEventListener('click', () => {
    const curOfferGold = myOffer?.gold ?? 0
    const maxHeroGold = ctx.controller.viewModel.snapshot?.actor.gold ?? 0
    const nextGold = Math.min(maxHeroGold, curOfferGold + 25)
    void ctx
      .dispatchGameplay('trade-offer', { gold: nextGold })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-trade-reset-gold]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('trade-offer', { gold: 0 })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelectorAll<HTMLButtonElement>('[data-trade-toggle-item]').forEach(btn => {
    btn.onclick = () => {
      const iid = btn.getAttribute('data-trade-toggle-item')
      if (!iid) return
      void ctx
        .dispatchGameplay('trade-offer', { toggleItemId: iid })
        .then(() => ctx.scheduleSync(0))
        .catch(() => {})
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-trade-step-qty]').forEach(btn => {
    btn.onclick = () => {
      const iid = btn.getAttribute('data-trade-step-qty')
      const cur = Number(btn.getAttribute('data-cur-qty') ?? '1')
      const max = Math.max(1, Number(btn.getAttribute('data-max-qty') ?? '1'))
      if (!iid) return
      const nextQty = cur >= max ? 1 : cur + 1
      void ctx
        .dispatchGameplay('trade-offer', { setItemQuantity: { itemId: iid, quantity: nextQty } })
        .then(() => ctx.scheduleSync(0))
        .catch(() => {})
    }
  })
  host.querySelector<HTMLButtonElement>('[data-mp-cycle-gametype]')?.addEventListener('click', e => {
    const cur = (e.currentTarget as HTMLElement).getAttribute('data-mp-cycle-gametype') ?? 'cooperative'
    const next = cur === 'cooperative' ? 'free-for-all' : cur === 'free-for-all' ? 'roleplay' : 'cooperative'
    void ctx
      .dispatchGameplay('mp-set-host-rules', {
        gameType: next,
        ...(next === 'free-for-all' ? { allowPlayerKilling: true } : {}),
      })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-mp-cycle-rulespreset]')?.addEventListener('click', e => {
    const cur = (e.currentTarget as HTMLElement).getAttribute('data-mp-cycle-rulespreset') ?? 'enhanced'
    const next = cur === 'enhanced' ? 'vanilla-1074' : cur === 'vanilla-1074' ? 'persistent-world' : 'enhanced'
    void ctx
      .dispatchGameplay('mp-set-host-rules', { rulesPreset: next })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-mp-toggle-pk]')?.addEventListener('click', e => {
    const enable = (e.currentTarget as HTMLElement).getAttribute('data-mp-toggle-pk') === '1'
    void ctx
      .dispatchGameplay('mp-set-host-rules', { allowPlayerKilling: enable })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-mp-toggle-ff]')?.addEventListener('click', e => {
    const enable = (e.currentTarget as HTMLElement).getAttribute('data-mp-toggle-ff') === '1'
    void ctx
      .dispatchGameplay('mp-set-host-rules', { friendlyFireDamage: enable })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-mmo-deploy-vendor]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('clockwork-vendor', { action: 'deploy' })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-mmo-stock-vendor]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('clockwork-vendor', { action: 'stock', itemName: 'Healing Salve', quantity: 2, unitPriceGold: 45 })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-mmo-collect-vendor]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('clockwork-vendor', { action: 'collect' })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelectorAll<HTMLButtonElement>('[data-mmo-buy-vendor]').forEach(btn => {
    btn.onclick = () => {
      const vendorId = btn.getAttribute('data-mmo-buy-vendor') ?? ''
      const listingId = btn.getAttribute('data-mmo-buy-listing') ?? ''
      if (!vendorId || !listingId) return
      void ctx
        .dispatchGameplay('clockwork-vendor', { action: 'buy', vendorId, listingId, quantity: 1 })
        .then(() => ctx.scheduleSync(0))
        .catch(() => {})
    }
  })
  host.querySelector<HTMLButtonElement>('[data-mmo-open-bubble]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('combat-bubble', { action: 'open', radiusTiles: 18 })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelectorAll<HTMLButtonElement>('[data-mmo-shift-polarity]').forEach(btn => {
    btn.onclick = () => {
      const delta = Number(btn.getAttribute('data-mmo-shift-polarity') ?? '-20')
      void ctx
        .dispatchGameplay('shift-regional-polarity', { delta })
        .then(res => {
          const pages = (res as { newspaperPages?: readonly string[] } | null)?.newspaperPages
          if (pages && pages.length > 0 && ctx.openWrittenDocument) {
            ctx.openWrittenDocument({
              title: 'The Tarantian — Persistent World Edition',
              kind: 'newspaper',
              pages,
            })
          } else {
            ctx.scheduleSync(0)
          }
        })
        .catch(() => {})
    }
  })
  host.querySelector<HTMLButtonElement>('[data-mmo-dm-shroud]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('dm-command', { action: 'toggle-shroud' })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelector<HTMLButtonElement>('[data-mmo-dm-broadcast]')?.addEventListener('click', () => {
    void ctx
      .dispatchGameplay('dm-command', {
        action: 'npc-speak',
        npcName: 'Gilbert Bates',
        text: 'Citizens of Arcanum! New steam-rail bounties and expedition charters await the bold!',
      })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelectorAll<HTMLButtonElement>('[data-coop-party-toggle]').forEach(btn => {
    btn.onclick = () => {
      const pid = btn.getAttribute('data-coop-party-toggle')
      const inParty = btn.getAttribute('data-in-party') === '1'
      if (!pid) return
      void ctx
        .dispatchGameplay(inParty ? 'mp-party-disband' : 'mp-party-join', { targetActorId: pid })
        .then(() => ctx.scheduleSync(0))
        .catch(() => {})
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-coop-pvp-attack]').forEach(btn => {
    btn.onclick = () => {
      const pid = btn.getAttribute('data-coop-pvp-attack')
      if (!pid) return
      void ctx
        .dispatchGameplay('pvp-attack', { targetActorId: pid })
        .then(() => ctx.scheduleSync(0))
        .catch(() => {})
    }
  })
  host.querySelector<HTMLButtonElement>('[data-trade-toggle-ready]')?.addEventListener('click', e => {
    const wantReady = (e.currentTarget as HTMLElement).getAttribute('data-trade-toggle-ready') === '1'
    void ctx
      .dispatchGameplay('trade-ready', { ready: wantReady })
      .then(() => ctx.scheduleSync(0))
      .catch(() => {})
  })
  host.querySelectorAll<HTMLButtonElement>('[data-coop-gift-gold]').forEach(btn => {
    btn.onclick = () => {
      const peerId = btn.getAttribute('data-coop-gift-gold') || ''
      const peerName = btn.getAttribute('data-coop-peer-name') || 'Peer'
      const curGold = ctx.controller.viewModel.snapshot?.actor.gold ?? 0
      if (curGold >= 50 && peerId) {
        void ctx.dispatchGameplay('trade-gift', { partnerActorId: peerId, gold: 50 }).catch(() => {})
        ctx.scheduleSync(0)
      }
      btn.textContent = curGold >= 50 ? `Sent 50g to ${peerName}` : 'Need 50g'
    }
  })
  const chatInput = host.querySelector<HTMLInputElement>('[data-coop-chat-input]')
  const sendChat = () => {
    const text = (chatInput?.value ?? '').trim()
    if (!text) return
    if (chatInput) chatInput.value = ''
    void ctx.callbacks.sendChat('party', text).catch(() => {})
    ctx.scheduleSync(0)
  }
  host.querySelector<HTMLButtonElement>('[data-coop-chat-send]')?.addEventListener('click', sendChat)
  chatInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault()
      sendChat()
    }
  })
}

export function renderAudioMixerModal(ctx: SaveCoopAudioRendererHost, saveWin: GuiWidget): void {
  saveWin.element?.setAttribute('data-arcanum-window', 'audio')
  const host = ensureOverlayHost(saveWin, 'save-system', { left: 0, top: 0, width: 800, height: 600 })
  if (!host) return
  const mixer = ctx.controller.viewModel.audioMixer
  const recent = ctx.controller.audio.recentCues.slice(-7).reverse()

  const busRow = (key: 'master' | 'music' | 'ambient' | 'sfx' | 'voice', label: string, val: number) => {
    const pct = Math.round(val * 100)
    return `<div class="oa-audio-bus-row">
      <span class="oa-audio-bus-lbl">${escapeHtml(label)}</span>
      <button type="button" class="oa-sprite-mini-btn" data-audio-step="${key}" data-delta="-0.1">−</button>
      <div class="oa-audio-meter"><div class="oa-audio-meter-fill" style="width:${pct}%"></div></div>
      <span class="oa-audio-pct">${pct}%</span>
      <button type="button" class="oa-sprite-mini-btn" data-audio-step="${key}" data-delta="0.1">+</button>
    </div>`
  }

  host.innerHTML = `
    <div class="oa-saveload-stage oa-coop-stage" data-arcanum-audio-modal="true">
      <div class="oa-saveload-topbar"></div>
      <div class="oa-coop-grid">
        <div class="oa-coop-panel">
          <h4>5-Bus Positional WebAudio Mixer (${mixer.muted ? 'MUTED' : 'ACTIVE'})</h4>
          ${busRow('master', 'Master Bus', mixer.masterVolume)}
          ${busRow('music', 'Chamber Music', mixer.categories.music)}
          ${busRow('ambient', 'Steam & World Ambient', mixer.categories.ambient)}
          ${busRow('sfx', 'Combat & Arcane SFX', mixer.categories.sfx)}
          ${busRow('voice', 'NPC Dialogue Voice', mixer.categories.voice)}
          <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="oa-coop-btn" data-audio-mute="1">${mixer.muted ? '🔊 Unmute Master' : '🔇 Mute Master'}</button>
            <button type="button" class="oa-coop-btn" data-audio-test="ui:fate">✦ Audition Arcane Chime</button>
            <button type="button" class="oa-coop-btn" data-audio-test="ambient:train">🚂 Audition Steam Locomotive</button>
          </div>
        </div>
        <div class="oa-coop-panel">
          <h4>Recent Positional Audio Cues (${recent.length})</h4>
          <div class="oa-coop-quest-list">
            ${
              recent.length === 0
                ? '<div class="oa-coop-muted">No audio cues triggered yet.</div>'
                : recent
                    .map(
                      c =>
                        `<div class="oa-coop-quest-row"><span>[${escapeHtml(c.category.toUpperCase())}] ${escapeHtml(c.soundId)}</span><strong>Gain ${Math.round(c.effectiveGain * 100)}% · Pan ${c.pan.toFixed(2)}</strong></div>`,
                    )
                    .join('')
            }
          </div>
        </div>
      </div>
      <div class="oa-saveload-bottombar">
        <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--back" data-audio-close="1" title="Back / Close (Esc)"></button>
        <div class="oa-saveload-msgbox">
          <div class="oa-save-new-row">
            <button type="button" class="oa-sprite-mini-btn" data-open-party-modal="1">⚔ Co-op Party</button>
            <button type="button" class="oa-sprite-mini-btn" data-open-options-modal="1">⚙ Game Options</button>
          </div>
        </div>
        <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--next" data-audio-close="1" title="Return to Arcanum"></button>
      </div>
    </div>`

  host.querySelectorAll<HTMLButtonElement>('[data-audio-close]').forEach(btn => {
    btn.onclick = () => ctx.closeAllModalWindows()
  })
  host
    .querySelector<HTMLButtonElement>('[data-open-party-modal]')
    ?.addEventListener('click', () => ctx.openWindow('party'))
  host
    .querySelector<HTMLButtonElement>('[data-open-options-modal]')
    ?.addEventListener('click', () => ctx.openWindow('options'))
  host.querySelector<HTMLButtonElement>('[data-audio-mute]')?.addEventListener('click', () => {
    ctx.controller.audio.updateMixer({ muted: !mixer.muted })
    ctx.scheduleSync(0)
  })
  host.querySelectorAll<HTMLButtonElement>('[data-audio-step]').forEach(btn => {
    btn.onclick = () => {
      const bus = btn.getAttribute('data-audio-step')
      const delta = Number(btn.getAttribute('data-delta') ?? '0')
      if (bus === 'master') {
        ctx.controller.audio.updateMixer({
          masterVolume: Math.max(0, Math.min(1, Number((mixer.masterVolume + delta).toFixed(2)))),
        })
      } else if (bus === 'music' || bus === 'ambient' || bus === 'sfx' || bus === 'voice') {
        const cur = mixer.categories[bus]
        ctx.controller.audio.updateMixer({
          categories: { [bus]: Math.max(0, Math.min(1, Number((cur + delta).toFixed(2)))) },
        })
      }
      ctx.scheduleSync(0)
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-audio-test]').forEach(btn => {
    btn.onclick = () => {
      const sid = btn.getAttribute('data-audio-test') ?? 'ui:fate'
      const cat = sid.startsWith('ambient:') ? 'ambient' : 'ui'
      void ctx.controller.audio
        .unlock()
        .then(() => ctx.controller.receiveAudioCue({ version: 53, category: cat, soundId: sid }))
        .then(() => ctx.scheduleSync(0))
    }
  })
}

export function renderSaveAndSystemModal(ctx: SaveCoopAudioRendererHost): void {
  const mgr = ctx.client.guiManager
  const saveWin = mgr.findWidget('saveLoadWin')
  if (!saveWin) return
  if (ctx.activeWindow === 'party') {
    renderPartyAndCoopModal(ctx, saveWin)
    return
  }
  if (ctx.activeWindow === 'audio') {
    renderAudioMixerModal(ctx, saveWin)
    return
  }
  saveWin.element?.setAttribute('data-arcanum-window', 'saves')
  const mode = ctx.state.saveLoadMode
  saveWin.element?.setAttribute('data-save-load-mode', mode)
  const slots = ctx.getSavedCampaignSlots()
  const snap = ctx.controller.viewModel.snapshot
  const activeSlot =
    slots.find(s => s.slot === ctx.state.saveSlotName) ?? (mode === 'load' ? (slots[0] ?? null) : null)
  if (mode === 'load' && activeSlot && ctx.state.saveSlotName !== activeSlot.slot) {
    ctx.state.saveSlotName = activeSlot.slot
  }
  const lv = activeSlot?.level ?? snap?.actor.level ?? 1
  const portUrl = ctx.getPortraitAssetUrl(false, activeSlot?.portraitBase)
  const clientMapId = String((ctx.client as unknown as { map?: { id?: string } }).map?.id ?? 'Arcanum1-024-fixed')
  const liveLocLabel =
    clientMapId === 'Arcanum1-024-fixed'
      ? (ctx.retailGameAreas[String(ctx.currentOverlandAreaId)]?.name ??
        (snap?.overland.currentLocationId ?? 'shrouded-hills')
          .replace(/^loc:/, '')
          .replace(/-/g, ' ')
          .replace(/\b\w/g, c => c.toUpperCase()))
      : clientMapId
  const locLabel = activeSlot?.locationLabel ?? liveLocLabel
  const displaySlotName = activeSlot?.slot ?? (mode === 'load' ? 'No Saved Games' : ctx.state.saveSlotName || 'New Save')
  const displayHeroName = activeSlot?.heroName ?? ctx.heroIdentity.name
  const displayStory = activeSlot
    ? ctx.describeStoryStateSummary(activeSlot.storyState ?? ctx.retailStoryState, activeSlot.mapId ?? clientMapId)
    : mode === 'load'
      ? 'No saved games were found. Save your progress from the Pause Menu or press F7 for Quick Save.'
      : ctx.describeStoryStateSummary(ctx.retailStoryState, clientMapId)
  const displayDate = activeSlot?.savedAt ? activeSlot.savedAt.slice(0, 10) : '1/3/1885'
  const displayTime =
    activeSlot?.savedAt && activeSlot.savedAt.length > 11 ? activeSlot.savedAt.slice(11, 19) : '16:25:02'

  // Full 800x600 Save/Load stage matching retail Wine capture 20261212T234005736761Z-parity-loadgame.png
  const host = ensureOverlayHost(saveWin, 'save-system', { left: 0, top: 0, width: 800, height: 600 })
  if (!host) return
  if (
    typeof document !== 'undefined' &&
    host.contains(document.activeElement) &&
    document.activeElement?.classList.contains('oa-save-input')
  ) {
    return
  }

  const listRowsHtml =
    mode === 'save'
      ? `<button type="button" class="oa-saveload-row${!activeSlot ? ' is-selected' : ''}" data-select-slot="__new__">&lt;New Save Game&gt;</button>` +
        slots
          .map(
            s =>
              `<button type="button" class="oa-saveload-row${activeSlot?.slot === s.slot ? ' is-selected' : ''}" data-select-slot="${escapeHtml(s.slot)}">${escapeHtml(s.slot)}</button>`,
          )
          .join('')
      : slots.length === 0
        ? `<div class="oa-save-empty">No saved games found.</div>`
        : slots
            .map(
              s =>
                `<button type="button" class="oa-saveload-row${activeSlot?.slot === s.slot ? ' is-selected' : ''}" data-select-slot="${escapeHtml(s.slot)}" data-load-slot="${escapeHtml(s.slot)}">${escapeHtml(s.slot)}</button>`,
            )
            .join('')

  // Original Arcanum.exe Load Game has a clean black message box; Save Game shows the save-name entry field.
  const msgBoxHtml =
    mode === 'save'
      ? `<div class="oa-save-new-row">
          <input type="text" class="oa-save-input" value="${escapeHtml(ctx.state.saveSlotName)}" placeholder="Enter save name..." aria-label="Save slot name" />
          <button type="button" class="oa-sprite-mini-btn" data-save-new="1">Save</button>
          <button type="button" class="oa-sprite-mini-btn" data-quicksave="1">F7 Quick</button>
        </div>`
      : slots.length === 0
        ? `<div class="oa-save-empty">Select a saved game to load.</div>`
        : ''

  host.innerHTML = `
    <div class="oa-saveload-stage" data-save-load-mode="${mode}">
      <div class="oa-saveload-topbar"></div>
      <div class="oa-saveload-mid">
        <div class="oa-saveload-list" role="listbox" aria-label="${mode === 'load' ? 'Load Saved Game' : 'Save Game'}">
          ${listRowsHtml}
        </div>
        <button type="button" class="oa-saveload-del-btn" data-del-slot="${activeSlot ? escapeHtml(activeSlot.slot) : ''}" ${activeSlot ? '' : 'disabled'} title="Delete Selected Save"></button>

        <div class="oa-saveload-oval">
          <div class="oa-saveload-oval-inner">
            <div class="oa-saveload-oval-top">
              <div class="oa-saveload-date">${escapeHtml(displayDate)}<br />${escapeHtml(displayTime)}</div>
              <div class="oa-saveload-port">${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : ''}</div>
              <div class="oa-saveload-level">Level ${lv}</div>
            </div>
            <div class="oa-saveload-meta-lines">
              <div>${escapeHtml(displaySlotName)}</div>
              <div>${escapeHtml(displayHeroName)}</div>
              <div>${escapeHtml(locLabel)}</div>
              <p class="oa-saveload-story">${escapeHtml(displayStory)}</p>
            </div>
          </div>
          <div class="oa-saveload-oval-frame"></div>
        </div>
      </div>
      <div class="oa-saveload-bottombar">
        <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--back" data-save-back="1" title="Cancel / Back (Esc)"></button>
        <div class="oa-saveload-msgbox">
          ${msgBoxHtml}
        </div>
        <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--next" data-save-accept="1" ${mode === 'load' && !activeSlot ? 'disabled' : ''} title="${mode === 'load' ? 'Load Selected Save' : 'Save Game'}"></button>
      </div>
    </div>`

  const input = host.querySelector<HTMLInputElement>('.oa-save-input')
  input?.addEventListener('input', () => {
    ctx.state.saveSlotName = input.value.trim() || 'campaign-1'
  })
  input?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && mode === 'save') {
      e.preventDefault()
      void ctx.saveCampaignSlot(ctx.state.saveSlotName)
    }
  })
  host.querySelector<HTMLButtonElement>('[data-save-new]')?.addEventListener('click', () => {
    void ctx.saveCampaignSlot(ctx.state.saveSlotName)
  })
  host.querySelector<HTMLButtonElement>('[data-save-accept]')?.addEventListener('click', () => {
    if (mode === 'load') {
      if (activeSlot) void ctx.loadCampaignSlot(activeSlot.slot)
    } else {
      void ctx.saveCampaignSlot(ctx.state.saveSlotName)
    }
  })
  host.querySelector<HTMLButtonElement>('[data-save-back]')?.addEventListener('click', () => {
    ctx.closeAllModalWindows()
  })
  host.querySelector<HTMLButtonElement>('[data-quicksave]')?.addEventListener('click', () => {
    void ctx.saveCampaignSlot('quicksave')
  })
  host.querySelectorAll<HTMLButtonElement>('[data-select-slot]').forEach(btn => {
    btn.onclick = () => {
      const s = btn.getAttribute('data-select-slot')
      if (s === '__new__') {
        ctx.state.saveSlotName = `save-${slots.length + 1}`
        ctx.scheduleSync(0)
      } else if (s) {
        ctx.state.saveSlotName = s
        ctx.scheduleSync(0)
      }
    }
    btn.ondblclick = () => {
      const s = btn.getAttribute('data-load-slot')
      if (s && mode === 'load') void ctx.loadCampaignSlot(s)
    }
  })
  host.querySelector<HTMLButtonElement>('[data-del-slot]')?.addEventListener('click', e => {
    const s = (e.currentTarget as HTMLElement).getAttribute('data-del-slot')
    if (s) void ctx.deleteCampaignSlot(s)
  })
}
