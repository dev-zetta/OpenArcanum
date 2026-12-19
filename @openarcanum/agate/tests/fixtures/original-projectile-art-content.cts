// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored numeric frame/palette/rotation assets. No retail data.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { artwork } = require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
function originalProjectileArtContentFixture(birth: { files: Map<string, Buffer> }) {
  const files = new Map(birth.files),
    put = (path: string, b: Buffer) => {
      files.set(path, Buffer.from(b))
      return { path, sha256: createHash('sha256').update(b).digest('hex') }
    },
    scenery = put(
      'source/projectile-motion.mes',
      Buffer.from('{0}{owned-arrow.ART}\n{1}{owned-arrow2.ART}\n{2}{owned-arrow3.ART}\n'),
    ),
    initial = put('source/motion-arrow1.ART', files.get('source/arrow.ART')!),
    directional = artwork(
      Array.from({ length: 8 }, (_, rotation) => ({ width: 11 + rotation, height: 5 + rotation })),
      { rotations: 8, palettes: [0] },
    )
  for (let i = 0; i < 8; i++) {
    const at = 132 + 1024 + i * 28
    directional.writeInt32LE(2 + i, at + 12)
    directional.writeInt32LE(4 + i, at + 16)
    directional.writeInt32LE(i, at + 20)
    directional.writeInt32LE(-i, at + 24)
  }
  const single = artwork([{ width: 12, height: 4 }], { rotations: 1, palettes: [0] })
  single.writeInt32LE(-3, 132 + 1024 + 12)
  single.writeInt32LE(6, 132 + 1024 + 16)
  const descriptor = {
      format: 'openarcanum-original-projectile-art',
      version: 1,
      scenery,
      arts: [
        { sourceEntry: 'art/scenery/owned-arrow.ART', file: initial },
        { sourceEntry: 'art/scenery/owned-arrow2.ART', file: put('source/motion-arrow2.ART', directional) },
        { sourceEntry: 'art/scenery/owned-arrow3.ART', file: put('source/motion-arrow3.ART', single) },
      ],
    },
    reader = {
      async readBytes(path: string) {
        const b = files.get(path)
        return b && Buffer.from(b)
      },
    }
  return { files, descriptor, reader }
}
module.exports = { originalProjectileArtContentFixture }
export type OwnedProjectileArtContentFixtures = {
  originalProjectileArtContentFixture: typeof originalProjectileArtContentFixture
}
