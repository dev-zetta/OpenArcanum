// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const {
  COMBAT_MAP,
  NPC_ID,
  ARMORY_ID,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
  ENCOUNTER_ID,
  EXPERIENCE_REWARD,
  RECOVERY_STATION_ID,
} = require('../../examples/combat-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface CombatSmokeOptions {
  timeout?: number
  testInput?: boolean
  checkpointPath?: string
}

/** The native controls are the only writers of gameplay state. Disk inspection
 * proves the private RNG/action checkpoint, and the observer proves replication. */
async function runCombatSmoke(
  contents: WebContents,
  { timeout = 120000, testInput = false, checkpointPath }: CombatSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privacyErrors: string[] = []
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-combat',
    nativeInput: testInput,
    nativeInputs: [],
  }
  const gear = [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID]
  const pendingActions = new Map<number, RendererValue>(),
    impacts: RendererValue[] = []
  report.impacts = impacts
  let observer: Socket | undefined,
    lastRead: RendererValue,
    baseline: Buffer,
    midAction: Buffer,
    observedEpoch: number | undefined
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
            () => reject(new Error('Combat witness exceeded its time limit')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const read = async () => {
    const value = await evaluate(`(() => {
      const client=globalThis.AGate?._engine?.client,game=client?.ready?client.getDevelopmentState():null;
      const describe=entity=>{const visual=entity?.visual?.classes?.current,sprite=visual?.sprite;return sprite?{
        path:sprite.path,stage:sprite.stage,frame:sprite.frame,frameKey:sprite.frameKey,loading:!!sprite.loading,
        rendered:!!sprite.iso.parent,visible:!!sprite.iso.visible,width:sprite.iso.texture?.frame?.width||0,
        height:sprite.iso.texture?.frame?.height||0,animation:visual.animation}:null};
      const npc=client?.ready?[...client.world.entityManager.entities.values()].find(value=>value.sourcePath===${JSON.stringify(NPC_ID)}):null;
      return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
        error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,checkpoint:client?.checkpointState||null,
        playerPose:describe(client?.player),npcPose:describe(npc),
        controls:{panel:!!document.querySelector('[data-combat-panel]'),
          health:document.querySelector('[data-combat-health]')?.textContent||'',
          fatigue:document.querySelector('[data-combat-fatigue]')?.textContent||'',
          life:document.querySelector('[data-combat-life]')?.textContent||'',
          defeat:!!document.querySelector('[data-player-defeated]'),
          loadEnabled:!document.querySelector('[data-action="load-checkpoint"]')?.disabled,
          attackEnabled:!document.querySelector('[data-action="attack-target"]')?.disabled,
          cancelEnabled:!document.querySelector('[data-action="cancel-attack"]')?.disabled,
          characterStatus:document.querySelector('[data-character-status]')?.getAttribute('data-character-status')||null,
          characterMessage:document.querySelector('[data-character-status]')?.textContent||'',
          skills:[...document.querySelectorAll('[data-character-skill-id]')].map(row=>({id:row.dataset.characterSkillId,
            points:Number(row.querySelector('[data-skill-points]')?.textContent),value:Number(row.querySelector('[data-skill-value]')?.textContent),
            disabled:row.querySelector('[data-action="increase-skill"]')?.disabled===true})),
          technologyPoints:document.querySelector('[data-character-technology-points]')?.textContent||'',
          draw:((button)=>button?{disabled:button.disabled,mode:button.dataset.combatMode,label:button.textContent}:null)(document.querySelector('[data-action="toggle-combat-mode"]'))}};
    })()`)
    lastRead = value
    return value
  }
  const publicCombat = (state: RendererValue) => state.game?.combatPublic
  const fighter = (state: RendererValue, id = '0') => publicCombat(state)?.actors.find(row => row.id === id)
  const adjacentTarget = (state: RendererValue) => {
    const player = state.game.player?.location,
      target = state.game.npcs?.find(row => row.id === NPC_ID)?.location
    return player && target && Math.abs(player[0] - target[0]) + Math.abs(player[1] - target[1]) <= 1
  }
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, limit = 20000) {
    console.log(`OPENARCANUM_COMBAT_STEP ${message}`)
    const deadline = Math.min(started + timeout, Date.now() + limit)
    while (Date.now() < deadline) {
      const state = await read()
      check(!state.error, state.error)
      check(privacyErrors.length === 0, privacyErrors[0])
      if (predicate(state)) return state
      await delay(10)
    }
    throw new Error(message)
  }
  async function button(
    action: string,
    value: string | null = null,
    attribute = 'itemId',
    blockedAttempts = 0,
  ): Promise<void> {
    const end = Math.min(started + timeout, Date.now() + 3000)
    let point: RendererValue,
      previousPoint: string | undefined,
      stableAt = 0
    // Equipment publishes its private ready view before Ember clears the
    // command guard. A later combat-capability refresh can also disable the
    // control. Wait for one stable enabled control; never retry an intention.
    // Impact-sensitive cancel/pause controls use their existing exact gates.
    const checkpointControl = ['save-checkpoint', 'load-checkpoint'].includes(action)
    const stableFor =
      action === 'toggle-combat-mode' || checkpointControl
        ? 150
        : ['equip-item', 'increase-attribute', 'increase-skill'].includes(action)
          ? 100
          : 16
    do {
      point = await evaluate(`(async() => {
        const button=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>
          ${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attribute)}]===${JSON.stringify(value)});
        if(!button||button.disabled)return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});
        await new Promise(requestAnimationFrame);
        const client=globalThis.AGate?._engine?.client;
        if(!button.isConnected||button.disabled||${JSON.stringify(action)}==='toggle-combat-mode'&&
          (client?.combatState?.status!=='ready'||client?.inventoryState?.status!=='ready'))return null;
        const r=button.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return r.width&&r.height&&document.elementFromPoint(x,y)===button?{x,y}:null;
      })()`)
      const identity = point ? JSON.stringify(point) : undefined
      if (!identity || identity !== previousPoint) {
        previousPoint = identity
        stableAt = Date.now()
      }
      if (point && Date.now() - stableAt >= stableFor) break
      await delay(5)
    } while (Date.now() < end)
    check(point && Date.now() - stableAt >= stableFor, `Native ${action} control is unavailable or did not settle`)
    const input: {
      action: string
      x: number
      y: number
      stableMs: number
      firstAfterMove: RendererValue
      afterMove: RendererValue
      afterMoveWaitMs: number
      afterMoveChecks: number
      events: RendererValue[]
      commandIdBefore?: number
      blockedWithoutIntention?: boolean
    } = {
      action,
      x: point.x,
      y: point.y,
      stableMs: Date.now() - stableAt,
      firstAfterMove: null,
      afterMove: null,
      afterMoveWaitMs: 0,
      afterMoveChecks: 0,
      events: [],
    }
    report.nativeInputs.push(input)
    await evaluate(`(() => {
      const key='__openArcanumCombatSmokeInput';if(globalThis[key])throw new Error('Combat input diagnostic already active');
      const button=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>
        ${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attribute)}]===${JSON.stringify(value)});
      if(!button||!button.isConnected)throw new Error('Native combat control changed before pointer movement');
      const rows=[],listener=event=>{if(rows.length>=8)return;const button=event.target?.closest?.('button');
        rows.push({type:event.type,trusted:event.isTrusted,action:button?.dataset.action||null,
          connected:!!button?.isConnected,disabled:button?.disabled===true,sameButton:button===globalThis[key]?.button,
          skillId:button?.dataset.skillId||null,statId:button?.dataset.statId||null,itemId:button?.dataset.itemId||null,
          x:event.clientX,y:event.clientY});};
      globalThis[key]={rows,listener,button,commandId:globalThis.AGate?._engine?.client?.getDevelopmentState?.()?.authority?.actor?.lastCommand?.id||0};
      for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,listener,true);
    })()`)
    let retryBlockedControl = false
    try {
      contents.sendInputEvent({ type: 'mouseMove', ...point })
      const movedAt = Date.now(),
        readyUntil = Math.min(started + timeout, movedAt + 3000)
      let readyAt = 0
      // Moving the pointer emits no gameplay intention. A follow-up private
      // refresh may briefly disable the same control after its initial ready
      // sample, so await that exact allocation at the already chosen point.
      do {
        input.afterMove = await evaluate(`(async() => {
          await new Promise(requestAnimationFrame);
          const button=globalThis.__openArcanumCombatSmokeInput.button;
          const current=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>
            ${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attribute)}]===${JSON.stringify(value)});
          const hit=document.elementFromPoint(${point.x},${point.y}),r=button?.getBoundingClientRect();
          const connected=!!button?.isConnected,sameButton=button===current,disabled=button?.disabled===true,exactHit=hit===button;
          const samePoint=!!r&&Math.round(r.left+r.width/2)===${point.x}&&Math.round(r.top+r.height/2)===${point.y};
          return {ready:connected&&sameButton&&samePoint&&exactHit&&!disabled,connected,sameButton,samePoint,disabled,exactHit,
            hitAction:hit?.closest?.('button')?.dataset.action||null,
            viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],rect:r?{x:r.x,y:r.y,width:r.width,height:r.height}:null,
            characterStatus:document.querySelector('[data-character-status]')?.getAttribute('data-character-status')||null};
        })()`)
        input.afterMoveChecks++
        if (!input.firstAfterMove) input.firstAfterMove = input.afterMove
        input.afterMoveWaitMs = Date.now() - movedAt
        check(
          input.afterMove.connected && input.afterMove.sameButton && input.afterMove.samePoint,
          `Native ${action} control moved or was replaced after pointer movement`,
        )
        if (input.afterMove.ready) {
          readyAt ||= Date.now()
          if (!checkpointControl || Date.now() - readyAt >= 100) break
        } else readyAt = 0
        await delay(5)
      } while (Date.now() < readyUntil)
      check(
        input.afterMove.ready && (!checkpointControl || (readyAt > 0 && Date.now() - readyAt >= 100)),
        `Native ${action} control did not become stably enabled at the same pointer location`,
      )
      contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
      contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
      const deadline = Math.min(started + timeout, Date.now() + 1000)
      do {
        input.events = await evaluate(`globalThis.__openArcanumCombatSmokeInput.rows.slice()`)
        if (input.events.some(event => event.type === 'click')) break
        if (input.events.some(event => event.type === 'pointerup') && input.events.some(event => event.disabled)) {
          // A background private refresh can disable this DOM control between
          // the ready sample and native down/up. The source handler is click
          // only. Wait past that event task, then prove no intention was sent
          // before trying another physical press of the now-current control.
          await evaluate('new Promise(requestAnimationFrame)')
          const proof = await evaluate(`(() => {const state=globalThis.__openArcanumCombatSmokeInput;
            return {before:state.commandId,after:globalThis.AGate?._engine?.client?.getDevelopmentState?.()?.authority?.actor?.lastCommand?.id||0,
              events:state.rows.slice()};})()`)
          input.events = proof.events
          input.commandIdBefore = proof.before
          if (
            !proof.events.some(event => event.type === 'click') &&
            proof.before === proof.after &&
            proof.events.length === 2 &&
            proof.events.every(event => event.trusted && event.sameButton && event.connected && event.action === action)
          ) {
            check(
              proof.events[0].type === 'pointerdown' && proof.events[1].type === 'pointerup',
              'Blocked native input has unexpected event ordering',
            )
            input.blockedWithoutIntention = true
            retryBlockedControl = blockedAttempts < 2
          }
          break
        }
        await delay(5)
      } while (Date.now() < deadline)
      check(
        retryBlockedControl ||
          input.events.some(
            event =>
              event.type === 'click' &&
              event.trusted &&
              event.action === action &&
              (value === null || event[attribute] === value),
          ),
        `Native ${action} did not reach its intended trusted click target`,
      )
    } finally {
      await evaluate(`(() => {const key='__openArcanumCombatSmokeInput',state=globalThis[key];if(!state)return;
        for(const type of ['pointerdown','pointerup','click'])document.removeEventListener(type,state.listener,true);delete globalThis[key];})()`)
    }
    if (retryBlockedControl) await button(action, value, attribute, blockedAttempts + 1)
  }
  async function action(name: string, expression: string, value: string | null = null) {
    if (testInput) await button(name, value)
    else await evaluate(expression)
  }
  async function pause(paused: boolean) {
    const current = await read()
    if (current.game.authority.pause.paused !== paused)
      await action('toggle-pause', `globalThis.AGate._engine.client.setPaused(${paused})`)
    return waitFor(
      state => state.game?.authority?.pause?.paused === paused && state.game.pause?.status === 'completed',
      'Combat pause control did not commit',
    )
  }
  async function checkpoint(kind: 'save' | 'load') {
    const before = await read()
    await action(
      kind === 'save' ? 'save-checkpoint' : 'load-checkpoint',
      `globalThis.AGate._engine.client.${kind === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`,
    )
    return waitFor(
      state =>
        state.game?.authority?.checkpoint?.lastAction === kind &&
        state.checkpoint?.status === 'completed' &&
        state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
        state.game.authority.actor.lastCommand?.type === kind &&
        state.game.combat?.status === 'ready' &&
        state.game.character?.status === 'ready' &&
        state.game.inventory?.status === 'ready' &&
        !state.playerPose.loading &&
        !state.npcPose.loading,
      `Native ${kind} did not settle combat and presentation`,
    )
  }
  function saved() {
    check(checkpointPath, 'Combat native replay requires its isolated checkpoint path')
    return JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
  }
  function pose(state: RendererValue, id: string, animation: string) {
    const value = id === '0' ? state.playerPose : state.npcPose
    check(
      value?.rendered &&
        value.visible &&
        !value.loading &&
        value.width === 48 &&
        value.height === 76 &&
        value.path.endsWith(`/${animation}`) &&
        value.animation === animation,
      `Rendered ${id} does not match authoritative ${animation}`,
    )
  }
  function receive(snapshot: RendererValue) {
    const text = JSON.stringify(snapshot)
    if (
      /"(?:rngState|seed|meleeSkill|dodgeSkill|normalResistance|criticalEffects|canCancel|attackable|outcome|targets|completedEncounterIds|inventory|equipment|items|healthDamage|fatigueDamage|skills|skillId|technologyPoints|keyStat|canIncrease|unspentPoints|attributes|derived)"\s*:/.test(
        text,
      ) ||
      gear.some(id => text.includes(id)) ||
      text.includes(ENCOUNTER_ID)
    )
      privacyErrors.push('Observer received private combat rules, capabilities, RNG or inventory')
    snapshots.push(snapshot)
    if (snapshots.length > 1024) snapshots.shift()
    const combat = snapshot.combat
    if (!combat) return
    if (observedEpoch !== combat.epoch) {
      pendingActions.clear()
      observedEpoch = combat.epoch
    }
    for (const actor of combat.actors) {
      const current = actor.action
      if (!current) continue
      const previous = pendingActions.get(current.id)
      if (!previous && !current.resolved)
        pendingActions.set(current.id, {
          epoch: combat.epoch,
          actorId: actor.id,
          targetId: current.targetId,
          actorHealth: actor.health,
          actorFatigue: actor.fatigue,
          target: combat.actors.find(row => row.id === current.targetId),
        })
      else if (previous?.epoch === combat.epoch && current.resolved) {
        const target = combat.actors.find(row => row.id === current.targetId)
        impacts.push({
          id: current.id,
          actorId: actor.id,
          targetId: target.id,
          targetHealthLoss: previous.target.health - target.health,
          targetFatigueLoss: previous.target.fatigue - target.fatigue,
          actorHealthLoss: previous.actorHealth - actor.health,
          actorFatigueLoss: previous.actorFatigue - actor.fatigue,
          actorLife: actor.life,
          targetLife: target.life,
        })
        pendingActions.delete(current.id)
      }
    }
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
    observer.on('authority:presentation', () => privacyErrors.push('Observer received a private presentation event'))
    await new Promise<void>((resolve, reject) => {
      observer!.once('connect', resolve)
      observer!.once('connect_error', reject)
      observer!.connect()
    })
    const joined = await observer.timeout(5000).emitWithAck('authority:join', { version: 24 })
    check(joined?.ok && joined.role === 'observer', 'Combat observer did not join')
    receive(joined.snapshot)
  }
  async function converge(state: RendererValue) {
    const end = Math.min(started + timeout, Date.now() + 4000)
    while (Date.now() < end) {
      check(privacyErrors.length === 0, privacyErrors[0])
      const snapshot = snapshots.find(row => row.revision === state.game.authority.revision)
      if (snapshot) {
        check(
          JSON.stringify(snapshot.combat) === JSON.stringify(publicCombat(state)),
          'Observer disagrees on combat clock, action, pose or vitals',
        )
        return { revision: snapshot.revision, epoch: snapshot.combat.epoch, privateCombatAbsent: true }
      }
      await delay(10)
    }
    throw new Error('Observer missed a committed combat snapshot')
  }
  async function attack() {
    await waitFor(
      state =>
        adjacentTarget(state) &&
        state.game.combat?.status === 'ready' &&
        state.game.combat.targets?.find(row => row.id === NPC_ID)?.attackable,
      'No adjacent attack capability became available',
    )
    await action('attack-target', `globalThis.AGate._engine.client.attackTarget(${JSON.stringify(NPC_ID)})`)
    return waitFor(
      state =>
        !!fighter(state)?.action &&
        state.game.combat?.status === 'ready' &&
        state.playerPose?.animation === 'Attack' &&
        state.playerPose.path.endsWith('/Attack') &&
        !state.playerPose.loading,
      'Native attack did not settle its server action and directional artwork',
      3000,
    )
  }
  async function equip(itemId: string) {
    await action('equip-item', `globalThis.AGate._engine.client.equipInventoryItem(${JSON.stringify(itemId)})`, itemId)
    return waitFor(
      state =>
        state.game.inventory?.status === 'ready' &&
        state.game.inventory.equipment.slots.some(row => row.itemId === itemId),
      'Owned combat equipment did not commit',
    )
  }
  const skill = (state: RendererValue, id: string) => state.game?.character?.skills?.rows.find(row => row.id === id)
  async function skillControls() {
    const state = await waitFor(
      value => {
        const view = value.game?.character?.skills
        return (
          value.game.character?.status === 'ready' &&
          view?.profile === 'original-skill-points-v1' &&
          view.rows.length === 16 &&
          value.controls.skills.length === 16 &&
          Number(value.controls.technologyPoints) === view.technologyPoints &&
          view.rows.every(row => {
            const control = value.controls.skills.find(candidate => candidate.id === row.id)
            return (
              control &&
              control.points === row.points &&
              control.value === row.value &&
              (row.canIncrease || control.disabled)
            )
          })
        )
      },
      'The sixteen visible skill ranks, values or raw technology points differ from the private owner view',
      4000,
    )
    return {
      profile: state.game.character.skills.profile,
      technologyPoints: Number(state.controls.technologyPoints),
      rows: state.controls.skills,
    }
  }
  async function purchaseSkill(skillId: string) {
    const before = await waitFor(
      state => state.game.character?.status === 'ready' && skill(state, skillId)?.canIncrease,
      `No current ${skillId} purchase capability became available`,
    )
    const old = skill(before, skillId),
      oldTech = before.game.character.skills.technologyPoints
    if (testInput) await button('increase-skill', skillId, 'skillId')
    else await evaluate(`globalThis.AGate._engine.client.spendSkillPoint(${JSON.stringify(skillId)})`)
    const after = await waitFor(
      state =>
        state.game.character?.status === 'ready' &&
        skill(state, skillId)?.points === old.points + 1 &&
        state.game.character.unspentPoints === before.game.character.unspentPoints - 1,
      `The ${skillId} purchase did not conserve its rank and Character Point`,
    )
    check(
      after.game.character.skills.technologyPoints === Math.min(210, oldTech + (old.group === 'tech' ? 1 : 0)),
      'The skill purchase changed the raw technology counter incorrectly',
    )
    return {
      skillId,
      points: skill(after, skillId).points,
      value: skill(after, skillId).value,
      keyStat: skill(after, skillId).keyStat,
      keyStatValue: skill(after, skillId).keyStatValue,
      canIncrease: skill(after, skillId).canIncrease,
      reason: skill(after, skillId).reason,
      unspentPoints: after.game.character.unspentPoints,
      technologyPoints: after.game.character.skills.technologyPoints,
    }
  }
  async function floor(x: number, y: number) {
    if (!testInput) return evaluate(`void globalThis.AGate._engine.client.movePlayerTo([${x},${y}])`)
    const point = await evaluate(`(() => {
      const client=globalThis.AGate._engine.client,sprite=client.map.getTile(${x},${y}).sprite.iso;
      const b=sprite.getBounds(),r=document.querySelector('#render2d').getBoundingClientRect(),s=client.scene.pixi.screen;
      const boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
      for(const [dx,dy] of [[0,0],[0,8],[0,-8],[-12,0],[12,0]]) {
        const px=b.x+b.width/2+dx,py=b.y+b.height/2+dy;
        if(boundary.hitTest(px,py)===sprite)return {x:Math.round(r.left+px*r.width/s.width),y:Math.round(r.top+py*r.height/s.height)};
      }
      return null;
    })()`)
    check(point, 'Combat approach floor tile is obscured')
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function recoverAtStation() {
    const before = await read()
    if (testInput) {
      const point = await evaluate(`(() => {
        const c=globalThis.AGate._engine.client,e=[...c.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(RECOVERY_STATION_ID)}),sprite=e?.visual?.classes.current?.sprite?.iso;
        if(!sprite||!c.getInteractionTarget(${JSON.stringify(RECOVERY_STATION_ID)}))return null;
        c.scene.setCameraLocation(e.base.location);c.scene.pixi.renderer.render(c.scene.pixi.stage);
        const b=sprite.getBounds(),canvas=document.querySelector('#render2d').getBoundingClientRect(),screen=c.scene.pixi.screen;
        const boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage);
        for(let y=Math.ceil(b.y);y<b.y+b.height;y+=2)for(let x=Math.ceil(b.x);x<b.x+b.width;x+=2){
          let hit=boundary.hitTest(x,y),matches=false;for(;hit;hit=hit.parent)if(hit===sprite){matches=true;break}
          const p={x:Math.round(canvas.left+x*canvas.width/screen.width),y:Math.round(canvas.top+y*canvas.height/screen.height)};
          if(matches&&document.elementFromPoint(p.x,p.y)?.id==='render2d')return p;
        }return null;
      })()`)
      check(point, 'Recovery station artwork has no unobscured native hit point')
      report.nativeInputs.push({ action: 'use-recovery-station', kind: 'native-sprite', ...point })
      contents.sendInputEvent({ type: 'mouseMove', ...point })
      contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
      contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    } else await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(RECOVERY_STATION_ID)})`)
    return waitFor(
      state =>
        state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.game.authority.actor.lastCommand.targetId === RECOVERY_STATION_ID &&
        fighter(state).health === fighter(state).maxHealth &&
        fighter(state).fatigue === fighter(state).maxFatigue &&
        state.game.scriptMessage?.targetId === RECOVERY_STATION_ID &&
        state.game.scriptMessage.text.includes('restored your health and fatigue'),
      'Native station Use did not commit recovery, visible vitals and private presentation',
    )
  }
  const replaySummary = (document: RendererValue) => ({
    rngState: document.combat.rngState,
    actors: document.resources.actors.map(row => ({
      id: row.id,
      healthDamage: row.healthDamage,
      fatigueDamage: row.fatigueDamage,
      fatigueRecoveryAtMs: row.fatigueRecoveryAtMs,
    })),
    completedEncounterIds: document.combat.completedEncounterIds,
    experiencePoints: document.character.experiencePoints,
    skills: document.character.skills,
    attributes: document.character.attributes,
    unspentPoints: document.character.unspentPoints,
    history: document.character.history,
  })
  try {
    report.runtimeLimits = await evaluate(
      String.raw`(()=>{const fs=require('node:fs'),v8=require('node:v8'),read=file=>{const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const b=Buffer.alloc(65537);let n=0;while(n<b.length){const x=fs.readSync(fd,b,n,b.length-n,null);if(!x)break;n+=x}if(n>65536)throw Error('Native renderer limit read exceeded bounds');return b.toString('utf8',0,n)}finally{fs.closeSync(fd)}},limits=read('/proc/self/limits'),data=/^Max data size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),core=/^Max core file size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),stat=read('/proc/self/stat'),heap=v8.getHeapStatistics(),selected=values=>values.filter(v=>/^(?:--max[-_]old[-_]space[-_]size|--max[-_]semi[-_]space[-_]size|--js-flags)(?:=|$)/.test(v)).slice(0,16).map(v=>v.slice(0,1024)),nodeOptions=process.env.NODE_OPTIONS;return{role:'renderer',pid:process.pid,processGroup:Number(stat.slice(stat.lastIndexOf(')')+1).trim().split(/\s+/)[2]),heapLimitBytes:heap.heap_size_limit,totalHeapBytes:heap.total_heap_size,usedHeapBytes:heap.used_heap_size,dataSoftBytes:data?Number(data[1]):null,dataHardBytes:data?Number(data[2]):null,coreSoftBytes:core?Number(core[1]):null,coreHardBytes:core?Number(core[2]):null,nodeOptions:nodeOptions===undefined?null:nodeOptions.slice(0,512),nodeOptionsTruncated:typeof nodeOptions==='string'&&nodeOptions.length>512,selectedArgv:selected(process.argv),selectedExecArgv:selected(process.execArgv)}})()`,
    )
    await action('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state =>
        state.game?.ready &&
        state.game.combat?.status === 'ready' &&
        state.game.combat.supported &&
        state.controls.panel &&
        state.game.inventory?.status === 'ready' &&
        state.game.character?.status === 'ready',
      'Owned combat workshop did not start',
    )
    check(
      report.initial.game.map.id === COMBAT_MAP &&
        fighter(report.initial).health === 30 &&
        fighter(report.initial).fatigue === 30 &&
        fighter(report.initial, NPC_ID).life === 'conscious' &&
        JSON.stringify(report.initial.game.player.location) === '[3,5]' &&
        report.initial.game.combat.targets.find(row => row.id === NPC_ID)?.attackable,
      'Combat fixture initial life, neutral vitals or far attack approach capability is incorrect',
    )
    pose(report.initial, '0', 'Stand')
    pose(report.initial, NPC_ID, 'Stand')
    report.initialSkillControls = await skillControls()
    check(
      report.initial.game.character.unspentPoints === 5 &&
        report.initial.game.character.skills.technologyPoints === 0 &&
        report.initial.game.character.skills.rows.every(row => row.points === 0 && row.value === 0),
      'Combat workshop did not start with zero invested ranks and raw technology points',
    )
    await observerReady()
    await pause(true)
    await checkpoint('save')
    baseline = fs.readFileSync(checkpointPath!)
    report.initialCheckpoint = saved()
    // Exercise the ordinary far Attack and Cancel controls on a saved branch.
    // The original encounter below reloads this same initial image first.
    const approachImpactsAt = impacts.length
    await evaluate(
      `(() => {const select=document.getElementById('combat-target');select.value=${JSON.stringify(NPC_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    )
    const approachMatches = (state: RendererValue) => {
      const actor = state.game.authority.actor,
        command = actor?.lastCommand
      return (
        actor?.movement &&
        command?.type === 'attack' &&
        command.status === 'accepted' &&
        command.targetId === NPC_ID &&
        actor.movement.commandId === command.id &&
        state.game.player.moving &&
        !adjacentTarget(state) &&
        state.game.combat?.status === 'ready' &&
        state.game.combat.busy &&
        state.game.combat.canCancel &&
        !fighter(state)?.action &&
        publicCombat(state).actors.every(row => !row.action)
      )
    }
    const unchangedApproachVitals = (state: RendererValue) =>
      publicCombat(state).actors.every(row => {
        const before = fighter(report.initial, row.id)
        return before && row.health === before.health && row.fatigue === before.fatigue && row.life === before.life
      })
    await pause(false)
    await action('attack-target', `globalThis.AGate._engine.client.attackTarget(${JSON.stringify(NPC_ID)})`)
    report.farApproach = await waitFor(
      approachMatches,
      'Far Attack did not publish its cancellable movement before any CombatAction',
      3000,
    )
    check(unchangedApproachVitals(report.farApproach), 'Approaching an opponent changed combat vitals before a strike')
    await action('cancel-attack', 'globalThis.AGate._engine.client.cancelAttack()')
    report.approachCancelled = await waitFor(
      state =>
        !state.game.authority.actor?.movement &&
        !state.game.player.moving &&
        state.game.authority.actor?.lastCommand?.type === 'cancel-attack' &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.game.combat?.status === 'ready' &&
        !state.game.combat.busy &&
        !state.game.combat.canCancel &&
        publicCombat(state).actors.every(row => !row.action),
      'Cancel Attack did not clear the public approach without starting a strike',
      3000,
    )
    check(unchangedApproachVitals(report.approachCancelled), 'Cancelled approach changed combat vitals')
    await pause(true)
    report.approachCancelledSaved = await checkpoint('save')
    const cancelledApproachDocument = saved()
    check(
      JSON.stringify(replaySummary(cancelledApproachDocument)) ===
        JSON.stringify(replaySummary(report.initialCheckpoint)) &&
        JSON.stringify(cancelledApproachDocument.resources.actors) ===
          JSON.stringify(report.initialCheckpoint.resources.actors) &&
        cancelledApproachDocument.combat.nextActionId === report.initialCheckpoint.combat.nextActionId &&
        cancelledApproachDocument.combat.actors.every(row => !row.action),
      'Cancelled approach advanced RNG, combat effects or action allocation',
    )
    const approachSnapshots = snapshots.filter(
      row =>
        row.revision >= report.farApproach.game.authority.revision &&
        row.revision <= report.approachCancelled.game.authority.revision,
    )
    check(
      approachSnapshots.length > 0 &&
        approachSnapshots.every(row =>
          row.combat.actors.every(actor => {
            const before = fighter(report.initial, actor.id)
            return (
              !actor.action &&
              before &&
              actor.health === before.health &&
              actor.fatigue === before.fatigue &&
              actor.life === before.life
            )
          }),
        ),
      'Observer saw an action or vital change during the cancelled approach',
    )
    report.approachCancelledObserver = await converge(report.approachCancelled)
    await pause(false)
    await action('attack-target', `globalThis.AGate._engine.client.attackTarget(${JSON.stringify(NPC_ID)})`)
    report.repeatedApproach = await waitFor(
      state =>
        approachMatches(state) &&
        state.game.authority.actor.lastCommand.id > report.farApproach.game.authority.actor.lastCommand.id,
      'Repeated far Attack did not start another public approach',
      3000,
    )
    report.approachStrike = await waitFor(
      state =>
        !!fighter(state)?.action &&
        fighter(state).action.targetId === NPC_ID &&
        !state.game.authority.actor?.movement &&
        state.game.combat?.status === 'ready' &&
        state.playerPose?.animation === 'Attack' &&
        state.playerPose.path.endsWith('/Attack') &&
        !state.playerPose.loading,
      'Attack approach did not become a real adjacent strike with directional artwork',
      10000,
    )
    pose(report.approachStrike, '0', 'Attack')
    const approachActionId = fighter(report.approachStrike).action.id
    report.approachResolved = await waitFor(
      state =>
        impacts
          .slice(approachImpactsAt)
          .some(row => row.actorId === '0' && row.targetId === NPC_ID && row.id === approachActionId),
      'Approached player strike did not resolve',
      5000,
    )
    await pause(true)
    report.approachImpacts = impacts.slice(approachImpactsAt)
    fs.writeFileSync(checkpointPath!, baseline)
    report.approachRewind = await checkpoint('load')
    check(
      JSON.stringify(replaySummary(saved())) === JSON.stringify(replaySummary(report.initialCheckpoint)) &&
        JSON.stringify(saved().resources.actors) === JSON.stringify(report.initialCheckpoint.resources.actors) &&
        saved().combat.nextActionId === report.initialCheckpoint.combat.nextActionId &&
        JSON.stringify(report.approachRewind.game.player.location) === '[3,5]' &&
        !report.approachRewind.game.authority.actor?.movement &&
        publicCombat(report.approachRewind).actors.every(row => !row.action),
      'Approach branch rewind did not restore the original deterministic encounter',
    )
    // Keep the old encounter's damage and no-damage witnesses independent.
    impacts.length = approachImpactsAt
    pendingActions.clear()
    await pause(false)
    // A separate saved branch proves a real tech purchase and raw counter.
    // The encounter build then spends the original five CP on melee/Dodge.
    report.technologyPurchase = await purchaseSkill('firearms')
    check(
      report.technologyPurchase.points === 1 &&
        report.technologyPurchase.value === 4 &&
        report.technologyPurchase.unspentPoints === 4 &&
        report.technologyPurchase.keyStatValue === 8 &&
        report.technologyPurchase.canIncrease === false,
      'The eight-point governing attribute did not stop a second technology rank while CP remained',
    )
    await pause(true)
    report.technologySaved = await checkpoint('save')
    const technologyDocument = saved()
    check(
      technologyDocument.character.skills.points[13] === 1 &&
        technologyDocument.character.skills.technologyPoints === 1 &&
        technologyDocument.character.unspentPoints === 4,
      'The technology checkpoint omitted its invested rank or raw counter',
    )
    report.technologyRestored = await checkpoint('load')
    check(
      skill(report.technologyRestored, 'firearms').points === 1 &&
        report.technologyRestored.game.character.skills.technologyPoints === 1 &&
        report.technologyRestored.game.character.unspentPoints === 4,
      'Loading the technology branch changed its purchased state',
    )
    report.technologySkillControls = await skillControls()
    fs.writeFileSync(checkpointPath!, baseline)
    report.skillRewind = await checkpoint('load')
    check(
      report.skillRewind.game.character.unspentPoints === 5 &&
        report.skillRewind.game.character.skills.technologyPoints === 0 &&
        report.skillRewind.game.character.skills.rows.every(row => row.points === 0),
      'Prepurchase rewind retained a future skill investment',
    )
    await pause(false)
    report.preparation = []
    for (const statId of ['dexterity']) {
      const before = await waitFor(
        state => state.game.character?.status === 'ready',
        'Character preparation view did not become ready',
      )
      const oldValue = before.game.character.attributes.find(row => row.id === statId).value
      if (testInput) await button('increase-attribute', statId, 'statId')
      else await evaluate(`globalThis.AGate._engine.client.spendCharacterPoint(${JSON.stringify(statId)})`)
      const after = await waitFor(
        state =>
          state.game.character?.status === 'ready' &&
          state.game.character.attributes.find(row => row.id === statId).value === oldValue + 1 &&
          state.game.character.unspentPoints === before.game.character.unspentPoints - 1,
        'A native attribute purchase did not conserve its character point',
      )
      report.preparation.push({ statId, value: oldValue + 1, derived: after.game.character.derived })
    }
    for (const skillId of ['melee', 'melee', 'dodge', 'dodge']) report.preparation.push(await purchaseSkill(skillId))
    report.prepared = await read()
    check(
      fighter(report.prepared).maxHealth === 30 &&
        fighter(report.prepared).maxFatigue === 30 &&
        report.prepared.game.character.unspentPoints === 0 &&
        skill(report.prepared, 'melee').points === 2 &&
        skill(report.prepared, 'melee').value === 8 &&
        skill(report.prepared, 'dodge').points === 2 &&
        skill(report.prepared, 'dodge').value === 8 &&
        report.prepared.game.character.skills.technologyPoints === 0,
      'The five-point melee/Dodge preparation changed its declared build',
    )
    check(
      !skill(report.prepared, 'melee').canIncrease && !skill(report.prepared, 'dodge').canIncrease,
      'The completed build advertised another unaffordable purchase',
    )
    report.preparedSkillControls = await skillControls()
    report.skillScope = {
      profile: 'original-skill-points-v1',
      initialRanks: 'zero',
      visibleInput: testInput ? 'native Electron pointer' : 'ordinary ClientEngine command',
      combatEvidence:
        'actual encounter and checkpoint replay; fighter input consumption is checked separately by deterministic authority tests',
      rangedCastingTrainingActions: 'not exercised or granted by rank purchases',
    }
    await evaluate(
      `(() => {const select=document.getElementById('container-target');select.value=${JSON.stringify(ARMORY_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    )
    await action('inspect-container', `globalThis.AGate._engine.client.useTarget(${JSON.stringify(ARMORY_ID)})`)
    await waitFor(
      state =>
        state.game.interaction?.inspected &&
        state.game.interaction.targetId === ARMORY_ID &&
        state.game.interaction.items?.length === 4,
      'Combat armory did not expose four owned objects',
    )
    await action('take-all-items', `globalThis.AGate._engine.client.takeAllItems(${JSON.stringify(ARMORY_ID)})`)
    await waitFor(
      state => state.game.inventory?.status === 'ready' && state.game.inventory.items.length === 4,
      'Combat armory transfer did not finish',
    )
    await equip(ARMOR_ID)
    await equip(SWORD_ID)
    await equip(SHIELD_ID)
    await action('toggle-combat-mode', 'globalThis.AGate._engine.client.setCombatMode(true)')
    report.equipped = await waitFor(
      state => state.game.inventory?.equipment?.combatMode === true && !state.playerPose.loading,
      'Combat stance did not draw owned equipment',
    )
    await evaluate(
      `(() => {const select=document.getElementById('combat-target');select.value=${JSON.stringify(NPC_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    )
    await floor(6, 5)
    report.adjacent = await waitFor(
      state =>
        !state.game.player.moving &&
        adjacentTarget(state) &&
        state.game.combat?.targets?.find(row => row.id === NPC_ID)?.attackable,
      'Hostile Utility AI did not approach the adjacent player',
    )
    report.attack = await attack()
    pose(report.attack, '0', 'Attack')
    await action('cancel-attack', 'globalThis.AGate._engine.client.cancelAttack()')
    report.cancelled = await waitFor(
      state => !fighter(state)?.action && state.game.combat?.status === 'ready',
      'Native cancellation did not remove the pending intention',
    )
    check(
      fighter(report.cancelled, NPC_ID).health === fighter(report.attack, NPC_ID).health &&
        fighter(report.cancelled, NPC_ID).fatigue === fighter(report.attack, NPC_ID).fatigue,
      'Canceled attack damaged its target',
    )
    report.secondAttack = await attack()
    await pause(true)
    report.midAction = await checkpoint('save')
    midAction = fs.readFileSync(checkpointPath!)
    const originalAction = saved().combat.actors.find(row => row.id === '0').action
    check(
      originalAction && !originalAction.resolved && originalAction.impactAtMs > saved().combat.clockMs,
      'Mid-action checkpoint missed the pending impact',
    )
    const capturedActions = saved()
      .combat.actors.filter(row => row.action)
      .map(row => ({ actorId: row.id, ...row.action }))
    const capturedNextActionId = saved().combat.nextActionId
    const replayBarrierAt = Math.max(...capturedActions.map(row => row.impactAtMs))
    report.replayWindow = { capturedActions, capturedNextActionId, replayBarrierAt }
    const checkReplayWindow = (state: RendererValue) => {
      const fresh = state.actors.flatMap(row =>
        row.action && row.action.id >= capturedNextActionId ? [row.action] : [],
      )
      check(
        fresh.every(action => !action.resolved) && state.nextActionId === capturedNextActionId + fresh.length,
        'Native replay sampling crossed a fresh autonomous impact or retired intention',
      )
    }
    report.paused = await read()
    await delay(150)
    const pausedAgain = await read()
    check(
      JSON.stringify(publicCombat(report.paused)) === JSON.stringify(publicCombat(pausedAgain)) &&
        report.paused.playerPose.frame === pausedAgain.playerPose.frame &&
        report.paused.npcPose.frame === pausedAgain.npcPose.frame,
      'Combat clock or vitals advanced while paused',
    )
    await pause(false)
    await waitFor(state => publicCombat(state).clockMs >= replayBarrierAt, 'Saved impacts did not resolve after resume')
    await pause(true)
    await checkpoint('save')
    report.firstResolutionCombat = saved().combat
    checkReplayWindow(saved().combat)
    report.firstResolution = replaySummary(saved())
    fs.writeFileSync(checkpointPath!, midAction)
    report.restoredAction = await checkpoint('load')
    check(
      publicCombat(report.restoredAction).epoch > publicCombat(report.midAction).epoch &&
        JSON.stringify(fighter(report.restoredAction).action) === JSON.stringify(originalAction),
      'Checkpoint did not restore the exact action with a new presentation epoch',
    )
    pose(report.restoredAction, '0', 'Attack')
    await pause(false)
    await waitFor(
      state => publicCombat(state).clockMs >= replayBarrierAt,
      'Replayed impacts did not resolve after resume',
    )
    await pause(true)
    await checkpoint('save')
    report.replayedResolutionCombat = saved().combat
    checkReplayWindow(saved().combat)
    report.replayedResolution = replaySummary(saved())
    check(
      JSON.stringify(report.firstResolution) === JSON.stringify(report.replayedResolution),
      'Mid-action restore changed RNG or combat consequences',
    )
    report.replayedResolution.observer = await converge(await read())
    await pause(false)
    let rounds = 0
    while (rounds++ < 40) {
      const state = await read()
      if (state.game.combat?.outcome === 'victory' || fighter(state, NPC_ID).life === 'dead') break
      check(fighter(state).life === 'conscious', 'Equipped player lost the authored encounter')
      const capability =
        state.game.combat?.status === 'ready' && state.game.combat.targets.find(row => row.id === NPC_ID)?.attackable
      if (capability) {
        await action('attack-target', `globalThis.AGate._engine.client.attackTarget(${JSON.stringify(NPC_ID)})`)
        await delay(60)
      } else {
        rounds--
        await delay(20)
      }
      check(Date.now() < started + timeout - 20000, 'Victory combat exceeded its bounded time allowance')
    }
    report.victory = await waitFor(
      state =>
        state.game.combat?.outcome === 'victory' &&
        fighter(state, NPC_ID).life === 'dead' &&
        !state.npcPose.loading &&
        state.npcPose.frame === 4,
      'Equipped player did not complete the encounter',
    )
    pose(report.victory, NPC_ID, 'Death')
    await pause(true)
    report.victorySaved = await checkpoint('save')
    const victoryDocument = saved(),
      victoryBytes = fs.readFileSync(checkpointPath!)
    report.victoryCheckpoint = victoryDocument
    check(
      victoryDocument.combat.completedEncounterIds.includes(ENCOUNTER_ID) &&
        victoryDocument.character.experiencePoints === EXPERIENCE_REWARD,
      'Victory did not award its encounter experience exactly once',
    )
    await checkpoint('load')
    await pause(false)
    await delay(250)
    await pause(true)
    await checkpoint('save')
    check(
      saved().character.experiencePoints === EXPERIENCE_REWARD && saved().combat.completedEncounterIds.length === 1,
      'Restoring completed combat duplicated its experience reward',
    )
    report.victory.observer = await converge(await read())
    // The workshop station is owned editable TS. Retail potion30282 and FX120
    // stay separate, unsupported content rather than an invented substitute.
    await pause(false)
    await floor(3, 7)
    await waitFor(
      state => !state.game.player.moving && state.game.player.location[0] === 3 && state.game.player.location[1] === 7,
      'Victorious player did not reach the recovery station',
    )
    await pause(true)
    await checkpoint('save')
    const woundsDocument = saved(),
      woundsBytes = fs.readFileSync(checkpointPath!)
    const woundedPlayer = woundsDocument.resources.actors.find(row => row.id === '0')
    check(
      woundedPlayer.healthDamage > 0 && woundedPlayer.fatigueDamage > 0,
      'Recovery witness needs actual combat wounds in both resources',
    )
    report.recovery = {
      scope: 'owned recovery station; no retail potion or spell effects claim',
      wounded: woundsDocument,
    }
    await pause(false)
    report.recovery.first = await recoverAtStation()
    await pause(true)
    await checkpoint('save')
    report.recovery.healed = saved()
    const healedPlayer = report.recovery.healed.resources.actors.find(row => row.id === '0')
    check(
      healedPlayer.healthDamage === 0 &&
        healedPlayer.fatigueDamage === 0 &&
        healedPlayer.fatigueRecoveryAtMs === null &&
        report.recovery.healed.combat.rngState === woundsDocument.combat.rngState &&
        report.recovery.healed.scripts.engine.shared.variables['combat:0'] === 1,
      'Recovery did not atomically preserve RNG and commit the one script service',
    )
    fs.writeFileSync(checkpointPath!, woundsBytes)
    report.recovery.rewound = await checkpoint('load')
    check(
      fighter(report.recovery.rewound).health ===
        fighter(report.recovery.first).maxHealth - woundedPlayer.healthDamage &&
        fighter(report.recovery.rewound).fatigue ===
          fighter(report.recovery.first).maxFatigue - woundedPlayer.fatigueDamage,
      'Recovery checkpoint rewind did not restore visible wounds',
    )
    await pause(false)
    report.recovery.replayed = await recoverAtStation()
    await pause(true)
    await checkpoint('save')
    report.recovery.replayedDocument = saved()
    const replayedPlayer = report.recovery.replayedDocument.resources.actors.find(row => row.id === '0')
    check(
      replayedPlayer.healthDamage === 0 &&
        replayedPlayer.fatigueDamage === 0 &&
        replayedPlayer.fatigueRecoveryAtMs === null &&
        report.recovery.replayedDocument.combat.rngState === woundsDocument.combat.rngState &&
        report.recovery.replayedDocument.scripts.engine.shared.variables['combat:0'] === 1,
      'Recovery replay duplicated script state or altered combat RNG',
    )
    report.recovery.observer = await converge(await read())
    fs.writeFileSync(checkpointPath!, baseline)
    report.defeatBaseline = await checkpoint('load')
    await pause(false)
    await floor(6, 5)
    report.defeat = await waitFor(
      state =>
        state.game.combat?.outcome === 'defeat' &&
        fighter(state).life !== 'conscious' &&
        state.controls.defeat &&
        state.controls.loadEnabled &&
        !state.playerPose.loading,
      'Idle hostile AI did not reach a recoverable defeat',
      35000,
    )
    pose(report.defeat, '0', fighter(report.defeat).life === 'dead' ? 'Death' : 'Unconscious')
    await pause(true)
    await checkpoint('save')
    check(
      saved().combat.completedEncounterIds.length === 0 && saved().character.experiencePoints === 0,
      'Defeat accidentally completed the encounter reward',
    )
    fs.writeFileSync(checkpointPath!, victoryBytes)
    report.recovered = await checkpoint('load')
    check(
      fighter(report.recovered).life === 'conscious' &&
        fighter(report.recovered, NPC_ID).life === 'dead' &&
        report.recovered.game.combat.outcome === 'victory',
      'Defeat UI could not restore a valid victorious checkpoint',
    )
    report.recovered.observer = await converge(report.recovered)
    report.impacts = impacts
    check(
      impacts.some(row => row.targetHealthLoss > 0) && impacts.some(row => row.targetFatigueLoss > 0),
      'No authoritative HP and fatigue damage were observed',
    )
    check(
      impacts.some(
        row =>
          row.targetHealthLoss === 0 &&
          row.targetFatigueLoss === 0 &&
          row.actorHealthLoss === 0 &&
          row.actorFatigueLoss === 0 &&
          row.actorLife === 'conscious' &&
          row.targetLife === 'conscious',
      ),
      'No resolved attack without damage was observed',
    )
    check(privacyErrors.length === 0, privacyErrors[0])
    report.observerSnapshots = snapshots.length
    report.final = await pause(false)
    report.ok = true
  } catch (error) {
    report.error = `Combat check failed: ${error instanceof Error ? error.message : String(error)}`
    if (lastRead) report.lastState = lastRead
  } finally {
    observer?.removeAllListeners()
    observer?.disconnect()
  }
  report.elapsedMs = Date.now() - started
  return report
}

module.exports = { runCombatSmoke }
