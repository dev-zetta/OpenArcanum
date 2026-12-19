// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Speech from '../src/server/dialogue/OriginalFollowerSpeech'
import type * as Text from '../src/server/dialogue/OriginalDialogueText'
import type * as Syntax from '../src/server/dialogue/OriginalDialogueSyntax'
import type * as Noncombat from '../src/server/authority/OriginalFollowerNoncombat'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let speech: typeof Speech, text: typeof Text, syntax: typeof Syntax, noncombat: typeof Noncombat
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../src')
  const built = await build({
    stdin: {
      contents:
        "export * as speech from './server/dialogue/OriginalFollowerSpeech.ts'; export * as text from './server/dialogue/OriginalDialogueText.ts'; export * as syntax from './server/dialogue/OriginalDialogueSyntax.ts'; export * as noncombat from './server/authority/OriginalFollowerNoncombat.ts'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as any
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  ;({ speech, text, syntax, noncombat } = compiled.exports)
})
const ranges = { warning: [5200, 5300, 5400], departure: [1600, 1700, 1800, 2600, 2700, 2800, 2900] } as const
const table = (name: string, entries: [number, string][]) => ({
  sourceEntry: `mes/${name}.mes`,
  sha256: 'a'.repeat(64),
  entries: entries.map(([id, text]) => ({ id, text })),
})
const document = (mes: Text.OriginalDialogueTextCatalogDocument['mes']): Text.OriginalDialogueTextCatalogDocument => ({
  format: 'openarcanum-original-dialogue-text',
  version: 1,
  sourceProfile: 'owned-follower-speech-v1',
  mes,
})
const facts = (changes: Partial<Text.OriginalDialogueTextFacts> = {}): Text.OriginalDialogueTextFacts => ({
  pcGender: 1,
  npcGender: 1,
  pcDumb: false,
  npcDumb: false,
  npcSocialClass: 7,
  pcRace: 0,
  npcRace: 5,
  pcName: 'Owned player',
  npcName: 'Owned follower',
  ...changes,
})
function program(ids: number[], effects = ''): Syntax.OriginalDialogueProgram {
  return syntax.compileOriginalDialogue({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: 123,
    sourceEntry: 'owned/00123test.dlg',
    sourceProfile: 'owned-follower-speech-v1',
    sha256: 'b'.repeat(64),
    records: ids.map(id => ({
      kind: 'npc',
      id,
      text: `Owned man ${id} @pcname@`,
      femaleText: `Owned woman ${id} @pcname@`,
      speechIdText: '17',
      effects,
      target: 0,
      iq: 0,
      source: { offset: 0, line: 1, column: 1 },
    })),
  })
}
function fixture(
  options: {
    facts?: Partial<Text.OriginalDialogueTextFacts>
    mes?: Text.OriginalDialogueTextCatalogDocument['mes']
    override?: Syntax.OriginalDialogueProgram | null
  } = {},
) {
  const calls: string[] = [],
    draws: number[][] = [],
    state = {
      objectFlags: 0,
      type: 16,
      flags: 0,
      spell58: false,
      spells: 0,
      hp: 30,
      fatigue: 20,
      current: null as string | null,
    }
  const resolver = text.createOriginalDialogueTextResolver(
    document(
      options.mes ?? [
        table(
          'gd_npc_m2m',
          [...ranges.warning, ...ranges.departure].flatMap(
            id =>
              [
                [id, `Owned ${id} @pcname@`],
                [id + 1, `Owned ${id + 1} @npcname@`],
              ] as [number, string][],
          ),
        ),
      ],
    ),
  )
  const read = <T,>(name: string, result: T): T => {
    calls.push(name)
    return result
  }
  const context: Speech.OriginalFollowerSpeechContext = {
    override: () => read('override', options.override ?? null),
    facts: () => read('facts', facts(options.facts)),
  }
  const host: Speech.OriginalFollowerSpeechHost<string> = {
    guard: body => body(),
    objectFlags: actor => {
      assert.equal(actor, 'npc')
      return read('objectFlags', state.objectFlags)
    },
    objectType: () => read('type', state.type),
    critterFlags: () => read('critter', state.flags),
    spellFlags: () => read('spells', state.spells),
    hasActiveSpell: (actor, id) => {
      assert.deepEqual([actor, id], ['npc', 58])
      return read('spell58', state.spell58)
    },
    currentHitPoints: () => read('hp', state.hp),
    currentFatigue: () => read('fatigue', state.fatigue),
    aiMode: () => {
      throw Error('Follower speech must bypass the AI-mode gate')
    },
    interrupt: () => {
      throw Error('Selection must not issue a priority2 interruption')
    },
    currentInterlocutor: () => read('interlocutor', state.current),
    sameObject: (a, b) => read('same', a === b),
    initializeContext: (a, b) => {
      assert.deepEqual([a, b], ['npc', 'pc'])
      return read('initialize', context)
    },
    text: resolver,
    random: (min, max) => {
      calls.push('random')
      draws.push([min, max])
      return max
    },
  }
  return {
    calls,
    draws,
    state,
    host,
    context,
    resolver,
    run: (kind: 'warning' | 'departure', reason: number) =>
      speech.resolveOriginalFollowerSpeech(host, 'npc', 'pc', kind, reason),
  }
}

test('native warning and departure selectors use distinct ranges, inclusive RNG and source provenance', () => {
  for (const kind of ['warning', 'departure'] as const)
    for (const [index, start] of ranges[kind].entries()) {
      const f = fixture(),
        resolved = f.run(kind, index + 1)!
      assert.equal(resolved.text, `Owned ${start + 1} Owned follower`)
      assert.equal(resolved.speechId, -1)
      assert.equal(resolved.closed, false)
      assert.deepEqual(resolved.provenance.range, [start, start + 99])
      assert.equal(resolved.provenance.recordId, start + 1)
      assert.equal(resolved.provenance.sourceEntry, 'mes/gd_npc_m2m.mes')
      assert.equal(resolved.provenance.sourceSha256, 'a'.repeat(64))
      assert.deepEqual(f.draws, [[0, 1]])
      assert.deepEqual(f.calls, [
        'objectFlags',
        'type',
        'critter',
        'spell58',
        'spells',
        'hp',
        'type',
        'type',
        'critter',
        'fatigue',
        'interlocutor',
        'initialize',
        'override',
        'facts',
        'random',
      ])
    }
})

test('all four directed genders use ordinary NPC tables even when both actors are dumb', () => {
  for (const npcGender of [0, 1] as const)
    for (const pcGender of [0, 1] as const)
      for (const kind of ['warning', 'departure'] as const) {
        const name = `gd_npc_${npcGender ? 'm' : 'f'}2${pcGender ? 'm' : 'f'}`,
          start = ranges[kind][0]
        const f = fixture({
          facts: { pcGender, npcGender, pcDumb: true, npcDumb: true },
          mes: [table(name, [[start, 'Owned directed']])],
        })
        assert.equal(f.run(kind, 1)!.provenance.sourceEntry, `mes/${name}.mes`)
        assert.deepEqual(f.draws, [[0, 0]])
      }
})

test('source override identities precede missing MES and RNG and preserve gender, literal text and audio identity', () => {
  for (const kind of ['warning', 'departure'] as const)
    for (const [index, start] of ranges[kind].entries())
      for (const pcGender of [0, 1] as const) {
        const id = Math.trunc(start / 100) + 11999,
          f = fixture({ override: program([id]), mes: [], facts: { pcGender } }),
          resolved = f.run(kind, index + 1)!
        assert.equal(resolved.text, `Owned ${pcGender ? 'man' : 'woman'} ${id} @pcname@`)
        assert.equal(resolved.speechId, (123 << 16) | 17)
        assert.equal(resolved.provenance.kind, 'override')
        assert.equal(resolved.provenance.recordId, id)
        assert.equal(resolved.provenance.sourceSha256, 'b'.repeat(64))
        assert.deepEqual(f.draws, [])
        assert.equal(f.calls.at(-1), 'facts')
        assert.ok(Object.isFrozen(resolved) && Object.isFrozen(resolved.provenance))
      }
})
test('captured names are examined only for actual MES placeholders, never for literal overrides', () => {
  const reads: string[] = [],
    names = {
      pcName: undefined,
      npcName: undefined,
      resolveName: (which: 'pcname' | 'npcname') => {
        reads.push(which)
        return 'Examined'
      },
    }
  const custom = fixture({ override: program([12051]), facts: names, mes: [] })
  assert.match(custom.run('warning', 1)!.text, /@pcname@/)
  assert.deepEqual(reads, [])
  const generated = fixture({ facts: names })
  assert.equal(generated.run('warning', 1)!.text, 'Owned 5201 Examined')
  assert.deepEqual(reads, ['npcname'])
  const invalid = fixture({ facts: names, mes: [] })
  assert.equal(invalid.run('warning', 0), null)
  assert.deepEqual(reads, ['npcname'])
})
test('asynchronous examined names fail without leaking a rejected provider promise', async () => {
  const f = fixture({
    facts: { npcName: undefined, resolveName: (() => Promise.reject(Error('owned name provider'))) as any },
  })
  assert.throws(() => f.run('warning', 1), /reviewed examined name/)
  await new Promise(resolve => setImmediate(resolve))
})

test('native invalid signed reasons initialize names after admission but never read generic text inputs', () => {
  for (const kind of ['warning', 'departure'] as const)
    for (const reason of [-0x80000000, -1, 0, ...(kind === 'warning' ? [4, 5, 6, 7] : []), 8, 0x7fffffff]) {
      const f = fixture({ mes: [] })
      assert.equal(f.run(kind, reason), null)
      assert.equal(f.calls.at(-1), 'initialize')
      assert.equal(f.calls.includes('override'), false)
      assert.equal(f.calls.includes('facts'), false)
      assert.deepEqual(f.draws, [])
    }
})

test('unavailable, sleeping, unconscious and other-interlocutor speakers produce no context or text draw', () => {
  const cases = [
    { objectFlags: 1 },
    { objectFlags: 2 },
    { flags: 0x20 },
    { flags: 0x40 },
    { flags: 0x2000 },
    { flags: 0x1000 },
    { spell58: true },
    { spells: 0x10000 },
    { hp: 0 },
    { fatigue: 0 },
    { current: 'other' },
  ]
  for (const kind of ['warning', 'departure'] as const)
    for (const changes of cases) {
      const f = fixture({ mes: [] })
      Object.assign(f.state, changes)
      assert.equal(f.run(kind, 1), null)
      assert.equal(f.calls.includes('initialize'), false)
      assert.deepEqual(f.draws, [])
    }
})

test('same-listener, non-NPC and SpeakWithDead admissions retain the native bypasses', () => {
  for (const changes of [
    { current: 'pc' },
    { type: 15, spell58: true, hp: 0 },
    { hp: -1, spells: 0x2000000, fatigue: 0, current: 'other' },
  ]) {
    const f = fixture()
    Object.assign(f.state, changes)
    assert.ok(f.run('warning', 1))
    assert.equal(f.calls.includes('initialize'), true)
    if (changes.type === 15) assert.equal(f.calls.includes('spell58'), false)
    if (changes.hp === -1) assert.equal(f.calls.includes('interlocutor'), false)
  }
})

test('missing or sparse generic text faults before RNG instead of silently dropping a valid complaint', () => {
  for (const mes of [
    [],
    [table('gd_npc_m2m', [[5201, 'Owned gap']])],
    [
      table('gd_npc_m2m', [
        [5200, 'Owned first'],
        [5202, 'Owned sparse'],
      ]),
    ],
  ]) {
    const f = fixture({ mes })
    assert.throws(
      () => f.run('warning', 1),
      (e: Text.OriginalDialogueTextError) => e.code === 'MISSING_GENERATED_TEXT',
    )
    assert.deepEqual(f.draws, [])
  }
})

test('invalid random values and unsupported overrides propagate faults rather than empty native results', () => {
  for (const choice of [-1, 2, 0.5, NaN]) {
    const f = fixture()
    Object.assign(f.host, { random: () => choice })
    assert.throws(
      () => f.run('warning', 1),
      (e: Text.OriginalDialogueTextError) => e.code === 'INVALID_TEXT_RANDOM',
    )
  }
  const f = fixture({ override: program([12051], 'gf1 1') })
  assert.throws(
    () => f.run('warning', 1),
    (e: Text.OriginalDialogueTextError) => e.code === 'UNSUPPORTED_TEXT',
  )
  assert.deepEqual(f.draws, [])
})

test('the shared host guard can undo a text RNG draw when later macro validation fails', () => {
  const f = fixture({ mes: [table('gd_npc_m2m', [[5200, 'Owned @unknown@']])] }),
    initial = 41
  let cursor = initial,
    depth = 0
  f.host.guard = body => {
    const before = cursor
    depth++
    try {
      return body()
    } catch (error) {
      cursor = before
      throw error
    } finally {
      depth--
    }
  }
  Object.assign(f.host, {
    random: () => {
      assert.ok(depth > 0)
      cursor++
      return 0
    },
  })
  assert.throws(
    () => f.run('warning', 1),
    (e: Text.OriginalDialogueTextError) => e.code === 'UNSUPPORTED_TEXT',
  )
  assert.equal(cursor, initial)
  // This verifies the port contract, not a new authority transaction adapter.
})

test('invalid selector words fail before consulting any actor or context providers', () => {
  for (const reason of [NaN, Infinity, 1.5, -0x80000001, 0x80000000]) {
    const f = fixture()
    assert.throws(() => f.run('warning', reason), /signed32/)
    assert.deepEqual(f.calls, [])
  }
  const f = fixture()
  assert.throws(() => f.run('other' as 'warning', 1), /selector/)
  assert.deepEqual(f.calls, [])
})

test('asynchronous context, text inputs and RNG reject synchronously without unhandled rejections', async () => {
  for (const name of ['initializeContext', 'override', 'facts', 'random'] as const) {
    const f = fixture(),
      target = name === 'override' || name === 'facts' ? f.context : f.host
    ;(target as any)[name] = () => Promise.reject(Error('Owned async provider'))
    assert.throws(() => f.run('warning', 1), /synchronously/)
  }
  await new Promise(resolve => setImmediate(resolve))
})

test('public warning resolver rejects0 and departure-only reasons instead of selecting their text ranges', () => {
  const f = fixture()
  for (const reason of [0, 4, 7, NaN])
    assert.throws(
      () => f.resolver.followerWarning(reason as 1, facts(), null, () => 0),
      (e: Text.OriginalDialogueTextError) => e.code === 'UNSUPPORTED_TEXT',
    )
})

test('noncombat callback selects departure after Jilted or warning after consuming CheckLeader', () => {
  for (const kind of ['warning', 'departure'] as const) {
    const f = fixture(),
      events: { kind: string; flags: number; row: number | null }[] = []
    let flags = 0x10000
    const host: Noncombat.OriginalFollowerNoncombatHost = {
      guard: body => body(),
      deactivateCombat() {},
      npcFlags: () => flags,
      requestFollow() {},
      hasMainGoal: () => false,
      checkFollowIgnoringCapacity: () => (kind === 'departure' ? 3 : 0),
      tryDisband: () => true,
      setNpcFlags: (before, after) => {
        assert.equal(flags, before)
        flags = after
      },
      checkLeader: () => 3,
      presentation: {
        active: () => true,
        departure: reason => {
          events.push({ kind: 'departure', flags, row: f.run('departure', reason)?.provenance.recordId ?? null })
        },
        warning: reason => {
          events.push({ kind: 'warning', flags, row: f.run('warning', reason)?.provenance.recordId ?? null })
        },
      },
    }
    const result = noncombat.runOriginalFollowerNoncombat(host)
    assert.equal(result.kind, kind === 'departure' ? 'departed' : 'following')
    assert.deepEqual(events, [
      { kind, flags: kind === 'departure' ? 0x10020 : 0, row: kind === 'departure' ? 1801 : 5401 },
    ])
    // Owned ports prove call composition, not a live authority presentation host.
  }
})

test('null and inactive noncombat presentation never invoke the speech admission or text resolver', () => {
  for (const kind of ['warning', 'departure'] as const)
    for (const active of [false, null]) {
      const f = fixture()
      let flags = 0x10000
      const host: Noncombat.OriginalFollowerNoncombatHost = {
        guard: body => body(),
        deactivateCombat() {},
        npcFlags: () => flags,
        requestFollow() {},
        hasMainGoal: () => false,
        checkFollowIgnoringCapacity: () => (kind === 'departure' ? 3 : 0),
        tryDisband: () => true,
        setNpcFlags: (_before, after) => {
          flags = after
        },
        checkLeader: () => 3,
        presentation:
          active === null
            ? null
            : {
                active: () => active,
                departure: reason => {
                  f.run('departure', reason)
                },
                warning: reason => {
                  f.run('warning', reason)
                },
              },
      }
      noncombat.runOriginalFollowerNoncombat(host)
      assert.deepEqual(f.calls, [])
      assert.equal(flags, kind === 'departure' ? 0x10020 : 0)
    }
})
