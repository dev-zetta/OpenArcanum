// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow, type ServerScriptContext, type ScriptFlow } from '@openarcanum/script-api'

function applyImpact(ctx: ServerScriptContext): ScriptFlow {
  ctx.game.damage(ctx.triggerer, 12, 0)
  ctx.game.damage(ctx.triggerer, 12, 4)
  return flow.runDefault()
}

export default defineScript({
  id: 'owned:npc-armor-impact',
  name: 'NPC armor impact replay',
  realm: 'server',
  entryPoints: { 0: applyImpact },
})
