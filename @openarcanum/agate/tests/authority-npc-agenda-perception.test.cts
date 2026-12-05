// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine encoded MOB/PRO + real GameMap/Sector/current Editor occupancy.
// Captured Source SEC terrain, not numeric provider substitutes or native
// AB460 loaded-list ordering. FROZEN status comes from the companion manifest.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const {before,test} = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const {EventEmitter} = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & {_nodeModulePaths(root: string): string[]}
const {createOriginalNpcRouteWorld} = require('./fixtures/original-npc-route-world.cts') as import('./fixtures/original-npc-route-world.cts').OriginalNpcRouteWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname,'../../..'), {build} = await import('esbuild')
  const built = await build({stdin:{contents:[
    "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
    "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
    "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
    "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
    "export {default as Campaign} from './server/authority/OriginalCampaignState'",
    "export * from './server/dialogue/OriginalCampaignContent'",
    "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
    "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
    "export {default as Social} from './server/authority/OriginalConversationState'",
    "export {default as Ownership} from './server/authority/InventoryOwnership'",
    "export {default as Scripts} from './server/authority/AuthorityScripts'",
    "export {default as Manager} from './shared/entity/Manager'",
    "export {default as Progression} from './server/authority/CharacterProgression'",
    "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
    "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
    "export * from './server/authority/AuthorityReferenceUniverse'",
    "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
    "export * from './server/authority/OriginalGroundSources'",
    "export * from './server/authority/OriginalGroundReferences'",
    "export * from './server/authority/OriginalRuntimeReferences'",
    "export * from './server/authority/OriginalSourceHistory'",
    "export {default as EditorAdmission, captureAuthorityEditorSpellSourceBaseline} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
    "export * from './server/authority/AuthoritySpellAdmissionWorld'",
    "export {readAuthorityOriginalNpcAgendaPerception,traceAuthorityOriginalSourceAttackRay} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
    "export * from './server/authority/OriginalItemBirthTerrain'",
    "export * from './server/authority/AuthorityEditorSpatialOrder'",
    "export * from './server/authority/AuthorityInitialSpatialOrder'",
    "export {default as GameMap} from './shared/map/GameMap'",
    "export {originalSpellRotationBetween} from './server/authority/OriginalSpellGeometry'",
    "export {defineScript,flow} from './shared/scripting/ScriptApi'",
    "export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld'",
    "export {default as Doors} from './server/authority/DoorInteractions'",
    "export {default as ObjectLights} from './server/authority/AuthorityObjectLights'",
    "export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'",
    "export * from './server/authority/OriginalObjectLightContent'",
    "export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'",
    "export {loadOriginalSpellEyeCandyContent, readOriginalSpellEyeCandyNativeFacts} from './server/authority/OriginalSpellEyeCandyContent'",
    "export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit'",
    "export {originalCurrentAidRotation, originalCurrentAidCritterRace} from './shared/entity/OriginalCurrentAid'",
    "export * from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
    "export * as formats from '@openarcanum/original-formats'",
    "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
    "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
    "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
    "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
    "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
    "export * as social from './server/dialogue/OriginalSocialCatalog'",
  ].join('\n'),resolveDir:path.join(root,'@openarcanum/agate/src'),sourcefile:'source-overlay-current-word-tests.ts',loader:'ts'},
    bundle:true,platform:'node',format:'cjs',target:'node24',write:false,external:['electron','workerpool'],loader:{'.glsl':'text'}})
  const compiled=new Module(__filename+'.bundle.cjs',module) as InstanceType<typeof Module>&{_compile(text:string,file:string):void}
  compiled.filename=__filename+'.bundle.cjs';compiled.paths=Module._nodeModulePaths(root);compiled._compile(built.outputFiles[0]!.text,compiled.filename);api=compiled.exports
})

