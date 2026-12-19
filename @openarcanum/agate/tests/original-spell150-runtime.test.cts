// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source grammar and actors; these callbacks are observation/staging
// fixtures, never substitute world admission or a live spell transaction.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const owned =
  require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
type Api = typeof import('../src/server/authority/OriginalSpell150Runtime') &
  typeof import('../src/server/authority/OriginalItemSpellContent')
type Actor = Readonly<{ id: string }>
type Host = import('../src/server/authority/OriginalSpell150Runtime').OriginalSpell150Host<Actor>
type Invocation = import('../src/server/authority/OriginalSpell150Runtime').OriginalSpell150Invocation<Actor>
type Run = import('../src/server/authority/OriginalSpell150Runtime').OriginalSpell150Run<Actor>
interface Facts {
  type: number
  flags: number
  spell: number
  critter: number
  critter2: number
  damage: number
  sleeping: boolean
  dead: boolean
}
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents:
        "export {default} from './server/authority/OriginalSpell150Runtime'; export * from './server/authority/OriginalSpell150Runtime'; export * from './server/authority/OriginalItemSpellContent'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spell150-runtime.ts',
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
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const unsupported = { code: 'UNSUPPORTED_ORIGINAL_SPELL_150_RUNTIME' }
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function fixture() {
  const spellList = owned.ownedItemSpell150Source(),
    names = owned.ownedItemSpell150Names()
  const content = await api.loadOriginalItemSpellContent(
    {
      format: 'openarcanum-original-item-spells',
      version: 1,
      profile: 'original-item-spell-150-v1',
      sources: {
        spellList: { path: 'owned/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(spellList) },
        componentNames: { path: 'owned/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
      },
    },
    {
      async readBytes(name) {
        return name === 'owned/SpellList.mes' ? spellList : names
      },
    },
  )
  const food = Object.freeze({ id: 'food' }),
    parent = Object.freeze({ id: 'pc' }),
    target = Object.freeze({ id: 'npc' }),
    token = Object.freeze({})
  const initial = (type: number): Facts => ({
    type,
    flags: 0,
    spell: 0,
    critter: 0,
    critter2: 0,
    damage: 3,
    sleeping: false,
    dead: false,
  })
  const facts = new Map<Actor, Facts>([
    [food, initial(9)],
    [parent, initial(15)],
    [target, initial(16)],
  ])
  const runtime = new api.default<Actor>(content),
    calls: string[] = [],
    staged: string[] = [],
    published: string[] = []
  const stagedDamage = new Map<Actor, number>()
  const fact = (actor: Actor, key: keyof Facts): any => {
    calls.push(`${key}:${actor.id}`)
    return facts.get(actor)![key]
  }
  const host: Host = {
    validate(input, phase) {
      calls.push(`validate:${phase}`)
      if (
        input.token !== token ||
        [input.source, input.parent, input.target, input.attacker].some(actor => actor !== null && !facts.has(actor))
      )
        throw Error('foreign genuine host input')
    },
    objectType: actor => fact(actor, 'type'),
    objectFlags: actor => fact(actor, 'flags'),
    objectLocation(actor) {
      calls.push(`location:${actor.id}`)
      return { low: 11, high: 7 }
    },
    spellFlags: actor => fact(actor, 'spell'),
    critterFlags: actor => fact(actor, 'critter'),
    critterFlags2: actor => fact(actor, 'critter2'),
    hitPointDamage(actor) {
      calls.push(`damage:${actor.id}`)
      return stagedDamage.get(actor) ?? facts.get(actor)!.damage
    },
    isSleeping: actor => fact(actor, 'sleeping'),
    isDead: actor => fact(actor, 'dead'),
    initialTurnAllows() {
      calls.push('turn')
      return true
    },
    initialRangeAllows(_input, range) {
      calls.push(`range:${range}`)
      return true
    },
    initialRayAllows() {
      calls.push('ray')
      return true
    },
    bypassesInitialTargetPredicate(actor) {
      calls.push('bypass')
      return facts.get(actor)!.type === 15
    },
    beginProcessing(run) {
      calls.push(`begin:${run.runId}`)
      staged.push('action0/flag4')
    },
    heal(_run, actor, amount, contextActor, flags, type) {
      calls.push(`heal:${amount}:${contextActor.id}:${flags}:${type}`)
      stagedDamage.set(actor, Math.max(0, (stagedDamage.get(actor) ?? facts.get(actor)!.damage) - amount))
      staged.push('heal')
    },
    playSpellEyeCandy(_run, _target, spell, component) {
      calls.push(`fx:${spell}:${component}`)
      staged.push('fx902')
    },
    completeRun() {
      calls.push('end/retire/notify')
      staged.push('action2/retire/notify')
    },
  }
  const invocation: Invocation = {
    token,
    definitionId: 150,
    sourceType: 9,
    source: food,
    parent,
    target,
    attacker: null,
    itemTriggerMask: 0x1000,
  }
  const run: Run = { ...invocation, runId: 2, action: 0, flags: 1, sourceType: -1, source: null }
  return {
    runtime,
    content,
    food,
    parent,
    target,
    token,
    facts,
    calls,
    staged,
    published,
    host,
    invocation,
    run,
    commit() {
      for (const [actor, damage] of stagedDamage) facts.get(actor)!.damage = damage
      published.push(...staged)
      staged.length = 0
      stagedDamage.clear()
    },
    discard() {
      staged.length = 0
      stagedDamage.clear()
    },
  }
}

test('initial admission executes genuine host validation, turn/range/ray and current mask reads in source order', async () => {
  const f = await fixture()
  f.facts.get(f.parent)!.type = 16 // Owned NPC holder reaches the direct target predicate; PC40DA20 bypasses it.
  assert.equal(f.runtime.admit(f.invocation, f.host), true)
  assert.deepEqual(f.calls, [
    'validate:admit',
    'turn',
    'range:2',
    'ray',
    'spell:pc',
    'spell:npc',
    'type:npc',
    'type:npc',
    'critter:npc',
    'spell:pc',
    'bypass',
    'type:npc',
    'flags:npc',
    'spell:npc',
    'dead:npc',
    'critter:npc',
    'damage:npc',
    'flags:npc',
  ])
  assert.equal(f.staged.length, 0)
})
test('failed actual initial gates short circuit without inventing target, aptitude or random-state reads', async () => {
  for (const gate of ['initialTurnAllows', 'initialRangeAllows', 'initialRayAllows'] as const) {
    const f = await fixture(),
      host = {
        ...f.host,
        [gate]() {
          f.calls.push('refuse')
          return false
        },
      }
    assert.equal(f.runtime.admit(f.invocation, host), false)
    assert.deepEqual(f.calls, [
      'validate:admit',
      ...(gate === 'initialTurnAllows' ? [] : ['turn']),
      ...(gate === 'initialRayAllows' ? ['range:2'] : []),
      'refuse',
    ])
    assert.equal(f.staged.length, 0)
  }
})
test('actual40DA20 PC parent bypasses only the initial direct predicate; queued validation still evaluates current damage', async () => {
  const f = await fixture()
  f.facts.get(f.target)!.damage = 0
  assert.equal(f.runtime.admit(f.invocation, f.host), true)
  assert.equal(f.calls.includes('damage:npc'), false)
  f.calls.length = 0
  assert.equal(f.runtime.validateTarget(f.run, f.host), false)
  assert.equal(f.calls.filter(c => c === 'damage:npc').length, 2)
})
test('the direct target mask admits damage or native injury flags, with exact SafeOff/sleep/dead/mechanical/invulnerability gates', async () => {
  const cases: readonly [Partial<Facts>, boolean][] = [
    [{ damage: 0 }, false],
    [{ damage: 0, critter: 0x80 }, true],
    [{ flags: 2 }, false],
    [{ flags: 2, critter2: 0x800000 }, true],
    [{ flags: 0x100 }, false],
    [{ flags: 0x100, sleeping: true }, true],
    [{ dead: true }, false],
    [{ critter: 0x20000000 }, false],
    [{ flags: 0x400000 }, false],
    [{ type: 2 }, false],
  ]
  for (const [changes, expected] of cases) {
    const f = await fixture()
    Object.assign(f.facts.get(f.target)!, changes)
    assert.equal(f.runtime.testTarget(f.run, f.host), expected, JSON.stringify(changes))
    if (changes.critter === 0x20000000) assert.equal(f.calls.includes('damage:npc'), false)
    assert.equal(f.staged.length, 0)
  }
})
test('queued LOCATION fallback retains the original object and repeats its rejected predicate without fabricating success or a ray', async () => {
  const f = await fixture()
  f.facts.get(f.target)!.damage = 0
  f.facts.get(f.parent)!.type = 16
  assert.equal(f.runtime.admit(f.invocation, f.host), false)
  f.calls.length = 0
  assert.equal(f.runtime.validateTarget(f.run, f.host), false)
  assert.equal(f.calls.filter(c => c === 'location:npc').length, 1)
  assert.equal(f.calls.includes('ray'), false)
  assert.equal(f.calls.filter(c => c === 'damage:npc').length, 2)
  assert.equal(f.run.target === f.target, true)
  assert.equal(f.staged.length, 0)
})
test('queued retry rereads current target fields after its LOCATION read rather than caching the first failed predicate', async () => {
  const f = await fixture()
  f.facts.get(f.target)!.damage = 0
  const host = {
    ...f.host,
    objectLocation(actor: Actor) {
      const loc = f.host.objectLocation(actor)
      f.facts.get(actor)!.damage = 2
      return loc
    },
  }
  assert.equal(f.runtime.validateTarget(f.run, host), true)
  assert.equal(f.calls.filter(c => c === 'damage:npc').length, 2)
  assert.equal(f.run.target === f.target, true)
  assert.equal(f.staged.length, 0)
})
test('queued wrapper has its own object800 prefilter and selected NULL rejection without object dereference', async () => {
  const f = await fixture()
  f.facts.get(f.target)!.flags = 0x800
  assert.equal(f.runtime.validateTarget(f.run, f.host), false)
  assert.deepEqual(f.calls, ['validate:target', 'flags:npc'])
  f.calls.length = 0
  assert.equal(f.runtime.validateTarget({ ...f.run, target: null }, f.host), false)
  assert.deepEqual(f.calls, ['validate:target'])
  assert.equal(f.runtime.testTarget({ ...f.run, target: null }, f.host), false)
})
test('Begin stages action, fixed Heal then dedicated spell902 FX and End; zero component masks never reread healed eligibility', async () => {
  const f = await fixture()
  const result = f.runtime.begin(f.run, f.host)
  assert.deepEqual(result, { applied: true, healed: true, played: true })
  assert.deepEqual(f.calls, [
    'validate:begin',
    'begin:2',
    'spell:pc',
    'spell:npc',
    'type:npc',
    'type:npc',
    'critter:npc',
    'flags:npc',
    'type:npc',
    'spell:npc',
    'heal:20:pc:0:0',
    'fx:150:2',
    'end/retire/notify',
  ])
  assert.equal(f.calls.includes('damage:npc'), false)
  assert.equal(f.calls.includes('dead:npc'), false)
  assert.equal(f.facts.get(f.target)!.damage, 3)
  assert.equal(f.published.length, 0)
  f.commit()
  assert.equal(f.facts.get(f.target)!.damage, 0)
  assert.deepEqual(f.published, ['action0/flag4', 'heal', 'fx902', 'action2/retire/notify'])
})
test('a target which becomes full after admission still receives ordered Heal and FX in Begin', async () => {
  const f = await fixture()
  assert.equal(f.runtime.admit(f.invocation, f.host), true)
  f.facts.get(f.target)!.damage = 0
  f.calls.length = 0
  assert.equal(f.runtime.begin(f.run, f.host).played, true)
  f.commit()
  assert.equal(f.facts.get(f.target)!.damage, 0)
  assert.equal(f.published.includes('fx902'), true)
})
test('native trigger1000 is separate from declaration3000, retained across source consumption and filters both components', async () => {
  const f = await fixture()
  assert.equal(f.runtime.begin({ ...f.run, itemTriggerMask: 0 }, f.host).applied, false)
  assert.equal(
    f.calls.some(c => c.startsWith('heal:') || c.startsWith('fx:')),
    false,
  )
  assert.equal(f.calls.at(-1), 'end/retire/notify')
  f.discard()
  f.calls.length = 0
  assert.equal(f.runtime.begin({ ...f.run, itemTriggerMask: 0x1000 }, f.host).played, true)
  assert.equal(f.run.source === null, true)
})
test('NULL/Destroyed explicit list entries skip components but retain required End/retirement notifications', async () => {
  for (const missing of [true, false]) {
    const f = await fixture()
    f.facts.get(f.target)!.flags = 1
    assert.equal(f.runtime.begin({ ...f.run, target: missing ? null : f.target }, f.host).applied, false)
    assert.equal(f.calls.at(-1), 'end/retire/notify')
    assert.equal(
      f.calls.some(c => c.startsWith('heal:') || c.startsWith('fx:')),
      false,
    )
  }
})
test('consumed NULL source skips453710 parent-shell cancellation while distinct target shell/reflection remains unsupported', async () => {
  const f = await fixture()
  f.facts.get(f.parent)!.spell = 0x800
  assert.equal(f.runtime.begin(f.run, f.host).applied, true)
  assert.equal(
    f.calls.filter(c => c === 'spell:pc').length,
    1,
    'only456430 forbidden-mask read reaches parent SpellFlags',
  )
  assert.equal(f.calls.at(-1), 'end/retire/notify')
  for (const spell of [0x800, 0x2000]) {
    const g = await fixture()
    g.facts.get(g.target)!.spell = spell
    assert.throws(() => g.runtime.begin(g.run, g.host), unsupported)
    assert.equal(
      g.calls.some(c => c.startsWith('heal:') || c.startsWith('fx:')),
      false,
    )
    g.discard()
  }
})
test('self-target parent bypasses455550 shell/reflection reads and remains the actual4B2210 context actor', async () => {
  const f = await fixture()
  f.facts.get(f.parent)!.spell = 0x2800
  assert.equal(f.runtime.begin({ ...f.run, target: f.parent }, f.host).played, true)
  assert.equal(f.calls.filter(c => c === 'spell:pc').length, 2, 'only the two456430 parent/target reads execute')
  assert.equal(f.calls.includes('heal:20:pc:0:0'), true)
  f.commit()
  assert.equal(f.facts.get(f.parent)!.damage, 0)
  assert.equal(f.facts.get(f.target)!.damage, 3)
})
test('late FX and notification faults preserve staged prefix for caller-owned atomic rollback without premature publication', async () => {
  for (const last of ['playSpellEyeCandy', 'completeRun'] as const) {
    const f = await fixture(),
      host = {
        ...f.host,
        [last]() {
          throw Error('late genuine host fault')
        },
      }
    assert.throws(() => f.runtime.begin(f.run, host), /late genuine host fault/)
    assert.equal(f.staged.includes('heal'), true)
    assert.equal(f.facts.get(f.target)!.damage, 3)
    assert.equal(f.published.length, 0)
    f.discard()
    assert.equal(f.staged.length, 0)
    assert.equal(f.runtime.begin(f.run, f.host).played, true, 'failure releases reentrancy lock for a fresh real draft')
  }
})
test('foreign tokens, source/attacker lifetime changes and malformed data cannot acquire effects through the pure coordinator', async () => {
  const f = await fixture()
  assert.throws(() => f.runtime.begin({ ...f.run, token: {} }, f.host), /foreign genuine host input/)
  for (const changes of [
    { source: f.food, sourceType: 9 },
    { attacker: f.parent },
    { parent: null },
    { flags: 9 },
    { definitionId: 151 },
  ]) {
    assert.throws(() => f.runtime.begin({ ...f.run, ...changes }, f.host), unsupported)
  }
  assert.equal(f.staged.length, 0)
  let reads = 0
  const hostile = { ...f.run }
  Object.defineProperty(hostile, 'target', {
    get() {
      reads++
      throw Error('getter')
    },
  })
  assert.throws(() => f.runtime.begin(hostile, f.host), unsupported)
  assert.equal(reads, 0)
})
test('async or reentrant host methods fail closed; genuine content disposal and runtime disposal revoke later calls', async () => {
  const f = await fixture()
  const asyncGate = { ...f.host, initialRayAllows: async () => true }
  assert.throws(() => Reflect.apply(f.runtime.admit, f.runtime, [f.invocation, asyncGate]), unsupported)
  const reentrant = {
    ...f.host,
    initialTurnAllows() {
      return f.runtime.admit(f.invocation, f.host)
    },
  }
  assert.throws(() => f.runtime.admit(f.invocation, reentrant), /reentrant/)
  assert.equal(f.staged.length, 0)
  assert.throws(() => new api.default({ ...f.content }), /foreign/)
  f.content.dispose()
  assert.throws(() => f.runtime.admit(f.invocation, f.host), /disposed/)
  const g = await fixture()
  g.runtime.dispose()
  g.runtime.dispose()
  assert.throws(() => g.runtime.begin(g.run, g.host), /disposed|foreign/)
})
