#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
const economy = require('../../examples/economy-workshop/generate.cts') as {
  generate(): Promise<{ dataPath: string; mapId: string }>
}
economy
  .generate()
  .then(({ dataPath, mapId }) => {
    process.env.OPENARCANUM_MODULE = 'economy-workshop'
    process.env.OPENARCANUM_DATA_PATH = dataPath
    process.env.OPENARCANUM_DEVELOPMENT_MAP = mapId
    process.env.OPENARCANUM_SCRIPT_MANIFEST = require('node:path').join(dataPath, 'scripts/manifest.json')
    require('./electron-launch.cts')
  })
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
