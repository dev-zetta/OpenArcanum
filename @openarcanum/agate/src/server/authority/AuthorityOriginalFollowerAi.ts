// SPDX-License-Identifier: GPL-3.0-or-later
import {createHash} from 'node:crypto'
import {types} from 'node:util'
import Manager,{type EntityAllocationLease} from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import ScriptEngine,{type PreparedScriptTransaction} from '../../shared/scripting/ScriptEngine'
import type {PreparedScriptParticipant,ScriptTransactionDraft} from '../../shared/scripting/ScriptApi'
import AuthorityAi,{type PreparedOriginalFollowerAiRequest} from './AuthorityAi'
import AuthorityScripts from './AuthorityScripts'
import AuthorityResources,{readAuthorityResourceActor} from './AuthorityResources'
import OriginalConversationState from './OriginalConversationState'
import {originalNpcAgendaDelay} from './OriginalNpcAgenda'
import {runOriginalFollowerNoncombat} from './OriginalFollowerNoncombat'
import type {OriginalSocialCatalog} from '../dialogue/OriginalSocialCatalog'
import type {AuthorityEntity,AuthorityMap} from './AuthorityTypes'
import type {OriginalNpcEquipmentContent} from './OriginalNpcEquipmentContent'
import {assertOriginalNpcRotationArtActor,readOriginalNpcStandingArtClip,type OriginalNpcRotationArtContent} from './OriginalNpcRotationArtContent'

export const ORIGINAL_FOLLOWER_AI_POLICY='original-hybrid-follower-loyalty-v1:cold-game-clock:near30:unbound-heartbeat:real-follow-main-goal:server-muted'
export interface OriginalFollowerAiTimer {readonly id:string;readonly lastGameMs:number;readonly nextGameMs:number;readonly callbacks:number}
export interface OriginalFollowerAiTimerImage {readonly version:1;readonly policy:typeof ORIGINAL_FOLLOWER_AI_POLICY;readonly identity:string;readonly timers:readonly OriginalFollowerAiTimer[]}
export interface AuthorityOriginalFollowerAiOptions {
 readonly manager:Manager;readonly map:AuthorityMap;readonly maps:ReadonlyMap<string,AuthorityMap>
 readonly player:AuthorityEntity;readonly ais:ReadonlyMap<string,AuthorityAi>
 readonly scripts:AuthorityScripts;readonly resources:AuthorityResources;readonly social:OriginalConversationState
 readonly catalog:OriginalSocialCatalog;readonly followerIds:readonly string[]
 readonly standingArt?:ReadonlyMap<string,Readonly<{metadata:OriginalNpcEquipmentContent;content:OriginalNpcRotationArtContent}>>
 canRun(id:string):boolean
}
interface Actor {
 readonly entity:AuthorityEntity;readonly lease:EntityAllocationLease;readonly home:AuthorityAi
 readonly base:object;readonly npc:object;readonly critter:object;readonly spell:object|undefined
 readonly npcFlags:object|undefined;readonly critterFlags:object|undefined
}
interface TimerWork {readonly before:ReadonlyMap<string,OriginalFollowerAiTimer>;readonly after:ReadonlyMap<string,OriginalFollowerAiTimer>;phase:'prepared'|'applied'|'undone'|'closed'}
const brand=new WeakSet<object>(),apply=Reflect.apply,assertSocial=OriginalConversationState.prototype.assertStockRefreshBindings,
 readFlags=OriginalConversationState.prototype.readFlags,readAdmission=OriginalConversationState.prototype.readFollowerAdmission,
 depart=OriginalConversationState.prototype.stageFollowerDeparture,leaderCheck=OriginalConversationState.prototype.stageFollowerLeaderCheck,
 clearFlags=OriginalConversationState.prototype.stageFollowerNoncombatFlags,
 readInterlocutor=OriginalConversationState.prototype.readNativeCurrentInterlocutor,
 prepareRequest=AuthorityAi.prototype.prepareOriginalFollowerRuntimeRequest,readAi=AuthorityAi.prototype.readOriginalFollowerRuntime,
 bindAi=AuthorityAi.prototype.bindOriginalFollowerRuntime,unbindAi=AuthorityAi.prototype.unbindOriginalFollowerRuntime,
 requireUnbound=ScriptEngine.prototype.requireUnboundAttachment,prepare=ScriptEngine.prototype.prepareHostDraft,
 resource=readAuthorityResourceActor,capture=Manager.prototype.captureEntityAllocation