const fixture=(t:import('node:test').TestContext,options:any={})=>createOriginalNpcRouteWorld(t,api,{deferBackend:true,sourcePool:false,sourceBlitScale:100,...options})
const actual=(f:any,kind:'hearing'|'sight',draft:any,terrain=f.routeTerrain)=>api.readAuthorityOriginalNpcAgendaPerception(f.admission,{parent:f.player,target:f.npc,kind,terrain},draft)
function clean(f:any){const d=f.admission.diagnostics();assert.equal(d.activeQueries,0);assert.equal(d.queriesCreated,d.queriesCleaned);assert.equal(d.sectorPins,0)}
function commit(tx:any){tx.commit();tx.flushEffects();assert.deepEqual(tx.publicationErrors,[])}
function unchanged(f:any){return {rng:f.engine.snapshot().rng,clock:f.engine.clockMs,poses:[f.player,f.npc].map(actor=>({id:actor.sourcePath,location:[actor.base.location.x,actor.base.location.y],offset:[actor.base.offset.x,actor.base.offset.y],aid:actor.visual.classes.current.rawId})),resources:JSON.parse(JSON.stringify(f.resources.snapshot())),social:JSON.parse(JSON.stringify(f.social.snapshot()))}}
function includesFault(value:unknown,wanted:Error):boolean {let count=0;const visit=(e:unknown,depth:number):boolean=>{if(++count>16||depth>4)return false;if(e===wanted)return true;if(e instanceof AggregateError)return e.errors.some((x:unknown)=>visit(x,depth+1));if(e instanceof Error){const cause=Object.getOwnPropertyDescriptor(e,'cause');return !!cause&&Object.hasOwn(cause,'value')&&visit(cause.value,depth+1)}return false};return visit(value,0)}

test('genuine Editor perception joins captured Source damping with native axes and read-only draft guards',async t=>{
 const f=await fixture(t,{routeSoundDamping:true}),before=unchanged(f),sector=f.sources.maps[0].scriptSectors[0],captured=f.routeTerrain.sectors[0]
 assert.equal(f.map instanceof api.GameMap,true);assert.deepEqual(captured.sector,{x:1409,y:1315});assert.equal(captured.sectionMarker,0xaa0004)
 assert.deepEqual([captured.sectorSourceEntry,captured.sectorSha256],[sector.sourceEntry,sector.sourceSha256]);assert.deepEqual([f.player.base.location.x,f.player.base.location.y],[84163,90219]);assert.deepEqual([f.npc.base.location.x,f.npc.base.location.y],[84164,90219])
 assert.equal(api.readOriginalRouteTerrainSoundDamping(f.routeTerrain,f.map.id,[84164,90219]),0x20)
 let hearing:any,sight:any
 commit(f.prepare((draft:any)=>{hearing=actual(f,'hearing',draft);sight=actual(f,'sight',draft)}))
 assert.deepEqual(hearing,{cost:8,blocker:null,blockerType:null});assert.deepEqual(sight,{cost:0,blocker:null,blockerType:null})
 assert.deepEqual(unchanged(f),before);assert.equal(f.admission.diagnostics().queriesCreated>0,true);clean(f)
})

test('genuine native Portal contributes hearing cost while sight returns the actual blocker handle',async t=>{
 const f=await fixture(t,{routeObjects:true,routePortalAtNpc:true,routePortalRotation:2,routeSoundDamping:true}),portal=f.sourceEntities.find((row:any)=>row.base.type==='Portal')
 assert.ok(portal);assert.deepEqual([portal.base.location.x,portal.base.location.y],[84163,90219]);assert.equal(portal.visual.classes.current.rawId,0x30001400);assert.equal(portal.portalOpen,false)
 assert.equal(api.originalSpellRotationBetween({low:90219,high:84163},{low:90219,high:84164}),3)
 let hearing:any,sight:any
 commit(f.prepare((draft:any)=>{hearing=actual(f,'hearing',draft);sight=actual(f,'sight',draft)}))
 assert.deepEqual(hearing,{cost:9,blocker:null,blockerType:null});assert.equal(sight.cost,0);assert.equal(sight.blockerType,1);assert.deepEqual(sight.blocker,f.references.handleFor(portal));clean(f)
})

