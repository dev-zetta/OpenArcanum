// SPDX-License-Identifier: GPL-3.0-or-later
import { defineScript, flow } from '@openarcanum/script-api'

const campMap = 'Travel camp'
const wetWaystoneId = `${campMap}/Sector/0/0/Scenery/owned-relocation-wet.json`
const dryWaystoneId = `${campMap}/Sector/0/0/Scenery/owned-relocation-dry.json`
const wetArrival = [12, 10] as const
const dryArrival = [3, 5] as const

export default defineScript({
  apiVersion: 1,
  id: 'travel:relocation',
  name: 'Travel camp relocation waystones',
  realm: 'server',
  entryPoints: {
    0(ctx) {
      const traveler = ctx.playerObject
      if (!traveler) throw new Error('A relocation waystone requires the controlled player')

      if (ctx.attachee?.id === wetWaystoneId) {
        ctx.at(0, 'travel-to-wet-camp-cell')
        ctx.game.teleport(traveler, campMap, wetArrival)
        ctx.ui.message('The waystone carries you to the wet camp clearing.', traveler.id)
        return flow.skipDefault()
      }

      if (ctx.attachee?.id === dryWaystoneId) {
        ctx.at(1, 'travel-to-dry-camp-cell')
        ctx.game.teleport(traveler, campMap, dryArrival)
        ctx.ui.message('The waystone returns you to dry ground at camp.', traveler.id)
        return flow.skipDefault()
      }

      throw new Error('Unknown relocation waystone')
    },
  },
})
