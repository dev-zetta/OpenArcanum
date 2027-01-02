// SPDX-License-Identifier: GPL-3.0-or-later
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createInterfaceIconImporter } from './import-interface-icons.mts'
export interface ImportSelectedIconsOptions {
  names: string
  artRoot: string
  indexes: readonly number[]
  output: string
}
const run = createInterfaceIconImporter({
  label: 'Selected icon import',
  indexes: [435, 436, 437, 786, 832, 833, 834, 835, 836, 837, 838, 839],
  required: false,
  assets: 'SelectedIcons',
  format: 'openarcanum-original-selected-icons',
  profile: 'native-selected-icons-v1',
  rule: 'rules/OriginalSelectedIcons.json',
  report: 'SelectedIconsImport.json',
  reportFormat: 'openarcanum-selected-icons-import',
  load: 'loadOriginalSelectedIconContent',
  scope:
    'Explicit interface MES and loose art/interface suppliers. Converter-derived palette0/rotation0/frame0 atlas only; no inferred VFS, critter portrait, selected visibility or native GPU raster claim.',
})
export async function importSelectedIcons(options: ImportSelectedIconsOptions) {
  return run(options)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error(`Selected icon import: ${detail}`)
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    values: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index],
      value = args[index + 1]
    check(
      name &&
        ['--names', '--art-root', '--indexes', '--output'].includes(name) &&
        value &&
        !Object.hasOwn(values, name),
      'Usage: import-selected-icons --names FILE --art-root ART_INTERFACE_DIR --indexes 435,436,437,786,832,833,834,835,836,837,838,839 --output DIR',
    )
    values[name] = value
  }
  check(values['--indexes'] && /^\d+(,\d+)*$/.test(values['--indexes']), 'comma-separated numeric indexes required')
  console.log(
    JSON.stringify(
      await importSelectedIcons({
        names: values['--names']!,
        artRoot: values['--art-root']!,
        output: values['--output']!,
        indexes: values['--indexes']!.split(',').map(Number),
      }),
      null,
      2,
    ),
  )
}
