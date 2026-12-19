// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcReactionState';export {readAuthorityNpcWitnessSocialBindings,readAuthorityNpcWitnessFlagClaim,readAuthorityNpcCombatScriptClaim,readAuthorityNpcRecipientNativeStatusClaim,stageAuthorityNpcRecipientNativeStatusPresentation} from './server/authority/AuthorityOriginalSpellWorld';export {bindOriginalSocialNpcWitnessWorld,stageOriginalSocialNpcWitnessFlags} from './server/authority/OriginalConversationState';export {stageAuthorityOriginalNpcRecipientStatus,readAuthorityOriginalNpcRecipientStatusMutation} from './server/authority/AuthorityOriginalAttackNative'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const seed = (id: string) => ({ id, critterFlags: 0, combatFocusId: null, fleeingFromId: null })
test('witness reaction rows enroll immutable Source seeds once and preserve existing staged focus', () => {
  const initial = api.createOriginalNpcReactionState([seed('defender')]),
    next = api.ensureOriginalNpcReactionActor(initial, seed('guard')),
    focused = api.updateOriginalNpcReactionActor(next, 'guard', { combatFocusId: 'defender' })
  assert.equal(initial.actors.length, 1)
  assert.equal(next.actors.length, 2)
  assert.equal(Object.isFrozen(next.actors[1]), true)
  assert.equal(api.ensureOriginalNpcReactionActor(focused, seed('guard')) === focused, true)
  assert.equal(focused.actors[1].combatFocusId, 'defender')
})
test('witness reaction restore keeps mandatory order and requires a separate actual Source domain', () => {
  const mandatory = [seed('defender')],
    extra = new Map([['guard', seed('guard')]]),
    native = new Set(['defender']),
    image = api.readOriginalNpcReactionState({
      version: 1,
      actors: [
        { ...seed('defender'), critterFlags: 0x40000 },
        { ...seed('guard'), combatFocusId: 'defender' },
      ],
    })
  api.validateOriginalNpcReactionEnrollment(image, mandatory, extra, native)
  assert.throws(() => api.validateOriginalNpcReactionEnrollment(image, mandatory, new Map(), native), /domain/)
  assert.throws(
    () =>
      api.validateOriginalNpcReactionEnrollment(
        api.readOriginalNpcReactionState({ version: 1, actors: [seed('guard'), seed('defender')] }),
        mandatory,
        extra,
        native,
      ),
    /domain/,
  )
})
test('witness reaction restore rejects conflicting flee surrender and independent combat-bit ownership', () => {
  for (const flags of [0x4010, 0x40000, 0x20]) {
    const image = api.readOriginalNpcReactionState({
      version: 1,
      actors: [seed('defender'), { ...seed('guard'), critterFlags: flags }],
    })
    assert.throws(
      () =>
        api.validateOriginalNpcReactionEnrollment(
          image,
          [seed('defender')],
          new Map([['guard', seed('guard')]]),
          new Set(),
        ),
      /flags/,
    )
  }
  const image = api.readOriginalNpcReactionState({
    version: 1,
    actors: [seed('defender'), { ...seed('guard'), critterFlags: 0x10, fleeingFromId: 'defender' }],
  })
  api.validateOriginalNpcReactionEnrollment(image, [seed('defender')], new Map([['guard', seed('guard')]]), new Set())
})
test('Native recipient focus references restore without granting another DA writer', () => {
  const mandatory = [seed('defender')],
    sources = new Map([['archer', seed('archer')]]),
    focusOnly = new Set(['archer'])
  const state = api.createOriginalNpcReactionState([...mandatory, { ...seed('archer'), combatFocusId: 'defender' }])
  api.validateOriginalNpcReactionEnrollment(state, mandatory, sources, new Set(), focusOnly)
  for (const flags of [0x10, 0x4000, 0x40000, 0x20]) {
    const changed = api.updateOriginalNpcReactionActor(state, 'archer', { critterFlags: flags })
    assert.throws(
      () => api.validateOriginalNpcReactionEnrollment(changed, mandatory, sources, new Set(['archer']), focusOnly),
      /flags/,
    )
  }
  assert.throws(
    () => api.validateOriginalNpcReactionEnrollment(state, mandatory, new Map(), new Set(), focusOnly),
    /domain/,
  )
  assert.equal(api.readOriginalNpcReactionActor(state, 'archer').combatFocusId, 'defender')
  assert.equal(api.readOriginalNpcReactionActor(state, 'archer').critterFlags, 0)
})
test('recipient Native status writers reject forged owners before World draft and actor suppliers', () => {
  let calls = 0
  const supplied = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(null)]) {
    assert.throws(() => api.readAuthorityNpcRecipientNativeStatusClaim(owner, supplied, supplied))
    assert.throws(() => api.stageAuthorityNpcRecipientNativeStatusPresentation(owner, supplied, supplied))
    assert.throws(() => api.stageAuthorityOriginalNpcRecipientStatus(owner, supplied, supplied))
    assert.throws(() => api.readAuthorityOriginalNpcRecipientStatusMutation(owner, supplied, supplied))
  }
  assert.equal(calls, 0)
})
test('witness World flag script and Social entry points reject forged owners before operand suppliers', () => {
  let calls = 0
  const supplied = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(null)]) {
    assert.throws(() => api.readAuthorityNpcWitnessSocialBindings(owner, supplied))
    assert.throws(() => api.readAuthorityNpcWitnessFlagClaim(owner, supplied, supplied, supplied))
    assert.throws(() => api.readAuthorityNpcCombatScriptClaim(owner, supplied, supplied))
    assert.throws(() => api.bindOriginalSocialNpcWitnessWorld(owner, supplied))
    assert.throws(() => api.stageOriginalSocialNpcWitnessFlags(owner, supplied, supplied, supplied))
  }
  assert.equal(calls, 0)
})

test('NPC stunned flag restoration needs both native actor enrollment and that actor stun payload domain', () => {
  const mandatory = [seed('defender')],
    native = new Set(['defender']),
    stunned = new Set(['defender']),
    state = api.readOriginalNpcReactionState({ version: 1, actors: [{ ...seed('defender'), critterFlags: 0x40020 }] })
  assert.throws(() => api.validateOriginalNpcReactionEnrollment(state, mandatory, new Map(), native), /flags/)
  assert.throws(
    () => api.validateOriginalNpcReactionEnrollment(state, mandatory, new Map(), new Set(), new Set(), stunned),
    /flags/,
  )
  api.validateOriginalNpcReactionEnrollment(state, mandatory, new Map(), native, new Set(), stunned)
  const wrong = api.readOriginalNpcReactionState({
    version: 1,
    actors: [{ ...seed('defender'), critterFlags: 0x40060 }],
  })
  assert.throws(
    () => api.validateOriginalNpcReactionEnrollment(wrong, mandatory, new Map(), native, new Set(), stunned),
    /flags/,
  )
})
