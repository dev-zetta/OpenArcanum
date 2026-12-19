// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow, type ServerScriptContext, type ScriptFlow } from '@openarcanum/agate/script-api'
function createPaper(ctx: ServerScriptContext, articleId: number, useScript: string | null): ScriptFlow {
  const reader = ctx.playerObject ?? ctx.attachee
  if (!reader?.mapId || !reader.location) throw new Error('A current reader pose is required')
  const paper = ctx.game.createNewspaper(articleId, reader.mapId, reader.location)
  if (useScript !== null) ctx.game.changeScript(paper, 1, useScript)
  ctx.shared.variable(1).value++
  return flow.runDefault()
}
export default defineScript({
  apiVersion: 1,
  id: 'workshop:newspaper-spawn',
  name: 'Owned newspaper workshop spawner',
  realm: 'server',
  entryPoints: {
    0: ctx => createPaper(ctx, 1030, null),
    // Explicit workshop override, using the original murder-newspaper Use code.
    // This is an authored mod binding, not a claim of a recovered MOB attachment.
    1: ctx => createPaper(ctx, 1080, 'arcanum:1530'),
    2: ctx => createPaper(ctx, 5000, 'workshop:newspaper-skip'),
    3: ctx => createPaper(ctx, 5000, 'workshop:newspaper-fault'),
  },
})
