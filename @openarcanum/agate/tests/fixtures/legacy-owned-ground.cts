// The original one-pebble fixtures deliberately retain the undeclared-world
// occupancy policy. Change only their temporary module, including its archive:
// removing a loose file alone would leave the new pebble visible through VFS.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const {
  buildFiles,
  zip,
  MAP_ID,
  SECOND_GROUND_ITEM_ID,
} = require('../../../../examples/inventory-workshop/generate.cts')

async function removeOwnedGroundOrder(dataPath: string): Promise<void> {
  await fs.rm(path.join(dataPath, 'rules/GroundOrder.json'), { force: true })
  await fs.rm(path.join(dataPath, SECOND_GROUND_ITEM_ID), { force: true })
  const source: Map<string, Buffer> = buildFiles()
  const entries = [...source]
    .filter(([name]) => name.startsWith(MAP_ID + '/') && name !== SECOND_GROUND_ITEM_ID)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  await fs.writeFile(path.join(dataPath, 'archives', MAP_ID + '.zip'), zip(entries))
}

module.exports = { removeOwnedGroundOrder }
export type RemoveOwnedGroundOrder = typeof removeOwnedGroundOrder
