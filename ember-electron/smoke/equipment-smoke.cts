// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const {
  ARMORY_ID,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
  EQUIPMENT_LABELS,
} = require('../../examples/inventory-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface EquipmentSmokeOptions {
  timeout?: number
  testInput?: boolean
  checkpointPath?: string
}

/** Ordinary owner controls exercise owned equipment. Private source metadata
 * is inspected to prove equipping never changes inventory-location identity. */
async function runEquipmentSmoke(
  contents: WebContents,
  { timeout = 79000, testInput = false, checkpointPath }: EquipmentSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privacyErrors: string[] = []
  const report: Record<string, RendererValue> = { ok: false, scenario: 'owned-equipment', nativeInput: testInput }
  const ids = [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID]
  let observer: Socket | undefined, lastRead: RendererValue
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
            () => reject(new Error('Equipment witness exceeded its time limit')),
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
      const visual=client?.player?.visual?.classes?.current,sprite=visual?.sprite;
      return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
        error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,checkpoint:client?.checkpointState||null,
        pose:sprite?{path:sprite.path,stage:sprite.stage,frame:sprite.frame,frameKey:sprite.frameKey,
          loading:!!sprite.loading,rendered:!!sprite.iso.parent,visible:!!sprite.iso.visible,
          width:sprite.iso.texture?.frame?.width||0,height:sprite.iso.texture?.frame?.height||0,
          animation:visual.animation}:null,
        sourceItems:client?.ready?${JSON.stringify(ids)}.map(id=>{
          const entity=[...client.world.entityManager.entities.values()].find(value=>value.sourcePath===id);
          return {id,invLocation:entity?.item?.invLocation,parent:entity?.item?.parent,prototype:entity?.base?.prototype};
        }):[],
        controls:{panel:!!document.querySelector('[data-equipment-panel]'),
          armorClass:Number(document.querySelector('[data-equipment-armor-class]')?.textContent),
          strengthPenalty:Number(document.querySelector('[data-equipment-strength-penalty]')?.textContent),
          combatMode:document.querySelector('[data-action="toggle-combat-mode"]')?.getAttribute('data-combat-mode'),
          inventoryMessage:document.querySelector('[data-inventory-status]')?.textContent||'',
          slots:[...document.querySelectorAll('[data-equipment-slot]')].map(row=>({slot:row.dataset.equipmentSlot,
            location:Number(row.dataset.equipmentLocation),itemId:row.dataset.equipmentItemId||null,text:row.textContent}))}};
    })()`)
    lastRead = value
    return value
  }
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string) {
    console.log(`OPENARCANUM_EQUIPMENT_STEP ${message}`)
    const deadline = Math.min(started + timeout, Date.now() + 20000)
    while (Date.now() < deadline) {
      const state = await read()
      check(!state.error, state.error)
      check(privacyErrors.length === 0, privacyErrors[0])
      if (predicate(state)) return state
      await delay(20)
    }
    throw new Error(message)
  }
  async function button(action: string, value: string | null = null, attribute = 'itemId') {
    const end = Math.min(started + timeout, Date.now() + 3000)
    let point: RendererValue
    do {
      point = await evaluate(`(() => {
        const button=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>
          ${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attribute)}]===${JSON.stringify(value)});
        if(!button||button.disabled)return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});
        const r=button.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return r.width&&r.height&&document.elementFromPoint(x,y)===button?{x,y}:null;
      })()`)
      if (point) break
      await delay(25)
    } while (Date.now() < end)
    check(point, `Native ${action} control is unavailable`)
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    return point
  }
  const equipment = (state: RendererValue) => state.game?.inventory?.equipment
  const worn = (state: RendererValue, slot: string) =>
    equipment(state)?.slots.find(row => row.slot === slot)?.itemId ?? null
  const heldIds = (state: RendererValue) => state.game.inventory.items.map(row => row.id).sort()
  const sourceLocations = (state: RendererValue) =>
    state.sourceItems.map(row => [row.id, row.invLocation, row.prototype])
  async function change(action: 'equip' | 'unequip' | 'combat-mode', value: string | boolean) {
    if (testInput)
      await button(
        action === 'equip' ? 'equip-item' : action === 'unequip' ? 'unequip-slot' : 'toggle-combat-mode',
        action === 'combat-mode' ? null : (value as string),
        action === 'unequip' ? 'slot' : 'itemId',
      )
    else
      await evaluate(
        `globalThis.AGate._engine.client.${
          action === 'equip'
            ? `equipInventoryItem(${JSON.stringify(value)})`
            : action === 'unequip'
              ? `unequipInventorySlot(${JSON.stringify(value)})`
              : `setCombatMode(${JSON.stringify(value)})`
        }`,
      )
    return waitFor(
      state =>
        state.game?.inventory?.status === 'ready' &&
        (action === 'equip'
          ? equipment(state).slots.some(row => row.itemId === value)
          : action === 'unequip'
            ? worn(state, value as string) === null
            : equipment(state).combatMode === value) &&
        !state.pose.loading,
      `The ${action} equipment action did not commit`,
    )
  }
  async function checkpoint(action: 'save' | 'load') {
    const before = await read()
    if (testInput) await button(action === 'save' ? 'save-checkpoint' : 'load-checkpoint')
    else
      await evaluate(`globalThis.AGate._engine.client.${action === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`)
    return waitFor(
      state =>
        state.game?.authority?.checkpoint?.lastAction === action &&
        state.checkpoint?.status === 'completed' &&
        state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
        state.game.authority.actor.lastCommand?.type === action &&
        state.game.inventory?.status === 'ready' &&
        !state.pose.loading,
      `Native ${action} did not complete the equipment checkpoint`,
    )
  }
  async function pause(paused: boolean) {
    if (testInput) await button('toggle-pause')
    else await evaluate(`globalThis.AGate._engine.client.setPaused(${paused})`)
    return waitFor(
      state => state.game?.authority?.pause?.paused === paused && state.game.pause?.status === 'completed',
      'Equipment pause control did not commit',
    )
  }
  function appearance(state: RendererValue, armor: string, weapon: string, shield: string) {
    const actual = state.game.authority.actor.appearance
    check(
      actual?.armor === armor && actual.variant === 0 && actual.weapon === weapon && actual.shield === shield,
      'Public equipment appearance is incorrect',
    )
    check(
      state.pose.rendered &&
        state.pose.visible &&
        state.pose.width === 48 &&
        state.pose.height === 76 &&
        state.pose.path === `Critter/Workshop/Male/${armor}/${shield}/${weapon}/${state.pose.animation}` &&
        !state.pose.loading,
      'Equipment Sprite does not agree with its committed appearance',
    )
  }
  function receive(snapshot: RendererValue) {
    const text = JSON.stringify(snapshot)
    if (
      ids.some(id => text.includes(id)) ||
      Object.values(EQUIPMENT_LABELS).some(label => text.includes(label as string)) ||
      /"(?:equipment|slots|itemId|inventory|items|armorClass|strengthPenalty|effectiveMinStrength|effectiveStrength|damage|fatigue|combatMode)"\s*:/.test(
        text,
      )
    ) {
      privacyErrors.push('Observer received private equipment or item metadata')
    }
    snapshots.push(snapshot)
    if (snapshots.length > 256) snapshots.shift()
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
    observer.on('authority:presentation', () => privacyErrors.push('Observer received private script presentation'))
    await new Promise<void>((resolve, reject) => {
      observer!.once('connect', resolve)
      observer!.once('connect_error', reject)
      observer!.connect()
    })
    const joined = await observer.timeout(5000).emitWithAck('authority:join', { version: 24 })
    check(joined?.ok && joined.role === 'observer', 'Equipment observer did not join')
    receive(joined.snapshot)
  }
  async function convergence(state: RendererValue) {
    const end = Math.min(started + timeout, Date.now() + 4000)
    while (Date.now() < end) {
      check(privacyErrors.length === 0, privacyErrors[0])
      const snapshot = snapshots.find(row => row.revision === state.game.authority.revision)
      if (snapshot) {
        const actor = snapshot.actors.find(row => row.id === state.game.player.id)
        check(
          JSON.stringify(actor.appearance) === JSON.stringify(state.game.authority.actor.appearance) &&
            JSON.stringify(actor.location) === JSON.stringify(state.game.authority.actor.location),
          'Observer disagrees on public equipped appearance',
        )
        return { revision: snapshot.revision, appearance: actor.appearance, privateEquipmentAbsent: true }
      }
      await delay(20)
    }
    throw new Error('Equipment observer missed a committed snapshot')
  }
  try {
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state =>
        state.game?.ready &&
        state.game.inventory?.status === 'ready' &&
        equipment(state)?.supported &&
        state.controls.panel,
      'Owned equipment workshop did not start',
    )
    check(
      report.initial.game.map.id === 'Inventory workshop' &&
        heldIds(report.initial).length === 0 &&
        equipment(report.initial).slots.length === 9,
      'Equipment fixture does not begin with a known empty inventory and nine slots',
    )
    appearance(report.initial, 'Coat', 'Unarmed', 'None')
    const originalLocations = sourceLocations(report.initial)
    await observerReady()
    await evaluate(
      `(() => {const select=document.getElementById('container-target');select.value=${JSON.stringify(ARMORY_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    )
    if (testInput) await button('inspect-container')
    else await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(ARMORY_ID)})`)
    report.armory = await waitFor(
      state =>
        state.game.interaction?.targetId === ARMORY_ID &&
        state.game.interaction?.inspected &&
        state.game.interaction.items?.length === 4,
      'Native armory inspection did not approach and display four owned items',
    )
    if (testInput) await button('take-all-items')
    else await evaluate(`globalThis.AGate._engine.client.takeAllItems(${JSON.stringify(ARMORY_ID)})`)
    report.taken = await waitFor(
      state => state.game.inventory?.status === 'ready' && heldIds(state).length === 4,
      'Native Take all did not preserve all four equipment objects',
    )
    check(
      JSON.stringify(heldIds(report.taken)) === JSON.stringify([...ids].sort()) &&
        report.taken.game.inventory.carrying.weight === 290,
      'Equipment ownership or total weight is incorrect',
    )
    report.leather = await change('equip', ARMOR_ID)
    check(
      equipment(report.leather).armorClass === 3 && report.leather.controls.armorClass === 3,
      'Torso armor class did not include neutral Dexterity',
    )
    appearance(report.leather, 'Leather', 'Unarmed', 'None')
    await change('equip', SWORD_ID)
    report.shield = await change('equip', SHIELD_ID)
    check(
      equipment(report.shield).armorClass === 6 &&
        equipment(report.shield).weapon.effectiveMinStrength === 8 &&
        equipment(report.shield).weapon.strengthPenalty === 0,
      'Shield AC or flexible one-handed strength is incorrect',
    )
    appearance(report.shield, 'Leather', 'Unarmed', 'None')
    report.drawn = await change('combat-mode', true)
    appearance(report.drawn, 'Leather', 'Sword', 'Shield')
    report.drawn.observer = await convergence(report.drawn)
    if (testInput) {
      await button('equip-item', AXE_ID)
      report.blockedAxe = await waitFor(
        state =>
          state.game.inventory?.status === 'ready' && /two.handed|free hand/i.test(state.controls.inventoryMessage),
        'Fixed two-handed/shield conflict was not reported through ordinary UI',
      )
    } else {
      report.blockedAxeReply = await evaluate(
        `(async()=>{try{await globalThis.AGate._engine.client.equipInventoryItem(${JSON.stringify(AXE_ID)});return null}catch(error){return {code:error.code}}})()`,
      )
      check(report.blockedAxeReply?.code === 'HANDEDNESS_CONFLICT', 'Fixed two-handed weapon bypassed shield conflict')
      report.blockedAxe = await read()
    }
    check(
      worn(report.blockedAxe, 'weapon') === SWORD_ID && worn(report.blockedAxe, 'shield') === SHIELD_ID,
      'Rejected equip changed the existing weapon or shield',
    )
    await change('unequip', 'shield')
    report.axe = await change('equip', AXE_ID)
    check(
      worn(report.axe, 'weapon') === AXE_ID &&
        worn(report.axe, 'shield') === null &&
        equipment(report.axe).weapon.strengthPenalty === 20 &&
        report.axe.controls.strengthPenalty === 20,
      'A low-strength actor could not equip the axe with the original attack penalty',
    )
    appearance(report.axe, 'Leather', 'Axe', 'None')
    await waitFor(state => state.game.frameCount >= 3, 'The equipped scene did not produce stable rendered frames')
    report.floorPoint = await evaluate(`(() => {
      const client=globalThis.AGate._engine.client,tile=client.map.getTile(6,5),sprite=tile.sprite.iso;
      const bounds=sprite.getBounds(),rect=document.querySelector('#render2d').getBoundingClientRect(),screen=client.scene.pixi.screen;
      const boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
      for(const [dx,dy] of [[0,0],[0,8],[0,-8],[-12,0],[12,0]]) {
        const x=bounds.x+bounds.width/2+dx,y=bounds.y+bounds.height/2+dy;
        if(boundary.hitTest(x,y)===sprite) return {x:Math.round(rect.left+x*rect.width/screen.width),y:Math.round(rect.top+y*rect.height/screen.height),target:true};
      }
      return {target:false};
    })()`)
    if (testInput) {
      check(report.floorPoint.target, 'Equipment walking floor tile is obscured')
      contents.sendInputEvent({ type: 'mouseMove', x: report.floorPoint.x, y: report.floorPoint.y })
      contents.sendInputEvent({
        type: 'mouseDown',
        button: 'left',
        clickCount: 1,
        x: report.floorPoint.x,
        y: report.floorPoint.y,
      })
      contents.sendInputEvent({
        type: 'mouseUp',
        button: 'left',
        clickCount: 1,
        x: report.floorPoint.x,
        y: report.floorPoint.y,
      })
    } else await evaluate('void globalThis.AGate._engine.client.movePlayerTo([6,5])')
    report.walking = await waitFor(
      state =>
        state.game.player.moving &&
        state.pose.path === 'Critter/Workshop/Male/Leather/None/Axe/Walk' &&
        !state.pose.loading,
      'Equipped movement did not select the owned Walk atlas',
    )
    report.arrived = await waitFor(
      state =>
        !state.game.player.moving && JSON.stringify(state.game.player.location) === '[6,5]' && !state.pose.loading,
      'Native equipped movement did not finish on the requested tile',
    )
    appearance(report.arrived, 'Leather', 'Axe', 'None')
    await pause(true)
    report.saved = await checkpoint('save')
    if (checkpointPath) {
      const document = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'))
      check(
        document.version === 54 &&
          document.equipment?.combatMode === true &&
          document.equipment.slots.find(row => row.slot === 'weapon')?.itemId === AXE_ID &&
          document.equipment.slots.find(row => row.slot === 'torso')?.itemId === ARMOR_ID,
        'Checkpoint omitted the owned equipment ledger',
      )
      report.checkpoint = {
        version: document.version,
        equipment: document.equipment,
        location: document.actor.location,
      }
    }
    await pause(false)
    await change('unequip', 'weapon')
    await change('unequip', 'torso')
    report.stowed = await change('combat-mode', false)
    appearance(report.stowed, 'Coat', 'Unarmed', 'None')
    await pause(true)
    report.restored = await checkpoint('load')
    check(
      equipment(report.restored).combatMode === true &&
        worn(report.restored, 'weapon') === AXE_ID &&
        worn(report.restored, 'torso') === ARMOR_ID &&
        worn(report.restored, 'shield') === null &&
        equipment(report.restored).armorClass === 3 &&
        equipment(report.restored).weapon.strengthPenalty === 20,
      'Load did not restore ownership, equipment and derived penalties together',
    )
    appearance(report.restored, 'Leather', 'Axe', 'None')
    check(
      JSON.stringify(sourceLocations(report.restored)) === JSON.stringify(originalLocations),
      'Equipment modified original item locations or shared prototypes',
    )
    check(
      JSON.stringify(heldIds(report.restored)) === JSON.stringify([...ids].sort()) &&
        report.restored.game.inventory.carrying.weight === 290,
      'Swap, unequip or load changed reciprocal ownership or carried weight',
    )
    report.restored.observer = await convergence(report.restored)
    report.final = await pause(false)
    for (const snapshot of snapshots) receivePrivacyCheck(snapshot)
    report.ok = true
  } catch (error) {
    report.error = `Equipment check failed: ${error instanceof Error ? error.message : String(error)}`
    if (lastRead) report.lastState = lastRead
  } finally {
    observer?.removeAllListeners()
    observer?.disconnect()
  }
  report.elapsedMs = Date.now() - started
  return report
  function receivePrivacyCheck(snapshot: RendererValue) {
    check(
      !ids.some(id => JSON.stringify(snapshot).includes(id)) && privacyErrors.length === 0,
      'Private equipment escaped to observer',
    )
  }
}

module.exports = { runEquipmentSmoke }
