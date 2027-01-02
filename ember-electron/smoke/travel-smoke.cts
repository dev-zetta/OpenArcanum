// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const {
  CAMP_MAP,
  EXPEDITION_MAP,
  CAMP_EXIT_ID,
  RETURN_EXIT_ID,
  CAMP_DOOR_ID,
  SCRIPTED_DOOR_ID,
  EXPEDITION_DOOR_ID,
  ARMORY_ID,
  STORAGE_ID,
  RELIC_BOX_ID,
  RELIC_ID,
  RELIC_LABEL,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
  HOSTILE_ID,
  GUIDE_ID,
  PATROLLER_ID,
  QUEST_ID,
  ENCOUNTER_ID,
  EXPERIENCE_REWARD,
  QUEST_EXPERIENCE_REWARD,
} = require('../../examples/travel-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface TravelSmokeOptions {
  timeout?: number
  testInput?: boolean
  checkpointPath?: string
}

/** Ordinary controls execute one persistent expedition. Reference diagnostics
 * only observe objects; no inventory, actor, RNG or checkpoint payload is forged. */
async function runTravelSmoke(
  contents: WebContents,
  { timeout = 240000, testInput = false, checkpointPath }: TravelSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privacyErrors: string[] = []
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-world-travel',
    nativeInput: testInput,
    nativeInputs: [],
  }
  const gear = [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID],
    portable = [...gear, RELIC_ID]
  let observer: Socket | undefined, lastRead: RendererValue, originalPid: number, originalSocket: string
  const check = (condition: unknown, message: string): void => {
    if (!condition) throw new Error(message)
  }
  async function evaluate(source: string): Promise<RendererValue> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Travel witness exceeded its time limit')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  async function read() {
    const value = await evaluate(`(() => {
      const client=globalThis.AGate?._engine?.client,game=client?.ready?client.getDevelopmentState():null;
      const entities=client?.ready?[...client.world.entityManager.entities.values()]:[];
      const attached=iso=>{for(let node=iso;node;node=node.parent)if(node===client.scene.pixi.stage)return true;return false};
      const describe=entity=>{const visual=entity?.visual?.classes?.current,sprite=visual?.sprite;return {
        id:entity?.sourcePath||entity?.id,mapId:entity?.map?.id,location:entity?.base?[entity.base.location.x,entity.base.location.y]:null,
        off:entity?.scriptOff??false,rendered:!!sprite&&attached(sprite.iso),visible:!!sprite?.iso.visible,
        path:sprite?.path,frame:sprite?.frame,loading:!!sprite?.loading,animation:visual?.animation,
        width:sprite?.iso.texture?.frame?.width||0,height:sprite?.iso.texture?.frame?.height||0}};
      return {error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,checkpoint:client?.checkpointState||null,
        session:{pid:game?.authority?.serverPid,socketId:client?.authority?.socket?.id,connected:!!client?.authority?.socket?.connected},
        player:describe(client?.player),objects:entities.filter(row=>${JSON.stringify([HOSTILE_ID, GUIDE_ID, PATROLLER_ID, ...portable])}.includes(row.sourcePath)).map(describe),
        references:globalThis.__openArcanumTravelSmokeReferences?[...globalThis.__openArcanumTravelSmokeReferences].map(([id,entity])=>({id,
          same: id==='0'?entity===client.player:entities.find(row=>row.sourcePath===id)===entity})):[],
        items:entities.filter(row=>${JSON.stringify(portable)}.includes(row.sourcePath)).map(row=>({id:row.sourcePath,mapId:row.map?.id,
          parent:row.item?.parent,invLocation:row.item?.invLocation,prototype:row.base?.prototype,ground:row.ground??false})),
        controls:{travel:!!document.querySelector('[data-travel-panel]'),travelMap:document.querySelector('[data-travel-map]')?.textContent||'',
          scriptMessage:document.querySelector('[data-script-message]')?.textContent||'',
          groundRows:[...document.querySelectorAll('[data-ground-items] [data-ground-item-id]')].map(row=>row.dataset.groundItemId)}};
    })()`)
    lastRead = value
    return value
  }
  const self = (state: RendererValue) => state.game?.combatPublic?.actors.find(row => row.id === '0')
  const hostile = (state: RendererValue) => state.game?.combatPublic?.actors.find(row => row.id === HOSTILE_ID)
  const held = (state: RendererValue, id: string) => state.game?.inventory?.items.some(row => row.id === id) === true
  const object = (state: RendererValue, id: string) => state.objects.find(row => row.id === id)
  const door = (state: RendererValue, id: string) => state.game?.authority?.doors.find(row => row.id === id)
  const quest = (state: RendererValue) => state.game?.journal?.entries.find(row => row.id === QUEST_ID)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, limit = 30000) {
    console.log(`OPENARCANUM_TRAVEL_STEP ${message}`)
    const end = Math.min(started + timeout, Date.now() + limit)
    while (Date.now() < end) {
      const state = await read()
      check(!state.error, state.error)
      check(privacyErrors.length === 0, privacyErrors[0])
      if (predicate(state)) return state
      await delay(15)
    }
    throw new Error(message)
  }
  async function button(action: string, value: string | null = null, attribute = 'itemId') {
    const end = Math.min(started + timeout, Date.now() + 4000)
    let point: RendererValue,
      previous: string | undefined,
      stableAt = 0
    const stableFor =
      action === 'toggle-combat-mode' ? 150 : ['equip-item', 'increase-attribute'].includes(action) ? 100 : 16
    do {
      point = await evaluate(`(async()=>{
        const button=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>
          ${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attribute)}]===${JSON.stringify(value)});
        if(!button||button.disabled)return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);
        const client=globalThis.AGate?._engine?.client;
        if(!button.isConnected||button.disabled||${JSON.stringify(action)}==='toggle-combat-mode'&&
          (client?.combatState?.status!=='ready'||client?.inventoryState?.status!=='ready'))return null;
        const r=button.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return r.width&&r.height&&document.elementFromPoint(x,y)===button?{x,y}:null;
      })()`)
      const identity = point ? JSON.stringify(point) : undefined
      if (!identity || identity !== previous) {
        previous = identity
        stableAt = Date.now()
      }
      if (point && Date.now() - stableAt >= stableFor) break
      await delay(5)
    } while (Date.now() < end)
    check(point && Date.now() - stableAt >= stableFor, `Native ${action} button is unavailable or unsettled`)
    report.nativeInputs.push({ action, value, ...point, stableMs: Date.now() - stableAt })
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function select(id: string, value: string) {
    await evaluate(`(()=>{const select=document.getElementById(${JSON.stringify(id)});if(!select||![...select.options].some(row=>row.value===${JSON.stringify(value)}))throw new Error('Target option is absent');
      select.value=${JSON.stringify(value)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`)
  }
  async function input(action: string, expression: string, value: string | null = null, attribute = 'itemId') {
    if (testInput) await button(action, value, attribute)
    else await evaluate(expression)
  }
  async function pause(paused: boolean) {
    if ((await read()).game.authority.pause.paused !== paused)
      await input('toggle-pause', `globalThis.AGate._engine.client.setPaused(${paused})`)
    return waitFor(
      state => state.game.authority.pause.paused === paused && state.game.pause.status === 'completed',
      'Pause did not settle the continuous world clock',
    )
  }
  async function checkpoint(action: 'save' | 'load') {
    const before = await read()
    await input(
      action === 'save' ? 'save-checkpoint' : 'load-checkpoint',
      `globalThis.AGate._engine.client.${action === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`,
    )
    return waitFor(
      state =>
        state.checkpoint?.status === 'completed' &&
        state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
        state.game.authority.actor.lastCommand.type === action &&
        state.game.inventory?.status === 'ready' &&
        state.game.character?.status === 'ready' &&
        state.game.combat?.status === 'ready' &&
        state.game.travel?.status === 'ready' &&
        !state.player.loading,
      `World checkpoint ${action} did not settle both maps and the active renderer`,
    )
  }
  function saved() {
    check(checkpointPath, 'Native world checkpoints require an isolated slot')
    return JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
  }
  function continuity(state: RendererValue) {
    check(
      state.session.connected && state.session.pid === originalPid && state.session.socketId === originalSocket,
      'Travel restarted or reconnected the authority session',
    )
    check(
      state.references.length === portable.length + 1 && state.references.every(row => row.same),
      'Travel replaced the retained player or portable ECS objects',
    )
    check(
      state.player.rendered &&
        state.player.visible &&
        !state.player.loading &&
        state.player.width === 48 &&
        state.player.height === 76,
      'Active actor artwork is not attached and ready',
    )
    check(
      state.objects.filter(row => row.mapId !== state.game.map.id).every(row => !row.rendered),
      'An inactive map retained attached entities on the active stage',
    )
  }
  function equipment(state: RendererValue) {
    const view = state.game.inventory?.equipment
    check(
      view?.combatMode &&
        view.slots.find(row => row.slot === 'weapon')?.itemId === SWORD_ID &&
        view.slots.find(row => row.slot === 'torso')?.itemId === ARMOR_ID &&
        view.slots.find(row => row.slot === 'shield')?.itemId === SHIELD_ID,
      'World travel lost committed equipment',
    )
    check(
      gear.every(id => held(state, id)),
      'World travel lost a real carried starter object',
    )
    check(
      state.items.filter(row => gear.includes(row.id)).every(row => row.invLocation === 20 + gear.indexOf(row.id)),
      'Travel rewrote original inventory locations',
    )
  }
  async function inspect(id: string, count?: number) {
    if (testInput) await select('container-target', id)
    await input('inspect-container', `globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)})`)
    return waitFor(
      state =>
        state.game.interaction?.targetId === id &&
        state.game.interaction.inspected &&
        state.game.interaction.status === 'completed' &&
        (count === undefined || state.game.interaction.items.length === count),
      'Container inspection did not use its active-map ownership',
    )
  }
  async function useDoor(id: string) {
    const before = await read()
    if (testInput) await select('door-target', id)
    await input('use-door', `globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)})`)
    return waitFor(
      state =>
        state.game.interaction?.targetId === id &&
        state.game.interaction.status === 'completed' &&
        !state.game.player.moving &&
        state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0),
      'Door Use did not commit its script/default outcome',
    )
  }
  async function talk() {
    if (testInput) await select('conversation-target', GUIDE_ID)
    await input('begin-conversation', `globalThis.AGate._engine.client.beginConversation(${JSON.stringify(GUIDE_ID)})`)
    return waitFor(
      state => state.game.conversation?.status === 'ready' && state.game.conversation.targetId === GUIDE_ID,
      'Guide conversation did not approach its active-map speaker',
    )
  }
  async function reply(optionId: string) {
    await input(
      'reply-conversation',
      `globalThis.AGate._engine.client.replyConversation(${JSON.stringify(optionId)})`,
      optionId,
      'optionId',
    )
    return waitFor(
      state =>
        state.game.conversation?.status === (optionId === 'leave' ? 'closed' : 'ready') &&
        (optionId === 'leave' || state.game.conversation.nodeId === (optionId === 'accept' ? 'active' : 'completed')),
      'Guide reply did not persist its quest stage',
    )
  }
  async function floor(x: number, y: number) {
    if (!testInput) return evaluate(`void globalThis.AGate._engine.client.movePlayerTo([${x},${y}])`)
    const end = Math.min(started + timeout, Date.now() + 4000)
    let point: RendererValue,
      previous: string | undefined,
      stableAt = 0,
      diagnostics: RendererValue
    do {
      const probe = await evaluate(`(()=>{
        const client=globalThis.AGate._engine.client;
        try{client.assertAuthorityCommandReady()}catch(error){return {point:null,busy:error.message}}
        if(client.combatState?.status!=='ready'||client.inventoryState?.status!=='ready')return {point:null,busy:'Private views pending'};
        const sprite=client.map.getTile(${x},${y}).sprite.iso;
        const b=sprite.getBounds(),r=document.querySelector('#render2d').getBoundingClientRect(),s=client.scene.pixi.screen;
        const boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        const probes=[],offsets=[[0,8],[0,0],[0,-8],[-12,8],[12,8],[-18,0],[18,0],[-26,0],[26,0],[-30,0],[30,0]];
        // Search the opaque interior of the procedural diamond. Neighboring
        // rectangular hit areas and the exit sign can cover its center.
        for(let dy=-16;dy<=16;dy+=4)for(let dx=-32;dx<=32;dx+=4)
          if(Math.abs(dx)/39+Math.abs(dy)/20<0.94)offsets.push([dx,dy]);
        for(const [dx,dy] of offsets){
          const x=b.x+b.width/2+dx,y=b.y+b.height/2+dy;
          const px=Math.round(r.left+x*r.width/s.width),py=Math.round(r.top+y*r.height/s.height);
          const hit=boundary.hitTest(x,y),dom=document.elementFromPoint(px,py),data=hit?.data?.data;
          probes.push({dx,dy,x:px,y:py,own:hit===sprite,constructor:hit?.constructor?.name||null,name:hit?.label||hit?.name||null,
            sourcePath:data?.sourcePath||null,type:data?.base?.type||data?.type||null,id:data?.id||null,
            location:data?.location?[data.location.x,data.location.y]:null,parent:hit?.parent?.constructor?.name||null,
            dom:dom?{tag:dom.tagName,id:dom.id}:null});
          if(hit===sprite&&dom===document.querySelector('#render2d'))return {point:{x:px,y:py},bounds:{x:b.x,y:b.y,width:b.width,height:b.height},probes};
        }return {point:null,bounds:{x:b.x,y:b.y,width:b.width,height:b.height},probes};
      })()`)
      point = probe.point
      diagnostics = probe
      const identity = point ? JSON.stringify(point) : undefined
      if (!identity || identity !== previous) {
        previous = identity
        stableAt = Date.now()
      }
      if (point && Date.now() - stableAt >= 100) break
      await delay(5)
    } while (Date.now() < end)
    report.floorProbes ||= []
    report.floorProbes.push({ tile: [x, y], ...diagnostics })
    check(point && Date.now() - stableAt >= 100, 'Native destination floor tile is obscured or unsettled')
    report.nativeInputs.push({ action: 'move-floor', tile: [x, y], ...point, stableMs: Date.now() - stableAt })
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function travel(exitId: string, mapId: string, viaFloor = false) {
    const before = await read(),
      epoch = before.game.travel.mapEpoch
    if (viaFloor) await floor(1, 5)
    else {
      if (testInput) await select('travel-target', exitId)
      await input('travel-to-exit', `globalThis.AGate._engine.client.travelToExit(${JSON.stringify(exitId)})`)
    }
    const state = await waitFor(
      value =>
        value.game.map.id === mapId &&
        value.game.travel?.mapId === mapId &&
        value.game.travel.mapEpoch > epoch &&
        value.game.travel.status === 'ready' &&
        value.game.inventory?.status === 'ready' &&
        value.game.character?.status === 'ready' &&
        value.game.combat?.status === 'ready' &&
        !value.player.loading &&
        !value.game.player.moving,
      'Authored tile exit did not settle its destination map',
    )
    continuity(state)
    equipment(state)
    return state
  }
  function receive(snapshot: RendererValue) {
    const text = JSON.stringify(snapshot)
    if (
      /"(?:rngState|seed|meleeSkill|dodgeSkill|normalResistance|criticalEffects|canCancel|attackable|outcome|completedEncounterIds|inventory|equipment|items|healthDamage|fatigueDamage|experiencePoints|quests|shared|scheduled)"\s*:/.test(
        text,
      ) ||
      gear.some(id => text.includes(id)) ||
      (text.includes(RELIC_ID) && !(snapshot.groundItems || []).some(row => row.id === RELIC_ID))
    )
      privacyErrors.push('Observer received private world ownership, progression, scripts or combat state')
    const allowedPrefix = `${snapshot.mapId}/`
    for (const field of ['npcs', 'doors', 'containers', 'groundItems', 'conversationTargets', 'scriptObjects']) {
      for (const row of snapshot[field] || [])
        if (!row.id.startsWith(allowedPrefix) && !(field === 'groundItems' && row.id === RELIC_ID))
          privacyErrors.push(`Observer received an inactive-map ${field} target`)
    }
    for (const row of snapshot.combat?.actors || [])
      if (row.id !== '0' && !row.id.startsWith(allowedPrefix))
        privacyErrors.push('Observer received an inactive-map combat actor')
    snapshots.push(snapshot)
    if (snapshots.length > 1500) snapshots.shift()
  }
  async function observerReady() {
    const session = await evaluate('globalThis.AGate._engine.client.options.authoritySession')
    observer = io(session.url, {
      auth: { version: 24, token: session.observerToken },
      transports: ['websocket'],
      reconnection: false,
      autoConnect: false,
      forceNew: true,
      timeout: 5000,
    })
    observer.on('authority:snapshot', receive)
    observer.on('authority:presentation', () => privacyErrors.push('Observer received a private script presentation'))
    await new Promise<void>((resolve, reject) => {
      observer!.once('connect', resolve)
      observer!.once('connect_error', reject)
      observer!.connect()
    })
    const joined = await observer.timeout(5000).emitWithAck('authority:join', { version: 24 })
    check(joined?.ok && joined.role === 'observer', 'Travel observer did not join')
    receive(joined.snapshot)
  }
  async function converge(state: RendererValue) {
    const end = Math.min(started + timeout, Date.now() + 4000)
    while (Date.now() < end) {
      check(privacyErrors.length === 0, privacyErrors[0])
      const snapshot = snapshots.find(row => row.revision === state.game.authority.revision)
      if (snapshot) {
        check(
          snapshot.mapId === state.game.map.id &&
            snapshot.mapEpoch === state.game.travel.mapEpoch &&
            JSON.stringify(snapshot.combat) === JSON.stringify(state.game.combatPublic),
          'Observer disagrees with the active map, epoch or combat projection',
        )
        return {
          revision: snapshot.revision,
          mapId: snapshot.mapId,
          mapEpoch: snapshot.mapEpoch,
          privateWorldStateAbsent: true,
        }
      }
      await delay(15)
    }
    throw new Error('Observer missed a committed world snapshot')
  }
  try {
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state =>
        state.game?.ready &&
        state.game.map.id === CAMP_MAP &&
        state.game.travel?.status === 'ready' &&
        state.game.inventory?.status === 'ready' &&
        state.game.combat?.status === 'ready' &&
        state.controls.travel,
      'Owned two-map travel world did not start',
    )
    originalPid = report.initial.session.pid
    originalSocket = report.initial.session.socketId
    await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entities=[...client.world.entityManager.entities.values()];
      globalThis.__openArcanumTravelSmokeReferences=new Map([['0',client.player],...${JSON.stringify(portable)}.map(id=>[id,entities.find(row=>row.sourcePath===id)])]);})()`)
    continuity(await read())
    await observerReady()
    report.preparation = []
    for (const statId of ['strength', 'strength', 'dexterity', 'dexterity', 'dexterity']) {
      const before = await waitFor(
        state => state.game.character?.status === 'ready',
        'Character view did not settle before preparation',
      )
      const value = before.game.character.attributes.find(row => row.id === statId).value
      await input(
        'increase-attribute',
        `globalThis.AGate._engine.client.spendCharacterPoint(${JSON.stringify(statId)})`,
        statId,
        'statId',
      )
      report.preparation.push(
        await waitFor(
          state =>
            state.game.character?.status === 'ready' &&
            state.game.character.attributes.find(row => row.id === statId).value === value + 1 &&
            state.game.character.unspentPoints === before.game.character.unspentPoints - 1,
          'Legitimate attribute preparation did not conserve a Character Point',
        ),
      )
    }
    await talk()
    await reply('accept')
    report.questAccepted = await reply('leave')
    check(quest(report.questAccepted)?.status === 'active', 'Relic quest did not persist before leaving camp')
    await inspect(ARMORY_ID, 4)
    await input('take-all-items', `globalThis.AGate._engine.client.takeAllItems(${JSON.stringify(ARMORY_ID)})`)
    await waitFor(
      state => state.game.inventory?.status === 'ready' && gear.every(id => held(state, id)),
      'Starter armory did not transfer its real objects',
    )
    for (const id of [ARMOR_ID, SWORD_ID, SHIELD_ID]) {
      await input('equip-item', `globalThis.AGate._engine.client.equipInventoryItem(${JSON.stringify(id)})`, id)
      await waitFor(
        state =>
          state.game.inventory?.status === 'ready' &&
          state.game.inventory.equipment.slots.some(row => row.itemId === id),
        'Starter equipment did not commit',
      )
    }
    await input('toggle-combat-mode', 'globalThis.AGate._engine.client.setCombatMode(true)')
    report.equipped = await waitFor(
      state => state.game.inventory?.equipment?.combatMode && !state.player.loading,
      'Native combat stance did not draw starter gear',
    )
    equipment(report.equipped)
    report.campDoor = await useDoor(CAMP_DOOR_ID)
    check(door(report.campDoor, CAMP_DOOR_ID).open, 'Camp door did not open')
    report.scriptFirstUse = await useDoor(SCRIPTED_DOOR_ID)
    check(
      !door(report.scriptFirstUse, SCRIPTED_DOOR_ID).open && object(report.scriptFirstUse, GUIDE_ID).off,
      'First scripted Use did not veto and hide its guide',
    )
    report.expeditionArrival = await travel(CAMP_EXIT_ID, EXPEDITION_MAP)
    check(
      JSON.stringify(report.expeditionArrival.game.player.location) === '[2,5]' &&
        quest(report.expeditionArrival)?.status === 'active',
      'Expedition arrival or carried quest state is wrong',
    )
    report.expeditionArrival.observer = await converge(report.expeditionArrival)
    report.timerAway = await waitFor(
      state => state.game.scriptMessage?.text?.includes('shared world clock') && state.game.map.id === EXPEDITION_MAP,
      'Camp scheduled callback did not follow the authoritative world clock across maps',
      15000,
    )
    report.expeditionDoor = await useDoor(EXPEDITION_DOOR_ID)
    check(door(report.expeditionDoor, EXPEDITION_DOOR_ID).open, 'Expedition door did not open')
    await floor(8, 5)
    await waitFor(
      state =>
        !state.game.player.moving &&
        state.game.combat?.status === 'ready' &&
        state.game.combat.targets.some(row => row.id === HOSTILE_ID && row.attackable),
      'Expedition guardian did not approach through authoritative AI',
    )
    if (testInput) await select('combat-target', HOSTILE_ID)
    let attacks = 0
    while (Date.now() < started + timeout - 70000) {
      const state = await read()
      if (hostile(state)?.life === 'dead') break
      check(self(state)?.life === 'conscious', 'Prepared expedition character was defeated')
      if (
        state.game.combat?.status === 'ready' &&
        state.game.combat.targets.some(row => row.id === HOSTILE_ID && row.attackable)
      ) {
        await input('attack-target', `globalThis.AGate._engine.client.attackTarget(${JSON.stringify(HOSTILE_ID)})`)
        attacks++
        check(attacks <= 40, 'Expedition combat exceeded its bounded attack count')
        await delay(60)
      } else await delay(20)
    }
    await waitFor(
      state =>
        hostile(state)?.life === 'dead' &&
        state.game.combat?.outcome === 'victory' &&
        state.game.combat.status === 'ready' &&
        !state.game.combat.busy &&
        !self(state)?.action &&
        state.game.inventory?.status === 'ready' &&
        !state.player.loading,
      'Expedition guardian corpse and combat actions did not settle',
    )
    await input('refresh-character', 'globalThis.AGate._engine.client.refreshCharacter()')
    report.guardianDefeated = await waitFor(
      state =>
        hostile(state)?.life === 'dead' &&
        state.game.combat?.outcome === 'victory' &&
        state.game.character?.status === 'ready' &&
        state.game.character.experiencePoints === EXPERIENCE_REWARD &&
        state.game.inventory?.status === 'ready',
      'Expedition guardian reward and private inventory did not settle',
    )
    check(
      report.guardianDefeated.game.character.experiencePoints === EXPERIENCE_REWARD,
      'Guardian reward was missing or duplicated',
    )
    await inspect(RELIC_BOX_ID, 1)
    await input(
      'take-item',
      `globalThis.AGate._engine.client.takeItem(${JSON.stringify(RELIC_BOX_ID)},${JSON.stringify(RELIC_ID)})`,
      RELIC_ID,
    )
    report.relicTaken = await waitFor(
      state => state.game.inventory?.status === 'ready' && held(state, RELIC_ID),
      'Expedition relic was not really carried',
    )
    report.campReturn = await travel(RETURN_EXIT_ID, CAMP_MAP, true)
    check(
      JSON.stringify(report.campReturn.game.player.location) === '[10,5]' &&
        door(report.campReturn, CAMP_DOOR_ID).open &&
        !door(report.campReturn, SCRIPTED_DOOR_ID).open &&
        object(report.campReturn, GUIDE_ID).off,
      'Camp consequences reset on return',
    )
    check(
      report.campReturn.game.character.experiencePoints === EXPERIENCE_REWARD && held(report.campReturn, RELIC_ID),
      'Return lost carried loot or progression',
    )
    report.scriptSecondUse = await useDoor(SCRIPTED_DOOR_ID)
    check(
      !object(report.scriptSecondUse, GUIDE_ID).off && door(report.scriptSecondUse, SCRIPTED_DOOR_ID).open,
      'Second editable script use did not restore guide/default door behavior',
    )
    await talk()
    await reply('show')
    report.questComplete = await reply('leave')
    check(
      quest(report.questComplete)?.status === 'completed' &&
        report.questComplete.game.character.experiencePoints === EXPERIENCE_REWARD + QUEST_EXPERIENCE_REWARD,
      'Returning the cross-map relic did not complete its quest exactly once',
    )
    await inspect(ARMORY_ID, 0)
    await inspect(STORAGE_ID, 0)
    await input(
      'put-item',
      `globalThis.AGate._engine.client.putItem(${JSON.stringify(STORAGE_ID)},${JSON.stringify(RELIC_ID)})`,
      RELIC_ID,
    )
    report.relicStored = await waitFor(
      state =>
        state.game.inventory?.status === 'ready' &&
        !held(state, RELIC_ID) &&
        state.game.interaction?.items?.some(row => row.id === RELIC_ID),
      'Expedition-origin relic could not enter camp storage',
    )
    await input(
      'take-item',
      `globalThis.AGate._engine.client.takeItem(${JSON.stringify(STORAGE_ID)},${JSON.stringify(RELIC_ID)})`,
      RELIC_ID,
    )
    await waitFor(
      state => state.game.inventory?.status === 'ready' && held(state, RELIC_ID),
      'Same relic could not return from camp storage',
    )
    await input('drop-item', `globalThis.AGate._engine.client.dropItem(${JSON.stringify(RELIC_ID)})`, RELIC_ID)
    report.relicDroppedCamp = await waitFor(
      state =>
        state.game.inventory?.status === 'ready' &&
        !held(state, RELIC_ID) &&
        state.game.authority.groundItems.some(row => row.id === RELIC_ID) &&
        object(state, RELIC_ID)?.rendered &&
        object(state, RELIC_ID)?.visible,
      'Cross-map relic did not appear on its actual camp floor',
    )
    check(
      object(report.relicDroppedCamp, RELIC_ID).mapId === CAMP_MAP,
      'Ground placement kept the immutable origin as its current map',
    )
    if (testInput) await select('ground-target', RELIC_ID)
    await input('pickup-ground-item', `globalThis.AGate._engine.client.pickupGroundItem(${JSON.stringify(RELIC_ID)})`)
    await waitFor(
      state =>
        state.game.inventory?.status === 'ready' &&
        held(state, RELIC_ID) &&
        !state.game.authority.groundItems.some(row => row.id === RELIC_ID),
      'Same cross-map floor object was not picked up',
    )
    report.expeditionRevisited = await travel(CAMP_EXIT_ID, EXPEDITION_MAP)
    check(
      hostile(report.expeditionRevisited)?.life === 'dead' && door(report.expeditionRevisited, EXPEDITION_DOOR_ID).open,
      'Expedition corpse or door reset on revisit',
    )
    await inspect(RELIC_BOX_ID, 0)
    await pause(true)
    report.worldSaved = await checkpoint('save')
    report.worldCheckpoint = saved()
    check(
      report.worldCheckpoint.version === 54 &&
        report.worldCheckpoint.mapId === EXPEDITION_MAP &&
        report.worldCheckpoint.ai.version === 2 &&
        report.worldCheckpoint.ai.maps.length === 2 &&
        report.worldCheckpoint.combat.completedEncounterIds.includes(ENCOUNTER_ID) &&
        report.worldCheckpoint.character.experiencePoints === EXPERIENCE_REWARD + QUEST_EXPERIENCE_REWARD,
      'World checkpoint omitted active-map, NPC-world, combat or progression state',
    )
    const scriptState = report.worldCheckpoint.scripts.engine
    check(
      scriptState.attachments[`${SCRIPTED_DOOR_ID}#1`].counters[0] === 2 &&
        scriptState.shared.data.travel.value.doorUses === 2 &&
        scriptState.shared.data.travel.value.delayedMessages === 1 &&
        scriptState.scheduled.length === 0,
      'World checkpoint omitted shared script counters or repeated the scheduled callback',
    )
    report.worldSaved.observer = await converge(report.worldSaved)
    await pause(false)
    await travel(RETURN_EXIT_ID, CAMP_MAP)
    await useDoor(CAMP_DOOR_ID)
    await inspect(STORAGE_ID, 0)
    await input(
      'put-item',
      `globalThis.AGate._engine.client.putItem(${JSON.stringify(STORAGE_ID)},${JSON.stringify(RELIC_ID)})`,
      RELIC_ID,
    )
    report.mutatedCamp = await waitFor(
      state => !held(state, RELIC_ID) && !door(state, CAMP_DOOR_ID).open,
      'Post-save camp mutation did not change both map and ownership state',
    )
    await pause(true)
    report.worldRestored = await checkpoint('load')
    continuity(report.worldRestored)
    equipment(report.worldRestored)
    check(
      report.worldRestored.game.map.id === EXPEDITION_MAP &&
        held(report.worldRestored, RELIC_ID) &&
        hostile(report.worldRestored)?.life === 'dead' &&
        report.worldRestored.game.character.experiencePoints === EXPERIENCE_REWARD + QUEST_EXPERIENCE_REWARD,
      'World checkpoint did not restore its expedition actor, real loot, corpse and progression',
    )
    await checkpoint('save')
    report.restoredCheckpoint = saved()
    check(
      JSON.stringify(report.restoredCheckpoint.ownership) === JSON.stringify(report.worldCheckpoint.ownership) &&
        JSON.stringify(report.restoredCheckpoint.doors) === JSON.stringify(report.worldCheckpoint.doors) &&
        JSON.stringify(report.restoredCheckpoint.ai) === JSON.stringify(report.worldCheckpoint.ai) &&
        JSON.stringify(report.restoredCheckpoint.combat) === JSON.stringify(report.worldCheckpoint.combat) &&
        JSON.stringify(report.restoredCheckpoint.scripts) === JSON.stringify(report.worldCheckpoint.scripts),
      'World restore did not recover both maps and all simulation ledgers exactly',
    )
    report.worldRestored.observer = await converge(await read())
    await pause(false)
    report.campRestored = await travel(RETURN_EXIT_ID, CAMP_MAP)
    check(
      door(report.campRestored, CAMP_DOOR_ID).open &&
        door(report.campRestored, SCRIPTED_DOOR_ID).open &&
        !object(report.campRestored, GUIDE_ID).off &&
        quest(report.campRestored)?.status === 'completed',
      'Inactive camp state was not restored by the expedition checkpoint',
    )
    await inspect(STORAGE_ID, 0)
    await inspect(ARMORY_ID, 0)
    report.final = await read()
    continuity(report.final)
    equipment(report.final)
    report.final.observer = await converge(report.final)
    check(
      report.final.game.inventory.items.length === 5 &&
        report.final.items.find(row => row.id === RELIC_ID).invLocation === 37,
      'Repeated travel duplicated, replaced or rewrote a portable object',
    )
    report.observerSnapshots = snapshots.length
    report.ok = true
  } catch (error) {
    report.error = `Travel check failed: ${error instanceof Error ? error.message : String(error)}`
    if (lastRead) report.lastState = lastRead
  } finally {
    observer?.removeAllListeners()
    observer?.disconnect()
    try {
      await evaluate('delete globalThis.__openArcanumTravelSmokeReferences')
    } catch {
      /* Teardown may already have closed the renderer. */
    }
  }
  report.elapsedMs = Date.now() - started
  return report
}
module.exports = { runTravelSmoke }
