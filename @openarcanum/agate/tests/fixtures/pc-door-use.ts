// SPDX-License-Identifier: GPL-3.0-or-later
// Owned runtime fixture. No retail script code or Source-owner capabilities.
import {
  bindDataStore,
  defineDataKeys,
  defineScript,
  flow,
  schemaFromDataKeys,
  type ScriptFlow,
  type ServerScriptContext,
} from '@openarcanum/script-api'

type UseOutcome = 0 | 1 | 2
const sharedKeys = defineDataKeys({
  useCount: {
    default: 0,
    validate: (value: unknown): value is number =>
      typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0x7fffffff,
  },
  outcome: {
    default: 0 as UseOutcome,
    validate: (value: unknown): value is UseOutcome => value === 0 || value === 1 || value === 2,
  },
})

function useDoor(ctx: ServerScriptContext): ScriptFlow {
  ctx.at(120)
  const shared = bindDataStore(ctx.shared.data, sharedKeys)
  shared.set('useCount', shared.get('useCount') + 1)
  ctx.game.random(1, 100)
  ctx.ui.message('Owned PC door Use hook')
  if (shared.get('outcome') === 2) throw Error('owned PC door Use failure')
  return shared.get('outcome') === 1 ? flow.skipDefault() : flow.runDefault()
}

function installOnDoor(ctx: ServerScriptContext): ScriptFlow {
  ctx.at(130)
  if (!ctx.attachee) throw Error('Owned door attachment is required')
  ctx.game.changeScript(ctx.attachee, 1, 'owned:pc-door-use')
  return flow.runDefault()
}

function allowDefault(ctx: ServerScriptContext): ScriptFlow {
  bindDataStore(ctx.shared.data, sharedKeys).set('outcome', 0)
  return flow.runDefault()
}
function suppressDefault(ctx: ServerScriptContext): ScriptFlow {
  bindDataStore(ctx.shared.data, sharedKeys).set('outcome', 1)
  return flow.runDefault()
}
function failUse(ctx: ServerScriptContext): ScriptFlow {
  bindDataStore(ctx.shared.data, sharedKeys).set('outcome', 2)
  return flow.runDefault()
}

export default defineScript({
  id: 'owned:pc-door-use',
  name: 'Owned PC door Use outcomes',
  realm: 'server',
  sharedSchema: schemaFromDataKeys(sharedKeys),
  entryPoints: { 0: useDoor, 10: installOnDoor, 20: allowDefault, 21: suppressDefault, 22: failUse },
})
