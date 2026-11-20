// SPDX-License-Identifier: GPL-3.0-or-later
export const alphaSourceProfile = 'shrouded-hills-reference-1074-v1'

export const alphaTownAggregate = {
  sourceEntry:'modules/Arcanum/maps/qrmvs-420-1zjcnpgN',
  stagedPath:'maps/qrmvs-420-1zjcnpgn',
  sha256:'ec43d83db2217ce02a0966b8345a70b3a2cb6ce9f74bd94b8b986966f22aadbb',
} as const

// Installed aggregate item whose parent does not list it. The native graph
// retains it as an unlisted source record under the reviewed exact hash.
export const alphaTownUnlistedItems = [{
  itemId:'4F2B970C-22D7-40A8-B803-339469D4B8B6', ownerId:'E15F5BEB-54BF-4531-82DA-84DA2BC623FC',
  sourceSha256:'28e7cbd473e4f989bb57e3fbb9879b3af2e1c05b5443da213a1828bf55940c0c',
}] as const
