// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const {test} = require('node:test') as typeof import('node:test')
const path: typeof import('node:path') = require('node:path')

const mapId = 'Arcanum1-024-fixed'
const setting = (name: string) => process.env['OPENARCANUM_INDEPENDENT_DAGGER_'+name]
const startServer = async (data: string) => {
  const api = require(path.resolve(setting('API')!))
  const server = api.createAuthorityServer({dataPath:path.resolve(data),mapId,port:0,tickMs:1000,allowPause:true,
    soundDirectory:path.resolve('local-data/sound-schemes-v2'),pcMotion:{profile:'selected-source-pc16086-private-walk-v1'}})
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  return {api,server}
}

test('the original dagger can be taken, equipped, restored and unequipped', {
  skip: !setting('EQUIP_DATA'), timeout: 270000,
}, async () => {
  const {api,server} = await startServer(setting('EQUIP_DATA')!)
  try {
    const targetId = setting('CONTAINER')!, itemId = setting('WEAPON')!
    const command = (id:number,type:string) => ({id,type,targetId,itemId,slot:'weapon',version:api.AUTHORITY_PROTOCOL_VERSION,
      expectedRevision:server.revision,scriptEpoch:server.scriptEpoch})
    assert.equal(server.changeEquipment(command(1,'equip')).ok,false)
    const inspected = server.inspectContainer(command(2,'inspect'))
    assert.equal(inspected.ok,true,JSON.stringify(inspected))
    assert.ok(inspected.result.items.some((item:{id:string}) => item.id === itemId))
    const taken = server.transferItem(command(3,'take'))
    assert.equal(taken.ok,true,JSON.stringify(taken))
    const equip = server.changeEquipment(command(4,'equip'))
    assert.equal(equip.ok,true,JSON.stringify(equip))
    const weapon = equip.result.inventory.equipment.weapon
    assert.equal(weapon.itemId,itemId)
    assert.deepEqual(weapon.damage,[1,4])
    assert.deepEqual(weapon.fatigue,[1,2])
    assert.equal(weapon.speedFactor,10)
    assert.equal(weapon.minStrength,3)
    const mode = server.changeEquipment({...command(5,'combat-mode'),enabled:true})
    assert.equal(mode.ok,true,JSON.stringify(mode))
    assert.equal(mode.result.inventory.equipment.combatMode,true)
    await server.setPausedAsync({id:6,type:'pause'})
    const saved = server.createCheckpoint()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    assert.equal(server.equipment.view().weapon.itemId,itemId)
    await server.setPausedAsync({id:7,type:'resume'})
    const unequip = server.changeEquipment(command(8,'unequip'))
    assert.equal(unequip.ok,true,JSON.stringify(unequip))
    assert.equal(unequip.result.inventory.equipment.weapon,undefined)
    assert.ok(unequip.result.inventory.items.some((item:{id:string}) => item.id === itemId))
    server.assertHealthyWorld()
  } finally { await server.stop() }
})
