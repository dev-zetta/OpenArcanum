// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow } from '@openarcanum/script-api'

const pebbleId = 'Inventory workshop/Sector/0/0/Generic/owned-workshop-pebble.json'
const pebbleName = 9007

/** Pick up the nearby pebble, then Use this station. The NAME search looks in
 * the player's immediate inventory. A ground pebble is not consumed remotely. */
export default defineScript({
  apiVersion: 1,
  id: 'lifecycle:recycler',
  name: 'Workshop pebble recycler',
  realm: 'server',
  entryPoints: {
    0(ctx) {
      ctx.at(0, 'recycle-player-pebble')
      if (ctx.game.isDestroyed({ id: pebbleId })) {
        ctx.ui.message(
          'The pebble has already been recycled. Load an earlier checkpoint to restore it.',
          ctx.attachee?.id,
        )
        return flow.skipDefault()
      }
      ctx.game.destroyItemNamed(pebbleName, ctx.triggerer)
      if (ctx.game.isDestroyed({ id: pebbleId })) {
        ctx.shared.variable(0).value = ctx.number(ctx.shared.variable(0)) + 1
        ctx.ui.message('The station recycled your pebble.', ctx.attachee?.id)
      } else ctx.ui.message('Pick up the nearby workshop pebble before using the recycler.', ctx.attachee?.id)
      return flow.skipDefault()
    },
  },
})
