// SPDX-License-Identifier: GPL-3.0-or-later
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createScriptEyeCandyFixture } =
  require('./original-script-eye-candy.cts') as import('./original-script-eye-candy.cts').ScriptEyeCandyFixtures
const selectedSpellEyeCandyText =
  'Art: 500, Palette: 1, Scale: 100%, Blend: Add, Sound: 24070, Flags: overlay_fb | animates'
function createSpellEyeCandyFixture(
  options: {
    palette1?: boolean
    backFps?: number
    missingGroup?: number
    selectedRow?: number
    text?: string
    castingEntries?: boolean
    timed?: boolean
  } = {},
) {
  const f = createScriptEyeCandyFixture(options),
    lines: string[] = []
  for (let spell = 0; spell <= (options.timed ? 189 : 150); spell++)
    if (spell !== options.missingGroup) lines.push(`{${spell * 10}}{}`)
  if (options.castingEntries) lines.push('{1501}{}', '{1504}{}')
  lines.push(`{${options.selectedRow ?? 1502}}{${options.text ?? selectedSpellEyeCandyText}}`)
  if (options.timed) {
    lines.push(`{1892}{${options.text ?? selectedSpellEyeCandyText}}`)
    if (options.castingEntries) lines.push('{1891}{}', '{1894}{}')
  }
  const bytes = Buffer.from(lines.join('\n')),
    rules = {
      path: 'source/SpellFX/SpellEyeCandy.mes',
      sourceEntry: 'rules/SpellEyeCandy.mes',
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }
  f.files.set(rules.path, bytes)
  const document = {
    ...f.document,
    format: 'openarcanum-original-spell-eye-candy',
    version: options.timed ? 2 : 1,
    profile: options.timed ? 'native-item-spell-eye-candy-150-189-v2' : 'native-item-spell-eye-candy-v1',
    rules,
  }
  const input = {
    ...f.input,
    format: 'openarcanum-original-spell-eye-candy-inputs',
    version: document.version,
    profile: document.profile,
    rules,
  }
  // Keep each owned source tree complete and scoped to its own supplier.
  f.files.delete(f.document.rules.path)
  return { ...f, document, input }
}
export interface SpellEyeCandyFixtures {
  createSpellEyeCandyFixture: typeof createSpellEyeCandyFixture
  selectedSpellEyeCandyText: typeof selectedSpellEyeCandyText
}
module.exports = { createSpellEyeCandyFixture, selectedSpellEyeCandyText }
