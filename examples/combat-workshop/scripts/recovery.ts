// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow } from '@openarcanum/script-api'

/** An owned combat laboratory service. This is deliberately separate from
 * retail Food/30282: it grants free recovery at a station and consumes no item.
 * All reads and both heals share one authoritative transaction. */
export default defineScript({
  apiVersion: 1,
  id: 'combat:recovery-station',
  name: 'Workshop recovery station',
  realm: 'server',
  entryPoints: {
    0(ctx) {
      const adventurer = ctx.triggerer
      if (!adventurer || adventurer.type !== 'Pc') throw new Error('Recovery requires the workshop adventurer')
      ctx.at(0, 'read-recovery-deficits')
      const health = ctx.game.hitPoints(adventurer)
      const fatigue = ctx.game.fatiguePoints(adventurer)
      const missingHealth = health.maximum - health.current
      const missingFatigue = fatigue.maximum - fatigue.current
      if (missingHealth <= 0 && missingFatigue <= 0) {
        ctx.ui.message('Your health and fatigue are already full.', ctx.attachee?.id)
        return flow.skipDefault()
      }
      ctx.at(1, 'restore-workshop-health')
      ctx.game.healHp(adventurer, missingHealth)
      ctx.at(2, 'restore-workshop-fatigue')
      ctx.game.healFatigue(adventurer, missingFatigue)
      ctx.shared.variable(0).value = ctx.number(ctx.shared.variable(0)) + 1
      ctx.ui.message('The workshop station restored your health and fatigue.', ctx.attachee?.id)
      return flow.skipDefault()
    },
  },
})
