// SPDX-License-Identifier: GPL-3.0-or-later
import {originalDatPath} from '@openarcanum/original-formats/maps/OriginalDatDirectory'

export const alphaSourceProfile = 'shrouded-hills-reference-1074-v1'

export const alphaRegions = {
  town: {name:'Arcanum1-024-fixed', mapListId:5000, bounds:{x:1313,y:1407,width:3,height:4}, start:[84191,90237],
    aggregate:{
      sourceEntry:'modules/Arcanum/maps/qrmvs-420-1zjcnpgN',
      stagedPath:'maps/qrmvs-420-1zjcnpgn',
      sha256:'ec43d83db2217ce02a0966b8345a70b3a2cb6ce9f74bd94b8b986966f22aadbb',
    }},
  temple: {name:'Shrouded Hills-Panarii Temple Lev 1', mapListId:5017, bounds:{x:1,y:1,width:1,height:1}, start:[83,98],
    aggregate:{
      sourceEntry:'modules/Arcanum/maps/1 krY ryezrI vvgncnE-hyyvU qrqjdguH',
      stagedPath:'maps/1 kry ryezri vvgncne-hyyvu qrqjdguh',
      sha256:'da17573511b9ad6e4795c4e4aee64506890b6b1d22f3bf725692dcef74e337ea',
    }},
} as const

export function alphaGroundSourceKey(sourceEntry:string) {
  return originalDatPath(sourceEntry.replace(/^(?:modules\/)?Arcanum\//,''))
}

// Installed aggregate item whose parent does not list it. The native graph
// retains it as an unlisted source record under the reviewed exact hash.
export const alphaTownUnlistedItems = [{
  itemId:'4F2B970C-22D7-40A8-B803-339469D4B8B6', ownerId:'E15F5BEB-54BF-4531-82DA-84DA2BC623FC',
  sourceSha256:'28e7cbd473e4f989bb57e3fbb9879b3af2e1c05b5443da213a1828bf55940c0c',
}] as const
