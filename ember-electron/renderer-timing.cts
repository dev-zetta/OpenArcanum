// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'

/** Optional, bounded presentation diagnostics for the native smoke harness.
 * Wrappers preserve receiver, arguments, return values and Promise identity.
 * They never inspect or mutate authoritative game state. */
export async function installRendererTiming(contents: WebContents): Promise<boolean> {
  return contents.executeJavaScript(`(()=>{
    const key='__openArcanumRendererTiming',c=globalThis.AGate?._engine?.client;
    if(!c?.ready||globalThis[key])throw Error('Renderer timing requires one ready client');
    const start=performance.now(),stats={},events=[],slow=[],restores=[],drift=[];
    let phase='after-start',last=start;
    const record=(name,at,label,tag,error)=>{
      const ms=performance.now()-at,s=stats[name]??={count:0,totalMs:0,maxMs:0,errors:0};
      s.count++;s.totalMs+=ms;s.maxMs=Math.max(s.maxMs,ms);if(error)s.errors++;
      if(label&&events.length<256)events.push({operation:name,phase:tag,atMs:at-start,ms,path:label.slice(0,512),error:!!error});
      if(!label&&ms>30&&slow.length<128)slow.push({operation:name,phase:tag,atMs:at-start,ms});
    };
    const wrap=(owner,name,asynchronous=false,asset=false,metric=name)=>{
      const own=Object.getOwnPropertyDescriptor(owner,name),original=owner[name];
      if(typeof original!=='function')throw Error('Missing renderer timing operation: '+name);
      const wrapper=function(...args){
        const at=performance.now(),tag=phase,raw=asset?(typeof args[0]==='string'?args[0]:args[0]?.key):null,
          label=typeof raw==='string'&&raw.includes('Critter/Human/Male/Underwear/None/Default/')?raw:null;
        try{const result=Reflect.apply(original,this,args);
          if(asynchronous&&result&&typeof result.then==='function')result.then(()=>record(metric,at,label,tag,false),()=>record(metric,at,label,tag,true));
          else record(metric,at,label,tag,false);
          return result;
        }catch(error){record(metric,at,label,tag,true);throw error}
      };
      Object.defineProperty(owner,name,{value:wrapper,writable:true,configurable:true});
      restores.push(()=>{if(owner[name]!==wrapper)return false;if(own)Object.defineProperty(owner,name,own);else delete owner[name];return true});
    };
    try{
      for(const name of ['loadFileFromDisk','loadJsonFile','findDirs','createAndLoadImage','loadAssetDirect'])wrap(c.assetLoader,name,true,true);
      wrap(c.player.visual.classes.current.sprite,'change',true);
      wrap(c.scene,'update');wrap(c.scene.renderer,'draw');
      wrap(c,'applyAuthoritySnapshot');wrap(c.authority,'receiveSnapshot');
      const renderer=c.scene.renderer;
      wrap(renderer.viewport,'update',false,false,'viewport.update');
      wrap(renderer.viewportCulling,'frame',false,false,'culling.frame');
      wrap(renderer.renderer,'render',false,false,'pixi.render');
      if(c.scene.roofLayer)wrap(c.scene.roofLayer,'updateVisibility',false,false,'roof.updateVisibility');
      if(c.scene.lightLayer){wrap(c.scene.lightLayer,'update',false,false,'light.update');wrap(c.scene.lightLayer,'updateSampledTargets',false,false,'light.sampledTargets')}
      wrap(c,'renderOriginalFloatingSpeech',false,false,'floatingSpeech.render');
    }catch(error){for(const restore of restores.reverse())restore();throw error}
    const timer=setInterval(()=>{const now=performance.now();if(drift.length<256)drift.push(Math.max(0,now-last-100));last=now},100);
    globalThis[key]={mark(value){phase=String(value).slice(0,48)},finish(){
      clearInterval(timer);const sorted=[...drift].sort((a,b)=>a-b),restored=restores.reverse().map(restore=>restore()).every(Boolean);
      const result={scope:'presentation-only observer; no simulation or clock writes',ms:performance.now()-start,stats,events,slow,
        timerDrift:{samples:sorted.length,maxMs:sorted.at(-1)??0,p95Ms:sorted[Math.floor((sorted.length-1)*.95)]??0},
        sceneFrameCount:c.scene.frameCount,restored};delete globalThis[key];return result;
    }};
    return true;
  })()`)
}
export function rendererTimingMarkScript(phase: string): string {
  return `globalThis.__openArcanumRendererTiming?.mark(${JSON.stringify(phase)})`
}
export async function finishRendererTiming(contents: WebContents): Promise<unknown> {
  return contents.executeJavaScript('globalThis.__openArcanumRendererTiming?.finish()??null')
}
