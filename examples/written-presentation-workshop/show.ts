// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow, type ServerScriptContext } from '@openarcanum/agate/script-api'
function showBook(ctx: ServerScriptContext) {
  ctx.game.showBook(ctx.playerObject, 1050)
  return flow.skipDefault()
}
function showPlaque(ctx: ServerScriptContext) {
  ctx.game.showPlaque(ctx.playerObject, 1120)
  return flow.skipDefault()
}
function showImage(ctx: ServerScriptContext) {
  ctx.game.showImage(ctx.playerObject, 816)
  return flow.skipDefault()
}
function installOnAttachee(ctx: ServerScriptContext) {
  if (!ctx.attachee) throw new Error('Select an owned workshop object')
  ctx.game.changeScript(ctx.attachee, 1, 'workshop:written-presentation')
  return flow.runDefault()
}
function demonstrateRollback(ctx: ServerScriptContext) {
  ctx.game.showImage(ctx.playerObject, 816)
  ctx.shared.variable(99).value++
  ctx.game.createNewspaper(1030, 'unavailable-written-workshop-map', [0, 0])
  return flow.skipDefault()
}
export default defineScript({
  apiVersion: 1,
  id: 'workshop:written-presentation',
  name: 'Private original document presentation',
  realm: 'server',
  entryPoints: { 0: showBook, 1: showPlaque, 2: showImage, 3: installOnAttachee, 4: demonstrateRollback },
})
