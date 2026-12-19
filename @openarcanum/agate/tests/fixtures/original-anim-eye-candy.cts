// SPDX-License-Identifier: GPL-3.0-or-later
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createScriptEyeCandyFixture } =
  require('./original-script-eye-candy.cts') as import('./original-script-eye-candy.cts').ScriptEyeCandyFixtures
function createAnimEyeCandyFixture(options: { palette1?: boolean; missing?: number; extra?: boolean } = {}) {
  const f = createScriptEyeCandyFixture(options),
    lines = Array.from({ length: options.extra ? 12 : 11 }, (_, id) =>
      id === options.missing
        ? ''
        : `{${id}}{Art: 500, Palette: 1, Scale: 100%, Blend: ${id >= 1 && id <= 3 ? 'Add' : 'None'}, ${id === 2 ? 'Sound: 24105, ' : ''}Flags: overlay_f | animates}`,
    )
  const bytes = Buffer.from(lines.join('\n')),
    rules = {
      path: 'source/AnimFX/AnimEyeCandy.mes',
      sourceEntry: 'rules/AnimEyeCandy.mes',
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }
  f.files.delete(f.document.rules.path)
  f.files.set(rules.path, bytes)
  const art = f.document.art.filter(row => row.resourcePath.endsWith('_F'))
  const document = {
    ...f.document,
    format: 'openarcanum-original-anim-eye-candy',
    profile: 'native-damage-eye-candy-v1',
    rules,
    art,
  }
  const input = {
    ...f.input,
    format: 'openarcanum-original-anim-eye-candy-inputs',
    profile: 'native-damage-eye-candy-v1',
    rules,
    art: art.map(({ source, resourcePath }) => ({ source, resourcePath })),
  }
  return { ...f, document, input }
}
export interface AnimEyeCandyFixtures {
  createAnimEyeCandyFixture: typeof createAnimEyeCandyFixture
}
module.exports = { createAnimEyeCandyFixture }
