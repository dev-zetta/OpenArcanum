// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow } from '@openarcanum/script-api'

/** An owned modern creation example. This is not an original SCR opcode or a
 * retail junk-pile/drop fallback demonstration. The flag and born owner share
 * the same transaction and checkpoint, so rewind restores the earlier state. */
export default defineScript({
  apiVersion: 1,
  id: 'lifecycle:pile-builder',
  name: 'Workshop pile builder',
  realm: 'server',
  entryPoints: {
    0(ctx) {
      ctx.at(0, 'workshop-pile-builder')
      const station = ctx.attachee
      if (!station || station.mapId !== 'Inventory workshop')
        throw new Error('Pile builder requires its workshop station')
      if (ctx.shared.flag(0).value) {
        ctx.ui.message(
          'The workshop pile is already built. Load an earlier checkpoint to rewind its creation.',
          station.id,
        )
        return flow.skipDefault()
      }
      ctx.game.createContainer(3023, station.mapId, [3, 9])
      ctx.shared.flag(0).value = 1
      ctx.ui.message(
        'Built an empty workshop pile beside the station. Save now, or load an earlier checkpoint to rewind its creation.',
        station.id,
      )
      return flow.skipDefault()
    },
  },
})
