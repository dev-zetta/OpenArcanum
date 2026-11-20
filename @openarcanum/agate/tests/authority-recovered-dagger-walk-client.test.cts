// SPDX-License-Identifier: GPL-3.0-or-later
const assert:typeof import('node:assert/strict') = require('node:assert/strict')
const {test} = require('node:test') as typeof import('node:test')
const {fork} = require('node:child_process') as typeof import('node:child_process')
const {once,EventEmitter} = require('node:events') as typeof import('node:events')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const setting = (name:string) => process.env['OPENARCANUM_INDEPENDENT_DAGGER_'+name]

async function loadClient() {
  const {build} = await import('esbuild')
  const output = await build({stdin:{contents:`
    export {default as ClientEngine} from './client/ClientEngine'
    export {default as AuthorityClient} from './client/network/AuthorityClient'
  `,resolveDir:path.resolve('@openarcanum/agate/src')},bundle:true,platform:'node',format:'cjs',target:'node24',write:false,
    external:['electron','workerpool'],loader:{'.glsl':'text'}})
  const filename = path.join(__dirname,'recovered-dagger-client.cjs')
  const compiled = new Module(filename,module) as InstanceType<typeof Module>&{_compile(text:string,filename:string):void}
  compiled.filename = filename
  compiled.paths = module.paths
  compiled._compile(output.outputFiles[0]!.text,filename)
  return compiled.exports
}

