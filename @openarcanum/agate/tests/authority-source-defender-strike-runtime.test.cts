// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data strike. The fixture authors only the module PC spawn;
// NPC originals, rolls, actor placements and checkpoints are not patched live.
const assert:typeof import('node:assert/strict')=require('node:assert/strict')
const {test}=require('node:test')as typeof import('node:test')
const fs=require('node:fs')as typeof import('node:fs'),path=require('node:path')as typeof import('node:path'),crypto=require('node:crypto')as typeof import('node:crypto')
const {io}=require('socket.io-client')as typeof import('socket.io-client')
const option=(key:string)=>process.env['OPENARCANUM_DEFENDER_STRIKE_'+key]
const job=()=>new Promise<void>(resolve=>setImmediate(resolve))
const canonical=(v:any):any=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v
const sections=(v:any)=>Object.fromEntries(Object.keys(v).filter(k=>k!=='savedAt').sort().map(k=>[k,crypto.createHash('sha256').update(JSON.stringify(canonical(v[k]))).digest('hex')]))
test('original player strike uses independent defender reads through damage, cancellation and restore',{skip:option('ENABLED')!=='1',timeout:270000},async t=>{
 const report:any={completed:false,diagnostics:[],trace:[]};let server:any,socket:any,pending:any
 try{
  const api=require(path.resolve(option('API')!)),error=console.error.bind(console);let now=performance.now(),id=0
  t.mock.method(performance,'now',()=>now);t.mock.method(console,'error',(...args:any[])=>{report.diagnostics.push(args.map(String).join(' '));error(...args)})
  server=api.createAuthorityServer({dataPath:path.resolve(option('DATA')!),checkpointPath:path.resolve(option('INPUT')??option('SAVE')!),mapId:'Arcanum1-024-fixed',port:0,tickMs:1000,allowPause:true,soundDirectory:path.resolve('local-data/sound-schemes-v2'),pcMotion:{profile:'selected-source-pc16086-private-walk-v1'},nativeCombat:{profile:'declared-source-native-combat-v1',actorId:'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'}})
  const connection=await server.start();clearInterval(server.timer);server.timer=null;await server.setPausedAsync({id:1,type:'pause'});await job()
  const world=server.sourceSpellWorld,pc=server.player,engine=server.scripts.engine,target=[...server.world.entityManager.entities.values()].find((e:any)=>e.sourcePath==='Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json')as any,
   vitals=()=>api.readAuthorityResourceActor(server.resources,target),rows=()=>api.readAuthorityOriginalSourcePcAttackRequest(world,pc),
   advance=async()=>{now=Math.max(now,server.scriptTickAt+250);await server.advanceSimulationAsync(now);await job();server.assertHealthyWorld()},
   commit=(tx:any)=>{pending=tx;tx.commit();pending=null;tx.flushEffects();assert.deepEqual(tx.publicationErrors,[])}
  assert.ok(target);report.initial={player:[pc.base.location.x,pc.base.location.y],target:[target.base.location.x,target.base.location.y],vitals:vitals(),xp:server.progression.checkpointState().experiencePoints,fate:world.sourcePcFateState(pc)}
  assert.equal(Math.max(Math.abs(pc.base.location.x-target.base.location.x),Math.abs(pc.base.location.y-target.base.location.y)),2)
  if(!option('INPUT')){
   commit(engine.prepare({scriptId:'owned:defender-strike-reward',entryLine:0,attachmentPoint:1,triggererId:'0',attacheeId:null,extraId:null,playerId:'0'}));await job()
   commit(engine.prepareDraft((draft:any)=>{const result=api.performAuthorityOriginalSourceFateCommand(world,pc,2,'select',draft);assert.equal(result.nativeReturn,1)},{scriptId:'engine:owned-fate-selection',line:0}));await job()
  }
  socket=io(connection.url,{auth:{version:api.AUTHORITY_PROTOCOL_VERSION,token:connection.ownerToken},autoConnect:false,reconnection:false,forceNew:true,transports:['websocket'],timeout:5000})
  await new Promise<void>((resolve,reject)=>{socket.once('connect',resolve);socket.once('connect_error',reject);socket.connect()})
  const joined=await socket.timeout(12000).emitWithAck('authority:join',{version:api.AUTHORITY_PROTOCOL_VERSION});assert.equal(joined.ok,true);id=joined.nextCommandId??1
  const command=async(type:string,fields:any={})=>{const result=await socket.timeout(120000).emitWithAck('authority:command',{version:api.AUTHORITY_PROTOCOL_VERSION,id:id++,actorId:'0',type,mapEpoch:server.mapEpoch,...fields});assert.equal(result.ok,true,JSON.stringify(result));await job();return result},
   action=(type:string,fields:any={})=>command(type,{...fields,expectedRevision:server.revision,scriptEpoch:server.scriptEpoch}),combat=async()=>(await command('combat')).result
  if(option('INPUT')){
   const saved=JSON.parse(fs.readFileSync(option('INPUT')!,'utf8'));await command('load');assert.deepEqual(sections(server.createCheckpoint()),sections(saved))
   report.checkpointSections=Object.keys(sections(saved)).length;report.freshRestored=true;report.after={vitals:vitals(),xp:server.progression.checkpointState().experiencePoints,fate:world.sourcePcFateState(pc)}
   await command('resume');await advance();await command('pause');server.assertHealthyWorld();assert.deepEqual(report.diagnostics,[]);report.continued=true;report.completed=true;return
  }
  await command('resume');await action('combat-mode',{enabled:true});await action('attack',{targetId:target.id})
  for(let n=0;n<120;n++){
   await advance();const word=api.readAuthorityOriginalCurrentAid(world.sourceAttackCurrentAidOwner(),pc),goals=rows()[0]?.state.frames.map((f:any)=>f.goal)??[],pose=world.pcMotion.sourcePose()
   const row={n,player:[pc.base.location.x,pc.base.location.y],word,goals,hp:vitals().hitPoints,ft:vitals().fatiguePoints};report.trace.push(row)
   if(goals.includes(61))report.approached=true;if(goals.includes(19))report.reachedStrike=true;if([20,21].includes(word>>>6&31))report.animatedStrike=true
   if(vitals().hitPoints<report.initial.vitals.hitPoints){report.hit=true;break}
  }
  assert.equal(report.reachedStrike,true);assert.equal(report.animatedStrike,true);assert.equal(report.hit,true)
  for(let n=0;n<60&&rows().length;n++){const view=await combat();if(view.canCancel){await action('cancel-attack');break}await advance()}
  assert.equal(rows().length,0);await command('pause');assert.deepEqual(world.pcMotion.sourcePose().screenOffset,[0,0])
  await command('save');const saved=JSON.parse(fs.readFileSync(option('SAVE')!,'utf8')),before=sections(saved);report.after={vitals:vitals(),xp:server.progression.checkpointState().experiencePoints,fate:world.sourcePcFateState(pc)}
  assert.ok(report.after.xp>report.initial.xp);assert.ok(report.after.vitals.hitPoints<report.initial.vitals.hitPoints)
  await command('load');assert.deepEqual(sections(server.createCheckpoint()),before)
  report.checkpointSections=Object.keys(before).length;report.restored=true
  report.checkpointSha256=crypto.createHash('sha256').update(fs.readFileSync(option('SAVE')!)).digest('hex')
  server.assertHealthyWorld();assert.deepEqual(report.diagnostics,[]);report.completed=true
 }finally{
  pending?.rollback();socket?.disconnect();if(server){await server.stop();assert.equal(server.world.entityManager.entities.size,0);assert.equal(server.assetLoader.archives.length,0);report.stopped=true}
  if(option('REPORT'))fs.writeFileSync(option('REPORT')!,JSON.stringify(report,null,2)+'\n')
 }
})
