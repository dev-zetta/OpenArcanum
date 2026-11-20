// SPDX-License-Identifier: GPL-3.0-or-later
const path = require('node:path') as typeof import('node:path')

async function run() {
  const [apiPath,dataPath,checkpointPath,targetId] = process.argv.slice(2)
  const api = require(path.resolve(apiPath!))
  const server = api.createAuthorityServer({dataPath:path.resolve(dataPath!),checkpointPath,
    mapId:'Arcanum1-024-fixed',port:0,tickMs:1000,allowPause:true,
    soundDirectory:path.resolve('local-data/sound-schemes-v2'),pcMotion:{profile:'selected-source-pc16086-private-walk-v1'}})
  process.once('disconnect',()=>{void server.stop()})
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  const player = server.player, world = server.sourceSpellWorld
  type AuthorityEntity = import('../../src/server/authority/AuthorityTypes').AuthorityEntity
  const entities:Iterable<AuthorityEntity> = server.world.entityManager.entities.values()
  const target = [...entities].find(entity=>entity.sourcePath===targetId)
  if(!target||!server.hasIndependentNpcMelee(target))throw new Error('Expected an independently enrolled campaign defender')
  let now = server.scriptTickAt
  const state = () => {
    const cpu = process.cpuUsage()
    return {position:[player.base.location.x,player.base.location.y],clock:server.scripts.clockMs,
      stance:api.readAuthorityOriginalPcCombatMode(world,player)?.enabled,
      weapon:server.equipment.view().weapon?.itemId,pose:server.pcMotionOwner.sourcePose(),
      activeStrikes:api.readAuthorityOriginalSourcePcAttackRequest(world,player).length,
      vitals:api.readAuthorityResourceActor(server.resources,target),playerVitals:api.readAuthorityResourceActor(server.resources,player),
      cpuMs:Math.round((cpu.user+cpu.system)/1000)}
  }
  process.on('message',async (message:{action:string;elapsed?:number})=>{
    try {
      if(message.action==='stop'){
        await server.stop()
        process.disconnect?.()
        return
      }
      if(message.action==='step'){
        now = Math.max(now,server.scriptTickAt)+message.elapsed!
        await server.advanceSimulationAsync(now)
        await new Promise<void>(resolve=>setImmediate(resolve))
      }else if(message.action==='seed'){
        const tx=server.scripts.engine.prepareDraft((draft:import('../../src/shared/scripting/ScriptApi').ScriptTransactionDraft)=>
          draft.seedOriginalRandom(92),{scriptId:'engine:recovered-dagger-armed-walk',line:0})
        tx.commit()
        tx.flushEffects()
        if(tx.publicationErrors.length)throw new Error('Could not publish the deterministic strike seed')
      }
      server.assertHealthyWorld()
      process.send?.({state:state()})
    }catch(error){process.send?.({error:error instanceof Error?error.message:String(error)})}
  })
  process.send?.({session:{url:session.url,token:session.ownerToken,protocolVersion:api.AUTHORITY_PROTOCOL_VERSION}})
}

void run().catch(error=>{
  process.send?.({error:error instanceof Error?error.message:String(error)})
  process.exitCode=1
  process.disconnect?.()
})

export type {}
