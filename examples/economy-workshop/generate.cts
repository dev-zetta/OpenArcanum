// SPDX-License-Identifier: GPL-3.0-or-later
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const inventory = require('../inventory-workshop/generate.cts') as {
  buildFiles(): Map<string, Buffer>
  zip(entries: [string, Buffer][]): Buffer
  MAP_ID: string
  RECYCLER_ID: string
  BOX_ID: string
}
const MAP_ID = inventory.MAP_ID,
  CASHIER_ID = inventory.RECYCLER_ID,
  BOX_ID = inventory.BOX_ID
function buildFiles() {
  const files = inventory.buildFiles()
  const read = (name: string) => JSON.parse(files.get(name)!.toString())
  const json = (name: string, value: unknown) => files.set(name, Buffer.from(`${JSON.stringify(value, null, 2)}\n`))
  const actor = read('16086.json')
  actor.Critter.goldId = null
  json('16086.json', actor)
  json('Prototypes/Gold/9076.json', {
    Base: {
      type: 'Gold',
      prototype: 9076,
      descIndex: 9901,
      nameIndex: 9056,
      flags: ['NoBlock'],
      location: [0, 0],
      offset: [0, 0],
    },
    Item: { flags: [], parent: null, invLocation: 0, weight: 0, worth: 1, magicTechComplexity: 0 },
    Gold: { quantity: 1 },
  })
  const descriptions = read('mes/Description.json')
  descriptions.Description.push({ id: '9901', text: 'Workshop Gold' })
  json('mes/Description.json', descriptions)
  json('rules/Gold.json', {
    format: 'openarcanum-gold',
    version: 1,
    basicPrototypeId: 9056,
    prototypeId: 9076,
    template: { Base: { prototype: 9076 } },
    existingIds: [],
    insertionProfile: 'owned-single-cell-v1',
    recipientIds: ['16086.json', BOX_ID],
  })
  const bindings = read('rules/ScriptBindings.json')
  bindings.objects[CASHIER_ID] = { 1: { scriptId: 'currency:cashier', flags: 0, counters: [0, 0, 0, 0] } }
  json('rules/ScriptBindings.json', bindings)
  files.set(
    'archives/Prototypes.zip',
    inventory.zip([...files].filter(([name]) => name.startsWith('Prototypes/')).sort(([a], [b]) => a.localeCompare(b))),
  )
  return files
}
async function generate(directory = path.resolve(__dirname, '../../local-data/owned-economy-workshop')) {
  const files = buildFiles(),
    dataPath = path.join(directory, 'data')
  for (const [name, bytes] of files) {
    const filename = path.join(dataPath, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  await fs.cp(path.resolve(__dirname, '../inventory-workshop/data/scripts'), path.join(dataPath, 'scripts'), {
    recursive: true,
  })
  await fs.writeFile(
    path.join(directory, 'module.json'),
    `${JSON.stringify(
      {
        format: 'openarcanum-owned-module',
        version: 1,
        id: 'economy-workshop',
        name: 'Owned currency workshop',
        mapId: MAP_ID,
        license: 'GPL-3.0-or-later',
        data: 'data',
        files: [...files.keys()].sort(),
      },
      null,
      2,
    )}\n`,
  )
  return { directory, dataPath, mapId: MAP_ID, cashierId: CASHIER_ID }
}
module.exports = { buildFiles, generate, MAP_ID, CASHIER_ID, BOX_ID }
if (require.main === module) generate().then(result => console.log(JSON.stringify(result)))
