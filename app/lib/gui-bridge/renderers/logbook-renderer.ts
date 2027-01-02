// SPDX-License-Identifier: GPL-3.0-or-later
import { ArcanumHudController } from '@openarcanum/agate/browser'
import type GuiButton from '../../../pods/components/gui-button/component'
import type { GameClient, ItemRow, JournalState } from '../../../types/runtime'
import { renderBitmapTextHtml } from '../../arcanum-bitmap-font'
import { t } from '../../i18n'
import { ensureOverlayHost, escapeHtml, setOverlayHtml } from '../dom-helpers'
import {
  getLoadedArchiveLoreSync,
  resolveRetailBackgroundLore,
  resolveRetailQuestLogText,
  resolveRetailStoryStateText,
} from '../data/archive-lore-catalog'
import {
  buildReactiveTarantianPages,
  resolveOracleQuestDisplay,
} from '../actions/oracle-quest-progression'
import type { ActiveCharacterInjury, CustomMapNote, ExtendedWindowId, WrittenDocumentView } from '../types'

export interface LogbookRendererHost {
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly latestJournal: JournalState | null
  readonly selectedBookTab: string
  readonly actionLog: readonly string[]
  readonly activeInjuries: readonly ActiveCharacterInjury[]
  readonly activePaganBlessings: ReadonlyMap<string, string>
  readonly customFieldNotes: string[]
  readonly customMapNotes: readonly CustomMapNote[]
  readonly dialogueGlobalFlags: ReadonlyMap<number, number>
  readonly dialogueGlobalVariables: ReadonlyMap<number, number>
  readonly poisonLevel: number
  readonly recordedRumors: readonly string[]
  readonly recordedScars: readonly string[]
  readonly retailKills: number
  readonly retailQuestLog: {
    readonly quests: Record<string, string>
    readonly rumors: Record<string, string>
    readonly reputations: Record<string, string>
    readonly storyStates: Record<string, string>
  }
  readonly retailQuestStates: ReadonlyMap<number, number>
  readonly retailStoryState: number
  readonly retailXpEarned: number
  readonly pcAlignment: number
  readonly heroName: string
  readonly factionStandings?: ReadonlyArray<{
    readonly factionId: string
    readonly factionName: string
    readonly standing: number
    readonly hostile: boolean
    readonly shopBanned: boolean
    readonly shopPriceMultiplier: number
  }>
  readonly state: {
    bookPageIndex: number
    questFilter: 'all' | 'active' | 'completed' | 'botched'
    bookSearchQuery?: string
    pinnedQuestTitle?: string | null
  }
  readonly enhancedQolEnabled?: boolean
  readonly deleteMapNote: (noteId: string) => void
  readonly dispatchGameplay: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly getEffectiveSkillState: (skillId: string) => { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }
  readonly getKeyringItems: () => readonly ItemRow[]
  readonly openWindow: (win: ExtendedWindowId) => void
  readonly openWrittenDocument: (doc: WrittenDocumentView) => void
  readonly scheduleSync: (delayMs?: number) => void
  readonly setMapViewMode: (mode: 'world' | 'local') => void
  readonly useMedicalHealSkill: (options?: { readonly neutralizePoison?: boolean }) => Promise<unknown>
}

