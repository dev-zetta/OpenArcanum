// SPDX-License-Identifier: GPL-3.0-or-later
// Owned two-item witness through the ordinary client, controls and checkpoint.
const { GROUND_ITEM_ID: A, SECOND_GROUND_ITEM_ID: B } = require('../../examples/inventory-workshop/generate.cts')
const IDS = [A, B],
  DESTINATION = [5, 5]

async function runGroundOrderWorkshopSlice(
  contents,
  { evaluate, read, waitFor, button, select, move, matchObserver, check, testInput, onProgress },
) {
  const report: Record<string, any> = { inputs: [], nativeInput: testInput }
  onProgress?.(report)
  const ids = state => state.game.authority.groundItems.filter(row => IDS.includes(row.id)).map(row => row.id)
  const held = (state, id) => state.game.inventory?.items.some(row => row.id === id)
  const readyButton = (action, id = null, pickup = false) =>
    waitFor(
      state =>
        !state.groundControls?.requestPending &&
        !state.groundControls?.checkpointPending &&
        state.groundControls?.buttons.some(
          row => row.action === action && (pickup || id === null || row.itemId === id),
        ) &&
        (!pickup || (state.groundControls.pickerReady && state.groundControls.options.includes(id))),
      `Two-item ${action} control did not become ready`,
    )
  const action = async (kind, id) => {
    if (testInput) {
      await readyButton(kind === 'pickup' ? 'pickup-ground-item' : 'drop-item', id, kind === 'pickup')
      if (kind === 'pickup') await select('ground-target', id)
      const point = await button(kind === 'pickup' ? 'pickup-ground-item' : 'drop-item', kind === 'pickup' ? null : id)
      report.inputs.push({ action: kind, id, kind: 'native-button', ...point })
    } else
      await evaluate(
        `globalThis.AGate._engine.client.${kind === 'pickup' ? 'pickupGroundItem' : 'dropItem'}(${JSON.stringify(id)})`,
      )
    return waitFor(
      state =>
        !state.groundControls.requestPending &&
        state.game.ground?.status === 'completed' &&
        held(state, id) === (kind === 'pickup'),
      `Two-item ${kind} did not settle`,
    )
  }
  const checkpoint = async kind => {
    const before = await read()
    if (testInput) {
      await readyButton(kind === 'save' ? 'save-checkpoint' : 'load-checkpoint')
      report.inputs.push({
        action: kind,
        kind: 'native-button',
        ...(await button(kind === 'save' ? 'save-checkpoint' : 'load-checkpoint')),
      })
    } else await evaluate(`globalThis.AGate._engine.client.${kind === 'save' ? 'saveCheckpoint' : 'loadCheckpoint'}()`)
    return waitFor(
      state =>
        state.game.authority.actor.lastCommand?.type === kind &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.game.authority.actor.lastCommand.id > (before.game.authority.actor.lastCommand?.id || 0) &&
        state.game.inventory?.status === 'ready' &&
        !state.game.authority.checkpoint.busy &&
        !state.groundControls.checkpointPending,
      `Two-item ${kind} did not settle`,
    )
  }
  const ordered = async expected => {
    const state = await waitFor(
      state =>
        JSON.stringify(ids(state)) === JSON.stringify(expected) &&
        JSON.stringify(state.groundControls.options.filter(id => IDS.includes(id))) === JSON.stringify(expected) &&
        IDS.every(id =>
          state.groundRendered.some(
            row => row.id === id && row.visible && JSON.stringify(row.location) === JSON.stringify(DESTINATION),
          ),
        ),
      'Two visible floor items lost their committed insertion order or shared tile',
    )
    state.observer = await matchObserver(state)
    const presentation = await evaluate(`(() => {
      const c=globalThis.AGate._engine.client,ids=${JSON.stringify(IDS)};
      return { picker:[...document.querySelectorAll('#ground-target option')].map(o=>o.value).filter(id=>ids.includes(id)),
        replicas:ids.map(id=>{const all=[...c.world.entityManager.entities.values()].filter(e=>e.sourcePath===id),e=all[0],s=e?.visual?.classes.current?.sprite?.iso;
          return {id,instances:all.length,same:globalThis.__groundOrderItems.get(id)===e,visible:!!s?.visible,attached:!!s?.parent,
            tileRegistered:e.map.getTile(e.base.location.x,e.base.location.y)?.Generic?.[e.id]===e,
            sectorRegistered:e.map.getSectorFromLocation(e.base.location)?.entities.get(e.id)===e};})};
    })()`)
    check(
      JSON.stringify(presentation.picker) === JSON.stringify(expected) &&
        presentation.replicas.every(
          row =>
            row.instances === 1 &&
            row.same &&
            row.visible &&
            row.attached &&
            row.tileRegistered &&
            row.sectorRegistered,
        ),
      'Two-item UI order or exact rendered allocations disagree with the server',
    )
    return { state, presentation }
  }
  await evaluate(
    `(() => {const c=globalThis.AGate._engine.client;globalThis.__groundOrderItems=new Map(${JSON.stringify(IDS)}.map(id=>[id,[...c.world.entityManager.entities.values()].find(e=>e.sourcePath===id)]));})()`,
  )
  await action('pickup', A)
  await action('pickup', B)
  await move(DESTINATION)
  await action('drop', A)
  await action('drop', B)
  report.first = await ordered([A, B])
  await checkpoint('save')
  const reinsert = async () => {
    await action('pickup', A)
    await move(DESTINATION)
    await action('drop', A)
    return ordered([B, A])
  }
  report.reinserted = await reinsert()
  await checkpoint('load')
  report.rewound = await ordered([A, B])
  await reinsert()
  await checkpoint('save')
  await checkpoint('load')
  report.restored = await ordered([B, A])
  // Leave the ordinary workshop at its authored baseline; its next scenario
  // saves a fresh baseline in the same isolated automatic checkpoint slot.
  await action('pickup', A)
  await action('pickup', B)
  await move([4, 7])
  await action('drop', A)
  await move([5, 7])
  await action('drop', B)
  await move([4, 4])
  report.baseline = await read()
  check(
    report.baseline.game.inventory.items.length === 0 &&
      IDS.every((id, index) =>
        report.baseline.game.authority.groundItems.some(
          row => row.id === id && JSON.stringify(row.location) === JSON.stringify([4 + index, 7]),
        ),
      ),
    'Two-item scenario did not restore the authored workshop placements',
  )
  await evaluate('delete globalThis.__groundOrderItems')
  report.scope =
    'Owned Generic profile: two independently registered visible sprites, shared tile, ordinary pickup/drop and save/load actions, equal-key reinsertion, picker order and observer agreement. Native controls are used when nativeInput is true. Native bootstrap and retail pile parity remain pending.'
  report.ok = true
  return report
}
module.exports = { runGroundOrderWorkshopSlice }
export type GroundOrderWorkshopSlice = typeof runGroundOrderWorkshopSlice
