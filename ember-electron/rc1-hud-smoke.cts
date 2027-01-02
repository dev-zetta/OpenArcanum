// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

interface Rc1HudSmokeOptions {
  readonly timeout?: number
  readonly screenshotPath?: string
}

async function waitForSelector(contents: WebContents, selector: string, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const state = (await contents.executeJavaScript(`({
      found: Boolean(document.querySelector(${JSON.stringify(selector)})),
      alert: document.querySelector('[role="alert"]')?.textContent?.trim() ?? ''
    })`)) as { found: boolean; alert: string }
    if (state.found) return
    if (state.alert) throw new Error(`App reported error while waiting for ${selector}: ${state.alert}`)
    await new Promise(resolve => setTimeout(resolve, 120))
  }
  throw new Error(`Timed out waiting for selector: ${selector}`)
}

async function saveShot(contents: WebContents, outDir: string | null, filename: string): Promise<string | null> {
  if (!outDir) return null
  await new Promise(resolve => setTimeout(resolve, 420))
  const file = path.join(outDir, filename)
  fs.mkdirSync(outDir, { recursive: true })
  const png = (await contents.capturePage()).toPNG()
  fs.writeFileSync(file, png)
  return file
}

async function clickWidget(contents: WebContents, scopedId: string, shortId: string): Promise<boolean> {
  return (await contents.executeJavaScript(`(() => {
    const el = document.querySelector(${JSON.stringify(`#gui [data-id="${scopedId}"], #gui [data-id="${shortId}"]`)});
    if (!(el instanceof HTMLElement)) return false;
    el.click();
    return true;
  })()`)) as boolean
}

async function runRc1HudSmoke(contents: WebContents, options: Rc1HudSmokeOptions = {}) {
  const outDir = options.screenshotPath ? path.resolve(options.screenshotPath) : null
  const screenshots: Record<string, string | null> = {}

  // 1. Verify authentic Main Menu hierarchy (Home -> Single Player -> New Game -> Pick/New Character -> Last Save)
  await waitForSelector(contents, '[data-arcanum-mainmenu="home"]')
  // Dismiss optional startup logo movies if retail movies/ are present on this machine
  await contents.executeJavaScript(`(async () => {
    for (let i = 0; i < 6; i++) {
      const mp = window.__oaMoviePlayer;
      if (mp && typeof mp.skipQueue === 'function') mp.skipQueue();
      if (!document.querySelector('video')) break;
      await new Promise(r => setTimeout(r, 80));
    }
  })()`)
  await new Promise(resolve => setTimeout(resolve, 150))
  await waitForSelector(contents, '[data-coop-lobby]')
  await waitForSelector(contents, '[data-coop-join]')
  await waitForSelector(contents, '[data-oa-dev-toolbar]')
  await waitForSelector(contents, '[data-dev-bar-expanded="true"]')
  const hasRetailPanel = (await contents.executeJavaScript(
    `Boolean(document.querySelector('[data-retail-streaming-panel]'))`,
  )) as boolean
  if (hasRetailPanel) throw new Error('Direct retail .dat streaming panel must not be present in runtime launcher')
  screenshots.launcher = await saveShot(contents, outDir, 'sprite-ui-launcher.png')

  // 1-hit. Real pointer input must reach the out-of-game menu buttons (the
  // .game-render host is pointer-transparent; the menu backdrop must opt back in).
  const menuHitTest = (await contents.executeJavaScript(`(() => {
    const el = document.querySelector('[data-menu-cmd="single-player"]');
    if (!(el instanceof HTMLElement)) return { found: false, hits: false };
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { found: true, hits: Boolean(top && (top === el || el.contains(top))), top: top ? top.tagName + '.' + [...top.classList].join('.') : null };
  })()`)) as { found: boolean; hits: boolean; top?: string | null }
  if (!menuHitTest.found || !menuHitTest.hits)
    throw new Error(`Main menu buttons must receive real pointer input, got ${JSON.stringify(menuHitTest)}`)

  // 1a. Verify Main Menu Options (`optionsmenuback` + 8 cyclic controls) + Mod Manager Modal
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="options"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="options"]')
  await waitForSelector(contents, '.oa-opt-cyclic')
  screenshots.mainMenuOptions = await saveShot(contents, outDir, 'sprite-ui-mainmenu-options.png')

  // Open authentic Mod Manager & .oamod Publisher from Main Menu -> Mods
  await contents.executeJavaScript(`document.querySelector('[data-menu-opt-done="1"]')?.click()`)
  await waitForSelector(contents, '[data-menu-cmd="mods"]')
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="mods"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mod-manager="true"]')
  await new Promise(resolve => setTimeout(resolve, 250))
  const modMgrAudit = (await contents.executeJavaScript(`(() => {
    const els = [...document.querySelectorAll('.oa-modmgr-form-row input, .oa-modmgr-form-row button, .oa-modmgr-sprite-close, .oa-modmgr-sprite-refresh')]
      .map(el => ({ cls: el.className, r: el.getBoundingClientRect() }))
      .filter(x => x.r.width > 0 && x.r.height > 0);
    const overlaps = [];
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i].r, b = els[j].r;
        const hit = !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5);
        if (hit) overlaps.push([els[i].cls, els[j].cls]);
      }
    }
    const modalCanvases = document.querySelector('[data-arcanum-mod-manager]')?.querySelectorAll('canvas').length ?? 0;
    return { count: els.length, overlaps, modalCanvases };
  })()`)) as { count: number; overlaps: string[][]; modalCanvases: number }
  if (modMgrAudit.overlaps.length > 0) {
    throw new Error(`Mod Manager controls overlap: ${JSON.stringify(modMgrAudit.overlaps)}`)
  }
  if (modMgrAudit.modalCanvases > 0) {
    throw new Error(`Mod Manager must not mount <canvas> nodes in DOM, found ${modMgrAudit.modalCanvases}`)
  }
  screenshots.modManagerEmpty = await saveShot(contents, outDir, 'sprite-ui-mod-manager-empty.png')

  // Create a temporary Git-backed mod, export .oamod, capture populated view, then delete cleanly
  await contents.executeJavaScript(`(async () => {
    const setVal = (sel, val) => {
      const el = document.querySelector(sel);
      if (el instanceof HTMLInputElement) {
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    setVal('[data-modmgr-slug]', 'smoke-tarant-reborn');
    setVal('[data-modmgr-name]', 'Tarant Reborn');
    setVal('[data-modmgr-author]', 'Arcanum Modder');
    setVal('[data-modmgr-desc]', 'New steamworks schematics, quests, and Tarant encounters.');
    await new Promise(r => setTimeout(r, 80));
    document.querySelector('[data-modmgr-create]')?.click();
  })()`)
  await waitForSelector(contents, '[data-modmgr-mod-id="mod:smoke-tarant-reborn"]', 10000)
  await new Promise(resolve => setTimeout(resolve, 150))
  screenshots.modManagerPopulated = await saveShot(contents, outDir, 'sprite-ui-mod-manager-populated.png')

  // Export .oamod and verify notice
  await contents.executeJavaScript(`document.querySelector('[data-modmgr-export="mod:smoke-tarant-reborn"]')?.click()`)
  await waitForSelector(contents, '[data-modmgr-notice="true"]', 10000)
  await new Promise(resolve => setTimeout(resolve, 250))

  // Two-step delete to leave mods directory clean
  await contents.executeJavaScript(`document.querySelector('[data-modmgr-delete="mod:smoke-tarant-reborn"]')?.click()`)
  await waitForSelector(contents, '[data-modmgr-confirm-delete="mod:smoke-tarant-reborn"]', 5000)
  await contents.executeJavaScript(
    `document.querySelector('[data-modmgr-confirm-delete="mod:smoke-tarant-reborn"]')?.click()`,
  )
  await new Promise(resolve => setTimeout(resolve, 300))
  const stillExists = (await contents.executeJavaScript(
    `Boolean(document.querySelector('[data-modmgr-mod-id="mod:smoke-tarant-reborn"]'))`,
  )) as boolean
  if (stillExists) throw new Error('Mod Manager delete did not remove temporary smoke mod')

  await contents.executeJavaScript(`document.querySelector('[data-modmgr-close="true"]')?.click()`)
  await new Promise(resolve => setTimeout(resolve, 120))

  await contents.executeJavaScript(`document.querySelector('[data-menu-opt-done]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="home"]')

  // Also verify direct Main Menu "Mods" plaque button opens & closes Mod Manager
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="mods"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mod-manager="true"]')
  await contents.executeJavaScript(`document.querySelector('[data-modmgr-close="true"]')?.click()`)
  await new Promise(resolve => setTimeout(resolve, 120))

  // 1b. Navigate authentic Single Player -> New Game -> New Character & Pick Character (Pregen)
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="single-player"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="single"]')
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="new-game"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="newgame"]')

  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="new-character"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="chargen"]')
  screenshots.chargen = await saveShot(contents, outDir, 'sprite-ui-chargen.png')
  await contents.executeJavaScript(`document.querySelector('.oa-chargen-round-btn--back')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="newgame"]')

  // Verify Cancel returns to Single Player with Last Save (`[data-action="start-game"]`), then enter Pick Character
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="cancel"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="single"]')
  await waitForSelector(contents, '[data-action="start-game"]')
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="new-game"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="newgame"]')
  await contents.executeJavaScript(`document.querySelector('[data-menu-cmd="pick-character"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-mainmenu="pregen"]')
  screenshots.pregen = await saveShot(contents, outDir, 'sprite-ui-pregen.png')

  // 2. Begin Adventure with pregen Merwin Tumblebrook (Halfling Male, ST 5 / DX 10) and verify authentic Troika Sprite HUD
  await contents.executeJavaScript(`document.querySelector('.oa-chargen-round-btn--next')?.click()`)
  // Skip optional new-game intro cutscene if retail movies/ are installed on this machine
  await contents.executeJavaScript(`(async () => {
    for (let i = 0; i < 15; i++) {
      const mp = window.__oaMoviePlayer;
      if (mp && typeof mp.skipQueue === 'function') mp.skipQueue();
      if (document.querySelector('#gui [data-arcanum-top-bar]')) break;
      await new Promise(r => setTimeout(r, 150));
    }
  })()`)
  await waitForSelector(contents, '#gui [data-arcanum-top-bar]', 60000)
  await waitForSelector(contents, '#gui [data-arcanum-bottom-bar]', 15000)
  await waitForSelector(contents, '#gui [data-arcanum-clock]', 10000)
  await new Promise(resolve => setTimeout(resolve, 800))

  const hudAudit = (await contents.executeJavaScript(`({
    hasLegacyCssHud: Boolean(document.querySelector('[data-arcanum-hud]')),
    hasBrownCheckpointCard: Boolean(document.querySelector('[data-checkpoint-panel]')),
    hasBrownPauseCard: Boolean(document.querySelector('[data-pause-panel]')),
    hasBrownInteractionStack: Boolean(document.querySelector('[data-interaction-stack]')),
    bottomBarBg: getComputedStyle(document.querySelector('#gui [data-arcanum-bottom-bar]')).backgroundImage,
    topBarBg: getComputedStyle(document.querySelector('#gui [data-arcanum-top-bar]')).backgroundImage,
    apBarRealtimeDisplay: (() => {
      const el = document.querySelector('#gui [data-id="bottomWin.apBar"], #gui [data-id="apBar"]');
      return el ? getComputedStyle(el).display : 'missing';
    })()
  })`)) as {
    hasLegacyCssHud: boolean
    hasBrownCheckpointCard: boolean
    hasBrownPauseCard: boolean
    hasBrownInteractionStack: boolean
    bottomBarBg: string
    topBarBg: string
    apBarRealtimeDisplay: string
  }
  if (hudAudit.hasLegacyCssHud) throw new Error('Legacy CSS ArcanumHud must be deleted')
  if (hudAudit.hasBrownCheckpointCard || hudAudit.hasBrownPauseCard || hudAudit.hasBrownInteractionStack) {
    throw new Error('Floating brown HTML debug cards must not appear over authored sprite GUI')
  }
  if (
    !hudAudit.bottomBarBg.includes('asset://gui/sprites/intbotom.png') ||
    !hudAudit.topBarBg.includes('asset://gui/sprites/inttop.png')
  ) {
    throw new Error(
      `Expected authentic .oamod sprite backgrounds on topWin/bottomWin, got: ${JSON.stringify(hudAudit)}`,
    )
  }
  if (hudAudit.apBarRealtimeDisplay !== 'none') {
    throw new Error(`Expected APBar to be hidden in realtime combat mode, got display=${hudAudit.apBarRealtimeDisplay}`)
  }
  screenshots.ingame = await saveShot(contents, outDir, 'sprite-ui-ingame.png')

  // 2b. Verify live world animation (CampFire loops, NoAutoAnimate blood stays static),
  // Flat plank depth band (PlanksLR-Fasade_Fix renders below standing player), and obstacle collision
  const worldParityAudit = (await contents.executeJavaScript(`(async () => {
    const readyDeadline = performance.now() + 20000;
    while (performance.now() < readyDeadline) {
      const cl = globalThis.AGate?._engine?.client;
      if (cl?.ready && !cl.mapLoading && cl.world?.entityManager) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const c = globalThis.AGate?._engine?.client;
    if (!c || !c.ready || !c.world?.entityManager) throw new Error('Live client world did not become ready');
    const entities = [...c.world.entityManager.entities.values()];
    const campFires = entities.filter(e => e.visual?.classes?.current?.resourcePath === 'Original/scenery/CampFire');
    const bloods = entities.filter(e => e.visual?.classes?.current?.resourcePath === 'Original/scenery/blood');
    const plankLR = entities.find(e => e.visual?.classes?.current?.resourcePath === 'Original/scenery/PlanksLR-Fasade_Fix');
    if (campFires.length === 0) throw new Error('Expected CampFire scenery on Crash Site');
    if (bloods.length === 0) throw new Error('Expected blood scenery on Crash Site');
    if (!plankLR) throw new Error('Expected PlanksLR-Fasade_Fix scenery on Crash Site');

    const fireEntity = campFires[0];
    const fireSprite = fireEntity.visual.classes.current.sprite;
    const bloodSprite = bloods[0].visual.classes.current.sprite;
    const plankIso = plankLR.visual.classes.current.sprite.iso;
    if (c.authorityVisualReady) await c.authorityVisualReady;
    const playerVisual = c.player?.visual?.classes?.current;
    const playerIso = playerVisual?.sprite?.iso;
    if (!fireSprite || !bloodSprite || !plankIso || !playerIso) throw new Error('Expected loaded sprites for Crash Site audit');
    const heroBodyAudit = {
      race: playerVisual?.race ?? null,
      gender: playerVisual?.gender ?? null,
      artIdentityVersion: playerVisual?.artIdentityVersion ?? null,
      authorityBody: c.authorityAppearance?.body ?? null,
      authorityGender: c.authorityAppearance?.gender ?? null,
      partyPortrait: document.querySelector('[data-party-portrait]')?.getAttribute('data-party-portrait') ?? null,
    };

    const startStepCount = c.world.stepCount;
    const initialBloodFrame = bloodSprite.frame;
    const observedFireFrames = [fireSprite.frame];
    // Advance 30 client render steps of 100ms (3,000ms = 24 frames at 8 fps),
    // exercising a full 0..19 -> 0..3 CampFire loop even when Wayland throttles
    // hidden (show:false) BrowserWindow requestAnimationFrame callbacks to 1 Hz.
    const baseNow = performance.now();
    for (let i = 1; i <= 30; i++) {
      c.step(baseNow + i * 100, 100);
      observedFireFrames.push(fireSprite.frame);
    }
    const distinctFireFrames = [...new Set(observedFireFrames)];
    const wrappedAround = observedFireFrames.some((f, idx) => idx > 0 && f < observedFireFrames[idx - 1]);
    const finalBloodFrame = bloodSprite.frame;
    const stepCountDelta = c.world.stepCount - startStepCount;

    // Verify solid blimp wreckage [82588, 92953] rejects movement
    let wreckageBlocked = false;
    try {
      await c.movePlayerTo([82588, 92953]);
    } catch {
      wreckageBlocked = true;
    }

    return {
      observedFireFrameCount: distinctFireFrames.length,
      observedFireFrames: distinctFireFrames,
      wrappedAround,
      fireTotalFrames: fireSprite.totalFrames,
      fireFrameRate: fireSprite.frameRate,
      fireSystemsCount: fireEntity.systems?.length ?? 0,
      stepCountDelta,
      paused: Boolean(c.authorityState?.pause?.paused),
      initialBloodFrame,
      finalBloodFrame,
      plankZIndex: plankIso.zIndex,
      bloodZIndex: bloodSprite.iso.zIndex,
      playerZIndex: playerIso.zIndex,
      wreckageBlocked,
      heroBodyAudit,
    };
  })()`)) as {
    observedFireFrameCount: number
    observedFireFrames: number[]
    wrappedAround: boolean
    initialBloodFrame: number
    finalBloodFrame: number
    plankZIndex: number
    bloodZIndex: number
    playerZIndex: number
    wreckageBlocked: boolean
    heroBodyAudit: {
      race: string | null
      gender: string | null
      artIdentityVersion: number | null
      authorityBody: string | null
      authorityGender: string | null
      partyPortrait: string | null
    }
  }
  if (
    worldParityAudit.heroBodyAudit.race !== 'Gnome' ||
    worldParityAudit.heroBodyAudit.gender !== 'Male' ||
    worldParityAudit.heroBodyAudit.artIdentityVersion !== 1 ||
    worldParityAudit.heroBodyAudit.authorityBody !== 'Gnome' ||
    worldParityAudit.heroBodyAudit.authorityGender !== 'Male'
  ) {
    throw new Error(
      `Expected Merwin Halfling/Gnome Male player body, got: ${JSON.stringify(worldParityAudit.heroBodyAudit)}`,
    )
  }
  if (worldParityAudit.heroBodyAudit.partyPortrait !== 'ham1') {
    throw new Error(
      `Expected top-left party/PC portrait to be ham1, got: ${JSON.stringify(worldParityAudit.heroBodyAudit)}`,
    )
  }
  if (worldParityAudit.observedFireFrameCount < 15 || !worldParityAudit.wrappedAround) {
    throw new Error(
      `Expected CampFire to animate across >=15 frames and loop back to 0, got: ${JSON.stringify(worldParityAudit)}`,
    )
  }
  if (worldParityAudit.initialBloodFrame !== worldParityAudit.finalBloodFrame) {
    throw new Error(
      `Expected NoAutoAnimate blood to remain on frame ${worldParityAudit.initialBloodFrame}, got ${worldParityAudit.finalBloodFrame}`,
    )
  }
  if (
    !(
      worldParityAudit.bloodZIndex < worldParityAudit.plankZIndex &&
      worldParityAudit.plankZIndex < worldParityAudit.playerZIndex
    )
  ) {
    throw new Error(`Expected bloodZIndex < plankZIndex < playerZIndex, got: ${JSON.stringify(worldParityAudit)}`)
  }
  if (!worldParityAudit.wreckageBlocked) {
    throw new Error('Expected solid blimp wreckage [82588, 92953] to block player movement')
  }

  if (process.argv.includes('--perf-probe')) {
    await new Promise(resolve => setTimeout(resolve, 500))

    const probeResult = await contents.executeJavaScript(`(async () => {
      const c = globalThis.AGate?._engine?.client;
      if (!c) return { error: 'no client' };
      const countNodes = (node) => {
        if (!node) return { total: 0, visible: 0, culled: 0 };
        let total = 1, visible = node.visible ? 1 : 0, culled = node.culled ? 1 : 0;
        for (const ch of node.children || []) {
          const sub = countNodes(ch);
          total += sub.total;
          visible += sub.visible;
          culled += sub.culled;
        }
        return { total, visible, culled };
      };
      const pixiRenderer = c.scene?.pixi?.renderer;
      const gl = pixiRenderer?.gl;
      const dbgExt = gl ? gl.getExtension('WEBGL_debug_renderer_info') : null;
      const gpuAdapterInfo = pixiRenderer?.gpu?.adapter?.info;
      const gpuRenderer = gpuAdapterInfo
        ? [gpuAdapterInfo.vendor, gpuAdapterInfo.architecture, gpuAdapterInfo.device, gpuAdapterInfo.description].filter(Boolean).join(' ') || 'webgpu'
        : (dbgExt && gl ? gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) : 'unknown');
      const sceneStats = {
        rendererName: pixiRenderer?.name ?? 'unknown',
        gpuRenderer,
        dpr: window.devicePixelRatio,
        canvasSize: [c.scene?.canvas?.width, c.scene?.canvas?.height],
        screenSize: [c.scene?.pixi?.screen?.width, c.scene?.pixi?.screen?.height],
        stageTree: countNodes(c.scene?.pixi?.stage),
        tileGroup: countNodes(c.map?.tileGroup),
        objectGroup: countNodes(c.map?.objectGroup),
        roofContainer: countNodes(c.scene?.roofLayer?.container),
        entityCount: c.world?.entityManager?.entities?.size ?? 0,
        dynamicEntities: c.world?.getDynamicEntities?.()?.size ?? 0,
        lightDiag: c.scene?.lightLayer?.diagnostics ?? null,
      };

      const subTimings = {};
      const restores = [];
      const wrapSub = (obj, fnName, label) => {
        if (!obj || typeof obj[fnName] !== 'function') return;
        const orig = obj[fnName];
        obj[fnName] = function(...args) {
          const t0 = performance.now();
          try { return orig.apply(this, args); }
          finally {
            const dt = performance.now() - t0;
            const s = (subTimings[label] ??= { count: 0, totalMs: 0, maxMs: 0 });
            s.count++; s.totalMs += dt; if (dt > s.maxMs) s.maxMs = dt;
          }
        };
        restores.push(() => { obj[fnName] = orig; });
      };
      const renderer = c.scene?.renderer;
      wrapSub(c.scene, 'update', 'scene.update');
      wrapSub(renderer, 'draw', 'renderer.draw');
      wrapSub(renderer?.viewport, 'update', 'viewport.update');
      wrapSub(renderer?.viewportCulling, 'frame', 'culling.frame');
      wrapSub(renderer?.renderer, 'render', 'pixi.render');
      wrapSub(c.scene?.roofLayer, 'updateVisibility', 'roofLayer.updateVisibility');
      wrapSub(c.scene?.roofLayer, 'refreshPosition', 'roofLayer.refreshPosition');
      wrapSub(c.scene, 'refreshWallOcclusion', 'scene.refreshWallOcclusion');
      wrapSub(c.scene?.lightLayer, 'update', 'lightLayer.update');
      wrapSub(c.scene?.lightLayer, 'updateSampledTargets', 'lightLayer.sampledTargets');
      wrapSub(c, 'step', 'client.step');
      wrapSub(c.world?.entityManager, 'update', 'entityManager.update');
      wrapSub(c, 'advancePlayerMovement', 'client.advancePlayerMovement');
      wrapSub(c, 'updateNpcPresentation', 'client.updateNpcPresentation');
      wrapSub(c, 'applyAuthoritySnapshot', 'client.applyAuthoritySnapshot');
      wrapSub(c.authority, 'receiveSnapshot', 'authority.receiveSnapshot');

      const snapArrivalTimes = [];
      if (c.authority && typeof c.authority.receiveSnapshot === 'function') {
        const prevRecv = c.authority.receiveSnapshot;
        c.authority.receiveSnapshot = function(...args) {
          snapArrivalTimes.push(Math.round(performance.now()));
          return prevRecv.apply(this, args);
        };
        restores.push(() => { c.authority.receiveSnapshot = prevRecv; });
      }

      const measureRaf = (durationMs) => new Promise(resolve => {
        const deltas = [];
        const playerPositions = [];
        let last = performance.now();
        const start = last;
        const step = (now) => {
          deltas.push(now - last);
          last = now;
          const iso = c.player?.visual?.classes?.current?.sprite?.iso;
          if (iso) playerPositions.push([Math.round(now - start), Math.round(iso.x * 10) / 10, Math.round(iso.y * 10) / 10]);
          if (now - start >= durationMs) {
            const sorted = [...deltas].slice(1).sort((a, b) => a - b);
            const totalElapsed = now - start;
            resolve({
              rafFps: Math.round(((deltas.length - 1) * 1000) / totalElapsed * 10) / 10,
              frames: deltas.length - 1,
              p50Ms: Math.round((sorted[Math.floor(sorted.length * 0.5)] ?? 0) * 100) / 100,
              p95Ms: Math.round((sorted[Math.floor(sorted.length * 0.95)] ?? 0) * 100) / 100,
              maxMs: Math.round((sorted[sorted.length - 1] ?? 0) * 100) / 100,
              samplePositions: playerPositions.slice(0, 45),
            });
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      const startSceneFrames = c.scene.frameCount;
      const idleRaf = await measureRaf(2200);
      const idleSceneFrames = c.scene.frameCount - startSceneFrames;
      const idleSubTimings = JSON.parse(JSON.stringify(subTimings));
      const idleSnaps = snapArrivalTimes.length;
      snapArrivalTimes.length = 0;
      for (const k of Object.keys(subTimings)) subTimings[k] = { count: 0, totalMs: 0, maxMs: 0 };

      const loc = c.player.base.location;
      let walkStarted = false;
      let walkTarget = null;
      let walkError = null;
      for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, -3]]) {
        const tx = loc.x + dx, ty = loc.y + dy;
        walkTarget = [tx, ty];
        c.movePlayerTo([tx, ty]).catch(e => { walkError = String(e?.message ?? e); });
        walkStarted = true;
        break;
      }
      const walkStartFrames = c.scene.frameCount;
      const walkRaf = await measureRaf(2400);
      const walkSceneFrames = c.scene.frameCount - walkStartFrames;
      const walkSubTimings = JSON.parse(JSON.stringify(subTimings));
      const snapIntervals = snapArrivalTimes.slice(1).map((t, i) => t - snapArrivalTimes[i]);
      const endLoc = [c.player.base.location.x, c.player.base.location.y];
      for (const r of restores.reverse()) r();

      return {
        sceneStats,
        idle: { raf: idleRaf, sceneFps: Math.round((idleSceneFrames / 2.2) * 10) / 10, snapCount: idleSnaps, subTimings: idleSubTimings },
        walk: { walkStarted, walkTarget, walkError, startLoc: [loc.x, loc.y], endLoc, snapCount: snapArrivalTimes.length, snapIntervals: snapIntervals.slice(0, 30), raf: walkRaf, sceneFps: Math.round((walkSceneFrames / 2.4) * 10) / 10, subTimings: walkSubTimings },
      };
    })()`)
    return {
      ok: true,
      perfProbe: probeResult,
    }
  }

  // 2b. Verify clicking follower portrait opens authentic Follower Command Menu popup
  const hasFollower = (await contents.executeJavaScript(
    `Boolean(document.querySelector('[data-comp-menu]'))`,
  )) as boolean
  if (hasFollower) {
    await contents.executeJavaScript(`document.querySelector('[data-comp-menu]')?.click()`)
    await waitForSelector(contents, '[data-oa-follower-menu]')
    screenshots.followerMenu = await saveShot(contents, outDir, 'sprite-ui-follower-menu.png')
    await contents.executeJavaScript(`document.querySelector('[data-comp-menu]')?.click()`)
    await new Promise(resolve => setTimeout(resolve, 150))
  }

  // 2c. Verify GuiButton hover never strips .gui-button or sprite background, and Clktimestrip pans without clip-path chopping
  const coreParityAudit = (await contents.executeJavaScript(`(() => {
    const charBtn = document.querySelector('#gui [data-id="topWin.characterBtn"], #gui [data-id="characterBtn"]');
    if (charBtn instanceof HTMLElement) {
      charBtn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      const hasClassOnHover = charBtn.classList.contains('gui-button');
      const bgOnHover = getComputedStyle(charBtn).backgroundImage;
      charBtn.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
      const clockEl = document.querySelector('#gui [data-arcanum-clock]');
      const clockClip = clockEl instanceof HTMLElement ? getComputedStyle(clockEl).clipPath : 'missing';
      const bmpReadyCount = document.querySelectorAll('#gui .oa-bmp-text.is-ready').length;
      const keyBadgeCount = document.querySelectorAll('#gui .oa-hotslot-key').length;
      return { hasClassOnHover, bgOnHover, clockClip, bmpReadyCount, keyBadgeCount };
    }
    return null;
  })()`)) as {
    hasClassOnHover: boolean
    bgOnHover: string
    clockClip: string
    bmpReadyCount: number
    keyBadgeCount: number
  } | null
  if (!coreParityAudit || !coreParityAudit.hasClassOnHover || coreParityAudit.bgOnHover === 'none') {
    throw new Error(`GuiButton lost class or sprite on hover: ${JSON.stringify(coreParityAudit)}`)
  }
  if (coreParityAudit.clockClip !== 'none') {
    throw new Error(
      `Expected Clktimestrip timeGauge to pan horizontally without clipPath chopping, got: ${coreParityAudit.clockClip}`,
    )
  }
  if (coreParityAudit.keyBadgeCount !== 0) {
    throw new Error(
      `Quickslots must not render non-retail 1..9,0 number badges, found: ${coreParityAudit.keyBadgeCount}`,
    )
  }

  // 3. Verify rotating 410x107 bottom mechanical drums (Skills -> Spells), Schematics button modal action, + Turn-Based APBar
  await clickWidget(contents, 'bottomWin.skillsBtn', 'skillsBtn')
  await waitForSelector(contents, '[data-oa-gui-overlay="skills-drum-labels"]')
  await clickWidget(contents, 'bottomWin.spellBtn', 'spellBtn')
  await waitForSelector(contents, '[data-oa-gui-overlay="spells-drum-slots"]')
  // Enter turn-based combat via Space to verify APBar + EndTurnBut appear
  await contents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }))`,
  )
  await new Promise(resolve => setTimeout(resolve, 350))
  const apBarCombatDisplay = (await contents.executeJavaScript(`(() => {
    const el = document.querySelector('#gui [data-id="bottomWin.apBar"], #gui [data-id="apBar"]');
    return el ? getComputedStyle(el).display : 'missing';
  })()`)) as string
  if (apBarCombatDisplay === 'none') {
    throw new Error('Expected APBar to become visible during turn-based combat mode')
  }
  screenshots.drumsCombat = await saveShot(contents, outDir, 'sprite-ui-drums-combat.png')
  // Cycle back to realtime (turn-based -> fast-turn-based -> realtime) and restore dialogPanel
  await contents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }))`,
  )
  await new Promise(resolve => setTimeout(resolve, 200))
  await contents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }))`,
  )
  await new Promise(resolve => setTimeout(resolve, 200))
  await clickWidget(contents, 'bottomWin.spellBtn', 'spellBtn')

  // 4. Hotkey 'c' -> Authentic CharMaint Character Sheet (Skills & Tech Disciplines tabs)
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }))`)
  await waitForSelector(contents, '#gui [data-arcanum-window="character"]')
  await waitForSelector(contents, '.oa-char-id-plaque')
  const heroSheetAudit = (await contents.executeJavaScript(`(() => {
    const plaque = document.querySelector('.oa-char-id-plaque');
    const spinnerVal = (scoped, shortId) => {
      const el = document.querySelector('#gui [data-id="' + scoped + '"], #gui [data-id="' + shortId + '"]');
      return el ? (el.textContent || '').trim() : null;
    };
    return {
      name: plaque?.getAttribute('data-hero-name') ?? null,
      race: plaque?.getAttribute('data-hero-race') ?? null,
      gender: plaque?.getAttribute('data-hero-gender') ?? null,
      age: plaque?.getAttribute('data-hero-age') ?? null,
      portrait: plaque?.getAttribute('data-hero-portrait') ?? null,
      strength: spinnerVal('characterEditor.strengthSpinner', 'strengthSpinner'),
      dexterity: spinnerVal('characterEditor.dexteritySpinner', 'dexteritySpinner'),
    };
  })()`)) as {
    name: string | null
    race: string | null
    gender: string | null
    age: string | null
    portrait: string | null
    strength: string | null
    dexterity: string | null
  }
  if (
    heroSheetAudit.name !== 'Merwin Tumblebrook' ||
    heroSheetAudit.race !== 'Halfling' ||
    heroSheetAudit.gender !== 'Male' ||
    heroSheetAudit.age !== '50' ||
    heroSheetAudit.portrait !== 'ham1' ||
    heroSheetAudit.strength !== '5' ||
    heroSheetAudit.dexterity !== '10'
  ) {
    throw new Error(
      `Expected Character Sheet to carry over Merwin Tumblebrook (Halfling Male, age 50, ham1, ST 5, DX 10), got: ${JSON.stringify(heroSheetAudit)}`,
    )
  }
  await clickWidget(contents, 'characterEditor.disciplinesTabBtn', 'disciplinesTabBtn')
  await new Promise(resolve => setTimeout(resolve, 250))
  screenshots.disciplines = await saveShot(contents, outDir, 'sprite-ui-disciplines.png')
  await clickWidget(contents, 'characterEditor.skillsTabBtn', 'skillsTabBtn')
  await contents.executeJavaScript(
    `document.querySelector('#gui [data-id="skillTabGauge0"] .gui-button:last-of-type')?.click()`,
  )
  await new Promise(resolve => setTimeout(resolve, 250))
  screenshots.character = await saveShot(contents, outDir, 'sprite-ui-character.png')

  // 5. Hotkey 's' -> Authentic CharMaint + 16-College CharSpells sprite window + Quickslot binding
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }))`)
  await waitForSelector(contents, '#gui [data-arcanum-window="spells"]')
  await waitForSelector(contents, '.oa-spell-row')
  await contents.executeJavaScript(`document.querySelector('[data-action="arcanum-bind-spell"]')?.click()`)
  await new Promise(resolve => setTimeout(resolve, 250))
  const slot0Label = (await contents.executeJavaScript(
    `document.querySelector('[data-hotbar-slot="0"]')?.textContent?.trim() ?? ''`,
  )) as string
  screenshots.spells = await saveShot(contents, outDir, 'sprite-ui-spells.png')

  // 6. Hotkey 'i' -> Authentic side-by-side PDoll (358x400) + Inventor (442x400, 10x12 32px spatial grid) sprite windows
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true }))`)
  await waitForSelector(contents, '#gui [data-arcanum-window="inventory"]')
  await waitForSelector(contents, '#gui [data-arcanum-window="inventory"] .oa-spatial-grid')
  await waitForSelector(contents, '[data-pdoll-slot="weapon"]')
  screenshots.inventory = await saveShot(contents, outDir, 'sprite-ui-inventory.png')

  // 7. Hotkey 't' -> Authentic SchematicBase (800x400) with converted blueprint art & dual components
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true }))`)
  await waitForSelector(contents, '#gui [data-arcanum-window="schematics"]')
  await waitForSelector(contents, '[data-oa-gui-overlay="schema-components"]')
  screenshots.schematics = await saveShot(contents, outDir, 'sprite-ui-schematics.png')

  // 8. Hotkey 'w' -> Authentic MapMain + worldmapwhole.png & stitched 2000x2000 worldmap.png + Fast Travel routes
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true }))`)
  await waitForSelector(contents, '#gui [data-arcanum-window="overland"]')
  await waitForSelector(contents, '[data-arcanum-fast-travel-routes]')
  const fastTravelCount = (await contents.executeJavaScript(
    `document.querySelectorAll('[data-fast-travel-route]').length`,
  )) as number
  await clickWidget(contents, 'mapWin.zoomBtn', 'zoomBtn')
  const mapDeadline = Date.now() + 10000
  while (Date.now() < mapDeadline) {
    const mapLoaded = (await contents.executeJavaScript(`(() => {
      const img = document.querySelector('.oa-map-img--zoomed');
      return Boolean(img && img.complete && img.naturalWidth === 2000);
    })()`)) as boolean
    if (mapLoaded) break
    await new Promise(resolve => setTimeout(resolve, 120))
  }
  screenshots.overland = await saveShot(contents, outDir, 'sprite-ui-overland.png')

  // 9. Hotkey 'l' -> Authentic centered 800x400 BookSide + BookMain Logbook sprite window + Written Document Reader
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true }))`)
  await waitForSelector(contents, '#gui [data-arcanum-window="records"]')
  screenshots.logbook = await saveShot(contents, outDir, 'sprite-ui-logbook.png')

  // Open Written Document Reader (`writtenWin`) from Logbook
  await contents.executeJavaScript(`document.querySelector('[data-open-written]')?.click()`)
  await waitForSelector(contents, '#gui [data-arcanum-window="written"]')
  screenshots.written = await saveShot(contents, outDir, 'sprite-ui-written.png')

  // Close Written Reader via the new widescreen window close button (`[data-oa-window-close="true"]`), then press Escape to open Pause Menu -> Options
  const portholeAudit = (await contents.executeJavaScript(`(() => {
    const wrap = document.querySelector('#gui [data-oa-window-chrome="true"] [data-oa-porthole="true"]')
    const canvas = wrap ? wrap.querySelector('.oa-porthole-canvas') : null
    if (!wrap || !canvas || getComputedStyle(wrap).display === 'none') {
      return { visible: false, nonBlackPixels: 0, width: 0, height: 0 }
    }
    const ctx = canvas.getContext('2d')
    const w = canvas.width
    const h = canvas.height
    const data = ctx ? ctx.getImageData(0, 0, w, h).data : []
    let nonBlackPixels = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] + data[i + 1] + data[i + 2] > 18) nonBlackPixels++
    }
    return { visible: true, nonBlackPixels, width: w, height: h }
  })()`)) as { visible: boolean; nonBlackPixels: number; width: number; height: number }
  if (!portholeAudit.visible || portholeAudit.nonBlackPixels < 100) {
    throw new Error(
      `Expected live porthole viewport canvas to render active world pixels, got ${JSON.stringify(portholeAudit)}`,
    )
  }
  const spriteCacheStats = (await contents.executeJavaScript(`(() => {
    const fn = globalThis.__oaGetUiSpriteCacheStats
    return typeof fn === 'function' ? fn() : null
  })()`)) as {
    pinnedCount: number
    iconLruCount: number
    inFlightCount: number
    queuedCount: number
    failedCount: number
  } | null
  if (!spriteCacheStats || spriteCacheStats.pinnedCount < 80) {
    throw new Error(
      `Expected UI sprite preloader to pin critical interface sprites in memory, got ${JSON.stringify(spriteCacheStats)}`,
    )
  }
  const hasWindowCloseBtn = (await contents.executeJavaScript(
    `Boolean(document.querySelector('#gui [data-oa-window-chrome="true"] [data-oa-window-close="true"]'))`,
  )) as boolean
  if (!hasWindowCloseBtn) {
    throw new Error(
      'Expected widescreen window frame and close button ([data-oa-window-close="true"]) to be rendered on open modal windows',
    )
  }
  await contents.executeJavaScript(
    `document.querySelector('#gui [data-oa-window-chrome="true"] [data-oa-window-close="true"]')?.click()`,
  )
  await new Promise(resolve => setTimeout(resolve, 200))
  await contents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`,
  )
  await waitForSelector(contents, '#gui [data-arcanum-window="pause"]')
  screenshots.pause = await saveShot(contents, outDir, 'sprite-ui-pause.png')

  await contents.executeJavaScript(`document.querySelector('[data-pause-act="options"]')?.click()`)
  await waitForSelector(contents, '#gui [data-arcanum-window="options"]')
  screenshots.options = await saveShot(contents, outDir, 'sprite-ui-options.png')

  // Return from Options -> Pause -> Save/Load -> close via window close button cleanly
  await contents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`,
  )
  await waitForSelector(contents, '#gui [data-arcanum-window="pause"]')
  await contents.executeJavaScript(`document.querySelector('[data-pause-act="save"]')?.click()`)
  await waitForSelector(contents, '#gui [data-arcanum-window="saves"]')
  screenshots.saves = await saveShot(contents, outDir, 'sprite-ui-saves.png')
  await contents.executeJavaScript(
    `document.querySelector('#gui [data-oa-window-chrome="true"] [data-oa-window-close="true"]')?.click()`,
  )
  await new Promise(resolve => setTimeout(resolve, 250))

  // 9b. Capture Fate Points dropdown (`fateWin` at (0, 41)) & Rest/Sleep dropdown (`restWin` at (573, 41))
  await clickWidget(contents, 'topWin.fateBtn', 'fateBtn')
  await waitForSelector(contents, '#gui [data-arcanum-window="fate"]')
  screenshots.fate = await saveShot(contents, outDir, 'sprite-ui-fate.png')
  await clickWidget(contents, 'topWin.sleepBtn', 'sleepBtn')
  await waitForSelector(contents, '#gui [data-arcanum-window="rest"]')
  screenshots.rest = await saveShot(contents, outDir, 'sprite-ui-rest.png')
  await contents.executeJavaScript(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`,
  )
  await new Promise(resolve => setTimeout(resolve, 200))

  // 10. Toggle custom Developer / Editor floating jsPanel windows from the Bottom Developer Toolbar
  await contents.executeJavaScript(`document.querySelector('[data-dev-panel-btn="runtime-debugger"]')?.click()`)
  await contents.executeJavaScript(`document.querySelector('[data-dev-panel-btn="sprite-ui-inspector"]')?.click()`)
  await waitForSelector(contents, '[data-oa-tool-panel="runtime-debugger"]')
  await waitForSelector(contents, '[data-oa-tool-panel="sprite-ui-inspector"]')
  screenshots.devtools = await saveShot(contents, outDir, 'sprite-ui-devtools.png')

  // Close custom developer panels cleanly
  await contents.executeJavaScript(`document.querySelector('[data-dev-panel-btn="runtime-debugger"]')?.click()`)
  await contents.executeJavaScript(`document.querySelector('[data-dev-panel-btn="sprite-ui-inspector"]')?.click()`)
  await new Promise(resolve => setTimeout(resolve, 200))

  const finalSpriteCacheStats = await contents.executeJavaScript(`(() => {
    const fn = globalThis.__oaGetUiSpriteCacheStats
    return typeof fn === 'function' ? fn() : null
  })()`)

  return {
    ok: true,
    fastTravelCount,
    slot0Label,
    hudAudit,
    worldParityAudit,
    heroSheetAudit,
    apBarCombatDisplay,
    spriteCacheStats: finalSpriteCacheStats ?? spriteCacheStats,
    screenshots,
  }
}

module.exports = { runRc1HudSmoke }
