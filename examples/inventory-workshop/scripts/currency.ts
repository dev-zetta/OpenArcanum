// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow, type ServerScriptContext } from '@openarcanum/script-api'

const workshopBoxId = 'Inventory workshop/Sector/0/0/Container/owned-workshop-box.json'

/** Bound only by the economy workshop. These are authored test funds. */
function useCashier(ctx: ServerScriptContext) {
  const player = ctx.triggerer
  if (!player || player.type !== 'Pc') return flow.skipDefault()
  const step = ctx.shared.variable(0)
  switch (step.value % 4) {
    case 0:
      ctx.game.adjustGold(player, 37)
      ctx.ui.message('Cashier granted 37 workshop Gold. Use again to transfer 12 to the box.')
      break
    case 1: {
      const box = ctx.object({ id: workshopBoxId })!
      if (!ctx.game.hasGold(player, 12)) return flow.skipDefault()
      ctx.game.transferGold(player, box, 12)
      ctx.ui.message('Transferred 12 Gold to the workshop box. Use again to spend the remaining pile.')
      break
    }
    case 2:
      ctx.game.adjustGold(player, -ctx.game.goldAmount(player))
      ctx.ui.message('Spent the entire player pile. Its identity is retained as a tombstone.')
      break
    case 3:
      ctx.game.adjustGold(player, 4)
      ctx.ui.message('Created a new 4 Gold pile. Save and load to verify its identity and quantity.')
      break
  }
  step.value++
  return flow.skipDefault()
}

export default defineScript({
  id: 'currency:cashier',
  name: 'Owned currency workshop cashier',
  realm: 'server',
  entryPoints: { 0: useCashier },
})
