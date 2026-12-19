// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
;('use strict')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
  screenshotPath?: string
  roofAcceptance?: boolean
}
const LOWER = 'Bates Mansion Lev 1',
  UPPER = 'Bates Mansion Lev 2'

/** Private retail-content acceptance. All gameplay changes are ordinary client
 * intentions. The sole diagnostic override temporarily disables one sprite's
 * presentation filter while extracting the same retained stage synchronously. */
async function runWallOcclusionSmoke(
  contents: WebContents,
  {
    timeout = 239000,
    testInput = false,
    moduleId,
    checkpointPath,
    screenshotPath,
    roofAcceptance = false,
  }: Options = {},
) {
  const started = Date.now(),
    report: Record<string, any> = {
      ok: false,
      scenario: 'original-bates-wall-occlusion',
      inputs: [],
      captures: [],
      captureChecks: [],
      scope:
        'Private Bates scene: ordinary PC movement, original stair Use and checkpoint restore; source-backed wall selection and ordinary constant-alpha GPU presentation. Native queue timing, complete roof rendering, software blitter and Wine pixel parity remain outside this check.',
    }
  let last: Value
  if (roofAcceptance) {
    report.scenario = 'original-bates-roof-and-wall-occlusion'
    report.roofCaptures = []
    report.roofCaptureChecks = []
    report.scope =
      'Private Bates ordinary movement, stairs and checkpoint restore; source-backed roof FILL/FADE state and retained ART, plus paired visible wall captures. Roof pixel pairs are recorded only where ordinary reachable gameplay exposes faded roof art. Owned WebGL fixtures separately verify edge alpha. Native queue chronology, other video modes and Wine/D3D pixel parity remain outside this check.'
  }
  const check = (condition: unknown, message: string): void => {
    if (!condition) throw new Error(message)
  }
  async function evaluate(source: string): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Wall scene witness timed out')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  async function read() {
    last = await evaluate(`(()=>{
      const c=globalThis.AGate?._engine?.client,g=c?.ready?c.getDevelopmentState():null,m=c?.world?.entityManager,s=c?.scene;
      const attached=iso=>{for(let n=iso;n;n=n.parent)if(n===s?.pixi.stage)return true;return false};
      const flags=f=>f?[...f].sort():[];
      const walls=m?[...m.entities.values()].filter(e=>e.base?.type==='Wall'):[];
      if(walls.length>4096)throw Error('Wall scene inventory exceeds bounded witness');
      const describe=e=>{const p=e.visual?.classes.current?.sprite,i=p?.iso,t=i?.texture;return {
        id:e.id,sourcePath:e.sourcePath,mapId:e.map?.id,location:[e.base.location.x,e.base.location.y],
        sourceBaseFlags:flags(e.base.flags),sourceWallFlags:flags(e.wall?.flags),sourceRenderFlags:flags(e.visual?.render?.flags),
        path:p?.path,frame:p?.frame,palette:p?.variant,depth:i?.zIndex,logicalPosition:i?[i.x,i.y]:null,
        texture:t?{width:t.orig.width,height:t.orig.height,frame:[t.frame.x,t.frame.y,t.frame.width,t.frame.height],source:[t.source.width,t.source.height]}:null,
        attached:attached(i),visible:!!i?.visible,renderable:!!i?.renderable,loading:!!p?.loading,plan:p?.wallOcclusionPresentation||null};};
      const refs=globalThis.__openArcanumWallWitness;
      const retained=refs?{player:refs.player.deref()===c.player,world:refs.world.deref()===c.world,manager:refs.manager.deref()===m,
        walls:refs.walls.map(r=>{const e=m.entities.get(r.id),p=e?.visual?.classes.current?.sprite;return {id:r.id,entity:r.entity.deref()===e,base:r.base.deref()===e?.base,
          wall:r.wall===null?e?.wall===undefined:r.wall.deref()===e?.wall,sprite:r.sprite.deref()===p,texture:r.texture.deref()===p?.iso.texture,textureSource:r.textureSource.deref()===p?.iso.texture?.source,
          sourceUnchanged:JSON.stringify([flags(e?.base?.flags),flags(e?.wall?.flags),flags(e?.visual?.render?.flags)])===r.source,
          depthUnchanged:p?.iso.zIndex===r.depth,positionUnchanged:!!p&&JSON.stringify([p.iso.x,p.iso.y])===r.position};})}:null;
      return {error:document.querySelector('[role=alert]')?.textContent||g?.error||null,game:g,
        session:{pid:g?.authority?.serverPid,socketId:c?.authority?.socket?.id,connected:!!c?.authority?.socket?.connected},
        checkpoint:c?.checkpointState||null,busy:!!document.querySelector('[data-map-loading]')||document.querySelector('[data-checkpoint-panel]')?.getAttribute('aria-busy')==='true',
        wall:s?.wallOcclusion?.snapshot()||null,walls:walls.map(describe),retained,
        roofs:s?.roofLayer?{cells:s.roofLayer.cells.size,hidden:s.roofLayer.hidden.size,wallFades:[...Reflect.get(s.roofLayer,'wallOcclusionFades')].sort(),
          ...(${roofAcceptance} ? {native:s.roofLayer.snapshot(),
            records:[...s.roofLayer.cells].map(([key,c])=>({key,source:JSON.stringify([c.roof.rawId,c.roof.fill,c.roof.fade,c.roof.piece,c.roof.resource]),
              visible:c.sprite.iso.visible,plan:c.sprite.roofOcclusionPresentation})),
            retained:(globalThis.__openArcanumRoofWitness||[]).map(r=>{const cell=r.layer.deref()?.cells.get(r.key),p=cell?.sprite;return {key:r.key,
              cell:r.cell.deref()===cell,sprite:r.sprite.deref()===p,texture:r.texture.deref()===p?.iso.texture,textureSource:r.textureSource.deref()===p?.iso.texture?.source,
              source:!!cell&&r.source===JSON.stringify([cell.roof.rawId,cell.roof.fill,cell.roof.fade,cell.roof.piece,cell.roof.resource]),
              position:!!p&&r.position===JSON.stringify([p.iso.x,p.iso.y]),depth:p?.iso.zIndex===r.depth}})} : {})}:null,
        targets:(c?.authorityState?.scriptTargets||[]).map(row=>({...row,art:(()=>{const e=[...m.entities.values()].find(e=>e.sourcePath===row.id);return e?describe(e):null})()}))};
    })()`)
    return last
  }
  const ready = (s: Value) =>
    s.game?.ready &&
    s.game.frameCount > 2 &&
    s.game.travel?.status === 'ready' &&
    !s.game.player.moving &&
    !s.busy &&
    s.walls
      .filter(w => w.mapId === s.game.map.id && w.attached)
      .every(w => !w.loading && w.texture?.width > 0 && w.texture?.height > 0)
  async function waitFor(predicate: (s: Value) => boolean, message: string, maximum = 60000) {
    console.log(`OPENARCANUM_WALL_STEP ${message}`)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const s = await read()
      check(!s.error, s.error)
      if (predicate(s)) return s
      await delay(25)
    }
    throw new Error(message)
  }
  async function settle(completed: Value) {
    const mapId = completed.game.map.id,
      location = JSON.stringify(completed.game.player.location),
      frame = completed.game.frameCount
    // Command completion may precede the newly activated map's first scene
    // update. Wait for presentation updates without issuing a gameplay command.
    return waitFor(
      s =>
        ready(s) &&
        s.game.map.id === mapId &&
        JSON.stringify(s.game.player.location) === location &&
        s.game.frameCount >= frame + 2,
      'Completed Bates command did not settle two scene updates',
      10000,
    )
  }
  function continuity(s: Value) {
    check(
      s.session.connected &&
        s.session.pid === report.initial.session.pid &&
        s.session.socketId === report.initial.session.socketId,
      'Wall scene authority restarted or reconnected',
    )
    check(
      s.retained?.player && s.retained.world && s.retained.manager && s.retained.walls.length > 0,
      'Wall scene replaced the retained PC, world or Manager',
    )
    check(
      s.retained.walls.every(
        r =>
          r.entity &&
          r.base &&
          r.wall &&
          r.sprite &&
          r.texture &&
          r.textureSource &&
          r.sourceUnchanged &&
          r.depthUnchanged &&
          r.positionUnchanged,
      ),
      'Travel changed a retained wall allocation, source flags, depth, placement or shared ART texture',
    )
    check(
      s.wall &&
        !s.wall.disposed &&
        !s.wall.error &&
        s.wall.identity === report.initial.wall.identity &&
        s.wall.mapId === s.game.map.id,
      'Wall occlusion lost its current canonical map/profile',
    )
    if (roofAcceptance) {
      check(
        s.roofs?.native?.identity && !s.roofs.native.error && s.roofs.native.mapId === s.game.map.id,
        'Roof profile lost its current map or faulted',
      )
      check(
        s.roofs.retained.length === 72 &&
          s.roofs.retained.every(
            r => r.cell && r.sprite && r.texture && r.textureSource && r.source && r.position && r.depth,
          ),
        'Travel changed a retained roof allocation, source record, placement or shared texture',
      )
      check(
        s.roofs.records.every(r => !!r.plan && r.plan.supported && r.visible === !r.plan.fill),
        'Roof FILL is not reflected by actual sprite visibility',
      )
    }
  }
  async function button(action: string) {
    let point: Value,
      previous: string | undefined,
      stableAt = 0
    const end = Math.min(started + timeout, Date.now() + 5000)
    do {
      point =
        await evaluate(`(async()=>{const b=document.querySelector('[data-action=${JSON.stringify(action)}]');if(!b||b.disabled)return null;
        b.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);if(!b.isConnected||b.disabled)return null;
        const r=b.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return r.width&&r.height&&document.elementFromPoint(x,y)===b?{x,y}:null})()`)
      const identity = point ? JSON.stringify(point) : undefined
      if (!identity || identity !== previous) {
        previous = identity
        stableAt = Date.now()
      }
      if (point && Date.now() - stableAt >= 80) break
      await delay(10)
    } while (Date.now() < end)
    check(point && Date.now() - stableAt >= 80, `Unavailable or unsettled ${action} control`)
    if (testInput) {
      contents.sendInputEvent({ type: 'mouseMove', ...point })
      contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
      contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    } else await evaluate(`document.querySelector('[data-action=${JSON.stringify(action)}]').click()`)
    report.inputs.push({ action, kind: testInput ? 'native-button' : 'ui-button' })
  }
  async function capture(label: string) {
    if (roofAcceptance) await captureRoof(label)
    const pair = await evaluate(`(()=>{
      const c=globalThis.AGate._engine.client,m=c.world.entityManager,scene=c.scene,renderer=scene.pixi.renderer,stage=scene.pixi.stage;
      const snapshot=scene.wallOcclusion.snapshot(),screen=renderer.screen;
      const candidates=snapshot.walls.filter(row=>row.sideFlags).map(row=>({row,e:m.entities.get(row.id)})).filter(v=>v.e?.map===c.map)
        .map(v=>({...v,p:v.e.visual?.classes.current?.sprite})).filter(v=>v.p?.wallOcclusionPresentation?.supported&&!v.p.loading&&v.p.iso.visible&&v.p.iso.renderable&&v.p.iso.parent);
      for(const {row,e,p} of candidates){
        const iso=p.iso,b=iso.getBounds(),left=Math.max(screen.x,Math.floor(b.x)),top=Math.max(screen.y,Math.floor(b.y)),right=Math.min(screen.x+screen.width,Math.ceil(b.x+b.width)),bottom=Math.min(screen.y+screen.height,Math.ceil(b.y+b.height));
        if(right-left<8||bottom-top<8||right-left>1024||bottom-top>1024)continue;
        const frame=b.rectangle.clone();frame.x=left;frame.y=top;frame.width=right-left;frame.height=bottom-top;
        const texture=iso.texture,textureSource=texture.source,position=[iso.x,iso.y],depth=iso.zIndex;
        let faded,baseline,fadedPng,baselinePng;
        try{
          faded=renderer.extract.pixels({target:stage,frame,resolution:1});
          fadedPng=renderer.extract.canvas({target:stage,frame,resolution:1}).toDataURL('image/png');
          p.setWallOcclusion(null);
          baseline=renderer.extract.pixels({target:stage,frame,resolution:1});
          baselinePng=renderer.extract.canvas({target:stage,frame,resolution:1}).toDataURL('image/png');
        }finally{p.setWallOcclusion(row.sideFlags);renderer.render({container:stage})}
        if(faded.width!==baseline.width||faded.height!==baseline.height)throw Error('Paired stage extraction dimensions changed');
        let changedPixels=0,absoluteDifference=0,hashA=2166136261,hashB=2166136261;
        for(let i=0;i<faded.pixels.length;i+=4){let changed=false;for(let j=0;j<4;j++){const a=faded.pixels[i+j],b=baseline.pixels[i+j];changed ||= a!==b;absoluteDifference+=Math.abs(a-b);hashA=Math.imul(hashA^a,16777619);hashB=Math.imul(hashB^b,16777619)}if(changed)changedPixels++}
        if(!changedPixels)continue;
        const refs=globalThis.__openArcanumWallWitness;
        if(!refs.walls.some(r=>r.id===e.id)){const flags=f=>f?[...f].sort():[];refs.walls.push({id:e.id,entity:new WeakRef(e),base:new WeakRef(e.base),wall:e.wall===undefined?null:new WeakRef(e.wall),
          sprite:new WeakRef(p),texture:new WeakRef(texture),textureSource:new WeakRef(textureSource),source:JSON.stringify([flags(e.base.flags),flags(e.wall?.flags),flags(e.visual?.render?.flags)]),
          depth,position:JSON.stringify(position)})}
        return {id:row.id,sourcePath:e.sourcePath,mapId:c.map.id,location:[c.player.base.location.x,c.player.base.location.y],sideFlags:row.sideFlags,plan:p.wallOcclusionPresentation,
          width:faded.width,height:faded.height,bounds:[left,top,right-left,bottom-top],changedPixels,absoluteDifference,fadedHash:(hashA>>>0).toString(16),baselineHash:(hashB>>>0).toString(16),
          sameTexture:iso.texture===texture&&texture.source===textureSource,sameDepth:iso.zIndex===depth,samePosition:JSON.stringify([iso.x,iso.y])===JSON.stringify(position),
          restored:!!p.wallOcclusionPresentation?.supported,fadedPng,baselinePng};
      }
      return {missing:true,candidates:candidates.length,activeWalls:snapshot.walls.length,error:snapshot.error};
    })()`)
    if (pair.missing) {
      report.captureChecks.push({ label, ...pair })
      return pair
    }
    check(
      pair.changedPixels > 0 &&
        pair.absoluteDifference > 0 &&
        pair.sameTexture &&
        pair.sameDepth &&
        pair.samePosition &&
        pair.restored,
      'Actual stage has no isolated visible wall-fade effect',
    )
    if (screenshotPath) {
      const filename = path.resolve(screenshotPath),
        stem = filename.replace(/\.png$/i, '')
      fs.mkdirSync(path.dirname(filename), { recursive: true })
      for (const [kind, data] of [
        ['faded', pair.fadedPng],
        ['baseline', pair.baselinePng],
      ] as const) {
        check(
          typeof data === 'string' && data.startsWith('data:image/png;base64,') && data.length < 12 * 1024 * 1024,
          'Paired wall PNG exceeded its bound',
        )
        const output = `${stem}-${label}-${kind}.png`
        fs.writeFileSync(output, Buffer.from(data.slice('data:image/png;base64,'.length), 'base64'))
        pair[`${kind}Path`] = output
      }
    }
    delete pair.fadedPng
    delete pair.baselinePng
    report.captureChecks.push({ label, missing: false, id: pair.id, changedPixels: pair.changedPixels })
    report.captures.push({ label, ...pair })
    return pair
  }
  async function captureRoof(label: string) {
    const pair = await evaluate(`(()=>{
      const c=globalThis.AGate._engine.client,s=c.scene,r=s.pixi.renderer,stage=s.pixi.stage,screen=r.screen;
      const candidates=[...s.roofLayer.cells.values()].filter(cell=>{const p=cell.sprite;return p.roofOcclusionPresentation?.supported&&p.roofOcclusionPresentation.fade&&!p.roofOcclusionPresentation.fill&&p.iso.visible&&p.iso.renderable&&p.iso.parent});
      for(const cell of candidates){const p=cell.sprite,i=p.iso,plan=p.roofOcclusionPresentation,b=i.getBounds();
        const left=Math.max(screen.x,Math.floor(b.x)),top=Math.max(screen.y,Math.floor(b.y)),right=Math.min(screen.x+screen.width,Math.ceil(b.x+b.width)),bottom=Math.min(screen.y+screen.height,Math.ceil(b.y+b.height));
        if(right-left<8||bottom-top<8||right-left>1024||bottom-top>1024)continue;
        const frame=b.rectangle.clone();frame.x=left;frame.y=top;frame.width=right-left;frame.height=bottom-top;
        const texture=i.texture,source=texture.source,pose=JSON.stringify([i.x,i.y,i.zIndex]);let faded,baseline,fadedPng,baselinePng;
        try{faded=r.extract.pixels({target:stage,frame,resolution:1});fadedPng=r.extract.canvas({target:stage,frame,resolution:1}).toDataURL('image/png');
          p.setRoofOcclusion(null);baseline=r.extract.pixels({target:stage,frame,resolution:1});baselinePng=r.extract.canvas({target:stage,frame,resolution:1}).toDataURL('image/png');
        }finally{p.setRoofOcclusion(plan);r.render({container:stage})}
        if(faded.width!==baseline.width||faded.height!==baseline.height)throw Error('Roof paired extraction dimensions changed');
        let changedPixels=0,absoluteDifference=0;for(let n=0;n<faded.pixels.length;n+=4){let changed=false;for(let ch=0;ch<4;ch++){const a=faded.pixels[n+ch],b=baseline.pixels[n+ch];changed ||= a!==b;absoluteDifference+=Math.abs(a-b)}if(changed)changedPixels++}
        if(!changedPixels)continue;
        return {cell:[cell.x,cell.y],mapId:c.map.id,location:[c.player.base.location.x,c.player.base.location.y],plan,width:faded.width,height:faded.height,
          changedPixels,absoluteDifference,sameTexture:i.texture===texture&&texture.source===source,samePose:JSON.stringify([i.x,i.y,i.zIndex])===pose,
          restored:!!p.roofOcclusionPresentation?.supported,fadedPng,baselinePng};
      }return {missing:true,candidates:candidates.length};
    })()`)
    if (pair.missing) {
      report.roofCaptureChecks.push({ label, ...pair })
      return
    }
    check(
      pair.changedPixels > 0 && pair.sameTexture && pair.samePose && pair.restored,
      'Roof presentation pair changed source geometry or failed to restore',
    )
    if (screenshotPath)
      for (const kind of ['faded', 'baseline']) {
        const data = pair[`${kind}Png`]
        check(
          typeof data === 'string' && data.startsWith('data:image/png;base64,') && data.length < 12 * 1024 * 1024,
          'Roof PNG exceeds capture bound',
        )
        const filename = path.resolve(screenshotPath).replace(/\.png$/i, '') + `-roof-${label}-${kind}.png`
        fs.mkdirSync(path.dirname(filename), { recursive: true })
        fs.writeFileSync(filename, Buffer.from(data.slice('data:image/png;base64,'.length), 'base64'))
        pair[`${kind}Path`] = filename
      }
    delete pair.fadedPng
    delete pair.baselinePng
    report.roofCaptureChecks.push({ label, missing: false, changedPixels: pair.changedPixels })
    report.roofCaptures.push({ label, ...pair })
  }
  async function travel(mapId: string, destination: readonly number[]) {
    const before = await read(),
      x = mapId === LOWER ? 92 : 97
    const target = before.targets.find(
      r => r.location[0] === x && r.location[1] === 101 && /stair/i.test(r.art?.path || ''),
    )
    check(target?.art?.attached && target.art.texture?.width > 0, 'Recovered original stair is absent or not rendered')
    report.inputs.push({ action: 'use-original-stair', kind: 'client-intention', id: target.id })
    await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(target.id)})`)
    const completed = await waitFor(
      s =>
        ready(s) &&
        s.game.map.id === mapId &&
        s.game.travel.mapEpoch > before.game.travel.mapEpoch &&
        s.game.authority.actor.lastCommand?.status === 'completed',
      `Original stair did not reach ${mapId}`,
    )
    const s = await settle(completed)
    check(
      JSON.stringify(s.game.player.location) === JSON.stringify(destination),
      'Original stair changed its destination tile',
    )
    continuity(s)
    return s
  }
  async function checkpoint(action: 'save' | 'load') {
    const before = await read()
    await button(action === 'save' ? 'save-checkpoint' : 'load-checkpoint')
    const completed = await waitFor(
      s =>
        ready(s) &&
        s.checkpoint?.status === 'completed' &&
        s.game.authority.actor.lastCommand?.type === action &&
        s.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0),
      `Wall scene checkpoint ${action} did not settle`,
    )
    const s = await settle(completed)
    continuity(s)
    return s
  }
  async function exploreRoofEdge() {
    const plan = await evaluate(`(()=>{
      const c=globalThis.AGate._engine.client,l=c.player.base.location,C=l.constructor,layer=c.scene.roofLayer,candidates=[];
      for(const cell of layer.cells.values())for(let y=0;y<4;y++)for(let x=0;x<4;x++){
        const target=[cell.x*4+x,cell.y*4+y];
        if(layer.constructor.covers(cell.roof.piece,...target)||!c.map.getTile(...target)||c.map.isTileBlocked(new C(target)))continue;
        candidates.push({target,distance:Math.abs(target[0]-l.x)+Math.abs(target[1]-l.y)});
      }
      candidates.sort((a,b)=>a.distance-b.distance||a.target[0]-b.target[0]||a.target[1]-b.target[1]);
      let tested=0;for(const row of candidates.slice(0,64)){tested++;const path=c.map.pathFind.findPath(new C([l.x,l.y]),new C(row.target));
        if(path.length>1&&path.length<=96)return {from:[l.x,l.y],to:row.target,pathTiles:path.length,candidates:candidates.length,tested};}
      return {from:[l.x,l.y],to:null,candidates:candidates.length,tested};
    })()`)
    report.roofEdgeTraversal = plan
    if (!plan.to) return
    async function move(target: readonly number[], label: string) {
      report.inputs.push({ action: 'move', kind: 'client-intention', roofWitness: label, to: target })
      await evaluate(`globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(target)})`)
      const done = await waitFor(
        s =>
          ready(s) &&
          JSON.stringify(s.game.player.location) === JSON.stringify(target) &&
          s.game.authority.actor.lastCommand?.status === 'completed',
        'Roof edge walk did not settle',
      )
      const settled = await settle(done)
      continuity(settled)
      return settled
    }
    report.roofEdge = await move(plan.to, 'edge')
    await capture('roof-edge')
    report.roofInterior = await move(plan.from, 'interior')
    await capture('roof-interior')
  }
  try {
    check(
      !moduleId && !!checkpointPath,
      'Wall acceptance requires private default Bates content and an isolated save slot',
    )
    await button('start-game')
    report.initial = await waitFor(
      s => ready(s) && s.game.map.id === UPPER && !!s.wall,
      'Private upper Bates scene did not start',
    )
    check(
      report.initial.wall.mode === 'constant-alpha' && !report.initial.wall.error,
      'Private wall profile is unavailable or failed',
    )
    report.retainedCount =
      await evaluate(`(()=>{const c=globalThis.AGate._engine.client,m=c.world.entityManager,flags=f=>f?[...f].sort():[];
      const walls=[...m.entities.values()].filter(e=>e.map===c.map&&e.base?.type==='Wall'&&!e.visual?.classes.current?.sprite?.loading&&e.visual?.classes.current?.sprite?.iso.texture?.orig.width>1).map(e=>{const p=e.visual.classes.current.sprite,t=p.iso.texture;return {id:e.id,entity:new WeakRef(e),base:new WeakRef(e.base),wall:e.wall===undefined?null:new WeakRef(e.wall),sprite:new WeakRef(p),texture:new WeakRef(t),textureSource:new WeakRef(t.source),
        source:JSON.stringify([flags(e.base.flags),flags(e.wall?.flags),flags(e.visual?.render?.flags)]),depth:p.iso.zIndex,position:JSON.stringify([p.iso.x,p.iso.y])}});
      globalThis.__openArcanumWallWitness={player:new WeakRef(c.player),world:new WeakRef(c.world),manager:new WeakRef(m),walls};return walls.length})()`)
    if (roofAcceptance) {
      report.roofRetainedCount = await evaluate(`(()=>{const layer=globalThis.AGate._engine.client.scene.roofLayer;
        globalThis.__openArcanumRoofWitness=[...layer.cells].map(([key,cell])=>{const p=cell.sprite,t=p.iso.texture;return {key,layer:new WeakRef(layer),cell:new WeakRef(cell),sprite:new WeakRef(p),texture:new WeakRef(t),textureSource:new WeakRef(t.source),
          source:JSON.stringify([cell.roof.rawId,cell.roof.fill,cell.roof.fade,cell.roof.piece,cell.roof.resource]),position:JSON.stringify([p.iso.x,p.iso.y]),depth:p.iso.zIndex}});return layer.cells.size})()`)
      check(report.roofRetainedCount === 72, 'Source-backed Bates roof count differs')
    }
    continuity(await read())
    await capture('initial')
    const move =
      await evaluate(`(()=>{const c=globalThis.AGate._engine.client,l=c.player.base.location,C=l.constructor,start=new C([l.x,l.y]);
      for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){const target=[l.x+dx,l.y+dy];if(!c.map.getTile(...target))continue;
        const route=c.map.pathFind.findPath(start,new C(target));if(route.length===2)return {from:[l.x,l.y],to:target};}return null})()`)
    check(move, 'No adjacent ordinary Bates walking route was available')
    report.inputs.push({ action: 'move', kind: 'client-intention', ...move })
    await evaluate(`globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(move.to)})`)
    report.walked = await waitFor(
      s =>
        ready(s) &&
        JSON.stringify(s.game.player.location) === JSON.stringify(move.to) &&
        s.game.authority.actor.lastCommand?.status === 'completed',
      'Ordinary Bates movement did not settle',
    )
    report.walked = await settle(report.walked)
    continuity(report.walked)
    await capture('walked')
    if (roofAcceptance) await exploreRoofEdge()
    report.lower = await travel(LOWER, [92, 104])
    await capture('lower')
    report.saved = await checkpoint('save')
    const save = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    check(save.mapId === LOWER, 'Wall witness checkpoint saved the wrong active map')
    report.checkpoint = { version: save.version, mapId: save.mapId, bytes: fs.statSync(checkpointPath!).size }
    report.returned = await travel(UPPER, [91, 99])
    await capture('returned')
    report.restored = await checkpoint('load')
    check(
      report.restored.game.map.id === LOWER && JSON.stringify(report.restored.game.player.location) === '[92,104]',
      'Wall checkpoint restored the wrong map or location',
    )
    await capture('restored')
    check(
      report.captures.length > 0,
      'No visible private Bates wall produced an isolated fade difference at any ordinary gameplay position',
    )
    if (roofAcceptance) {
      check(
        report.initial.roofs.hidden > 0 &&
          report.returned.roofs.hidden > 0 &&
          report.lower.roofs.cells === 0 &&
          report.restored.roofs.cells === 0,
        'Ordinary travel did not exercise source roof FILL and the roof-free lower floor',
      )
      report.roofPixelWitness = {
        visiblePairs: report.roofCaptures.length,
        scope: report.roofCaptures.length
          ? 'Paired visible retail roof art plus owned GPU arithmetic checks'
          : 'Retail FILL/FADE state and source retention; edge alpha verified separately with owned GPU art',
      }
    }
    report.transitions = {
      initial: report.initial.wall,
      walked: report.walked.wall,
      lower: report.lower.wall,
      returned: report.returned.wall,
      restored: report.restored.wall,
    }
    const signature = (state: Value) =>
      JSON.stringify({
        mapId: state.wall.mapId,
        walls: state.wall.walls.map(w => [w.id, w.sideFlags]),
        roofs: state.wall.roofs,
      })
    report.selectionChanges = {
      walked: signature(report.initial) !== signature(report.walked),
      crossedMap: signature(report.walked) !== signature(report.lower),
      restoredExactSelection: signature(report.saved) === signature(report.restored),
    }
    check(
      report.selectionChanges.crossedMap && report.selectionChanges.restoredExactSelection,
      'Map activation/restore did not restore the correct wall/roof selection',
    )
    if (screenshotPath) {
      report.screenshot = path.resolve(screenshotPath)
      fs.writeFileSync(report.screenshot, (await contents.capturePage()).toPNG())
    }
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.state = last || (await read().catch(() => null))
  } finally {
    await evaluate('delete globalThis.__openArcanumWallWitness; delete globalThis.__openArcanumRoofWitness').catch(
      () => {},
    )
  }
  return report
}
module.exports = { runWallOcclusionSmoke }