async function otherSectorTerrain(f:any){
 // Genuine separately parsed AA0004 SEC at the same coordinates/entry, with
 // different bytes (all-zero block mask). It must not borrow this World's SEC.
 const word=(values:readonly number[])=>{const b=Buffer.alloc(values.length*4);values.forEach((v,i)=>b.writeUInt32LE(v>>>0,i*4));return b},script=Buffer.alloc(12);script.writeInt32LE(-1,8)
 const aid=api.formats.encodeOriginalGroundArtId({type:0,base:0,transition:0,points:15,random:0,outdoor:1,flippableBase:1,flippableTransition:1,palette:0,opaque:0,flip:0}),
  bytes=Buffer.concat([word([0]),word(Array(4096).fill(aid)),word([1,0xaa0004]),word([0]),script,Buffer.alloc(24+512),word([0])]),names=Buffer.from('{0}{aaa/ip 3}'),
  digest=(b:Buffer)=>require('node:crypto').createHash('sha256').update(b).digest('hex'),row=f.routeTerrain.sectors[0],files=new Map([['foreign.sec',bytes],['foreign.mes',names]]),
  birth=await api.loadOriginalItemBirthTerrains({format:'openarcanum-original-item-birth-terrain',version:2,profile:'original-sec-tile-metadata-v1',sectors:[{mapId:f.map.id,sector:{path:'foreign.sec',sourceEntry:row.sectorSourceEntry,sha256:digest(bytes)},tileNames:{path:'foreign.mes',sourceEntry:row.tileNamesSourceEntry,sha256:digest(names)}}]},{readBytes:async(name:string)=>files.get(name)})
 const terrain=api.captureOriginalRouteTerrainCatalog(birth);assert.notEqual(terrain.sectors[0].sectorSha256,row.sectorSha256);return terrain
}
test('genuine Editor refuses foreign Source SEC, copied or Proxy terrain and accessor inputs before invoking them',async t=>{
 const f=await fixture(t,{routeSoundDamping:true}),foreign=await otherSectorTerrain(f);let calls=0
 assert.throws(()=>f.prepare((draft:any)=>actual(f,'hearing',draft,foreign)),/another source SEC/);clean(f)
 const proxy=new Proxy(f.routeTerrain,{get(){calls++;throw Error('terrain Proxy get')},getPrototypeOf(){calls++;throw Error('terrain Proxy prototype')}})
 for(const terrain of [{...f.routeTerrain},proxy])assert.throws(()=>f.prepare((draft:any)=>actual(f,'hearing',draft,terrain)),/uncaptured route terrain/)
 const input:any={parent:f.player,target:f.npc,kind:'hearing'};Object.defineProperty(input,'terrain',{enumerable:true,get(){calls++;throw Error('terrain accessor')}})
 assert.throws(()=>f.prepare((draft:any)=>api.readAuthorityOriginalNpcAgendaPerception(f.admission,input,draft)),/own data/);assert.equal(calls,0)
 let result:any;commit(f.prepare((draft:any)=>{result=actual(f,'hearing',draft)}));assert.equal(result.cost,8);clean(f)
})

test('genuine perception retains late actor facts, closes query resources on faults, and permits an honest retry',async t=>{
 const f=await fixture(t,{routeSoundDamping:true}),before=unchanged(f),pending=f.prepare((draft:any)=>{assert.equal(actual(f,'hearing',draft).cost,8)}),offset=f.npc.base.offset.x
 try{f.npc.base.offset.x=offset+1;assert.throws(()=>pending.commit(),/facts changed/)}finally{f.npc.base.offset.x=offset}
 clean(f);assert.deepEqual(unchanged(f),before)
 const fault=Error('actual admitted perception late draft failure'),tx=f.prepare((draft:any)=>{assert.equal(actual(f,'hearing',draft).cost,8);draft.enlist({apply(){throw fault},rollback(){}})})
 assert.throws(()=>tx.commit(),(error:unknown)=>includesFault(error,fault));assert.deepEqual(unchanged(f),before);clean(f)
 let retained:any;commit(f.prepare((draft:any)=>{retained=draft;assert.equal(actual(f,'hearing',draft).cost,8)}))
 assert.throws(()=>actual(f,'hearing',retained),/draft|transaction/i);let touches=0
 const fake={guard(){touches++;return 0},enlist(){touches++}}
 assert.throws(()=>actual(f,'hearing',fake));assert.equal(touches,0);clean(f)
})
export type {}


// The route fixture already owns genuine GameMap/Sector acquisition, actual
// EditorSpatialOrder and SourceGroundOrder. No new world/clear-ray provider.
const sourceAttackRay=(f:any,draft:any,changes:object={})=>api.traceAuthorityOriginalSourceAttackRay(f.admission,{parent:f.npc,target:f.player,
 targetLocation:{low:f.player.base.location.y,high:f.player.base.location.x},ground:f.order,...changes},draft)