for(const [mode,label,inputSetting,spendsFatigue] of [
  ['walk','Walk','ARMED_WALK_INPUT',false],
  ['run','Run','ARMED_RUN_INPUT',false],
  ['run','Run','ARMED_RUN_FATIGUE_INPUT',true],
] as const)test(`the recovered dagger stays drawn during ${label}${spendsFatigue?' that spends fatigue':''} and hits on the first NPC click after arrival`,{
  skip: !setting(inputSetting), timeout: spendsFatigue?900000:360000,
},async t=>{
  const input = setting(inputSetting), api = setting('API'), data = setting('RECOVERED_EQUIP_DATA')
  const itemId = setting('WEAPON'), targetId = setting('ACTOR')
  assert.ok(input&&api&&data&&itemId&&targetId,'the local save and its matching campaign fixture are required')
  const {ClientEngine,AuthorityClient} = await loadClient()
  // The desktop authority and client normally have independent heaps.
  const host = fork(path.join(__dirname,'fixtures/recovered-dagger-authority.cts'),[api,data,input,targetId],{
    execArgv:['--max-old-space-size=512','--max-semi-space-size=8'],stdio:['ignore','inherit','inherit','ipc'],
  })
  t.after(()=>{if(host.exitCode===null&&host.signalCode===null)host.kill()})
  const exited = once(host,'exit')
  const receive = async () => {
    const reply = await Promise.race([once(host,'message').then(([reply])=>reply),
      exited.then(([code,signal])=>{throw new Error('Campaign authority exited before replying: '+(signal??code))})])
    assert.equal(reply.error,undefined,reply.error)
    return reply
  }
  const read = async (action='state',elapsed?:number) => {
    const reply = receive()
    host.send({action,elapsed})
    return (await reply).state
  }
  const client = Object.create(ClientEngine.prototype)
  let owner:InstanceType<typeof AuthorityClient>|undefined
  try {
    const {session} = await receive(), protocolErrors:string[] = []
    Object.assign(client,{options:{standaloneMode:true},gameEngine:{events:new EventEmitter()},ready:true,stopped:false,player:{id:'0'}})
    const apply = (frame:import('../src/client/ClientTypes').AuthoritySnapshot) => {
      client.authorityState=frame
      client.combatSession?.observe(frame.combat,frame)
      const pending = client.movement, command = frame.actors.find(actor=>actor.id===client.player.id)?.lastCommand
      if(!pending||!command||command.id!==pending.commandId)return
      // The received snapshot settles movement immediately in the headless client.
      if(command.status==='completed'){
        client.movement=null
        pending.resolve({commandId:command.id,path:pending.path})
      }else if(command.status==='interrupted'){
        client.movement=null
        pending.reject(new Error(command.message??'Campaign movement interrupted'))
      }
    }
    client.applyAuthoritySnapshot=apply
    owner = client.authority = new AuthorityClient(session,{onSnapshot:apply,onError:(error:Error)=>protocolErrors.push(error.message)})
    await owner.start()
    client.activeMapEpoch=client.authorityState.mapEpoch
    await owner.pause(client.player.id)
    await owner.load(client.player.id)
    await owner.resume(client.player.id)
    await client.refreshCombat()
    const loaded = await read()
    assert.equal(loaded.weapon,itemId)
    assert.equal(loaded.stance,false)
    assert.ok(loaded.clock>176400000,'both original decay deadlines have passed')

    const submitMove = owner.move.bind(owner)
    let moveReply:Promise<{status:string}>|undefined
    owner.move = (...args:unknown[]) => moveReply=submitMove(...args)
    const submittedMove = () => moveReply
    const move = async (destination:readonly [number,number],armed:boolean,gait:'walk'|'run'='walk') => {
      client.setMovementMode(gait)
      let complete = false, failure:unknown, sawGait = false
      moveReply=undefined
      const arrival = client.moveAuthoritativePlayer([...destination]).then(()=>{complete=true},(error:unknown)=>{failure=error;complete=true})
      const acknowledgement = submittedMove()
      if(!acknowledgement)await arrival
      if(failure)throw failure
      assert.ok(acknowledgement,'client did not submit movement')
      assert.equal((await acknowledgement).status,'accepted')
      assert.ok(client.movement,'client did not retain the accepted movement')
      for(let i=0;i<90&&!complete;i++){
        const frame = await read('step',sawGait?250:50)
        assert.equal(frame.stance,armed)
        assert.equal(frame.weapon,itemId)
        if(frame.pose.animation?.mode===gait)sawGait=true
      }
      if(failure)throw failure
      assert.equal(complete,true,`campaign ${gait} did not settle`)
      await arrival
      assert.equal(sawGait,true,`expected a native ${gait} pose`)
    }
    const origin:[number,number] = loaded.position
    // The corridor north of the recovered save allows five tile crossings.
    const approach:[number,number] = spendsFatigue?[origin[0],origin[1]-5]:[origin[0]-1,origin[1]]
    await move(approach,false,spendsFatigue?'run':'walk')
    await owner.combatMode(client.player.id,true,client.authorityState.revision)
    const departure = spendsFatigue?await read():undefined
    if(departure)assert.deepEqual(departure.position,approach)
    await move(origin,true,mode)
    const arrived = await read()
    assert.deepEqual(arrived.position,origin)
    assert.equal(arrived.stance,true)
    assert.equal(arrived.weapon,itemId)
    assert.equal(arrived.activeStrikes,0)
    assert.equal(arrived.pose.animation,null)
    if(departure){
      assert.equal(arrived.playerVitals.life,'conscious')
      assert.equal(arrived.playerVitals.fatiguePoints,departure.playerVitals.fatiguePoints-1)
      assert.equal(arrived.playerVitals.fatigueSequence,departure.playerVitals.fatigueSequence+1)
      console.info('Armed Run spent one fatigue point before arrival')
    }

    const clicks:string[] = []
    const attack = client.attackTarget.bind(client)
    let attackRequest:Promise<{phase:string}>|undefined
    client.attackTarget = (id:string) => {clicks.push(id);return attackRequest=attack(id)}
    client.onObjectClick({data:{sourcePath:targetId}})
    for(let i=0;i<200&&!attackRequest;i++)await new Promise(resolve=>setTimeout(resolve,5))
    assert.ok(attackRequest,'the first NPC click did not submit an attack')
    assert.equal((await attackRequest).phase,'attacking')
    assert.deepEqual(clicks,[targetId])
    let frame = await read(), contact:typeof frame|undefined, seeded=false
    assert.deepEqual(frame.vitals,arrived.vitals)
    for(let i=0;i<110&&frame.activeStrikes;i++){
      frame=await read('step',contact?250:15)
      const pose = frame.pose.attack
      if(pose?.weapon===2&&pose.frame<3){
        assert.deepEqual(frame.vitals,arrived.vitals)
        if(pose.frame===2&&!seeded){await read('seed');seeded=true}
      }
      if(!contact&&pose?.weapon===2&&pose.frame===3)contact=frame
    }
    assert.equal(frame.activeStrikes,0)
    assert.equal(frame.weapon,itemId)
    assert.ok(contact,'expected contact from the recovered dagger')
    const damage=arrived.vitals.hitPoints-contact.vitals.hitPoints, fatigue=arrived.vitals.fatiguePoints-contact.vitals.fatiguePoints
    assert.deepEqual([damage,fatigue],[2,1])
    assert.deepEqual(frame.vitals,contact.vitals)
    assert.deepEqual(protocolErrors,[])
    const report=setting('REPORT')
    if(report)fs.writeFileSync(report,JSON.stringify({itemId,targetId,approach,arrival:origin,
      ...(departure?{runFatigueBefore:departure.playerVitals.fatiguePoints,runFatigueAfter:arrived.playerVitals.fatiguePoints}:{}),
      ['armed'+label]:true,clicks:clicks.length,frame:3,damage,fatigue,authorityCpuMs:frame.cpuMs},null,2)+'\n')
  } finally {
    client.combatSession?.dispose()
    owner?.close()
    if(host.connected)host.send({action:'stop'})
    await exited
  }
  assert.deepEqual(await exited,[0,null])
})

export type {}
