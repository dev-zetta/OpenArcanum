// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
;('use strict')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { MAP_ID, CASHIER_ID, BOX_ID } = require('../../examples/economy-workshop/generate.cts') as {
  MAP_ID: string
  CASHIER_ID: string
  BOX_ID: string
}
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface GoldDiagnosticRow {
  id: string
  type?: string
  quantity?: number
  parent?: string | null
  goldId?: string | null
}
interface EconomySmokeOptions {
  timeout?: number
  testInput?: boolean
  checkpointPath?: string
}

/** Authored funds and an explicitly declared owned insertion policy. Ordinary
 * Use/Inspect/Save/Load controls perform every authoritative mutation. */
async function runEconomySmoke(
  contents: WebContents,
  { timeout = 179000, testInput = false, checkpointPath }: EconomySmokeOptions = {},
) {
  const started = Date.now()
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-runtime-gold',
    nativeInput: testInput,
    inputs: [],
    scope:
      'Authored workshop Gold and owned single-cell insertion; original merchant pricing, grid placement and retail funds are not enabled.',
  }
  let lastRead: RendererValue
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
            () => reject(new Error('Economy verification exceeded its time limit')),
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
      return {error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,
        status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
        session:{pid:game?.authority?.serverPid,socketId:client?.authority?.socket?.id,connected:!!client?.authority?.socket?.connected},
        actorSource:client?.player?.sourcePath,scriptEpoch:client?.scriptEpoch,checkpoint:client?.checkpointState||null,
        scriptText:document.querySelector('[data-script-message]')?.textContent?.trim()||null,
        inventoryText:[...document.querySelectorAll('[data-inventory-items] li span')].map(row=>row.textContent.trim()),
        containerText:[...document.querySelectorAll('[data-container-items] li span')].map(row=>row.textContent.trim()),
        controls:{start:!!document.querySelector('[data-action="start-game"]:not(:disabled)'),
          inventory:!!document.querySelector('[data-inventory-panel]')},
        cashier:client?.ready?client.getInteractionTarget(${JSON.stringify(CASHIER_ID)}):null};
    })()`)
    lastRead = value
    return value
  }
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, limit = 30000) {
    console.log(`OPENARCANUM_ECONOMY_STEP ${message}`)
    const end = Math.min(started + timeout, Date.now() + limit)
    while (Date.now() < end) {
      const state = await read()
      check(!state.error, String(state.error))
      if (predicate(state)) return state
      await delay(20)
    }
    throw new Error(message)
  }
  function click(point: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function button(action: string) {
    const end = Math.min(started + timeout, Date.now() + 4000)
    let point: RendererValue,
      previous: string | undefined,
      stableAt = 0
    do {
      point = await evaluate(`(async()=>{const button=document.querySelector('[data-action="${action}"]');
        if(!button||button.disabled)return null;button.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);
        if(!button.isConnected||button.disabled)return null;const r=button.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return r.width&&r.height&&document.elementFromPoint(x,y)===button?{x,y}:null})()`)
      const identity = point ? JSON.stringify(point) : undefined
      if (!identity || identity !== previous) {
        previous = identity
        stableAt = Date.now()
      }
      if (point && Date.now() - stableAt >= 16) break
      await delay(10)
    } while (Date.now() < end)
    check(point && Date.now() - stableAt >= 16, `Native ${action} control is unavailable or unsettled`)
    report.inputs.push({ action, kind: 'native-button', ...point })
    click(point)
  }
  async function input(action: string, expression: string) {
    if (testInput) await button(action)
    else {
      report.inputs.push({ action, kind: 'ordinary-client-intention' })
      await evaluate(expression)
    }
  }
  async function station(expected: string, amount: number) {
    const before = await read(),
      lastId = before.game.authority.actor.lastCommand?.id || 0
    if (testInput) {
      const point =
        await evaluate(`(async()=>{const c=globalThis.AGate._engine.client,e=[...c.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(CASHIER_ID)}),sprite=e?.visual?.classes.current?.sprite?.iso;
        if(!sprite||c.getInteractionTarget(${JSON.stringify(CASHIER_ID)})?.kind!=='script')return null;
        const element=document.querySelector('#render2d');element.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);
        c.scene.setCameraLocation(e.base.location);c.scene.pixi.renderer.render(c.scene.pixi.stage);
        const b=sprite.getBounds(),canvas=element.getBoundingClientRect(),screen=c.scene.pixi.screen,boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage);
        for(let y=Math.ceil(b.y);y<b.y+b.height;y+=2)for(let x=Math.ceil(b.x);x<b.x+b.width;x+=2){let hit=boundary.hitTest(x,y),matches=false;for(;hit;hit=hit.parent)if(hit===sprite){matches=true;break}
          const p={x:Math.round(canvas.left+x*canvas.width/screen.width),y:Math.round(canvas.top+y*canvas.height/screen.height)};
          if(matches&&document.elementFromPoint(p.x,p.y)?.id==='render2d')return p}return null})()`)
      check(point, 'Cashier artwork has no unobscured native hit point')
      report.inputs.push({ action: 'use-cashier', kind: 'native-sprite', ...point })
      click(point)
    } else {
      report.inputs.push({ action: 'use-cashier', kind: 'ordinary-client-intention' })
      await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(CASHIER_ID)})`)
    }
    return waitFor(
      state =>
        state.game?.authority.actor.lastCommand?.type === 'use' &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.game.authority.actor.lastCommand.id > lastId &&
        state.game.authority.actor.lastCommand.targetId === CASHIER_ID &&
        state.game.inventory?.status === 'ready' &&
        state.game.scriptMessage?.targetId === '0' &&
        state.game.scriptMessage.text.startsWith(expected) &&
        state.scriptText?.startsWith(expected) &&
        state.game.inventory.items.filter((row: GoldDiagnosticRow) => row.type === 'Gold').length ===
          (amount ? 1 : 0) &&
        (amount
          ? state.game.inventory.items.some(
              (row: GoldDiagnosticRow) => row.type === 'Gold' && row.quantity === amount,
            ) && state.inventoryText.includes(`Workshop Gold × ${amount}`)
          : !state.inventoryText.some((value: string) => value.includes('Workshop Gold'))),
      `Cashier did not complete: ${expected}`,
    )
  }
  function gold(state: RendererValue, amount: number, expectedId?: string): string | undefined {
    const rows = state.game.inventory.items.filter((row: GoldDiagnosticRow) => row.type === 'Gold')
    check(rows.length === (amount ? 1 : 0), 'The private inventory contains the wrong number of Gold objects')
    if (amount) {
      const row = rows[0]
      check(
        row.quantity === amount && (!expectedId || row.id === expectedId),
        'The committed Gold quantity or retained identity changed',
      )
      check(
        state.inventoryText.includes(`Workshop Gold × ${amount}`),
        'The inventory did not render its private Gold quantity',
      )
      return row.id
    }
    check(
      !state.inventoryText.some((value: string) => value.includes('Workshop Gold')),
      'A spent Gold pile retained an inventory row',
    )
    return undefined
  }
  async function inspectBox(expectedId?: string) {
    const before = await read(),
      lastId = before.game.authority.actor.lastCommand?.id || 0
    if (testInput) {
      const available = await evaluate(`(()=>{const select=document.getElementById('container-target');
        if(!select||select.disabled||![...select.options].some(row=>row.value===${JSON.stringify(BOX_ID)}))return false;
        select.value=${JSON.stringify(BOX_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));return true})()`)
      check(available, 'The ordinary workshop box selector is unavailable')
      await button('inspect-container')
    } else await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(BOX_ID)})`)
    const state = await waitFor(
      state =>
        state.game?.authority.actor.lastCommand?.id > lastId &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.game.interaction?.kind === 'container' &&
        state.game.interaction.status === 'completed' &&
        state.game.interaction.targetId === BOX_ID &&
        state.game.interaction.items?.some((row: GoldDiagnosticRow) => row.type === 'Gold' && row.quantity === 12) &&
        state.containerText.includes('Workshop Gold × 12'),
      'Box inspection did not show its transferred 12 Gold',
    )
    const rows = state.game.interaction.items.filter((row: GoldDiagnosticRow) => row.type === 'Gold')
    check(
      rows.length === 1 && (!expectedId || rows[0].id === expectedId),
      'The box acquired a duplicate or replacement Gold pile',
    )
    return { state, id: rows[0].id as string }
  }
  async function checkpoint(action: 'save' | 'load') {
    const before = await read(),
      lastId = before.game.authority.actor.lastCommand?.id || 0
    await input(
      action === 'save' ? 'save-checkpoint' : 'load-checkpoint',
      `globalThis.AGate._engine.client.${action === 'save' ? 'saveCheckpoint' : 'loadCheckpoint'}()`,
    )
    return waitFor(
      state =>
        state.game?.authority.actor.lastCommand?.id > lastId &&
        state.game.authority.actor.lastCommand.type === action &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.checkpoint?.status === 'completed' &&
        !state.game.authority.checkpoint.busy &&
        state.game.inventory?.status === 'ready',
      `Economy checkpoint ${action} did not settle its private inventory`,
    )
  }
  function saved(): RendererValue {
    check(checkpointPath && fs.existsSync(checkpointPath), 'The economy check did not create its isolated checkpoint')
    const value = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    check(
      value.version === 54 &&
        value.currency?.version === 2 &&
        Array.isArray(value.currency.births) &&
        Array.isArray(value.ownership?.destroyed),
      'Checkpoint omitted versioned real Gold and item lifecycle state',
    )
    return value
  }
  function verifyFinal(value: RendererValue, spent: string, box: string, replacement: string) {
    const rows = value.currency.quantities
    check(
      rows.length === 3 &&
        rows.find((row: GoldDiagnosticRow) => row.id === spent)?.quantity === 25 &&
        rows.find((row: GoldDiagnosticRow) => row.id === box)?.quantity === 12 &&
        rows.find((row: GoldDiagnosticRow) => row.id === replacement)?.quantity === 4,
      'Saved Gold quantities duplicated funds or discarded the consumed pile',
    )
    check(
      value.currency.births.length === 3 &&
        new Set(value.currency.births.map((row: GoldDiagnosticRow) => row.id)).size === 3 &&
        value.currency.caches.find((row: GoldDiagnosticRow) => row.id === '16086.json')?.goldId === replacement,
      'Checkpoint omitted Gold birth identities or the exact current player cache',
    )
    check(
      value.ownership.destroyed.some((row: GoldDiagnosticRow) => row.id === spent) &&
        value.ownership.items.find((row: GoldDiagnosticRow) => row.id === spent)?.parent === null &&
        value.ownership.items.find((row: GoldDiagnosticRow) => row.id === replacement)?.parent === '16086.json' &&
        value.ownership.items.find((row: GoldDiagnosticRow) => row.id === box)?.parent === BOX_ID &&
        value.scripts?.engine?.shared.variables['currency:0'] === 4,
      'Checkpoint omitted the tombstone, ownership or completed cashier script state',
    )
  }
  try {
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state =>
        state.status === 'running' &&
        state.game?.ready &&
        state.game.running &&
        state.game.inventory?.status === 'ready' &&
        state.session.connected &&
        state.cashier?.kind === 'script',
      'Owned economy workshop did not start',
    )
    check(
      report.initial.game.map.id === MAP_ID &&
        report.initial.actorSource === '16086.json' &&
        report.initial.game.authority.protocolVersion === 24,
      'Economy scenario did not start the expected private authority',
    )
    gold(report.initial, 0)
    const pid = report.initial.session.pid,
      socket = report.initial.session.socketId
    report.granted = await station('Cashier granted 37 workshop Gold.', 37)
    const spent = gold(report.granted, 37)!
    report.transferred = await station('Transferred 12 Gold to the workshop box.', 25)
    gold(report.transferred, 25, spent)
    const inspected = await inspectBox()
    report.boxTransferred = inspected.state
    const box = inspected.id
    check(box !== spent, 'A transfer assigned one Gold identity to two owners')
    report.spent = await station('Spent the entire player pile.', 0)
    gold(report.spent, 0)
    report.recreated = await station('Created a new 4 Gold pile.', 4)
    const replacement = gold(report.recreated, 4)!
    check(
      replacement !== spent && replacement !== box,
      'Grant after consumption reused an active or destroyed Gold identity',
    )
    report.saved = await checkpoint('save')
    report.finalCheckpoint = saved()
    verifyFinal(report.finalCheckpoint, spent, box, replacement)
    report.restored = await checkpoint('load')
    gold(report.restored, 4, replacement)
    check(
      report.restored.session.pid === pid && report.restored.session.socketId === socket,
      'Same-session Gold load replaced its authority connection',
    )
    report.boxRestored = (await inspectBox(box)).state
    report.ids = { spent, box, replacement }

    let loaded: (() => void) | undefined, reloadTimer: ReturnType<typeof setTimeout> | undefined
    const nextLoad = new Promise<void>((resolve, reject) => {
      loaded = resolve
      contents.once('did-finish-load', loaded)
      reloadTimer = setTimeout(
        () => reject(new Error('Fresh economy document did not finish loading')),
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
    await waitFor(state => state.controls.start && !state.game, 'Reload did not expose the ordinary Start button')
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.freshInitial = await waitFor(
      state =>
        state.game?.ready &&
        state.game.inventory?.status === 'ready' &&
        state.session.connected &&
        state.session.pid !== pid &&
        !!state.session.socketId &&
        state.session.socketId !== socket,
      'Reload did not start a fresh economy authority',
    )
    gold(report.freshInitial, 0)
    report.freshRestored = await checkpoint('load')
    gold(report.freshRestored, 4, replacement)
    report.freshBoxRestored = (await inspectBox(box)).state
    await checkpoint('save')
    report.freshCheckpoint = saved()
    verifyFinal(report.freshCheckpoint, spent, box, replacement)
    for (const field of ['currency', 'ownership'])
      check(
        JSON.stringify(report.finalCheckpoint[field]) === JSON.stringify(report.freshCheckpoint[field]),
        `Fresh-session restore changed the saved ${field} ledger`,
      )
    report.final = await read()
    gold(report.final, 4, replacement)
    report.ok = true
  } catch (error) {
    report.error = `Economy check failed: ${error instanceof Error ? error.message : String(error)}`
    if (lastRead) report.lastState = lastRead
  }
  report.elapsedMs = Date.now() - started
  return report
}

module.exports = { runEconomySmoke }
