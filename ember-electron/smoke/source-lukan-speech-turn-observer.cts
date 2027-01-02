// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const { randomBytes } = require('node:crypto') as typeof import('node:crypto')
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Context {
  speakerId: string
  mapId: string
  pid: number
  socketId: string
  sessionId: string
  scriptEpoch: number
  mapEpoch: number
}
const INSTALL =
  "function(key,expected){\n if(Object.hasOwn(globalThis,key))throw Error('Speech-turn observer key already exists');\n const c=globalThis.AGate?._engine?.client,a=c?.authority,socket=a?.socket,map=c?.map,manager=map?.entityManager,pixi=c?.scene?.pixi,renderer=pixi?.renderer,stage=pixi?.stage,screenTarget=renderer?.view?.renderTarget,runner=renderer?.runners?.postrender;\n const check=(value,message)=>{if(!value)throw Error(message)},same=(x,y)=>JSON.stringify(x)===JSON.stringify(y),events=[],frames=[],errors=[];\n let speaker=null,scanned=0,closed=false,snapshotAttached=false,floatAttached=false,renderAttached=false,ordinal=0,renderPasses=0,lastFrameKey='',allocation=null;\n check(c?.ready&&!c.mapLoading&&socket?.connected&&map?.id===expected.mapId&&runner&&typeof runner.add==='function'&&typeof runner.remove==='function'&&screenTarget,'Actual ready speech-turn renderer/socket required');\n for(const entity of manager.entities.values()){check(++scanned<=10000,'Speech-turn client actor census bound');if(entity.sourcePath===expected.speakerId){check(!speaker,'Speech-turn client actor ambiguous');speaker=entity}}\n check(speaker,'Actual speech-turn speaker allocation required');\n function context(){const state=c.authorityState;check(globalThis.AGate?._engine?.client===c&&c.authority===a&&a.socket===socket&&socket.connected&&c.map===map&&map.entityManager===manager&&c.scene?.pixi===pixi&&pixi.renderer===renderer&&pixi.stage===stage&&renderer.view.renderTarget===screenTarget,'Speech-turn observer owner changed');\n  check(c.options?.authoritySession?.pid===expected.pid&&socket.id===expected.socketId&&state?.scriptEpoch===expected.scriptEpoch&&state.mapEpoch===expected.mapEpoch&&state.mapId===expected.mapId&&state.originalFloatingSpeech?.sessionId===expected.sessionId,'Speech-turn observer session changed');\n  check(manager.entities.get(speaker.id)===speaker&&speaker.map===map&&speaker.sourcePath===expected.speakerId,'Speech-turn observer actor retired');return state}\n function stamp(frame){check(frame?.scriptEpoch===expected.scriptEpoch&&frame.mapEpoch===expected.mapEpoch&&frame.mapId===expected.mapId&&frame.originalFloatingSpeech?.sessionId===expected.sessionId,'Speech-turn observed packet context changed')}\n function npc(frame){check(Array.isArray(frame.npcs)&&frame.npcs.length<=4096,'Speech-turn NPC roster bound');const rows=frame.npcs.filter(row=>row.id===expected.speakerId);check(rows.length===1,'Speech-turn public speaker missing/ambiguous');const row=rows[0],pose=row.sourcePose;check(Array.isArray(row.location)&&row.location.length===2&&pose&&Array.isArray(pose.screenOffset)&&pose.screenOffset.length===2&&pose.animation===null&&Number.isInteger(pose.direction)&&pose.direction>=0&&pose.direction<=7,'Speech-turn public Stand pose required');return{location:[...row.location],direction:pose.direction,offset:[...pose.screenOffset],animation:null}}\n function detach(){closed=true;if(snapshotAttached){socket.off('authority:snapshot',snapshot);snapshotAttached=false}if(floatAttached){socket.off('authority:original-floating-speech',floating);floatAttached=false}if(renderAttached){runner.remove(renderObserver);renderAttached=false}}\n function fault(error){if(errors.length<4)errors.push((error instanceof Error?error.message:String(error)).slice(0,1024));closed=true}\n function event(row){check(events.length<512,'Speech-turn packet observation bound exceeded');events.push({ordinal:++ordinal,receivedAt:performance.now(),...row})}\n function snapshot(raw){if(closed)return;try{context();const frame=a.snapshot;check(frame&&frame.revision===raw?.revision,'Speech-turn production decoder did not accept observed snapshot');stamp(frame);const pose=npc(frame),actor=frame.originalFloatingSpeech.actors.find(row=>row.id===expected.speakerId);event({kind:'snapshot',revision:frame.revision,scriptEpoch:frame.scriptEpoch,mapEpoch:frame.mapEpoch,mapId:frame.mapId,sessionId:frame.originalFloatingSpeech.sessionId,...pose,allocationId:actor?.allocationId??null,currentArtId:actor?.currentArtId??null})}catch(error){fault(error)}}\n function floating(raw){if(closed)return;try{const state=context();check(raw?.sessionId===expected.sessionId&&raw.scriptEpoch===expected.scriptEpoch&&raw.mapEpoch===expected.mapEpoch&&raw.mapId===expected.mapId&&Array.isArray(raw.lines)&&raw.lines.length===1,'Speech-turn Float packet shape/context differs');const rawLine=raw.lines[0],fingerprint=a.floatingSpeechFingerprints?.get(rawLine.sequence);check(typeof fingerprint==='string'&&fingerprint.length<=16384,'Speech-turn production decoder did not accept actual Float line');const line=JSON.parse(fingerprint);check(line.actor?.id===expected.speakerId&&typeof line.text==='string'&&line.text.length<=2048&&line.sequence===rawLine.sequence&&line.revision===raw.revision&&line.text===rawLine.text&&line.style===rawLine.style&&line.durationSeconds===rawLine.durationSeconds&&line.speechId===rawLine.speechId&&line.actor.allocationId===rawLine.actor?.allocationId&&line.actor.currentArtId===rawLine.actor.currentArtId,'Speech-turn accepted Float fingerprint differs from packet');allocation=line.actor.allocationId;check(typeof allocation==='string'&&allocation.length<=128,'Speech-turn allocation identity missing');event({kind:'float',revision:raw.revision,scriptEpoch:raw.scriptEpoch,mapEpoch:raw.mapEpoch,mapId:raw.mapId,sessionId:raw.sessionId,sequence:line.sequence,allocationId:allocation,currentArtId:line.actor.currentArtId,text:line.text,style:line.style,durationSeconds:line.durationSeconds,speechId:line.speechId,publicDirection:npc(a.snapshot).direction,appliedRevision:state.revision})}catch(error){fault(error)}}\n const renderObserver={postrender(options){if(closed||options?.container!==stage||options.target!==screenTarget||renderer.lastObjectRendered!==stage)return;try{const state=context(),pose=npc(state),v=speaker.visual?.classes?.current,s=v?.sprite,artReady=!!s?.artworkReady,iso=artReady?s.iso:null,sheet=artReady?s.spritesheet:null,texture=sheet?.getTextureByIndex(0),keys=artReady?s.generateKeys():null,bounds=iso?.getBounds(),screen=pixi.screen;\n   renderPasses++;let attached=false,visible=true,alpha=1;for(let node=iso,depth=0;node&&depth<32;node=node.parent,depth++){visible=visible&&node.visible&&node.renderable&&node.culled!==true;alpha*=node.alpha;if(node===stage){attached=true;break}}\n   const art=artReady?{path:s.path,loading:!!s.loading,direction:s.stage,frame:s.frame,palette:s.variant,stageKey:keys?.stageKey??null,frameKey:keys?.frameKey??null,textureUid:iso?.texture?.uid??null,sourceUid:iso?.texture?.source?.uid??null,textureMatchesFrame:!!texture&&iso.texture===texture,attached,visible:!!visible&&alpha>0,onScreen:!!bounds&&bounds.width>0&&bounds.height>0&&bounds.x+bounds.width>0&&bounds.y+bounds.height>0&&bounds.x<screen.width&&bounds.y<screen.height}:null;\n   const dirs=['North','NorthEast','East','SouthEast','South','SouthWest','West','NorthWest'],coherent=!!art&&!art.loading&&art.path==='Critter/Human/Male/Villager/None/Unarmed/Stand'&&art.direction===dirs[pose.direction]&&art.frame===0&&art.stageKey===art.path+'/'+art.palette+'/'+art.direction&&art.frameKey===art.stageKey+'/0'&&art.textureMatchesFrame&&art.attached&&art.visible&&art.onScreen;\n   const controller=c.originalFloatingSpeech,slots=controller?.state?.slots,children=controller?.group?.children;check(!slots||slots.length===8&&children?.length===8,'Speech-turn buffer roster changed');let bubble=null;const match=allocation&&/^r1:((?:0|[1-9][0-9]*)):([0-9a-f]{8}):([0-9a-f]{8})$/.exec(allocation);\n   if(match&&slots)for(let index=0;index<8;index++){const cell=slots[index],sprite=children[index];if((cell.flags&1)&&cell.object.low===parseInt(match[2],16)&&cell.object.high===parseInt(match[3],16)){check(!bubble,'Duplicate speech-turn active bubble');bubble={index,timestamp:cell.timestamp,durationMs:cell.durationMs,sourceUid:sprite.texture.source.uid,visible:!!sprite.visible&&!!sprite.renderable,content:[cell.content.x,cell.content.y,cell.content.width,cell.content.height]}}}\n   const row={ordinal:++ordinal,receivedAt:performance.now(),renderPass:renderPasses,sceneFrame:c.scene.frameCount,revision:state.revision,paused:state.pause.paused,...pose,art,coherent,bubble};const signature=JSON.stringify([pose.direction,state.pause.paused,art,bubble]);if(signature!==lastFrameKey){check(frames.length<64,'Speech-turn draw transition bound exceeded');frames.push(row);lastFrameKey=signature}\n  }catch(error){fault(error)}}};\n function read(){if(!closed)try{context()}catch(error){fault(error)}const detached=closed&&!snapshotAttached&&!floatAttached&&!renderAttached&&!socket.listeners('authority:snapshot').includes(snapshot)&&!socket.listeners('authority:original-floating-speech').includes(floating)&&!runner.items.includes(renderObserver);return{version:1,profile:'source-speech-turn-client-observer-v1',context:{...expected},detached,errors:[...errors],packetBound:512,drawTransitionBound:64,renderPasses,ordinal,events:events.map(row=>({...row})),frames:frames.map(row=>({...row}))}}\n const capsule={key,read,dispose(){detach();const result=read();check(result.detached&&Reflect.deleteProperty(globalThis,key),'Speech-turn observer cleanup proof failed');return result}};\n try{context();Object.defineProperty(globalThis,key,{value:capsule,configurable:true});socket.on('authority:snapshot',snapshot);snapshotAttached=true;socket.on('authority:original-floating-speech',floating);floatAttached=true;runner.add(renderObserver);renderAttached=true;return{installed:true,key,revision:a.snapshot.revision}}catch(error){try{detach()}finally{Reflect.deleteProperty(globalThis,key)}throw error}\n}"

