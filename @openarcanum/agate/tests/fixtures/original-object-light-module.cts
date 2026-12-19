// SPDX-License-Identifier: GPL-3.0-or-later
// Reusable owned loose module. No test registration or world hydration.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createOriginalObjectLightsFixture } =
  require('./original-object-lights.cts') as import('./original-object-lights.cts').OwnedOriginalObjectLightsFixtures
const travel = require('../../../../examples/travel-workshop/generate.cts') as { buildFiles(): Map<string, Buffer> }
const SCRIPT_ID = 'owned-light:door'
const hash = (input: string | Uint8Array) => createHash('sha256').update(input).digest('hex')
function buildOriginalObjectLightModuleFiles() {
  const original = createOriginalObjectLightsFixture({ twoMaps: true }),
    files = original.dataFiles
  // Only owned procedural main sprites are reused, with no unrelated rules,
  // entities, prototypes or script permissions from the travel workshop.
  for (const [name, bytes] of travel.buildFiles())
    if (name.startsWith('Gfx/')) {
      const prior = files.get(name)
      if (prior && !prior.equals(bytes)) throw Error('Owned light render asset collision')
      files.set(name, bytes)
    }
  const put = (name: string, input: unknown) =>
    files.set(name, Buffer.from(typeof input === 'string' ? input : JSON.stringify(input, null, 2) + '\n'))
  const script = `module.exports={id:${JSON.stringify(SCRIPT_ID)},name:'Owned light relocation',realm:'server',entryPoints:{
    0(ctx){ctx.game.toggleOff({id:${JSON.stringify(original.npcId)}},true);ctx.game.teleport(ctx.playerObject,${JSON.stringify(original.mapIds[1])},[4,5]);return {kind:'skip-default'};},
    1(ctx){ctx.game.teleport(ctx.playerObject,${JSON.stringify(original.mapIds[0])},[4,5]);return {kind:'skip-default'};},
    2(ctx){ctx.game.toggleOff({id:${JSON.stringify(original.npcId)}},false);ctx.game.teleport(ctx.playerObject,${JSON.stringify(original.mapIds[0])},[3,5]);return {kind:'skip-default'};}
  }};\n`
  put('scripts/source/owned-light-door.ts', script)
  put('scripts/modules/owned-light-door.cjs', script)
  put('scripts/manifest.json', {
    apiVersion: 1,
    scripts: [
      {
        id: SCRIPT_ID,
        realm: 'server',
        source: 'source/owned-light-door.ts',
        compiled: 'modules/owned-light-door.cjs',
        sourceSha256: hash(script),
        sha256: hash(script),
      },
    ],
    files: [],
  })
  put('rules/ScriptModule.json', { format: 'openarcanum-script-module', version: 1, manifest: 'scripts/manifest.json' })
  put('rules/ScriptBindings.json', {
    format: 'openarcanum-script-bindings',
    version: 1,
    objects: { [original.doorId]: { 1: { scriptId: SCRIPT_ID, flags: 0, counters: [0, 0, 0, 0] } } },
  })
  return {
    files,
    mapIds: original.mapIds,
    controlledSourcePath: original.controlledSourcePath,
    npcId: original.npcId,
    doorId: original.doorId,
    secondDoorId: original.secondDoorId,
    scriptId: SCRIPT_ID,
    outboundId: 'owned-light:outbound',
    returnId: 'owned-light:return',
  }
}
async function writeOriginalObjectLightModule(directory: string) {
  const built = buildOriginalObjectLightModuleFiles()
  for (const [name, bytes] of built.files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes, { flag: 'wx' })
  }
  const { files: _files, ...metadata } = built
  return metadata
}
module.exports = { buildOriginalObjectLightModuleFiles, writeOriginalObjectLightModule }
export type OwnedOriginalObjectLightModuleFixtures = {
  buildOriginalObjectLightModuleFiles: typeof buildOriginalObjectLightModuleFiles
  writeOriginalObjectLightModule: typeof writeOriginalObjectLightModule
}