const pendingNativeRayFixture = {todo: 'Construct the authenticated AttackNative planning image through the Native attack owner'}

test('ordered Source attack ray rejects raw perception fixture input without changing the world',async t=>{
 const f=await fixture(t),before=unchanged(f),ground=JSON.stringify(f.order.snapshot())
 assert.throws(()=>f.prepare((draft:any)=>sourceAttackRay(f,draft)),/exact own-data declaration required/)
 assert.deepEqual(unchanged(f),before);assert.equal(JSON.stringify(f.order.snapshot()),ground);clean(f)
})

test('genuine ordered Source attack ray joins actual Ground and PC target without committing resources or RNG',pendingNativeRayFixture,async t=>{
 const f=await fixture(t),before=unchanged(f),ground=JSON.stringify(f.order.snapshot()),epoch=f.order.queryRevision()
 assert.equal(f.map instanceof api.GameMap,true);assert.equal(f.order instanceof api.Ground,true);assert.ok(f.editor)
 let value:any,retained:any
 commit(f.prepare((draft:any)=>{retained=draft;value=sourceAttackRay(f,draft)}))
 assert.deepEqual(value,{cost:0,blocker:null,blockerType:null});assert.deepEqual(unchanged(f),before)
 assert.equal(JSON.stringify(f.order.snapshot()),ground);assert.equal(f.order.queryRevision(),epoch);clean(f)
 assert.throws(()=>sourceAttackRay(f,retained),/draft|transaction/i)
})

test('genuine ordered Source attack ray returns real closed Portal and ignores Ground shadows while refusing forged roles',pendingNativeRayFixture,async t=>{
 const f=await fixture(t,{routeObjects:true,routePortalAtNpc:true,routePortalRotation:2}),portal=f.sourceEntities.find((actor:any)=>actor.base.type==='Portal')
 assert.ok(portal);assert.equal(portal.portalOpen,false);const expected=f.references.handleFor(portal);assert.ok(expected)
 const prior=Object.getOwnPropertyDescriptor(f.order,'queryLoadedRows');let shadow=0,value:any
 try{
  Object.defineProperty(f.order,'queryLoadedRows',{configurable:true,writable:true,value(){shadow++;return []}})
  commit(f.prepare((draft:any)=>{value=sourceAttackRay(f,draft)}))
 }finally{if(prior)Object.defineProperty(f.order,'queryLoadedRows',prior);else Reflect.deleteProperty(f.order,'queryLoadedRows')}
 assert.equal(shadow,0,'defining Ground query is captured');assert.equal(value.cost,0);assert.equal(value.blockerType,1);assert.deepEqual(value.blocker,expected);clean(f)
 let touches=0;const proxy=new Proxy(f.order,{get(){touches++;throw Error('forged Ground get')},getPrototypeOf(){touches++;throw Error('forged Ground prototype')}})
 for(const ground of [{},Object.create(Object.getPrototypeOf(f.order)),proxy])assert.throws(()=>f.prepare((draft:any)=>sourceAttackRay(f,draft,{ground})))
 assert.equal(touches,0)
 assert.throws(()=>f.prepare((draft:any)=>sourceAttackRay(f,draft,{targetLocation:{low:f.player.base.location.y+1,high:f.player.base.location.x}})),/captured native target LOCATION/)
 assert.throws(()=>f.prepare((draft:any)=>sourceAttackRay(f,draft,{target:f.npc,targetLocation:{low:f.npc.base.location.y,high:f.npc.base.location.x}})),/selected PC target/)
 commit(f.prepare((draft:any)=>{const retry=sourceAttackRay(f,draft);assert.equal(retry.blockerType,1);assert.deepEqual(retry.blocker,expected)}));clean(f)
})

