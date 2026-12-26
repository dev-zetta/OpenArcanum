// SPDX-License-Identifier: GPL-3.0-or-later

export interface ScriptCompletionEntry {
  readonly label: string
  readonly kind: 'function' | 'property' | 'keyword' | 'variable'
  readonly detail: string
  readonly apply?: string
}

export const ARCANUM_SCRIPT_COMPLETIONS: readonly ScriptCompletionEntry[] = Object.freeze([
  {
    label: 'defineScript',
    kind: 'function',
    detail: '@openarcanum/agate/script-api root definition',
    apply: `defineScript({\n  apiVersion: 1,\n  id: '00001_custom',\n  name: 'Custom Script',\n  realm: 'server',\n  entryPoints: {\n    0(ctx) {\n      return flow.runDefault()\n    },\n  },\n})`,
  },
  { label: 'flow.runDefault', kind: 'function', detail: 'Continue default engine action', apply: 'flow.runDefault()' },
  {
    label: 'flow.skipDefault',
    kind: 'function',
    detail: 'Suppress default engine action',
    apply: 'flow.skipDefault()',
  },
  { label: 'flow.jump', kind: 'function', detail: 'Jump to target entry line', apply: 'flow.jump(10)' },
  { label: 'flow.yield', kind: 'function', detail: 'Yield script coroutine step', apply: 'flow.yield()' },

  // Context handles
  { label: 'ctx.attachee', kind: 'property', detail: 'Entity owning this script ({ id, name })' },
  { label: 'ctx.triggerer', kind: 'property', detail: 'Actor that triggered this script ({ id, name })' },
  { label: 'ctx.player', kind: 'property', detail: 'Active player actor ({ id, name })' },
  {
    label: 'ctx.shared.flag',
    kind: 'function',
    detail: 'Global campaign boolean flag reference',
    apply: 'ctx.shared.flag(1)',
  },
  {
    label: 'ctx.shared.variable',
    kind: 'function',
    detail: 'Global campaign integer variable reference',
    apply: 'ctx.shared.variable(1)',
  },
  { label: 'ctx.local.flag', kind: 'function', detail: 'Per-entity local flag reference', apply: 'ctx.local.flag(1)' },
  {
    label: 'ctx.local.counter',
    kind: 'function',
    detail: 'Per-entity counter slot 0..3',
    apply: 'ctx.local.counter(0)',
  },

  // Game Conditions
  {
    label: 'ctx.game.conditions.globalFlag',
    kind: 'function',
    detail: '(flagId: number) => boolean',
    apply: 'ctx.game.conditions.globalFlag(1)',
  },
  {
    label: 'ctx.game.conditions.localFlag',
    kind: 'function',
    detail: '(flagId: number) => boolean',
    apply: 'ctx.game.conditions.localFlag(1)',
  },
  {
    label: 'ctx.game.conditions.hasGold',
    kind: 'function',
    detail: '(actor, amount: number) => boolean',
    apply: 'ctx.game.conditions.hasGold(ctx.triggerer, 100)',
  },
  {
    label: 'ctx.game.conditions.pcQuestState',
    kind: 'function',
    detail: '(questId: number, state: number) => boolean',
    apply: 'ctx.game.conditions.pcQuestState(1, 2)',
  },
  {
    label: 'ctx.game.conditions.globalQuestState',
    kind: 'function',
    detail: '(questId: number, state: number) => boolean',
    apply: 'ctx.game.conditions.globalQuestState(1, 2)',
  },
  {
    label: 'ctx.game.conditions.rumorKnown',
    kind: 'function',
    detail: '(rumorId: number) => boolean',
    apply: 'ctx.game.conditions.rumorKnown(1)',
  },
  {
    label: 'ctx.game.conditions.daytime',
    kind: 'function',
    detail: '() => boolean',
    apply: 'ctx.game.conditions.daytime()',
  },
  {
    label: 'ctx.game.conditions.prowling',
    kind: 'function',
    detail: '() => boolean',
    apply: 'ctx.game.conditions.prowling()',
  },
  {
    label: 'ctx.game.conditions.objIsDead',
    kind: 'function',
    detail: '(obj?) => boolean',
    apply: 'ctx.game.conditions.objIsDead(ctx.attachee)',
  },

  // Game Actions
  {
    label: 'ctx.game.actions.setGlobalFlag',
    kind: 'function',
    detail: '(flagId: number, value: boolean)',
    apply: 'ctx.game.actions.setGlobalFlag(1, true)',
  },
  {
    label: 'ctx.game.actions.setGlobalVar',
    kind: 'function',
    detail: '(varId: number, value: number)',
    apply: 'ctx.game.actions.setGlobalVar(1, 1)',
  },
  {
    label: 'ctx.game.actions.setLocalFlag',
    kind: 'function',
    detail: '(flagId: number, value: boolean)',
    apply: 'ctx.game.actions.setLocalFlag(1, true)',
  },
  {
    label: 'ctx.game.actions.adjustGold',
    kind: 'function',
    detail: '(actor, delta: number)',
    apply: 'ctx.game.actions.adjustGold(ctx.triggerer, 100)',
  },
  {
    label: 'ctx.game.actions.addExperience',
    kind: 'function',
    detail: '(actor, xp: number)',
    apply: 'ctx.game.actions.addExperience(ctx.triggerer, 250)',
  },
  {
    label: 'ctx.game.actions.setQuestState',
    kind: 'function',
    detail: '(questId: number, state: number)',
    apply: 'ctx.game.actions.setQuestState(1, 2)',
  },
  {
    label: 'ctx.game.actions.addRumor',
    kind: 'function',
    detail: '(rumorId: number)',
    apply: 'ctx.game.actions.addRumor(1)',
  },
  {
    label: 'ctx.game.actions.addReputation',
    kind: 'function',
    detail: '(repId: number)',
    apply: 'ctx.game.actions.addReputation(1)',
  },
  {
    label: 'ctx.game.actions.floatLine',
    kind: 'function',
    detail: '(speaker, lineId: number)',
    apply: 'ctx.game.actions.floatLine(ctx.attachee, 1)',
  },
  {
    label: 'ctx.game.actions.damage',
    kind: 'function',
    detail: '(target, hpAmount: number)',
    apply: 'ctx.game.actions.damage(ctx.triggerer, 10)',
  },
  {
    label: 'ctx.game.actions.heal',
    kind: 'function',
    detail: '(target, hpAmount: number)',
    apply: 'ctx.game.actions.heal(ctx.triggerer, 15)',
  },
  {
    label: 'ctx.game.actions.queueSlide',
    kind: 'function',
    detail: '(slideId: number)',
    apply: 'ctx.game.actions.queueSlide(1)',
  },
  {
    label: 'ctx.game.actions.callScript',
    kind: 'function',
    detail: '(scriptId: string, entryLine?: number)',
    apply: "ctx.game.actions.callScript('00001', 0)",
  },
])

export function createStarterTypeScriptScript(scriptId: string, title = 'Custom WorldEd Script'): string {
  const cleanId = scriptId.trim().replace(/\.ts$/i, '') || '90001_custom'
  return `import { defineScript, flow } from '@openarcanum/agate/script-api'

export default defineScript({
  apiVersion: 1,
  id: ${JSON.stringify(cleanId)},
  name: ${JSON.stringify(title)},
  realm: 'server',
  entryPoints: {
    0(ctx) {
      ctx.at(0, 'examine_or_use', 0)
      if (!ctx.game.conditions.localFlag(1)) {
        ctx.game.actions.setLocalFlag(1, true)
        ctx.game.actions.floatLine(ctx.attachee, 1)
      }
      return flow.runDefault()
    },
  },
})
`
}
