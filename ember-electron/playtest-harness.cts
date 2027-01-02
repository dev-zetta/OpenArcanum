// SPDX-License-Identifier: GPL-3.0-or-later
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { promisify } from 'node:util'
import { contentTracing, type BrowserWindow } from 'electron'
import type { VideoProfilerRecorder } from './video-profiler-recorder.cjs'

const execFileAsync = promisify(execFile)

export interface PlaytestHarnessOptions {
  readonly sessionFile: string
  readonly projectRoot: string
  readonly dataPath: string
  readonly uiRoot: string
  readonly getWindow: () => BrowserWindow | null
  readonly videoRecorder?: VideoProfilerRecorder
  readonly getDiagnostics: () => {
    readonly errors: readonly { kind: string; message: string; stack?: string }[]
    readonly failedRequests: readonly { url: string; status?: number; message: string }[]
    readonly recentConsole: readonly { level: number | string; message: string }[]
    readonly localServerState: unknown
    readonly localServerDiagnostics?: string
  }
  readonly requestQuit: () => void
}

export interface PlaytestHarnessHandle {
  stop(): Promise<void>
}

const DEFAULT_IDLE_TTL_MS = 20 * 60 * 1000
const DEFAULT_TRACE_CATEGORIES = [
  'devtools.timeline',
  'v8',
  'v8.execute',
  'blink',
  'blink.user_timing',
  'cc',
  'gpu',
  'viz',
  'wakeup.flow',
  'disabled-by-default-v8.cpu_profiler',
]

class BadRequestError extends Error {}

function sanitizePathInside(rootDir: string, candidate: string): string {
  const resolvedRoot = path.resolve(rootDir)
  fs.mkdirSync(resolvedRoot, { recursive: true })
  const realRoot = fs.realpathSync(resolvedRoot)
  const normalized = candidate.replace(/^(?:\.\/)?local-data\/research\/+/, '').replaceAll('\\', '/')
  const resolved = path.resolve(realRoot, normalized)
  const rel = path.relative(realRoot, resolved)
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new BadRequestError(`Output path must reside inside ${realRoot}`)
  }
  // Reject symlinks along any existing path component inside realRoot
  if (rel) {
    let probe = realRoot
    for (const seg of rel.split(path.sep)) {
      probe = path.join(probe, seg)
      if (fs.existsSync(probe) && fs.lstatSync(probe).isSymbolicLink()) {
        throw new BadRequestError(`Refusing symlinked path inside ${realRoot}`)
      }
    }
  }
  return resolved
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array)
    total += buf.byteLength
    if (total > 1024 * 1024) throw new BadRequestError('Request body exceeds 1 MiB limit')
    chunks.push(buf)
  }
  if (chunks.length === 0) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch (err) {
    throw new BadRequestError(`Invalid JSON request body: ${err instanceof Error ? err.message : String(err)}`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BadRequestError('Request body must be a JSON object')
  }
  return parsed as Record<string, unknown>
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = Buffer.from(JSON.stringify(body, null, 2) + '\n', 'utf8')
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(payload.byteLength),
    'Cache-Control': 'no-store',
  })
  res.end(payload)
}

