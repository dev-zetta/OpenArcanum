// SPDX-License-Identifier: GPL-3.0-or-later
import { originalDatPath } from '@openarcanum/original-formats/maps/OriginalDatDirectory'

export const alphaSourceProfile = 'shrouded-hills-reference-1074-v1'

export const alphaRegions = {
  town: {
    name: 'Arcanum1-024-fixed',
    mapListId: 5000,
    bounds: { x: 1313, y: 1407, width: 3, height: 4 },
    start: [84191, 90237],
    aggregate: {
      sourceEntry: 'modules/Arcanum/maps/qrmvs-420-1zjcnpgN',
      stagedPath: 'maps/qrmvs-420-1zjcnpgn',
      sha256: 'ec43d83db2217ce02a0966b8345a70b3a2cb6ce9f74bd94b8b986966f22aadbb',
    },
  },
  temple: {
    name: 'Shrouded Hills-Panarii Temple Lev 1',
    mapListId: 5017,
    bounds: { x: 1, y: 1, width: 1, height: 1 },
    start: [83, 98],
    aggregate: {
      sourceEntry: 'modules/Arcanum/maps/1 krY ryezrI vvgncnE-hyyvU qrqjdguH',
      stagedPath: 'maps/1 kry ryezri vvgncne-hyyvu qrqjdguh',
      sha256: 'da17573511b9ad6e4795c4e4aee64506890b6b1d22f3bf725692dcef74e337ea',
    },
  },
} as const

export function alphaGroundSourceKey(sourceEntry: string) {
  return originalDatPath(sourceEntry.replace(/^(?:modules\/)?Arcanum\//, ''))
}

export const alphaTravelScripts = [
  {
    id: 'arcanum:1321',
    use: { region: 'town', count: 2 },
    path: 'scr/01321shrouded hills_to_panarii temple lev 1_tel.scr',
    sha256: '3c2a60c696d538a44d01f66753cebc93111167a83ea9a500a5623f9e1c65b7c8',
  },
  {
    id: 'arcanum:1322',
    use: { region: 'temple', count: 1 },
    path: 'scr/01322panarii temple lev 1_to_shrouded hills_tel.scr',
    sha256: '1b9eaa5dce9d04c51d29c0e7cc2017e0381fada8e787e7860cf3cdee3d6a218a',
  },
  {
    id: 'arcanum:2605',
    path: 'scr/02605owensknowscall.scr',
    sha256: '6af22d3451a688f2040e3df5f5d6269a49f8009f169c6c4aca79ad61926b66bd',
  },
  {
    id: 'arcanum:2606',
    path: 'scr/02606shroudedhillstempletile.scr',
    sha256: '50941c3f55495ce326759de28e994a50243244ae5feffd61210d690d531c28c4',
  },
] as const

// Installed aggregate item whose parent does not list it. The native graph
// retains it as an unlisted source record under the reviewed exact hash.
export const alphaTownUnlistedItems = [
  {
    itemId: '4F2B970C-22D7-40A8-B803-339469D4B8B6',
    ownerId: 'E15F5BEB-54BF-4531-82DA-84DA2BC623FC',
    sourceSha256: '28e7cbd473e4f989bb57e3fbb9879b3af2e1c05b5443da213a1828bf55940c0c',
  },
] as const
