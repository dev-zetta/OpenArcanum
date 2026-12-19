// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow, type ServerScriptContext } from '@openarcanum/agate/script-api'
function demonstrateRollback(ctx: ServerScriptContext) {
  ctx.shared.variable(3).value++
  ctx.ui.message('This uncommitted message must never be delivered.')
  ctx.game.createNewspaper(1030, 'unavailable-workshop-map', [0, 0])
  return flow.runDefault()
}
export default defineScript({
  apiVersion: 1,
  id: 'workshop:newspaper-fault',
  name: 'Owned newspaper transactional fault probe',
  realm: 'server',
  entryPoints: { 0: demonstrateRollback },
})