export function renderLogbookModal(ctx: LogbookRendererHost): void {
  const mgr = ctx.client.guiManager
  const bookWin = mgr.findWidget('bookWin')
  if (!bookWin) return
  bookWin.element?.setAttribute('data-arcanum-window', 'records')
  for (const tabName of ['Note', 'Quest', 'Rep', 'BlessCurse', 'EgoInjure', 'BackGrnd', 'Keys'] as const) {
    const tabBtn = (mgr.findWidget(`bookWin.${tabName}Switch`) ?? mgr.findWidget(`${tabName}Switch`)) as
      | GuiButton
      | undefined
    tabBtn?.setActiveState(tabName === ctx.selectedBookTab)
  }
  const host = ensureOverlayHost(bookWin, 'book-pages', { left: 48, top: 38, width: 458, height: 304 })
  if (!host) return

  const snap = ctx.controller.viewModel.snapshot
  const journalQuests = ctx.latestJournal?.entries ?? []
  const betaQuests = snap?.sharedQuests ?? []
  const npcs = snap?.worldNpcs ?? []

  let leftPageHtml = ''
  let rightPageHtml = ''
  let maxSpreadIndex = 0

  switch (ctx.selectedBookTab) {
    case 'Quest': {
      const heroInt = snap?.actor.attributes.intelligence ?? 8
      const archiveLore = getLoadedArchiveLoreSync()
      const mergedMap = new Map<string, { title: string; status: string; text: string }>()

      for (const [qId, numState] of ctx.retailQuestStates.entries()) {
        if (numState <= 0) continue
        const qKey = String(qId)
        const disp = resolveOracleQuestDisplay({
          questId: qId,
          rawNumericState: numState,
          heroIntelligence: heroInt,
          normalProse: archiveLore.quests[qKey] ?? ctx.retailQuestLog.quests[qKey],
          dumbProse: archiveLore.questsDumb[qKey],
        })
        mergedMap.set(`quest-${qId}`, {
          title: disp.title,
          status: disp.status,
          text: disp.text,
        })
      }

      for (const q of betaQuests) {
        const key = q.id || q.title
        if (mergedMap.has(key)) continue
        const idMatch = /^quest-(\d+)$/i.exec((q.id || q.title).trim())
        if (idMatch) {
          const qKey = idMatch[1]!
          const disp = resolveOracleQuestDisplay({
            questId: qKey,
            rawStatus: q.status,
            heroIntelligence: heroInt,
            normalProse: resolveRetailQuestLogText(qKey, 8) ?? ctx.retailQuestLog.quests[qKey],
            dumbProse: archiveLore.questsDumb[qKey],
          })
          mergedMap.set(key, {
            title: q.title && !/^quest-\d+$/i.test(q.title) ? q.title : disp.title,
            status: disp.status,
            text: disp.text,
          })
        } else {
          mergedMap.set(key, {
            title: q.title,
            status: q.status === 'failed' ? 'botched' : q.status,
            text: '',
          })
        }
      }

      for (const q of journalQuests) {
        const key = `journal:${q.title}`
        if (!mergedMap.has(key)) {
          mergedMap.set(key, { title: q.title, status: q.status, text: q.text })
        }
      }

      const searchQ = (ctx.state.bookSearchQuery ?? '').trim().toLowerCase()
      const matchesQuestSearch = (q: { title: string; text: string }) =>
        !searchQ || q.title.toLowerCase().includes(searchQ) || q.text.toLowerCase().includes(searchQ)

      const allQuests = [...mergedMap.values()].filter(matchesQuestSearch)
      const activeQuests = allQuests.filter(q => q.status !== 'completed' && q.status !== 'botched')
      const doneQuests = allQuests.filter(q => q.status === 'completed')
      const botchedQuests = allQuests.filter(q => q.status === 'botched')

      const searchInputHtml =
        ctx.enhancedQolEnabled !== false
          ? `<div class="oa-enhanced-qol-bar" style="display:flex;gap:4px;margin-bottom:5px">
              <input type="search" data-book-search="1" value="${escapeHtml(ctx.state.bookSearchQuery ?? '')}" placeholder="Search quests..." style="flex:1;padding:1px 5px;font-size:10px;background:rgba(255,248,226,0.65);border:1px solid #7d6238;color:#2b1d0e" />
            </div>`
          : ''

      const filterBarHtml = `${searchInputHtml}<div style="display:flex;gap:4px;margin-bottom:6px;flex-wrap:wrap">
        <button type="button" class="oa-book-pill${ctx.state.questFilter === 'all' ? ' is-active' : ''}" data-qfilter="all">All (${allQuests.length})</button>
        <button type="button" class="oa-book-pill${ctx.state.questFilter === 'active' ? ' is-active' : ''}" data-qfilter="active">Accepted (${activeQuests.length})</button>
        <button type="button" class="oa-book-pill${ctx.state.questFilter === 'completed' ? ' is-active' : ''}" data-qfilter="completed">Completed (${doneQuests.length})</button>
        ${botchedQuests.length > 0 || ctx.state.questFilter === 'botched' ? `<button type="button" class="oa-book-pill${ctx.state.questFilter === 'botched' ? ' is-active' : ''}" data-qfilter="botched">Botched (${botchedQuests.length})</button>` : ''}
      </div>`

      const leftList =
        ctx.state.questFilter === 'completed'
          ? doneQuests
          : ctx.state.questFilter === 'botched'
            ? botchedQuests
            : activeQuests

      maxSpreadIndex = leftList.length > 0 ? Math.max(0, Math.ceil(leftList.length / 6) - 1) : 0
      const clampOffset = (len: number): number => {
        if (len <= 0) return 0
        const maxPage = Math.max(0, Math.ceil(len / 6) - 1)
        if (ctx.state.bookPageIndex > maxPage) ctx.state.bookPageIndex = maxPage
        return ctx.state.bookPageIndex * 6
      }
      const qOffset = clampOffset(leftList.length)
      leftPageHtml =
        filterBarHtml +
        (leftList.length === 0
          ? `<p class="oa-book-muted">No ${ctx.state.questFilter === 'all' ? 'active' : ctx.state.questFilter} quests recorded yet.</p>`
          : leftList
              .slice(qOffset, qOffset + 6)
              .map(q => {
                const badge =
                  q.status === 'botched'
                    ? ' <span style="color:#8b1e16">[BOTCHED]</span>'
                    : q.status === 'completed'
                      ? ' <span style="color:#2b5c2a">[DONE]</span>'
                      : q.status === 'achieved'
                        ? ' <span style="color:#6c4c12">[READY]</span>'
                        : ''
                const strike = q.status === 'botched' ? ' style="text-decoration:line-through;opacity:0.82"' : ''
                const isPinned = ctx.state.pinnedQuestTitle === q.title
                const pinBtn =
                  ctx.enhancedQolEnabled !== false
                    ? ` <button type="button" class="oa-book-pill oa-enhanced-qol-bar${isPinned ? ' is-active' : ''}" style="padding:0 4px;font-size:9px" data-pin-quest="${escapeHtml(q.title)}" title="Pin quest to tactical HUD">${isPinned ? '📌 Pinned' : 'Pin'}</button>`
                    : ''
                return `<div class="oa-book-entry"${strike}><strong>${escapeHtml(q.title)}${badge}</strong>${pinBtn}${q.text ? `<p>${escapeHtml(q.text)}</p>` : ''}</div>`
              })
              .join(''))
      const storyState =
        resolveRetailStoryStateText(ctx.retailStoryState) ??
        ctx.retailQuestLog.storyStates[String(ctx.retailStoryState)] ??
        ctx.retailQuestLog.storyStates['0'] ??
        'Having been given the strange ring by Preston Radcliffe, you are currently attempting to find its owner.'
      rightPageHtml =
        (doneQuests.length > 0 && ctx.state.questFilter === 'all'
          ? `<h5 class="oa-book-subhdr">Completed Quests (${doneQuests.length})</h5>` +
            doneQuests
              .slice(0, 4)
              .map(
                q =>
                  `<div class="oa-book-entry oa-book-entry--completed"><strong>✓ ${escapeHtml(q.title)}</strong>${q.text ? `<p>${escapeHtml(q.text)}</p>` : ''}</div>`,
              )
              .join('')
          : '') +
        (botchedQuests.length > 0 && ctx.state.questFilter === 'all'
          ? `<h5 class="oa-book-subhdr" style="color:#8b1e16">Botched Quests (${botchedQuests.length})</h5>` +
            botchedQuests
              .slice(0, 2)
              .map(
                q =>
                  `<div class="oa-book-entry" style="text-decoration:line-through;color:#6f231c"><strong>✗ ${escapeHtml(q.title)}</strong></div>`,
              )
              .join('')
          : '') +
        `<div class="oa-book-entry"><strong>Current Story State (#${ctx.retailStoryState})</strong><p>${escapeHtml(storyState)}</p></div>` +
        (ctx.recordedRumors.length > 0
          ? `<div class="oa-book-entry"><strong>Discovered Clues &amp; Headlines</strong>${ctx.recordedRumors
              .slice(-3)
              .map(r => `<p>• ${escapeHtml(r)}</p>`)
              .join('')}</div>`
          : '')
      break
    }
    case 'Note': {
      const rumors = [...ctx.recordedRumors, ...(snap?.actor.rumors ?? []), ...ctx.customFieldNotes]
      const defaultChronicles = [
        {
          date: 'Jan 1, 1885  3:00pm',
          text: 'It seems as if only I have survived the crash of the I.F.S. Zephyr. The zeppelin was unexpectedly set upon by strange flying machines. Among the wreckage I found a dying gnome who gave me a signet ring and bid me to find the boy who owned it.',
        },
        {
          date: 'Jan 1, 1885  4:13pm',
          text: 'After I dragged myself from the wreckage of the zeppelin crash, I was approached by a monk of the Panarii religion. He seems to believe that I am the "Living One", the reincarnation of some deity of theirs.',
        },
      ]
      const maxRumorPage = rumors.length > 0 ? Math.max(0, Math.ceil(rumors.length / 6) - 1) : 0
      maxSpreadIndex = maxRumorPage
      if (ctx.state.bookPageIndex > maxRumorPage) ctx.state.bookPageIndex = maxRumorPage
      const rOffset = ctx.state.bookPageIndex * 6
      leftPageHtml =
        rumors.length > 0
          ? rumors
              .slice(rOffset, rOffset + 6)
              .map(r => `<div class="oa-book-entry">${escapeHtml(r)}</div>`)
              .join('')
          : defaultChronicles
              .map(c => `<div class="oa-book-entry"><strong>${c.date}</strong><p>${c.text}</p></div>`)
              .join('')
      const customNotesHtml =
        ctx.customMapNotes.length > 0
          ? `<h5 class="oa-book-subhdr">Field &amp; Town Map Notes (${ctx.customMapNotes.length})</h5>` +
            ctx.customMapNotes
              .slice(-4)
              .map(
                n => `
            <div class="oa-book-entry oa-book-map-note">
              <div class="oa-book-note-hdr">
                <strong>📌 ${escapeHtml(n.title)}</strong>
                <button type="button" class="oa-book-link" data-del-map-note="${escapeHtml(n.id)}" title="Delete Map Note">✕</button>
              </div>
              <div class="oa-book-muted">${escapeHtml(n.areaName)} [${n.tile[0]}, ${n.tile[1]}]</div>
              <p>${escapeHtml(n.text)}</p>
            </div>`,
              )
              .join('')
          : `
        <div class="oa-book-entry">
          <strong>Jan 1, 1885  6:33pm</strong>
          <p>The "Living One" is meant to be the reincarnation of an Elf named Nasrudin, a powerful elf wizard. Shrouded Hills lies down the mountain pass to the south.</p>
        </div>`
      rightPageHtml = `${customNotesHtml}
        <div class="oa-book-entry" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="oa-book-pill" data-open-local-map="1">Open Local Town Map</button>
          <button type="button" class="oa-book-pill" data-open-written="1">Read The Tarantian</button>
        </div>`
      break
    }
    case 'Rep': {
      const archiveLore = getLoadedArchiveLoreSync()
      const retailReps: string[] = []
      for (const [flagId, val] of ctx.dialogueGlobalFlags.entries()) {
        if (flagId >= 3000 && flagId < 4000 && val > 0) {
          const repId = flagId - 3000
          const txt =
            archiveLore.reputations[String(repId)] ??
            ctx.retailQuestLog.reputations[String(repId)] ??
            `Town Reputation #${repId}`
          if (!retailReps.includes(txt)) retailReps.push(txt)
        }
      }
      const reps = [...new Set([...(snap?.actor.reputations ?? []), ...retailReps])]
      const totalKills = (snap?.actor.kills ?? 0) + ctx.retailKills
      const maxRepPage = reps.length > 0 ? Math.max(0, Math.ceil(reps.length / 6) - 1) : 0
      maxSpreadIndex = maxRepPage
      if (ctx.state.bookPageIndex > maxRepPage) ctx.state.bookPageIndex = maxRepPage
      const repOffset = ctx.state.bookPageIndex * 6
      leftPageHtml =
        `<div class="oa-book-entry"><strong>Total Kills Recorded:</strong> ${totalKills}</div>` +
        (ctx.retailXpEarned > 0
          ? `<div class="oa-book-entry"><strong>Combat XP Earned:</strong> +${ctx.retailXpEarned}</div>`
          : '') +
        `<h5 class="oa-book-subhdr" style="margin-top:6px">Earned Reputations (${reps.length})</h5>` +
        (reps.length > 0
          ? reps
              .slice(repOffset, repOffset + 6)
              .map(r => `<div class="oa-book-entry">★ ${escapeHtml(r)}</div>`)
              .join('')
          : '<p class="oa-book-muted">No town reputations earned yet.</p>')
      const standings = ctx.factionStandings ?? []
      const factionEntriesHtml =
        standings.length > 0
          ? standings
              .map(f => {
                const band =
                  f.standing <= -50
                    ? 'Hostile'
                    : f.standing <= -20
                      ? 'Suspicious'
                      : f.standing < 30
                        ? 'Neutral'
                        : f.standing < 70
                          ? 'Friendly'
                          : 'Revered'
                return `<div class="oa-book-entry"><strong>${escapeHtml(f.factionName)}</strong>: ${f.standing >= 0 ? `+${f.standing}` : f.standing} (${band}${f.shopBanned ? ', Banned' : ''})</div>`
              })
              .join('')
          : Object.keys(archiveLore.factions).length > 0
            ? `<p class="oa-book-muted">${Object.keys(archiveLore.factions).length} Arcanum factions tracked (Neutral).</p>`
            : '<p class="oa-book-muted">No faction standings altered yet.</p>'
      rightPageHtml = `<h5 class="oa-book-subhdr">Alignment &amp; Aptitude</h5>
        <div class="oa-book-entry">Alignment: <strong>${ctx.pcAlignment > 0 ? `+${ctx.pcAlignment} (Good)` : ctx.pcAlignment < 0 ? `${ctx.pcAlignment} (Evil)` : '0 (Neutral)'}</strong></div>
        <div class="oa-book-entry">Aptitude: <strong>${escapeHtml(ctx.controller.viewModel.aptitudeLabel)}</strong></div>
        <div class="oa-book-entry">Fate Points: <strong>${snap?.actor.fatePoints ?? 0}</strong></div>
        <h5 class="oa-book-subhdr" style="margin-top:8px">Faction Standings</h5>
        ${factionEntriesHtml}`
      break
    }
    case 'BlessCurse': {
      const bSet = new Set<string>([...(snap?.actor.blessings ?? []), ...ctx.activePaganBlessings.values()])
      const b = [...bSet]
      const c = snap?.actor.curses ?? []
      const circleBits = ctx.dialogueGlobalVariables.get(1065) ?? 0
      const circleSummary: string[] = []
      if (circleBits & 1) circleSummary.push('Good Circle (Halcyon)')
      if (circleBits & 2) circleSummary.push('Evil Circle (Moorindal)')
      if ((circleBits & 12) === 12) circleSummary.push("Neutral Circle (Kai'tan)")
      if (circleBits & 16) circleSummary.push('All-Father (Velorien)')
      leftPageHtml =
        `<h5 class="oa-book-subhdr">Divine Blessings</h5>` +
        (b.length > 0
          ? b.map(x => `<div class="oa-book-entry">${escapeHtml(x)}</div>`).join('')
          : '<p class="oa-book-muted">No active blessings.</p>') +
        (circleSummary.length > 0
          ? `<div class="oa-book-entry" style="margin-top:8px"><strong>Circles Completed:</strong> ${escapeHtml(circleSummary.join(' · '))}</div>`
          : '')
      rightPageHtml =
        `<h5 class="oa-book-subhdr">Curses</h5>` +
        (c.length > 0
          ? c.map(x => `<div class="oa-book-entry">${escapeHtml(x)}</div>`).join('')
          : '<p class="oa-book-muted">No curses upon you.</p>')
      break
    }
    case 'EgoInjure': {
      const scars = [...new Set([...(snap?.actor.healedInjuries ?? []), ...ctx.recordedScars])]
      const activeHtml =
        ctx.activeInjuries.length > 0
          ? ctx.activeInjuries
              .map(
                inj =>
                  `<div class="oa-book-entry oa-book-injury-active"><strong>🩸 ${escapeHtml(inj.label)}</strong> <span>(${escapeHtml(inj.penaltyText)})</span></div>`,
              )
              .join('')
          : '<p class="oa-book-muted">No active crippling wounds.</p>'
      const poisonHtml =
        ctx.poisonLevel > 0
          ? `<div class="oa-book-entry oa-book-injury-poison"><strong>☠ Venom Affliction:</strong> Severity ${ctx.poisonLevel}</div>`
          : ''
      const scarsHtml =
        scars.length > 0
          ? `<h5 class="oa-book-subhdr" style="margin-top:8px">Battle Scars (${scars.length})</h5>` +
            scars.map(x => `<div class="oa-book-entry">${escapeHtml(x)}</div>`).join('')
          : ''
      leftPageHtml = `<h5 class="oa-book-subhdr">Active Wounds &amp; Afflictions</h5>${poisonHtml}${activeHtml}${scarsHtml}`
      const effHeal = ctx.getEffectiveSkillState('heal')
      rightPageHtml = `<h5 class="oa-book-subhdr">Physical Condition</h5>
        <div class="oa-book-entry">Health: ${ctx.controller.viewModel.healthVial.current} / ${ctx.controller.viewModel.healthVial.max}</div>
        <div class="oa-book-entry">Fatigue: ${ctx.controller.viewModel.fatigueVial.current} / ${ctx.controller.viewModel.fatigueVial.max}</div>
        <div class="oa-book-entry">Poison Status: <strong>${ctx.poisonLevel > 0 ? `Poisoned (${ctx.poisonLevel})` : 'Clean'}</strong></div>
        <div class="oa-book-entry">Medical Heal: <strong>Rank ${effHeal.ranks}${effHeal.training !== 'none' ? ` (${effHeal.training.toUpperCase()})` : ''}</strong></div>
        <div class="oa-book-entry" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="oa-book-pill" data-medical-heal="1">🩹 Bind Wounds (Heal Skill)</button>
          ${ctx.poisonLevel > 0 ? '<button type="button" class="oa-book-pill" data-purge-poison="1">⚗ Neutralize Venom</button>' : ''}
        </div>`
      break
    }
    case 'BackGrnd': {
      const bgId = snap?.actor.backgroundId ?? 'none'
      const bg = ArcanumHudController.catalogs.backgrounds.find(b => b.id === bgId)
      const archiveBg = resolveRetailBackgroundLore(bg?.name ?? bgId)
      const bgTitle = archiveBg?.name ?? bg?.name ?? 'Zephyr Survivor'
      const bgDesc =
        archiveBg?.description ??
        bg?.description ??
        'Sole survivor of the IFS Zephyr crash in the mountains above Shrouded Hills.'
      leftPageHtml = `<div class="oa-book-entry"><strong>${escapeHtml(bgTitle)}</strong></div>
        <p class="oa-book-muted">${escapeHtml(bgDesc)}</p>`
      const canChooseInitialBg = snap?.actor.heroSelected !== true && (snap?.actor.level ?? 1) <= 1
      rightPageHtml = canChooseInitialBg
        ? `<h5 class="oa-book-subhdr">Choose / Apply Background</h5>
        <div class="oa-book-scroll" style="max-height:220px">
          ${ArcanumHudController.catalogs.backgrounds
            .slice(0, 8)
            .map(
              b =>
                `<button type="button" class="oa-book-pill" style="display:block;width:100%;text-align:left;margin-bottom:3px" data-apply-bg="${escapeHtml(b.id)}">${escapeHtml(b.name)}</button>`,
            )
            .join('')}
        </div>`
        : `<h5 class="oa-book-subhdr">Character Origin</h5>
        <div class="oa-book-entry"><strong>Name:</strong> ${escapeHtml(ctx.heroName)}</div>
        <div class="oa-book-entry"><strong>Race &amp; Gender:</strong> ${escapeHtml(snap?.actor.race ?? 'Human')} (${escapeHtml(snap?.actor.gender ?? 'male')}), Age ${snap?.actor.age ?? 20}</div>
        <div class="oa-book-entry"><strong>Background:</strong> ${escapeHtml(bgTitle)}</div>
        <p class="oa-book-muted" style="margin-top:6px">Character background is permanently established at character creation.</p>`
      break
    }
    case 'Keys':
    default: {
      const keys = ctx.getKeyringItems()
      const maxKeyPage = keys.length > 0 ? Math.max(0, Math.ceil(keys.length / 6) - 1) : 0
      maxSpreadIndex = maxKeyPage
      if (ctx.state.bookPageIndex > maxKeyPage) ctx.state.bookPageIndex = maxKeyPage
      const keyOffset = ctx.state.bookPageIndex * 6
      leftPageHtml =
        `<h5 class="oa-book-subhdr">Keyring (${keys.length})</h5>` +
        (keys.length > 0
          ? keys
              .slice(keyOffset, keyOffset + 6)
              .map(
                k =>
                  `<div class="oa-book-entry">🗝 <strong>${escapeHtml(k.label)}</strong> <span class="oa-book-muted">(Auto-Unlocks Doors/Chests)</span></div>`,
              )
              .join('')
          : '<p class="oa-book-muted">No keys on keyring.</p>')
      rightPageHtml =
        `<h5 class="oa-book-subhdr">Recent Chronicles</h5>` +
        ctx.actionLog
          .slice(-6)
          .map(l => `<div class="oa-book-entry">${escapeHtml(l)}</div>`)
          .join('')
      break
    }
  }

  // Authentic Arcanum.exe boundary rule: hide PageTurnL on first spread and PageTurnR on final spread
  const prevBtn = mgr.findWidget('bookWin.prevPageBtn')
  const nextBtn = mgr.findWidget('bookWin.nextPageBtn')
  if (ctx.state.bookPageIndex <= 0) prevBtn?.hide()
  else prevBtn?.show()
  if (ctx.state.bookPageIndex >= maxSpreadIndex) nextBtn?.hide()
  else nextBtn?.show()

  const tabHeadings: Readonly<Record<string, string>> = {
    Note: t('book.rumorsNotes'),
    Quest: t('book.quests'),
    Rep: t('book.killsReputations'),
    BlessCurse: t('book.blessingsCurses'),
    EgoInjure: t('book.injuriesScars'),
    BackGrnd: t('book.background'),
    Keys: t('book.keyring'),
  }
  const bookHeading = tabHeadings[ctx.selectedBookTab] ?? `-${ctx.selectedBookTab.toUpperCase()}-`
  const headingBmp = renderBitmapTextHtml(mgr, 'morph15font', bookHeading, {
    color: '#332010',
    align: 'center',
    shadow: false,
  })
  host.innerHTML = `
    <div class="oa-book-two-page">
      <div class="oa-book-page">
        <h4 class="oa-book-heading oa-book-heading--centered">${headingBmp}</h4>
        <div class="oa-book-scroll">${leftPageHtml}</div>
        <div class="oa-book-page-num">-${ctx.state.bookPageIndex * 2 + 1}-</div>
      </div>
      <div class="oa-book-page">
        <h4 class="oa-book-heading oa-book-heading--centered">${headingBmp}</h4>
        <div class="oa-book-scroll">${rightPageHtml}</div>
        <div class="oa-book-page-num">-${ctx.state.bookPageIndex * 2 + 2}-</div>
      </div>
    </div>`

  host.querySelectorAll<HTMLButtonElement>('[data-qfilter]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const f = btn.getAttribute('data-qfilter')
      if (f === 'all' || f === 'active' || f === 'completed' || f === 'botched') {
        ctx.state.questFilter = f
        ctx.scheduleSync(0)
      }
    }
  })
  host.querySelector<HTMLInputElement>('[data-book-search]')?.addEventListener('change', e => {
    ctx.state.bookSearchQuery = (e.currentTarget as HTMLInputElement).value
    ctx.state.bookPageIndex = 0
    ctx.scheduleSync(0)
  })
  host.querySelectorAll<HTMLButtonElement>('[data-pin-quest]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const qt = btn.getAttribute('data-pin-quest') ?? ''
      ctx.state.pinnedQuestTitle = ctx.state.pinnedQuestTitle === qt ? null : qt
      ctx.scheduleSync(0)
    }
  })
  host.querySelector<HTMLButtonElement>('[data-add-note]')?.addEventListener('click', e => {
    e.stopPropagation()
    const ta = host.querySelector<HTMLTextAreaElement>('.oa-book-note-input')
    const txt = ta?.value.trim()
    if (txt) {
      ctx.customFieldNotes.push(txt)
      ctx.scheduleSync(0)
    }
  })
  host.querySelector<HTMLButtonElement>('[data-open-written]')?.addEventListener('click', e => {
    e.stopPropagation()
    ctx.openWrittenDocument({
      title: 'The Tarantian — Special Edition',
      kind: 'newspaper',
      pages: buildReactiveTarantianPages(ctx.retailQuestStates, ctx.retailStoryState, ctx.heroName),
    })
  })
  host.querySelectorAll<HTMLButtonElement>('[data-apply-bg]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const id = btn.getAttribute('data-apply-bg')
      if (id) void ctx.dispatchGameplay('apply-background', { backgroundId: id })
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-del-map-note]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const id = btn.getAttribute('data-del-map-note')
      if (id) ctx.deleteMapNote(id)
    }
  })
  host.querySelector<HTMLButtonElement>('[data-open-local-map]')?.addEventListener('click', e => {
    e.stopPropagation()
    ctx.setMapViewMode('local')
  })
  host.querySelector<HTMLButtonElement>('[data-medical-heal]')?.addEventListener('click', e => {
    e.stopPropagation()
    void ctx.useMedicalHealSkill({ neutralizePoison: false })
  })
  host.querySelector<HTMLButtonElement>('[data-purge-poison]')?.addEventListener('click', e => {
    e.stopPropagation()
    void ctx.useMedicalHealSkill({ neutralizePoison: true })
  })
  host.querySelectorAll<HTMLButtonElement>('[data-action="arcanum-target-npc"]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const npcId = btn.getAttribute('data-npc-id')
      const found = npcs.find(n => n.id === npcId)
      if (found) {
        ctx.controller.setSelectedTarget({
          id: found.id,
          name: found.name,
          kind: found.lootableCorpseId ? 'corpse' : 'npc',
          hp: found.hp,
          maxHp: found.maxHp,
          hostile: found.hostile,
          corpseId: found.lootableCorpseId,
        })
        ctx.scheduleSync(0)
      }
    }
  })
}