function fail(detail:string):never {throw Object.assign(new Error('Original follower AI: '+detail),{code:'UNSUPPORTED_ORIGINAL_FOLLOWER_AI'})}
function check(value:unknown,detail:string):asserts value {if(!value)fail(detail)}
function integer(value:unknown):value is number {return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0}
function exact(value:unknown,fields:readonly string[]):Record<string,unknown> {
 check(value&&typeof value==='object'&&!types.isProxy(value)&&!Array.isArray(value),'plain timer record required')
 const prototype=Object.getPrototypeOf(value);check(prototype===Object.prototype||prototype===null,'plain timer prototype required')
 check(Reflect.ownKeys(value).length===fields.length,'timer shape differs');const out:Record<string,unknown>=Object.create(null)
 for(const field of fields){const d=Object.getOwnPropertyDescriptor(value,field);check(d&&Object.hasOwn(d,'value'),'own timer DATA required');out[field]=d.value}
 return out
}
function dense(value:unknown):readonly unknown[] {
 check(Array.isArray(value)&&!types.isProxy(value)&&Object.getPrototypeOf(value)===Array.prototype,'dense timer list required')
 const n=Object.getOwnPropertyDescriptor(value,'length')?.value;check(integer(n)&&n<=65536&&Reflect.ownKeys(value).length===n+1,'bounded dense timer list required')
 const rows:unknown[]=[];for(let i=0;i<n;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));check(d&&Object.hasOwn(d,'value'),'own timer row required');rows.push(d.value)}return rows
}
const delays=new Set(Array.from({length:31},(_,d)=>originalNpcAgendaDelay(d)))
/** World-owned extension of the existing ordinary original-follow hybrid
 * profile. It imports no saved native NPC context and does not pretend to run
 * the full default-AI equipment/perception/combat pipeline. Cold recurring
 * cadence and the reached follower branch use original rules. Presentation
 * is explicitly server-muted until native AI text/audio is admitted. */
