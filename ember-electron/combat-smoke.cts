// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
'use strict'

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { COMBAT_MAP, NPC_ID, ARMORY_ID, SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID,
  ENCOUNTER_ID, EXPERIENCE_REWARD } = require('../examples/combat-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface CombatSmokeOptions { timeout?: number; testInput?: boolean; checkpointPath?: string }

/** The native controls are the only writers of gameplay state. Disk inspection
 * proves the private RNG/action checkpoint, and the observer proves replication. */
async function runCombatSmoke(contents: WebContents, { timeout = 120000, testInput = false, checkpointPath }: CombatSmokeOptions = {}) {
  const started = Date.now(), snapshots: RendererValue[] = [], privacyErrors: string[] = []
  const report: Record<string, RendererValue> = { ok: false, scenario: 'owned-combat', nativeInput: testInput, nativeInputs: [] }
  const gear = [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID]
  const pendingActions = new Map<number, RendererValue>(), impacts: RendererValue[] = []
  report.impacts = impacts
  let observer: Socket | undefined, lastRead: RendererValue, baseline: Buffer, midAction: Buffer, observedEpoch: number | undefined
  const check = (condition: unknown, message: string): void => { if (!condition) throw new Error(message) }
  async function evaluate(source: string): Promise<RendererValue> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try { return await Promise.race([contents.executeJavaScript(source), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Combat witness exceeded its time limit')), Math.max(1, started + timeout - Date.now()))
    })]) } finally { clearTimeout(timer) }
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
          draw:((button)=>button?{disabled:button.disabled,mode:button.dataset.combatMode,label:button.textContent}:null)(document.querySelector('[data-action="toggle-combat-mode"]'))}};
    })()`)
    lastRead = value; return value
  }
  const publicCombat = (state: RendererValue) => state.game?.combatPublic
  const fighter = (state: RendererValue, id = '0') => publicCombat(state)?.actors.find(row => row.id === id)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, limit = 20000) {
    console.log(`OPENARCANUM_COMBAT_STEP ${message}`)
    const deadline = Math.min(started + timeout, Date.now() + limit)
    while (Date.now() < deadline) {
      const state = await read(); check(!state.error, state.error); check(privacyErrors.length === 0, privacyErrors[0])
      if (predicate(state)) return state
      await delay(10)
    }
    throw new Error(message)
  }
  async function button(action: string, value: string | null = null, attribute = 'itemId') {
    const end = Math.min(started + timeout, Date.now() + 3000)
    let point: RendererValue, previousPoint: string | undefined, stableAt = 0
    // Equipment publishes its private ready view before Ember clears the
    // command guard. A later combat-capability refresh can also disable the
    // control. Wait for one stable enabled control; never retry an intention.
    // Impact-sensitive cancel/pause controls use their existing exact gates.
    const stableFor = action === 'toggle-combat-mode' ? 150 : ['equip-item', 'increase-attribute'].includes(action) ? 100 : 16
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
      if (!identity || identity !== previousPoint) { previousPoint = identity; stableAt = Date.now() }
      if (point && Date.now() - stableAt >= stableFor) break
      await delay(5)
    } while (Date.now() < end)
    check(point && Date.now() - stableAt >= stableFor, `Native ${action} control is unavailable or did not settle`)
    report.nativeInputs.push({ action, ...point, stableMs: Date.now() - stableAt })
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function action(name: string, expression: string, value: string | null = null) {
    if (testInput) await button(name, value)
    else await evaluate(expression)
  }
  async function pause(paused: boolean) {
    const current = await read()
    if (current.game.authority.pause.paused !== paused) await action('toggle-pause', `globalThis.AGate._engine.client.setPaused(${paused})`)
    return waitFor(state => state.game?.authority?.pause?.paused === paused && state.game.pause?.status === 'completed', 'Combat pause control did not commit')
  }
  async function checkpoint(kind: 'save' | 'load') {
    const before = await read()
    await action(kind === 'save' ? 'save-checkpoint' : 'load-checkpoint', `globalThis.AGate._engine.client.${kind === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`)
    return waitFor(state => state.game?.authority?.checkpoint?.lastAction === kind && state.checkpoint?.status === 'completed' &&
      state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
      state.game.authority.actor.lastCommand?.type === kind && state.game.combat?.status === 'ready' &&
      !state.playerPose.loading && !state.npcPose.loading, `Native ${kind} did not settle combat and presentation`)
  }
  function saved() {
    check(checkpointPath, 'Combat native replay requires its isolated checkpoint path')
    return JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
  }
  function pose(state: RendererValue, id: string, animation: string) {
    const value = id === '0' ? state.playerPose : state.npcPose
    check(value?.rendered && value.visible && !value.loading && value.width === 48 && value.height === 76 &&
      value.path.endsWith(`/${animation}`) && value.animation === animation, `Rendered ${id} does not match authoritative ${animation}`)
  }
  function receive(snapshot: RendererValue) {
    const text = JSON.stringify(snapshot)
    if (/"(?:rngState|seed|meleeSkill|dodgeSkill|normalResistance|criticalEffects|canCancel|attackable|outcome|targets|completedEncounterIds|inventory|equipment|items|healthDamage|fatigueDamage)"\s*:/.test(text) ||
      gear.some(id => text.includes(id)) || text.includes(ENCOUNTER_ID)) privacyErrors.push('Observer received private combat rules, capabilities, RNG or inventory')
    snapshots.push(snapshot); if (snapshots.length > 1024) snapshots.shift()
    const combat = snapshot.combat
    if (!combat) return
    if (observedEpoch !== combat.epoch) { pendingActions.clear(); observedEpoch = combat.epoch }
    for (const actor of combat.actors) {
      const current = actor.action
      if (!current) continue
      const previous = pendingActions.get(current.id)
      if (!previous && !current.resolved) pendingActions.set(current.id, { epoch: combat.epoch, actorId: actor.id,
        targetId: current.targetId, actorHealth: actor.health, actorFatigue: actor.fatigue,
        target: combat.actors.find(row => row.id === current.targetId) })
      else if (previous?.epoch === combat.epoch && current.resolved) {
        const target = combat.actors.find(row => row.id === current.targetId)
        impacts.push({ id: current.id, actorId: actor.id, targetId: target.id,
          targetHealthLoss: previous.target.health - target.health, targetFatigueLoss: previous.target.fatigue - target.fatigue,
          actorHealthLoss: previous.actorHealth - actor.health, actorFatigueLoss: previous.actorFatigue - actor.fatigue,
          actorLife: actor.life, targetLife: target.life })
        pendingActions.delete(current.id)
      }
    }
  }
  async function observerReady() {
    const session = await evaluate('globalThis.AGate._engine.client.options.authoritySession')
    observer = io(session.url, { auth: { version: 4, token: session.observerToken }, transports: ['websocket'], reconnection: false, autoConnect: false, forceNew: true, timeout: 5000 })
    observer.on('authority:snapshot', receive)
    observer.on('authority:presentation', () => privacyErrors.push('Observer received a private presentation event'))
    await new Promise<void>((resolve, reject) => { observer!.once('connect', resolve); observer!.once('connect_error', reject); observer!.connect() })
    const joined = await observer.timeout(5000).emitWithAck('authority:join', { version: 4 })
    check(joined?.ok && joined.role === 'observer', 'Combat observer did not join')
    receive(joined.snapshot)
  }
  async function converge(state: RendererValue) {
    const end = Math.min(started + timeout, Date.now() + 4000)
    while (Date.now() < end) {
      check(privacyErrors.length === 0, privacyErrors[0])
      const snapshot = snapshots.find(row => row.revision === state.game.authority.revision)
      if (snapshot) {
        check(JSON.stringify(snapshot.combat) === JSON.stringify(publicCombat(state)), 'Observer disagrees on combat clock, action, pose or vitals')
        return { revision: snapshot.revision, epoch: snapshot.combat.epoch, privateCombatAbsent: true }
      }
      await delay(10)
    }
    throw new Error('Observer missed a committed combat snapshot')
  }
  async function attack() {
    await waitFor(state => state.game.combat?.status === 'ready' && state.game.combat.targets?.find(row => row.id === NPC_ID)?.attackable,
      'No adjacent attack capability became available')
    await action('attack-target', `globalThis.AGate._engine.client.attackTarget(${JSON.stringify(NPC_ID)})`)
    return waitFor(state => !!fighter(state)?.action && state.game.combat?.status === 'ready' &&
      state.playerPose?.animation === 'Attack' && state.playerPose.path.endsWith('/Attack') && !state.playerPose.loading,
      'Native attack did not settle its server action and directional artwork', 3000)
  }
  async function equip(itemId: string) {
    await action('equip-item', `globalThis.AGate._engine.client.equipInventoryItem(${JSON.stringify(itemId)})`, itemId)
    return waitFor(state => state.game.inventory?.status === 'ready' && state.game.inventory.equipment.slots.some(row => row.itemId === itemId),
      'Owned combat equipment did not commit')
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
  const replaySummary = (document: RendererValue) => ({ rngState: document.combat.rngState,
    actors: document.combat.actors.map(row => ({ id: row.id, healthDamage: row.healthDamage, fatigueDamage: row.fatigueDamage })),
    completedEncounterIds: document.combat.completedEncounterIds, experiencePoints: document.character.experiencePoints })
  try {
    await action('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(state => state.game?.ready && state.game.combat?.status === 'ready' && state.game.combat.supported &&
      state.controls.panel && state.game.inventory?.status === 'ready', 'Owned combat workshop did not start')
    check(report.initial.game.map.id === COMBAT_MAP && fighter(report.initial).health === 30 && fighter(report.initial).fatigue === 30 &&
      fighter(report.initial, NPC_ID).life === 'conscious' && !report.initial.game.combat.targets[0].attackable,
      'Combat fixture initial life, neutral vitals or adjacent-only capability is incorrect')
    pose(report.initial, '0', 'Stand'); pose(report.initial, NPC_ID, 'Stand')
    await observerReady()
    await pause(true); await checkpoint('save')
    baseline = fs.readFileSync(checkpointPath!)
    report.initialCheckpoint = saved()
    await pause(false)
    report.preparation = []
    for (const statId of ['strength', 'strength', 'dexterity', 'dexterity', 'dexterity']) {
      const before = await waitFor(state => state.game.character?.status === 'ready', 'Character preparation view did not become ready')
      const oldValue = before.game.character.attributes.find(row => row.id === statId).value
      if (testInput) await button('increase-attribute', statId, 'statId')
      else await evaluate(`globalThis.AGate._engine.client.spendCharacterPoint(${JSON.stringify(statId)})`)
      const after = await waitFor(state => state.game.character?.status === 'ready' &&
        state.game.character.attributes.find(row => row.id === statId).value === oldValue + 1 &&
        state.game.character.unspentPoints === before.game.character.unspentPoints - 1,
        'A native attribute purchase did not conserve its character point')
      report.preparation.push({ statId, value: oldValue + 1, derived: after.game.character.derived })
    }
    report.prepared = await read()
    check(fighter(report.prepared).maxHealth === 34 && fighter(report.prepared).maxFatigue === 30 &&
      report.prepared.game.character.unspentPoints === 0, 'Prepared Strength did not update authoritative combat capacities')
    await evaluate(`(() => {const select=document.getElementById('container-target');select.value=${JSON.stringify(ARMORY_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`)
    await action('inspect-container', `globalThis.AGate._engine.client.useTarget(${JSON.stringify(ARMORY_ID)})`)
    await waitFor(state => state.game.interaction?.inspected && state.game.interaction.targetId === ARMORY_ID && state.game.interaction.items?.length === 4,
      'Combat armory did not expose four owned objects')
    await action('take-all-items', `globalThis.AGate._engine.client.takeAllItems(${JSON.stringify(ARMORY_ID)})`)
    await waitFor(state => state.game.inventory?.status === 'ready' && state.game.inventory.items.length === 4, 'Combat armory transfer did not finish')
    await equip(ARMOR_ID); await equip(SWORD_ID); await equip(SHIELD_ID)
    await action('toggle-combat-mode', 'globalThis.AGate._engine.client.setCombatMode(true)')
    report.equipped = await waitFor(state => state.game.inventory?.equipment?.combatMode === true && !state.playerPose.loading, 'Combat stance did not draw owned equipment')
    await evaluate(`(() => {const select=document.getElementById('combat-target');select.value=${JSON.stringify(NPC_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`)
    await floor(6, 5)
    report.adjacent = await waitFor(state => !state.game.player.moving && state.game.combat?.targets?.find(row => row.id === NPC_ID)?.attackable,
      'Hostile Utility AI did not approach the adjacent player')
    report.attack = await attack()
    pose(report.attack, '0', 'Attack')
    await action('cancel-attack', 'globalThis.AGate._engine.client.cancelAttack()')
    report.cancelled = await waitFor(state => !fighter(state)?.action && state.game.combat?.status === 'ready', 'Native cancellation did not remove the pending intention')
    check(fighter(report.cancelled, NPC_ID).health === fighter(report.attack, NPC_ID).health &&
      fighter(report.cancelled, NPC_ID).fatigue === fighter(report.attack, NPC_ID).fatigue, 'Canceled attack damaged its target')
    report.secondAttack = await attack()
    await pause(true)
    report.midAction = await checkpoint('save')
    midAction = fs.readFileSync(checkpointPath!)
    const originalAction = saved().combat.actors.find(row => row.id === '0').action
    check(originalAction && !originalAction.resolved && originalAction.impactAtMs > saved().combat.clockMs, 'Mid-action checkpoint missed the pending impact')
    report.paused = await read(); await delay(150)
    const pausedAgain = await read()
    check(JSON.stringify(publicCombat(report.paused)) === JSON.stringify(publicCombat(pausedAgain)) &&
      report.paused.playerPose.frame === pausedAgain.playerPose.frame && report.paused.npcPose.frame === pausedAgain.npcPose.frame, 'Combat clock or vitals advanced while paused')
    await pause(false)
    await waitFor(state => publicCombat(state).clockMs >= originalAction.endsAtMs, 'Saved attack did not resolve after resume')
    await pause(true); await checkpoint('save')
    report.firstResolution = replaySummary(saved())
    fs.writeFileSync(checkpointPath!, midAction)
    report.restoredAction = await checkpoint('load')
    check(publicCombat(report.restoredAction).epoch > publicCombat(report.midAction).epoch &&
      JSON.stringify(fighter(report.restoredAction).action) === JSON.stringify(originalAction), 'Checkpoint did not restore the exact action with a new presentation epoch')
    pose(report.restoredAction, '0', 'Attack')
    await pause(false)
    await waitFor(state => publicCombat(state).clockMs >= originalAction.endsAtMs, 'Replayed attack did not resolve after resume')
    await pause(true); await checkpoint('save')
    report.replayedResolution = replaySummary(saved())
    check(JSON.stringify(report.firstResolution) === JSON.stringify(report.replayedResolution), 'Mid-action restore changed RNG or combat consequences')
    report.replayedResolution.observer = await converge(await read())
    await pause(false)
    let rounds = 0
    while (rounds++ < 40) {
      const state = await read()
      if (state.game.combat?.outcome === 'victory' || fighter(state, NPC_ID).life === 'dead') break
      check(fighter(state).life === 'conscious', 'Equipped player lost the authored encounter')
      const capability = state.game.combat?.status === 'ready' && state.game.combat.targets.find(row => row.id === NPC_ID)?.attackable
      if (capability) {
        await action('attack-target', `globalThis.AGate._engine.client.attackTarget(${JSON.stringify(NPC_ID)})`)
        await delay(60)
      } else { rounds--; await delay(20) }
      check(Date.now() < started + timeout - 20000, 'Victory combat exceeded its bounded time allowance')
    }
    report.victory = await waitFor(state => state.game.combat?.outcome === 'victory' && fighter(state, NPC_ID).life === 'dead' && !state.npcPose.loading && state.npcPose.frame === 4,
      'Equipped player did not complete the encounter')
    pose(report.victory, NPC_ID, 'Death')
    await pause(true); report.victorySaved = await checkpoint('save')
    const victoryDocument = saved(), victoryBytes = fs.readFileSync(checkpointPath!)
    report.victoryCheckpoint = victoryDocument
    check(victoryDocument.combat.completedEncounterIds.includes(ENCOUNTER_ID) && victoryDocument.character.experiencePoints === EXPERIENCE_REWARD,
      'Victory did not award its encounter experience exactly once')
    await checkpoint('load'); await pause(false); await delay(250); await pause(true); await checkpoint('save')
    check(saved().character.experiencePoints === EXPERIENCE_REWARD && saved().combat.completedEncounterIds.length === 1,
      'Restoring completed combat duplicated its experience reward')
    report.victory.observer = await converge(await read())
    fs.writeFileSync(checkpointPath!, baseline)
    report.defeatBaseline = await checkpoint('load'); await pause(false)
    await floor(6, 5)
    report.defeat = await waitFor(state => state.game.combat?.outcome === 'defeat' && fighter(state).life !== 'conscious' && state.controls.defeat &&
      state.controls.loadEnabled && !state.playerPose.loading, 'Idle hostile AI did not reach a recoverable defeat', 35000)
    pose(report.defeat, '0', fighter(report.defeat).life === 'dead' ? 'Death' : 'Unconscious')
    await pause(true); await checkpoint('save')
    check(saved().combat.completedEncounterIds.length === 0 && saved().character.experiencePoints === 0,
      'Defeat accidentally completed the encounter reward')
    fs.writeFileSync(checkpointPath!, victoryBytes)
    report.recovered = await checkpoint('load')
    check(fighter(report.recovered).life === 'conscious' && fighter(report.recovered, NPC_ID).life === 'dead' &&
      report.recovered.game.combat.outcome === 'victory', 'Defeat UI could not restore a valid victorious checkpoint')
    report.recovered.observer = await converge(report.recovered)
    report.impacts = impacts
    check(impacts.some(row => row.targetHealthLoss > 0) && impacts.some(row => row.targetFatigueLoss > 0), 'No authoritative HP and fatigue damage were observed')
    check(impacts.some(row => row.targetHealthLoss === 0 && row.targetFatigueLoss === 0 && row.actorHealthLoss === 0 &&
      row.actorFatigueLoss === 0 && row.actorLife === 'conscious' && row.targetLife === 'conscious'), 'No resolved attack without damage was observed')
    check(privacyErrors.length === 0, privacyErrors[0])
    report.observerSnapshots = snapshots.length
    report.final = await pause(false)
    report.ok = true
  } catch (error) {
    report.error = `Combat check failed: ${error instanceof Error ? error.message : String(error)}`
    if (lastRead) report.lastState = lastRead
  } finally { observer?.removeAllListeners(); observer?.disconnect() }
  report.elapsedMs = Date.now() - started
  return report
}

module.exports = { runCombatSmoke }
