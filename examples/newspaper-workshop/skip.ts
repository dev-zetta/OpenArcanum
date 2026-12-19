// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow, type ServerScriptContext } from '@openarcanum/agate/script-api'
function suppressReading(ctx: ServerScriptContext) {
  ctx.shared.variable(2).value++
  ctx.ui.message('The workshop paper remains folded.')
  return flow.skipDefault()
}
export default defineScript({
  apiVersion: 1,
  id: 'workshop:newspaper-skip',
  name: 'Owned newspaper default-action veto',
  realm: 'server',
  entryPoints: { 0: suppressReading },
})