export default class AuthorityOriginalFollowerAi {
 readonly identity:string
 #options:Readonly<AuthorityOriginalFollowerAiOptions>|null
 #services:readonly(readonly[string,AuthorityAi])[]
 #actors=new Map<string,Actor>()
 readonly #standingArt=new Map<string,Readonly<{metadata:OriginalNpcEquipmentContent;content:OriginalNpcRotationArtContent}>>()
 #timers:ReadonlyMap<string,OriginalFollowerAiTimer>=new Map()
 #pending:TimerWork|null=null
 #closed=false
 readonly #engine:ScriptEngine
 constructor(options:AuthorityOriginalFollowerAiOptions){
  check(options.ais instanceof Map&&options.maps instanceof Map&&!types.isProxy(options.ais)&&!types.isProxy(options.maps),'actual world partitions required')
  check(options.manager instanceof Manager&&options.scripts instanceof AuthorityScripts&&options.resources instanceof AuthorityResources&&
   options.social instanceof OriginalConversationState&&options.player instanceof Entity&&options.scripts.engine instanceof ScriptEngine,'genuine world services required')
  check(options.map.entityManager as unknown===options.manager&&options.player.map===options.map,'initial world roles differ')
  apply(assertSocial,options.social,[options.catalog,options.map,options.player])
  check(options.followerIds.length>0&&new Set(options.followerIds).size===options.followerIds.length,'unique source follower roster required')
  const ids=Object.freeze([...options.followerIds].sort()),services=[...options.ais].sort(([a],[b])=>a<b?-1:a>b?1:0)
  check(services.length>0&&services.every(([id,ai])=>ai instanceof AuthorityAi&&options.maps.has(id)),'genuine AI partition required')
  this.#services=Object.freeze(services.map(([id,ai])=>Object.freeze([id,ai]as const)))
  this.#options=Object.freeze({...options,followerIds:ids})
  this.#engine=options.scripts.engine
  brand.add(this)
  const bound:AuthorityAi[]=[]
  try {
   for(const [,ai]of this.#services){apply(bindAi,ai,[this]);bound.push(ai)}
   const entities=[...options.manager.entities.values()]
   const timers=new Map<string,OriginalFollowerAiTimer>()
   for(const id of ids){
    const entity=entities.find(e=>e.sourcePath===id)as unknown as AuthorityEntity|undefined
    check(entity instanceof Entity&&entity.base.type==='Npc'&&entity.npc&&entity.critter,'actual source follower required')
    const home=options.ais.get(entity.map.id!);check(home,'follower map has no AI owner')
    const view=apply(readAi,home,[this,id])as ReturnType<AuthorityAi['readOriginalFollowerRuntime']>
    check(view.actor===entity&&options.resources.has(id),'follower allocation or Resources differ')
    resource(options.resources,entity)
    this.#actors.set(id,{entity,home,lease:apply(capture,options.manager,[entity]),base:entity.base,npc:entity.npc,critter:entity.critter,spell:entity.spell,
     npcFlags:entity.npc.flags,critterFlags:entity.critter.flags})
    const now=options.scripts.clockMs
    timers.set(id,Object.freeze({id,lastGameMs:now,nextGameMs:now+originalNpcAgendaDelay(this.#distance(entity)),callbacks:0}))
   }
   this.#timers=timers;this.#current()
   if(options.standingArt){
    check(options.standingArt instanceof Map&&!types.isProxy(options.standingArt),'actual standing ART roster required')
    for(const [id,asset]of options.standingArt){
     const row=this.#actor(id)
     assertOriginalNpcRotationArtActor(asset.content,{manager:options.manager,map:row.entity.map,actor:row.entity,metadata:asset.metadata})
     check(asset.content.sourcePath===id&&asset.content.sourceAid===0x2b100800&&row.entity.base.prototype===17256,'standing ART requires its actual reviewed Sogg')
     this.#standingArt.set(id,Object.freeze({metadata:asset.metadata,content:asset.content}))
    }
   }
   this.identity=createHash('sha256').update(ORIGINAL_FOLLOWER_AI_POLICY).update(options.scripts.contentIdentity).update(JSON.stringify(ids))
    .update(JSON.stringify([...this.#standingArt].map(([id,asset])=>[id,asset.content.identity]).sort(([a],[b])=>a<b?-1:a>b?1:0))).digest('hex')
  }catch(error){for(const ai of bound.reverse())apply(unbindAi,ai,[this]);this.#options=null;this.#closed=true;brand.delete(this);throw error}
 }
 #current():Readonly<AuthorityOriginalFollowerAiOptions>{
  const o=this.#options;check(o&&!this.#closed&&brand.has(this),'closed follower runtime')
  const services=[...o.ais].sort(([a],[b])=>a<b?-1:a>b?1:0)
  check(services.length===this.#services.length&&services.every(([id,ai],i)=>id===this.#services[i]![0]&&ai===this.#services[i]![1]),'AI partition changed')
  check(o.scripts.engine===this.#engine&&o.map.entityManager as unknown===o.manager&&o.player.map.entityManager as unknown===o.manager,'world factory changed')
  return o
 }
 assertAi(ai:AuthorityAi,map:AuthorityMap):void {
  const o=this.#current();check(o.ais.get(map.id!)===ai&&o.maps.get(map.id!)===map&&map.entityManager as unknown===o.manager,'foreign follower AI service')
 }
 /** Immutable original ART, not a turn/slot/current-word capability. A later
  * animation handoff must authenticate its own writer and current pose. */
 readStandingArt(id:string):Readonly<{identity:string;sourceAid:number;clip:ReturnType<typeof readOriginalNpcStandingArtClip>}>|null {
  const o=this.#current(),row=this.#actor(id),asset=this.#standingArt.get(id)
  if(!asset)return null
  assertOriginalNpcRotationArtActor(asset.content,{manager:o.manager,map:row.entity.map,actor:row.entity,metadata:asset.metadata})
  return Object.freeze({identity:asset.content.identity,sourceAid:asset.content.sourceAid,clip:readOriginalNpcStandingArtClip(asset.content)})
 }
 assertWorld(manager:Manager,maps:ReadonlyMap<string,AuthorityMap>,ais:ReadonlyMap<string,AuthorityAi>,scripts:AuthorityScripts,
  resources:AuthorityResources,social:OriginalConversationState,player:AuthorityEntity):void {
  const o=this.#current();check(o.manager===manager&&o.maps===maps&&o.ais===ais&&o.scripts===scripts&&o.resources===resources&&o.social===social&&o.player===player,'follower runtime belongs to another world')
 }
 #actor(id:string):Actor {
  const o=this.#current(),row=this.#actors.get(id);check(row&&row.lease.isCurrent(),'retired follower allocation')
  const e=row.entity;check(e.sourcePath===id&&o.manager.entities.get(e.id) as unknown===e&&e.base===row.base&&e.npc===row.npc&&e.critter===row.critter&&e.spell===row.spell&&
   e.npc?.flags===row.npcFlags&&e.critter?.flags===row.critterFlags&&e.map.entityManager as unknown===o.manager,'follower components changed')
  return row
 }
 #distance(entity:AuthorityEntity):number|null {
  const o=this.#options!;if(entity.map!==o.player.map)return null
  const a=entity.base.location,p=o.player.base.location
  check([a.x,a.y,p.x,p.y].every(Number.isSafeInteger),'integer follower coordinates required')
  return Math.max(Math.abs(a.x-p.x),Math.abs(a.y-p.y))
 }
 snapshotForMap(ai:AuthorityAi,map:AuthorityMap):OriginalFollowerAiTimerImage {
  this.assertAi(ai,map)
  return Object.freeze({version:1,policy:ORIGINAL_FOLLOWER_AI_POLICY,identity:this.identity,
   timers:Object.freeze([...this.#actors].filter(([,row])=>row.home===ai).map(([id])=>this.#timers.get(id)!))})
 }
 #prepareTimers(after:ReadonlyMap<string,OriginalFollowerAiTimer>,reserve=true):PreparedScriptParticipant {
  this.#current();check(!this.#pending,'follower timer transaction is reserved')
  const work:TimerWork={before:this.#timers,after,phase:'prepared'};if(reserve)this.#pending=work
  const current=()=>{this.#current();check(reserve?this.#pending===work:this.#pending===null,'foreign follower timer transaction')}
  return Object.freeze({
   apply:()=>{current();check(work.phase==='prepared'&&this.#timers===work.before,'stale follower timers');this.#timers=work.after;work.phase='applied'},
   rollback:()=>{current();if(work.phase==='applied'){check(this.#timers===work.after,'superseded follower timer undo');this.#timers=work.before;work.phase='undone'}},
   publish:()=>{current();check(work.phase==='applied','unapplied timer publication');work.phase='closed';this.#pending=null},
   discard:()=>{if(work.phase==='closed')return;current();check(work.phase==='prepared'||work.phase==='undone','applied follower timer discard');work.phase='closed';this.#pending=null},
  })
 }
 prepareRestore(states:ReadonlyMap<string,unknown>,clocks:ReadonlyMap<string,number>):PreparedScriptParticipant {
  const o=this.#current(),after=new Map<string,OriginalFollowerAiTimer>()
  for(const [mapId,ai]of this.#services){
   const raw=states.get(mapId)as Record<string,unknown>,image=exact(raw?.followerTimers,['version','policy','identity','timers'])
   check(image.version===1&&image.policy===ORIGINAL_FOLLOWER_AI_POLICY&&image.identity===this.identity,'timer content identity differs')
   const rows=dense(image.timers),expected=[...this.#actors].filter(([,a])=>a.home===ai).map(([id])=>id)
   check(rows.length===expected.length,'saved follower timer roster differs')
   for(let i=0;i<rows.length;i++){
    const t=exact(rows[i],['id','lastGameMs','nextGameMs','callbacks']),clock=clocks.get(mapId)
    check(t.id===expected[i]&&integer(t.lastGameMs)&&integer(t.nextGameMs)&&integer(t.callbacks)&&integer(clock)&&t.lastGameMs<=clock&&
     delays.has(t.nextGameMs-t.lastGameMs),'saved follower deadline differs')
    after.set(t.id as string,Object.freeze({id:t.id as string,lastGameMs:t.lastGameMs,
     nextGameMs:t.nextGameMs,callbacks:t.callbacks}))
   }
  }
  check(after.size===o.followerIds.length,'incomplete saved follower timers')
  return this.#prepareTimers(after,false)
 }
 prepareActor(id:string,clockMs:number):Readonly<{transaction:PreparedScriptTransaction;changed:()=>boolean}>|null {
  const o=this.#current(),row=this.#actor(id),before=this.#timers.get(id)!
  check(integer(clockMs)&&clockMs===o.scripts.clockMs,'current follower game clock required')
  if(clockMs<before.nextGameMs)return null
  check(!this.#pending,'follower timer transaction is reserved')
  let changed=false,request:PreparedOriginalFollowerAiRequest|null=null
  const transaction=apply(prepare,o.scripts.engine,[(draft:ScriptTransactionDraft)=>{
   const actor=this.#actor(id).entity,ai=o.ais.get(actor.map.id!);check(ai,'current follower map is unavailable')
   const view=apply(readAi,ai,[this,id])as ReturnType<AuthorityAi['readOriginalFollowerRuntime']>
   const after=new Map(this.#timers),next=clockMs+originalNpcAgendaDelay(this.#distance(actor))
   check(integer(next)&&integer(before.callbacks+1),'follower timer overflow')
   after.set(id,Object.freeze({id,lastGameMs:clockMs,nextGameMs:next,callbacks:before.callbacks+1}))
   draft.enlist(this.#prepareTimers(after))
   // This extension handles the currently supported healthy noncombat follow
   // intent. Unrecruited/waiting/absent actors keep their cold recurrence;
   // unimplemented full default-AI actions are not fabricated here.
   const distance=this.#distance(actor)
   if(view.state!=='following'||view.leaderId!==o.player.id||distance===null||distance>30)return
   const allowed:unknown=o.canRun(id)
   if(typeof allowed!=='boolean'){if(types.isPromise(allowed))void Promise.prototype.then.call(allowed,undefined,()=>{});fail('synchronous follower permission required')}
   if(!allowed)return
   apply(requireUnbound,o.scripts.engine,[draft,id+'#19'])
   const life=resource(o.resources,actor,draft)
   if(life.life!=='conscious'||draft.objectIsOff(id)||actor.base.flags.hasAny(['Destroyed','Inventory','DontDraw']))return
   check(!actor.spell?.flags||[...actor.spell.flags].length===0,'follower spell/controller intent is not implemented')
   check(!actor.critter?.flags?.hasAny(['CombatModeActive','Fleeing','Stunned','Paralyzed','Sleeping','Surrendered']),'follower noncombat intent has an unsupported current state')
   // Reserve ordering before the first Social read installs its participant.
   // Construct Follow only at the native request port below. A later departure
   // legitimately replaces the old AI binding in the same transaction.
   draft.enlist({apply:()=>request?.apply(),rollback:()=>request?.rollback(),
    publish:()=>request?.publish(),discard:()=>request?.discard()})
   if(apply(readInterlocutor,o.social,[id,draft])!==null)return
   const flagsBefore=apply(readFlags,o.social,[id,draft])as ReturnType<OriginalConversationState['readFlags']>
   check((flagsBefore.npcFlags&1)===0,'native fighting context requires its combat AI owner')
   const result=runOriginalFollowerNoncombat({guard:body=>draft.guard(body),
    deactivateCombat:()=>{check(!actor.critter?.flags?.has('CombatModeActive'),'combat-mode writer requires its native owner')},
    npcFlags:()=> (apply(readFlags,o.social,[id,draft])as ReturnType<OriginalConversationState['readFlags']>).npcFlags,
    requestFollow:()=>{request=apply(prepareRequest,ai,[this,id,clockMs])as PreparedOriginalFollowerAiRequest},
    hasMainGoal:()=>{check(request,'Follow must precede the main-goal query');return request.mainGoal},
    checkFollowIgnoringCapacity:()=>apply(readAdmission,o.social,[id,draft])as ReturnType<OriginalConversationState['readFollowerAdmission']>,
    tryDisband:()=>apply(depart,o.social,[id,draft])as boolean,
    setNpcFlags:(before,after)=>{apply(clearFlags,o.social,[id,before,after,draft])},
    checkLeader:()=>apply(leaderCheck,o.social,[id,draft])as ReturnType<OriginalConversationState['stageFollowerLeaderCheck']>,
    presentation:null,
   })
   const flagsAfter=apply(readFlags,o.social,[id,draft])as ReturnType<OriginalConversationState['readFlags']>
   changed=result.kind==='departed'||flagsBefore.npcFlags!==flagsAfter.npcFlags||flagsBefore.critterFlags2!==flagsAfter.critterFlags2||(request as PreparedOriginalFollowerAiRequest|null)?.changed===true
   this.#actor(id)
  }])as PreparedScriptTransaction
  return Object.freeze({transaction,changed:()=>changed})
 }
 tick(clockMs:number):boolean {
  this.#current();let changed=false
  const due=[...this.#actors.keys()].filter(id=>this.#timers.get(id)!.nextGameMs<=clockMs).sort((a,b)=>this.#timers.get(a)!.nextGameMs-this.#timers.get(b)!.nextGameMs||(a<b?-1:a>b?1:0))
  for(const id of due){
   const prepared=this.prepareActor(id,clockMs);if(!prepared)continue
   let publishing=false
   try{
    prepared.transaction.commit();publishing=true;prepared.transaction.flushEffects()
    check(prepared.transaction.publicationErrors.length===0,'committed follower publication failed')
    changed=prepared.changed()||changed
   }catch(error){if(!publishing)prepared.transaction.rollback();throw error}
  }
  return changed
 }
 dispose():void {
  if(this.#closed)return;check(!this.#pending,'cannot dispose a pending follower transaction')
  for(const [,ai]of this.#services)apply(unbindAi,ai,[this])
  this.#closed=true;brand.delete(this);this.#actors.clear();this.#standingArt.clear();this.#timers=new Map();this.#options=null
 }
}
const assertAi=AuthorityOriginalFollowerAi.prototype.assertAi
export function assertAuthorityOriginalFollowerAiBinding(owner:AuthorityOriginalFollowerAi,ai:AuthorityAi,map:AuthorityMap):void {
 check(owner&&brand.has(owner),'genuine follower runtime owner required');apply(assertAi,owner,[ai,map])
}
const assertWorld=AuthorityOriginalFollowerAi.prototype.assertWorld
export function assertAuthorityOriginalFollowerAiWorld(owner:AuthorityOriginalFollowerAi,...roles:Parameters<AuthorityOriginalFollowerAi['assertWorld']>):void {
 check(owner&&brand.has(owner),'genuine follower runtime owner required');apply(assertWorld,owner,roles)
}
