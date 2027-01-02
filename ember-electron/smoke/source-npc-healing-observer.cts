// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const { randomBytes } = require('node:crypto') as typeof import('node:crypto')
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
const INSTALL = String.raw`function(key,expected){
 const c=globalThis.AGate?._engine?.client,map=c?.map,manager=map?.entityManager,pixi=c?.scene?.pixi,renderer=pixi?.renderer,stage=pixi?.stage,target=renderer?.view?.renderTarget,runner=renderer?.runners?.postrender,socket=c?.authority?.socket;
 const check=(v,m)=>{if(!v)throw Error(m)},frames=[],errors=[];let closed=false,attached=false,last='',passes=0,speaker=null,count=0;
 check(!Object.hasOwn(globalThis,key)&&c?.ready&&socket?.connected&&runner&&target,'Actual H renderer/socket required');
 for(const e of manager.entities.values()){check(++count<=10000,'H renderer actor census bound');if(e.sourcePath===expected.actorId){check(!speaker,'H renderer actor ambiguous');speaker=e}}check(speaker,'Actual Source Doc required');
 function context(){const a=c.authorityState;check(globalThis.AGate?._engine?.client===c&&c.map===map&&map.entityManager===manager&&c.scene.pixi===pixi&&pixi.renderer===renderer&&pixi.stage===stage&&renderer.view.renderTarget===target&&c.authority.socket===socket&&socket.connected&&socket.id===expected.socketId&&c.options.authoritySession.pid===expected.pid,'H renderer owner changed');check(a?.mapId===expected.mapId&&a.scriptEpoch===expected.scriptEpoch&&a.mapEpoch===expected.mapEpoch&&manager.entities.get(speaker.id)===speaker&&speaker.map===map,'H renderer world/allocation changed');return a}
 function sample(){const a=context(),rows=a.npcs.filter(r=>r.id===expected.actorId);check(rows.length===1,'H public body missing/ambiguous');const row=rows[0],b=row.sourceBody,v=speaker.visual?.classes.current,s=v?.sprite,ready=!!s?.artworkReady&&!s.loading,iso=ready?s.iso:null,sheet=ready?s.spritesheet:null,action=b?(b.currentAid>>>6)&31:null,frame=b?(b.currentAid>>>14)&31:null,direction=b?['North','NorthEast','East','SouthEast','South','SouthWest','West','NorthWest'][(b.currentAid>>>11)&7]:null,path='UniqueNpc/HumanTownsperson/None/Unarmed/'+(action===12?'Pickpocket':'Stand'),texture=sheet?.getTextureByIndex(frame??0),keys=ready?s.generateKeys():null,bounds=iso?.getBounds(),screen=pixi.screen,canvas=document.querySelector('#render2d'),r=canvas?.getBoundingClientRect();
  let attachedToStage=false,visible=true,alpha=1;for(let n=iso,i=0;n&&i<32;n=n.parent,i++){visible=visible&&n.visible&&n.renderable&&n.culled!==true;alpha*=n.alpha;if(n===stage){attachedToStage=true;break}}
  const projected=b&&iso?iso.projector.project({x:row.location[0]*40,y:row.location[1]*40,z:iso.isoZ||0},{x:b.screenOffset[0],y:b.screenOffset[1]}):null,point=bounds&&r?{x:r.left+(bounds.x+bounds.width/2)*r.width/screen.width,y:r.top+(bounds.y+bounds.height/2)*r.height/screen.height}:null,
   art=ready?{path:s.path,frame:s.frame,direction:s.stage,palette:s.variant,totalFrames:s.totalFrames,actionFrame:s.triggerFrame,stageKey:keys?.stageKey,frameKey:keys?.frameKey,textureMatches:!!texture&&iso.texture===texture,attached:attachedToStage,visible:visible&&alpha>0,onScreen:!!bounds&&bounds.width>0&&bounds.height>0&&bounds.x+bounds.width>0&&bounds.y+bounds.height>0&&bounds.x<screen.width&&bounds.y<screen.height,canvasAtCenter:!!point&&document.elementFromPoint(point.x,point.y)===canvas,screenPosition:[iso.x,iso.y],expectedScreenPosition:projected?[Math.round(projected.x),Math.round(projected.y)]:null,bounds:bounds?{x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height}:null}:null;
  const coherent=!!b&&b.profile==='source-npc17102-healing-body-v1'&&row.sourcePose===null&&row.movement===null&&v?.type==='UniqueNpc'&&v.rawId===0xd0102010&&v.resourcePath===undefined&&!!art&&art.path===path&&art.palette===1&&art.direction===direction&&art.frame===frame&&art.totalFrames===b.frameCount&&art.actionFrame===b.actionFrame&&art.stageKey===path+'/1/'+direction&&art.frameKey===art.stageKey+'/'+frame&&s.meta?.authoritativeBodyContentIdentity===b.contentIdentity&&art.textureMatches&&art.attached&&art.visible&&art.onScreen&&art.canvasAtCenter&&JSON.stringify(art.screenPosition)===JSON.stringify(art.expectedScreenPosition);
  return{sceneFrame:c.scene.frameCount,receivedAt:performance.now(),revision:a.revision,paused:a.pause.paused,location:[...row.location],body:b?{...b,screenOffset:[...b.screenOffset]}:null,action,frame,art,coherent,rawAid:v?.rawId,pcHp:a.resources.actors.find(x=>x.id==='0')?.hitPoints}}
 const observer={postrender(options){if(closed||options?.container!==stage||options.target!==target||renderer.lastObjectRendered!==stage)return;try{passes++;const s=sample(),key=JSON.stringify([s.body?.currentAid,s.paused,s.coherent]);if(key!==last){check(frames.length<64,'H real draw transition bound');frames.push(s);last=key}}catch(e){if(errors.length<4)errors.push((e instanceof Error?e.message:String(e)).slice(0,1024));closed=true}}};
 function read(){if(!closed)context();return{profile:'actual-source-healing-main-stage-observer-v1',errors:[...errors],renderPasses:passes,detached:!attached&&!runner.items.includes(observer),current:closed?null:sample(),frames:frames.map(s=>({...s}))}}
 const capsule={read,dispose(){closed=true;if(attached){runner.remove(observer);attached=false}const value=read();check(value.detached&&Reflect.deleteProperty(globalThis,key),'H draw observer detach failed');return value}};
 try{context();Object.defineProperty(globalThis,key,{value:capsule,configurable:true});runner.add(observer);attached=true;return{installed:true}}catch(e){try{capsule.dispose()}catch{}throw e}
}`
/** Observes the actual stage postrender only. Never renders, updates a Sprite,
 * sets a frame, sends gameplay, or drives simulation time. */
async function attachSourceNpcHealingObserver(contents: WebContents, context: object, deadline: number) {
  const key = '__openarcanumHealingDraw_' + randomBytes(16).toString('hex')
  const evaluate = async (source: string): Promise<Value> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error('H draw observer read timeout')), Math.max(1, deadline - Date.now()))
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const access = (op: string) =>
    '(()=>{const o=globalThis[' +
    JSON.stringify(key) +
    '];if(!o)throw Error("H observer missing");return o.' +
    op +
    '()})()'
  const installed = await evaluate('(' + INSTALL + ')(' + JSON.stringify(key) + ',' + JSON.stringify(context) + ')')
  if (!installed?.installed) throw Error('H draw observer install failed')
  let disposed = false
  return {
    read: () => evaluate(access('read')),
    async dispose() {
      if (disposed) return { detached: true }
      const value = await evaluate(access('dispose'))
      disposed = true
      return value
    },
  }
}
module.exports = { attachSourceNpcHealingObserver }
export type {}
