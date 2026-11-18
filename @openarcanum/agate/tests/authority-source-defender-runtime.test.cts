// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data check. Original PRO/MOB/SEC bytes are unmodified; an
// existing v1 Source input declaration selects real NPCs without a Native peer.
const assert:typeof import('node:assert/strict')=require('node:assert/strict')
const {test}=require('node:test')as typeof import('node:test')
const path=require('node:path')as typeof import('node:path'),fs=require('node:fs')as typeof import('node:fs'),crypto=require('node:crypto')as typeof import('node:crypto')
const option=(key:string)=>process.env['OPENARCANUM_SOURCE_DEFENDER_'+key]
const canonical=(v:any):any=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v
const sections=(v:any)=>Object.fromEntries(Object.keys(v).filter(k=>k!=='savedAt').sort().map(k=>[k,crypto.createHash('sha256').update(JSON.stringify(canonical(v[k]))).digest('hex')]))
test('independent Source defender reads own current NPC state, worn items, faults and scope lifetime',{skip:option('ENABLED')!=='1',timeout:270000},async t=>{
 const native=option('NATIVE')==='1',motion=option('MOTION')==='1',report:any={completed:false,native,motion,diagnostics:[],actors:[]};let server:any,retained:any
 try{
  const api=require(path.resolve(option('API')!)),error=console.error.bind(console);t.mock.method(console,'error',(...args:any[])=>{report.diagnostics.push(args.map(String).join(' '));error(...args)})
  server=api.createAuthorityServer({dataPath:path.resolve(option('DATA')!),mapId:'Arcanum1-024-fixed',port:0,tickMs:1000,allowPause:true,soundDirectory:path.resolve('local-data/sound-schemes-v2'),pcMotion:{profile:'selected-source-pc16086-private-walk-v1'},...(motion?{npcMotion:{profile:'source-critter-motion-v1'},npcRun:{profile:'source-critter-scripted-movement-v1'}}:{}),...(native?{nativeCombat:{profile:'declared-source-native-combat-v1',actorId:'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'}}:{})})
  await server.start();clearInterval(server.timer);server.timer=null;await server.setPausedAsync({id:1,type:'pause'});await new Promise<void>(resolve=>setImmediate(resolve))
  const world=server.sourceSpellWorld,engine=server.scripts.engine,checkpoint=()=>sections(server.createCheckpoint()),before=checkpoint(),declaration=JSON.parse(fs.readFileSync(path.join(option('DATA')!,motion?'rules/OriginalNpcMotion.json':'rules/OriginalSourceAttacks.json'),'utf8')),declared=motion?declaration.actors.map((row:any)=>row.actorId):native?declaration.targetIds:declaration.actorIds,actors=[...server.world.entityManager.entities.values()].filter((e:any)=>declared.includes(e.sourcePath)&&e.base.type==='Npc')as any[]
  assert.equal(actors.length,native?1:3);assert.equal(server.createCheckpoint().originalNativeCombat!==null,native)
  if(!native)assert.equal(server.options.nativeCombat,undefined)
  for(const actor of actors){
   let observed:any
   const tx=engine.prepareDraft((draft:any)=>api.withAuthoritySourceDefenderInputs(world,server,actor,draft,(read:any)=>{
    retained=read;assert.equal(read.actor()===actor,true)
    const vitals=read.resources(),state=api.readOriginalSourceActorState(server.resources,actor,draft),worn=[]
    assert.deepEqual(vitals,api.readAuthorityResourceActor(server.resources,actor,draft));assert.deepEqual(read.location(actor),state.location)
    assert.equal(read.intField(actor,0x14f),16);assert.equal(read.intField(actor,0x11a),actor.npc.aiData)
    assert.equal(read.intField(actor,1)>>>0,actor.visual.classes.current.rawId)
    assert.equal(read.intField(actor,0x13)>>>0,state.objectFlags);assert.equal(read.intField(actor,0xda)>>>0,state.critterFlags)
    assert.equal(read.intField(actor,0xdb)>>>0,state.critterFlags2);assert.equal(read.intField(actor,3),actor.base.offset.x);assert.equal(read.intField(actor,4),actor.base.offset.y)
    assert.equal(read.intField(actor,0x1d),vitals.maxHitPoints-vitals.hitPoints);assert.equal(read.intField(actor,0xe2),vitals.maxFatigue-vitals.fatiguePoints)
    const race=read.intArrayField(actor,0xdc,27);if(actor.base.prototype===17256)assert.equal(race,7)
    for(let slot=1000;slot<=1008;slot++){const item=read.targetWorn(slot);if(item){assert.equal(item.item.invLocation,slot);const type=read.intField(item,0x14f);if(type===7){const channels=['damage','fire','electrical','poison','magic'];for(let index=0;index<5;index++){assert.equal(read.intArrayField(item,0x9a,index),item.armor.resistanceAdjustment[channels[index]!]);assert.equal(read.intArrayField(item,0x9b,index),item.armor.magicResistanceAdjustment[channels[index]!])}}worn.push({slot,id:item.sourcePath,type,complexity:read.intField(item,0x60)})}}
    observed={id:actor.sourcePath,prototype:actor.base.prototype,profile:vitals.profile,race,ai:read.intField(actor,0x11a),npcFlags:read.intField(actor,0x118)>>>0,worn,pcFlags:read.controlledPcFlags()}
    assert.equal(observed.npcFlags,server.originalSocial.readFlags(actor.sourcePath,draft).npcFlags>>>0)
    if(native){
     const fields=[1,3,4,9,0x13,0x14,0x14f,0xda,0xdb,0x11a,0x118,0x11d,0x11e,0x1d,0xe2,0xef],actual=fields.map(id=>read.intField(actor,id)),owners=api.readAuthorityServerNativeCombatOwners(server,world)
     api.withAuthorityOriginalSourceAttackInputs(owners.inputs,draft,(old:any)=>{assert.deepEqual(actual,fields.map(id=>old.intField(actor,id)));assert.equal(race,old.intArrayField(actor,0xdc,27));assert.equal(observed.pcFlags,old.controlledPcFlags())},actor)
     observed.nativeParityFields=fields.length
    }
   }),{scriptId:'engine:defender-input-test',line:0})
   tx.rollback();assert.throws(()=>retained.actor(),/expired/);assert.throws(()=>retained.resources(),/expired/);assert.throws(()=>retained.intField(actor,1),/expired/)
   report.actors.push(observed)
  }
  if(!native)assert.equal(report.actors.some((row:any)=>row.worn.length>0),true)
  const actor=native||motion?actors[0]:actors.find(a=>a.base.prototype===17256)
  for(const operation of [(r:any)=>r.intField(actor,2),(r:any)=>r.intArrayField(actor,1,0),(r:any)=>r.intField(server.player,1),(r:any)=>r.targetWorn(999),(r:any)=>r.intArrayField(actor,0xdc,-1),(_r:any)=>Promise.resolve()]){
   assert.throws(()=>engine.prepareDraft((draft:any)=>{draft.setSharedFlag('arcanum',3000,1);try{api.withAuthoritySourceDefenderInputs(world,server,actor,draft,operation)}catch{}},{scriptId:'engine:defender-fault-test',line:0}))
   assert.deepEqual(checkpoint(),before)
  }
  report.rollback=true;report.readOnlyCheckpointSections=Object.keys(before).length
  const saved=server.createCheckpoint(),restored=server.validateCheckpoint(saved);server.applyCheckpoint(restored);assert.deepEqual(checkpoint(),before);report.restore=true
  if(motion){
   const objects={poses:new Map(),flags:new Map(),nativePlayer:server.player},blocked=(player:any)=>server.checkpointLocationBlocked(actor.base.location.x,actor.base.location.y,new Map(),{},new Map(),undefined,{},server.map,new Map(),server.map.entityManager.entities,{...objects,nativePlayer:player})
   assert.equal(blocked(server.player),true);assert.throws(()=>blocked(actor),/actual Source player/);report.motionPlacementOwnership=true
  }
  server.assertHealthyWorld();assert.deepEqual(report.diagnostics,[]);report.completed=true
 }finally{
  if(server){await server.stop();report.stopped=true}
  if(retained)assert.throws(()=>retained.controlledPcFlags(),/expired/)
  if(option('REPORT'))fs.writeFileSync(option('REPORT')!,JSON.stringify(report,null,2)+'\n')
 }
})
