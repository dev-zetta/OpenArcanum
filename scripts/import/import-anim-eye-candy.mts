// SPDX-License-Identifier: GPL-3.0-or-later
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { eyeCandyImportArguments, importAnimEyeCandy } from './import-script-eye-candy.mts'
export { importAnimEyeCandy }
export type { ImportAnimEyeCandyOptions, AnimEyeCandyImportDocument } from './import-script-eye-candy.mts'
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  importAnimEyeCandy(eyeCandyImportArguments(process.argv.slice(2)))
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    })
}
