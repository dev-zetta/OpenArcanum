// SPDX-License-Identifier: GPL-3.0-or-later
import { ArcanumHudController } from '@openarcanum/agate/browser'
import type GuiButton from '../../../pods/components/gui-button/component'
import type { GameClient, ItemRow, JournalState } from '../../../types/runtime'
import { renderBitmapTextHtml } from '../../arcanum-bitmap-font'
import { ensureOverlayHost, escapeHtml, setOverlayHtml } from '../dom-helpers'
import {
  getLoadedArchiveLoreSync,
  resolveRetailBackgroundLore,
  resolveRetailQuestLogText,
  resolveRetailStoryStateText,
} from '../data/archive-lore-catalog'
import type { ActiveCharacterInjury, CustomMapNote, ExtendedWindowId } from '../types'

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
  readonly retailStoryState: number
  readonly retailXpEarned: number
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
    questFilter: 'all' | 'active' | 'completed'
  }
  readonly deleteMapNote: (noteId: string) => void
  readonly dispatchGameplay: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly getEffectiveSkillState: (skillId: string) => { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }
  readonly getKeyringItems: () => readonly ItemRow[]
  readonly openWindow: (win: ExtendedWindowId) => void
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

  switch (ctx.selectedBookTab) {
    case 'Quest': {
      const heroInt = snap?.actor.attributes.intelligence ?? 8
      const resolveQuestTitle = (rawTitle: string): { title: string; text: string } => {
        const m = /^quest-(\d+)$/i.exec(rawTitle.trim())
        if (m) {
          const desc =
            resolveRetailQuestLogText(m[1]!, heroInt) ?? ctx.retailQuestLog.quests[m[1]!]
          if (desc) return { title: `Quest #${m[1]}`, text: desc }
        }
        return { title: rawTitle, text: '' }
      }
      const allQuests =
        journalQuests.length > 0
          ? journalQuests.map(q => ({ title: q.title, status: q.status, text: q.text }))
          : betaQuests.map(q => {
              const resolved = resolveQuestTitle(q.title)
              return { title: resolved.title, status: q.status, text: resolved.text }
            })
      const activeQuests = allQuests.filter(q => q.status !== 'completed')
      const doneQuests = allQuests.filter(q => q.status === 'completed')
      leftPageHtml =
        activeQuests.length === 0
          ? '<p class="oa-book-muted">No active quests recorded yet.</p>'
          : activeQuests
              .slice(0, 6)
              .map(
                q =>
                  `<div class="oa-book-entry"><strong>${escapeHtml(q.title)}</strong>${q.text ? `<p>${escapeHtml(q.text)}</p>` : ''}</div>`,
              )
              .join('')
      const storyState =
        resolveRetailStoryStateText(ctx.retailStoryState) ??
        ctx.retailQuestLog.storyStates[String(ctx.retailStoryState)] ??
        ctx.retailQuestLog.storyStates['0'] ??
        'Having been given the strange ring by Preston Radcliffe, you are currently attempting to find its owner.'
      rightPageHtml =
        doneQuests.length > 0
          ? doneQuests
              .slice(0, 6)
              .map(
                q =>
                  `<div class="oa-book-entry oa-book-entry--completed"><strong>${escapeHtml(q.title)}</strong>${q.text ? `<p>${escapeHtml(q.text)}</p>` : ''}</div>`,
              )
              .join('')
          : `<div class="oa-book-entry"><strong>Current Story State</strong><p>${escapeHtml(storyState)}</p></div>` +
            (ctx.recordedRumors.length > 0
              ? `<div class="oa-book-entry"><strong>Discovered Clues</strong>${ctx.recordedRumors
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
      leftPageHtml =
        rumors.length > 0
          ? rumors.map(r => `<div class="oa-book-entry">${escapeHtml(r)}</div>`).join('')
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
      leftPageHtml =
        `<div class="oa-book-entry"><strong>Total Kills Recorded:</strong> ${totalKills}</div>` +
        (ctx.retailXpEarned > 0
          ? `<div class="oa-book-entry"><strong>Combat XP Earned:</strong> +${ctx.retailXpEarned}</div>`
          : '') +
        `<h5 class="oa-book-subhdr" style="margin-top:6px">Earned Reputations (${reps.length})</h5>` +
        (reps.length > 0
          ? reps.map(r => `<div class="oa-book-entry">★ ${escapeHtml(r)}</div>`).join('')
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
      rightPageHtml = `<h5 class="oa-book-subhdr">Choose / Apply Background</h5>
        <div class="oa-book-scroll" style="max-height:220px">
          ${ArcanumHudController.catalogs.backgrounds
            .slice(0, 8)
            .map(
              b =>
                `<button type="button" class="oa-book-pill" style="display:block;width:100%;text-align:left;margin-bottom:3px" data-apply-bg="${escapeHtml(b.id)}">${escapeHtml(b.name)}</button>`,
            )
            .join('')}
        </div>`
      break
    }
    case 'Keys':
    default: {
      const keys = ctx.getKeyringItems()
      leftPageHtml =
        `<h5 class="oa-book-subhdr">Keyring (${keys.length})</h5>` +
        (keys.length > 0
          ? keys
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

  const tabHeadings: Readonly<Record<string, string>> = {
    Note: '-Rumors & Notes-',
    Quest: '-Quests-',
    Rep: '-Kills & Reputations-',
    BlessCurse: '-Blessings & Curses-',
    EgoInjure: '-Injuries & Scars-',
    BackGrnd: '-Background-',
    Keys: '-Keyring-',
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
      if (f === 'all' || f === 'active' || f === 'completed') {
        ctx.state.questFilter = f
        ctx.scheduleSync(0)
      }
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
    ctx.openWindow('written')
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

