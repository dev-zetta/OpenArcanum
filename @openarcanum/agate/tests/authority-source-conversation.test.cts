// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original data. No retail dialogue text or media is redistributed.
const assert:typeof import('node:assert/strict')=require('node:assert/strict')
const {test}=require('node:test') as typeof import('node:test')
const fs=require('node:fs') as typeof import('node:fs'),path=require('node:path') as typeof import('node:path'),Module=require('node:module') as typeof import('node:module')
const {createHash}=require('node:crypto') as typeof import('node:crypto'),{io}=require('socket.io-client') as typeof import('socket.io-client')
const targetId='Arcanum1-024-fixed/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json'
const job=()=>new Promise<void>(resolve=>setImmediate(resolve))
const canonical=(v:any):any=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v
const sections=(v:any)=>Object.fromEntries(Object.keys(v).filter(k=>k!=='savedAt').sort().map(k=>[k,createHash('sha256').update(JSON.stringify(canonical(v[k]))).digest('hex')]))
async function bounded<T>(operation:Promise<T>):Promise<T>{let timer:ReturnType<typeof setTimeout>|undefined;try{return await Promise.race([operation,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Source dialogue delivery timed out')),10000)})])}finally{clearTimeout(timer)}}
test('independent Source Sogg conversation uses real owners, private UI, production turns and original recruitment',
 {skip:process.env.OPENARCANUM_SOURCE_CONVERSATION!=='1',timeout:270000},async t=>{
 const root=path.resolve(__dirname,'../../..'),data=process.env.OPENARCANUM_SOURCE_CONVERSATION_DATA;assert.ok(data,'Provide the original Source follower scene')
 const {build}=await import('esbuild'),built=await build({stdin:{contents:"export {createAuthorityServer} from './server/authority/AuthorityServer';export {default as AuthorityClient} from './client/network/AuthorityClient';export {default as ConversationSession} from './client/ConversationSession';export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",resolveDir:path.join(root,'@openarcanum/agate/src'),sourcefile:'source-conversation-tests.ts'},bundle:true,write:false,platform:'node',format:'cjs',target:'node24',external:['electron','workerpool'],loader:{'.glsl':'text'}})
 const mod=new Module(__filename+'.bundle.cjs',module) as any;mod.filename=__filename+'.bundle.cjs';mod.paths=module.paths;mod._compile(built.outputFiles[0].text,mod.filename)
 const api=mod.exports as any,server=api.createAuthorityServer({dataPath:path.resolve(data),mapId:'Arcanum1-024-fixed',port:0,tickMs:1000,allowPause:true,soundDirectory:path.join(root,'local-data/sound-schemes-v2'),pcMotion:{profile:'selected-source-pc16086-private-walk-v1'}}),
  pending=new Set<any>(),clients:any[]=[],diagnostics:string[]=[],oldError=console.error,report:any={completed:false,scope:'Actual original Sogg1644 Dialog9 and original DLG recruitment; independent Source player/NPC owners with actual client sockets and ConversationSession presentation adapter. Not desktop, Wine, voiced audio or campaign acceptance.'}
 console.error=(...args:any[])=>{diagnostics.push(args.map(String).join(' '));oldError(...args)}
 const detail=(e:any,depth=0):any=>e&&depth<5?{message:String(e.message),stack:String(e.stack).slice(0,2400),cause:detail(e.cause,depth+1),errors:e.errors?.slice(0,6).map((v:any)=>detail(v,depth+1))}:undefined
 try{
  const session=await server.start();clearInterval(server.timer);server.timer=null
  let ui:any=null,dialogue:any=null,retired:any=null,disconnects=0
  const pages:any[]=[],observerPages:any[]=[],images:any[]=[]
  const connect=async()=>{
   const client=new api.AuthorityClient({url:session.url,token:session.ownerToken,protocolVersion:api.AUTHORITY_PROTOCOL_VERSION},{
    onSnapshot(snapshot:any){if(ui?.authority===client){ui.authorityState=snapshot;dialogue.observe(snapshot,snapshot.actors.find((a:any)=>a.id==='0'))}},
    onScriptedConversation(event:any){pages.push(event);if(ui?.authority===client)dialogue.receiveScripted(event.result,event.revision)},
    onError(e:any){if(client===retired&&String(e)==='Error: Local server disconnected: io server disconnect'){disconnects++;return}diagnostics.push(String(e))},
   });clients.push(client);const joined=await client.start();return{client,joined}
  }
  let owner=await connect();assert.equal((await owner.client.pause('0')).ok,true);await job()
  const observer=io(session.url,{auth:{version:api.AUTHORITY_PROTOCOL_VERSION,token:session.observerToken},transports:['websocket'],autoConnect:false,reconnection:false});clients.push(observer)
  observer.on('authority:snapshot',s=>images.push(s));observer.on('authority:scripted-conversation',e=>observerPages.push(e))
  await bounded(new Promise<void>((resolve,reject)=>{observer.once('connect',resolve);observer.once('connect_error',reject);observer.connect()}));assert.equal((await observer.timeout(3000).emitWithAck('authority:join',{version:api.AUTHORITY_PROTOCOL_VERSION})).role,'observer')
  const pc=server.player,world=server.sourceSpellWorld,engine=server.scripts.engine,speaker=[...server.world.entityManager.entities.values()].find((a:any)=>a.sourcePath===targetId) as any
  assert.ok(speaker);assert.equal(server.options.nativeCombat,undefined);assert.equal(server.createCheckpoint().originalNativeCombat,null);assert.equal(server.originalSocial.leaderId(targetId),null)
  assert.equal((await owner.client.resume('0')).ok,true);assert.equal((await owner.client.buyAttribute('0','charisma',owner.client.snapshot.revision)).ok,true);assert.equal((await owner.client.pause('0')).ok,true);await job()
  // Establish a genuine different starting orientation through goal53, so
  // opening must exercise both actual facing writers rather than a no-op.
  const seed=engine.prepareHostDraft((d:any)=>{const word=server.ai.originalCurrentAid(targetId);assert.equal(world.requestActorAnimationTurn(targetId,((word>>>11&7)+2)&7,d).registered,true)})
  pending.add(seed);seed.commit();seed.flushEffects();pending.delete(seed);assert.deepEqual(seed.publicationErrors,[])
  assert.equal((await owner.client.resume('0')).ok,true)
  for(let i=0;world.followerTurnActive(targetId)&&i<8;i++){await server.advanceSimulationAsync(server.scriptTickAt+25);await job();server.assertHealthyWorld()}
  assert.equal(world.followerTurnActive(targetId),false);assert.equal((await owner.client.pause('0')).ok,true);await job();report.realSpeakerTurnSetup=true
  const digest=()=>sections(server.createCheckpoint()),before=digest(),openingSave=server.createCheckpoint(),prepare=()=>engine.prepare({scriptId:'arcanum:1644',attachmentId:targetId+'#9',attachmentPoint:9,entryLine:0,triggererId:pc.id,attacheeId:targetId,playerId:pc.id})
  const openingFault=engine.prepareHostDraft((d:any)=>{d.invoke({scriptId:'arcanum:1644',attachmentId:targetId+'#9',attachmentPoint:9,entryLine:0,triggererId:pc.id,attacheeId:targetId,playerId:pc.id});d.enlist({apply(){throw Error('owned Source opening late fault')},rollback(){}})})
  pending.add(openingFault);assert.throws(()=>openingFault.commit(),/owned Source opening late fault/);pending.delete(openingFault);await job();assert.deepEqual(digest(),before);assert.equal(pages.length,0);report.openingLateFaultRollback=Object.keys(before).length
  const unsupportedId='Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
  assert.throws(()=>engine.prepare({scriptId:'arcanum:1329',attachmentId:unsupportedId+'#9',attachmentPoint:9,entryLine:0,triggererId:pc.id,attacheeId:unsupportedId,playerId:pc.id}),/genuine independent ART\/pose enrollment/)
  await job();assert.deepEqual(digest(),before);assert.equal(pages.length,0);report.missingSpeakerWriterRollback=Object.keys(before).length
  const undo=prepare();pending.add(undo);undo.commit();assert.ok(server.originalConversations.active);assert.equal(pages.length,0);undo.rollback();pending.delete(undo);await job();assert.deepEqual(digest(),before);report.openingCommittedUndo=Object.keys(before).length
  const expired=prepare();pending.add(expired);const connection=server.io.sockets.sockets.get(owner.client.socket.id);assert.ok(connection);retired=owner.client;connection.disconnect(true)
  assert.throws(()=>expired.commit(),/owner expired/);pending.delete(expired);await job();assert.deepEqual(digest(),before);assert.equal(server.originalConversations.active,null);assert.equal(pages.length,0);report.expiredOpeningRollback=Object.keys(before).length
  owner=await connect();await job();assert.equal(disconnects,1)
  ui={stopped:false,ready:true,player:{id:pc.id},authority:owner.client,authorityState:owner.client.snapshot,conversationState:null,characterState:null,journalState:null,conversationRequest:null,characterRequest:null,journalRequest:null,
   events:{emit(){}},clearContainerInspection(){},invalidateConversation(){dialogue.invalidate()},getCharacterSession:()=>({apply:()=>null}),
   async useTarget(id:string){const result=await owner.client.use(pc.id,id);assert.equal(result.ok,true,JSON.stringify(result));for(let i=0;server.movement&&i<96;i++){await server.advanceSimulationAsync(server.scriptTickAt+25);await job()}assert.equal(server.movement,null)},
   assertAuthorityCommandReady(){if(ui.stopped||!ui.ready||ui.conversationRequest)throw Error('Source presentation adapter unavailable')},
  }
  dialogue=new api.ConversationSession(ui);dialogue.observe(ui.authorityState,ui.authorityState.actors.find((a:any)=>a.id===pc.id))
  assert.equal((await owner.client.resume('0')).ok,true)
  const automatic=prepare();pending.add(automatic);automatic.commit();automatic.flushEffects();pending.delete(automatic);assert.deepEqual(automatic.publicationErrors,[]);assert.equal(pages.length,0)
  server.publish();for(let i=0;pages.length===0&&i<8;i++){await job();await new Promise(resolve=>setTimeout(resolve,10))}
  assert.equal(pages.length,1);assert.equal(pages[0].connectionId,owner.joined.conversationConnectionId);assert.equal(ui.conversationState.status,'ready');assert.equal(ui.conversationState.nodeId,'1');assert.equal(observerPages.length,0)
  assert.equal(JSON.stringify(images).includes(pages[0].result.text),false);report.automaticSourcePage=true
  await dialogue.close();assert.equal(server.originalConversations.active,null);assert.equal((await owner.client.pause('0')).ok,true);await job()
  server.applyCheckpoint(server.validateCheckpoint(openingSave));server.publish();await job();await new Promise(resolve=>setTimeout(resolve,10));assert.deepEqual(digest(),before);report.automaticPageRestore=Object.keys(before).length
  assert.equal((await owner.client.resume('0')).ok,true)
  const first=await dialogue.begin(targetId);assert.equal(first.status,'ready');assert.equal(first.nodeId,'1');assert.equal(first.speaker,'Sogg Mead Mug');assert.equal(observerPages.length,0);assert.equal(JSON.stringify(images).includes(first.text),false);report.publicSourceTalk=true;report.privatePage=true
  const cells=world.animationSchedulerView().cells;report.openingTurnLanes=cells.filter((c:any)=>c.lane==='pc-turn'||c.subject===targetId&&c.lane==='turn').map((c:any)=>c.lane)
  assert.ok(report.openingTurnLanes.includes('pc-turn'));assert.ok(report.openingTurnLanes.includes('turn'))
  const firstRevision=first.revision,conversationId=first.conversationId
  await server.advanceSimulationAsync(server.scriptTickAt+25);await job();await new Promise(resolve=>setTimeout(resolve,10));server.assertHealthyWorld();assert.equal(ui.conversationState.status,'ready')
  await assert.rejects(owner.client.reply(pc.id,targetId,conversationId,'2',firstRevision),{code:'STALE_REVISION'});report.staleReplyRejected=true
  report.nodes=[]
  for(const [optionId,node]of [['2','27'],['29','41'],['43','60'],['61','73'],['74',null]]){
   assert.ok(ui.conversationState.options.some((o:any)=>o.id===optionId));const next=await dialogue.reply(optionId)
   if(node===null)assert.equal(next.status,'closed');else{assert.equal(next.status,'ready');assert.equal(next.nodeId,node);await server.advanceSimulationAsync(server.scriptTickAt+25);await job();await new Promise(resolve=>setTimeout(resolve,10));server.assertHealthyWorld()}
   report.nodes.push(next.nodeId??null)
  }
  assert.equal(server.originalSocial.leaderId(targetId),'0');assert.equal(server.originalConversations.active,null);assert.equal(observerPages.length,0);report.originalRecruitment=true;report.realConversationSession=true
  for(let i=0;i<6;i++){await server.advanceSimulationAsync(server.scriptTickAt+25);await job();server.assertHealthyWorld()}
  assert.equal((await owner.client.pause('0')).ok,true);await job();const saved=server.createCheckpoint(),savedDigest=digest();assert.equal(saved.originalNativeCombat,null);server.applyCheckpoint(server.validateCheckpoint(saved));await job();assert.deepEqual(digest(),savedDigest);report.postRecruitmentRestore=Object.keys(savedDigest).length
  assert.equal(diagnostics.length,0);report.completed=true
 }catch(e){report.error=detail(e);report.worldFault=detail(server.worldFault);throw e}
 finally{
  try{for(const tx of pending)tx.rollback()}finally{for(const client of clients)client.close();try{await server.stop()}finally{console.error=oldError}}
  assert.equal(server.world.entityManager.entities.size,0);assert.equal(server.timer,null);report.teardown=true;report.diagnostics=diagnostics
  if(process.env.OPENARCANUM_SOURCE_CONVERSATION_REPORT)fs.writeFileSync(process.env.OPENARCANUM_SOURCE_CONVERSATION_REPORT,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  t.diagnostic(JSON.stringify(report))
 }
})
