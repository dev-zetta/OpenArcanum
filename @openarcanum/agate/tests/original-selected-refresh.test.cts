// SPDX-License-Identifier: GPL-3.0-or-later
// Owned delegate control-flow witnesses, not detailed native UI parity.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    built = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalSelectedRefresh';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-selected-refresh.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const source = {},
    target = {},
    leader = {},
    calls: any[] = [],
    keys = new Set<number>()
  const facts = {
    local: true,
    run: true,
    window: 0,
    type: 2,
    active: true,
    spell: 0,
    critter: 0,
    mode: 0,
    dragged: false,
    dead: false,
    localLeader: false,
    text: 'Owned object',
    requirementAllowed: true,
  }
  const preview = (name: string) => (a: object, b: object) => {
    calls.push([name, a === source, b === target])
    return facts.requirementAllowed
  }
  const display: any = {
    windowType() {
      calls.push(['window'])
      return facts.window
    },
    objectType() {
      calls.push(['display-type'])
      return facts.type
    },
    text(text: string) {
      calls.push(['text', text])
    },
  }
  for (const name of ['portal', 'container', 'scenery', 'item', 'critter'])
    display[name] = (_a: object, _b: object, text: string) => {
      calls.push([name, text])
    }
  const requirements: any = {
    isNull() {
      return false
    },
    active() {
      calls.push(['active'])
      return facts.active
    },
    sameObject(a: object, b: object) {
      return a === b
    },
    spellFlags() {
      return facts.spell
    },
    critterFlags() {
      return facts.critter
    },
    objectType() {
      return facts.type
    },
    mode() {
      return facts.mode
    },
    hasDraggedItem() {
      return facts.dragged
    },
    keyDown(code: number) {
      calls.push(['key', code])
      return keys.has(code)
    },
    dead() {
      return facts.dead
    },
    pcLeader() {
      return leader
    },
    localPc(value: object) {
      assert.equal(value === leader, true)
      return facts.localLeader
    },
    location() {
      return [9, 4]
    },
    previewUseRequirement: preview('use'),
    previewAttackRequirement: preview('attack'),
    previewPickupRequirement: preview('pick'),
    previewSpellRequirement: preview('spell'),
    previewSkillRequirement: preview('skill'),
    previewMoveRequirement(_a: object, point: number[]) {
      calls.push(['move', point])
      return facts.requirementAllowed
    },
  }
  const host = {
    localPc() {
      calls.push(['local'])
      return facts.local
    },
    examine() {
      calls.push(['examine'])
      return facts.run
    },
    description() {
      calls.push(['description'])
      return facts.text
    },
    display,
    requirements,
  }
  return {
    source,
    target,
    facts,
    calls,
    keys,
    display,
    requirements,
    host,
    run: () => api.refreshOriginalSelected(source, target, host),
    preview: () => api.previewOriginalSelectedRequirement(source, target, requirements),
  }
}
test('full callback orders localPC, current Examine, description, detail display and requirement preview', () => {
  const f = fixture()
  assert.deepEqual(f.run(), { runDefault: true, text: 'Owned object', requirement: 'use' })
  assert.deepEqual(f.calls.slice(0, 6), [
    ['local'],
    ['examine'],
    ['description'],
    ['window'],
    ['display-type'],
    ['container', 'Owned object'],
  ])
  assert.deepEqual(f.calls.at(-1), ['use', true, true])
})
test('unregistered localPC or Examine veto does not call description/display/requirements', () => {
  const f = fixture()
  f.facts.local = false
  assert.equal(f.run().runDefault, false)
  assert.deepEqual(f.calls, [['local']])
  f.calls.length = 0
  f.facts.local = true
  f.facts.run = false
  assert.equal(f.run().text, null)
  assert.deepEqual(f.calls, [['local'], ['examine']])
})
test('Examine effects precede current description selection and survive a later detail fault', () => {
  const f = fixture()
  let committed = 0
  f.host.examine = () => {
    committed++
    f.facts.text = 'Changed by Examine'
    return true
  }
  f.display.container = (_a: object, _b: object, text: string) => {
    assert.equal(text, 'Changed by Examine')
    throw Error('owned detail fault')
  }
  assert.throws(() => f.run(), /owned detail fault/)
  assert.equal(committed, 1)
  assert.equal(
    f.calls.some(row => row[0] === 'use'),
    false,
  )
})
test('chat suppresses display only while non-detail windows use exact base text', () => {
  const f = fixture()
  f.facts.window = 3
  assert.equal(f.run().requirement, 'use')
  assert.equal(
    f.calls.some(row => row[0] === 'display-type'),
    false,
  )
  f.calls.length = 0
  f.facts.window = 1
  f.run()
  assert.equal(
    f.calls.some(row => row[0] === 'text' && row[1] === 'Owned object'),
    true,
  )
})
test('detail dispatch covers all original type groups and skips Wall/Projectile text', () => {
  const f = fixture()
  for (const [type, name] of [
    [0, null],
    [1, 'portal'],
    [2, 'container'],
    [3, 'scenery'],
    [4, null],
    [5, 'item'],
    [14, 'item'],
    [15, 'critter'],
    [16, 'critter'],
    [17, 'text'],
    [18, 'text'],
  ] as const) {
    f.facts.type = type
    f.calls.length = 0
    api.displayOriginalSelected(f.source, f.target, 'Name', f.display)
    assert.deepEqual(
      f.calls.slice(2).map(row => row[0]),
      name ? [name] : [],
      `type${type}`,
    )
  }
})
test('active/self/stoned/paralyzed gates precede preview mode and target dispatch', () => {
  for (const kind of ['null', 'inactive', 'self', 'stoned', 'paralyzed', 'stunned'] as const) {
    const f = fixture()
    if (kind === 'null') f.requirements.isNull = () => true
    if (kind === 'inactive') f.facts.active = false
    if (kind === 'self') f.requirements.sameObject = () => true
    if (kind === 'stoned') f.facts.spell = 0x10000
    if (kind === 'paralyzed') f.facts.critter = 0x20
    if (kind === 'stunned') f.facts.critter = 0x40
    assert.equal(f.preview(), 'none')
    assert.equal(
      f.calls.some(row => ['use', 'attack', 'spell', 'skill'].includes(row[0])),
      false,
    )
  }
})
test('spell/skill mode bypasses dragged-item and normal object dispatch', () => {
  const f = fixture()
  f.facts.dragged = true
  f.facts.mode = 1
  assert.equal(f.preview(), 'spell')
  f.facts.mode = 2
  assert.equal(f.preview(), 'skill')
  f.facts.mode = 9
  assert.equal(f.preview(), 'none')
  f.facts.mode = 0
  assert.equal(f.preview(), 'none')
})
test('portal/scenery Alt attack previews read Shift while Container polymorph rejects before keys', () => {
  const f = fixture()
  f.facts.type = 1
  f.keys.add(0xb8)
  assert.equal(f.preview(), 'attack')
  assert.deepEqual(
    f.calls.filter(row => row[0] === 'key').map(row => row[1]),
    [0x38, 0xb8, 0x2a, 0x36],
  )
  f.facts.spell = 0x20000
  f.calls.length = 0
  assert.equal(f.preview(), 'attack', 'portal Alt path precedes polymorph gate')
  f.facts.type = 2
  f.calls.length = 0
  assert.equal(f.preview(), 'none')
  assert.equal(f.calls.length, 1)
})
test('item pickup and trap movement use distinct requirement previews', () => {
  const f = fixture()
  f.facts.type = 11
  assert.equal(f.preview(), 'pick')
  f.facts.spell = 0x20000
  assert.equal(f.preview(), 'none')
  f.facts.type = 17
  assert.equal(f.preview(), 'move')
  assert.deepEqual(f.calls.at(-1), ['move', [9, 4]])
})
test('dead critter requires either Alt; live local-led critter requires LEFT Alt specifically', () => {
  const f = fixture()
  f.facts.type = 16
  f.facts.dead = true
  assert.equal(f.preview(), 'none')
  f.keys.add(0xb8)
  assert.equal(f.preview(), 'use')
  f.facts.dead = false
  f.facts.localLeader = true
  assert.equal(f.preview(), 'none', 'right Alt is not left Alt for own-party living target')
  f.keys.add(0x38)
  assert.equal(f.preview(), 'attack')
  f.facts.localLeader = false
  f.keys.clear()
  assert.equal(f.preview(), 'attack')
})
test('false requirement previews retain completed Examine/display and do not veto the selected kind', () => {
  for (const [type, mode, alt, expected] of [
    [2, 0, false, 'use'],
    [1, 0, true, 'attack'],
    [11, 0, false, 'pick'],
    [17, 0, false, 'move'],
    [2, 1, false, 'spell'],
    [2, 2, false, 'skill'],
  ] as const) {
    const f = fixture()
    f.facts.type = type
    f.facts.mode = mode
    f.facts.requirementAllowed = false
    if (alt) f.keys.add(0x38)
    let examined = 0,
      previews = 0
    f.host.examine = () => {
      examined++
      f.facts.text = 'Committed Examine text'
      return true
    }
    for (const name of [
      'previewUseRequirement',
      'previewAttackRequirement',
      'previewPickupRequirement',
      'previewMoveRequirement',
      'previewSpellRequirement',
      'previewSkillRequirement',
    ]) {
      const preview = f.requirements[name]
      f.requirements[name] = (...args: unknown[]) => {
        previews++
        return preview(...args)
      }
    }
    const result = f.run()
    assert.equal(result.runDefault, true)
    assert.equal(result.text, 'Committed Examine text')
    assert.equal(result.requirement, expected)
    assert.equal(examined, 1)
    assert.equal(previews, 1)
    assert.equal(
      f.calls.findIndex(row => row[0] === expected) >
        f.calls.findIndex(row => ['container', 'portal', 'item', 'text'].includes(row[0])),
      true,
    )
  }
})
test('missing reached detail/requirement services and asynchronous returns fail explicitly', () => {
  const f = fixture()
  delete f.display.container
  assert.throws(() => f.run())
  const g = fixture()
  g.requirements.previewUseRequirement = () => Promise.resolve(false)
  assert.throws(() => g.run(), /synchronous boolean/)
  const h = fixture()
  h.host.examine = (() => Promise.resolve(true)) as any
  assert.throws(() => h.run(), /synchronous boolean/)
  const i = fixture()
  i.requirements.previewUseRequirement = () => undefined
  assert.throws(() => i.run(), /synchronous boolean/)
})
