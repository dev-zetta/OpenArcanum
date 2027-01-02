// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { readScriptEyeCandyState } =
  require('../../@openarcanum/agate/src/shared/render/ScriptEyeCandy.ts') as typeof import('../../@openarcanum/agate/src/shared/render/ScriptEyeCandy')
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
  FRAME_WIDTH,
  FRAME_HEIGHT,
} = require('../../examples/creation-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface CreationSmokeOptions {
  timeout?: number
  testInput?: boolean
  checkpointPath?: string
  moduleId?: string
}

/** Ordinary controls execute one persistent expedition. Reference diagnostics
 * only observe objects; no inventory, actor, RNG or checkpoint payload is forged. */
async function runCreationSmoke(
  contents: WebContents,
  { timeout = 240000, testInput = false, checkpointPath, moduleId }: CreationSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privacyErrors: string[] = []
  const profileId = process.env.OPENARCANUM_CREATION_SMOKE_BUILD || 'half-ogre-male'
  const profile =
    profileId === 'half-orc-female'
      ? {
          race: 6,
          gender: 0,
          name: 'Mara Coppertrail',
          body: 'Human/Female',
          strength: 8,
          constitution: 10,
          intelligence: 8,
          normalResistance: 0,
          skillValue: 10,
        }
      : {
          race: 7,
          gender: 1,
          name: 'Brann Coppertrail',
          body: 'HalfOgre/Male',
          strength: 12,
          constitution: 8,
          intelligence: 4,
          normalResistance: 10,
          skillValue: 8,
        }
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-character-creation-world',
    profile: profileId,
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
        controls:{startGame:!!document.querySelector('[data-action="start-game"]:not(:disabled)'),
          creation:!!document.querySelector('[data-creation-panel]'),creationChoices:document.querySelector('#creation-choice')?.options.length||0,
          creationName:document.querySelector('#creation-name')?.value||'',
          creationPoints:Number(document.querySelector('[data-creation-points]')?.textContent??-1),
          skills:[...document.querySelectorAll('[data-character-skill-id]')].map(row=>({id:row.dataset.characterSkillId,
            points:Number(row.querySelector('[data-skill-points]')?.textContent),value:Number(row.querySelector('[data-skill-value]')?.textContent),
            disabled:row.querySelector('[data-action="increase-skill"]')?.disabled===true})),
          technologyPoints:document.querySelector('[data-character-technology-points]')?.textContent||'',
          creationIncreasesDisabled:(()=>{const buttons=[...document.querySelectorAll('[data-action="creation-increase"]')];return buttons.length===8&&buttons.every(row=>row.disabled)})(),
          creationPortrait:(()=>{const image=document.querySelector('[data-creation-panel] img');return image?{source:image.src,complete:image.complete,width:image.naturalWidth,height:image.naturalHeight}:null})(),
          travel:!!document.querySelector('[data-travel-panel]'),travelMap:document.querySelector('[data-travel-map]')?.textContent||'',
          scriptMessage:document.querySelector('[data-script-message]')?.textContent||'',
          groundRows:[...document.querySelectorAll('[data-ground-items] [data-ground-item-id]')].map(row=>row.dataset.groundItemId)}};
    })()`)
    lastRead = value
    return value
  }
  const self = (state: RendererValue) => state.game?.combatPublic?.actors.find(row => row.id === '0')
  const hostile = (state: RendererValue) => state.game?.combatPublic?.actors.find(row => row.id === HOSTILE_ID)
  const held = (state: RendererValue, id: string) => state.game?.inventory?.items.some(row => row.id === id) === true
  const skill = (state: RendererValue, id: string) => state.game?.character?.skills?.rows.find(row => row.id === id)
  const object = (state: RendererValue, id: string) => state.objects.find(row => row.id === id)
  const door = (state: RendererValue, id: string) => state.game?.authority?.doors.find(row => row.id === id)
  const quest = (state: RendererValue) => state.game?.journal?.entries.find(row => row.id === QUEST_ID)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, limit = 30000) {
    console.log(`OPENARCANUM_CREATION_STEP ${message}`)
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
    const stableFor = action === 'toggle-combat-mode' ? 150 : 100
    do {
      point = await evaluate(`(async()=>{
        const button=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>
          ${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attribute)}]===${JSON.stringify(value)});
        if(!button||button.disabled)return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);
        const client=globalThis.AGate?._engine?.client;
        if(!button.isConnected||button.disabled||['toggle-combat-mode','toggle-pause'].includes(${JSON.stringify(action)})&&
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
    const witness = { action, value, ...point, stableMs: Date.now() - stableAt, click: null as RendererValue }
    const armed = await evaluate(`(()=>{
      const button=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>
        ${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attribute)}]===${JSON.stringify(value)});
      if(!button||button.disabled||!button.isConnected||document.elementFromPoint(${point.x},${point.y})!==button)return false;
      globalThis.__openArcanumCreationNativeClick=null;
      button.addEventListener('click',event=>{globalThis.__openArcanumCreationNativeClick={
        action:button.dataset.action,trusted:event.isTrusted,same:event.target===button,connected:button.isConnected};},{once:true,capture:true});
      return true;
    })()`)
    check(armed, `Native ${action} button changed before input`)
    report.nativeInputs.push(witness)
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    const clickedBy = Math.min(started + timeout, Date.now() + 2000)
    do {
      witness.click = await evaluate('globalThis.__openArcanumCreationNativeClick')
      if (witness.click) break
      await delay(5)
    } while (Date.now() < clickedBy)
    check(
      witness.click?.trusted && witness.click.same && witness.click.connected && witness.click.action === action,
      `Native ${action} click did not reach its connected control`,
    )
  }
  async function select(id: string, value: string) {
    const deadline = Math.min(started + timeout, Date.now() + 4000)
    let available = false
    while (Date.now() < deadline) {
      available = await evaluate(
        `(()=>{const select=document.getElementById(${JSON.stringify(id)});return !!select&&!select.disabled&&[...select.options].some(row=>row.value===${JSON.stringify(value)});})()`,
      )
      if (available) break
      await delay(15)
    }
    check(available, `Native ${id} selector is unavailable`)
    await evaluate(`(()=>{const select=document.getElementById(${JSON.stringify(id)});if(!select||![...select.options].some(row=>row.value===${JSON.stringify(value)}))throw new Error('Target option is absent');
      select.value=${JSON.stringify(value)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`)
  }
  async function input(action: string, expression: string, value: string | null = null, attribute = 'itemId') {
    if (testInput) await button(action, value, attribute)
    else await evaluate(expression)
  }
  async function purchaseSkill(skillId: string) {
    const before = await waitFor(
      state => state.game.character?.status === 'ready' && skill(state, skillId)?.canIncrease,
      `The created character has no current ${skillId} purchase capability`,
    )
    const old = skill(before, skillId)
    await input(
      'increase-skill',
      `globalThis.AGate._engine.client.spendSkillPoint(${JSON.stringify(skillId)})`,
      skillId,
      'skillId',
    )
    const after = await waitFor(
      state =>
        state.game.character?.status === 'ready' &&
        skill(state, skillId)?.points === old.points + 1 &&
        state.game.character.unspentPoints === before.game.character.unspentPoints - 1,
      `The created character's ${skillId} purchase did not conserve its rank and CP`,
    )
    check(
      after.game.character.skills.technologyPoints === 0,
      'Melee/Dodge purchases changed the raw technology counter',
    )
    return {
      skillId,
      points: skill(after, skillId).points,
      value: skill(after, skillId).value,
      keyStatValue: skill(after, skillId).keyStatValue,
      unspentPoints: after.game.character.unspentPoints,
    }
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
      JSON.stringify(state.game.creation?.identity) === JSON.stringify(report.createdIdentity) &&
        JSON.stringify(state.game.character?.identity) === JSON.stringify(report.createdIdentity),
      'Travel or load changed the accepted creation identity',
    )
    check(
      state.references.length === portable.length + 1 && state.references.every(row => row.same),
      'Travel replaced the retained player or portable ECS objects',
    )
    check(
      state.player.rendered &&
        state.player.visible &&
        !state.player.loading &&
        state.player.width === FRAME_WIDTH &&
        state.player.height === FRAME_HEIGHT,
      'Active actor artwork is not attached and ready',
    )
    check(
      state.objects.filter(row => row.mapId !== state.game.map.id).every(row => !row.rendered),
      'An inactive map retained attached entities on the active stage',
    )
    if (report.preparedSkills)
      check(
        JSON.stringify(state.game.character?.skills) === JSON.stringify(report.preparedSkills),
        'Travel or load changed the purchased ranks, racial skill values or raw technology points',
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
    // The public FX schema uses identity for content hashes. Validate its exact
    // fields before excluding it from the private-key scan; names and held IDs
    // are still checked against the complete snapshot below.
    try {
      readScriptEyeCandyState(snapshot.scriptEyeCandy)
    } catch {
      privacyErrors.push('Observer received invalid public effect state')
      return
    }
    const { scriptEyeCandy: _publicEffects, ...privateScan } = snapshot
    if (
      /"(?:rngState|seed|meleeSkill|dodgeSkill|normalResistance|criticalEffects|canCancel|attackable|outcome|completedEncounterIds|inventory|equipment|items|healthDamage|fatigueDamage|experiencePoints|quests|shared|scheduled|identity|build|choices|portraitId|allocation|backgroundId|age|attributes|maximums|unspentPoints|magicTechAptitude|poisonResistance|criticalHitChance|badReactionAdjustment|skills|technologyPoints|points)"\s*:/.test(
        JSON.stringify(privateScan),
      ) ||
      text.includes(profile.name) ||
      gear.some(id => text.includes(id)) ||
      (text.includes(RELIC_ID) && !(snapshot.groundItems || []).some(row => row.id === RELIC_ID))
    )
      privacyErrors.push('Observer received private creation, ownership, progression, scripts or combat state')
    const allowedPrefix = `${snapshot.mapId}/`
    for (const field of [
      'npcs',
      'doors',
      'containers',
      'groundItems',
      'conversationTargets',
      'scriptObjects',
      'scriptTargets',
    ]) {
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
    check(['half-ogre-male', 'half-orc-female'].includes(profileId), 'Unknown owned creation witness profile')
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.creationCatalog = await waitFor(
      state =>
        state.game?.ready &&
        state.game.creation?.status === 'ready' &&
        state.game.creation.required &&
        state.game.creation.choices.length === 12 &&
        state.controls.creation &&
        state.controls.creationChoices === 12,
      'Owned creation catalog did not gate the real world',
    )
    const beforeCreation = { ...report.creationCatalog.session }
    const typeName = async (name: string) => {
      if (testInput) {
        const point =
          await evaluate(`(async()=>{const input=document.getElementById('creation-name');if(!input||input.disabled)return null;
          input.scrollIntoView({block:'nearest'});await new Promise(requestAnimationFrame);const b=input.getBoundingClientRect(),x=Math.round(b.left+b.width/2),y=Math.round(b.top+b.height/2);
          return document.elementFromPoint(x,y)===input?{x,y}:null;})()`)
        check(point, 'Native creation name field is unavailable')
        contents.sendInputEvent({ type: 'mouseMove', ...point })
        contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
        contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
        contents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers: ['control'] })
        contents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers: ['control'] })
        for (const character of name) contents.sendInputEvent({ type: 'char', keyCode: character })
        report.nativeInputs.push({ action: 'type-character-name', value: name, characters: name.length, ...point })
      } else
        await evaluate(
          `(()=>{const field=document.getElementById('creation-name');field.value=${JSON.stringify(name)};field.dispatchEvent(new Event('input',{bubbles:true}));})()`,
        )
      await waitFor(state => state.controls.creationName === name, 'Native character name input did not settle')
    }
    await typeName(profile.name)
    await select('creation-choice', '0:0')
    await select('creation-portrait', 'Owned-0-0')
    await input(
      'preview-character',
      `globalThis.AGate._engine.client.previewCharacter({name:${JSON.stringify(profile.name)},race:0,gender:0,portraitId:'Owned-0-0',backgroundId:0,allocation:{strength:0,dexterity:0,constitution:0,beauty:0,intelligence:0,perception:0,willpower:0,charisma:0}})`,
    )
    report.femalePreview = await waitFor(
      state =>
        state.game.creation?.status === 'ready' &&
        state.game.creation.preview?.build.race === 0 &&
        state.game.creation.preview.build.gender === 0,
      'Human female preview did not come from the authority',
    )
    check(
      report.femalePreview.game.creation.required &&
        report.femalePreview.game.creation.identity === null &&
        report.femalePreview.game.creation.preview.attributes.strength === 7 &&
        report.femalePreview.game.creation.preview.attributes.constitution === 9,
      'Female preview did not preserve creation gating and verified gender effects',
    )
    await select('creation-choice', `${profile.race}:${profile.gender}`)
    await select('creation-portrait', `Owned-${profile.race}-${profile.gender}`)
    for (const statId of ['strength', 'strength', 'dexterity', 'dexterity', 'dexterity'])
      await input(
        'creation-increase',
        `document.querySelector('[data-action="creation-increase"][data-stat-id="${statId}"]').click()`,
        statId,
        'statId',
      )
    report.creationBudget = await waitFor(
      state => state.controls.creationPoints === 0 && state.controls.creationIncreasesDisabled,
      'Creation controls permitted more than five Character Points',
    )
    for (const statId of ['strength', 'strength', 'dexterity', 'dexterity'])
      await input(
        'creation-decrease',
        `document.querySelector('[data-action="creation-decrease"][data-stat-id="${statId}"]').click()`,
        statId,
        'statId',
      )
    report.creationRefund = await waitFor(
      state => state.controls.creationPoints === 4,
      'Creation did not return four CP for skill purchases after acceptance',
    )
    const build = {
      name: profile.name,
      race: profile.race,
      gender: profile.gender,
      portraitId: `Owned-${profile.race}-${profile.gender}`,
      backgroundId: 0,
      allocation: {
        strength: 0,
        dexterity: 1,
        constitution: 0,
        beauty: 0,
        intelligence: 0,
        perception: 0,
        willpower: 0,
        charisma: 0,
      },
    }
    await input('preview-character', `globalThis.AGate._engine.client.previewCharacter(${JSON.stringify(build)})`)
    report.creationPreview = await waitFor(
      state =>
        state.game.creation?.status === 'ready' &&
        state.game.creation.preview?.build.race === profile.race &&
        state.game.creation.preview.build.gender === profile.gender &&
        state.game.creation.preview.unspentPoints === 4 &&
        state.controls.creationPortrait?.complete &&
        state.controls.creationPortrait.width === 96 &&
        new URL(state.controls.creationPortrait.source).hostname === 'portraits' &&
        new URL(state.controls.creationPortrait.source).pathname === `/${build.portraitId}.png`,
      'Selected allocation preview and owned portrait did not settle',
    )
    check(
      report.creationPreview.game.creation.preview.attributes.strength === profile.strength &&
        report.creationPreview.game.creation.preview.attributes.dexterity === 9 &&
        report.creationPreview.game.creation.preview.attributes.constitution === profile.constitution &&
        report.creationPreview.game.creation.preview.attributes.intelligence === profile.intelligence &&
        report.creationPreview.game.creation.preview.traits.normalResistance === profile.normalResistance,
      'Selected preview lost original effects or legitimately allocated points',
    )
    await input('create-character', `globalThis.AGate._engine.client.createCharacter(${JSON.stringify(build)})`)
    report.initial = await waitFor(
      state =>
        state.game?.ready &&
        state.game.map.id === CAMP_MAP &&
        state.game.travel?.status === 'ready' &&
        state.game.creation?.status === 'ready' &&
        state.game.creation.required === false &&
        state.game.creation.identity?.race === profile.race &&
        state.game.creation.identity.gender === profile.gender &&
        state.game.character?.status === 'ready' &&
        state.game.character.unspentPoints === 4 &&
        state.game.inventory?.status === 'ready' &&
        state.game.combat?.status === 'ready' &&
        state.controls.travel &&
        !state.player.loading &&
        state.player.path?.startsWith(`Critter/${profile.body}/`),
      'Accepted character did not become the rendered persistent expedition actor',
    )
    check(
      report.initial.session.pid === beforeCreation.pid && report.initial.session.socketId === beforeCreation.socketId,
      'Character creation replaced or reconnected its running authority',
    )
    report.createdIdentity = { ...report.initial.game.creation.identity }
    check(
      report.createdIdentity.name === build.name &&
        report.createdIdentity.gender === profile.gender &&
        report.createdIdentity.portraitId === build.portraitId,
      'Accepted character identity differs from the chosen build',
    )
    originalPid = report.initial.session.pid
    originalSocket = report.initial.session.socketId
    check(
      report.initial.game.character.skills?.profile === 'original-skill-points-v1' &&
        report.initial.game.character.skills.rows.length === 16 &&
        report.initial.game.character.skills.rows.every(row => row.points === 0) &&
        report.initial.game.character.skills.technologyPoints === 0,
      'Created character was granted purchased skill ranks or technology points',
    )
    report.skillPurchases = []
    for (const skillId of ['melee', 'melee', 'dodge', 'dodge']) report.skillPurchases.push(await purchaseSkill(skillId))
    const prepared = await waitFor(
      state =>
        state.game.character?.status === 'ready' &&
        state.game.character.unspentPoints === 0 &&
        ['melee', 'dodge'].every(
          id =>
            skill(state, id)?.points === 2 &&
            skill(state, id)?.value === profile.skillValue &&
            skill(state, id)?.keyStatValue === 9,
        ) &&
        state.controls.skills.length === 16 &&
        Number(state.controls.technologyPoints) === 0 &&
        state.game.character.skills.rows.every(row => {
          const control = state.controls.skills.find(candidate => candidate.id === row.id)
          return control && control.points === row.points && control.value === row.value && control.disabled
        }),
      'Purchased skill ranks and racial values did not reach the real visible Character controls',
    )
    report.preparedSkills = prepared.game.character.skills
    report.visibleSkills = prepared.controls.skills
    await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entities=[...client.world.entityManager.entities.values()];
      globalThis.__openArcanumTravelSmokeReferences=new Map([['0',client.player],...${JSON.stringify(portable)}.map(id=>[id,entities.find(row=>row.sourcePath===id)])]);})()`)
    continuity(await read())
    await observerReady()
    report.preparation = report.creationPreview.game.creation.preview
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
      report.worldCheckpoint.version === 51 &&
        report.worldCheckpoint.mapId === EXPEDITION_MAP &&
        report.worldCheckpoint.ai.version === 2 &&
        report.worldCheckpoint.ai.maps.length === 2 &&
        report.worldCheckpoint.combat.completedEncounterIds.includes(ENCOUNTER_ID) &&
        report.worldCheckpoint.character.experiencePoints === EXPERIENCE_REWARD + QUEST_EXPERIENCE_REWARD,
      'World checkpoint omitted active-map, NPC-world, combat or progression state',
    )
    const scriptState = report.worldCheckpoint.scripts.engine
    const expectedDecay =
      moduleId === 'potion-expedition'
        ? [
            `${CAMP_MAP}/Sector/0/0/Food/private-potion-10094.json`,
            `${CAMP_MAP}/Sector/0/0/Food/private-potion-10155.json`,
            `${EXPEDITION_MAP}/Sector/0/0/Food/private-potion-10154.json`,
            `${EXPEDITION_MAP}/Sector/0/0/Food/private-potion-10156.json`,
          ].sort()
        : []
    check(
      scriptState.attachments[`${SCRIPTED_DOOR_ID}#1`].counters[0] === 2 &&
        scriptState.shared.data.travel.value.doorUses === 2 &&
        scriptState.shared.data.travel.value.delayedMessages === 1 &&
        scriptState.scheduled.length === expectedDecay.length &&
        JSON.stringify(scriptState.scheduled.map(row => row.event?.holderId).sort()) ===
          JSON.stringify(expectedDecay) &&
        scriptState.scheduled.every(
          row =>
            row.dueMs === 172800000 &&
            row.event.kind === 'original-item-decay' &&
            row.event.nativeType === 25 &&
            row.event.scheduledAtSeconds === 0,
        ) &&
        (!expectedDecay.length ||
          (report.worldCheckpoint.originalItemDecay?.profile === 'original-item-decay-v1' &&
            report.worldCheckpoint.originalItemDecay.processCount === 1)),
      'World checkpoint omitted shared script counters or repeated the scheduled callback',
    )
    report.savedGroundDecay = { expectedItems: expectedDecay, timers: scriptState.scheduled.length }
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

    // Preserve the same-session object continuity witness above. A new document
    // and host must recover disk state through the ordinary creation Load button.
    observer?.removeAllListeners()
    observer?.disconnect()
    observer = undefined
    snapshots.length = 0
    let loaded: (() => void) | undefined, reloadTimer: ReturnType<typeof setTimeout> | undefined
    const nextLoad = new Promise<void>((resolve, reject) => {
      loaded = resolve
      contents.once('did-finish-load', loaded)
      reloadTimer = setTimeout(
        () => reject(new Error('Fresh creation document did not finish loading')),
        Math.max(1, Math.min(30000, started + timeout - Date.now())),
      )
    })
    try {
      contents.reload()
      await nextLoad
    } finally {
      if (loaded) contents.off('did-finish-load', loaded)
      clearTimeout(reloadTimer)
    }
    await waitFor(
      state => state.controls.startGame && !state.game && !state.controls.creation,
      'Reloaded application did not expose its ordinary Start button',
    )
    await button('start-game')
    report.freshCreationRequired = await waitFor(
      state =>
        state.session.connected &&
        Number.isInteger(state.session.pid) &&
        state.session.pid > 0 &&
        state.session.pid !== originalPid &&
        !!state.session.socketId &&
        state.session.socketId !== originalSocket &&
        state.game?.ready &&
        state.game.map.id === CAMP_MAP &&
        state.game.creation?.status === 'ready' &&
        state.game.creation.required &&
        state.game.creation.identity === null &&
        state.controls.creation &&
        state.controls.creationChoices === 12 &&
        state.controls.creationName === '' &&
        state.controls.creationPoints === 5 &&
        !state.controls.travel,
      'Reload did not start a fresh host with the blank required creation form',
    )
    check(
      report.freshCreationRequired.game.character === null &&
        report.freshCreationRequired.game.inventory === null &&
        report.freshCreationRequired.game.combat === null &&
        saved().mapId === EXPEDITION_MAP,
      'Fresh creation host reused private gameplay views or the checkpoint no longer contains the expedition',
    )
    const freshSession = { ...report.freshCreationRequired.session },
      freshEpoch = report.freshCreationRequired.game.travel.mapEpoch
    await button('load-creation-checkpoint')
    const freshLoaded = await waitFor(
      state =>
        state.session.connected &&
        state.session.pid === freshSession.pid &&
        state.session.socketId === freshSession.socketId &&
        state.checkpoint?.status === 'completed' &&
        state.game.authority.actor.lastCommand?.type === 'load' &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.game.map.id === EXPEDITION_MAP &&
        state.game.travel?.status === 'ready' &&
        state.game.travel.mapId === EXPEDITION_MAP &&
        state.game.travel.mapEpoch > freshEpoch &&
        state.game.authority.mapEpoch === state.game.travel.mapEpoch &&
        state.game.creation?.status === 'ready' &&
        !state.game.creation.required &&
        state.game.character?.status === 'ready' &&
        state.game.inventory?.status === 'ready' &&
        state.game.combat?.status === 'ready' &&
        state.game.journal?.status === 'ready' &&
        !state.controls.creation &&
        state.controls.travel &&
        state.player.rendered &&
        state.player.visible &&
        !state.player.loading &&
        state.player.width === FRAME_WIDTH &&
        state.player.height === FRAME_HEIGHT &&
        state.player.path?.startsWith(`Critter/${profile.body}/`) &&
        hostile(state)?.life === 'dead' &&
        object(state, HOSTILE_ID)?.rendered &&
        object(state, HOSTILE_ID)?.visible &&
        !object(state, HOSTILE_ID)?.loading,
      'Creation Load did not restore the expedition, private gameplay views and rendered body on the fresh host',
    )
    const loadCommand = { ...freshLoaded.game.authority.actor.lastCommand }
    await pause(true)
    await checkpoint('save')
    const freshCheckpoint = saved(),
      comparedFields = ['character', 'ownership', 'equipment', 'quests', 'doors']
    for (const field of comparedFields)
      check(
        JSON.stringify(freshCheckpoint[field]) === JSON.stringify(report.worldCheckpoint[field]),
        `Fresh-host checkpoint changed the saved ${field} ledger`,
      )
    check(
      JSON.stringify(freshCheckpoint.scripts.engine.scheduled) === JSON.stringify(scriptState.scheduled) &&
        JSON.stringify(freshCheckpoint.scripts.engine.shared.data.travel) ===
          JSON.stringify(scriptState.shared.data.travel) &&
        JSON.stringify(freshCheckpoint.originalItemDecay) === JSON.stringify(report.worldCheckpoint.originalItemDecay),
      'Fresh-host checkpoint changed the saved ground decay or owned timer completion',
    )
    check(
      freshCheckpoint.mapId === EXPEDITION_MAP &&
        JSON.stringify(freshCheckpoint.actor) === JSON.stringify(report.worldCheckpoint.actor) &&
        JSON.stringify(freshCheckpoint.character.creation) === JSON.stringify(build) &&
        freshCheckpoint.combat.completedEncounterIds.includes(ENCOUNTER_ID),
      'Fresh host did not recover the accepted build, active expedition actor and completed encounter',
    )
    report.freshRestored = await waitFor(
      state =>
        state.game.creation?.status === 'ready' &&
        state.game.character?.status === 'ready' &&
        state.game.inventory?.status === 'ready' &&
        state.game.combat?.status === 'ready' &&
        state.game.journal?.status === 'ready' &&
        (!state.game.companions?.companions.length || state.game.companions.status === 'ready') &&
        state.game.travel?.status === 'ready' &&
        state.game.authority.pause.paused &&
        !state.player.loading &&
        !object(state, HOSTILE_ID)?.loading,
      'Fresh restored private gameplay views did not settle while paused',
    )
    equipment(report.freshRestored)
    check(
      report.freshRestored.session.pid === freshSession.pid &&
        report.freshRestored.session.socketId === freshSession.socketId &&
        JSON.stringify(report.freshRestored.game.creation.identity) === JSON.stringify(report.createdIdentity) &&
        JSON.stringify(report.freshRestored.game.character.identity) === JSON.stringify(report.createdIdentity) &&
        report.freshRestored.game.character.experiencePoints === EXPERIENCE_REWARD + QUEST_EXPERIENCE_REWARD &&
        JSON.stringify(report.freshRestored.game.character.skills) === JSON.stringify(report.preparedSkills) &&
        report.freshRestored.game.character.unspentPoints === 0 &&
        quest(report.freshRestored)?.status === 'completed' &&
        JSON.stringify(report.freshRestored.game.inventory.items.map(row => row.id).sort()) ===
          JSON.stringify([...portable].sort()) &&
        report.freshRestored.items.find(row => row.id === RELIC_ID)?.invLocation === 37 &&
        JSON.stringify(report.freshRestored.game.authority.actor.appearance) ===
          JSON.stringify(report.worldSaved.game.authority.actor.appearance) &&
        report.freshRestored.objects.filter(row => row.mapId !== EXPEDITION_MAP).every(row => !row.rendered),
      'Fresh creation Load lost identity, progression, exact portable IDs, original slots or active-map appearance',
    )
    report.freshRestored.loadCommand = loadCommand
    report.freshRestored.savedCheckpoint = freshCheckpoint
    report.freshRestored.comparedFields = comparedFields
    await observerReady()
    report.freshRestored.observer = await converge(report.freshRestored)
    report.freshObserverSnapshots = snapshots.length
    report.observerSnapshots += snapshots.length
    report.ok = true
  } catch (error) {
    report.error = `Creation check failed: ${error instanceof Error ? error.message : String(error)}`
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
module.exports = { runCreationSmoke }
