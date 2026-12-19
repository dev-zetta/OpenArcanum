// SPDX-License-Identifier: GPL-3.0-or-later
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createInterfaceIconImporter } from './import-interface-icons.mts'

export interface ImportTownmapNoteIconsOptions {
  names: string
  artRoot: string
  output: string
}
const run = createInterfaceIconImporter({
  label: 'Townmap note icon import',
  indexes: [142, 144, 141, 143, 204, 205, 206, 814],
  required: true,
  assets: 'TownmapNoteIcons',
  format: 'openarcanum-original-townmap-note-icons',
  profile: 'native-townmap-note-icons-v1',
  rule: 'rules/OriginalTownmapNoteIcons.json',
  report: 'TownmapNoteIconsImport.json',
  reportFormat: 'openarcanum-townmap-note-icons-import',
  load: 'loadOriginalTownmapNoteIconContent',
  scope:
    'Explicit interface MES and loose art/interface suppliers. Complete eight-type palette0/rotation0/frame0 atlas and source frame maxima only; no inferred VFS, note state, disclosure, insertion or native GPU raster claim.',
})
export async function importTownmapNoteIcons(options: ImportTownmapNoteIconsOptions) {
  return run(options)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error(`Townmap note icon import: ${detail}`)
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    values: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index],
      value = args[index + 1]
    check(
      name && ['--names', '--art-root', '--output'].includes(name) && value && !Object.hasOwn(values, name),
      'Usage: import-townmap-note-icons --names FILE --art-root ART_INTERFACE_DIR --output DIR',
    )
    values[name] = value
  }
  console.log(
    JSON.stringify(
      await importTownmapNoteIcons({
        names: values['--names']!,
        artRoot: values['--art-root']!,
        output: values['--output']!,
      }),
      null,
      2,
    ),
  )
}
