// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { BOX_ID, MAP_ID, SELECTED_BOX_ICON } = require('../../examples/inventory-workshop/generate.cts') as {
  BOX_ID: string
  MAP_ID: string
  SELECTED_BOX_ICON: import('../../examples/inventory-workshop/selected-detail-source.cts').WorkshopSelectedBoxIcon
}
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  observerSnapshots?: () => readonly unknown[]
}

/** Real Pixi picking, Electron mouse movement, current native noncritter HP/
 * status and an authored Interface-index icon in the visible Ember owner pane.
 * The unbound plain box does not mutate gameplay. Item/Critter details, native
 * window pixels and the outer action-requirement host remain separate. */
async function runExamineWorkshopSlice(contents: WebContents, { timeout = 8000, observerSnapshots }: Options = {}) {
  const started = Date.now(),
    deadline = started + timeout,
    label = 'Workshop box'
  const report: Record<string, Value> = {
    ok: false,
    scenario: 'owned-private-selected-detail-hover',
    targetId: BOX_ID,
    expectedText: label,
    expectedDetails: { statusText: 'Unlocked', health: '80/100', icon: SELECTED_BOX_ICON },
    input: 'native-mouse-move',
  }
  let off: Value = null,
    last: Value = null
  function check(value: unknown, message: string): asserts value {
    if (!value) throw Error(message)
  }
  async function evaluate(source: string): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error('Examine hover witness exceeded its time limit')),
            Math.max(1, deadline - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  async function read() {
    last = await evaluate(`(() => {
      const c=globalThis.AGate?._engine?.client,panel=document.querySelector('[data-object-examine]'),r=panel?.getBoundingClientRect(),style=panel?getComputedStyle(panel):null;
      const refs=globalThis.__openArcanumExamineSmoke,e=c?.world?.entityManager?.entities.get(refs?.entityId),s=e?.visual?.classes?.current?.sprite;
      const detail=panel?.querySelector('[data-selected-details]'),icon=detail?.querySelector('[data-selected-icon]'),img=icon?.querySelector('img');
      const ir=icon?.getBoundingClientRect(),imageRect=img?.getBoundingClientRect(),is=icon?getComputedStyle(icon):null,imageStyle=img?getComputedStyle(img):null;
      let imageUrl=null;try{if(img?.currentSrc||img?.src){const u=new URL(img.currentSrc||img.src);imageUrl={protocol:u.protocol,host:u.hostname.toLowerCase(),path:u.pathname,query:u.search,fragment:u.hash}}}catch{}
      return {ready:!!c?.ready,stopped:!!c?.stopped,error:c?.runtimeError||c?.scene?.error||null,mapId:c?.map?.id,frames:c?.scene?.frameCount||0,
        state:c?.examineState||null,nextCommandId:c?.authority?.nextId,pending:c?.authority?.pending?.size,
        panel:panel?{target:panel.getAttribute('data-examine-target'),status:panel.getAttribute('data-examine-status'),text:panel.querySelector('[data-examine-text]')?.textContent||'',
          width:r.width,height:r.height,display:style.display,visibility:style.visibility,opacity:style.opacity,inViewport:r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight,
          details:detail?{type:detail.getAttribute('data-selected-type'),status:detail.getAttribute('data-selected-detail-status'),
            lock:detail.querySelector('[data-selected-lock]')?.textContent?.trim()||'',health:detail.querySelector('[data-selected-health]')?.textContent?.trim()||'',
            unavailable:!!detail.querySelector('[data-selected-unavailable]'),icon:icon?{index:icon.getAttribute('data-selected-icon'),url:imageUrl,
              complete:!!img?.complete,naturalWidth:img?.naturalWidth||0,naturalHeight:img?.naturalHeight||0,
              frameWidth:ir.width,frameHeight:ir.height,imageWidth:imageRect?.width||0,imageHeight:imageRect?.height||0,
              left:parseFloat(imageStyle?.left||'NaN'),top:parseFloat(imageStyle?.top||'NaN'),overflow:is.overflow,
              display:is.display,visibility:is.visibility,opacity:is.opacity,
              inViewport:ir.left>=0&&ir.top>=0&&ir.right<=innerWidth&&ir.bottom<=innerHeight}:null}:null}:null,
        player:c?.player?{id:c.player.id,location:[c.player.base.location.x,c.player.base.location.y],inventory:c.player.critter.inventory.map(row=>({id:row.id,slot:row.slot}))}:null,
        doors:c?.authorityState?.doors,containers:c?.authorityState?.containers,
        identity:refs?{world:refs.world.deref()===c.world,manager:refs.manager.deref()===c.world.entityManager,scene:refs.scene.deref()===c.scene,
          stage:refs.stage.deref()===c.scene?.pixi?.stage,entity:refs.entity.deref()===e,sprite:refs.sprite.deref()===s,texture:refs.texture.deref()===s?.iso?.texture,
          sourcePath:e?.sourcePath,health:e?.base?.health?{points:e.base.health.points,adjustment:e.base.health.adjustment,damage:e.base.health.damage}:null,
          entityCount:c.world.entityManager.entities.size}:null};
    })()`)
    return last
  }
  async function waitFor(predicate: (value: Value) => boolean, message: string) {
    while (Date.now() < deadline) {
      const value = await read()
      check(!value.error, value.error || 'Examine renderer fault')
      if (predicate(value)) return value
      await delay(25)
    }
    throw Error(message)
  }
  const points = () =>
    evaluate(`(() => {
    const c=globalThis.AGate?._engine?.client,e=c?.ready&&[...c.world.entityManager.entities.values()].find(e=>e.sourcePath===${JSON.stringify(BOX_ID)}),s=e?.visual?.classes?.current?.sprite,iso=s?.iso;
    const canvas=document.querySelector('#render2d'),rect=canvas?.getBoundingClientRect(),screen=c?.scene?.pixi?.screen;
    if(!iso?.visible||!iso.parent||!rect?.width||!rect.height||!screen?.width||!screen.height)return null;
    let attached=false;for(let n=iso;n;n=n.parent)if(n===c.scene.pixi.stage)attached=true;if(!attached)return null;
    const boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage),bounds=iso.getBounds();
    if(![bounds.x,bounds.y,bounds.width,bounds.height].every(Number.isFinite))return null;
    const css=(x,y)=>({x:Math.round(rect.left+x*rect.width/screen.width),y:Math.round(rect.top+y*rect.height/screen.height)});
    const sameHit=(x,y)=>{for(let hit=boundary.hitTest(x,y);hit;hit=hit.parent)if(hit===iso)return true;return false};
    let target=null,off=null,probes=0,offProbes=0;
    for(let y=Math.max(0,Math.ceil(bounds.y));y<Math.min(screen.height,bounds.y+bounds.height)&&!target&&probes<4096;y+=2)
      for(let x=Math.max(0,Math.ceil(bounds.x));x<Math.min(screen.width,bounds.x+bounds.width)&&!target&&probes<4096;x+=2){
        probes++;const p=css(x,y);if(sameHit(x,y)&&document.elementFromPoint(p.x,p.y)===canvas)target=p;
      }
    for(let y=4;y<screen.height&&!off&&offProbes<4096;y+=32)for(let x=4;x<screen.width&&!off&&offProbes<4096;x+=32){
      offProbes++;
      const p=css(x,y);if(document.elementFromPoint(p.x,p.y)!==canvas)continue;
      let entity=false;for(let hit=boundary.hitTest(x,y);hit;hit=hit.parent)if(hit.data?.data?.base){entity=true;break}
      if(!entity)off=p;
    }
    return {target,off,bounds:[bounds.x,bounds.y,bounds.width,bounds.height],visible:iso.visible,attached,eventMode:iso.eventMode,probes,offProbes};
  })()`)
  try {
    check(!(await evaluate('!!globalThis.__openArcanumExamineSmoke')), 'Examine witness slot is already in use')
    const initial = await waitFor(
      value => value.ready && !value.stopped && value.mapId === MAP_ID && value.frames > 0 && value.pending === 0,
      'Workshop did not reach an idle painted state for Examine',
    )
    let pick: Value = null
    while (Date.now() < deadline && !pick?.target) {
      pick = await points()
      if (!pick?.target) await delay(25)
    }
    check(
      pick?.target && pick.off && (pick.target.x !== pick.off.x || pick.target.y !== pick.off.y),
      'Plain box has no independent exposed Pixi hit and off-object point',
    )
    off = pick.off
    contents.sendInputEvent({ type: 'mouseMove', x: off.x, y: off.y })
    await waitFor(
      value => value.state === null && value.panel === null && value.pending === 0,
      'Native off-object pointer did not clear the initial selection',
    )
    await evaluate(`(() => {
      const c=globalThis.AGate._engine.client,e=[...c.world.entityManager.entities.values()].find(e=>e.sourcePath===${JSON.stringify(BOX_ID)}),s=e.visual.classes.current.sprite;
      if(c.world.entityManager.entities.get(e.id)!==e)throw Error('Plain box is not the canonical allocation');
      globalThis.__openArcanumExamineSmoke={entityId:e.id,world:new WeakRef(c.world),manager:new WeakRef(c.world.entityManager),scene:new WeakRef(c.scene),
        stage:new WeakRef(c.scene.pixi.stage),entity:new WeakRef(e),sprite:new WeakRef(s),texture:new WeakRef(s.iso.texture)};
    })()`)
    const baseline = await read()
    check(
      JSON.stringify(baseline.player.location) === '[4,4]' && baseline.player.inventory.length === 0,
      'Examine slice must run before workshop gameplay',
    )
    report.hit = pick
    report.initial = { frames: initial.frames, nextCommandId: baseline.nextCommandId, player: baseline.player }
    contents.sendInputEvent({ type: 'mouseMove', x: pick.target.x, y: pick.target.y })
    const nativeDetailsReady = (value: Value) => {
      const details = value.state?.details,
        dom = value.panel?.details,
        icon = dom?.icon,
        expected = SELECTED_BOX_ICON
      return (
        details?.status === 'ready' &&
        details.objectType === 'container' &&
        details.statusText === 'Unlocked' &&
        details.health?.current === 80 &&
        details.health.maximum === 100 &&
        details.health.text === '80/100' &&
        details.icon?.index === expected.index &&
        details.icon.assetPath === expected.assetPath &&
        JSON.stringify(details.icon.frame) === JSON.stringify(expected.frame) &&
        details.icon.imageWidth === expected.imageWidth &&
        details.icon.imageHeight === expected.imageHeight &&
        dom?.type === 'container' &&
        dom.status === 'ready' &&
        dom.lock === 'Unlocked' &&
        dom.health === 'HP: 80/100' &&
        !dom.unavailable &&
        icon?.index === String(expected.index) &&
        icon.url?.protocol === 'asset:' &&
        icon.url.host === 'gfx' &&
        icon.url.path === '/2D/SelectedIcons/435/Sprite.png' &&
        icon.url.query === '' &&
        icon.url.fragment === '' &&
        icon.complete &&
        icon.naturalWidth === expected.imageWidth &&
        icon.naturalHeight === expected.imageHeight &&
        icon.frameWidth === expected.frame.width &&
        icon.frameHeight === expected.frame.height &&
        icon.imageWidth === expected.imageWidth &&
        icon.imageHeight === expected.imageHeight &&
        icon.left === -expected.frame.x &&
        icon.top === -expected.frame.y &&
        icon.overflow === 'hidden' &&
        icon.display !== 'none' &&
        icon.visibility === 'visible' &&
        Number(icon.opacity) > 0 &&
        icon.inViewport
      )
    }
    const hovered = await waitFor(
      value =>
        value.state?.status === 'ready' &&
        value.state.targetId === BOX_ID &&
        value.state.supported === true &&
        value.state.defaultAction === 'run' &&
        value.state.text === label &&
        value.panel?.target === BOX_ID &&
        value.panel.status === 'ready' &&
        value.panel.text === label &&
        value.panel.width > 0 &&
        value.panel.height > 0 &&
        value.panel.visibility === 'visible' &&
        value.panel.display !== 'none' &&
        Number(value.panel.opacity) > 0 &&
        value.panel.inViewport &&
        value.pending === 0 &&
        nativeDetailsReady(value),
      'Native Pixi hover did not produce the complete private box status/HP and decoded cropped Interface icon',
    )
    check(hovered.nextCommandId > baseline.nextCommandId, 'Hover did not issue a new owner Examine intention')
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    const painted = await read()
    check(
      painted.frames > hovered.frames && nativeDetailsReady(painted),
      'Native selected-detail pane did not survive genuine rendered frames',
    )
    report.hovered = {
      state: painted.state,
      panel: painted.panel,
      frames: painted.frames,
      nextCommandId: painted.nextCommandId,
    }
    contents.sendInputEvent({ type: 'mouseMove', x: off.x, y: off.y })
    const cleared = await waitFor(
      value => value.state === null && value.panel === null && value.pending === 0,
      'Native off-object pointer left the private Examine panel open',
    )
    check(
      cleared.nextCommandId > painted.nextCommandId,
      'Off-object pointer did not issue the explicit selection clear',
    )
    check(
      JSON.stringify(cleared.player) === JSON.stringify(baseline.player) &&
        JSON.stringify(cleared.doors) === JSON.stringify(baseline.doors) &&
        JSON.stringify(cleared.containers) === JSON.stringify(baseline.containers),
      'Selected-detail hover mutated workshop gameplay',
    )
    check(
      cleared.identity &&
        ['world', 'manager', 'scene', 'stage', 'entity', 'sprite', 'texture'].every(
          key => cleared.identity[key] === true,
        ) &&
        cleared.identity.sourcePath === BOX_ID &&
        cleared.identity.entityCount === baseline.identity.entityCount,
      'Hover replaced or retired the real scene/box/sprite/source texture',
    )
    check(
      JSON.stringify(cleared.identity.health) === JSON.stringify(baseline.identity.health) &&
        cleared.identity.health.points === 100 &&
        cleared.identity.health.adjustment === 0 &&
        cleared.identity.health.damage === 20,
      'Native HP presentation changed the current health fields',
    )
    const snapshots = observerSnapshots?.() ?? []
    check(
      snapshots.length > 0 &&
        snapshots.every(snapshot => {
          const text = JSON.stringify(snapshot)
          return (
            !text.includes(label) &&
            !text.includes('SelectedIcons/') &&
            !/"kind"\s*:\s*"examine"/.test(text) &&
            !/"details"\s*:/.test(text)
          )
        }),
      'Observer snapshots disclosed owner selected text/details/icon paths',
    )
    report.cleared = {
      panel: cleared.panel,
      state: cleared.state,
      frames: cleared.frames,
      identity: cleared.identity,
      player: cleared.player,
    }
    report.privacy = {
      observerSnapshots: snapshots.length,
      ownerTextAbsent: true,
      privateExamineResultAbsent: true,
      selectedDetailsAbsent: true,
      iconPathsAbsent: true,
    }
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.last = last
  } finally {
    if (off) {
      try {
        contents.sendInputEvent({ type: 'mouseMove', x: off.x, y: off.y })
      } catch {}
    }
    await evaluate('delete globalThis.__openArcanumExamineSmoke').catch(() => {})
  }
  report.elapsedMs = Date.now() - started
  return report
}
module.exports = { runExamineWorkshopSlice }
