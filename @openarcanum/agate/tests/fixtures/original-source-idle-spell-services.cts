// SPDX-License-Identifier: GPL-3.0-or-later
// Same genuine empty-service seam as original-spell-world-pc-motion-content.
// Merchant is real and independently byte-backed; NONE of its item/source
// methods are reached. This is not same-world Merchant/item-origin coverage.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { originalItemSpellWorld } =
  require('./original-item-spell-world.cts') as import('./original-item-spell-world.cts').OriginalItemSpellWorldFixtures
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./original-item-spell150.cts') as import('./original-item-spell150.cts').OwnedItemSpell150Fixtures
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function row(bytes: Buffer, index: number, callback: number, yes: number, no = 0x90000000, params = [0, -1, -1]) {
  const at = 32 + index * 32
  bytes.writeUInt32LE(callback, at)
  params.forEach((n, i) => bytes.writeInt32LE(n, at + 4 + i * 4))
  bytes.writeUInt32LE(no, at + 16)
  bytes.writeUInt32LE(yes, at + 24)
}
async function createSourceIdleSpellServices(api: any, t: import('node:test').TestContext, f: any) {
  const merchant = await originalItemSpellWorld(
      { ...api, social: api.converter },
      { gold: false, nativeItems: false, bindings: false },
    ),
    spellList = ownedItemSpell150Source(),
    names = ownedItemSpell150Names(),
    files = new Map([
      ['owned/SpellList.mes', spellList],
      ['owned/MagicTech.mes', names],
    ]),
    content = await api.loadOriginalItemSpellContent(
      {
        format: 'openarcanum-original-item-spells',
        version: 1,
        profile: 'original-item-spell-150-v1',
        sources: {
          spellList: { path: 'owned/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: digest(spellList) },
          componentNames: { path: 'owned/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: digest(names) },
        },
      },
      {
        async readBytes(name: string) {
          return files.get(name)
        },
      },
    ),
    friendly = Buffer.alloc(512),
    ordinary = Buffer.alloc(512)
  friendly.writeInt32LE(3)
  friendly.writeInt32LE(3, 4)
  friendly.writeInt32LE(1, 8)
  row(friendly, 0, 0x429b50, 2, 0x90000000, [0, 1, -1])
  row(friendly, 1, 0x429bc0, 3, 0x90000000, [0, 1, -1])
  row(friendly, 2, 0x4246c0, 0x7000001b, 0x90000000, [-1, -1, -1])
  ordinary.writeInt32LE(3)
  ordinary.writeInt32LE(4, 4)
  row(ordinary, 0, 0x431320, 2)
  row(ordinary, 1, 0x429f00, 0x90000000, 3, [11, -1, -1])
  row(ordinary, 2, 0x429c80, 0x90000000, 0x90000000, [11, -1, -1])
  row(ordinary, 14, 0x429cd0, 0, 0x90000000, [0, 11, 1])
  const goals = await api.loadOriginalSpellGoalContent(
      {
        format: 'openarcanum-original-spell-goals',
        version: 1,
        profile: 'original-item-spell-goals-v1',
        sources: {
          friendly: { path: 'owned/f.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: digest(friendly) },
          ordinary: { path: 'owned/o.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: digest(ordinary) },
        },
      },
      {
        async readBytes(name: string) {
          return name === 'owned/f.bin' ? friendly : ordinary
        },
      },
    ),
    runs = new api.Runs({
      manager: f.manager,
      map: f.map,
      player: f.player,
      references: f.references,
      ownership: f.ownership,
      merchant: merchant.host,
      scripts: f.scripts,
      resources: f.resources,
      content,
    }),
    casting = new api.Casting({
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      runs,
      references: f.references,
      content,
      goals,
      eyeCandy: f.eyeContent,
      backend: f.world.backend,
    })
  t.after(() => {
    casting.dispose()
    runs.dispose()
    goals.dispose()
    content.dispose()
    merchant.close()
  })
  return { runs, casting, content, goals, merchant }
}
export interface SourceIdleSpellServiceFixtures {
  createSourceIdleSpellServices: typeof createSourceIdleSpellServices
}
module.exports = { createSourceIdleSpellServices }