test('genuine ordered Source attack ray rejects changed Ground epoch and late participant faults before an honest retry',pendingNativeRayFixture,async t=>{
 const f=await fixture(t),before=unchanged(f),ground=JSON.stringify(f.order.snapshot()),epoch=f.order.queryRevision(),handle=f.references.handleFor(f.npc)
 assert.ok(handle);const row=f.order.read(handle);let planned:number|undefined
 const pending=f.prepare((draft:any)=>{planned=draft.random(1,100);assert.equal(sourceAttackRay(f,draft).cost,0)})
 // A real same-facts Ground journal changes the genuine query prefix without
 // changing any actor, Source field or physical pose. It is not a fake epoch.
 const token={},facts=row.facts;f.order.stage(token,{kind:'facts',handle,facts});const changed=f.order.prepare(token);let applied=false
 try{
  changed.preflightApply();changed.apply();applied=true;assert.notEqual(f.order.queryRevision(),epoch)
  assert.throws(()=>pending.commit(),/ground|prefix/i)
 }finally{if(applied){changed.preflightRollback();changed.rollback()}changed.discard()}
 assert.deepEqual(unchanged(f),before);assert.equal(JSON.stringify(f.order.snapshot()),ground);clean(f)
 const marker=Error('ordered Source attack ray actual late participant fault'),fault=f.prepare((draft:any)=>{
  assert.equal(draft.random(1,100),planned,'rejected read does not consume earlier candidate RNG');assert.equal(sourceAttackRay(f,draft).cost,0)
  draft.enlist({apply(){throw marker},rollback(){}})
 })
 assert.throws(()=>fault.commit(),(error:unknown)=>includesFault(error,marker));assert.deepEqual(unchanged(f),before);assert.equal(JSON.stringify(f.order.snapshot()),ground);clean(f)
 commit(f.prepare((draft:any)=>{assert.deepEqual(sourceAttackRay(f,draft),{cost:0,blocker:null,blockerType:null})}))
 assert.deepEqual(unchanged(f),before);clean(f)
})


test('genuine ordered Source attack ray retains native Off NPC cover enabled by committed Script Off false',pendingNativeRayFixture,async t=>{
 const f=await fixture(t),subject=f.npc,ray=(draft:any)=>sourceAttackRay(f,draft,{parent:f.sogg})
 assert.deepEqual([f.sogg.base.location.x,subject.base.location.x,f.player.base.location.x],[84172,84164,84163]);assert.equal(subject.base.location.y,f.sogg.base.location.y);assert.equal(subject.base.location.y,f.player.base.location.y)
 const resolver=f.engine.resolver,original=resolver.resolve,entry=(off:boolean)=>api.defineScript({id:'owned:source-attack-ray-off-'+off,name:'Owned ordered ray Off',realm:'server',entryPoints:{0(ctx:any){ctx.game.toggleOff(ctx.attachee,off);return api.flow.runDefault()}}}),on=entry(false),off=entry(true),toggle=(definition:any)=>commit(f.prepare((draft:any)=>draft.invoke({scriptId:definition.id,attacheeId:subject.sourcePath,triggererId:'0',playerId:'0'})))
 resolver.resolve=(id:string)=>id===on.id?on:id===off.id?off:original.call(resolver,id)
 try{
  commit(f.prepare((draft:any)=>assert.deepEqual(ray(draft),{cost:20,blocker:null,blockerType:null})))
  toggle(off);assert.equal(subject.scriptOff,true);assert.equal(subject.base.flags.has('Off'),false)
  commit(f.prepare((draft:any)=>assert.deepEqual(ray(draft),{cost:0,blocker:null,blockerType:null})))
  subject.base.flags.add('Off');toggle(on)
  assert.equal(subject.base.flags.has('Off'),true);assert.equal(subject.scriptOff,false,'actual committed NPC script state overrides the native Off flag')
  const before=unchanged(f)
  commit(f.prepare((draft:any)=>assert.deepEqual(ray(draft),{cost:20,blocker:null,blockerType:null})))
  assert.deepEqual(unchanged(f),before);clean(f)
  assert.throws(()=>f.prepare((draft:any)=>{draft.random(1,100);draft.invoke({scriptId:off.id,attacheeId:subject.sourcePath,triggererId:'0',playerId:'0'});ray(draft)}),/uninstalled|staged Off/i)
  assert.equal(subject.scriptOff,false);assert.deepEqual(unchanged(f),before)
  commit(f.prepare((draft:any)=>assert.deepEqual(ray(draft),{cost:20,blocker:null,blockerType:null})));clean(f)
 }finally{resolver.resolve=original;subject.base.flags.remove('Off')}
})