export async function startPlaytestHarness(options: PlaytestHarnessOptions): Promise<PlaytestHarnessHandle> {
  const token = randomBytes(24).toString('hex')
  const researchRoot = path.join(options.projectRoot, 'local-data', 'research')
  let tracingActive = false
  let idleTimer: ReturnType<typeof setTimeout> | undefined

  const resetIdleTimer = (): void => {
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      options.requestQuit()
    }, DEFAULT_IDLE_TTL_MS)
    idleTimer.unref?.()
  }
  resetIdleTimer()

  const requireContents = () => {
    const win = options.getWindow()
    if (!win || win.isDestroyed() || win.webContents.isDestroyed()) {
      throw new Error('BrowserWindow is not ready or has been closed')
    }
    return { win, contents: win.webContents }
  }

  const waitForSelector = async (selector: string, timeoutMs = 20000): Promise<void> => {
    const { contents } = requireContents()
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      const found = (await contents.executeJavaScript(
        `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
      )) as boolean
      if (found) return
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    throw new Error(`Timed out waiting for selector: ${selector}`)
  }

  const queryLiveStatus = async (): Promise<unknown> => {
    const { contents } = requireContents()
    const rendererState = (await contents.executeJavaScript(`(() => {
      const menuEl = document.querySelector('[data-arcanum-mainmenu]');
      const menuStage = menuEl ? menuEl.getAttribute('data-arcanum-mainmenu') : null;
      const inGame = Boolean(document.querySelector('#gui [data-arcanum-top-bar]'));
      const c = globalThis.AGate?._engine?.client;
      const bridge = globalThis.__oaGuiBridge;
      const vm = bridge?.controller?.viewModel;
      const snap = vm?.snapshot;
      const pixiRenderer = c?.scene?.pixi?.renderer;
      const gpuInfo = pixiRenderer?.gpu?.adapter?.info;
      const gpuAdapter = gpuInfo
        ? [gpuInfo.vendor, gpuInfo.architecture, gpuInfo.device, gpuInfo.description].filter(Boolean).join(' ') || 'webgpu'
        : (pixiRenderer?.name ?? 'unknown');

      const playerTile = c?.player?.base?.location
        ? [Math.round(c.player.base.location.x), Math.round(c.player.base.location.y)]
        : (snap?.actor?.location ? [snap.actor.location[0], snap.actor.location[1]] : null);

      const nearbyEntities = [];
      const em = c?.world?.entityManager?.entities;
      const activeSectors = typeof c?.map?.getActiveSectors === 'function' ? c.map.getActiveSectors() : [];
      const entitySources = activeSectors.length > 0 && activeSectors.some(s => s?.entities?.size > 0)
        ? activeSectors.filter(s => s?.entities).map(s => s.entities.values())
        : (em && typeof em.values === 'function' ? [em.values()] : []);
      if (entitySources.length > 0 && playerTile) {
        for (const group of entitySources) {
        for (const ent of group) {
          const base = ent?.base;
          if (!base || ent === c.player) continue;
          if (c?.map && ent.map && ent.map !== c.map) continue;
          const t = base.type;
          const subTransition = typeof bridge?.lookupSubMapTransition === 'function' ? bridge.lookupSubMapTransition(ent) : null;
          const spRaw = String(ent.sourcePath ?? ent.id ?? '').toLowerCase();
          const isInteractiveScenery =
            spRaw.includes('99e92c8cb0e9')
            || spRaw.includes('fa006f32')
            || spRaw.includes('b5b59aa0')
            || spRaw.includes('ed563b96519f')
            || spRaw.includes('7bc37d809a59')
            || spRaw.includes('dd4648ed1bbe')
            || spRaw.includes('7787ec313459')
            || spRaw.includes('9164ba35d255')
            || spRaw.includes('e191f5a62d6e');
          if ((t === 'Scenery' && !subTransition && !isInteractiveScenery) || t === 'Wall' || t === 'Tile') continue;
          if (base.flags?.has?.('Inventory') || base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue;
          const tx = Math.round(base.location?.x ?? 0);
          const ty = Math.round(base.location?.y ?? 0);
          const dist = Math.round(Math.hypot(tx - playerTile[0], ty - playerTile[1]) * 10) / 10;
          if (dist > 35) continue;
          const hpDmg = base.health?.damage ?? 0;
          const anim = ent?.visual?.getCurrent?.()?.animation ?? null;
          const dead = anim === 'FallDown' || hpDmg >= 1000 || (ent?.critter?.deathTime ?? 0) > 0;
          const invCount = Array.isArray(ent?.critter?.inventory)
            ? ent.critter.inventory.length
            : Array.isArray(ent?.container?.inventory)
              ? ent.container.inventory.length
              : (ent?.container?.inventorySource ?? 0) > 0
                ? -1
                : 0;
          nearbyEntities.push({
            id: ent.sourcePath ?? ent.id ?? '',
            name: subTransition?.objectName ?? (typeof bridge?.resolveEntityDisplayName === 'function' ? bridge.resolveEntityDisplayName(ent) : null),
            type: t,
            prototype: base.prototype ?? null,
            tile: [tx, ty],
            distance: dist,
            dead,
            ...(t === 'Portal' ? { portalOpen: Boolean(ent.portalOpen === true || base.flags?.has?.('NoBlock')) } : {}),
            ...(subTransition ? { subMapTarget: subTransition.targetMapId, subMapLabel: subTransition.label } : {}),
            animation: anim,
            inventoryCount: invCount,
          });
        }
        }
        nearbyEntities.sort((a, b) => a.distance - b.distance);
      }

      const retailDlgNode = typeof bridge?.resolveRetailDialogueNode === 'function' ? bridge.resolveRetailDialogueNode() : null;
      const activeDialogue = retailDlgNode
        ? {
            kind: 'retail-dlg',
            npcName: retailDlgNode.npcName,
            reaction: retailDlgNode.reaction,
            level: retailDlgNode.level,
            npcText: retailDlgNode.npcText,
            options: retailDlgNode.options.map((o, idx) => ({ index: idx, id: o.id, text: o.text, target: o.target })),
          }
        : (c?.conversationState?.status === 'ready'
            ? {
                kind: 'authority-conversation',
                npcName: c.conversationState.speaker ?? 'NPC',
                npcText: c.conversationState.text ?? c.conversationState.message ?? '',
                options: (c.conversationState.options ?? []).map((o, idx) => ({ index: idx, id: o.id, text: o.text })),
              }
            : null);

      const container = bridge?.latestContainer ?? c?.containerState ?? null;
      const openLoot = container && container.inspected
        ? {
            targetId: container.targetId ?? null,
            status: container.status ?? null,
            items: (container.items ?? []).map(i => ({ id: i.id, label: i.label, quantity: i.quantity ?? 1 })),
          }
        : null;

      const merch = bridge?.latestMerchant ?? c?.merchantState ?? null;
      const openBarter = bridge?.activeWindow === 'merchant' && merch
        ? {
            speaker: merch.speaker ?? 'Merchant',
            merchantGold: merch.merchantGold ?? 0,
            offers: (merch.offers ?? []).map(o => ({ offerId: o.offerId, itemId: o.itemId, label: o.label, price: o.price, quantity: o.quantity ?? 1 })),
            sellOffers: (merch.sellOffers ?? []).map(o => ({ offerId: o.offerId, itemId: o.itemId, label: o.label, price: o.price })),
          }
        : null;

      const unifiedInv = typeof bridge?.getUnifiedInventoryItems === 'function'
        ? bridge.getUnifiedInventoryItems()
        : (c?.inventoryState?.items?.length ? c.inventoryState.items : (snap?.actor?.inventory ?? []));
      const invItems = unifiedInv.map(i => {
        const dur = typeof bridge?.getItemDurability === 'function' ? bridge.getItemDurability(i) : null;
        return {
          id: i.id,
          label: i.label ?? i.name ?? i.id,
          quantity: i.quantity ?? 1,
          type: i.type ?? null,
          prototypeId: i.prototypeId ?? null,
          ...(dur ? { condition: [dur.condition, dur.maxCondition] } : {}),
        };
      });

      const skillIds = [
        'bow', 'dodge', 'melee', 'throwing',
        'backstab', 'pick-pocket', 'prowling', 'spot-trap',
        'gambling', 'haggle', 'heal', 'persuasion',
        'repair', 'firearms', 'pick-locks', 'disarm-traps',
      ];
      const activeSkills = {};
      for (const sid of skillIds) {
        const st = typeof bridge?.getEffectiveSkillState === 'function'
          ? bridge.getEffectiveSkillState(sid)
          : (snap?.actor?.skills?.[sid] ?? { ranks: 0, training: 'none' });
        if ((st?.ranks ?? 0) > 0 || (st?.training && st.training !== 'none')) {
          activeSkills[sid] = { ranks: st.ranks ?? 0, training: st.training ?? 'none' };
        }
      }
      const mergedBlessings = [
        ...new Set([
          ...(snap?.actor?.blessings ?? []),
          ...(bridge?.activePaganBlessings ? [...bridge.activePaganBlessings.values()] : []),
        ]),
      ];

      const isUncapped = ${JSON.stringify(process.argv.includes('--uncapped') || process.env.OPENARCANUM_UNCAPPED === '1')};
      const vpScale = typeof c?.scene?.renderer?.viewport?.scale?.x === 'number' ? Number(c.scene.renderer.viewport.scale.x.toFixed(3)) : 1;
      return {
        phase: inGame ? 'ingame' : (menuStage ?? 'loading'),
        renderer: {
          name: pixiRenderer?.name ?? 'unknown',
          gpuAdapter,
          frameCount: c?.scene?.frameCount ?? 0,
          uncapped: isUncapped,
          viewportZoom: vpScale,
          frameTiming: typeof c?.scene?.getFrameTimingSnapshot === 'function' ? c.scene.getFrameTimingSnapshot() : null,
          gpuDiagnostics: typeof c?.scene?.renderer?.getGpuDiagnosticsSnapshot === 'function' ? c.scene.renderer.getGpuDiagnosticsSnapshot() : null,
          groundAtlas: typeof c?.scene?.getGroundAtlasTelemetry === 'function' ? c.scene.getGroundAtlasTelemetry() : null,
          sceneBreakdown: typeof c?.scene?.collectSceneBreakdown === 'function' ? c.scene.collectSceneBreakdown() : null,
          fallbacks: globalThis.__oaFallbackTelemetry ?? {
            actorAtlasFallbacks: 0,
            actorAtlasRecent: [],
            missingWorldPropClips: 0,
            missingWorldPropRecent: [],
            heuristicItemIconFallbacks: 0,
            heuristicItemIconRecent: [],
          },
          worldInvariants: (() => {
            const heroVisual = c?.player?.visual?.classes?.current;
            const heroSprite = heroVisual?.sprite;
            const activeSectors = c?.map?.getActiveSectors?.() ?? [];
            const groups = activeSectors.length > 0
              ? activeSectors.filter(s => s?.entities).map(s => s.entities.values())
              : c?.world?.entityManager?.entities ? [c.world.entityManager.entities.values()] : [];
            const animatedScenery = [];
            let portalTotal = 0;
            let portalClosed = 0;
            let portalOpen = 0;
            const portalSample = [];
            for (const grp of groups) {
              for (const ent of grp) {
                const bt = ent?.base?.type;
                const sp = ent?.visual?.classes?.current?.sprite;
                if (bt === 'Scenery' && sp && (sp.totalFrames ?? 0) > 1) {
                  const noAuto = Boolean(ent?.scenery?.flags?.has?.('NoAutoAnimate'));
                  if (!noAuto && animatedScenery.length < 12) {
                    animatedScenery.push({
                      id: String(ent.sourcePath ?? ent.id ?? ''),
                      frame: sp.frame ?? 0,
                      totalFrames: sp.totalFrames ?? 0,
                      animated: Boolean(sp.animated),
                    });
                  }
                } else if (bt === 'Portal' && sp && (sp.totalFrames ?? 0) > 1) {
                  portalTotal++;
                  const isOpen = (sp.frame ?? 0) !== 0;
                  if (isOpen) portalOpen++; else portalClosed++;
                  if (portalSample.length < 12) {
                    portalSample.push({
                      id: String(ent.sourcePath ?? ent.id ?? ''),
                      frame: sp.frame ?? 0,
                      totalFrames: sp.totalFrames ?? 0,
                      portalOpen: Boolean(ent.portalOpen),
                    });
                  }
                }
              }
            }
            return {
              heroSprite: heroSprite ? {
                path: heroSprite.path ?? null,
                armor: heroVisual?.armor ?? null,
                animation: heroVisual?.animation ?? null,
                frame: heroSprite.frame ?? 0,
                totalFrames: heroSprite.totalFrames ?? 0,
                animated: Boolean(heroSprite.animated),
              } : null,
              animatedScenery,
              portals: { total: portalTotal, closed: portalClosed, open: portalOpen, sample: portalSample },
              prototypeCatalog: {
                loadedPrototypes: c?.world?.entityManager?.prototypes?.size ?? 0,
                retailDescriptions: Object.keys(bridge?.retailDescriptions ?? {}).length,
                retailInvenSources: Object.keys(bridge?.retailInvenSources ?? {}).length,
                telemetry: globalThis.__oaPrototypeTelemetry ?? null,
              },
            };
          })(),
        },
        mapId: snap?.mapId || c?.map?.id || c?.map?.name || null,
        activeWindow: bridge?.activeWindow ?? 'none',
        activeBottomDrum: bridge?.activeBottomDrum ?? null,
        hero: snap?.actor ? {
          name: snap.actor.name,
          race: snap.actor.race,
          gender: snap.actor.gender,
          backgroundId: snap.actor.backgroundId ?? 'none',
          level: snap.actor.level,
          xp: snap.actor.experiencePoints,
          unspentPoints: snap.actor.unspentPoints,
          aptitude: snap.actor.aptitude ?? 0,
          fatePoints: snap.actor.fatePoints ?? 0,
          queuedFateAction: snap.actor.queuedFateAction ?? null,
          prowling: Boolean(snap.actor.prowling),
          charisma: snap.actor.attributes?.charisma ?? 8,
          attributes: snap.actor.attributes ?? {},
          skills: activeSkills,
          knownSpells: snap.actor.knownSpells ?? [],
          maintainedSpells: snap.actor.maintainedSpells ?? [],
          autoLevelSchemeId: snap.actor.autoLevelSchemeId ?? bridge?.selectedSchemeId ?? 'none',
          activeInjuries: bridge?.activeInjuries ?? [],
          scars: bridge?.recordedScars ?? [],
          poisonLevel: bridge?.poisonLevel ?? 0,
          keyring: typeof bridge?.getKeyringItems === 'function' ? bridge.getKeyringItems().map(k => k.label) : [],
          disciplines: snap.actor.disciplines ?? {},
          knownSchematics: snap.actor.knownSchematics ?? [],
          blessings: mergedBlessings,
          completedAltars: bridge?.completedPaganAltars ? [...bridge.completedPaganAltars] : [],
          gold: snap.actor.gold,
          hp: [vm?.healthVial?.current ?? 0, vm?.healthVial?.max ?? 0],
          fatigue: [vm?.fatigueVial?.current ?? 0, vm?.fatigueVial?.max ?? 0],
          tile: playerTile,
        } : { tile: playerTile },
        activeDialogue,
        openLoot,
        openBarter,
        inventory: invItems,
        groundTargets: (c?.getGroundInteractionTargets?.() ?? []).slice(0, 20).map(g => ({ id: g.id, label: g.label, quantity: g.quantity ?? 1 })),
        quests: snap?.sharedQuests ?? [],
        moviePlayer: globalThis.__oaMoviePlayer?.getState?.() ?? null,
        recruitedFollowers: bridge?.recruitedNpcNames ? [...bridge.recruitedNpcNames] : [],
        followerMotion: (() => {
          const log = globalThis.__oaFollowerMotionLog;
          if (!Array.isArray(log) || log.length === 0) return { samples: 0, maxStepDeltaTiles: 0, totalTilesWalked: 0, walkFrames: 0, lastAnim: null };
          let maxStep = 0;
          let totalDist = 0;
          let walkFrames = 0;
          for (let i = 0; i < log.length; i++) {
            const cur = log[i];
            if (cur.anim === 'Walk') walkFrames++;
            if (i > 0 && log[i - 1].name === cur.name) {
              const d = Math.hypot(cur.x - log[i - 1].x, cur.y - log[i - 1].y);
              if (d > maxStep) maxStep = d;
              totalDist += d;
            }
          }
          const last = log[log.length - 1];
          return {
            samples: log.length,
            maxStepDeltaTiles: Number(maxStep.toFixed(3)),
            totalTilesWalked: Number(totalDist.toFixed(2)),
            walkFrames,
            lastAnim: last?.anim ?? null,
            lastPos: last ? [last.x, last.y] : null,
          };
        })(),
        summonedAllies: Array.isArray(bridge?.summonedAllies)
          ? bridge.summonedAllies.map(a => ({ id: a.id, name: a.name, kind: a.kind, hp: [a.hp, a.maxHp], attackDamage: a.attackDamage, order: a.order }))
          : [],
        inspectedCompanion: bridge?.inspectedCompanionName ?? null,
        companions: typeof bridge?.getCompanionRosterSummary === 'function' ? bridge.getCompanionRosterSummary() : [],
        equipped: bridge?.localEquippedSlots
          ? [...bridge.localEquippedSlots.entries()].map(([slot, it]) => {
              const dur = typeof bridge?.getItemDurability === 'function' ? bridge.getItemDurability(it) : null;
              return { slot, id: it.id, label: it.label, ...(dur ? { condition: [dur.condition, dur.maxCondition] } : {}) };
            })
          : [],
        discoveredAreas: bridge?.discoveredAreaIds
          ? [...bridge.discoveredAreaIds].map(id => bridge.retailGameAreas?.[String(id)]?.name ?? String(id))
          : [],
        currentArea: bridge?.retailGameAreas?.[String(bridge?.currentOverlandAreaId ?? 2)]?.name ?? null,
        mapViewMode: bridge?.mapViewMode ?? 'world',
        mapNotes: typeof bridge?.getMapNotes === 'function' ? bridge.getMapNotes() : [],
        activeEncounter: bridge?.activeOverlandEncounter ?? null,
        calendar: snap?.worldClock ?? { day: 1, hour: 10, minute: 0 },
        dayNightPhase: document.querySelector('[data-oa-daynight-lighting]')?.getAttribute('data-daynight-phase') ?? 'day',
        combat: {
          mode: vm?.combatMode ?? 'realtime',
          inTurnBasedCombat: Boolean(vm?.inTurnBasedCombat),
          round: snap?.combat?.round ?? 0,
          ap: vm?.remainingAp ?? 0,
          maxAp: vm?.maxAp ?? 0,
          calledShot: vm?.calledShot ?? 'none',
        },
        storyState: bridge?.retailStoryState ?? 0,
        saveSlots: typeof bridge?.getSavedCampaignSlots === 'function' ? bridge.getSavedCampaignSlots() : [],
        epilogue: bridge?.epilogueCompleted
          ? {
              completed: true,
              endingId: bridge?.epilogueEndingId ?? null,
              title: vm?.epilogue?.title ?? bridge?.activeWrittenDoc?.title ?? null,
            }
          : null,
        kills: bridge?.retailKills ?? 0,
        xpEarned: bridge?.retailXpEarned ?? 0,
        actionLog: Array.isArray(bridge?.actionLog) ? bridge.actionLog.slice(-10) : [],
        nearbyEntities: nearbyEntities.slice(0, 35),
      };
    })()`)) as Record<string, unknown>

    return {
      ok: true,
      tracingActive,
      rendererState,
      diagnostics: options.getDiagnostics(),
    }
  }

  const server = http.createServer((req, res) => {
    void (async () => {
      resetIdleTimer()
      const auth = req.headers.authorization
      if (auth !== `Bearer ${token}`) {
        sendJson(res, 401, { ok: false, error: 'Unauthorized playtest request' })
        return
      }

      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const route = `${req.method ?? 'GET'} ${url.pathname}`

      if (route === 'GET /status') {
        sendJson(res, 200, await queryLiveStatus())
        return
      }

      if (route === 'POST /start-game') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const alreadyInGame = (await contents.executeJavaScript(
          `Boolean(document.querySelector('#gui [data-arcanum-top-bar]'))`,
        )) as boolean
        if (!alreadyInGame) {
          await waitForSelector('[data-arcanum-mainmenu]', 20000)
          if (body.watchStartupLogos !== true) {
            await contents.executeJavaScript(`globalThis.__oaMoviePlayer?.skipQueue?.() ?? false`)
          }
          const mode = body.mode === 'custom' ? 'custom' : 'pregen'
          const pregenSteps =
            typeof body.pregenIndex === 'number' ? Math.max(0, Math.min(20, Math.trunc(body.pregenIndex))) : 0

          await contents.executeJavaScript(`(() => {
            const stage = document.querySelector('[data-arcanum-mainmenu]')?.getAttribute('data-arcanum-mainmenu');
            if (stage === 'home') document.querySelector('[data-menu-cmd="single-player"]')?.click();
          })()`)
          await waitForSelector(
            '[data-arcanum-mainmenu="single"], [data-arcanum-mainmenu="newgame"], [data-arcanum-mainmenu="pregen"], [data-arcanum-mainmenu="chargen"]',
            10000,
          )
          await contents.executeJavaScript(`(() => {
            const stage = document.querySelector('[data-arcanum-mainmenu]')?.getAttribute('data-arcanum-mainmenu');
            if (stage === 'single') document.querySelector('[data-menu-cmd="new-game"]')?.click();
          })()`)
          await waitForSelector(
            '[data-arcanum-mainmenu="newgame"], [data-arcanum-mainmenu="pregen"], [data-arcanum-mainmenu="chargen"]',
            10000,
          )
          if (mode === 'custom') {
            const curStage = (await contents.executeJavaScript(
              `document.querySelector('[data-arcanum-mainmenu]')?.getAttribute('data-arcanum-mainmenu') ?? ''`,
            )) as string
            if (curStage !== 'chargen') {
              await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="new-character"]')?.click()`)
              await waitForSelector('[data-arcanum-mainmenu="chargen"]', 10000)
            }
            if (typeof body.heroName === 'string' && body.heroName.trim()) {
              await contents.executeJavaScript(`(() => {
                const inp = document.querySelector('.oa-chargen-oval-input');
                if (inp instanceof HTMLInputElement) {
                  inp.value = ${JSON.stringify(body.heroName.trim())};
                  inp.dispatchEvent(new Event('input', { bubbles: true }));
                }
              })()`)
            }
            if (typeof body.race === 'string' && body.race.trim()) {
              const wantRace = body.race.trim().toLowerCase()
              for (let i = 0; i < 10; i++) {
                const matched = (await contents.executeJavaScript(`(() => {
                  const txt = (document.querySelector('.oa-pregen-oval--race span')?.textContent ?? '').trim().toLowerCase();
                  if (txt === ${JSON.stringify(wantRace)}) return true;
                  document.querySelector('.oa-pregen-oval--race .oa-chargen-mini-arrow--r')?.click();
                  return false;
                })()`)) as boolean
                if (matched) break
                await new Promise(resolve => setTimeout(resolve, 60))
              }
            }
            if (typeof body.gender === 'string' && body.gender.trim()) {
              const wantGender = body.gender.trim().toLowerCase()
              await contents.executeJavaScript(`(() => {
                const txt = (document.querySelector('.oa-pregen-oval--gender span')?.textContent ?? '').trim().toLowerCase();
                if (txt !== ${JSON.stringify(wantGender)}) {
                  document.querySelector('.oa-pregen-oval--gender .oa-chargen-mini-arrow--r')?.click();
                }
              })()`)
              await new Promise(resolve => setTimeout(resolve, 60))
            }
            if (typeof body.background === 'string' && body.background.trim()) {
              const wantBg = body.background.trim().toLowerCase().replace(/-/g, ' ')
              for (let i = 0; i < 24; i++) {
                const matched = (await contents.executeJavaScript(`(() => {
                  const txt = (document.querySelector('.oa-pregen-oval--bg span')?.textContent ?? '').trim().toLowerCase().replace(/-/g, ' ');
                  if (txt === ${JSON.stringify(wantBg)} || txt.includes(${JSON.stringify(wantBg)})) return true;
                  document.querySelector('.oa-pregen-oval--bg .oa-chargen-mini-arrow--r')?.click();
                  return false;
                })()`)) as boolean
                if (matched) break
                await new Promise(resolve => setTimeout(resolve, 60))
              }
            }
            if (typeof body.portrait === 'string' && body.portrait.trim()) {
              const wantPort = body.portrait.trim().toLowerCase()
              for (let i = 0; i < 12; i++) {
                const matched = (await contents.executeJavaScript(`(() => {
                  const src = (document.querySelector('.oa-pregen-portrait')?.getAttribute('src') ?? '').toLowerCase();
                  if (src.includes(${JSON.stringify(wantPort)})) return true;
                  document.querySelector('.oa-pregen-arrow--r')?.click();
                  return false;
                })()`)) as boolean
                if (matched) break
                await new Promise(resolve => setTimeout(resolve, 60))
              }
            }
            const rawShopItems = Array.isArray(body.shopItems)
              ? body.shopItems.map(String)
              : typeof body.shopItems === 'string' && body.shopItems.trim()
                ? body.shopItems
                    .split(',')
                    .map((s: string) => s.trim())
                    .filter(Boolean)
                : []
            if (rawShopItems.length > 0 || body.openShop === true) {
              await contents.executeJavaScript(`(() => {
                if (!document.querySelector('[data-arcanum-chargen-shop]')) {
                  document.querySelector('[data-chargen-open-shop]')?.click();
                }
              })()`)
              await waitForSelector('[data-arcanum-chargen-shop]', 5000)
              for (const itemQuery of rawShopItems) {
                const qLow = itemQuery.toLowerCase()
                await contents.executeJavaScript(`(() => {
                  const rows = [...document.querySelectorAll('[data-arcanum-chargen-shop] .oa-chargen-shop-row')];
                  const hit = rows.find(r => {
                    const id = (r.getAttribute('data-shop-item') ?? '').toLowerCase();
                    const nm = (r.querySelector('.oa-chargen-shop-name')?.textContent ?? '').toLowerCase();
                    return id === ${JSON.stringify(qLow)} || nm === ${JSON.stringify(qLow)} || nm.includes(${JSON.stringify(qLow)});
                  });
                  hit?.querySelector('[data-shop-add]')?.click();
                })()`)
                await new Promise(resolve => setTimeout(resolve, 60))
              }
            }
            if (body.pauseAtChargen === true) {
              sendJson(res, 200, await queryLiveStatus())
              return
            }
          } else {
            await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="pick-character"]')?.click()`)
            await waitForSelector('[data-arcanum-mainmenu="pregen"]', 10000)
            for (let i = 0; i < pregenSteps; i++) {
              await contents.executeJavaScript(`document.querySelector('.oa-pregen-arrow--r')?.click()`)
              await new Promise(resolve => setTimeout(resolve, 80))
            }
          }
          await contents.executeJavaScript(`document.querySelector('.oa-chargen-round-btn--next')?.click()`)
          if (body.watchIntro !== true) {
            await new Promise(resolve => setTimeout(resolve, 450))
            await contents.executeJavaScript(`globalThis.__oaMoviePlayer?.skipQueue?.() ?? false`)
          }
          await waitForSelector('#gui [data-arcanum-top-bar]', 60000)
          await waitForSelector('#gui [data-arcanum-bottom-bar]', 15000)
          await new Promise(resolve => setTimeout(resolve, 650))
        }
        sendJson(res, 200, await queryLiveStatus())
        return
      }

      if (route === 'POST /walk') {
        const body = await readJsonBody(req)
        const tx = Number(body.x)
        const ty = Number(body.y)
        if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
          sendJson(res, 400, { ok: false, error: 'Expected numeric tile coordinates x and y' })
          return
        }
        const timeoutMs = typeof body.timeoutMs === 'number' ? Math.max(500, Math.min(45000, body.timeoutMs)) : 25000
        const noWait = body.noWait === true
        const { contents } = requireContents()
        const walkResult = await contents.executeJavaScript(`(async () => {
          const c = globalThis.AGate?._engine?.client;
          const bridge = globalThis.__oaGuiBridge;
          if (!c || !c.player) return { ok: false, error: 'Game client not active' };
          if (bridge?.activeWindow && bridge.activeWindow !== 'none') bridge.closeAllModalWindows();
          bridge?.interruptPlayerActions?.();
          const readTile = () => {
            if (c?.player?.base?.location) {
              return [Math.round(c.player.base.location.x), Math.round(c.player.base.location.y)];
            }
            const loc = bridge?.controller?.viewModel?.snapshot?.actor?.location;
            if (loc) return [loc[0], loc[1]];
            return [0, 0];
          };
          const startTile = readTile();
          let moveErr = null;
          try {
            const movePromise = typeof c.retargetAuthoritativePlayerMove === 'function'
              ? c.retargetAuthoritativePlayerMove([${Math.trunc(tx)}, ${Math.trunc(ty)}])
              : c.movePlayerTo([${Math.trunc(tx)}, ${Math.trunc(ty)}]);
            if (${noWait ? 'true' : 'false'}) {
              movePromise.catch(() => {});
              await new Promise(resolve => setTimeout(resolve, 60));
              const midTile = readTile();
              return { ok: true, dispatched: true, startTile, requestedTile: [${Math.trunc(tx)}, ${Math.trunc(ty)}], endTile: midTile, error: null };
            }
            await Promise.race([
              movePromise,
              new Promise(resolve => setTimeout(resolve, ${timeoutMs})),
            ]);
          } catch (e) {
            moveErr = String(e?.message ?? e);
          }
          await new Promise(resolve => setTimeout(resolve, 250));
          const endTile = readTile();
          return { ok: moveErr === null, startTile, requestedTile: [${Math.trunc(tx)}, ${Math.trunc(ty)}], endTile, error: moveErr };
        })()`)
        sendJson(res, 200, { walkResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /interact') {
        const body = await readJsonBody(req)
        const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : ''
        if (!targetId) {
          sendJson(res, 400, { ok: false, error: 'Expected targetId string' })
          return
        }
        const { contents } = requireContents()
        const interactResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (typeof bridge?.interactWithWorldEntity === 'function') {
            return await bridge.interactWithWorldEntity(${JSON.stringify(targetId)});
          }
          return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
        })()`)
        sendJson(res, 200, { interactResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /dialogue') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const dlgResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          const c = globalThis.AGate?._engine?.client;
          if (${Boolean(body.close)}) {
            if (bridge?.activeRetailDialogue) {
              bridge.activeRetailDialogue = null;
              bridge.scheduleSync(0);
            }
            if (c?.conversationState?.status === 'ready') await c.closeConversation();
            return { ok: true, closed: true };
          }
          const optButtons = [...document.querySelectorAll('#gui [data-retail-dlg-target], #gui [data-conv-opt], #gui [data-coop-vote]')];
          if (optButtons.length === 0) return { ok: false, error: 'No active dialogue reply buttons on screen' };
          const wantText = ${typeof body.optionText === 'string' ? JSON.stringify(body.optionText.toLowerCase()) : 'null'};
          const wantIdx = ${typeof body.optionIndex === 'number' ? Math.trunc(body.optionIndex) : 0};
          let chosen = null;
          if (wantText) {
            chosen = optButtons.find(b => (b.textContent || '').toLowerCase().includes(wantText)) ?? null;
          }
          if (!chosen && wantIdx >= 0 && wantIdx < optButtons.length) {
            chosen = optButtons[wantIdx];
          }
          if (!(chosen instanceof HTMLElement)) return { ok: false, error: 'Matching dialogue option not found' };
          const clickedText = (chosen.textContent || '').trim();
          chosen.click();
          if (bridge?.pendingDialogueScriptPromise) {
            await bridge.pendingDialogueScriptPromise;
          }
          await new Promise(r => setTimeout(r, 200));
          return { ok: true, clickedText };
        })()`)
        sendJson(res, 200, { dialogueResult: dlgResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /loot') {
        const body = await readJsonBody(req)
        const action = typeof body.action === 'string' ? body.action : 'take-all'
        const itemId = typeof body.itemId === 'string' ? body.itemId : ''
        const { contents } = requireContents()
        const lootResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (typeof bridge?.lootCurrentContainer === 'function') {
            return await bridge.lootCurrentContainer(${JSON.stringify(action)}, ${JSON.stringify(itemId)});
          }
          return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
        })()`)
        sendJson(res, 200, { lootResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /attack') {
        const body = await readJsonBody(req)
        const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : ''
        const combatMode =
          body.combatMode === 'realtime' || body.combatMode === 'turn-based' || body.combatMode === 'fast-turn-based'
            ? body.combatMode
            : null
        const calledShot =
          body.calledShot === 'none' ||
          body.calledShot === 'head' ||
          body.calledShot === 'arms' ||
          body.calledShot === 'legs'
            ? body.calledShot
            : null
        const forceCritical =
          typeof body.forceCritical === 'string' && body.forceCritical.trim() ? body.forceCritical.trim() : null
        const endTurn = body.endTurn === true
        const { contents } = requireContents()
        const attackOpts: Record<string, unknown> = {}
        if (calledShot) attackOpts.calledShot = calledShot
        if (forceCritical) attackOpts.forceCritical = forceCritical
        const attackResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          let modeRes = null;
          if (${JSON.stringify(combatMode)}) {
            modeRes = await bridge.setCombatMode(${JSON.stringify(combatMode)});
          }
          if (${JSON.stringify(calledShot)} && !${JSON.stringify(targetId)}) {
            return bridge.setCalledShotZone(${JSON.stringify(calledShot)});
          }
          if (${JSON.stringify(endTurn)}) {
            return await bridge.endTurnBasedRound();
          }
          if (!${JSON.stringify(targetId)}) {
            return modeRes ?? { ok: false, error: 'Expected targetId, combatMode, calledShot, or endTurn' };
          }
          return await bridge.attackWorldEntity(${JSON.stringify(targetId)}, ${JSON.stringify(Object.keys(attackOpts).length > 0 ? attackOpts : undefined)});
        })()`)
        sendJson(res, 200, { attackResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /stamina') {
        const body = await readJsonBody(req)
        const gait = body.gait === 'walk' || body.gait === 'run' ? body.gait : null
        const amount = typeof body.amount === 'number' && Number.isFinite(body.amount) ? body.amount : undefined
        const tiles = typeof body.tiles === 'number' && Number.isFinite(body.tiles) ? body.tiles : undefined
        const recover = body.recover === true
        const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : undefined
        const { contents } = requireContents()
        const staminaResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(gait)}) {
            const gRes = bridge.setMovementGait(${JSON.stringify(gait)});
            if (${JSON.stringify(amount === undefined && tiles === undefined && !recover)}) return gRes;
          }
          return await bridge.drainRunningFatigue(${JSON.stringify({ ...(amount !== undefined ? { amount } : {}), ...(tiles !== undefined ? { tiles } : {}), ...(reason ? { reason } : {}), recover })});
        })()`)
        sendJson(res, 200, { staminaResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /consumable') {
        const body = await readJsonBody(req)
        const itemName = typeof body.itemName === 'string' && body.itemName.trim() ? body.itemName.trim() : ''
        const extraStone =
          typeof body.extraStone === 'number' && Number.isFinite(body.extraStone) ? body.extraStone : undefined
        const { contents } = requireContents()
        const consumableResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(extraStone !== undefined)}) {
            const wRes = bridge.setExtraCarriedStone(${JSON.stringify(extraStone ?? 0)});
            if (!${JSON.stringify(itemName)}) return wRes;
          }
          return await bridge.useConsumableItem(${JSON.stringify(itemName || 'Healing Salve')});
        })()`)
        sendJson(res, 200, { consumableResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /social') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const socialResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.adjustSocialState(${JSON.stringify({
            ...(typeof body.alignmentDelta === 'number' ? { alignmentDelta: body.alignmentDelta } : {}),
            ...(typeof body.npcId === 'string' ? { npcId: body.npcId } : {}),
            ...(typeof body.reactionDelta === 'number' ? { reactionDelta: body.reactionDelta } : {}),
            ...(body.wearingFineAttire === true ? { wearingFineAttire: true } : {}),
            ...(typeof body.followerAlignment === 'number' ? { followerAlignment: body.followerAlignment } : {}),
          })});
        })()`)
        sendJson(res, 200, { socialResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /ground-item') {
        const body = await readJsonBody(req)
        const action = body.action === 'pickup' ? 'pickup' : 'drop'
        const itemName =
          typeof body.itemName === 'string' && body.itemName.trim() ? body.itemName.trim() : 'Heavy Iron Ballast'
        const weight = typeof body.weight === 'number' && Number.isFinite(body.weight) ? body.weight : 100
        const { contents } = requireContents()
        const groundResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(action)} === 'pickup') {
            return await bridge.pickupGroundItem(${JSON.stringify(itemName)});
          }
          return await bridge.dropGroundItem(${JSON.stringify(itemName)}, ${JSON.stringify(weight)});
        })()`)
        sendJson(res, 200, { groundResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /bash') {
        const body = await readJsonBody(req)
        const objectId =
          typeof body.objectId === 'string' && body.objectId.trim() ? body.objectId.trim() : 'chest:locked-oak'
        const { contents } = requireContents()
        const bashResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.bashWorldObject(${JSON.stringify(objectId)}, ${JSON.stringify({
            ...(typeof body.damage === 'number' ? { damage: body.damage } : {}),
            ...(typeof body.material === 'string' ? { material: body.material } : {}),
            ...(typeof body.maxHp === 'number' ? { maxHp: body.maxHp } : {}),
          })});
        })()`)
        sendJson(res, 200, { bashResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /movie') {
        const body = await readJsonBody(req)
        const action = typeof body.action === 'string' ? body.action : 'status'
        const { contents } = requireContents()
        const movieResult = await contents.executeJavaScript(`(async () => {
          const mp = globalThis.__oaMoviePlayer;
          if (!mp) return { ok: false, error: '__oaMoviePlayer is not initialized' };
          const act = ${JSON.stringify(action)};
          if (act === 'skip') {
            return { ok: true, skipped: mp.skip(), state: mp.getState() };
          }
          if (act === 'skip-queue') {
            return { ok: true, skipped: mp.skipQueue(), state: mp.getState() };
          }
          if (act === 'pause' || act === 'resume' || act === 'seek') {
            const st = await mp.control({
              action: act,
              ...(typeof ${JSON.stringify(body.seekSec)} === 'number' ? { seekSec: ${JSON.stringify(body.seekSec)} } : {}),
            });
            return { ok: true, state: st };
          }
          if (act === 'trigger' && typeof ${JSON.stringify(body.trigger)} === 'string') {
            const trig = ${JSON.stringify(body.trigger)};
            const autoSkipMs = typeof ${JSON.stringify(body.autoSkipMs)} === 'number' ? ${JSON.stringify(body.autoSkipMs)} : undefined;
            if (${JSON.stringify(body.awaitEnd === true)}) {
              const res = await mp.playTrigger(trig, autoSkipMs !== undefined ? { autoSkipMs } : undefined);
              return { ok: true, result: res, state: mp.getState() };
            }
            void mp.playTrigger(trig, autoSkipMs !== undefined ? { autoSkipMs } : undefined);
            await new Promise(r => setTimeout(r, 450));
            return { ok: true, state: mp.getState() };
          }
          if (act === 'play' && (${JSON.stringify(body.keyOrId !== undefined)})) {
            const keyOrId = ${JSON.stringify(body.keyOrId)};
            const opts = {
              ...(typeof ${JSON.stringify(body.audioTrack)} === 'number' ? { audioTrack: ${JSON.stringify(body.audioTrack)} } : {}),
              ...(typeof ${JSON.stringify(body.autoSkipMs)} === 'number' ? { autoSkipMs: ${JSON.stringify(body.autoSkipMs)} } : {}),
              ...(typeof ${JSON.stringify(body.startPausedAtSec)} === 'number' ? { startPausedAtSec: ${JSON.stringify(body.startPausedAtSec)} } : {}),
            };
            if (${JSON.stringify(body.awaitEnd === true)}) {
              const res = await mp.playMovie(keyOrId, opts);
              return { ok: true, result: res, state: mp.getState() };
            }
            void mp.playMovie(keyOrId, opts);
            const wantSeek = typeof ${JSON.stringify(body.startPausedAtSec)} === 'number' ? ${JSON.stringify(body.startPausedAtSec)} : null;
            const deadline = Date.now() + 4500;
            while (Date.now() < deadline) {
              await new Promise(r => setTimeout(r, 120));
              const cur = mp.getState();
              if (
                cur.videoWidth > 0 &&
                (cur.readyState ?? 0) >= 2 &&
                (wantSeek === null || (cur.paused && Math.abs(cur.currentTime - wantSeek) <= 0.18))
              ) {
                break;
              }
            }
            await new Promise(r => setTimeout(r, 140));
            return { ok: true, state: mp.getState() };
          }
          return { ok: true, state: mp.getState() };
        })()`)
        sendJson(res, 200, { movieResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /poison') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const poisonResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.tickPoisonStatus(${JSON.stringify({
            ...(typeof body.applyPoison === 'number' ? { applyPoison: body.applyPoison } : {}),
            ...(typeof body.ticks === 'number' ? { ticks: body.ticks } : {}),
            ...(body.cure === true ? { cure: true } : {}),
          })});
        })()`)
        sendJson(res, 200, { poisonResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /reload') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const reloadResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.reloadEquippedWeapon(${JSON.stringify({
            ...(typeof body.weaponId === 'string' ? { weaponId: body.weaponId } : {}),
            ...(typeof body.ammoKind === 'string' ? { ammoKind: body.ammoKind } : {}),
            ...(typeof body.capacity === 'number' ? { capacity: body.capacity } : {}),
            ...(typeof body.reserve === 'number' ? { reserve: body.reserve } : {}),
          })});
        })()`)
        sendJson(res, 200, { reloadResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /headline') {
        const body = await readJsonBody(req)
        const title =
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim()
            : 'HERO OF SHROUDED HILLS FREES THE BRIDGE!'
        const { contents } = requireContents()
        const headlineResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.publishTarantianHeadline(${JSON.stringify({
            title,
            ...(typeof body.body === 'string' ? { body: body.body } : {}),
            ...(typeof body.reputation === 'string' ? { reputation: body.reputation } : {}),
            openReader: body.openReader !== false,
          })});
        })()`)
        sendJson(res, 200, { headlineResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /explosive') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const explosiveResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.throwExplosiveGrenade(${JSON.stringify({
            ...(typeof body.grenadeName === 'string' ? { grenadeName: body.grenadeName } : {}),
            ...(typeof body.targetId === 'string' ? { targetId: body.targetId } : {}),
            ...(Array.isArray(body.targets) ? { targets: body.targets } : {}),
          })});
        })()`)
        sendJson(res, 200, { explosiveResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /restock') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const restockResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.refreshMerchantStock(${JSON.stringify({
            ...(typeof body.merchantId === 'string' ? { merchantId: body.merchantId } : {}),
            ...(typeof body.advanceHours === 'number' ? { advanceHours: body.advanceHours } : {}),
            ...(body.force === true ? { force: true } : {}),
          })});
        })()`)
        sendJson(res, 200, { restockResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /party-follower') {
        const body = await readJsonBody(req)
        const action = body.action === 'dismiss' ? 'dismiss' : 'recruit'
        const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : 'Virgil'
        const { contents } = requireContents()
        const partyResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(action)} === 'dismiss') {
            return await bridge.dismissAuthoritativeFollower(${JSON.stringify(name)});
          }
          return await bridge.recruitAuthoritativeFollower(${JSON.stringify(name)}, ${JSON.stringify({
            ...(typeof body.alignment === 'number' ? { alignment: body.alignment } : {}),
            ...(body.exemptFromCap === true ? { exemptFromCap: true } : {}),
          })});
        })()`)
        sendJson(res, 200, { partyResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /item-aptitude') {
        const body = await readJsonBody(req)
        const itemName =
          typeof body.itemName === 'string' && body.itemName.trim() ? body.itemName.trim() : 'Arcane Sword'
        const { contents } = requireContents()
        const aptitudeResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateItemAptitude(${JSON.stringify(itemName)}, ${JSON.stringify({
            ...(body.affinity === 'magick' || body.affinity === 'tech' || body.affinity === 'neutral'
              ? { affinity: body.affinity }
              : {}),
            ...(typeof body.aptitudeOverride === 'number' ? { aptitudeOverride: body.aptitudeOverride } : {}),
          })});
        })()`)
        sendJson(res, 200, { aptitudeResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /dialogue-check') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const checkResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateDialogueCheck(${JSON.stringify({
            ...(typeof body.checkKind === 'string' ? { checkKind: body.checkKind } : {}),
            ...(typeof body.difficulty === 'number' ? { difficulty: body.difficulty } : {}),
            ...(typeof body.bribeCost === 'number' ? { bribeCost: body.bribeCost } : {}),
            ...(typeof body.intelligenceOverride === 'number'
              ? { intelligenceOverride: body.intelligenceOverride }
              : {}),
          })});
        })()`)
        sendJson(res, 200, { checkResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /identify-gear') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const identifyResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.identifyEnchantedGear(${JSON.stringify({
            ...(typeof body.itemId === 'string' ? { itemId: body.itemId } : {}),
            ...(typeof body.itemName === 'string' ? { itemName: body.itemName } : {}),
            ...(typeof body.method === 'string' ? { method: body.method } : {}),
          })});
        })()`)
        sendJson(res, 200, { identifyResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /tech-charge') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const chargeResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.consumeTechCharge(${JSON.stringify({
            ...(typeof body.deviceName === 'string' ? { deviceName: body.deviceName } : {}),
            ...(typeof body.chargeKind === 'string' ? { chargeKind: body.chargeKind } : {}),
            ...(typeof body.cost === 'number' ? { cost: body.cost } : {}),
            ...(typeof body.recharge === 'number' ? { recharge: body.recharge } : {}),
          })});
        })()`)
        sendJson(res, 200, { chargeResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /epilogue') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const epilogueResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateEndingEpilogue(${JSON.stringify({
            ...(body.kerghanOutcome === 'persuaded' ||
            body.kerghanOutcome === 'defeated' ||
            body.kerghanOutcome === 'joined'
              ? { kerghanOutcome: body.kerghanOutcome }
              : {}),
            ...(typeof body.alignmentOverride === 'number' ? { alignmentOverride: body.alignmentOverride } : {}),
            ...(typeof body.aptitudeOverride === 'number' ? { aptitudeOverride: body.aptitudeOverride } : {}),
            openViewer: body.openViewer !== false,
          })});
        })()`)
        sendJson(res, 200, { epilogueResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /crime') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const action = body.action === 'resolve' ? 'resolve' : 'commit'
        const crimeResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(action)} === 'resolve') {
            return await bridge.resolveBounty(${JSON.stringify({
              ...(typeof body.town === 'string' ? { town: body.town } : {}),
              ...(body.method === 'pay-fine' || body.method === 'bribe' || body.method === 'persuade'
                ? { method: body.method }
                : {}),
              ...(typeof body.persuasionOverride === 'number' ? { persuasionOverride: body.persuasionOverride } : {}),
            })});
          }
          return await bridge.commitCrime(${JSON.stringify({
            ...(typeof body.town === 'string' ? { town: body.town } : {}),
            ...(body.crimeKind === 'theft' ||
            body.crimeKind === 'assault' ||
            body.crimeKind === 'trespass' ||
            body.crimeKind === 'murder'
              ? { crimeKind: body.crimeKind }
              : {}),
            ...(typeof body.witnessed === 'boolean' ? { witnessed: body.witnessed } : {}),
            ...(typeof body.witnessName === 'string' ? { witnessName: body.witnessName } : {}),
          })});
        })()`)
        sendJson(res, 200, { crimeResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /arcane-item') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const arcaneResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.useArcaneItem(${JSON.stringify({
            ...(typeof body.itemName === 'string' ? { itemName: body.itemName } : {}),
            ...(body.kind === 'scroll' || body.kind === 'staff' ? { kind: body.kind } : {}),
            ...(typeof body.spellName === 'string' ? { spellName: body.spellName } : {}),
            ...(typeof body.chargeCost === 'number' ? { chargeCost: body.chargeCost } : {}),
            ...(typeof body.maxCharges === 'number' ? { maxCharges: body.maxCharges } : {}),
            ...(typeof body.recharge === 'number' ? { recharge: body.recharge } : {}),
            ...(typeof body.aptitudeOverride === 'number' ? { aptitudeOverride: body.aptitudeOverride } : {}),
          })});
        })()`)
        sendJson(res, 200, { arcaneResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /maintained-spells') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const maintainedResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.tickMaintainedSpells(${JSON.stringify({
            ...(body.action === 'cast' || body.action === 'tick' || body.action === 'list'
              ? { action: body.action }
              : {}),
            ...(typeof body.spellName === 'string' ? { spellName: body.spellName } : {}),
            ...(typeof body.upkeepPerTick === 'number' ? { upkeepPerTick: body.upkeepPerTick } : {}),
            ...(typeof body.ticks === 'number' ? { ticks: body.ticks } : {}),
            ...(typeof body.intelligenceOverride === 'number'
              ? { intelligenceOverride: body.intelligenceOverride }
              : {}),
          })});
        })()`)
        sendJson(res, 200, { maintainedResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /equipment-wear') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const wearResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.degradeEquipment(${JSON.stringify({
            ...(typeof body.itemName === 'string' ? { itemName: body.itemName } : {}),
            ...(body.targetMaterial === 'flesh' ||
            body.targetMaterial === 'wood' ||
            body.targetMaterial === 'stone' ||
            body.targetMaterial === 'metal'
              ? { targetMaterial: body.targetMaterial }
              : {}),
            ...(typeof body.wear === 'number' ? { wear: body.wear } : {}),
            ...(typeof body.repair === 'number' ? { repair: body.repair } : {}),
            ...(typeof body.unbreakable === 'boolean' ? { unbreakable: body.unbreakable } : {}),
          })});
        })()`)
        sendJson(res, 200, { wearResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /lighting') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const lightingResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateLighting(${JSON.stringify({
            ...(body.ambientLight === 'daylight' ||
            body.ambientLight === 'dusk' ||
            body.ambientLight === 'night' ||
            body.ambientLight === 'dungeon'
              ? { ambientLight: body.ambientLight }
              : {}),
            ...(body.lightSource === 'none' ||
            body.lightSource === 'torch' ||
            body.lightSource === 'lantern' ||
            body.lightSource === 'illuminate' ||
            body.lightSource === 'helm-of-light'
              ? { lightSource: body.lightSource }
              : {}),
            ...(typeof body.prowling === 'boolean' ? { prowling: body.prowling } : {}),
          })});
        })()`)
        sendJson(res, 200, { lightingResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /party-xp') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const partyXpResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.grantPartyXp(${JSON.stringify({
            ...(typeof body.xp === 'number' ? { xp: body.xp } : {}),
            ...(typeof body.source === 'string' ? { source: body.source } : {}),
          })});
        })()`)
        sendJson(res, 200, { partyXpResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /backstab') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const backstabResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.performBackstab(${JSON.stringify({
            ...(typeof body.targetName === 'string' ? { targetName: body.targetName } : {}),
            ...(body.weaponKind === 'dagger' ||
            body.weaponKind === 'sword' ||
            body.weaponKind === 'axe' ||
            body.weaponKind === 'firearm'
              ? { weaponKind: body.weaponKind }
              : {}),
            ...(typeof body.behindTarget === 'boolean' ? { behindTarget: body.behindTarget } : {}),
            ...(typeof body.prowling === 'boolean' ? { prowling: body.prowling } : {}),
            ...(typeof body.baseDamage === 'number' ? { baseDamage: body.baseDamage } : {}),
            ...(typeof body.ranksOverride === 'number' ? { ranksOverride: body.ranksOverride } : {}),
            ...(body.trainingOverride === 'none' ||
            body.trainingOverride === 'apprentice' ||
            body.trainingOverride === 'expert' ||
            body.trainingOverride === 'master'
              ? { trainingOverride: body.trainingOverride }
              : {}),
          })});
        })()`)
        sendJson(res, 200, { backstabResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /rumors') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const rumorResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateRumors(${JSON.stringify({
            ...(typeof body.town === 'string' ? { town: body.town } : {}),
            ...(typeof body.reaction === 'number' ? { reaction: body.reaction } : {}),
          })});
        })()`)
        sendJson(res, 200, { rumorResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /damage-resistance') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const resistanceResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.resolveDamageResistance(${JSON.stringify({
            ...(body.channel === 'normal' ||
            body.channel === 'fire' ||
            body.channel === 'electrical' ||
            body.channel === 'poison' ||
            body.channel === 'magick'
              ? { channel: body.channel }
              : {}),
            ...(typeof body.rawDamage === 'number' ? { rawDamage: body.rawDamage } : {}),
            ...(typeof body.resistance === 'number' ? { resistance: body.resistance } : {}),
            ...(typeof body.armorClass === 'number' ? { armorClass: body.armorClass } : {}),
          })});
        })()`)
        sendJson(res, 200, { resistanceResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /pickpocket-risk') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const pickpocketResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluatePickpocketRisk(${JSON.stringify({
            ...(typeof body.targetName === 'string' ? { targetName: body.targetName } : {}),
            ...(typeof body.itemWeight === 'number' ? { itemWeight: body.itemWeight } : {}),
            ...(typeof body.targetPerception === 'number' ? { targetPerception: body.targetPerception } : {}),
            ...(typeof body.behindTarget === 'boolean' ? { behindTarget: body.behindTarget } : {}),
            ...(typeof body.darkAmbient === 'boolean' ? { darkAmbient: body.darkAmbient } : {}),
            ...(typeof body.ranksOverride === 'number' ? { ranksOverride: body.ranksOverride } : {}),
            ...(body.trainingOverride === 'none' ||
            body.trainingOverride === 'apprentice' ||
            body.trainingOverride === 'expert' ||
            body.trainingOverride === 'master'
              ? { trainingOverride: body.trainingOverride }
              : {}),
            ...(typeof body.roll === 'number' ? { roll: body.roll } : {}),
          })});
        })()`)
        sendJson(res, 200, { pickpocketResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /pagan-altar') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const altarResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluatePaganAltar(${JSON.stringify({
            ...(typeof body.god === 'string' ? { god: body.god } : {}),
            ...(typeof body.offering === 'string' ? { offering: body.offering } : {}),
            ...(body.forceChain === true ? { forceChain: true } : {}),
          })});
        })()`)
        sendJson(res, 200, { altarResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /throwing-range') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const throwingResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateThrowingRange(${JSON.stringify({
            ...(typeof body.weaponName === 'string' ? { weaponName: body.weaponName } : {}),
            ...(typeof body.distanceTiles === 'number' ? { distanceTiles: body.distanceTiles } : {}),
            ...(typeof body.strengthOverride === 'number' ? { strengthOverride: body.strengthOverride } : {}),
            ...(typeof body.ranksOverride === 'number' ? { ranksOverride: body.ranksOverride } : {}),
            ...(body.trainingOverride === 'none' ||
            body.trainingOverride === 'apprentice' ||
            body.trainingOverride === 'expert' ||
            body.trainingOverride === 'master'
              ? { trainingOverride: body.trainingOverride }
              : {}),
          })});
        })()`)
        sendJson(res, 200, { throwingResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /hex-curse') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const hexResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateHexCurse(${JSON.stringify({
            ...(body.action === 'equip' || body.action === 'unequip' || body.action === 'remove-curse'
              ? { action: body.action }
              : {}),
            ...(typeof body.itemName === 'string' ? { itemName: body.itemName } : {}),
            ...(typeof body.slot === 'string' ? { slot: body.slot } : {}),
          })});
        })()`)
        sendJson(res, 200, { hexResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /deploy-trap') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const trapResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.deployMechanicalTrap(${JSON.stringify({
            ...(body.action === 'deploy' || body.action === 'trigger' || body.action === 'disarm'
              ? { action: body.action }
              : {}),
            ...(typeof body.trapName === 'string' ? { trapName: body.trapName } : {}),
            ...(typeof body.trapId === 'string' ? { trapId: body.trapId } : {}),
            ...(typeof body.targetName === 'string' ? { targetName: body.targetName } : {}),
          })});
        })()`)
        sendJson(res, 200, { trapResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /coop-loot') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const coopLootResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.distributeCoopLoot(${JSON.stringify({
            ...(body.mode === 'equal-gold-split' || body.mode === 'round-robin' || body.mode === 'need-greed'
              ? { mode: body.mode }
              : {}),
            ...(typeof body.goldAmount === 'number' ? { goldAmount: body.goldAmount } : {}),
            ...(typeof body.itemName === 'string' ? { itemName: body.itemName } : {}),
            ...(typeof body.needBidder === 'string' ? { needBidder: body.needBidder } : {}),
          })});
        })()`)
        sendJson(res, 200, { coopLootResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /conjure-spirit') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const spiritResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.conjureSpirit(${JSON.stringify({
            ...(typeof body.corpseName === 'string' ? { corpseName: body.corpseName } : {}),
            ...(body.disintegrated === true ? { disintegrated: true } : {}),
            ...(typeof body.targetAptitude === 'number' ? { targetAptitude: body.targetAptitude } : {}),
          })});
        })()`)
        sendJson(res, 200, { spiritResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /craft-upgrade') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const upgradeResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.craftUpgrade(${JSON.stringify({
            ...(typeof body.schematic === 'string' ? { schematic: body.schematic } : {}),
            ...(typeof body.expertise === 'number' ? { expertise: body.expertise } : {}),
          })});
        })()`)
        sendJson(res, 200, { upgradeResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /schedule') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const scheduleResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateSchedule(${JSON.stringify({
            ...(typeof body.npcName === 'string' ? { npcName: body.npcName } : {}),
            ...(typeof body.hour === 'number' ? { hour: body.hour } : {}),
            ...(typeof body.isShopkeeper === 'boolean' ? { isShopkeeper: body.isShopkeeper } : {}),
          })});
        })()`)
        sendJson(res, 200, { scheduleResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /telekinesis') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const tkResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.castTelekinesis(${JSON.stringify({
            ...(typeof body.targetName === 'string' ? { targetName: body.targetName } : {}),
            ...(body.targetKind === 'item' || body.targetKind === 'lever' || body.targetKind === 'door'
              ? { targetKind: body.targetKind }
              : {}),
            ...(typeof body.distanceTiles === 'number' ? { distanceTiles: body.distanceTiles } : {}),
          })});
        })()`)
        sendJson(res, 200, { tkResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /illusion-defense') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const illusionResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateIllusionDefense(${JSON.stringify({
            ...(body.defenseKind === 'invisibility' ||
            body.defenseKind === 'mirror-image' ||
            body.defenseKind === 'reflection-shield'
              ? { defenseKind: body.defenseKind }
              : {}),
            ...(typeof body.attackerPerception === 'number' ? { attackerPerception: body.attackerPerception } : {}),
            ...(body.attackerSeeInvisible === true ? { attackerSeeInvisible: true } : {}),
            ...(body.incomingSpell === true ? { incomingSpell: true } : {}),
            ...(typeof body.decoys === 'number' ? { decoys: body.decoys } : {}),
          })});
        })()`)
        sendJson(res, 200, { illusionResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'GET /extended-summary') {
        const { contents } = requireContents()
        const summary = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.snapshotExtendedSummary();
        })()`)
        sendJson(res, 200, summary)
        return
      }

      if (route === 'POST /weather') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        const weatherResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.evaluateWeather(${JSON.stringify({
            ...(body.weather === 'clear' ||
            body.weather === 'overcast' ||
            body.weather === 'rain' ||
            body.weather === 'storm' ||
            body.weather === 'fog'
              ? { weather: body.weather }
              : {}),
          })});
        })()`)
        sendJson(res, 200, { weatherResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /thievery') {
        const body = await readJsonBody(req)
        const action = typeof body.action === 'string' ? body.action.trim() : 'prowl'
        const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : ''
        const enabled = typeof body.enabled === 'boolean' ? body.enabled : undefined
        const { contents } = requireContents()
        const thieveryResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(action)} === 'prowl') {
            return await bridge.toggleProwl(${JSON.stringify(enabled)});
          }
          if (${JSON.stringify(action)} === 'lockpick') {
            return await bridge.pickLockWorldTarget(${JSON.stringify(targetId)});
          }
          if (${JSON.stringify(action)} === 'pickpocket') {
            return await bridge.pickPocketWorldNpc(${JSON.stringify(targetId)});
          }
          if (${JSON.stringify(action)} === 'spot-traps') {
            return await bridge.spotAndDisarmWorldTraps('spot', ${JSON.stringify(targetId)});
          }
          if (${JSON.stringify(action)} === 'disarm-trap') {
            return await bridge.spotAndDisarmWorldTraps('disarm', ${JSON.stringify(targetId)});
          }
          return { ok: false, error: 'Unknown thievery action: ' + ${JSON.stringify(action)} };
        })()`)
        sendJson(res, 200, { thieveryResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /fate') {
        const body = await readJsonBody(req)
        const action = body.action === 'award' ? 'award' : body.action === 'cancel' ? 'cancel' : 'queue'
        const power = typeof body.power === 'string' ? body.power.trim() : 'critical-hit'
        const deedId = typeof body.deedId === 'string' ? body.deedId.trim() : ''
        const { contents } = requireContents()
        const fateResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(action)} === 'award') {
            return await bridge.awardFatePoint(${JSON.stringify(deedId || 'deed:heroic-act')});
          }
          if (${JSON.stringify(action)} === 'cancel') {
            return await bridge.queueFatePower('cancel');
          }
          return await bridge.queueFatePower(${JSON.stringify(power)}, ${JSON.stringify(deedId || undefined)});
        })()`)
        sendJson(res, 200, { fateResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /rest') {
        const body = await readJsonBody(req)
        const kind = typeof body.kind === 'string' && body.kind.trim() ? body.kind.trim() : 'until-healed'
        const { contents } = requireContents()
        const restResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.restParty(${JSON.stringify(kind)});
        })()`)
        sendJson(res, 200, { restResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /item') {
        const body = await readJsonBody(req)
        const itemId =
          typeof body.itemId === 'string' && body.itemId.trim()
            ? body.itemId.trim()
            : typeof body.item === 'string' && body.item.trim()
              ? body.item.trim()
              : ''
        if (!itemId) {
          sendJson(res, 400, { ok: false, error: 'Expected itemId or item string' })
          return
        }
        const { contents } = requireContents()
        const itemResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (typeof bridge?.useOrEquipInventoryItem === 'function') {
            return await bridge.useOrEquipInventoryItem(${JSON.stringify(itemId)});
          }
          return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
        })()`)
        sendJson(res, 200, { itemResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /travel') {
        const body = await readJsonBody(req)
        const destination = typeof body.destination === 'string' ? body.destination.trim() : ''
        const fastTravel = typeof body.fastTravel === 'string' ? body.fastTravel.trim() : ''
        const transitKind = body.transitKind === 'train' || body.transitKind === 'ship' ? body.transitKind : undefined
        const resolveStrategy =
          body.resolveEncounter === 'fight' || body.resolveEncounter === 'evade' || body.resolveEncounter === 'bribe'
            ? body.resolveEncounter
            : null
        const plotOnly = Boolean(body.plotOnly)
        const triggerEncounter = Boolean(body.triggerEncounter)
        const encounterKind =
          body.encounterKind === 'molochean' || body.encounterKind === 'wolves' || body.encounterKind === 'orcs'
            ? body.encounterKind
            : undefined
        if (!destination && !fastTravel && !resolveStrategy) {
          sendJson(res, 400, {
            ok: false,
            error: 'Expected destination, fastTravel route/city, or resolveEncounter strategy',
          })
          return
        }
        const { contents } = requireContents()
        const travelResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(fastTravel)}) {
            return await bridge.bookFastTravelTicket(${JSON.stringify(fastTravel)}, ${JSON.stringify(transitKind)});
          }
          if (${JSON.stringify(resolveStrategy)}) {
            return await bridge.resolveOverlandEncounter(${JSON.stringify(resolveStrategy)});
          }
          if (${JSON.stringify(plotOnly)}) {
            const q = ${JSON.stringify(destination)}.toLowerCase();
            let areaId = null;
            for (const a of Object.values(bridge.retailGameAreas ?? {})) {
              if (a && typeof a.name === 'string' && a.name.toLowerCase().includes(q)) { areaId = a.id; break; }
            }
            if (!areaId && /^\\d+$/.test(q)) areaId = Number(q);
            if (areaId) {
              bridge.discoveredAreaIds?.add?.(areaId);
              bridge.selectedDestinationId = 'area:' + areaId;
            } else {
              bridge.selectedDestinationId = ${JSON.stringify(destination)};
            }
            bridge.setMapViewMode?.('world');
            return { ok: true, plotted: bridge.selectedDestinationId };
          }
          return await bridge.travelToOverlandArea(${JSON.stringify(destination)}, {
            triggerEncounter: ${JSON.stringify(triggerEncounter)},
            ...( ${JSON.stringify(encounterKind)} ? { encounterKind: ${JSON.stringify(encounterKind)} } : {} ),
          });
        })()`)
        sendJson(res, 200, { travelResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /map') {
        const body = await readJsonBody(req)
        const mode = body.mode === 'local' ? 'local' : body.mode === 'world' ? 'world' : null
        const addNote = typeof body.addNote === 'string' ? body.addNote.trim() : ''
        const noteText = typeof body.noteText === 'string' ? body.noteText.trim() : ''
        const deleteNote = typeof body.deleteNote === 'string' ? body.deleteNote.trim() : ''
        const { contents } = requireContents()
        const mapResult = await contents.executeJavaScript(`(() => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          const out = { ok: true };
          if (${JSON.stringify(mode)}) {
            Object.assign(out, bridge.setMapViewMode(${JSON.stringify(mode)}));
          }
          if (${JSON.stringify(addNote)}) {
            out.addedNote = bridge.addMapNote(${JSON.stringify(addNote)}, ${JSON.stringify(noteText)});
            out.ok = Boolean(out.addedNote?.ok);
          }
          if (${JSON.stringify(deleteNote)}) {
            out.deletedNote = bridge.deleteMapNote(${JSON.stringify(deleteNote)});
            out.ok = Boolean(out.deletedNote?.ok);
          }
          return out;
        })()`)
        sendJson(res, 200, { mapResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /service') {
        const body = await readJsonBody(req)
        const action = typeof body.action === 'string' ? body.action.trim() : 'identify'
        const item = typeof body.item === 'string' ? body.item.trim() : ''
        const npcName = typeof body.npcName === 'string' ? body.npcName.trim() : ''
        const wager = typeof body.wager === 'number' ? body.wager : 50
        const forItem = Boolean(body.forItem)
        const preWear = typeof body.preWear === 'number' ? body.preWear : undefined
        const roll = typeof body.roll === 'number' ? body.roll : undefined
        const injury = typeof body.injury === 'string' ? body.injury.trim() : 'crippled-arm'
        const poison = typeof body.poison === 'number' ? body.poison : 0
        const neutralizePoison = body.neutralizePoison !== false
        const spawnUnidentified = body.spawnUnidentified !== false
        const { contents } = requireContents()
        const serviceResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          const act = ${JSON.stringify(action)};
          if (act === 'medical-heal') {
            return await bridge.useMedicalHealSkill({ neutralizePoison: ${JSON.stringify(neutralizePoison)} });
          }
          if (act === 'inflict-injury') {
            return bridge.inflictCharacterCondition(${JSON.stringify(injury)}, ${JSON.stringify(poison)});
          }
          if (act === 'deploy-construct') {
            return bridge.deployMechanicalConstruct(${JSON.stringify(item || 'Automaton')});
          }
          if (act === 'dismiss-ally') {
            return await bridge.dismissSummonedAlly(${JSON.stringify(item)});
          }
          if (act === 'repair-skill') {
            return await bridge.repairInventoryItem(${JSON.stringify(item)}, {
              ...(typeof ${JSON.stringify(preWear)} === 'number' ? { preWear: ${JSON.stringify(preWear)} } : {}),
            });
          }
          if (act === 'gamble') {
            return await bridge.gambleWithNpc(${JSON.stringify(wager)}, {
              npcName: ${JSON.stringify(npcName)},
              forItem: ${JSON.stringify(forItem)},
              ...(typeof ${JSON.stringify(roll)} === 'number' ? { roll: ${JSON.stringify(roll)} } : {}),
            });
          }
          const svcMap = { 'merchant-repair': 'repair', repair: 'repair', identify: 'identify', heal: 'heal', 'inn-bed': 'inn-bed' };
          const svc = svcMap[act] || 'identify';
          return await bridge.useNpcService(svc, {
            itemQuery: ${JSON.stringify(item)},
            npcName: ${JSON.stringify(npcName)},
            spawnUnidentifiedIfNone: ${JSON.stringify(spawnUnidentified)},
          });
        })()`)
        sendJson(res, 200, { serviceResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /follower') {
        const body = await readJsonBody(req)
        const action = typeof body.action === 'string' ? body.action.trim() : 'inspect-inventory'
        const follower = typeof body.follower === 'string' ? body.follower.trim() : ''
        const item = typeof body.item === 'string' ? body.item.trim() : ''
        const order = body.order === 'wait' ? 'wait' : 'follow'
        const { contents } = requireContents()
        const followerResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          return await bridge.manageFollowerGear(
            ${JSON.stringify(action)},
            ${JSON.stringify(follower)},
            ${JSON.stringify(item)},
            ${JSON.stringify(order)},
          );
        })()`)
        sendJson(res, 200, { followerResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /barter') {
        const body = await readJsonBody(req)
        const action = body.action === 'sell' ? 'sell' : body.action === 'close' ? 'close' : 'buy'
        const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : ''
        const { contents } = requireContents()
        const barterResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (typeof bridge?.barterRetailMerchant === 'function') {
            return await bridge.barterRetailMerchant(${JSON.stringify(action)}, ${JSON.stringify(itemId)});
          }
          return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
        })()`)
        sendJson(res, 200, { barterResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /spell') {
        const body = await readJsonBody(req)
        const action =
          body.action === 'learn' ? 'learn' : body.action === 'cancel-maintained' ? 'cancel-maintained' : 'cast'
        const spell = typeof body.spell === 'number' || typeof body.spell === 'string' ? body.spell : ''
        const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : ''
        const destination = typeof body.destination === 'string' ? body.destination.trim() : ''
        if (spell === '' && action !== 'cancel-maintained') {
          sendJson(res, 400, { ok: false, error: 'Expected spell id or name' })
          return
        }
        const { contents } = requireContents()
        const spellResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(action)} === 'cancel-maintained') {
            return await bridge.cancelMaintainedSpell(${JSON.stringify(String(spell))});
          }
          if (${JSON.stringify(action)} === 'learn') {
            return await bridge.learnSpell(${JSON.stringify(spell)});
          }
          return await bridge.castSpellOnWorldTarget(${JSON.stringify(spell)}, ${JSON.stringify(targetId)}, ${JSON.stringify(destination)});
        })()`)
        sendJson(res, 200, { spellResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /craft') {
        const body = await readJsonBody(req)
        const action = body.action === 'learn-degree' || body.action === 'learn-schematic' ? body.action : 'craft'
        const discipline = typeof body.discipline === 'string' ? body.discipline.trim() : ''
        const schematic = typeof body.schematic === 'string' ? body.schematic.trim() : ''
        const { contents } = requireContents()
        const craftResult = await contents.executeJavaScript(`(async () => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          if (${JSON.stringify(action)} === 'learn-degree') {
            return await bridge.learnTechDiscipline(${JSON.stringify(discipline)});
          }
          if (${JSON.stringify(action)} === 'learn-schematic') {
            return await bridge.learnFoundSchematic(${JSON.stringify(schematic)});
          }
          return await bridge.craftRetailOrBetaSchematic(${JSON.stringify(schematic)});
        })()`)
        sendJson(res, 200, { craftResult, status: await queryLiveStatus() })
        return
      }

      if (route === 'POST /ui') {
        const body = await readJsonBody(req)
        const { contents } = requireContents()
        let slotResult: unknown = null
        if (typeof body.zoom === 'number' && Number.isFinite(body.zoom) && body.zoom > 0) {
          const clampedZoom = Math.max(0.1, Math.min(4, body.zoom))
          await contents.executeJavaScript(`(() => {
            const vp = globalThis.AGate?._engine?.client?.scene?.renderer?.viewport;
            if (vp && typeof vp.setZoom === 'function') {
              vp.setZoom(${JSON.stringify(clampedZoom)}, true);
            } else if (vp?.scale?.set) {
              vp.scale.set(${JSON.stringify(clampedZoom)});
            }
          })()`)
        }
        if (typeof body.window === 'string') {
          await contents.executeJavaScript(`(() => {
            const bridge = globalThis.__oaGuiBridge;
            const w = ${JSON.stringify(body.window)};
            if (w === 'none' || w === 'close') bridge?.closeAllModalWindows?.();
            else bridge?.openWindow?.(w);
          })()`)
        }
        if (typeof body.saveSlot === 'string' && body.saveSlot.trim()) {
          const slotName = body.saveSlot.trim()
          slotResult = await contents.executeJavaScript(`(async () => {
            const bridge = globalThis.__oaGuiBridge;
            if (typeof bridge?.saveCampaignSlot === 'function') {
              return await bridge.saveCampaignSlot(${JSON.stringify(slotName)});
            }
            return { ok: false, error: 'saveCampaignSlot unavailable' };
          })()`)
        }
        if (typeof body.loadSlot === 'string' && body.loadSlot.trim()) {
          const slotName = body.loadSlot.trim()
          slotResult = await contents.executeJavaScript(`(async () => {
            const bridge = globalThis.__oaGuiBridge;
            if (typeof bridge?.loadCampaignSlot === 'function') {
              return await bridge.loadCampaignSlot(${JSON.stringify(slotName)});
            }
            return { ok: false, error: 'loadCampaignSlot unavailable' };
          })()`)
        }
        if (typeof body.deleteSlot === 'string' && body.deleteSlot.trim()) {
          const slotName = body.deleteSlot.trim()
          slotResult = await contents.executeJavaScript(`(async () => {
            const bridge = globalThis.__oaGuiBridge;
            if (typeof bridge?.deleteCampaignSlot === 'function') {
              return await bridge.deleteCampaignSlot(${JSON.stringify(slotName)});
            }
            return { ok: false, error: 'deleteCampaignSlot unavailable' };
          })()`)
        }
        if (typeof body.allocateAttribute === 'string' && body.allocateAttribute.trim()) {
          const statId = body.allocateAttribute.trim()
          await contents.executeJavaScript(`(async () => {
            const bridge = globalThis.__oaGuiBridge;
            if (typeof bridge?.allocateAttribute === 'function') {
              await bridge.allocateAttribute(${JSON.stringify(statId)}, 1);
            }
          })()`)
        }
        if (typeof body.allocateSkill === 'string' && body.allocateSkill.trim()) {
          const skillId = body.allocateSkill.trim()
          await contents.executeJavaScript(`(async () => {
            const bridge = globalThis.__oaGuiBridge;
            if (typeof bridge?.allocateSkill === 'function') {
              await bridge.allocateSkill(${JSON.stringify(skillId)}, 1);
            }
          })()`)
        }
        if ((typeof body.autoLevel === 'string' && body.autoLevel.trim()) || typeof body.grantXp === 'number') {
          const schemeQuery = typeof body.autoLevel === 'string' ? body.autoLevel.trim() : ''
          const grantXp = typeof body.grantXp === 'number' ? body.grantXp : 0
          slotResult = await contents.executeJavaScript(`(async () => {
            const bridge = globalThis.__oaGuiBridge;
            if (typeof bridge?.applyHeroAutoLevelScheme === 'function') {
              return await bridge.applyHeroAutoLevelScheme(${JSON.stringify(schemeQuery)}, { grantXp: ${JSON.stringify(grantXp)} });
            }
            return { ok: false, error: 'applyHeroAutoLevelScheme unavailable' };
          })()`)
        }
        if (body.advanceQuest && typeof body.advanceQuest === 'object' && !Array.isArray(body.advanceQuest)) {
          const aq = body.advanceQuest as { questId?: unknown; state?: unknown }
          const qId = Number(aq.questId)
          const qSt = Number(aq.state)
          if (Number.isFinite(qId) && Number.isFinite(qSt)) {
            slotResult = await contents.executeJavaScript(`(async () => {
              const bridge = globalThis.__oaGuiBridge;
              if (typeof bridge?.advanceRetailQuest === 'function') {
                const res = bridge.advanceRetailQuest(${Math.trunc(qId)}, ${Math.trunc(qSt)});
                await new Promise(r => setTimeout(r, 120));
                return { ok: true, questTransition: res };
              }
              return { ok: false, error: 'advanceRetailQuest unavailable' };
            })()`)
          }
        }
        if (typeof body.openBarter === 'string' && body.openBarter.trim()) {
          const merchName = body.openBarter.trim()
          slotResult = await contents.executeJavaScript(`(() => {
            const bridge = globalThis.__oaGuiBridge;
            if (typeof bridge?.openRetailBarter === 'function') {
              return bridge.openRetailBarter(${JSON.stringify(merchName)});
            }
            return { ok: false, error: 'openRetailBarter unavailable' };
          })()`)
        }
        if (typeof body.drum === 'string' && body.drum.trim()) {
          const drumId = body.drum.trim()
          await contents.executeJavaScript(`(() => {
            const c = globalThis.AGate?._engine?.client;
            c?.emitUI?.('oa:ui:switchBottomDrum', ${JSON.stringify(drumId)});
          })()`)
        }
        if (typeof body.bookTab === 'string' && body.bookTab.trim()) {
          const tabName = body.bookTab.trim()
          await contents.executeJavaScript(`(() => {
            const c = globalThis.AGate?._engine?.client;
            c?.emitUI?.('oa:ui:bookTab', ${JSON.stringify(tabName)});
          })()`)
        }
        if (typeof body.college === 'string' && body.college.trim()) {
          const colName = body.college.trim()
          await contents.executeJavaScript(`(() => {
            const c = globalThis.AGate?._engine?.client;
            c?.emitUI?.('oa:ui:collegeSelect', ${JSON.stringify(colName)});
          })()`)
        }
        if (typeof body.discipline === 'string' && body.discipline.trim()) {
          const discName = body.discipline.trim()
          await contents.executeJavaScript(`(() => {
            const c = globalThis.AGate?._engine?.client;
            c?.emitUI?.('characterEditor:switchTab', 'disciplinesTab');
            c?.emitUI?.('oa:ui:schemaDiscipline', ${JSON.stringify(discName)});
          })()`)
        }
        if (typeof body.skillCategory === 'string' && body.skillCategory.trim()) {
          const catName = body.skillCategory.trim()
          await contents.executeJavaScript(`(() => {
            const c = globalThis.AGate?._engine?.client;
            c?.emitUI?.('characterEditor:switchTab', 'skillsTab');
            c?.emitUI?.('oa:ui:skillCategory', ${JSON.stringify(catName)});
          })()`)
        }
        if (typeof body.key === 'string' && body.key.length > 0) {
          const k = body.key
          await contents.executeJavaScript(
            `window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`,
          )
        }
        if (typeof body.clickSelector === 'string' && body.clickSelector.length > 0) {
          await contents.executeJavaScript(`document.querySelector(${JSON.stringify(body.clickSelector)})?.click()`)
        }
        if (Array.isArray(body.clickXY) && body.clickXY.length === 2) {
          const x = Math.round(Number(body.clickXY[0]))
          const y = Math.round(Number(body.clickXY[1]))
          if (Number.isFinite(x) && Number.isFinite(y)) {
            contents.sendInputEvent({ type: 'mouseMove', x, y })
            contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 })
            contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 })
          }
        }
        await new Promise(resolve => setTimeout(resolve, 250))
        const live = (await queryLiveStatus()) as Record<string, unknown>
        sendJson(res, 200, slotResult ? { ...live, slotResult } : live)
        return
      }

      const captureViewportPng = async (
        defaultOutDir: string,
        body: Record<string, unknown>,
      ): Promise<{ status: number; payload: Record<string, unknown> }> => {
        const subDir = typeof body.outDir === 'string' && body.outDir.trim() ? body.outDir.trim() : defaultOutDir
        const rawName =
          typeof body.filename === 'string' && body.filename.trim() ? body.filename.trim() : `shot-${Date.now()}.png`
        if (!/^[A-Za-z0-9._-]{1,128}$/.test(rawName) || rawName === '.' || rawName === '..') {
          return { status: 400, payload: { ok: false, error: 'Invalid screenshot filename' } }
        }
        const normalizedName = /\.png$/i.test(rawName) ? `${rawName.slice(0, -4)}.png` : `${rawName}.png`
        const dirPath = sanitizePathInside(researchRoot, subDir)
        fs.mkdirSync(dirPath, { recursive: true })
        const realDir = fs.realpathSync(dirPath)
        const realResearchRoot = fs.realpathSync(researchRoot)
        const dirRel = path.relative(realResearchRoot, realDir)
        if (dirRel === '..' || dirRel.startsWith(`..${path.sep}`) || path.isAbsolute(dirRel)) {
          return { status: 400, payload: { ok: false, error: 'Screenshot output directory escapes research root' } }
        }
        const outFile = path.join(realDir, normalizedName)
        if (fs.existsSync(outFile) && fs.lstatSync(outFile).isSymbolicLink()) {
          return { status: 400, payload: { ok: false, error: 'Refusing to overwrite symlinked screenshot target' } }
        }
        const { contents } = requireContents()
        await new Promise(resolve => setTimeout(resolve, 140))
        let png: Buffer
        let width = 1280
        let height = 900
        try {
          // Prime the BrowserWindow swapchain so the second capture reflects all latest DOM & WebGPU mutations.
          await contents.capturePage()
          await new Promise(resolve => setTimeout(resolve, 90))
          const image = await contents.capturePage()
          png = image.toPNG()
          const size = image.getSize()
          width = size.width
          height = size.height
        } catch {
          const { contents: liveContents } = requireContents()
          const wasAttached = liveContents.debugger.isAttached()
          try {
            if (!wasAttached) liveContents.debugger.attach('1.3')
            const cdpShot = (await liveContents.debugger.sendCommand('Page.captureScreenshot', {
              format: 'png',
              fromSurface: false,
            })) as { data: string }
            png = Buffer.from(cdpShot.data, 'base64')
            const winSize = options.getWindow()?.getContentSize()
            if (winSize && winSize.length >= 2) {
              width = winSize[0] ?? 1280
              height = winSize[1] ?? 900
            }
          } finally {
            if (!wasAttached && liveContents.debugger.isAttached()) {
              try {
                liveContents.debugger.detach()
              } catch {}
            }
          }
        }
        const tmpOut = `${outFile}.${process.pid}.${Date.now()}.tmp`
        await fs.promises.writeFile(tmpOut, png)
        await fs.promises.rename(tmpOut, outFile)
        return { status: 200, payload: { ok: true, path: outFile, bytes: png.byteLength, width, height } }
      }

      if (route === 'POST /screenshot') {
        const body = await readJsonBody(req)
        const shot = await captureViewportPng('playtest-captures', body)
        sendJson(res, shot.status, shot.payload)
        return
      }

      if (route === 'POST /worlded') {
        const body = await readJsonBody(req)
        const tool = typeof body.tool === 'string' ? body.tool.trim() : ''
        if (!tool) {
          sendJson(res, 400, { ok: false, error: 'Missing required string field: tool' })
          return
        }
        if (
          body.arguments !== undefined &&
          (!body.arguments || typeof body.arguments !== 'object' || Array.isArray(body.arguments))
        ) {
          sendJson(res, 400, { ok: false, error: 'arguments must be a JSON object' })
          return
        }
        const toolArgs: Record<string, unknown> = body.arguments
          ? { ...(body.arguments as Record<string, unknown>) }
          : {}
        delete toolArgs.confinedArchivePath

        if (tool === 'screenshot') {
          const shot = await captureViewportPng('worlded-captures', toolArgs)
          sendJson(res, shot.status, shot.payload)
          return
        }

        // Confine import-package archive paths strictly inside <projectRoot>/local-data/ on the Node host.
        if (tool === 'mod' && toolArgs.action === 'import-package') {
          const rawArchive = typeof toolArgs.archivePath === 'string' ? toolArgs.archivePath.trim() : ''
          if (!rawArchive || !/\.oamod$/i.test(rawArchive)) {
            sendJson(res, 400, { ok: false, error: 'import-package requires a .oamod archivePath inside local-data/' })
            return
          }
          const localDataRoot = path.join(options.projectRoot, 'local-data')
          const confined = sanitizePathInside(localDataRoot, rawArchive.replace(/^(?:\.\/)?local-data\/+/, ''))
          if (!fs.existsSync(confined) || !fs.lstatSync(confined).isFile()) {
            sendJson(res, 404, { ok: false, error: `Mod archive not found inside local-data: ${rawArchive}` })
            return
          }
          toolArgs.confinedArchivePath = confined
        }

        const { contents } = requireContents()
        const rawJson = (await contents.executeJavaScript(`(async () => {
          const ctrl = globalThis.__OPENARCANUM_WORLDED__;
          const tool = ${JSON.stringify(tool)};
          const args = ${JSON.stringify(toolArgs)};
          if (!ctrl || typeof ctrl.executeAutomationTool !== 'function') {
            if (tool === 'status') {
              return JSON.stringify({
                ok: true,
                inGame: false,
                editorReady: false,
                hint: 'WorldEd controller attaches once an in-game map is loaded (run playtest_start_game first).',
              });
            }
            return JSON.stringify({
              ok: false,
              httpStatus: 409,
              error: 'WorldEd controller is not attached yet — load an in-game map first (e.g. playtest_start_game).',
            });
          }
          const out = await ctrl.executeAutomationTool(tool, args);
          return JSON.stringify(out);
        })()`)) as string

        const result = JSON.parse(rawJson) as Record<string, unknown>
        const httpStatus =
          typeof result?.httpStatus === 'number' && Number.isInteger(result.httpStatus)
            ? Number(result.httpStatus)
            : 200
        sendJson(res, httpStatus, result)
        return
      }

      if (route === 'POST /perfetto/start') {
        const body = await readJsonBody(req)
        if (tracingActive) {
          sendJson(res, 409, { ok: false, error: 'Perfetto contentTracing is already active' })
          return
        }
        const cats = Array.isArray(body.categories)
          ? body.categories.filter((c): c is string => typeof c === 'string' && c.length > 0)
          : DEFAULT_TRACE_CATEGORIES
        await contentTracing.startRecording({
          included_categories: cats,
          excluded_categories: ['*'],
        })
        tracingActive = true
        sendJson(res, 200, { ok: true, tracingActive: true, categories: cats })
        return
      }

      if (route === 'POST /perfetto/stop') {
        const body = await readJsonBody(req)
        if (!tracingActive) {
          sendJson(res, 409, { ok: false, error: 'Perfetto contentTracing is not currently active' })
          return
        }
        const subDir = typeof body.outDir === 'string' && body.outDir.trim() ? body.outDir.trim() : 'perfetto-traces'
        const stem =
          typeof body.name === 'string' && /^[A-Za-z0-9._-]+$/.test(body.name) ? body.name : `openarcanum-${Date.now()}`
        const dirPath = sanitizePathInside(researchRoot, subDir)
        fs.mkdirSync(dirPath, { recursive: true })
        const outFile = path.join(dirPath, `${stem}.pftrace.json`)
        const recordedPath = await contentTracing.stopRecording(outFile)
        tracingActive = false
        const stat = fs.statSync(recordedPath)
        sendJson(res, 200, { ok: true, tracingActive: false, tracePath: recordedPath, bytes: stat.size })
        return
      }

      if (route === 'GET /record/status') {
        if (!options.videoRecorder) {
          sendJson(res, 501, { ok: false, error: 'VideoProfilerRecorder is unavailable' })
          return
        }
        sendJson(res, 200, { ok: true, recording: options.videoRecorder.getStatus() })
        return
      }

      if (route === 'POST /record/start') {
        if (!options.videoRecorder) {
          sendJson(res, 501, { ok: false, error: 'VideoProfilerRecorder is unavailable' })
          return
        }
        const body = await readJsonBody(req)
        const started = await options.videoRecorder.start({
          ...(typeof body.outDir === 'string' ? { outDir: body.outDir } : {}),
          ...(typeof body.name === 'string' ? { name: body.name } : {}),
          ...(typeof body.fps === 'number' ? { fps: body.fps } : {}),
          ...(typeof body.maxDurationSec === 'number' ? { maxDurationSec: body.maxDurationSec } : {}),
          ...(typeof body.captureVideo === 'boolean' ? { captureVideo: body.captureVideo } : {}),
        })
        sendJson(res, 200, started)
        return
      }

      if (route === 'POST /record/stop') {
        if (!options.videoRecorder) {
          sendJson(res, 501, { ok: false, error: 'VideoProfilerRecorder is unavailable' })
          return
        }
        const manifest = await options.videoRecorder.stop('manual')
        sendJson(res, 200, { ok: true, manifest })
        return
      }

      if (route === 'POST /vfx-benchmark') {
        const body = await readJsonBody(req)
        const action = body.action === 'stop' ? 'stop' : body.action === 'status' ? 'status' : 'start'
        const opts = {
          ...(typeof body.botCount === 'number' ? { botCount: body.botCount } : {}),
          ...(typeof body.volleyIntervalMs === 'number' ? { volleyIntervalMs: body.volleyIntervalMs } : {}),
          ...(typeof body.botsPerVolley === 'number' ? { botsPerVolley: body.botsPerVolley } : {}),
          ...(typeof body.enableAudio === 'boolean' ? { enableAudio: body.enableAudio } : {}),
        }
        const { contents } = requireContents()
        const result = await contents.executeJavaScript(`(() => {
          const bridge = globalThis.__oaGuiBridge;
          if (!bridge) return { ok: false, error: 'AuthoritativeGuiBridge is not attached' };
          const act = ${JSON.stringify(action)};
          if (act === 'stop') return { ok: true, report: bridge.stopVfxBotArenaBenchmark() };
          if (act === 'status') return { ok: true, report: bridge.getVfxBotArenaBenchmarkReport() };
          return bridge.startVfxBotArenaBenchmark(${JSON.stringify(opts)});
        })()`)
        sendJson(res, 200, result)
        return
      }

      if (route === 'POST /parity-compare') {
        const body = await readJsonBody(req)
        const screenId = typeof body.screen === 'string' && body.screen.trim() ? body.screen.trim() : 'character'
        const subDir = typeof body.outDir === 'string' && body.outDir.trim() ? body.outDir.trim() : 'oracle-parity'
        const explicitRef = typeof body.reference === 'string' && body.reference.trim() ? body.reference.trim() : ''
        const threshold =
          typeof body.threshold === 'number' && Number.isFinite(body.threshold)
            ? Math.max(0, Math.min(255, Math.trunc(body.threshold)))
            : 16
        const runOracleCompare = body.runOracleCompare !== false
        const dirPath = sanitizePathInside(researchRoot, subDir)
        fs.mkdirSync(dirPath, { recursive: true })
        const safeScreen = screenId.replace(/[^A-Za-z0-9._-]+/g, '-')
        const implFile = path.join(dirPath, `${safeScreen}-openarcanum-800x600.png`)
        const triptychFile = path.join(dirPath, `${safeScreen}-parity-triptych.png`)

        const { win, contents } = requireContents()
        const prevContentBounds = win.getContentBounds()
        try {
          // Navigate UI to the target screen before switching to exact 800x600 parity framing
          await contents.executeJavaScript(`(() => {
            document.documentElement.setAttribute('data-oa-parity-800x600', 'true');
            const bridge = globalThis.__oaGuiBridge;
            const c = globalThis.AGate?._engine?.client;
            const s = ${JSON.stringify(screenId)};
            if (!bridge) return;
            if (s === 'hud') {
              bridge.closeAllModalWindows?.();
              c?.emitUI?.('oa:ui:switchBottomDrum', 'dialogPanel');
            } else if (s === 'skills-drum') {
              bridge.closeAllModalWindows?.();
              c?.emitUI?.('oa:ui:switchBottomDrum', 'skillsPanel');
            } else if (s === 'spells-drum') {
              bridge.closeAllModalWindows?.();
              c?.emitUI?.('oa:ui:switchBottomDrum', 'spellsPanel');
            } else if (s === 'schematics-drum') {
              bridge.closeAllModalWindows?.();
              c?.emitUI?.('oa:ui:switchBottomDrum', 'schematicsPanel');
            } else if (s === 'inventory') {
              bridge.openWindow?.('inventory');
            } else if (s === 'character') {
              bridge.openWindow?.('character');
              c?.emitUI?.('characterEditor:switchTab', 'skillsTab');
            } else if (s === 'tech') {
              bridge.openWindow?.('character');
              c?.emitUI?.('characterEditor:switchTab', 'disciplinesTab');
            } else if (s === 'spells') {
              bridge.openWindow?.('character');
              c?.emitUI?.('characterEditor:switchTab', 'spellsTab');
            } else if (s === 'logbook' || s === 'records') {
              bridge.openWindow?.('records');
            } else if (s === 'schematics') {
              bridge.openWindow?.('schematics');
            } else if (s === 'pause') {
              bridge.openWindow?.('pause');
            } else if (s === 'sleep' || s === 'rest') {
              bridge.openWindow?.('rest');
            } else if (s === 'saves' || s === 'loadgame') {
              bridge?.openWindow?.('saves');
            } else if (s === 'mainmenu' || s === 'newchar') {
              // Pre-game screens are already mounted before start-game; no in-game bridge window needed
            }
            bridge?.scheduleSync?.(0);
          })()`)

          win.setContentSize(800, 600)
          contents.enableDeviceEmulation({
            screenPosition: 'desktop',
            screenSize: { width: 800, height: 600 },
            viewPosition: { x: 0, y: 0 },
            viewSize: { width: 800, height: 600 },
            deviceScaleFactor: 1,
            scale: 1,
          })
          await new Promise(resolve => setTimeout(resolve, 260))
          await contents.capturePage()
          await new Promise(resolve => setTimeout(resolve, 120))
          const image = await contents.capturePage({ x: 0, y: 0, width: 800, height: 600 })
          fs.writeFileSync(implFile, image.toPNG())
        } finally {
          try {
            contents.disableDeviceEmulation()
          } catch {}
          try {
            win.setContentSize(prevContentBounds.width || 1280, prevContentBounds.height || 900)
          } catch {}
          await contents
            .executeJavaScript(`(() => {
            document.documentElement.removeAttribute('data-oa-parity-800x600');
            globalThis.__oaGuiBridge?.scheduleSync?.(0);
          })()`)
            .catch(() => {})
          await new Promise(resolve => setTimeout(resolve, 120))
        }

        const comparatorScript = path.join(options.projectRoot, 'scripts', 'oracle', 'visual-parity-compare.py')
        const pyArgs = [
          comparatorScript,
          '--screen',
          screenId,
          '--implementation',
          implFile,
          '--out-triptych',
          triptychFile,
          '--threshold',
          String(threshold),
        ]
        if (explicitRef) pyArgs.push('--reference', explicitRef)
        if (runOracleCompare) pyArgs.push('--run-oracle-compare')
        const { stdout } = await execFileAsync('python3', pyArgs, { cwd: options.projectRoot, timeout: 60000 })
        const parsed = JSON.parse(stdout) as Record<string, unknown>
        sendJson(res, 200, parsed)
        return
      }

      if (route === 'POST /stop') {
        if (tracingActive) {
          try {
            await contentTracing.stopRecording()
          } catch {}
          tracingActive = false
        }
        sendJson(res, 200, { ok: true, stopping: true })
        setTimeout(() => options.requestQuit(), 80)
        return
      }

      sendJson(res, 404, { ok: false, error: `Unknown playtest route: ${route}` })
    })().catch(error => {
      const status = error instanceof BadRequestError ? 400 : 500
      sendJson(res, status, { ok: false, error: error instanceof Error ? error.message : String(error) })
    })
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve())
  })
  const addr = server.address()
  if (!addr || typeof addr === 'string') {
    server.close()
    throw new Error('Failed to bind loopback playtest control port')
  }

  const sessionDir = path.dirname(path.resolve(options.sessionFile))
  fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 })
  const tempFile = `${path.resolve(options.sessionFile)}.${process.pid}.tmp`
  const sessionPayload = {
    pid: process.pid,
    host: '127.0.0.1',
    port: addr.port,
    token,
    startedAt: new Date().toISOString(),
    dataPath: options.dataPath,
    uiRoot: options.uiRoot,
    uncapped: process.argv.includes('--uncapped') || process.env.OPENARCANUM_UNCAPPED === '1',
  }
  fs.writeFileSync(tempFile, JSON.stringify(sessionPayload, null, 2) + '\n', { mode: 0o600 })
  fs.renameSync(tempFile, path.resolve(options.sessionFile))

  const cleanupSessionFile = (): void => {
    try {
      const target = path.resolve(options.sessionFile)
      if (fs.existsSync(target)) {
        const current = JSON.parse(fs.readFileSync(target, 'utf8')) as { pid?: number }
        if (current.pid === process.pid) fs.unlinkSync(target)
      }
    } catch {}
  }

  return {
    async stop(): Promise<void> {
      if (idleTimer) clearTimeout(idleTimer)
      if (tracingActive) {
        try {
          await contentTracing.stopRecording()
        } catch {}
        tracingActive = false
      }
      cleanupSessionFile()
      await new Promise<void>(resolve => server.close(() => resolve()))
    },
  }
}
