// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow, type ServerScriptContext } from '@openarcanum/agate/script-api'
function chooseReadableDocument(ctx: ServerScriptContext) {
  ctx.game.setWrittenStart(ctx.attachee, 1050)
  const selected = ctx.game.writtenStart(ctx.attachee)
  if (selected !== 1050) throw new Error('The same transaction must see its selected document')
  ctx.shared.variable(1).value = selected
  return flow.runDefault()
}
function demonstrateRollback(ctx: ServerScriptContext) {
  ctx.game.setWrittenStart(ctx.attachee, 1130)
  ctx.shared.variable(2).value = 1
  ctx.game.createNewspaper(1030, 'unavailable-written-state-map', [0, 0])
  return flow.skipDefault()
}
function installUse(ctx: ServerScriptContext) {
  if (!ctx.attachee) throw new Error('Select a workshop item')
  ctx.game.changeScript(ctx.attachee, 1, 'workshop:written-state')
  return flow.runDefault()
}
export default defineScript({
  apiVersion: 1,
  id: 'workshop:written-state',
  name: 'Saved per-item Written start',
  realm: 'server',
  entryPoints: { 0: chooseReadableDocument, 1: demonstrateRollback, 2: installUse },
})
