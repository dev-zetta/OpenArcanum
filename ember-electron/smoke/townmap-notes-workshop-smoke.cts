// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { MAP_ID, TOWNMAP_MARKER_ID, TOWNMAP_MARKER_LABEL } = require('../../examples/inventory-workshop/generate.cts') as {
  MAP_ID: string
  TOWNMAP_MARKER_ID: string
  TOWNMAP_MARKER_LABEL: string
}
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  observerSnapshots(): readonly unknown[]
  watchTownmap(listener: () => void): () => void
}

/** Owned source notes via actual Pixi hover and the visible owner pane. Native
 * pointer actions do not forge hit areas, poses, source fields or note state.
 * Save/load use the real client API and one ordinary isolated manual slot. */
async function runTownmapNotesWorkshopSlice(
  contents: WebContents,
  { timeout = 20000, observerSnapshots, watchTownmap }: Options,
) {
  const started = Date.now(),
    deadline = started + timeout
  const report: Record<string, Value> = {
    ok: false,
    scenario: 'owned-private-townmap-notes',
    targetId: TOWNMAP_MARKER_ID,
    expected: { mapId: 1, text: TOWNMAP_MARKER_LABEL, coords: [80, 60], type: 3, icon: 143 },
    actions: [],
  }
  let last: Value = null,
    off: Value = null,
    privateEvents = 0,
    unwatch: (() => void) | undefined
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
            () => reject(Error('Townmap note witness exceeded its time limit')),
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
      const c=globalThis.AGate?._engine?.client,pane=document.querySelector('[data-townmap-pane]'),r=pane?.getBoundingClientRect(),ps=pane?getComputedStyle(pane):null;
      const refs=globalThis.__openArcanumTownmapNotesSmoke,e=refs&&c?.world?.entityManager?.entities.get(refs.entityId),s=e?.visual?.classes?.current?.sprite;
      const canvas=document.querySelector('[data-townmap-canvas]');
      return {ready:!!c?.ready,stopped:!!c?.stopped,error:c?.runtimeError||c?.scene?.error||null,mapId:c?.map?.id,frames:c?.scene?.frameCount||0,
        nextCommandId:c?.authority?.nextId,pending:c?.authority?.pending?.size,view:c?.townmapState||null,examine:c?.examineState||null,
        checkpoint:c?.checkpointState||null,busy:!!c?.checkpointRequest||!!c?.checkpointPending||!!c?.mapLoading||!!c?.mapActivationPending,
        player:c?.player?{id:c.player.id,location:[c.player.base.location.x,c.player.base.location.y],inventory:c.player.critter.inventory.map(row=>({id:row.id,slot:row.slot}))}:null,
        pane:pane?{width:r.width,height:r.height,display:ps.display,visibility:ps.visibility,onTop:pane.contains(document.elementFromPoint(r.left+20,r.top+20))}:null,
        canvas:canvas?[canvas.offsetWidth,canvas.offsetHeight]:null,
        cells:[...document.querySelectorAll('[data-townmap-cell]')].map(img=>({index:Number(img.dataset.townmapCell),src:img.currentSrc,complete:img.complete,width:img.naturalWidth,height:img.naturalHeight})),
        notes:[...document.querySelectorAll('[data-townmap-note]')].map(node=>{const icon=node.querySelector('[data-townmap-note-icon]'),img=icon?.querySelector('img'),text=node.querySelector('[data-townmap-note-text]'),ir=icon?.getBoundingClientRect(),style=icon?getComputedStyle(icon):null;
          let url=null;try{const u=new URL(img?.currentSrc||img?.src);url={protocol:u.protocol,host:u.hostname.toLowerCase(),path:u.pathname,query:u.search,hash:u.hash}}catch{}
          return {id:Number(node.dataset.townmapNote),type:Number(node.dataset.townmapNoteType),text:text?.textContent,escaped:!text?.querySelector('marker'),
            left:parseFloat(node.style.left),top:parseFloat(node.style.top),icon:Number(icon?.dataset.townmapNoteIcon),url,complete:!!img?.complete,
            natural:[img?.naturalWidth||0,img?.naturalHeight||0],frame:[ir?.width||0,ir?.height||0],image:[parseFloat(img?.style.width||'NaN'),parseFloat(img?.style.height||'NaN')],
            source:[-parseFloat(img?.style.left||'NaN'),-parseFloat(img?.style.top||'NaN')],overflow:style?.overflow,
            visible:!!ir&&ir.width>0&&ir.height>0&&style.display!=='none'&&style.visibility==='visible'&&ir.left>=r.left&&ir.top>=r.top&&ir.right<=r.right&&ir.bottom<=r.bottom};}),
        identity:refs?{world:refs.world.deref()===c.world,manager:refs.manager.deref()===c.world.entityManager,scene:refs.scene.deref()===c.scene,
          stage:refs.stage.deref()===c.scene?.pixi?.stage,entity:refs.entity.deref()===e,sprite:refs.sprite.deref()===s,texture:refs.texture.deref()===s?.iso?.texture,
          sourcePath:e?.sourcePath,location:e?[e.base.location.x,e.base.location.y]:null,flags:e?[...e.scenery.flags].sort():null,
          health:e?{points:e.base.health.points,adjustment:e.base.health.adjustment,damage:e.base.health.damage}:null,entityCount:c.world.entityManager.entities.size}:null};
    })()`)
    return last
  }
  async function waitFor(predicate: (value: Value) => boolean, message: string) {
    while (Date.now() < deadline) {
      const value = await read()
      check(!value.error, value.error || 'Townmap note renderer fault')
      if (predicate(value)) return value
      await delay(25)
    }
    throw Error(message)
  }
  async function button(action: string) {
    let point: Value = null
    while (Date.now() < deadline && !point) {
      point =
        await evaluate(`(() => {const b=document.querySelector('[data-action="${action}"]');if(!b||b.disabled)return null;
        const r=b.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);return r.width&&r.height&&document.elementFromPoint(x,y)===b?{x,y}:null})()`)
      if (!point) await delay(25)
    }
    check(point, `Native ${action} button is unavailable`)
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    report.actions.push({ action, method: 'native-button', point })
  }
  const points = () =>
    evaluate(`(() => {
    const c=globalThis.AGate?._engine?.client,e=c?.ready&&[...c.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(TOWNMAP_MARKER_ID)}),iso=e?.visual?.classes?.current?.sprite?.iso;
    const canvas=document.querySelector('#render2d'),r=canvas?.getBoundingClientRect(),screen=c?.scene?.pixi?.screen;
    if(!iso?.visible||!iso.parent||!r?.width||!r.height||!screen?.width||!screen.height)return null;
    const boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage),b=iso.getBounds();
    if(![b.x,b.y,b.width,b.height].every(Number.isFinite))return null;
    const css=(x,y)=>({x:Math.round(r.left+x*r.width/screen.width),y:Math.round(r.top+y*r.height/screen.height)});
    let target=null,off=null,probes=0,offProbes=0;
    for(let y=Math.max(0,Math.ceil(b.y));y<Math.min(screen.height,b.y+b.height)&&!target&&probes<4096;y+=2)
      for(let x=Math.max(0,Math.ceil(b.x));x<Math.min(screen.width,b.x+b.width)&&!target&&probes<4096;x+=2){probes++;const p=css(x,y);
        if(document.elementFromPoint(p.x,p.y)!==canvas)continue;for(let h=boundary.hitTest(x,y);h;h=h.parent)if(h===iso){target=p;break}}
    for(let y=4;y<screen.height&&!off&&offProbes<4096;y+=32)for(let x=4;x<screen.width&&!off&&offProbes<4096;x+=32){offProbes++;const p=css(x,y);
      if(document.elementFromPoint(p.x,p.y)!==canvas)continue;let object=false;for(let h=boundary.hitTest(x,y);h;h=h.parent)if(h.data?.data?.base){object=true;break}if(!object)off=p}
    return {target,off,bounds:[b.x,b.y,b.width,b.height],probes,offProbes};
  })()`)
  async function hover() {
    let pick: Value = null
    while (Date.now() < deadline && !pick?.target) {
      pick = await points()
      if (!pick?.target) await delay(25)
    }
    check(pick?.target && pick.off, 'Source note marker has no genuine exposed Pixi hit')
    off = pick.off
    contents.sendInputEvent({ type: 'mouseMove', ...off })
    await waitFor(
      value => value.examine === null && value.pending === 0,
      'Native off-object point did not clear Examine',
    )
    const before = await read()
    contents.sendInputEvent({ type: 'mouseMove', ...pick.target })
    const selected = await waitFor(
      value =>
        value.nextCommandId > before.nextCommandId &&
        value.pending === 0 &&
        value.examine?.targetId === TOWNMAP_MARKER_ID &&
        value.examine.status === 'ready' &&
        value.examine.defaultAction === 'run' &&
        value.examine.text === TOWNMAP_MARKER_LABEL &&
        value.examine.details?.status === 'ready',
      'Native source marker hover did not complete its actual selected-detail/marker path',
    )
    report.actions.push({
      action: 'hover-source-marker',
      method: 'native-mouse-move',
      pick,
      commandId: selected.nextCommandId,
    })
    contents.sendInputEvent({ type: 'mouseMove', ...off })
    await waitFor(
      value => value.examine === null && value.pending === 0,
      'Native marker off-pointer did not clear Examine',
    )
  }
  function noteReady(value: Value): boolean {
    const selected = value.view?.view?.selected,
      note = selected?.notes?.[0],
      dom = value.notes?.[0]
    return (
      value.view?.status === 'ready' &&
      selected?.id === 1 &&
      selected.notes.length === 1 &&
      note?.type === 3 &&
      note.text === TOWNMAP_MARKER_LABEL &&
      JSON.stringify(note.coords) === '[80,60]' &&
      note.icon?.index === 143 &&
      note.icon.assetPath === 'asset://Gfx/2D/TownmapNoteIcons/143/Sprite.png' &&
      note.icon.imageWidth === 32 &&
      note.icon.imageHeight === 32 &&
      JSON.stringify(note.icon.frame) === '{"x":0,"y":0,"width":32,"height":32}' &&
      value.notes.length === 1 &&
      dom?.id === note.id &&
      dom.type === 3 &&
      dom.text === TOWNMAP_MARKER_LABEL &&
      dom.escaped &&
      dom.left === 80 &&
      dom.top === 60 &&
      dom.icon === 143 &&
      dom.url?.protocol === 'asset:' &&
      dom.url.host === 'gfx' &&
      dom.url.path === '/2D/TownmapNoteIcons/143/Sprite.png' &&
      !dom.url.query &&
      !dom.url.hash &&
      dom.complete &&
      dom.visible &&
      dom.overflow === 'hidden' &&
      JSON.stringify(dom.natural) === '[32,32]' &&
      JSON.stringify(dom.frame) === '[32,32]' &&
      JSON.stringify(dom.image) === '[32,32]' &&
      JSON.stringify(dom.source) === '[0,0]'
    )
  }
  try {
    check(
      !(await evaluate('!!globalThis.__openArcanumTownmapNotesSmoke')),
      'Townmap note witness slot is already occupied',
    )
    unwatch = watchTownmap(() => {
      privateEvents++
    })
    const idle = await waitFor(
      value =>
        value.ready &&
        !value.stopped &&
        value.mapId === MAP_ID &&
        value.frames > 0 &&
        value.pending === 0 &&
        !value.busy,
      'Workshop is not ready for the source note witness',
    )
    check(
      JSON.stringify(idle.player.location) === '[4,4]' && idle.player.inventory.length === 0,
      'Note witness must precede ordinary workshop gameplay',
    )
    report.frameProbe = await evaluate(
      'new Promise(resolve=>{const times=[];function f(t){times.push(t);if(times.length===3)resolve(times);else requestAnimationFrame(f)}requestAnimationFrame(f)})',
    )
    await evaluate(`(() => {const c=globalThis.AGate._engine.client,e=[...c.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(TOWNMAP_MARKER_ID)}),s=e?.visual?.classes?.current?.sprite;
      if(!e||c.world.entityManager.entities.get(e.id)!==e||!s)throw Error('Owned marker is not the genuine rendered allocation');
      globalThis.__openArcanumTownmapNotesSmoke={entityId:e.id,world:new WeakRef(c.world),manager:new WeakRef(c.world.entityManager),scene:new WeakRef(c.scene),stage:new WeakRef(c.scene.pixi.stage),
        entity:new WeakRef(e),sprite:new WeakRef(s),texture:new WeakRef(s.iso.texture)};})()`)
    await button('open-townmap')
    const initial = await waitFor(
      value =>
        value.view?.status === 'ready' &&
        value.view.view?.selected?.id === 1 &&
        value.pane?.onTop &&
        value.view.view.selected.notes.length === 0 &&
        value.notes.length === 0 &&
        value.cells.length > 0 &&
        value.cells.every((row: Value) => row.complete && row.width === 50 && row.height === 50),
      'Initial owned townmap was not visible and free of notes',
    )
    check(JSON.stringify(initial.canvas) === '[200,100]', 'Owned note fixture canvas dimensions differ')
    report.initial = {
      player: initial.player,
      selected: initial.view.view.selected,
      frames: initial.frames,
      identity: initial.identity,
    }
    report.actions.push({ action: 'save-baseline', method: 'client-api' })
    report.save = await evaluate('globalThis.AGate._engine.client.saveCheckpoint()')
    await button('close-townmap')
    await waitFor(value => !value.pane && value.pending === 0, 'Initial Townmap did not close')
    await hover()
    await button('open-townmap')
    const inserted = await waitFor(noteReady, 'Source note did not render its exact icon/text/coordinates')
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    const painted = await read()
    check(
      painted.frames > inserted.frames && noteReady(painted),
      'Visible source note did not survive actual painted frames',
    )
    report.inserted = { selected: painted.view.view.selected, notes: painted.notes, frames: painted.frames }
    await button('close-townmap')
    await waitFor(value => !value.pane && value.pending === 0, 'Townmap did not close for duplicate hover')
    await hover()
    await button('open-townmap')
    const duplicate = await waitFor(noteReady, 'Repeated hover did not leave exactly one source note')
    check(
      JSON.stringify(duplicate.view.view.selected.notes) === JSON.stringify(painted.view.view.selected.notes),
      'Repeated hover changed the existing note ID/order/payload',
    )
    report.duplicate = { selected: duplicate.view.view.selected, notes: duplicate.notes }
    report.actions.push({ action: 'load-baseline-with-pane-and-inflight-read', method: 'client-api' })
    report.load =
      await evaluate(`(async()=>{const c=globalThis.AGate._engine.client,old=c.refreshTownmap(),expired=old.then(()=>({rejected:false}),error=>({rejected:true,code:error?.code||null}));
      const loading=c.loadCheckpoint(),immediate={viewCleared:c.townmapState?.view===null,status:c.checkpointState?.status};
      const completed=await loading;return{immediate,completed,old:await expired}})()`)
    check(
      report.load.immediate.viewCleared &&
        report.load.immediate.status === 'pending' &&
        report.load.old.rejected &&
        report.load.old.code === 'TOWNMAP_SUPERSEDED',
      'Real load admission did not expire the prior townmap read and private notes',
    )
    const restored = await waitFor(
      value =>
        !value.busy &&
        value.pane?.onTop &&
        value.view?.status === 'ready' &&
        value.view.view?.selected?.id === 1 &&
        value.view.view.selected.notes.length === 0 &&
        value.notes.length === 0 &&
        value.pending === 0,
      'Baseline load did not clear recorded notes in the open pane',
    )
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    const settled = await read()
    check(
      settled.frames > restored.frames && settled.view.view.selected.notes.length === 0 && settled.notes.length === 0,
      'Pre-load notes revived after genuine frames',
    )
    check(
      JSON.stringify(settled.view.view.selected.cells) === JSON.stringify(initial.view.view.selected.cells),
      'Note rewind changed baseline discovery',
    )
    check(
      JSON.stringify(settled.player) === JSON.stringify(initial.player),
      'Note witness changed the baseline player/ownership',
    )
    check(
      settled.identity &&
        ['world', 'manager', 'scene', 'stage', 'entity', 'sprite', 'texture'].every(
          key => settled.identity[key] === true,
        ) &&
        settled.identity.sourcePath === TOWNMAP_MARKER_ID &&
        settled.identity.entityCount === initial.identity.entityCount &&
        JSON.stringify(settled.identity.location) === JSON.stringify(initial.identity.location) &&
        JSON.stringify(settled.identity.flags) === JSON.stringify(initial.identity.flags) &&
        JSON.stringify(settled.identity.health) === JSON.stringify(initial.identity.health),
      'Note operations replaced or mutated the real marker allocation/artwork/source fields',
    )
    const snapshots = observerSnapshots()
    check(
      snapshots.length > 0 &&
        snapshots.every(snapshot => {
          const text = JSON.stringify(snapshot)
          return (
            !text.includes(TOWNMAP_MARKER_LABEL) &&
            !text.includes('TownmapNoteIcons/') &&
            !/"(?:notes|knownMaps|currentCell)"\s*:/.test(text) &&
            !/"kind"\s*:\s*"townmap"/.test(text)
          )
        }),
      'Observer snapshots disclosed private note text/state/art paths',
    )
    check(privateEvents === 0, 'Observer received an owner townmap invalidation')
    report.restored = {
      selected: settled.view.view.selected,
      notes: settled.notes,
      player: settled.player,
      frames: settled.frames,
      identity: settled.identity,
    }
    report.privacy = {
      observerSnapshots: snapshots.length,
      ownerTownmapEvents: privateEvents,
      noteTextAbsent: true,
      noteRowsAbsent: true,
      noteAssetPathsAbsent: true,
    }
    await button('close-townmap')
    await waitFor(
      value => !value.pane && value.view?.open === false && value.pending === 0,
      'Note witness left the Townmap pane open',
    )
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.last = last
  } finally {
    unwatch?.()
    if (off) {
      try {
        contents.sendInputEvent({ type: 'mouseMove', ...off })
      } catch {}
    }
    await evaluate('delete globalThis.__openArcanumTownmapNotesSmoke').catch(() => {})
  }
  report.elapsedMs = Date.now() - started
  return report
}
module.exports = { runTownmapNotesWorkshopSlice }
