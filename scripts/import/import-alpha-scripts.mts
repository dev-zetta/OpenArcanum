// SPDX-License-Identifier: GPL-3.0-or-later
import path from 'node:path'
import { realpath } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { importGameScripts } from '../../@openarcanum/asset-converter/dist/src/scripts/GameScriptImporter.cjs'
import { alphaTravelScripts } from './alpha-source-profile.mts'
import { openAlphaStage } from './alpha-source-stage.mts'

const { values } = parseArgs({ options: { source: { type: 'string' }, out: { type: 'string' } } })
if (!values.source || !values.out) {
  throw new Error('Usage: npm run import:alpha-scripts -- --source <staged source> --out <editable import directory>')
}
const stage = openAlphaStage(values.source)
const requested = path.resolve(values.out)
const output = path.join(await realpath(path.dirname(requested)), path.basename(requested))
try {
  if ((await realpath(output)) !== output) throw new Error('Editable import directory must have its own path')
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
}
const relative = path.relative(stage.root, output)
if (relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))) {
  throw new Error('Choose an editable import directory outside the staged source')
}
for (const script of alphaTravelScripts) {
  if (stage.references.get(script.path)?.sha256 !== script.sha256)
    throw new Error(`Staged SCR differs at ${script.path}`)
}
const result = await importGameScripts({
  output,
  archive: {
    names: async () => ['semes/action.mes', 'semes/condition.mes', ...alphaTravelScripts.map(script => script.path)],
    read: async name => stage.read(name),
  },
  globalFlags: stage.read('semes/globalflags.mes'),
  globalVariables: stage.read('semes/globalvars.mes'),
})
console.info(
  JSON.stringify(
    {
      status: result.status,
      output: result.output,
      scripts: result.scripts,
      rows: result.rows,
      sourceIdentity: result.sourceIdentity,
      editedFiles: result.editedFiles,
      ...(result.candidate ? { candidate: result.candidate } : {}),
    },
    null,
    2,
  ),
)