/** Read-only owned test observer. Never calls gameplay, input, a simulation
 * clock, a renderer update/render, or substitutes a production callback. */
async function attachSourceSpeechTurnObserver(contents: WebContents, context: Context, deadline: number) {
  const key = '__openarcanumSpeechTurnObserver_' + randomBytes(16).toString('hex')
  const evaluate = async (source: string): Promise<Value> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error('Speech-turn observer renderer read timed out')),
            Math.max(1, deadline - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const access = (operation: 'read' | 'dispose') =>
    '(()=>{const c=globalThis[' +
    JSON.stringify(key) +
    '];if(!c||c.key!==' +
    JSON.stringify(key) +
    ')throw Error("Speech-turn observer capsule missing");return c.' +
    operation +
    '()})()'
  let disposed = false
  try {
    const installed = await evaluate('(' + INSTALL + ')(' + JSON.stringify(key) + ',' + JSON.stringify(context) + ')')
    if (installed?.installed !== true) throw Error('Speech-turn observer did not attach')
  } catch (error) {
    try {
      await evaluate('(()=>{const c=globalThis[' + JSON.stringify(key) + '];return c?c.dispose():{detached:true}})()')
    } catch {}
    throw error
  }
  return {
    read: () => evaluate(access('read')),
    async dispose() {
      if (disposed) return { detached: true }
      const result = await evaluate(access('dispose'))
      if (result?.detached !== true) throw Error('Speech-turn observer did not detach')
      disposed = true
      return result
    },
  }
}
module.exports = { attachSourceSpeechTurnObserver }
export type {}
