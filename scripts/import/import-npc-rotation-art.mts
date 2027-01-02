// SPDX-License-Identifier: GPL-3.0-or-later
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { importNpcRotationArt } from './import-npc-combat-art.mts'

export { importNpcRotationArt }

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 7)
    throw new Error(
      'Usage: npm run local -- node scripts/import/import-npc-rotation-art.mts ARCHIVE NATIVE_MOB NATIVE_PRO ACTOR_ID OUTPUT',
    )
  const { manifest: _, ...result } = await importNpcRotationArt({
    archive: process.argv[2]!,
    mobile: process.argv[3]!,
    prototype: process.argv[4]!,
    actorId: process.argv[5]!,
    output: process.argv[6]!,
  })
  console.log(JSON.stringify(result, null, 2))
}
