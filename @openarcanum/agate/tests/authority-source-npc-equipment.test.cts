// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual Source equipment witness: genuine8152 changes, nativeKey gameplay and public Save/Load.
// Original3actor/PRO/MOB/script bytes remain untouched; one normal owned SCR only transfers the real Key.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { constants } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-npc-roster-attempt1'),
  originalData = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_EQUIPMENT === '1',
  MAP = 'Arcanum1-024-fixed',
  HUMAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  HALF = MAP + '/Sector/1315/1407/Npc/326EEB53-FFE5-11D3-8F1D-00E02920220C.json',
  STAGE_PIN = { bytes: 5794622, sha256: '55999ec0d325d32df06e750f7ecc39faf8e563b0b8c981a47461b5bc90236b4f' },
  MANIFEST = 'scripts/arcanum/manifest.json',
  SCRIPT = 'ownedequipment:key',
  SOURCE = 'source/owned-equipment-key.ts',
  COMPILED = 'modules/owned-equipment-key.cjs'
const candidateHostSelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_HOST_CANDIDATE === '1'
const normalFrameSelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_NORMAL_FRAME_DIAGNOSTIC === '1'
const registeredFrameSelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_REGISTERED_FRAME === '1'
const directRegisteredFrameSelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_DIRECT_REGISTERED_FRAME === '1'
const normalProducedRegisteredFrameSelected =
  process.env.OPENARCANUM_SOURCE_NPC_PICKUP_NORMAL_PRODUCED_REGISTERED_FRAME === '1'
const continuousNormalFrameSelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_CONTINUOUS_NORMAL_FRAME === '1'
const registrationTraceSelected = process.env.OPENARCANUM_SOURCE_NPC_REGISTRATION_TRACE === '1'
const firstPopulationReadSelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_FIRST_POPULATION_READ === '1'
const secondPopulationBoundarySelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_SECOND_POPULATION_BOUNDARY === '1'
const commonBeforeBoundarySelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_COMMON_BEFORE_BOUNDARY === '1'
const commonAfterBoundarySelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_COMMON_AFTER_BOUNDARY === '1'
const preflightAfterBoundarySelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_PREFLIGHT_AFTER_BOUNDARY === '1'
const lateUndoOnlySelected = process.env.OPENARCANUM_SOURCE_NPC_PICKUP_LATE_UNDO_ONLY === '1'
let api: any, report: any
let collections = 0
function collect(phase: string) {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'actual Source equipment witness requires --expose-gc')
  gc!()
  if (++collections <= 16) {
    const m = process.memoryUsage()
    console.info(
      'NPC_EQUIPMENT_MEMORY ' +
        JSON.stringify({
          phase,
          rss: m.rss,
          heapTotal: m.heapTotal,
          heapUsed: m.heapUsed,
          external: m.external,
          arrayBuffers: m.arrayBuffers,
        }),
    )
  }
}
const buffer = Buffer.alloc(128 * 1024),
  hash = (raw: Uint8Array | string) => createHash('sha256').update(raw).digest('hex'),
  json = (value: any) => JSON.parse(JSON.stringify(value))
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const handle = await fs.open(file, 'r'),
    digest = createHash('sha256')
  let read = 0
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    for (;;) {
      const next = await handle.read(buffer, 0, buffer.length, read)
      if (!next.bytesRead) break
      digest.update(buffer.subarray(0, next.bytesRead))
      read += next.bytesRead
    }
    const identity = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.equal(read, before.size)
    assert.deepEqual(identity(await handle.stat()), identity(before))
    assert.deepEqual(identity(await fs.stat(file)), identity(before))
    return { bytes: read, sha256: digest.digest('hex') }
  } finally {
    await handle.close()
  }
}
async function names(directory: string) {
  const files: string[] = [],
    todo = ['']
  for (let i = 0; i < todo.length; i++)
    for (const entry of await fs.readdir(path.join(directory, todo[i]!), { withFileTypes: true })) {
      const name = todo[i] ? todo[i] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) todo.push(name)
      else {
        assert.equal(entry.isFile(), true)
        files.push(name)
      }
      assert.equal(files.length + todo.length < 40000, true)
    }
  return files.sort()
}
async function originalCensus() {
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  assert.deepEqual(await names(originalData), report.files.map((r: any) => r.path).sort())
  for (const row of report.files)
    assert.deepEqual(await pin(path.join(originalData, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of report.protectedPublicSaves)
    assert.deepEqual(await pin(path.join(root, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
}
// SPDX-License-Identifier: GPL-3.0-or-later
// Test-only integration fragment. Requires Native's actual AuthorityServer
// Source harness and existing owned SCR. It creates no owner or grant.

// Add these existing defining-owner exports to the harness bundle.
const queueWitnessBundleExports =
  "export {requestAuthorityOriginalNpcPickupShared,requestAuthorityOriginalNpcMoveNearShared,inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell,readAuthorityOriginalNpcRunGoalSlot,readAuthorityOriginalNpcRunPrioritySlot,interruptAuthorityOriginalNpcRunQueue,stepAuthorityOriginalNpcRunSharedExternal} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'"

// Embed this normal server entry2 in the SAME owned script as Key entry0.
// point comes from the unchanged copied Human Base.location; choose its next
// finite coordinate, never mutate the actor or its Source bytes. No route
// scout or simulation advance is needed: this witness stops before eventdue.
function ownedRunEntry2(point: readonly [number, number]): string {
  assert.equal(
    point.every(n => Number.isSafeInteger(n) && n >= 0 && n < 0x7ffffffe),
    true,
  )
  const x = point[0] + 1,
    y = point[1]
  return '2(ctx:ServerScriptContext){ctx.game.runTo(ctx.attachee!,[' + x + ',' + y + ']);return flow.skipDefault()}'
}
function owners(api: any, server: any, id: string): any {
  const root = api.readAuthorityOriginalNpcScriptMovementRoot(server),
    row = api.resolveAuthorityOriginalNpcScriptMovementOwners(server, root, id)
  assert.ok(row)
  return row
}
function commit(server: any, body: (draft: any) => void): void {
  const tx = server.scripts.engine.prepareDraft(body, { scriptId: 'engine:owned-equipment-queue-witness', line: 0 })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
  assert.equal(server.worldFault, null)
  assert.equal(server.scripts.fault, null)
  assert.equal(server.scripts.engine.failure, null)
}
function requestOwnedRun(api: any, server: any, human: string, scriptId: string): void {
  const tx = server.scripts.engine.prepare({
    scriptId,
    entryLine: 2,
    triggererId: '0',
    playerId: '0',
    attacheeId: human,
  })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
  const state = api.inspectAuthorityOriginalNpcRunQueue(owners(api, server, human).queue).state
  assert.equal(state.active, true)
  assert.equal(state.flags & 3, 1)
  assert.equal(state.process, null)
  assert.equal(state.frames.length, 1)
  assert.equal(state.frames[0].goal, 0x37)
  assert.equal(state.frames[0].opaque7, 3)
}
function queueImage(api: any, server: any, human: string): any {
  const row = owners(api, server, human),
    world = server.sourceSpellWorld,
    slot = api.readAuthorityOriginalNpcRunGoalSlot(row.queue, world, null),
    group = world.npcMovementCheckpointSnapshot()
  assert.ok(slot.commonCell)
  // Before the first actual route leaf, no search has initialized the budget.
  // This makes an exact complete image comparison honest without age masking.
  assert.deepEqual(group.budget, { ageMs: null, count: 0, elapsed: 0 })
  return {
    queue: api.inspectAuthorityOriginalNpcRunQueue(row.queue),
    pump: api.readAuthorityOriginalNpcRunPumpCell(row.queue),
    core: world.animationSchedulerSnapshot(),
    budget: group.budget,
    externalOrder: group.externalOrder,
    key: slot.commonCell.key,
    slot: slot.commonCell.slot,
    generation: slot.commonCell.generation,
    serial: slot.commonCell.allocationSerial,
    scriptClock: server.scripts.clockMs,
    rng: server.scripts.engine.snapshot().rng,
  }
}
function assertActiveEquipmentFlagOnly(before: any, after: any): void {
  const flags = before.queue.state.flags | 0x80
  assert.equal(before.queue.state.flags & 3, 1)
  assert.equal(after.queue.state.flags, flags)
  assert.deepEqual(after.queue, { ...before.queue, state: { ...before.queue.state, flags } })
  assert.deepEqual(after.core, before.core)
  assert.deepEqual(after.pump, before.pump)
  assert.deepEqual(after.budget, before.budget)
  assert.deepEqual(after.externalOrder, before.externalOrder)
  assert.equal(after.key === before.key, true)
  assert.deepEqual(
    [after.slot, after.generation, after.serial, after.scriptClock, after.rng],
    [before.slot, before.generation, before.serial, before.scriptClock, before.rng],
  )
}
// Call after requestOwnedRun and BEFORE the harness's existing late equipment
// fault. This is the real external interrupt operation, never edited flags.
function markActualRun(api: any, server: any, human: string): any {
  const before = queueImage(api, server, human),
    row = owners(api, server, human),
    clock = before.core.clockNative
  commit(server, draft => api.interruptAuthorityOriginalNpcRunQueue(row.queue, clock, draft))
  const after = queueImage(api, server, human)
  assert.equal(after.queue.state.active, true)
  assert.equal(after.queue.state.flags, before.queue.state.flags | 2)
  assert.equal(after.queue.state.process.origin, 'external')
  assert.equal(after.queue.state.process.phase, 'cancel-events')
  assert.deepEqual(after.core, before.core)
  assert.deepEqual(after.pump, before.pump)
  assert.deepEqual(after.budget, before.budget)
  assert.equal(after.key === before.key, true)
  assert.deepEqual(after.externalOrder, [human])
  return after
}
// Invoke inside the EXISTING injected late apply fault, after real World
// apply has worn8152 and cleared Social66->2. args[0] of the genuine host
// prepareFinalizedWorld is the actual now-sealed/applied Script draft. Ordinary
// inspect/pump calls are intentionally forbidden while that receipt is held.
function assertMarkedEquipmentInstalled(api: any, server: any, human: string, draft: any, before: any): void {
  const row = owners(api, server, human),
    value = api.readAuthorityOriginalNpcRunPrioritySlot(row.queue, server.sourceSpellWorld, draft, 'applied')
  assert.equal(value.actor === row.options.actor, true)
  assert.equal(value.active, true)
  assert.equal(value.flags, before.queue.state.flags)
  assert.equal(value.rootGoal, 0x37)
  assert.equal(value.depth, 0)
  assert.equal(value.cell.key === before.key, true)
}
// Cleanup uses the authentic retained external process, one genuine boundary
// per fresh Script draft. It never advances clock, edits a DTO/Core/private
// state, changes a timeout, drives a route, or opens a socket.
function clearActualRun(api: any, server: any, human: string): void {
  const row = owners(api, server, human),
    world = server.sourceSpellWorld,
    beforeClock = world.animationSchedulerSnapshot().clockNative,
    beforeScript = server.scripts.clockMs
  let state = api.inspectAuthorityOriginalNpcRunQueue(row.queue).state
  if (state.active && (state.flags & 2) === 0)
    commit(server, draft => api.interruptAuthorityOriginalNpcRunQueue(row.queue, beforeClock, draft))
  let completed = false
  for (let boundary = 0; boundary < 32; boundary++) {
    state = api.inspectAuthorityOriginalNpcRunQueue(row.queue).state
    if (!state.active && state.process === null) {
      completed = true
      break
    }
    assert.equal(state.process?.origin, 'external')
    commit(server, draft => {
      const result = api.stepAuthorityOriginalNpcRunSharedExternal(row.queue, draft)
      assert.equal(result.status === 'continued' || result.status === 'ended', true)
    })
  }
  assert.equal(completed, true, 'bounded genuine external cleanup must finish before checkpoint probes')
  const core = world.animationSchedulerSnapshot()
  assert.equal(core.clockNative, beforeClock)
  assert.equal(server.scripts.clockMs, beforeScript)
  assert.equal(core.inFlight, null)
  assert.equal(
    core.cells.some((cell: any) => cell.subject === human),
    false,
  )
  assert.deepEqual(world.npcMovementCheckpointSnapshot().externalOrder, [])
}

before(async () => {
  assert.equal(
    !continuousNormalFrameSelected ||
      (selected &&
        !candidateHostSelected &&
        !normalProducedRegisteredFrameSelected &&
        !normalFrameSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !registrationTraceSelected &&
        !firstPopulationReadSelected &&
        !secondPopulationBoundarySelected &&
        !commonBeforeBoundarySelected &&
        !commonAfterBoundarySelected &&
        !preflightAfterBoundarySelected &&
        !lateUndoOnlySelected),
    true,
    'continuous normal Server pickup requires exclusive production Host and untraced selection',
  )
  assert.equal(
    !normalProducedRegisteredFrameSelected ||
      (selected &&
        !candidateHostSelected &&
        !normalFrameSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !registrationTraceSelected &&
        !firstPopulationReadSelected &&
        !secondPopulationBoundarySelected &&
        !commonBeforeBoundarySelected &&
        !commonAfterBoundarySelected &&
        !preflightAfterBoundarySelected &&
        !lateUndoOnlySelected),
    true,
    'normal produced registration requires the installed Host and exclusive untraced normal-driver selection',
  )
  assert.equal(
    !registrationTraceSelected ||
      (selected &&
        ((candidateHostSelected && registeredFrameSelected) ||
          (directRegisteredFrameSelected &&
            !candidateHostSelected &&
            !registeredFrameSelected &&
            !normalFrameSelected) ||
          (firstPopulationReadSelected &&
            !candidateHostSelected &&
            !registeredFrameSelected &&
            !directRegisteredFrameSelected &&
            !normalFrameSelected) ||
          (secondPopulationBoundarySelected &&
            !candidateHostSelected &&
            !registeredFrameSelected &&
            !directRegisteredFrameSelected &&
            !normalFrameSelected &&
            !firstPopulationReadSelected) ||
          (commonBeforeBoundarySelected &&
            !candidateHostSelected &&
            !registeredFrameSelected &&
            !directRegisteredFrameSelected &&
            !normalFrameSelected &&
            !firstPopulationReadSelected &&
            !secondPopulationBoundarySelected) ||
          (commonAfterBoundarySelected &&
            !candidateHostSelected &&
            !registeredFrameSelected &&
            !directRegisteredFrameSelected &&
            !normalFrameSelected &&
            !firstPopulationReadSelected &&
            !secondPopulationBoundarySelected &&
            !commonBeforeBoundarySelected) ||
          (preflightAfterBoundarySelected &&
            !candidateHostSelected &&
            !registeredFrameSelected &&
            !directRegisteredFrameSelected &&
            !normalFrameSelected &&
            !firstPopulationReadSelected &&
            !secondPopulationBoundarySelected &&
            !commonBeforeBoundarySelected &&
            !commonAfterBoundarySelected) ||
          (lateUndoOnlySelected &&
            !candidateHostSelected &&
            !registeredFrameSelected &&
            !directRegisteredFrameSelected &&
            !normalFrameSelected &&
            !firstPopulationReadSelected &&
            !secondPopulationBoundarySelected &&
            !commonBeforeBoundarySelected &&
            !commonAfterBoundarySelected &&
            !preflightAfterBoundarySelected))),
    true,
    'registration trace requires an explicit original Source diagnostic selection',
  )
  assert.equal(
    !lateUndoOnlySelected ||
      (selected &&
        registrationTraceSelected &&
        !candidateHostSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !normalFrameSelected &&
        !firstPopulationReadSelected &&
        !secondPopulationBoundarySelected &&
        !commonBeforeBoundarySelected &&
        !commonAfterBoundarySelected &&
        !preflightAfterBoundarySelected),
    true,
    'late undo only requires exclusive direct constructor and trace selection',
  )
  assert.equal(
    !preflightAfterBoundarySelected ||
      (selected &&
        registrationTraceSelected &&
        !candidateHostSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !normalFrameSelected &&
        !firstPopulationReadSelected &&
        !secondPopulationBoundarySelected &&
        !commonBeforeBoundarySelected &&
        !commonAfterBoundarySelected),
    true,
    'preflight-after diagnostic requires exclusive direct constructor and trace selection',
  )
  assert.equal(
    !commonAfterBoundarySelected ||
      (selected &&
        registrationTraceSelected &&
        !candidateHostSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !normalFrameSelected &&
        !firstPopulationReadSelected &&
        !secondPopulationBoundarySelected &&
        !commonBeforeBoundarySelected),
    true,
    'common-after diagnostic requires exclusive direct constructor and trace selection',
  )
  assert.equal(
    !commonBeforeBoundarySelected ||
      (selected &&
        registrationTraceSelected &&
        !candidateHostSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !normalFrameSelected &&
        !firstPopulationReadSelected &&
        !secondPopulationBoundarySelected),
    true,
    'common-before diagnostic requires exclusive direct constructor and trace selection',
  )
  assert.equal(
    !secondPopulationBoundarySelected ||
      (selected &&
        registrationTraceSelected &&
        !candidateHostSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !normalFrameSelected &&
        !firstPopulationReadSelected),
    true,
    'second population diagnostic requires exclusive direct constructor and trace selection',
  )
  assert.equal(
    !firstPopulationReadSelected ||
      (selected &&
        registrationTraceSelected &&
        !candidateHostSelected &&
        !registeredFrameSelected &&
        !directRegisteredFrameSelected &&
        !normalFrameSelected),
    true,
    'first population diagnostic requires its exclusive direct constructor and trace selection',
  )
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_EQUIPMENT === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  report = JSON.parse(await fs.readFile(path.join(stage, 'staging-report.json'), 'utf8'))
  assert.deepEqual(
    [
      report.format,
      report.version,
      report.completed,
      report.files.length,
      report.actors.length,
      report.protectedPublicSaves.length,
    ],
    ['openarcanum-source-npc-roster-staging', 1, true, 27415, 3, 8],
  )
  api = await (async () => {
    const { build } = await import('esbuild'),
      candidateFile = path.join(
        root,
        'local-tmp/scratch/npc-autonomous-host-source-identity-ground-attempt1/candidate/@openarcanum/agate/src/server/authority/AuthorityOriginalNpcAgendaHost.ts',
      )
    const candidateContents = candidateHostSelected ? await fs.readFile(candidateFile, 'utf8') : null
    if (normalProducedRegisteredFrameSelected || continuousNormalFrameSelected)
      assert.deepEqual(
        await pin(
          path.join(root, '@openarcanum/agate/src/server/authority/AuthorityOriginalNpcAgendaHost.ts'),
          128 * 1024,
        ),
        { bytes: 51185, sha256: '6c1033258bd02cef90756250361d8a8224c3519e457e1d45bb9ebb9155fbbc0a' },
        'normal producer resolves the exact approved installed Host without a candidate hook',
      )
    if (candidateContents !== null)
      assert.deepEqual(
        { bytes: Buffer.byteLength(candidateContents), sha256: hash(candidateContents) },
        { bytes: 51176, sha256: '42d1e1eaeff159f9f4330d5ffdea5242bc339ad9771c27ede00dd2642195f6f9' },
        'only the frozen uninstalled Host candidate is tested',
      )
    const registrationTracePlugins: any[] = []
    if (registrationTraceSelected) {
      const traceFile = path.join(
        root,
        lateUndoOnlySelected
          ? 'local-tmp/scratch/npc-second-registration-population-read-diagnostic-attempt1/successor8-late-undo-only/registration-phase-trace-plugin.mjs'
          : preflightAfterBoundarySelected
            ? 'local-tmp/scratch/npc-second-registration-population-read-diagnostic-attempt1/successor7-preflight-after/registration-phase-trace-plugin.mjs'
            : commonAfterBoundarySelected
              ? 'local-tmp/scratch/npc-second-registration-population-read-diagnostic-attempt1/successor6-common-after/registration-phase-trace-plugin.mjs'
              : commonBeforeBoundarySelected
                ? 'local-tmp/scratch/npc-second-registration-population-read-diagnostic-attempt1/successor5-common-before/registration-phase-trace-plugin.mjs'
                : secondPopulationBoundarySelected
                  ? 'local-tmp/scratch/npc-second-registration-population-read-diagnostic-attempt1/successor4-receipt-capture/registration-phase-trace-plugin.mjs'
                  : firstPopulationReadSelected
                    ? 'local-tmp/scratch/npc-first-registration-population-read-diagnostic-attempt2-native-copy/registration-phase-trace-plugin.mjs'
                    : 'local-tmp/scratch/npc-registration-phase-trace-candidate-attempt7-native-universe/successor2-native-context-guard/registration-phase-trace-plugin.mjs',
      )
      assert.deepEqual(
        await pin(traceFile, 128 * 1024),
        lateUndoOnlySelected
          ? { bytes: 3654, sha256: '8cababad4a0096075d7e7cec40fb5b17a3329fc192cc9dfed417d0d54d657494' }
          : preflightAfterBoundarySelected
            ? { bytes: 3654, sha256: '18d77f5b21623ab9f022efe09703bf773484c526a86e00c2929d930252bb8671' }
            : commonAfterBoundarySelected
              ? { bytes: 3573, sha256: 'c9ddf40e397f90e6d7d8a48e12edcabb1c9b0af358a678fbc40daaf77db0c9b2' }
              : commonBeforeBoundarySelected
                ? { bytes: 3510, sha256: 'ee8e4cab7c9d17a9f7664bc2f3cc92f4498d39900de2df16e43591556f433749' }
                : secondPopulationBoundarySelected
                  ? { bytes: 3445, sha256: 'a504680f59d11ae71991ba3a6360d33b99b7ef46bf91237ad3a98344eaab3fa1' }
                  : firstPopulationReadSelected
                    ? { bytes: 3362, sha256: '2c3f710e7d851392fd13273a411ad0166c6bf316f6982adc57081b0d9216900f' }
                    : { bytes: 3376, sha256: '531f4e93d6bb6dc750d6c491aef81e4d81444ea1cda38aaad73bfe20661c7388' },
        'only the frozen owned diagnostic overlay is loaded',
      )
      const { pathToFileURL } = await import('node:url'),
        trace = await import(pathToFileURL(traceFile).href)
      registrationTracePlugins.push(trace.createRegistrationPhaseTracePlugin({ root }))
    }
    const built = await build({
      plugins: [
        ...registrationTracePlugins,
        ...(candidateContents === null
          ? []
          : [
              {
                name: 'owned-frozen-source-pickup-host-candidate',
                setup(build) {
                  build.onLoad({ filter: /AuthorityOriginalNpcAgendaHost\.ts$/ }, args => {
                    assert.equal(
                      args.path,
                      path.join(root, '@openarcanum/agate/src/server/authority/AuthorityOriginalNpcAgendaHost.ts'),
                    )
                    return { contents: candidateContents, loader: 'ts' }
                  })
                },
              },
            ]),
      ],
      stdin: {
        contents: [
          queueWitnessBundleExports,
          "export {decodeOriginalGeneratorData,originalGeneratorGate} from './@openarcanum/agate/src/server/authority/OriginalGenerator'",
          "export {snapshotAuthorityOriginalNpcAgendaServer as snapshotAuthorityOriginalNpcAgenda,prepareAuthorityOriginalNpcAgendaServerDueCallback as prepareAuthorityOriginalNpcAgendaDueCallback} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {requestAuthorityOriginalNpcPickup,stageAuthorityOriginalAnimationClock,stepAuthorityOriginalAnimationEvent,drainAuthorityOriginalAnimationScheduler} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'",
          "export {readAuthorityOriginalNpcPickupRouteOperand,readAuthorityOriginalNpcPickupRouteCollisionFlags,reviewAuthorityOriginalNpcPickupRouteSupplier} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
          "export {createAuthorityServer,PROTOCOL_VERSION,readAuthorityOriginalNpcScriptMovementRoot,resolveAuthorityOriginalNpcScriptMovementOwners,stageAuthorityOriginalNpcEquipment} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {readAuthorityOriginalNpcMotionInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotionInputs'",
          "export {removeInventoryNativeEquipment} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
          "export {prepareAuthorityWorldCommit} from './@openarcanum/agate/src/server/authority/AuthorityWorldCommit'",
          "export {readAuthorityResourceRevision} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
          "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
          "import Social from './@openarcanum/agate/src/server/authority/OriginalConversationState'; const checkWield=Social.prototype.stageNpcCheckWield,apply=Reflect.apply; export function reassertCheckWield(social:any,id:string,draft:any){apply(checkWield,social,[id,draft])}",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
    const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
    compiled.filename = __filename + '.bundle.cjs'
    compiled.paths = Module._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, compiled.filename)
    return compiled.exports
  })()
  collect('after-bundle-helper-return')
})
test('actual Source8152 equipment changes dense inventory and flags with late undo, nativeKey gameplay and retained/fresh SaveLoad', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-equipment-')),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    savedCopy = path.join(directory, 'equipped.json'),
    errors: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null,
    phase = 'census',
    phases = 0,
    commands = 0,
    disconnects = 0,
    teardowns = 0
  const started = performance.now(),
    mark = (value: string) => {
      phase = value
      t.diagnostic('Source equipment ' + value)
      if (++phases <= 40)
        console.info(
          'NPC_EQUIPMENT_PHASE ' +
            JSON.stringify({
              phase,
              elapsedMs: Math.round(performance.now() - started),
              memory: process.memoryUsage(),
            }),
        )
    }
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(v => (v instanceof Error ? v.message : typeof v === 'string' ? v : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  const failureRows = (failure: unknown) => {
      const rows: { depth: number; relation: string; message: string; code: string; stack: string }[] = [],
        seen = new Set<object>(),
        native = require('node:util').types as typeof import('node:util').types
      const visit = (value: unknown, depth: number, relation: string) => {
        if (
          depth > 4 ||
          rows.length >= 24 ||
          !value ||
          typeof value !== 'object' ||
          native.isProxy(value) ||
          seen.has(value)
        )
          return
        seen.add(value)
        const data = (key: PropertyKey) => {
            const d = Object.getOwnPropertyDescriptor(value, key)
            return d && Object.hasOwn(d, 'value') ? d.value : undefined
          },
          text = (key: PropertyKey, maximum: number) => {
            const v = data(key)
            return typeof v === 'string' ? v.slice(0, maximum) : ''
          }
        rows.push({
          depth,
          relation,
          message: text('message', 1024),
          code: text('code', 128),
          stack: text('stack', 2048),
        })
        visit(data('cause'), depth + 1, 'cause')
        const nested = data('errors')
        if (Array.isArray(nested) && !native.isProxy(nested)) {
          const length = Object.getOwnPropertyDescriptor(nested, 'length')?.value
          if (Number.isSafeInteger(length) && length >= 0)
            for (let i = 0; i < Math.min(length, 8) && rows.length < 24; i++) {
              const d = Object.getOwnPropertyDescriptor(nested, String(i))
              if (d && Object.hasOwn(d, 'value')) visit(d.value, depth + 1, 'errors[' + i + ']')
            }
        }
      }
      visit(failure, 0, 'root')
      return rows
    },
    healthy = () => {
      if (
        server.worldFault !== null ||
        server.scripts.fault !== null ||
        server.scripts.engine.failure !== null ||
        errors.length
      )
        try {
          const failure = server.checkpointFailure,
            checkpoint: string[] = []
          if (Array.isArray(failure))
            for (let i = 0; i < Math.min(failure.length, 4); i++) {
              const d = Object.getOwnPropertyDescriptor(failure, String(i))
              if (d && Object.hasOwn(d, 'value') && typeof d.value === 'string') checkpoint.push(d.value.slice(0, 1024))
            }
          console.info(
            'NPC_EQUIPMENT_FAILURE ' +
              JSON.stringify({
                phase,
                checkpoint,
                world: failureRows(server.worldFault),
                script: failureRows(server.scripts.fault),
                engine: failureRows(server.scripts.engine.failure),
                console: errors.slice(0, 8),
              }),
          )
        } catch {}
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
      assert.deepEqual(errors, [])
    },
    owners = (id = HUMAN) => {
      const r = api.readAuthorityOriginalNpcScriptMovementRoot(server),
        o = api.resolveAuthorityOriginalNpcScriptMovementOwners(server, r, id)
      assert.ok(o)
      return o
    },
    inventory = () => {
      const rows = server.ownership.checkpointStates().owners.filter((row: any) => row.id === HUMAN)
      assert.equal(rows.length, 1)
      return rows[0].items.map((entry: any) => {
        const record = server.ownership.items.get(entry.id)
        assert.ok(record)
        return {
          id: entry.id,
          slot: entry.slot,
          prototype: record.entity.base.prototype,
          location: record.entity.item.invLocation,
          parent: record.entity.item.parent,
        }
      })
    },
    flags = () => server.originalSocial.readFlags(HUMAN).npcFlags,
    state = () => ({
      inventory: inventory(),
      flags: flags(),
      projectedFlags: [...owners().options.actor.npc.flags],
      encumbrance: api.readAuthorityOriginalNpcMotionInputs(owners().options.inputs, owners().options.actor)
        .encumbrance,
    }),
    image = () => {
      const group = json(server.sourceSpellWorld.npcMovementCheckpointSnapshot())
      group.budget.ageMs = group.budget.ageMs === null ? null : 'initialized'
      return {
        state: state(),
        ownership: hash(JSON.stringify(server.ownership.checkpointStates())),
        social: hash(JSON.stringify(server.originalSocial.snapshot())),
        resources: hash(JSON.stringify(server.resources.snapshot())),
        core: hash(JSON.stringify(server.sourceSpellWorld.animationSchedulerSnapshot())),
        group: hash(JSON.stringify(group)),
        rng: server.scripts.engine.snapshot().rng,
        clock: server.scripts.clockMs,
      }
    },
    commit = (tx: any) => {
      tx.commit()
      tx.flushEffects()
      assert.deepEqual(tx.publicationErrors, [])
      healthy()
    },
    stage = () => {
      let result = false
      commit(
        server.scripts.engine.prepareDraft((draft: any) => {
          result = api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft)
        }),
      )
      assert.equal(result, true)
    },
    drift = () => {
      commit(
        server.scripts.engine.prepareDraft((draft: any) => api.reassertCheckWield(server.originalSocial, HUMAN, draft)),
      )
      assert.equal(flags(), 66)
      assert.equal(owners().options.actor.npc.flags.has('CheckWield'), true)
    },
    faultIncludes = (error: unknown, wanted: Error) => {
      let nodes = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++nodes > 24 || depth > 5) return false
        if (value === wanted) return true
        if (value instanceof AggregateError) return value.errors.some((entry: unknown) => visit(entry, depth + 1))
        if (value instanceof Error) {
          const d = Object.getOwnPropertyDescriptor(value, 'cause')
          return !!d && Object.hasOwn(d, 'value') && visit(d.value, depth + 1)
        }
        return false
      }
      return visit(error, 0)
    }
  const stop = async () => {
    const didStop = await (async () => {
      for (const s of sockets.splice(0)) {
        s.removeAllListeners()
        s.disconnect()
      }
      if (!server) return false
      await server.stop()
      assert.equal(server.timer, null)
      assert.equal(server.httpServer?.listening ?? false, false)
      assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      server = null
      return true
    })()
    if (!didStop) return
    collect('after-server-stop-before-job-boundary')
    await new Promise<void>(resolve => setImmediate(resolve))
    collect('after-server-stop-after-job-boundary')
    if (++teardowns === 2) {
      const heapUsed = process.memoryUsage().heapUsed,
        threshold = 128 * 1024 * 1024
      if (heapUsed > threshold) {
        console.info(
          'NPC_EQUIPMENT_FIXTURE_RETAINED_HEAP ' +
            JSON.stringify({ phase, teardowns, heapUsed, threshold, nextBootAborted: true }),
        )
        throw Object.assign(
          new Error('Stopped Source fixture retains too much heap for another boot under the unchanged cap'),
          { code: 'SOURCE_FIXTURE_RETAINED_HEAP' },
        )
      }
    }
  }
  t.after(async () => {
    t.diagnostic('Source equipment last phase ' + phase)
    try {
      await stop()
      await originalCensus()
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  mark('original-census-and-private-copy')
  await originalCensus()
  collect('after-original-census')
  await fs.cp(originalData, dataPath, {
    recursive: true,
    errorOnExist: true,
    force: false,
    mode: constants.COPYFILE_FICLONE,
  })
  const mapFile = MAP + '/Map.json',
    map = JSON.parse(await fs.readFile(path.join(dataPath, mapFile), 'utf8'))
  assert.deepEqual(map.startLocation, [84163, 90219])
  map.startLocation = [84186, 90107]
  await fs.writeFile(path.join(dataPath, mapFile), JSON.stringify(map, null, 2) + '\n')
  const keyPath = MAP + '/Sector/1315/1407/Key/A1EECF78-09B5-11D4-8F1D-00E02920220C.json',
    keySource = JSON.parse(await fs.readFile(path.join(dataPath, keyPath), 'utf8'))
  assert.deepEqual([keySource.Base.prototype, keySource.Base.nameIndex, keySource.Item.parent], [12080, 4402, HUMAN])
  const humanSource = JSON.parse(await fs.readFile(path.join(dataPath, HUMAN), 'utf8')),
    runEntry = ownedRunEntry2(humanSource.Base.location)
  const source = `import {defineScript,flow,type ServerScriptContext} from '@openarcanum/script-api'
export default defineScript({apiVersion:1,id:'${SCRIPT}',name:'Owned actual Key transfer after ordinary equipment',realm:'server',entryPoints:{0(ctx:ServerScriptContext){ctx.game.transferItemNamed(4402,ctx.attachee!,ctx.playerObject!);return flow.skipDefault()},1(ctx:ServerScriptContext){ctx.game.changeScript(ctx.attachee!,19,'${SCRIPT}');return flow.skipDefault()},${runEntry}}})\n`,
    compiled = (await (await import('esbuild')).transform(source, { loader: 'ts', format: 'cjs', target: 'node24' }))
      .code,
    manifestPath = path.join(dataPath, MANIFEST),
    manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')),
    retail = JSON.stringify(manifest.scripts)
  assert.equal(manifest.scripts.length, 2399)
  for (const [file, value] of [
    [SOURCE, source],
    [COMPILED, compiled],
  ])
    await fs.writeFile(path.join(dataPath, 'scripts/arcanum', file!), value!, { flag: 'wx' })
  manifest.scripts.push({
    id: SCRIPT,
    realm: 'server',
    source: SOURCE,
    compiled: COMPILED,
    sourceSha256: hash(source),
    sha256: hash(compiled),
  })
  await fs.writeFile(manifestPath, JSON.stringify(manifest) + '\n')
  assert.equal(JSON.stringify(manifest.scripts.slice(0, -1)), retail)
  const extra = ['scripts/arcanum/' + SOURCE, 'scripts/arcanum/' + COMPILED]
  assert.deepEqual(
    await names(dataPath),
    report.files
      .map((r: any) => r.path)
      .concat(extra)
      .sort(),
  )
  for (const r of report.files)
    if (r.path !== mapFile && r.path !== MANIFEST)
      assert.deepEqual(await pin(path.join(dataPath, r.path)), { bytes: r.bytes, sha256: r.sha256 }, r.path)
  collect('after-private-census-before-boot')
  const boot = async () => {
      server = api.createAuthorityServer({
        dataPath,
        mapId: MAP,
        tickMs: 1000,
        checkpointPath,
        scriptManifestPath: manifestPath,
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        npcMotion: { profile: 'source-critter-motion-v1' },
        npcRun: { profile: 'source-critter-scripted-movement-v1' },
      })
      const connection = await server.start()
      clearInterval(server.timer)
      server.timer = null
      healthy()
      return connection
    },
    connect = async (connection: any) => {
      const socket = io(connection.url, {
        auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
        autoConnect: false,
        reconnection: false,
        forceNew: true,
        transports: ['websocket'],
        timeout: 5000,
      })
      sockets.push(socket)
      const socketState = () => {
        const engine = socket.io.engine,
          descriptor = engine && Object.getOwnPropertyDescriptor(engine, '_pingTimeoutTime'),
          deadline = descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
        return {
          connected: socket.connected,
          active: socket.active,
          readyState: engine?.readyState ?? null,
          pingRemainingMs: typeof deadline === 'number' ? deadline - Date.now() : null,
        }
      }
      socket.on('disconnect', (reason: string) => {
        if (++disconnects <= 8)
          console.info(
            'NPC_EQUIPMENT_SOCKET_DISCONNECT ' +
              JSON.stringify({ phase, reason: reason.slice(0, 128), ...socketState() }),
          )
      })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      let id = joined.nextCommandId ?? 1
      return {
        state: socketState,
        command: async (type: string) => {
          if (commands < 40)
            console.info('NPC_EQUIPMENT_SOCKET_BEFORE_COMMAND ' + JSON.stringify({ phase, type, ...socketState() }))
          const began = performance.now(),
            snapshot = server.getSnapshot(),
            ack = await socket.timeout(20000).emitWithAck('authority:command', {
              version: api.PROTOCOL_VERSION,
              id: id++,
              actorId: '0',
              type,
              ...(snapshot.travel ? { mapEpoch: snapshot.mapEpoch } : {}),
            })
          if (++commands <= 40)
            console.info(
              'NPC_EQUIPMENT_COMMAND ' +
                JSON.stringify({
                  phase,
                  type,
                  ok: ack.ok === true,
                  code: ack.code ?? null,
                  durationMs: Math.round(performance.now() - began),
                }),
            )
          healthy()
          return ack
        },
      }
    },
    command = async (lane: any, type: string) => {
      const ack = await lane.command(type)
      if (!ack.ok)
        t.diagnostic(
          JSON.stringify({ phase, type, code: ack.code, message: ack.message, failure: server.checkpointFailure }),
        )
      assert.equal(ack.ok, true, ack.message)
      return ack
    }
  mark('actual-three-source-factories')
  let connection = await boot()
  assert.equal(server.sourceSpellWorld.npcMovementCheckpointSnapshot().actors.length, 3)
  assert.deepEqual(
    inventory().map((row: any) => [row.prototype, row.slot, row.location]),
    [
      [8090, 0, 1006],
      [8152, 1, 0],
      [12080, 2, 1],
    ],
  )
  assert.equal(flags(), 66)
  mark('actual-marked-run-equipment-notification-noop')
  ;(() => {
    requestOwnedRun(api, server, HUMAN, SCRIPT)
    const marked = markActualRun(api, server, HUMAN)
    mark('actual-late-equipment-apply-undo')
    ;(() => {
      const before = image(),
        registry = server.world.entityManager.entities,
        revision = api.readAuthorityResourceRevision(server.resources),
        host = server.scripts.engine.host,
        descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
        original = host.prepareFinalizedWorld,
        fault = new Error('owned actual Source equipment late apply fault')
      let faults = 0
      Object.defineProperty(host, 'prepareFinalizedWorld', {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          const real = Reflect.apply(original, this, args) as {
            preflightApply(): void
            apply(): void
            preflightRollback(): void
            rollback(): void
            publish(): void
            discard(): void
          } | null
          assert.ok(real, 'actual equipment must join genuine World finalizer')
          return {
            rollbackBarrier: true,
            preflightApply() {
              real.preflightApply()
            },
            apply() {
              real.apply()
              faults++
              assert.deepEqual(
                inventory().map((row: any) => [row.prototype, row.slot, row.location]),
                [
                  [8090, 0, 1006],
                  [12080, 1, 1],
                  [8152, 2, 1001],
                ],
              )
              assert.equal(flags(), 2)
              assertMarkedEquipmentInstalled(api, server, HUMAN, args[0], marked)
              throw fault
            },
            preflightRollback() {
              real.preflightRollback()
            },
            rollback() {
              real.rollback()
            },
            publish() {
              real.publish()
            },
            discard() {
              real.discard()
            },
          }
        },
      })
      try {
        const tx = server.scripts.engine.prepareDraft((draft: any) =>
          assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true),
        )
        assert.throws(
          () => tx.commit(),
          (error: unknown) => faultIncludes(error, fault),
        )
      } finally {
        if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
        else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
      }
      assert.equal(faults, 1)
      healthy()
      assert.deepEqual(image(), before)
      assert.equal(server.world.entityManager.entities === registry, true)
      const beforeRevision = revision.split('/').map(Number),
        afterRevision = api.readAuthorityResourceRevision(server.resources).split('/').map(Number)
      assert.deepEqual(
        afterRevision,
        [beforeRevision[0], beforeRevision[1] + 2, beforeRevision[2], beforeRevision[3]],
        'actual Resource apply/undo preserves epoch/clock/sequence and advances revision twice',
      )
    })()
    assert.deepEqual(
      queueImage(api, server, HUMAN),
      marked,
      'real marked Queue and common Core rewind exactly after late equipment fault',
    )
    clearActualRun(api, server, HUMAN)
    requestOwnedRun(api, server, HUMAN, SCRIPT)
    const activeBefore = queueImage(api, server, HUMAN)
    mark('actual-nine-slot-wear-and-active-run-flag80')
    stage()
    assert.deepEqual(
      inventory().map((row: any) => [row.prototype, row.slot, row.location]),
      [
        [8090, 0, 1006],
        [12080, 1, 1],
        [8152, 2, 1001],
      ],
    )
    assert.equal(flags(), 2)
    assert.deepEqual(state().projectedFlags, ['WaypointsDay'])
    assertActiveEquipmentFlagOnly(activeBefore, queueImage(api, server, HUMAN))
    clearActualRun(api, server, HUMAN)
  })()
  mark('native-permission-boundaries')
  ;(() => {
    const before = image(),
      record = server.ownership.items.get(inventory().find((row: any) => row.prototype === 8152).id),
      item = record.entity,
      actor = owners().options.actor
    assert.equal(record.nativeItem === true, false, 'ordinary Source8152 never acquires general native item permission')
    assert.throws(
      () =>
        server.scripts.engine.prepareDraft((draft: any) =>
          api.removeInventoryNativeEquipment(server.ownership, server.itemTransactions, item, actor, draft),
        ),
      /Native equipment|unavailable|requires/i,
    )
    assert.throws(
      () =>
        server.scripts.engine.prepareDraft((draft: any) =>
          server.ownership.stageForcedRemoval(item.sourcePath, HUMAN, draft),
        ),
      /forced removal|unavailable/i,
    )
    assert.deepEqual(image(), before, 'old general/native Drop entry cannot mint a removal token for Source8152')
  })()
  mark('same-server-public-save')
  let lane = await connect(connection)
  await command(lane, 'pause')
  assert.equal(flags(), 2)
  await command(lane, 'save')
  await fs.copyFile(checkpointPath, savedCopy, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE)
  const savedPin = await pin(savedCopy, api.MAX_CHECKPOINT_BYTES),
    savedState = state(),
    savedAiPermission = server.scripts.canRunAi(HUMAN)
  {
    const saved = JSON.parse(await fs.readFile(savedCopy, 'utf8'))
    assert.equal(saved.version, 71)
    assert.equal(typeof saved.rulesVersion, 'string')
    assert.match(
      saved.rulesVersion,
      /npc-movement-registry-source-equipment-source-npc-recurring-agendas-native-npc-pickup-targets-original-apprentice-training-source-pc-resting-standalone-source-resources-source-pc-nonfatal-script-damage-active-native-npc-healing-checkpoints-authoritative-ammunition-defender-attack-payload-portal-frame-data-concurrent-tasks-use-object-move-near-source-npc-portal-approach-script-portal-toggle-item-use-request-source-locks-starting-clothing-native-placement-pc-corpse-expiry-v102$/,
    )
    assert.equal(saved.originalSocial.flags.find((row: any) => row.id === HUMAN).npcFlags, 2)
    assert.deepEqual(
      saved.ownership.owners.find((row: any) => row.id === HUMAN).items.map((row: any) => row.id),
      savedState.inventory.map((row: any) => row.id),
    )
  }
  mark('same-server-genuine-social-drift-and-load')
  drift()
  assert.equal(flags(), 66)
  await command(lane, 'load')
  assert.deepEqual(state(), savedState)
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
  mark('fresh-server-genuine-heartbeat-control-keeps-grid')
  await stop()
  connection = await boot()
  assert.deepEqual(
    inventory().map((row: any) => [row.prototype, row.slot, row.location]),
    [
      [8090, 0, 1006],
      [8152, 1, 0],
      [12080, 2, 1],
    ],
  )
  assert.equal(flags(), 66)
  ;(() => {
    commit(
      server.scripts.engine.prepare({
        scriptId: SCRIPT,
        entryLine: 1,
        triggererId: '0',
        playerId: '0',
        attacheeId: HUMAN,
      }),
    )
    assert.equal(
      server.scripts.canRunAi(HUMAN),
      false,
      'real owned Heartbeat attachment controls ordinary AI without changing Off',
    )
    assert.equal(owners().options.actor.scriptOff ?? owners().options.actor.base.flags.has('Off'), false)
  })()
  lane = await connect(connection)
  await command(lane, 'pause')
  assert.equal(server.scripts.canRunAi(HUMAN), false)
  assert.deepEqual(
    inventory().map((row: any) => [row.prototype, row.slot, row.location]),
    [
      [8090, 0, 1006],
      [8152, 1, 0],
      [12080, 2, 1],
    ],
  )
  drift()
  assert.equal(flags(), 66)
  mark('fresh-public-load-grid0-to-worn1001-and-flags2')
  await command(lane, 'load')
  assert.deepEqual(state(), savedState)
  assert.equal(server.scripts.canRunAi(HUMAN), savedAiPermission)
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
  mark('actual-fixed-key-transfer-reasserts-dirty')
  ;(() => {
    const tx = server.scripts.engine.prepare({
      scriptId: SCRIPT,
      entryLine: 0,
      triggererId: '0',
      playerId: '0',
      attacheeId: HUMAN,
    })
    commit(tx)
    assert.deepEqual(
      inventory().map((row: any) => [row.prototype, row.slot, row.location]),
      [
        [8090, 0, 1006],
        [8152, 1, 1001],
      ],
    )
    const key = server.ownership.items.get(keyPath)
    assert.ok(key)
    assert.equal(key.entity.item.parent, server.player.sourcePath)
    assert.equal(flags(), 66, 'actual Key removal reasserts native CheckWield')
    stage()
    assert.equal(flags(), 2)
    assert.deepEqual(
      inventory().map((row: any) => [row.prototype, row.slot, row.location]),
      [
        [8090, 0, 1006],
        [8152, 1, 1001],
      ],
    )
  })()
  mark('key-gameplay-save-and-fresh-load')
  console.info('NPC_EQUIPMENT_AFTER_KEY_SOCKET ' + JSON.stringify({ phase, ...lane.state() }))
  // Long in-process Script probes may exhaust the ordinary transport heartbeat.
  // Rejoin through the same public SDK before testing Save's unchanged ACK limit.
  for (const socket of sockets.splice(0)) {
    socket.removeAllListeners()
    socket.disconnect()
  }
  lane = await connect(connection)
  await command(lane, 'save')
  const afterKey = state()
  await fs.copyFile(checkpointPath, savedCopy)
  await stop()
  connection = await boot()
  lane = await connect(connection)
  await command(lane, 'pause')
  await command(lane, 'load')
  assert.deepEqual(state(), afterKey)
  assert.equal(server.ownership.items.get(keyPath).entity.item.parent, server.player.sourcePath)
  mark('completed')
  healthy()
})

// This exercises the genuine effect/insertion owners only. Distance selection,
// target LOCATION synchronization and goal15/8/61/16 remain separate producers.
test('actual Source ordinary Food enters the declared NPC through fresh native insertion, late undo and the following equipment sweep', {
  skip: !selected,
  timeout: 180000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-ordinary-insertion-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    itemId = MAP + '/Sector/1314/1409/Food/B33607C6-7B14-408E-9806-4190F12A35F4.json',
    stockId = MAP + '/Sector/1314/1409/Container/E31012F0-6F82-11D4-8F1D-00A0CC6511C6.json',
    invocation = { scriptId: 'engine:owned-source-npc-insertion', playerId: '0', attacheeId: itemId, triggererId: '0' }
  let server: any = null
  const healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
    },
    view = () => {
      const row = server.ownership.itemView(itemId)
      assert.ok(row)
      return row
    },
    roster = () => {
      const root = api.readAuthorityOriginalNpcScriptMovementRoot(server),
        row = api.resolveAuthorityOriginalNpcScriptMovementOwners(server, root, HUMAN)
      assert.ok(row)
      return row
    },
    entries = (id: string) =>
      server.ownership.inventoryOwnerView(id).entries.map((entry: any) => ({ id: entry.id, slot: entry.slot })),
    image = () => {
      const row = view()
      return {
        parent: row.parent,
        inventoryLocation: row.invLocation,
        projectedInventory: row.projectedInventory,
        location: [row.entity.base.location.x, row.entity.base.location.y],
        offset: [row.entity.base.offset.x, row.entity.base.offset.y],
        flags: [...row.entity.base.flags].sort(),
        human: entries(HUMAN),
        pc: entries('0'),
        stock: entries(stockId),
        npcFlags: server.originalSocial.readFlags(HUMAN).npcFlags,
      }
    },
    wield = () => roster().options.actor.npc.flags.has('CheckWield'),
    step = () => {
      let ran = false
      commit(server, draft => {
        ran = api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft)
      })
      assert.equal(ran, true)
      healthy()
    },
    includes = (error: unknown, wanted: unknown) => {
      let nodes = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++nodes > 24 || depth > 5) return false
        if (value === wanted) return true
        if (value instanceof AggregateError) return value.errors.some(child => visit(child, depth + 1))
        if (value instanceof Error) {
          const cause = Object.getOwnPropertyDescriptor(value, 'cause')
          return !!cause && Object.hasOwn(cause, 'value') && visit(cause.value, depth + 1)
        }
        return false
      }
      return visit(error, 0)
    }
  t.after(async () => {
    try {
      if (server) {
        await server.stop()
        assert.equal(server.timer, null)
        server = null
      }
      await originalCensus()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await originalCensus()
  server = api.createAuthorityServer({
    dataPath: originalData,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'source-critter-motion-v1' },
    npcRun: { profile: 'source-critter-scripted-movement-v1' },
  })
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  assert.equal(server.sourceSpellWorld.npcMovementCheckpointSnapshot().actors.length, 3)
  assert.deepEqual(
    [
      view().entity.base.type,
      view().entity.base.prototype,
      view().entity.item.weight,
      view().entity.item.magicWeightAdj,
      view().parent,
    ],
    ['Food', 10083, 1, 0, stockId],
  )
  assert.equal(
    server.ownership.isNativeItem(itemId),
    true,
    'actual original record retains its privately admitted native role',
  )
  step()
  assert.equal(wield(), false, 'complete the actual initial equipment sweep before observing insertion dirtiness')
  const originalNpc = entries(HUMAN),
    originalStock = entries(stockId),
    originalTier = api.readAuthorityOriginalNpcMotionInputs(roster().options.inputs, roster().options.actor).encumbrance
  let acquired: any
  commit(server, draft => {
    acquired = server.nativeItemTransfers.transfer(itemId, '0', draft, invocation)
  })
  assert.equal(acquired.ok, true)
  assert.equal(acquired.source, 'held')
  assert.equal(view().parent, server.player.sourcePath)
  assert.equal(
    entries(stockId).some((entry: any) => entry.id === itemId),
    false,
  )
  let dropped: any
  commit(server, draft => {
    dropped = server.nativeItemDrops.drop(itemId, server.player.sourcePath, draft, invocation)
  })
  assert.deepEqual(dropped, { ok: true, deferred: false })
  assert.equal(view().parent, null)
  assert.equal(view().projectedInventory, false)
  const droppedImage = image(),
    host = server.scripts.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
    original = host.prepareFinalizedWorld,
    fault = new Error('owned real NPC ordinary insertion late apply fault')
  let reached = 0
  Object.defineProperty(host, 'prepareFinalizedWorld', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const actual = Reflect.apply(original, this, args) as any
      assert.ok(actual)
      return {
        rollbackBarrier: true,
        preflightApply() {
          actual.preflightApply()
        },
        apply() {
          actual.apply()
          reached++
          assert.equal(view().parent, HUMAN)
          assert.equal(view().projectedInventory, true)
          assert.equal(wield(), true)
          throw fault
        },
        preflightRollback() {
          actual.preflightRollback()
        },
        rollback() {
          actual.rollback()
        },
        publish() {
          actual.publish()
        },
        discard() {
          actual.discard()
        },
      }
    },
  })
  try {
    const tx = server.scripts.engine.prepareDraft((draft: any) => {
      const result = server.nativeItemTransfers.transfer(itemId, HUMAN, draft, invocation)
      assert.equal(result.ok, true)
      assert.equal(result.source, 'ground')
    })
    assert.throws(
      () => tx.commit(),
      (error: unknown) => includes(error, fault),
    )
  } finally {
    if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
    else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
  }
  assert.equal(reached, 1)
  assert.deepEqual(image(), droppedImage, 'actual link, pickup projection, Source pose and CheckWield all undo')
  healthy()
  let inserted: any
  commit(server, draft => {
    inserted = server.nativeItemTransfers.transfer(itemId, HUMAN, draft, invocation)
  })
  assert.equal(inserted.ok, true)
  assert.equal(inserted.source, 'ground')
  assert.equal(
    Number.isInteger(inserted.inventoryLocation) && inserted.inventoryLocation >= 0 && inserted.inventoryLocation < 120,
    true,
  )
  assert.equal(view().parent, HUMAN)
  assert.equal(view().projectedInventory, true)
  assert.equal(view().invLocation, inserted.inventoryLocation)
  assert.equal(entries(HUMAN).length, originalNpc.length + 1)
  assert.equal(entries(HUMAN).at(-1).id, itemId)
  assert.equal(
    entries(HUMAN).every((entry: any, index: number) => entry.slot === index),
    true,
  )
  assert.equal(wield(), true, 'the real insertion owner retains native NPC CheckWield')
  assert.equal(
    api.readAuthorityOriginalNpcMotionInputs(roster().options.inputs, roster().options.actor).encumbrance,
    originalTier,
    'the bounded insertion takes native45F820 unchanged-tier return',
  )
  step()
  assert.equal(wield(), false, 'the following genuine nine-slot sweep accepts the newly acquired ordinary Source item')
  assert.equal(view().parent, HUMAN)
  assert.equal(view().invLocation, inserted.inventoryLocation)
  assert.deepEqual(
    entries(HUMAN).slice(0, -1),
    originalNpc,
    'original native equipment list members and dense order remain exact',
  )
  assert.deepEqual(
    entries(stockId).map((entry: any) => entry.id),
    originalStock.filter((entry: any) => entry.id !== itemId).map((entry: any) => entry.id),
  )
  healthy()
})

// This is insertion into an EXISTING future goal7, not a goal15/16 producer.
test('actual Source Food insertion into an active goal7 notifies slot80 after CheckWield with late undo and stable common event', {
  skip: !selected,
  timeout: 180000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-insertion-active7-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    itemId = MAP + '/Sector/1314/1409/Food/B33607C6-7B14-408E-9806-4190F12A35F4.json',
    invocation = {
      scriptId: 'engine:owned-source-npc-insertion-active7',
      playerId: '0',
      attacheeId: itemId,
      triggererId: '0',
    }
  let server: any = null
  const healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
    },
    view = () => {
      const item = server.ownership.itemView(itemId)
      assert.ok(item)
      return item
    },
    roster = () => owners(api, server, HUMAN),
    wield = () => roster().options.actor.npc.flags.has('CheckWield'),
    image = () => {
      const item = view()
      return {
        parent: item.parent,
        location: item.invLocation,
        inventory: item.projectedInventory,
        human: server.ownership.inventoryOwnerView(HUMAN).entries.map((row: any) => ({ id: row.id, slot: row.slot })),
        npcFlags: server.originalSocial.readFlags(HUMAN).npcFlags,
        queue: queueImage(api, server, HUMAN),
      }
    },
    includes = (error: unknown, wanted: unknown) => {
      let nodes = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++nodes > 24 || depth > 5) return false
        if (value === wanted) return true
        if (value instanceof AggregateError) return value.errors.some(child => visit(child, depth + 1))
        if (value instanceof Error) {
          const cause = Object.getOwnPropertyDescriptor(value, 'cause')
          return !!cause && Object.hasOwn(cause, 'value') && visit(cause.value, depth + 1)
        }
        return false
      }
      return visit(error, 0)
    }
  t.after(async () => {
    try {
      if (server) {
        await server.stop()
        assert.equal(server.timer, null)
        server = null
      }
      await originalCensus()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await originalCensus()
  server = api.createAuthorityServer({
    dataPath: originalData,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'source-critter-motion-v1' },
    npcRun: { profile: 'source-critter-scripted-movement-v1' },
  })
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  let ran = false
  commit(server, draft => {
    ran = api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft)
  })
  assert.equal(ran, true)
  assert.equal(wield(), false)
  let acquired: any, dropped: any
  commit(server, draft => {
    acquired = server.nativeItemTransfers.transfer(itemId, '0', draft, invocation)
  })
  assert.equal(acquired.ok, true)
  commit(server, draft => {
    dropped = server.nativeItemDrops.drop(itemId, server.player.sourcePath, draft, invocation)
  })
  assert.deepEqual(dropped, { ok: true, deferred: false })
  assert.equal(view().parent, null)
  commit(server, draft => {
    const row = roster(),
      actor = row.options.actor
    assert.equal(
      api.requestAuthorityOriginalNpcMoveNearShared(
        row.queue,
        { low: actor.base.location.y, high: actor.base.location.x + 1 },
        1,
        draft,
      ),
      true,
    )
  })
  const before = image(),
    prior = before.queue
  assert.equal(prior.queue.state.frames[0].goal, 7)
  assert.equal(prior.queue.state.flags & 0x80, 0)
  const completion = server.nativeItemTransfers.options.completeNpcInsertion
  assert.equal(typeof completion, 'function')
  assert.throws(
    () =>
      server.scripts.engine.prepareDraft((draft: any) =>
        Reflect.apply(completion, server.nativeItemTransfers.options, [itemId, HUMAN, 0, draft]),
      ),
    /actual completed insertion proof/,
  )
  assert.deepEqual(image(), before, 'a naked completion call cannot mint the private checker link proof')
  // A real completed checker/link cannot bypass the preceding CheckWield.
  const transferOptions = server.nativeItemTransfers.options,
    maintenance = Object.getOwnPropertyDescriptor(transferOptions, 'stageNpcCheckWield')
  assert.equal(typeof maintenance?.value, 'function')
  Object.defineProperty(transferOptions, 'stageNpcCheckWield', { ...maintenance, value: () => undefined })
  try {
    assert.throws(() => {
      const tx = server.scripts.engine.prepareDraft((draft: any) => {
        const result = server.nativeItemTransfers.transfer(itemId, HUMAN, draft, invocation)
        assert.equal(result.ok, true)
      })
      tx.commit()
    }, /genuine draft CheckWield/)
  } finally {
    Object.defineProperty(transferOptions, 'stageNpcCheckWield', maintenance!)
  }
  assert.deepEqual(
    image(),
    before,
    'omitted real CheckWield refuses completion and restores item Queue and common event',
  )
  healthy()
  const host = server.scripts.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
    original = host.prepareFinalizedWorld,
    fault = new Error('owned active7 insertion late apply fault')
  let reached = 0
  Object.defineProperty(host, 'prepareFinalizedWorld', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const actual = Reflect.apply(original, this, args) as any
      assert.ok(actual)
      return {
        rollbackBarrier: true,
        preflightApply() {
          actual.preflightApply()
        },
        apply() {
          actual.apply()
          reached++
          assert.equal(view().parent, HUMAN)
          assert.equal(wield(), true)
          const row = roster(),
            slot = api.readAuthorityOriginalNpcRunPrioritySlot(row.queue, server.sourceSpellWorld, args[0], 'applied')
          assert.equal(slot.actor === row.options.actor, true)
          assert.equal(slot.active, true)
          assert.equal(slot.rootGoal, 7)
          assert.equal(slot.flags, prior.queue.state.flags | 0x80)
          assert.equal(slot.cell.key === prior.key, true)
          throw fault
        },
        preflightRollback() {
          actual.preflightRollback()
        },
        rollback() {
          actual.rollback()
        },
        publish() {
          actual.publish()
        },
        discard() {
          actual.discard()
        },
      }
    },
  })
  try {
    const tx = server.scripts.engine.prepareDraft((draft: any) => {
      const result = server.nativeItemTransfers.transfer(itemId, HUMAN, draft, invocation)
      assert.equal(result.ok, true)
    })
    assert.throws(
      () => tx.commit(),
      (error: unknown) => includes(error, fault),
    )
  } finally {
    if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
    else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
  }
  assert.equal(reached, 1)
  assert.deepEqual(image(), before, 'real item link CheckWield Queue flags and common event rewind together')
  healthy()
  let inserted: any
  commit(server, draft => {
    inserted = server.nativeItemTransfers.transfer(itemId, HUMAN, draft, invocation)
  })
  assert.equal(inserted.ok, true)
  assert.equal(inserted.source, 'ground')
  assert.equal(view().parent, HUMAN)
  assert.equal(wield(), true)
  assertActiveEquipmentFlagOnly(prior, queueImage(api, server, HUMAN))
  healthy()
})

// The native constructor is callable only through trusted World plumbing.
// This witness stops before the pending event: approach/effect require their
// own verified operations before the recurring Source Host may select pickup.
test('actual Source goal15 constructor captures stable target IDs, undoes late apply and remints on retained and fresh SaveLoad', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-pickup-constructor-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    itemId = MAP + '/Sector/1314/1409/Food/B33607C6-7B14-408E-9806-4190F12A35F4.json',
    invocation = {
      scriptId: 'engine:owned-source-npc-pickup-constructor',
      playerId: '0',
      attacheeId: itemId,
      triggererId: '0',
    },
    sockets: import('socket.io-client').Socket[] = [],
    errors: string[] = [],
    originalError = console.error
  let server: any = null,
    phase = 'census',
    commands = 0,
    stops = 0
  const mark = (value: string) => {
      phase = value
      t.diagnostic(value)
      console.info('NPC_PICKUP_CONSTRUCTOR_PHASE ' + JSON.stringify({ phase, memory: process.memoryUsage() }))
    },
    healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
      assert.deepEqual(errors, [])
    },
    roster = () => owners(api, server, HUMAN),
    target = () => {
      const row = server.ownership.itemView(itemId)
      assert.ok(row)
      return row.entity
    },
    image = () => {
      const row = roster(),
        group = server.sourceSpellWorld.npcMovementCheckpointSnapshot()
      return {
        queue: api.inspectAuthorityOriginalNpcRunQueue(row.queue).state,
        pump: api.readAuthorityOriginalNpcRunPumpCell(row.queue),
        core: server.sourceSpellWorld.animationSchedulerSnapshot(),
        budget: group.budget,
        externalOrder: group.externalOrder,
        parent: server.ownership.itemView(itemId).parent,
        rng: server.scripts.engine.snapshot().rng,
        clock: server.scripts.clockMs,
      }
    },
    savedRun = () => {
      const group = server.sourceSpellWorld.npcMovementCheckpointSnapshot(),
        row = group.actors.find((row: any) => row.sourcePath === HUMAN)
      assert.ok(row)
      return json(row.run)
    },
    checkTarget = () => {
      const row = roster(),
        state = api.inspectAuthorityOriginalNpcRunQueue(row.queue).state,
        handle = state.frames[0].objectTarget
      assert.equal(state.active, true)
      assert.equal(state.flags & 0x4001, 0x4001)
      assert.equal(state.frames[0].goal, 15)
      assert.equal(state.process, null)
      assert.equal(
        server.liveReferences.resolve(handle)?.entity === target(),
        true,
        'retained target resolves through the genuine current allocation table',
      )
      const run = savedRun()
      assert.equal(run.version, 2)
      assert.equal(run.profile, 'source-npc-run-shared-pickup-checkpoint-v1')
      assert.equal(run.pickupTarget.lineage.sourcePath, itemId)
      assert.equal(run.pickupTarget.slots.length, 5)
      assert.equal(
        run.pickupTarget.slots.every(
          (slot: any) =>
            typeof slot.rawObjectId === 'string' &&
            slot.rawObjectId.length === 48 &&
            !Object.hasOwn(slot, 'currentHandle'),
        ),
        true,
      )
      assert.equal(
        run.state.frames.every((frame: any) => !Object.hasOwn(frame, 'objectTarget')),
        true,
        'saved frames never grant serialized runtime handles',
      )
      healthy()
      return run
    },
    includes = (error: unknown, wanted: unknown) => {
      let nodes = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++nodes > 24 || depth > 5) return false
        if (value === wanted) return true
        if (value instanceof AggregateError) return value.errors.some(child => visit(child, depth + 1))
        if (value instanceof Error) {
          const cause = Object.getOwnPropertyDescriptor(value, 'cause')
          return !!cause && Object.hasOwn(cause, 'value') && visit(cause.value, depth + 1)
        }
        return false
      }
      return visit(error, 0)
    },
    stop = async () => {
      for (const socket of sockets.splice(0)) {
        socket.removeAllListeners()
        socket.disconnect()
      }
      if (!server) return
      await server.stop()
      assert.equal(server.timer, null)
      assert.equal(server.world.entityManager.entities.size, 0)
      server = null
      stops++
      collect('pickup-constructor-stop-' + stops)
      await new Promise<void>(resolve => setImmediate(resolve))
      collect('pickup-constructor-stop-boundary-' + stops)
      if (stops === 2)
        assert.equal(
          process.memoryUsage().heapUsed <= 128 * 1024 * 1024,
          true,
          'stopped constructor witness must release its server graphs within the existing retained-heap limit',
        )
    },
    boot = async () => {
      server = api.createAuthorityServer({
        dataPath: originalData,
        mapId: MAP,
        tickMs: 1000,
        checkpointPath,
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        npcMotion: { profile: 'source-critter-motion-v1' },
        npcRun: { profile: 'source-critter-scripted-movement-v1' },
      })
      const connection = await server.start()
      clearInterval(server.timer)
      server.timer = null
      healthy()
      return connection
    },
    connect = async (connection: any) => {
      for (const socket of sockets.splice(0)) {
        socket.removeAllListeners()
        socket.disconnect()
      }
      const socket = io(connection.url, {
        auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
        autoConnect: false,
        reconnection: false,
        forceNew: true,
        transports: ['websocket'],
        timeout: 5000,
      })
      sockets.push(socket)
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      let id = joined.nextCommandId ?? 1
      return async (type: string) => {
        const snapshot = server.getSnapshot(),
          ack = await socket.timeout(20000).emitWithAck('authority:command', {
            version: api.PROTOCOL_VERSION,
            id: id++,
            actorId: '0',
            type,
            ...(snapshot.travel ? { mapEpoch: snapshot.mapEpoch } : {}),
          })
        console.info(
          'NPC_PICKUP_CONSTRUCTOR_COMMAND ' +
            JSON.stringify({
              phase,
              type,
              sequence: ++commands,
              ok: ack.ok === true,
              code: ack.code ?? null,
              failure: ack.ok ? [] : server.checkpointFailure,
            }),
        )
        assert.equal(ack.ok, true, ack.message)
        healthy()
        return ack
      }
    }
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(value => (value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  t.after(async () => {
    try {
      await stop()
      await originalCensus()
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await originalCensus()
  mark('boot-and-real-ground-item')
  let connection = await boot(),
    command = await connect(connection)
  await command('pause')
  let acquired: any, dropped: any
  commit(server, draft => {
    acquired = server.nativeItemTransfers.transfer(itemId, '0', draft, invocation)
  })
  assert.equal(acquired.ok, true)
  commit(server, draft => {
    dropped = server.nativeItemDrops.drop(itemId, server.player.sourcePath, draft, invocation)
  })
  assert.deepEqual(dropped, { ok: true, deferred: false })
  assert.equal(server.ownership.itemView(itemId).parent, null)
  mark('constructor-late-apply-undo')
  ;(() => {
    const before = image(),
      registry = server.world.entityManager.entities,
      host = server.scripts.engine.host,
      descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
      original = host.prepareFinalizedWorld,
      fault = new Error('owned native pickup constructor late apply fault')
    let reached = 0
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const actual = Reflect.apply(original, this, args) as any
        assert.ok(actual)
        return {
          rollbackBarrier: true,
          preflightApply() {
            actual.preflightApply()
          },
          apply() {
            actual.apply()
            reached++
            const slot = api.readAuthorityOriginalNpcRunPrioritySlot(
              roster().queue,
              server.sourceSpellWorld,
              args[0],
              'applied',
            )
            assert.equal(slot.active, true)
            assert.equal(slot.rootGoal, 15)
            assert.equal(slot.flags & 0x4001, 0x4001)
            throw fault
          },
          preflightRollback() {
            actual.preflightRollback()
          },
          rollback() {
            actual.rollback()
          },
          publish() {
            actual.publish()
          },
          discard() {
            actual.discard()
          },
        }
      },
    })
    try {
      const tx = server.scripts.engine.prepareDraft((draft: any) =>
        assert.equal(api.requestAuthorityOriginalNpcPickupShared(roster().queue, target(), draft), 1),
      )
      assert.throws(
        () => tx.commit(),
        (error: unknown) => includes(error, fault),
      )
    } finally {
      if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
      else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
    }
    assert.equal(reached, 1)
    assert.deepEqual(image(), before)
    assert.equal(server.world.entityManager.entities === registry, true)
    healthy()
  })()
  mark('constructor-retry-and-public-save')
  commit(server, draft => assert.equal(api.requestAuthorityOriginalNpcPickupShared(roster().queue, target(), draft), 1))
  const expected = checkTarget()
  command = await connect(connection)
  await command('save')
  const savedPin = await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES)
  {
    const document = JSON.parse(await fs.readFile(checkpointPath, 'utf8'))
    assert.equal(document.version, 71)
    assert.match(
      document.rulesVersion,
      /native-npc-pickup-targets-original-apprentice-training-source-pc-resting-standalone-source-resources-source-pc-nonfatal-script-damage-active-native-npc-healing-checkpoints-authoritative-ammunition-defender-attack-payload-portal-frame-data-concurrent-tasks-use-object-move-near-source-npc-portal-approach-script-portal-toggle-item-use-request-source-locks-starting-clothing-native-placement-pc-corpse-expiry-v102$/,
    )
    assert.throws(() => server.validateCheckpoint({ ...document, version: 60 }), { code: 'CHECKPOINT_INCOMPATIBLE' })
    const run = document.originalNpcMovement.actors.find((row: any) => row.sourcePath === HUMAN).run
    assert.deepEqual(run, expected)
  }
  mark('restore-late-apply-undo')
  ;(() => {
    const prior = image(),
      priorRegistry = server.world.entityManager.entities,
      candidate = server.validateCheckpoint(JSON.parse(require('node:fs').readFileSync(checkpointPath, 'utf8'))),
      actual = candidate.objectReferences,
      restoreFault = new Error('owned native pickup Source restore late apply fault')
    let applied = 0
    candidate.objectReferences = {
      rollbackBarrier: true,
      preflightApply: () => actual.preflightApply(),
      apply: () => {
        actual.apply()
        applied++
        throw restoreFault
      },
      preflightRollback: () => actual.preflightRollback(),
      rollback: () => actual.rollback(),
      publish: () => actual.publish(),
      discard: () => actual.discard(),
    }
    assert.throws(
      () => server.applyCheckpoint(candidate),
      (error: unknown) => includes(error, restoreFault),
    )
    assert.equal(applied, 1)
    assert.deepEqual(image(), prior)
    assert.equal(server.world.entityManager.entities === priorRegistry, true)
    assert.deepEqual(checkTarget(), expected)
  })()
  mark('retained-public-load')
  command = await connect(connection)
  await command('load')
  assert.deepEqual(checkTarget(), expected)
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
  mark('fresh-boot-and-public-load')
  await stop()
  connection = await boot()
  assert.equal(api.inspectAuthorityOriginalNpcRunQueue(roster().queue).state.active, false)
  command = await connect(connection)
  await command('pause')
  await command('load')
  assert.deepEqual(checkTarget(), expected)
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
  mark('complete')
  healthy()
})

// Approach-owner prefix only: insertion153 is separate; Host/goal16 is not
// enabled by this test. It drives the actual common event and actual planner,
// Successful setup/retry never edits target/NPC pose, flags or Queue/Core
// DTOs. The explicit negative getObject probe temporarily mutates mover pose
// and restores it solely to verify immediate fault closure.
test('actual loose Source Food preserves native NoBlock and reaches real goal8 object-route goal61 prefix through the common event', {
  skip: !selected,
  timeout: 180000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-pickup-approach-')),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    itemId = MAP + '/Sector/1314/1409/Food/B33607C6-7B14-408E-9806-4190F12A35F4.json',
    invocation = {
      scriptId: 'engine:owned-source-npc-pickup-approach',
      playerId: '0',
      attacheeId: itemId,
      triggererId: '0',
    }
  let server: any = null,
    requested = false,
    copied = false,
    socket: import('socket.io-client').Socket | null = null
  const healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
    },
    roster = () => owners(api, server, HUMAN),
    view = () => {
      const row = server.ownership.itemView(itemId)
      assert.ok(row)
      return row
    },
    state = () => api.inspectAuthorityOriginalNpcRunQueue(roster().queue).state,
    step = (prepare?: (draft: any) => void) => {
      const world = server.sourceSpellWorld
      if (world.animationSchedulerSnapshot().phase === 'idle')
        commit(server, draft => api.stageAuthorityOriginalAnimationClock(world, 5, false, draft))
      let result: any
      commit(server, draft => {
        prepare?.(draft)
        result = api.stepAuthorityOriginalAnimationEvent(world, draft)
      })
      if (result === null) api.drainAuthorityOriginalAnimationScheduler(world)
      return result
    }
  const copiedCensus = async () => {
    assert.deepEqual(await names(dataPath), report.files.map((row: any) => row.path).sort())
    for (const row of report.files)
      if (row.path !== MAP + '/Map.json')
        assert.deepEqual(
          await pin(path.join(dataPath, row.path)),
          { bytes: row.bytes, sha256: row.sha256 },
          'private unchanged Source byte: ' + row.path,
        )
  }
  t.after(async () => {
    try {
      if (socket) {
        socket.removeAllListeners()
        socket.disconnect()
        socket = null
      }
      if (server) {
        await server.stop()
        server = null
      }
      if (copied) await copiedCensus()
      await originalCensus()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await originalCensus()
  await fs.cp(originalData, dataPath, {
    recursive: true,
    errorOnExist: true,
    force: false,
    mode: constants.COPYFILE_FICLONE,
  })
  await copiedCensus()
  copied = true
  // Owned player-spawn fixture only. Every NPC/PRO/MOB/SEC/script byte stays
  // original. Move no NPC or item pose; the real PC drop creates the endpoint.
  const nativeHuman = JSON.parse(await fs.readFile(path.join(originalData, HUMAN), 'utf8')).Base.location,
    mapFile = path.join(dataPath, MAP, 'Map.json'),
    mapDocument = JSON.parse(await fs.readFile(mapFile, 'utf8')),
    unchangedMap = JSON.stringify({ ...mapDocument, startLocation: null })
  assert.equal(
    Array.isArray(nativeHuman) &&
      nativeHuman.length === 2 &&
      nativeHuman.every((n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n < 0x7ffffffe),
    true,
  )
  mapDocument.startLocation = [nativeHuman[0] + 1, nativeHuman[1]]
  await fs.writeFile(mapFile, JSON.stringify(mapDocument, null, 2) + '\n')
  assert.equal(
    JSON.stringify({ ...JSON.parse(await fs.readFile(mapFile, 'utf8')), startLocation: null }),
    unchangedMap,
    'the private fixture changes only the modern PC spawn policy',
  )
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'source-critter-motion-v1' },
    npcRun: { profile: 'source-critter-scripted-movement-v1' },
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  const original = view(),
    initialFlags = [...original.entity.base.flags].sort()
  assert.equal(original.entity.base.type, 'Food')
  assert.equal(original.entity.base.prototype, 10083)
  assert.equal(original.entity.base.flags.has('NoBlock'), true)
  assert.equal(original.entity.base.flags.has('Inventory'), true)
  let moved: any, dropped: any
  commit(server, draft => {
    moved = server.nativeItemTransfers.transfer(itemId, '0', draft, invocation)
  })
  assert.equal(moved.ok, true)
  commit(server, draft => {
    dropped = server.nativeItemDrops.drop(itemId, server.player.sourcePath, draft, invocation)
  })
  assert.deepEqual(dropped, { ok: true, deferred: false })
  assert.equal(view().parent, null)
  assert.equal(view().projectedInventory, false)
  assert.deepEqual(
    [...view().entity.base.flags].sort(),
    initialFlags.filter((name: string) => name !== 'Inventory'),
  )
  // Native0x1800c destination admission blocks a living PC on the dropped
  // item's tile. Vacate it through the actual public owner movement pipeline;
  // never hide the PC, rewrite item pose, or substitute a scripted teleport.
  socket = io(connection.url, {
    auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
    autoConnect: false,
    reconnection: false,
    forceNew: true,
    transports: ['websocket'],
    timeout: 5000,
  })
  await new Promise<void>((resolve, reject) => {
    const connected = () => {
        socket!.off('connect_error', failed)
        resolve()
      },
      failed = (error: Error) => {
        socket!.off('connect', connected)
        reject(error)
      }
    socket!.once('connect', connected)
    socket!.once('connect_error', failed)
    socket!.connect()
  })
  const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
  assert.equal(joined.ok, true)
  const origin = [server.player.base.location.x, server.player.base.location.y]
  let commandId = joined.nextCommandId ?? 1,
    accepted: any = null
  for (const delta of [
    [1, 0],
    [1, 1],
    [0, 1],
    [0, -1],
    [1, -1],
    [-1, 1],
    [-1, -1],
    [-1, 0],
  ]) {
    const snapshot = server.getSnapshot(),
      target = [origin[0] + delta[0]!, origin[1] + delta[1]!],
      ack = await socket.timeout(20000).emitWithAck('authority:command', {
        version: api.PROTOCOL_VERSION,
        id: commandId++,
        actorId: '0',
        type: 'move',
        target,
        ...(snapshot.travel ? { mapEpoch: snapshot.mapEpoch } : {}),
      })
    if (ack.ok) {
      assert.equal(ack.status, 'accepted')
      assert.deepEqual(ack.path, [origin, target])
      accepted = ack
      break
    }
    assert.equal(ack.code, 'BLOCKED', 'only an ordinary blocked adjacent input may try another bounded native neighbor')
    healthy()
  }
  assert.ok(accepted, 'the real original spawn has an accepted adjacent public native walk')
  for (let boundary = 0; server.movement && boundary < 32; boundary++) {
    server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt + 250))
    await new Promise<void>(resolve => setImmediate(resolve))
    healthy()
  }
  assert.equal(server.movement, null, 'real native PC walk completes before NPC pickup registration')
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], accepted.path.at(-1))
  assert.equal(server.player.base.location.x === origin[0] && server.player.base.location.y === origin[1], false)
  assert.deepEqual(
    [view().entity.base.location.x, view().entity.base.location.y],
    origin,
    'the actual dropped item remains at its native unheld endpoint',
  )
  const actor = roster().options.actor,
    before = [actor.base.location.x, actor.base.location.y],
    target = [view().entity.base.location.x, view().entity.base.location.y],
    handle = server.liveReferences.handleFor(view().entity)
  assert.ok(handle)
  assert.deepEqual(before, nativeHuman, 'the original NPC LOCATION was never modified')
  assert.deepEqual(
    target,
    [nativeHuman[0] + 1, nativeHuman[1]],
    'actual PC drop creates the controlled adjacent native endpoint',
  )
  assert.equal(Math.max(Math.abs(before[0] - target[0]), Math.abs(before[1] - target[1])), 1)
  const clockBefore = server.sourceSpellWorld.animationSchedulerSnapshot().clockNative
  commit(server, draft => {
    requested = api.requestAuthorityOriginalNpcPickup(server.sourceSpellWorld, actor, view().entity, draft) === 1
  })
  assert.equal(requested, true)
  assert.deepEqual([state().frames[0].goal, state().flags, state().dueAnimationMs], [15, 0x4001, clockBefore + 5])
  const trace = (boundary: number, event: any) => {
    const current = state()
    if (boundary < 8 || boundary === 63) {
      const core = server.sourceSpellWorld.animationSchedulerSnapshot(),
        main = core.main[0],
        pending = core.pending[0],
        flight = core.inFlight
      console.info(
        'NPC_PICKUP_APPROACH_BOUNDARY ' +
          JSON.stringify({
            boundary,
            events,
            status: event?.result?.status ?? null,
            operation: event?.result?.operation ?? null,
            currentState: current.currentState,
            goals: current.frames.map((frame: any) => frame.goal),
            slotFlags: current.flags,
            path: {
              flags: current.path.flags,
              count: current.path.count,
              index: current.path.index,
              ownerDepth: current.path.ownerDepth,
              maximumSteps: current.path.maximumSteps,
              maximumLimit: current.path.maximumLimit,
            },
            clockNative: core.clockNative,
            queueDueNative: current.dueAnimationMs,
            queueDueDelta: current.dueAnimationMs - core.clockNative,
            corePhase: core.phase,
            inFlightEventId: flight?.eventId ?? null,
            inFlightDueNative: flight?.dueNative ?? null,
            mainCount: core.main.length,
            pendingCount: core.pending.length,
            mainDueDelta: main ? main.dueNative - core.clockNative : null,
            pendingDueDelta: pending ? pending.dueNative - core.clockNative : null,
          }),
      )
    }
  }
  // Drive only real common callback/control boundaries to the exact pending
  // goal8:0 callback. One shared64-step budget covers preparation and retry.
  let boundary = 0,
    events = 0,
    ready = false
  for (; boundary < 64; ) {
    const current = state(),
      core = server.sourceSpellWorld.animationSchedulerSnapshot()
    if (
      current.frames.at(-1)?.goal === 8 &&
      current.currentState === 0 &&
      current.process?.phase === 'callback' &&
      core.inFlight !== null
    ) {
      ready = true
      break
    }
    const event = step()
    if (event) events++
    trace(boundary, event)
    boundary++
  }
  assert.equal(ready, true, 'real common process reaches the pending goal8:0 callback before either fault probe')
  t.diagnostic(
    'pickup Route admission ' +
      JSON.stringify({
        boundary,
        currentState: state().currentState,
        goals: state().frames.map((frame: any) => frame.goal),
        phase: state().process?.phase,
        clockNative: server.sourceSpellWorld.animationSchedulerSnapshot().clockNative,
      }),
  )
  // These are explicit negative tests. Current script Off game writes admit
  // NPCs only, so Food scriptOff below is a deliberate invalid overlay field,
  // not a claimed Food gameplay setter. Restore its exact descriptor afterward.
  const projection = () =>
      hash(
        JSON.stringify({
          queue: state(),
          core: server.sourceSpellWorld.animationSchedulerSnapshot(),
          off: server.scripts.engine.snapshot().off,
          actor: [actor.base.location.x, actor.base.location.y],
          item: {
            parent: view().parent,
            location: [view().entity.base.location.x, view().entity.base.location.y],
            scriptOff: view().entity.scriptOff ?? null,
            flags: [...view().entity.base.flags].sort(),
          },
        }),
      ),
    leaf = (pattern: RegExp) => (error: unknown) => {
      let nodes = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++nodes > 24 || depth > 5) return false
        if (value instanceof Error && pattern.test(value.message)) return true
        if (value instanceof AggregateError) for (const child of value.errors) if (visit(child, depth + 1)) return true
        if (value instanceof Error) {
          const cause = Object.getOwnPropertyDescriptor(value, 'cause')
          if (cause && Object.hasOwn(cause, 'value') && visit(cause.value, depth + 1)) return true
        }
        return false
      }
      return visit(error, 0)
    }
  const itemEntity = view().entity,
    overlayDescriptor = Object.getOwnPropertyDescriptor(itemEntity, 'scriptOff'),
    beforeVisible = projection()
  Object.defineProperty(itemEntity, 'scriptOff', { configurable: true, writable: true, enumerable: true, value: true })
  try {
    assert.throws(
      () => step(),
      leaf(/pickup Route visible loose NoBlock target: Off\/Destroyed domain is not enrolled/),
    )
    assert.equal(itemEntity.scriptOff, true)
  } finally {
    if (overlayDescriptor) Object.defineProperty(itemEntity, 'scriptOff', overlayDescriptor)
    else Reflect.deleteProperty(itemEntity, 'scriptOff')
  }
  assert.equal(
    projection(),
    beforeVisible,
    'visible-domain refusal retains the actual event/Queue; only the injected overlay is explicitly restored',
  )
  healthy()
  // Actual original2894 entry1 toggles a genuine HALF NPC through its real
  // Script writer. The target isOff supplier returns its genuine earlier false
  // result. A passive proof minted AFTER that supplier would adopt the newly
  // changed candidate Off table; the pre-supplier proof must refuse immediately.
  const admissionHost = server.scripts.engine.host,
    admissionDescriptor = Object.getOwnPropertyDescriptor(admissionHost, 'isOff'),
    admissionIsOff = admissionHost.isOff,
    beforeSupplier = projection()
  assert.equal(Object.hasOwn(server.scripts.engine.snapshot().off, itemId), false)
  let activeDraft: any = null,
    changing = false,
    staged = 0
  Object.defineProperty(admissionHost, 'isOff', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const result = Reflect.apply(admissionIsOff, this, args)
      if (!changing && staged === 0 && activeDraft && args[0] === itemId) {
        changing = true
        try {
          if ((new Error().stack ?? '').includes('withPickupRoute')) {
            assert.equal(result, false)
            assert.equal(
              activeDraft.invoke({
                scriptId: 'arcanum:2894',
                entryLine: 1,
                triggererId: '0',
                attacheeId: HALF,
                playerId: '0',
              }),
              true,
            )
            staged++
          }
        } finally {
          changing = false
        }
      }
      return result
    },
  })
  try {
    assert.throws(
      () =>
        step(draft => {
          activeDraft = draft
        }),
      leaf(/Native planning candidate or engine state changed/),
    )
    assert.equal(staged, 1, 'the actual initial isOff provider staged exactly one genuine nested NPC Off write')
  } finally {
    activeDraft = null
    if (admissionDescriptor) Object.defineProperty(admissionHost, 'isOff', admissionDescriptor)
    else Reflect.deleteProperty(admissionHost, 'isOff')
  }
  assert.equal(
    projection(),
    beforeSupplier,
    'the real nested writer and selected event roll back at the first admission supplier',
  )
  healthy()
  // A real target host-object supplier changes the mover AFTER its returned
  // pose was consumed. A later real isOff supplier would repair it. The SAME
  // callback Raw recipe must refuse before that later provider can execute.
  const host = server.scripts.engine.host,
    getDescriptor = Object.getOwnPropertyDescriptor(host, 'getObject'),
    offDescriptor = Object.getOwnPropertyDescriptor(host, 'isOff'),
    getObject = host.getObject,
    isOff = host.isOff,
    originX = actor.base.location.x,
    beforeMover = projection()
  // ScriptEngine.diagnostic wraps non-ScriptError using message only. Observe
  // its real INPUT during this probe, before that public wrapper drops the
  // AggregateError tree. Store bounded scalar DATA only, never error/game refs.
  type FaultRow = { call: number; depth: number; relation: string; message: string; code: string; kind: string }
  const faultOwn = Object.getOwnPropertyDescriptor,
    faultHas = Object.hasOwn,
    faultArray = Array.isArray,
    faultDefine = Object.defineProperty,
    faultApply = Reflect.apply,
    faultProxy = (require('node:util').types as typeof import('node:util').types).isProxy,
    FaultSeen = WeakSet,
    faultSeenHas = WeakSet.prototype.has,
    faultSeenAdd = WeakSet.prototype.add
  const faultAppend = <T,>(rows: T[], value: T) => {
      faultDefine(rows, rows.length, {
        __proto__: null,
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      } as PropertyDescriptor)
    },
    faultRows = (failure: unknown, call: number): { rows: FaultRow[]; truncated: boolean } => {
      const rows: FaultRow[] = [],
        queue: { value: unknown; depth: number; relation: string }[] = [],
        seen = new FaultSeen<object>()
      let cursor = 0,
        truncated = false
      faultAppend(queue, { value: failure, depth: 0, relation: 'root' })
      while (cursor < queue.length && rows.length < 128) {
        const node = queue[cursor++]!,
          value = node.value
        if (!value || (typeof value !== 'object' && typeof value !== 'function')) {
          faultAppend(rows, {
            call,
            depth: node.depth,
            relation: node.relation,
            message: '',
            code: '',
            kind: typeof value,
          })
          continue
        }
        if (faultProxy(value)) {
          faultAppend(rows, { call, depth: node.depth, relation: node.relation, message: '', code: '', kind: 'proxy' })
          continue
        }
        if (faultApply(faultSeenHas, seen, [value])) {
          faultAppend(rows, { call, depth: node.depth, relation: node.relation, message: '', code: '', kind: 'cycle' })
          continue
        }
        faultApply(faultSeenAdd, seen, [value])
        const data = (key: PropertyKey) => {
            const descriptor = faultOwn(value, key)
            return descriptor && faultHas(descriptor, 'value') ? descriptor.value : undefined
          },
          text = (key: PropertyKey, maximum: number) => {
            const item = data(key)
            return typeof item === 'string' ? item.slice(0, maximum) : ''
          }
        faultAppend(rows, {
          call,
          depth: node.depth,
          relation: node.relation,
          message: text('message', 768),
          code: text('code', 128),
          kind: 'object',
        })
        const cause = data('cause'),
          errors = data('errors')
        if (node.depth >= 16) {
          if (cause !== undefined || errors !== undefined) truncated = true
          continue
        }
        const enqueue = (child: unknown, relation: string) => {
          if (queue.length >= 128) {
            truncated = true
            return
          }
          faultAppend(queue, { value: child, depth: node.depth + 1, relation })
        }
        if (cause !== undefined) enqueue(cause, 'cause')
        if (faultArray(errors) && !faultProxy(errors)) {
          const length = faultOwn(errors, 'length'),
            count = length && faultHas(length, 'value') ? length.value : undefined
          if (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0) {
            if (count > 16) truncated = true
            for (let index = 0; index < Math.min(count, 16); index++) {
              const descriptor = faultOwn(errors, '' + index)
              if (descriptor && faultHas(descriptor, 'value')) enqueue(descriptor.value, 'errors[' + index + ']')
            }
          }
        }
      }
      return { rows, truncated: truncated || cursor < queue.length }
    },
    diagnosticOwner = server.scripts.engine,
    diagnosticDescriptor = Object.getOwnPropertyDescriptor(diagnosticOwner, 'diagnostic'),
    originalDiagnostic = diagnosticOwner.diagnostic,
    observedFaults: FaultRow[] = []
  let diagnosticCalls = 0,
    diagnosticTruncated = false,
    diagnosticObserverFault = false,
    inspecting = false,
    mutated = false,
    repairs = 0
  Object.defineProperty(diagnosticOwner, 'diagnostic', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      try {
        diagnosticCalls++
        if (diagnosticCalls <= 16 && observedFaults.length < 128) {
          const result = faultRows(args[0], diagnosticCalls)
          diagnosticTruncated ||= result.truncated
          for (let index = 0; index < result.rows.length; index++) {
            if (observedFaults.length >= 128) {
              diagnosticTruncated = true
              break
            }
            faultAppend(observedFaults, result.rows[index]!)
          }
        } else diagnosticTruncated = true
      } catch {
        diagnosticObserverFault = true
      }
      return faultApply(originalDiagnostic, this, args)
    },
  })
  Object.defineProperty(host, 'getObject', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const value = Reflect.apply(getObject, this, args)
      if (!inspecting && !mutated && args[0] === itemId) {
        inspecting = true
        let stack = ''
        try {
          stack = new Error().stack ?? ''
        } finally {
          inspecting = false
        }
        if (stack.includes('readPickupRouteOperand')) {
          actor.base.location.x = originX + 1
          mutated = true
        }
      }
      return value
    },
  })
  Object.defineProperty(host, 'isOff', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      if (mutated && repairs === 0) {
        actor.base.location.x = originX
        repairs++
      }
      return Reflect.apply(isOff, this, args)
    },
  })
  try {
    assert.throws(
      () => step(),
      (error: unknown) => {
        const publicResult = faultRows(error, 0),
          root = publicResult.rows[0],
          publicExpected =
            root?.code === 'SCRIPT_FAILED' &&
            /^pickup Route supplier and independent closes failed(?: \(|$)/.test(root.message)
        let rawLeaf = false
        for (let index = 0; index < observedFaults.length; index++)
          if (/raw DATA edge changed: x/.test(observedFaults[index]!.message)) {
            rawLeaf = true
            break
          }
        const accepted = publicExpected && rawLeaf && !diagnosticObserverFault
        if (!accepted)
          console.info(
            'NPC_PICKUP_APPROACH_UNEXPECTED_FAULT ' +
              JSON.stringify({
                publicRows: publicResult.rows,
                observedRows: observedFaults,
                diagnosticCalls,
                truncated: publicResult.truncated || diagnosticTruncated,
                observerFault: diagnosticObserverFault,
              }),
          )
        return accepted
      },
    )
    assert.equal(mutated, true)
    assert.equal(repairs, 0, 'mover proof closes before a later isOff callback can repair its consumed LOCATION')
    assert.equal(diagnosticCalls > 0, true)
    assert.equal(diagnosticObserverFault, false)
  } finally {
    actor.base.location.x = originX
    if (getDescriptor) Object.defineProperty(host, 'getObject', getDescriptor)
    else Reflect.deleteProperty(host, 'getObject')
    if (offDescriptor) Object.defineProperty(host, 'isOff', offDescriptor)
    else Reflect.deleteProperty(host, 'isOff')
    if (diagnosticDescriptor) Object.defineProperty(diagnosticOwner, 'diagnostic', diagnosticDescriptor)
    else Reflect.deleteProperty(diagnosticOwner, 'diagnostic')
  }
  assert.equal(projection(), beforeMover)
  healthy()
  let reached = false
  for (; boundary < 64; boundary++) {
    const event = step()
    if (event) events++
    const current = state()
    trace(boundary, event)
    if (current.frames.some((frame: any) => frame.goal === 61) && current.path.count > 0) {
      reached = true
      break
    }
    assert.equal(current.active, true, 'native route must not silently substitute an unrelated movement request')
    healthy()
  }
  assert.equal(reached, true, 'actual goal15→8 invokes427990 and pushes61 after a positive real native path')
  assert.equal(events > 0, true)
  const current = state()
  assert.equal(current.frames[0].goal, 15)
  assert.equal(
    current.frames.some((frame: any) => frame.goal === 8),
    true,
  )
  assert.equal(current.path.ownerDepth >= 1, true)
  assert.equal(current.path.count > 0 && current.path.count <= 8, true)
  assert.deepEqual(current.path.target, { low: target[1], high: target[0] })
  assert.deepEqual(current.frames.at(-1).objectTarget, handle)
  assert.equal(
    current.path.directions.every((value: number) => Number.isInteger(value) && value >= 0 && value <= 7),
    true,
  )
  assert.equal(view().parent, null)
  assert.equal(
    view().entity.base.flags.has('NoBlock'),
    true,
    'preexisting native NoBlock does not need a temporary flag mutation',
  )
  assert.equal(view().projectedInventory, false, 'approach/route work never substitutes the completed insertion owner')
  // Finish the selected native event without advancing time, then use the
  // existing real external cleanup owner so teardown has no retained request.
  let quiescent = false
  for (let boundary = 0; boundary < 32; boundary++) {
    const core = server.sourceSpellWorld.animationSchedulerSnapshot()
    if (core.inFlight === null && state().process === null) {
      if (core.phase === 'pumping') api.drainAuthorityOriginalAnimationScheduler(server.sourceSpellWorld)
      quiescent = true
      break
    }
    step()
  }
  assert.equal(quiescent, true)
  clearActualRun(api, server, HUMAN)
  healthy()
})

// Test-only fragment for the existing actual Source harness. This creates no
// Step, frame, target grant, Source record, inventory write, or motion state.
// Uses existing lexical assert/fs/path/hash/pin/json/owners helpers.

// No extra bundle exports are needed: existing genuine owners expose Motion;
// existing inspectAuthorityOriginalNpcRunQueue reads detached JSON facts.

async function source16StandingTiming(
  dataPath: string,
  human: string,
): Promise<{ rawFps: number; frameIntervalMs: number; sourcePath: string; sha256: string }> {
  const rulePath = path.join(dataPath, 'rules/OriginalNpcMotion.json')
  await pin(rulePath, 4 * 1024 * 1024)
  const rule = JSON.parse(await fs.readFile(rulePath, 'utf8')),
    rows = rule.actors.filter((row: any) => row.actorId === human)
  assert.equal(rows.length, 1)
  const source = rows[0].clips.standing.source
  assert.equal(typeof source.path, 'string')
  assert.match(source.sha256, /^[a-f0-9]{64}$/)
  assert.equal(
    source.path.length <= 1024 &&
      !source.path.startsWith('/') &&
      !source.path.split('/').some((part: string) => part === '..' || part === '.' || part.length === 0),
    true,
  )
  const file = path.join(dataPath, source.path),
    identity = await pin(file, 4 * 1024 * 1024)
  assert.equal(identity.sha256, source.sha256)
  const raw = await fs.readFile(file)
  assert.equal(raw.length, identity.bytes)
  assert.equal(hash(raw), identity.sha256)
  assert.equal(raw.length >= 132, true)
  // Independent disk-header read: ART.header.fps is uint32 at offset4; the
  // genuine loaded content has already checked the complete ART/Meta family.
  const rawFps = raw.readUInt32LE(4)
  assert.equal(rawFps >= 1 && rawFps <= 0xffffffff, true)
  return { rawFps, frameIntervalMs: Math.floor(1000 / rawFps) >>> 0, sourcePath: source.path, sha256: source.sha256 }
}
function source16Ready(api: any, server: any, human: string): boolean {
  const row = owners(api, server, human),
    s = api.inspectAuthorityOriginalNpcRunQueue(row.queue).state,
    core = server.sourceSpellWorld.animationSchedulerSnapshot()
  return (
    s.active === true &&
    s.frames[0]?.goal === 15 &&
    s.frames.at(-1)?.goal === 16 &&
    s.frames.length > 1 &&
    s.currentState === 1 &&
    s.process?.origin === 'event' &&
    s.process?.phase === 'callback' &&
    core.inFlight !== null
  )
}
function source16MotionFacts(api: any, server: any, human: string): any {
  const row = owners(api, server, human),
    motion = row.options.motion.snapshot(),
    actor = row.options.actor,
    state = api.inspectAuthorityOriginalNpcRunQueue(row.queue).state,
    core = server.sourceSpellWorld.animationSchedulerSnapshot()
  // Bounded scalars/DTO only, never pass Entity/Manager graphs to assertions.
  return {
    motion: json(motion),
    location: [actor.base.location.x, actor.base.location.y],
    render: server.objectLights.renderState.read(actor),
    queue: {
      active: state.active,
      currentState: state.currentState,
      flags: state.flags,
      goals: state.frames.map((frame: any) => frame.goal),
      frameWord: state.frames.at(-1)?.word,
      frameIntervalMs: state.frameIntervalMs,
      process: state.process?.phase ?? null,
      origin: state.process?.origin ?? null,
    },
    clock: core.clockNative,
  }
}
function source16FinalArtWithLateUndo(
  api: any,
  server: any,
  human: string,
  timing: { rawFps: number; frameIntervalMs: number },
  step: () => unknown,
  projection: () => string,
  faultIncludes: (error: unknown, wanted: unknown) => boolean,
): any {
  assert.equal(
    source16Ready(api, server, human),
    true,
    'real pending event must reach actual root15/child16:1 before final ART probe',
  )
  const row = owners(api, server, human),
    actor = row.options.actor,
    render = server.objectLights.renderState,
    initialRender = render.read(actor)
  // Canonical derived-cache writer, not an actor/Source flag or pose edit.
  // This makes equal-Standing-word invalidation observable too.
  render.write(actor, (initialRender | 0x08000000) >>> 0)
  assert.equal((render.read(actor) & 0x08000000) !== 0, true)
  const before = source16MotionFacts(api, server, human),
    rollback = projection(),
    host = server.scripts.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
    delegate = host.prepareFinalizedWorld,
    fault = new Error('owned actual goal16 final Standing late apply fault')
  let reached = 0
  Object.defineProperty(host, 'prepareFinalizedWorld', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const actual = Reflect.apply(delegate, this, args) as any
      assert.ok(actual)
      return {
        rollbackBarrier: true,
        preflightApply() {
          actual.preflightApply()
        },
        apply() {
          actual.apply()
          reached++
          throw fault
        },
        preflightRollback() {
          actual.preflightRollback()
        },
        rollback() {
          actual.rollback()
        },
        publish() {
          actual.publish()
        },
        discard() {
          actual.discard()
        },
      }
    },
  })
  try {
    assert.throws(
      () => step(),
      (error: unknown) => faultIncludes(error, fault),
    )
  } finally {
    if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
    else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
  }
  assert.equal(reached, 1)
  assert.equal(projection(), rollback, 'actual finalized motion/light/Queue/inventory effects undo together')
  assert.equal(source16Ready(api, server, human), true)
  assert.deepEqual(source16MotionFacts(api, server, human), before)
  step()
  const after = source16MotionFacts(api, server, human),
    selected = (before.motion.currentAid & ~((31 << 6) | (31 << 14))) >>> 0
  assert.deepEqual(after.location, before.location)
  assert.deepEqual(after.motion.location, before.motion.location)
  assert.deepEqual(after.motion.locomotion.screenOffset, before.motion.locomotion.screenOffset)
  assert.equal(after.motion.currentAid, selected)
  assert.equal((after.motion.currentAid >>> 11) & 7, (before.motion.currentAid >>> 11) & 7)
  assert.equal((after.motion.currentAid >>> 6) & 31, 0)
  assert.equal((after.motion.currentAid >>> 14) & 31, 0)
  assert.equal(after.motion.revision, before.motion.revision + 1)
  assert.equal(after.motion.runRequested, false)
  assert.equal(after.motion.segmentCompleted, false)
  assert.equal(after.motion.locomotion.mode, null)
  assert.equal(after.motion.locomotion.frame, 0)
  assert.equal(after.motion.locomotion.dueGameMs, null)
  assert.equal(after.motion.locomotion.segmentTarget, null)
  assert.equal(after.motion.locomotion.awaitingCenter, false)
  assert.equal(after.motion.locomotion.direction, before.motion.locomotion.direction)
  assert.equal((after.render & 0x08000000) === 0, true, 'actual canonical render147 bit27 is invalidated by42BD40')
  assert.equal(after.queue.active, true)
  assert.deepEqual(after.queue.goals, before.queue.goals)
  assert.equal(after.queue.currentState, 1)
  assert.equal(after.queue.origin, 'event')
  assert.equal(after.queue.process, 'control')
  assert.equal(after.queue.frameWord, selected)
  assert.equal(after.queue.frameIntervalMs, timing.frameIntervalMs)
  assert.equal(after.clock, before.clock)
  // Keep driving the real controller afterward: native16:1 control90000000
  // terminates the whole stack. Final success requires inventory, reference,
  // next equipment sweep, scheduler cleanup, and genuine adjacent movement.
  return after
}

// APPEND-ONLY TEST FRAGMENT for authority-source-npc-equipment.test.cts.
// Requires source16StandingTiming/source16Ready/source16MotionFacts and
// source16FinalArtWithLateUndo from source16-fragment.cts. Root owns integration.
// Existing bundle exports suffice; do not replace the current Source file.
// Drive the genuine clock to its next actual MAIN deadline, in the existing
// scheduler's≤250ms elapsed domain and native8ticks/ms scale. This skips no
// event/control callbacks and grants no fake due time or extra callback budget.
function advanceSourceFullIdle(server: any): number {
  const world = server.sourceSpellWorld,
    core = world.animationSchedulerSnapshot()
  if (core.phase !== 'idle') return 0
  const due = core.main[0]?.dueNative ?? core.clockNative
  assert.equal(
    Number.isSafeInteger(core.clockNative) && core.clockNative >= 0 && Number.isSafeInteger(due) && due >= 0,
    true,
  )
  const elapsedMs = Math.min(250, Math.max(5, Math.ceil((due - core.clockNative) / 8)))
  commit(server, draft => api.stageAuthorityOriginalAnimationClock(world, elapsedMs, false, draft))
  return elapsedMs
}

type PickupPathFaultRow = { call: number; depth: number; relation: string; kind: string; message: string; code: string }
const pathFaultOwn = Object.getOwnPropertyDescriptor,
  pathFaultHas = Object.hasOwn,
  pathFaultDefine = Object.defineProperty,
  pathFaultApply = Reflect.apply,
  pathFaultArray = Array.isArray,
  pathFaultSlice = String.prototype.slice,
  pathFaultProxy = (require('node:util').types as typeof import('node:util').types).isProxy,
  PathFaultSeen = WeakSet,
  pathFaultSeenHas = WeakSet.prototype.has,
  pathFaultSeenAdd = WeakSet.prototype.add
const pathFaultAppend = <T,>(rows: T[], value: T) => {
    pathFaultDefine(rows, rows.length, {
      __proto__: null,
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    } as PropertyDescriptor)
  },
  pathFaultText = (value: unknown, limit: number): string =>
    typeof value === 'string' ? pathFaultApply(pathFaultSlice, value, [0, limit]) : '',
  pickupPathFaultRows = (failure: unknown, call: number): { rows: PickupPathFaultRow[]; truncated: boolean } => {
    const rows: PickupPathFaultRow[] = [],
      queue: { value: unknown; depth: number; relation: string }[] = [],
      seen = new PathFaultSeen<object>()
    let cursor = 0,
      truncated = false
    pathFaultAppend(queue, { value: failure, depth: 0, relation: 'root' })
    while (cursor < queue.length && rows.length < 128) {
      const node = queue[cursor++]!,
        value = node.value
      if (!value || (typeof value !== 'object' && typeof value !== 'function')) {
        pathFaultAppend(rows, {
          call,
          depth: node.depth,
          relation: node.relation,
          kind: typeof value,
          message: '',
          code: '',
        })
        continue
      }
      if (pathFaultProxy(value)) {
        pathFaultAppend(rows, {
          call,
          depth: node.depth,
          relation: node.relation,
          kind: 'proxy-refused',
          message: '',
          code: '',
        })
        continue
      }
      if (pathFaultApply(pathFaultSeenHas, seen, [value])) {
        pathFaultAppend(rows, {
          call,
          depth: node.depth,
          relation: node.relation,
          kind: 'cycle',
          message: '',
          code: '',
        })
        continue
      }
      pathFaultApply(pathFaultSeenAdd, seen, [value])
      const field = (key: PropertyKey) => {
        const descriptor = pathFaultOwn(value, key)
        return descriptor && pathFaultHas(descriptor, 'value')
          ? { present: true, value: descriptor.value }
          : { present: false, value: undefined }
      }
      pathFaultAppend(rows, {
        call,
        depth: node.depth,
        relation: node.relation,
        kind: 'object',
        message: pathFaultText(field('message').value, 768),
        code: pathFaultText(field('code').value, 128),
      })
      const cause = field('cause'),
        errors = field('errors')
      if (node.depth >= 24) {
        if (cause.present || errors.present) truncated = true
        continue
      }
      const enqueue = (child: unknown, relation: string) => {
        if (queue.length >= 128) {
          truncated = true
          return
        }
        pathFaultAppend(queue, { value: child, depth: node.depth + 1, relation })
      }
      if (cause.present) enqueue(cause.value, 'cause')
      if (errors.present && pathFaultArray(errors.value) && !pathFaultProxy(errors.value)) {
        const length = pathFaultOwn(errors.value, 'length'),
          count = length && pathFaultHas(length, 'value') ? length.value : undefined
        if (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0) {
          if (count > 16) truncated = true
          for (let index = 0; index < count && index < 16; index++) {
            const descriptor = pathFaultOwn(errors.value, '' + index)
            if (descriptor && pathFaultHas(descriptor, 'value')) enqueue(descriptor.value, 'errors[' + index + ']')
          }
        }
      }
    }
    return { rows, truncated: truncated || cursor < queue.length }
  }

/** One real normal frame after a genuine retained-pickup constructor. The
 * producer label distinguishes seeded autonomous component setup from the
 * direct original constructor. Neither claims a normal-from-boot session. */
function diagnoseSourceRetainedPickupNormalFrame(
  t: import('node:test').TestContext,
  server: any,
  itemId: string,
  projection: () => string,
  acceptRegistration = false,
  producer: 'seeded-component' | 'direct-original-constructor' = 'seeded-component',
  firstPopulationReadOnly = false,
  secondPopulationBoundaryOnly = false,
  commonBeforeBoundaryOnly = false,
  commonAfterBoundaryOnly = false,
  preflightAfterBoundaryOnly = false,
  lateUndoOnly = false,
): void {
  const apply = Reflect.apply,
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    size = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
    world = server.sourceSpellWorld,
    births = server.npcBirths,
    manager = server.world.entityManager,
    own = (value: any, key: string) => {
      const found = descriptor(value, key)
      assert.ok(found && Object.hasOwn(found, 'value'), 'diagnostic requires actual own DATA: ' + key)
      return found.value
    },
    selected = owners(api, server, HUMAN),
    target = server.ownership.itemView(itemId).entity,
    handle = server.liveReferences.handleFor(target),
    slot = api.readAuthorityOriginalNpcRunGoalSlot(selected.queue, world, null),
    initialClock = server.scripts.clockMs,
    initialCore = world.animationSchedulerSnapshot(),
    acceptedAt = server.scriptTickAt,
    configuration = own(own(own(births, 'options'), 'content'), 'definition'),
    beforeBirths = json(births.snapshot()),
    context = server.generatorContext(initialClock),
    data = api.decodeOriginalGeneratorData(beforeBirths.generator.packedData, own(configuration, 'npcFlags')),
    gate = api.originalGeneratorGate(
      data,
      { concurrent: beforeBirths.generator.concurrent, total: data.total },
      context,
    ),
    state = () => api.inspectAuthorityOriginalNpcRunQueue(selected.queue).state,
    saved = () => {
      const row = world.npcMovementCheckpointSnapshot().actors.find((value: any) => value.sourcePath === HUMAN)
      assert.ok(row?.run?.pickupTarget)
      assert.equal(row.run.pickupTarget.slots.length, 5)
      return JSON.stringify(row.run.pickupTarget)
    },
    shape = () => {
      const current = state(),
        core = world.animationSchedulerSnapshot(),
        view = server.ownership.itemView(itemId),
        currentSlot = api.readAuthorityOriginalNpcRunGoalSlot(selected.queue, world, null)
      return {
        clock: server.scripts.clockMs,
        nativeClock: core.clockNative,
        root: current.frames[0]?.goal ?? null,
        process: current.process === null ? 'null' : 'selected',
        due: current.dueAnimationMs,
        queue: JSON.stringify(current),
        saved: saved(),
        sameTarget: view.entity === target,
        sameCell: currentSlot.commonCell?.key === slot.commonCell?.key,
        handle: JSON.stringify(server.liveReferences.handleFor(target)),
        parent: view.parent,
        inventoryLocation: view.invLocation,
        location: [view.entity.base.location.x, view.entity.base.location.y],
        registrySize: apply(size, manager.entities, []),
      }
    },
    queues = world.npcMovementCheckpointSnapshot().actors.map((row: any) => {
      const current = api.inspectAuthorityOriginalNpcRunQueue(owners(api, server, row.sourcePath).queue)
      return {
        id: row.sourcePath,
        pending: current.pending,
        process: current.state.process === null ? 'null' : 'selected',
      }
    })
  assert.equal(server.stopped, false)
  assert.equal(server.paused, false)
  assert.equal(server.checkpointBusy, false)
  assert.equal(server.movement, null)
  assert.deepEqual(
    [state().frames[0].goal, state().flags, state().process, state().dueAnimationMs],
    [15, 0x4001, null, initialCore.clockNative + 5],
  )
  assert.equal(initialCore.phase, 'idle')
  assert.equal(initialCore.inFlight, null)
  assert.equal(initialCore.budgetExhausted, false)
  assert.equal(
    [...initialCore.main, ...initialCore.pending].every((event: any) => event.dueNative > initialCore.clockNative),
    true,
    'no due common event may mask this registration diagnostic with a selected process',
  )
  assert.equal(
    queues.every((row: any) => row.pending === false && row.process === 'null'),
    true,
    'all actual enrolled Queues must be between processes',
  )
  assert.equal(context.clockGameMs, initialClock)
  assert.equal(beforeBirths.retained.length, 0)
  assert.equal(beforeBirths.generator.births.length, 0)
  assert.equal(
    beforeBirths.generator.nextCheckGameMs <= initialClock,
    true,
    'actual original first generator deadline must already be due',
  )
  assert.deepEqual(
    gate,
    { reason: 'eligible', count: 1 },
    'actual original generator policy, geometry, visibility and counters must admit one real birth',
  )
  assert.ok(handle)
  assert.ok(slot.commonCell)
  assert.equal(
    initialCore.cells.some(
      (cell: any) =>
        cell.key === slot.commonCell.key ||
        (cell.slot === slot.commonCell.slot && cell.generation === slot.commonCell.generation),
    ),
    true,
  )
  const before = saved(),
    beforeQueue = JSON.stringify(state()),
    beforeRegistry = manager.entities,
    phaseRows: any[] = [],
    observerFaults: string[] = [],
    restores: (() => void)[] = [],
    failureRows: any[] = []
  let generatorCalls = 0,
    registrationCalls = 0,
    agendaCalls = 0,
    equipmentCalls = 0,
    movementCalls = 0,
    caught = false,
    firstFaultPhase = '',
    currentPhase = 'outside',
    registrationOrigin = '',
    faultTrees = 0,
    preStop: any = null
  const observe = (body: () => void) => {
      try {
        body()
      } catch (error) {
        if (observerFaults.length < 4)
          observerFaults.push(error instanceof Error ? error.message.slice(0, 256) : '[nontext observer fault]')
      }
    },
    mark = (phase: string, extra: any = {}, rich = true) => {
      if (phaseRows.length >= 12) return
      if (!rich) {
        phaseRows.push({ phase, clock: server.scripts.clockMs, ...extra })
        return
      }
      const current = state()
      phaseRows.push({
        phase,
        clock: server.scripts.clockMs,
        nativeClock: world.animationSchedulerSnapshot().clockNative,
        root: current.frames[0]?.goal ?? null,
        process: current.process === null ? 'null' : 'selected',
        due: current.dueAnimationMs,
        registrySame: manager.entities === beforeRegistry,
        registrySize: apply(size, manager.entities, []),
        ...extra,
      })
    },
    tree = (error: unknown, actual = false) => {
      if (failureRows.length && !actual) return
      const found = pickupPathFaultRows(error, ++faultTrees)
      for (let index = 0; index < found.rows.length && failureRows.length < 128; index++)
        failureRows.push(found.rows[index])
    },
    fault = (phase: string, error: unknown) => {
      caught = true
      if (!firstFaultPhase) firstFaultPhase = phase
      observe(() => {
        tree(error, true)
        mark(phase + '-fault', {}, false)
      })
    },
    call = (phase: string, delegate: Function, receiver: any, args: any[]) => {
      const prior = currentPhase
      currentPhase = phase
      try {
        return apply(delegate, receiver, args)
      } catch (error) {
        fault(phase, error)
        throw error
      } finally {
        currentPhase = prior
      }
    },
    wrap = (owner: any, key: string, body: (delegate: Function, receiver: any, args: any[]) => any) => {
      const ownMethod = descriptor(owner, key),
        delegate = owner[key]
      assert.equal(typeof delegate, 'function')
      define(owner, key, {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          return body(delegate, this, args)
        },
      })
      restores.push(() => {
        if (ownMethod) define(owner, key, ownMethod)
        else remove(owner, key)
      })
    }
  if (preflightAfterBoundaryOnly) {
    const beforeImage = projection(),
      beforeShape = shape(),
      beforeRoster = JSON.stringify(births.snapshot()),
      beforeRevision = server.liveReferences.allocationRevision()
    let observed = false
    console.info('NPC_PICKUP_PREFLIGHT_AFTER_BOUNDARY ' + JSON.stringify({ phase: 'enter', producer }))
    assert.throws(
      () => server.advanceOriginalGenerators(initialClock),
      (error: unknown) => {
        const found = pickupPathFaultRows(error, 1)
        observed = found.rows.some(
          (row: any) =>
            row.code === 'NPC_REGISTRATION_PREFLIGHT_AFTER_BOUNDARY' &&
            row.message === 'Owned registration finalized preflight-after boundary reached',
        )
        return observed
      },
    )
    assert.equal(observed, true)
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(manager.entities === beforeRegistry, true)
    assert.equal(projection(), beforeImage)
    assert.deepEqual(shape(), beforeShape)
    assert.equal(JSON.stringify(births.snapshot()), beforeRoster)
    assert.equal(server.liveReferences.allocationRevision() === beforeRevision, true)
    console.info(
      'NPC_PICKUP_PREFLIGHT_AFTER_BOUNDARY ' + JSON.stringify({ phase: 'sentinel-cleanup-complete', producer }),
    )
    t.diagnostic(
      'diagnostic only: actual finalized-world preflight returned with receipt present and zero outer apply steps. Natural Birth rollback(false), Generator host discard and finalized common/References/Prefix/resources cleanup restored exact preimage; no physical apply, installed rollbackComplete, retry or pickup-tail acceptance',
    )
    return
  }
  if (commonAfterBoundaryOnly) {
    const beforeImage = projection(),
      beforeShape = shape(),
      beforeRoster = JSON.stringify(births.snapshot()),
      beforeRevision = server.liveReferences.allocationRevision()
    let observed = false
    console.info('NPC_PICKUP_COMMON_AFTER_BOUNDARY ' + JSON.stringify({ phase: 'enter', producer }))
    assert.throws(
      () => server.advanceOriginalGenerators(initialClock),
      (error: unknown) => {
        const found = pickupPathFaultRows(error, 1)
        observed = found.rows.some(
          (row: any) =>
            row.code === 'NPC_REGISTRATION_COMMON_AFTER_BOUNDARY' &&
            row.message === 'Owned registration common-after boundary reached',
        )
        return observed
      },
    )
    assert.equal(observed, true)
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(manager.entities === beforeRegistry, true)
    assert.equal(projection(), beforeImage)
    assert.deepEqual(shape(), beforeShape)
    assert.equal(JSON.stringify(births.snapshot()), beforeRoster)
    assert.equal(server.liveReferences.allocationRevision() === beforeRevision, true)
    console.info('NPC_PICKUP_COMMON_AFTER_BOUNDARY ' + JSON.stringify({ phase: 'sentinel-cleanup-complete', producer }))
    t.diagnostic(
      'diagnostic only: complete reviewed common and links acquisitions returned before finalizedWorld handoff or apply; natural common/links/References/Prefix and outer Birth cleanup restored exact preimage. Server common.after marks the stop, no installed/apply/undo/retry/pickup-tail acceptance',
    )
    return
  }
  if (commonBeforeBoundaryOnly) {
    const beforeImage = projection(),
      beforeShape = shape(),
      beforeRoster = JSON.stringify(births.snapshot()),
      beforeRevision = server.liveReferences.allocationRevision()
    let observed = false
    console.info('NPC_PICKUP_COMMON_BEFORE_BOUNDARY ' + JSON.stringify({ phase: 'enter', producer }))
    assert.throws(
      () => server.advanceOriginalGenerators(initialClock),
      (error: unknown) => {
        const found = pickupPathFaultRows(error, 1)
        observed = found.rows.some(
          (row: any) =>
            row.code === 'NPC_REGISTRATION_COMMON_BEFORE_BOUNDARY' &&
            row.message === 'Owned registration common-before boundary reached',
        )
        return observed
      },
    )
    assert.equal(observed, true)
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(manager.entities === beforeRegistry, true)
    assert.equal(projection(), beforeImage)
    assert.deepEqual(shape(), beforeShape)
    assert.equal(JSON.stringify(births.snapshot()), beforeRoster)
    assert.equal(server.liveReferences.allocationRevision() === beforeRevision, true)
    console.info(
      'NPC_PICKUP_COMMON_BEFORE_BOUNDARY ' + JSON.stringify({ phase: 'sentinel-cleanup-complete', producer }),
    )
    t.diagnostic(
      'diagnostic only: real plan and reviewed links acquisition returned before common preparation; sentinel natural links/References/Prefix and outer Birth cleanup restored exact preimage. Server common.before marks the stop, no common creation/apply/undo/retry/pickup-tail acceptance',
    )
    return
  }
  if (secondPopulationBoundaryOnly) {
    const beforeImage = projection(),
      beforeShape = shape(),
      beforeRoster = JSON.stringify(births.snapshot()),
      beforeRevision = server.liveReferences.allocationRevision()
    let observed = false
    console.info('NPC_PICKUP_SECOND_POPULATION_BOUNDARY ' + JSON.stringify({ phase: 'enter', producer }))
    assert.throws(
      () => server.advanceOriginalGenerators(initialClock),
      (error: unknown) => {
        const found = pickupPathFaultRows(error, 1)
        observed = found.rows.some(
          (row: any) =>
            row.code === 'NPC_REGISTRATION_SECOND_POPULATION_BOUNDARY' &&
            row.message === 'Owned second registration population boundary reached',
        )
        return observed
      },
    )
    assert.equal(observed, true)
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(manager.entities === beforeRegistry, true)
    assert.equal(projection(), beforeImage)
    assert.deepEqual(shape(), beforeShape)
    assert.equal(JSON.stringify(births.snapshot()), beforeRoster)
    assert.equal(server.liveReferences.allocationRevision() === beforeRevision, true)
    console.info(
      'NPC_PICKUP_SECOND_POPULATION_BOUNDARY ' + JSON.stringify({ phase: 'sentinel-cleanup-complete', producer }),
    )
    t.diagnostic(
      'diagnostic only: second population boundary before generic body or after named-native completion, natural preparation cleanup and exact preimage restored; actual completed/native flags and Server markers establish location, no later common/apply/undo/retry/pickup-tail claim',
    )
    return
  }
  if (firstPopulationReadOnly) {
    const beforeImage = projection(),
      beforeShape = shape(),
      beforeRoster = JSON.stringify(births.snapshot()),
      beforeRevision = server.liveReferences.allocationRevision()
    let observed = false
    console.info('NPC_PICKUP_FIRST_POPULATION_READ ' + JSON.stringify({ phase: 'enter', producer }))
    assert.throws(
      () => server.advanceOriginalGenerators(initialClock),
      (error: unknown) => {
        const found = pickupPathFaultRows(error, 1)
        observed = found.rows.some(
          (row: any) =>
            row.code === 'NPC_REGISTRATION_POPULATION_READ_COMPLETE' &&
            row.message === 'Owned first registration population read completed',
        )
        return observed
      },
    )
    assert.equal(observed, true)
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(manager.entities === beforeRegistry, true)
    assert.equal(projection(), beforeImage)
    assert.deepEqual(shape(), beforeShape)
    assert.equal(JSON.stringify(births.snapshot()), beforeRoster)
    assert.equal(server.liveReferences.allocationRevision() === beforeRevision, true)
    console.info('NPC_PICKUP_FIRST_POPULATION_READ ' + JSON.stringify({ phase: 'sentinel-cleanup-complete', producer }))
    t.diagnostic(
      'diagnostic only: the first genuine allocating population read completed, its sentinel preparation failure fully rewound, and normal owned cleanup follows; no Ground/common/apply/undo/retry/pickup-tail acceptance',
    )
    return
  }
  if (acceptRegistration) {
    const beforeImage = projection(),
      beforeShape = shape(),
      beforeRoster = JSON.stringify(births.snapshot()),
      beforeRevision = server.liveReferences.allocationRevision(),
      field = descriptor(server, 'prepareReferenceWorldCommit'),
      delegate = server.prepareReferenceWorldCommit,
      failure = new Error('owned normal NPC registration late common apply failure')
    let applied = 0
    define(server, 'prepareReferenceWorldCommit', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const actual = apply(delegate, this, args) as any
        assert.ok(actual)
        return {
          rollbackBarrier: true,
          preflightApply() {
            actual.preflightApply()
          },
          apply() {
            actual.apply()
            applied++
            throw failure
          },
          preflightRollback() {
            actual.preflightRollback()
          },
          rollback() {
            actual.rollback()
          },
          publish() {
            actual.publish()
          },
          discard() {
            actual.discard()
          },
        }
      },
    })
    const contains = (error: unknown): boolean => {
      let count = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++count > 64 || depth > 12) return false
        if (value === failure) return true
        if (value instanceof AggregateError) return value.errors.some((child: unknown) => visit(child, depth + 1))
        return false
      }
      return visit(error, 0)
    }
    console.info('NPC_PICKUP_NORMAL_REGISTRATION ' + JSON.stringify({ phase: 'late-undo-enter', producer }))
    try {
      assert.throws(() => server.advanceOriginalGenerators(initialClock), contains)
    } finally {
      if (field) define(server, 'prepareReferenceWorldCommit', field)
      else remove(server, 'prepareReferenceWorldCommit')
    }
    assert.equal(applied, 1, 'real allocating birth must reach the late common apply failure')
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(manager.entities === beforeRegistry, true)
    assert.equal(projection(), beforeImage)
    assert.deepEqual(shape(), beforeShape)
    assert.equal(JSON.stringify(births.snapshot()), beforeRoster)
    assert.equal(server.liveReferences.allocationRevision() === beforeRevision, true)
    console.info('NPC_PICKUP_NORMAL_REGISTRATION ' + JSON.stringify({ phase: 'late-undo-complete', producer }))
    if (lateUndoOnly) {
      t.diagnostic(
        'diagnostic only: the exact full direct constructor late common apply fault reached actual applied1 and complete natural physical undo with the original outer preimage and allocation revision restored; stops before normal retry and pickup tail',
      )
      return
    }
    t.diagnostic(
      'actual allocating birth late common failure rewinds the entire physical outer tail and releases reservations before the honest normal-frame retry',
    )
  }
  try {
    wrap(server.scripts.engine, 'diagnostic', (delegate, receiver, args) => {
      observe(() => {
        tree(args[0])
      })
      return apply(delegate, receiver, args)
    })
    wrap(server, 'advanceNativeMovement', (delegate, receiver, args) => {
      movementCalls++
      observe(() => mark('movement-entry'))
      const result = call('movement', delegate, receiver, args)
      observe(() => mark('movement-return'))
      return result
    })
    wrap(server, 'advanceNpcAgenda', (delegate, receiver, args) => {
      agendaCalls++
      observe(() => mark('agenda-entry'))
      const result = call('agenda', delegate, receiver, args)
      observe(() => mark('agenda-return'))
      return result
    })
    // Direct construction has no Agenda owner; the normal Server chooses its
    // genuine Equipment branch. Seeded component Agenda observation is unchanged.
    if (producer === 'direct-original-constructor')
      wrap(server, 'advanceNpcEquipment', (delegate, receiver, args) => {
        equipmentCalls++
        observe(() => mark('equipment-entry'))
        const result = call('equipment', delegate, receiver, args)
        observe(() => mark('equipment-return'))
        return result
      })
    wrap(world, 'prepareRegistration', (delegate, receiver, args) => {
      registrationCalls++
      registrationOrigin = currentPhase
      observe(() => {
        const registry = own(args[0], 'registry')
        mark(
          'registration-entry',
          {
            origin: registrationOrigin,
            candidateSame: registry === beforeRegistry,
            candidateSize: apply(size, registry, []),
          },
          false,
        )
      })
      return call('registration', delegate, receiver, args)
    })
    wrap(server, 'advanceOriginalGenerators', (delegate, receiver, args) => {
      generatorCalls++
      let entry: any
      observe(() => {
        mark('generator-entry')
        entry = {
          projection: projection(),
          shape: shape(),
          births: JSON.stringify(births.snapshot()),
          reference: server.liveReferences.allocationRevision(),
          registry: manager.entities,
        }
      })
      try {
        const result = call('generator', delegate, receiver, args)
        observe(() => mark('generator-return'))
        return result
      } catch (error) {
        observe(() => {
          preStop = {
            entry,
            projection: projection(),
            shape: shape(),
            births: JSON.stringify(births.snapshot()),
            sameReference: server.liveReferences.allocationRevision() === entry?.reference,
            sameRegistry: manager.entities === entry?.registry,
          }
        })
        throw error
      }
    })
    t.diagnostic(
      producer === 'direct-original-constructor'
        ? 'normal-frame witness uses the genuine direct original pickup constructor and actual Equipment branch after component PC movement; no Agenda profile, RNG seed, deadline, gate, native budget or memory changes'
        : 'normal-frame diagnostic uses the existing explicitly seeded component15 producer; it does not edit RNG, deadlines, gates, native budgets or memory limits',
    )
    if (acceptRegistration)
      console.info('NPC_PICKUP_NORMAL_REGISTRATION ' + JSON.stringify({ phase: 'normal-retry-enter', producer }))
    server.advanceSimulation(acceptedAt)
  } finally {
    for (let index = restores.length - 1; index >= 0; index--) restores[index]!()
  }
  const retainedLeaf = failureRows.some(
      (row: any) =>
        row.code === 'UNSUPPORTED_ORIGINAL_NPC_RUN_QUEUE' &&
        row.message === 'Original NPC Run queue: retained pickup target requires explicit registration rebind owner',
    ),
    retainedBoundary = retainedLeaf && firstFaultPhase === 'registration' && registrationOrigin === 'generator'
  console.info(
    'NPC_RETAINED_PICKUP_NORMAL_FRAME ' +
      JSON.stringify({
        phaseRows,
        observerFaults,
        failureRows,
        movementCalls,
        agendaCalls,
        equipmentCalls,
        generatorCalls,
        registrationCalls,
        firstFaultPhase,
        currentPhase,
        registrationOrigin,
        retainedLeaf,
        retainedBoundary,
        seededComponentProducer: producer === 'seeded-component',
        ...(producer === 'direct-original-constructor' ? { constructorProducer: producer, agendaProfile: false } : {}),
        diagnosticOnly: !acceptRegistration,
        positiveAcceptance: acceptRegistration && !caught,
      }),
  )
  if (acceptRegistration) {
    assert.deepEqual(observerFaults, [])
    assert.equal(caught, false, JSON.stringify(failureRows))
    assert.equal(server.stopped, false)
    assert.deepEqual(
      [movementCalls, agendaCalls, generatorCalls, registrationCalls],
      [1, producer === 'direct-original-constructor' ? 0 : 1, 1, 1],
    )
    if (producer === 'direct-original-constructor')
      assert.equal(equipmentCalls, 1, 'direct producer reaches the actual Equipment service exactly once')
    assert.deepEqual(
      phaseRows.map(row => row.phase),
      [
        'movement-entry',
        'movement-return',
        ...(producer === 'direct-original-constructor'
          ? ['equipment-entry', 'equipment-return']
          : ['agenda-entry', 'agenda-return']),
        'generator-entry',
        'registration-entry',
        'generator-return',
      ],
    )
    const after = shape()
    assert.deepEqual(
      [after.clock, after.nativeClock, after.root, after.process, after.due],
      [initialClock, initialCore.clockNative, 15, 'null', initialCore.clockNative + 5],
    )
    assert.equal(after.queue, beforeQueue)
    assert.equal(after.saved, before)
    assert.equal(after.sameTarget, true)
    assert.equal(after.sameCell, true)
    assert.equal(after.handle, JSON.stringify(handle))
    assert.equal(after.parent, null)
    assert.equal(after.registrySize, apply(size, beforeRegistry, []) + 8)
    assert.equal(
      manager.entities === beforeRegistry,
      false,
      'one genuine birth must publish its actual changed registry',
    )
    const afterBirths = json(births.snapshot())
    assert.equal(afterBirths.generator.births.length, 1)
    assert.equal(afterBirths.retained.length, 1)
    assert.equal(afterBirths.retained[0].active, true)
    console.info('NPC_PICKUP_NORMAL_REGISTRATION ' + JSON.stringify({ phase: 'normal-retry-complete', producer }))
    t.diagnostic(
      producer === 'direct-original-constructor'
        ? 'actual zero-elapsed normal Server frame publishes a genuine birth with the direct original constructor precondition, preserving exact pickup target/handle/common cell/five saved fields; autonomous selection remains unclaimed'
        : 'actual zero-elapsed normal Server frame publishes a genuine birth while preserving the exact queued pickup target, handle, common cell and five saved target fields; explicitly seeded component producer remains the constructor precondition',
    )
    return
  }
  assert.deepEqual(observerFaults, [])
  assert.equal(movementCalls, 1)
  assert.equal(caught, true, 'the diagnostic must observe an actual delegated native gate, not an invented failure')
  assert.equal(
    failureRows.some((row: any) => row.message.length > 0 && row.code.length > 0),
    true,
    'record the actual coded gate even if it precedes allocating registration',
  )
  assert.equal(agendaCalls <= 1 && generatorCalls <= 1 && registrationCalls <= 1, true)
  assert.equal(server.stopped, true, 'the genuine normal Server retains its failure-stop behavior')
  if (!retainedBoundary) {
    t.diagnostic(
      'earlier actual normal-frame gate observed at ' +
        firstFaultPhase +
        '; retained-target registration was NOT witnessed and no positive acceptance is claimed',
    )
    return
  }
  assert.equal(agendaCalls, 1)
  assert.equal(generatorCalls, 1)
  assert.equal(registrationCalls, 1)
  assert.ok(preStop?.entry)
  assert.equal(preStop.entry.shape.clock, initialClock)
  assert.equal(preStop.entry.shape.nativeClock, initialCore.clockNative)
  assert.equal(preStop.entry.shape.root, 15)
  assert.equal(preStop.entry.shape.process, 'null')
  assert.equal(preStop.entry.shape.due, initialCore.clockNative + 5)
  assert.equal(preStop.entry.shape.saved, before)
  assert.equal(preStop.entry.shape.queue, beforeQueue)
  assert.equal(preStop.entry.shape.sameCell, true)
  assert.equal(preStop.entry.shape.sameTarget, true)
  assert.equal(
    preStop.projection,
    preStop.entry.projection,
    'real generator preparation/cleanup rewinds before the Server catches its fault',
  )
  assert.deepEqual(preStop.shape, preStop.entry.shape)
  assert.equal(preStop.births, preStop.entry.births)
  assert.equal(preStop.sameRegistry, true)
  assert.equal(preStop.sameReference, true)
  assert.deepEqual(
    phaseRows.map(row => row.phase),
    [
      'movement-entry',
      'movement-return',
      'agenda-entry',
      'agenda-return',
      'generator-entry',
      'registration-entry',
      'registration-fault',
      'generator-fault',
    ],
  )
  t.diagnostic(
    'observed the current allocating retained-target refusal and pre-stop rollback after one real zero-elapsed frame; no positive birth/rebind or normal autonomous acceptance',
  )
}

/** Seeded integration of the real Server driver after explicit PC/drop setup.
 * No callback is prepared or drained by this helper. The genuine due Agenda
 * batch creates pickup15 before the same frame's genuine due generator runs. */
function produceSourcePickupInNormalAgendaFrame(
  t: import('node:test').TestContext,
  server: any,
  itemId: string,
  spawnPoint: readonly number[],
  healthy: () => void,
): void {
  const apply = Reflect.apply,
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    world = server.sourceSpellWorld,
    births = server.npcBirths,
    manager = server.world.entityManager,
    selected = owners(api, server, HUMAN),
    actor = selected.options.actor,
    target = server.ownership.itemView(itemId).entity,
    initialClock = server.scripts.clockMs,
    initialCore = world.animationSchedulerSnapshot(),
    acceptedAt = server.scriptTickAt,
    beforeRegistry = manager.entities,
    beforeKeys = [...beforeRegistry.keys()],
    beforeBirths = json(births.snapshot()),
    own = (value: any, key: string) => {
      const found = descriptor(value, key)
      assert.ok(found && Object.hasOwn(found, 'value'), 'normal producer requires own DATA: ' + key)
      return found.value
    },
    configuration = own(own(own(births, 'options'), 'content'), 'definition'),
    data = api.decodeOriginalGeneratorData(beforeBirths.generator.packedData, own(configuration, 'npcFlags')),
    state = () => api.inspectAuthorityOriginalNpcRunQueue(selected.queue).state,
    schedule = () => json(api.snapshotAuthorityOriginalNpcAgenda(server)),
    generatorGate = () =>
      api.originalGeneratorGate(
        data,
        { concurrent: beforeBirths.generator.concurrent, total: data.total },
        server.generatorContext(initialClock),
      )
  healthy()
  assert.equal(server.paused, false)
  assert.equal(server.checkpointBusy, false)
  assert.equal(server.progression?.creationRequired === true, false)
  assert.equal(server.movement, null)
  assert.equal(Number.isFinite(acceptedAt), true)
  assert.equal(initialCore.phase, 'idle')
  assert.equal(initialCore.inFlight, null)
  assert.equal(initialCore.budgetExhausted, false)
  assert.equal(initialClock, server.calendar.snapshot().clockGameMs)
  assert.equal(beforeBirths.generator.births.length, 0)
  assert.equal(beforeBirths.retained.length, 0)
  assert.equal(
    beforeBirths.generator.nextCheckGameMs <= initialClock,
    true,
    'the actual first generator deadline is due',
  )
  assert.deepEqual(generatorGate(), { reason: 'eligible', count: 1 })
  assert.equal(server.originalSocial.readFlags(HUMAN).npcFlags & 2, 2)
  assert.equal(actor.npc.flags.has('CheckWield'), true)
  // The old7 is genuine shared-queue setup, not a pickup request. Normal Agenda
  // maintenance and its original constructor must replace its actual cell.
  commit(server, draft =>
    assert.equal(
      api.requestAuthorityOriginalNpcMoveNearShared(
        selected.queue,
        { low: spawnPoint[1], high: spawnPoint[0] },
        1,
        draft,
      ),
      true,
    ),
  )
  const oldCell = api.readAuthorityOriginalNpcRunGoalSlot(selected.queue, world, null).commonCell.key
  assert.equal(state().frames[0].goal, 7)
  assert.equal(state().process, null)
  assert.equal(
    [...world.animationSchedulerSnapshot().main, ...world.animationSchedulerSnapshot().pending].every(
      (event: any) => event.dueNative > initialCore.clockNative,
    ),
    true,
  )
  // One existing original-LCG seed before the entire actual due batch. There
  // is no per-actor reseed, rejected-draw replay, deadline edit or gate change.
  commit(server, draft => {
    assert.equal(draft.randomProfile(), 'original-lcg15-v1')
    draft.seedOriginalRandom(0xf767031e)
  })
  const beforeAgenda = schedule(),
    due = beforeAgenda.actors
      .map((row: any, index: number) => ({ row, index }))
      .filter((entry: any) => entry.row.state.nextDueGameMs !== null && entry.row.state.nextDueGameMs <= initialClock)
      .sort((a: any, b: any) => a.row.state.nextDueGameMs - b.row.state.nextDueGameMs || a.index - b.index),
    dueIds = new Set<string>(due.map((entry: any) => entry.row.id))
  assert.equal(
    beforeAgenda.actors.every((row: any) => row.state.callbacks === 0),
    true,
  )
  assert.equal(due.length >= 2, true, 'actual due Agenda callbacks exist after the component PC walk')
  assert.deepEqual(
    due.slice(0, 2).map((entry: any) => entry.row.id),
    [HALF, HUMAN],
    'the normal due batch preserves actual deadline/roster order',
  )
  let atGenerator: any = null,
    agendaReturned: any = null,
    inGenerator = false,
    movementCalls = 0,
    agendaCalls = 0,
    generatorCalls = 0,
    registrationCalls = 0
  const phases: string[] = [],
    observerFaults: string[] = [],
    restores: (() => void)[] = [],
    observe = (body: () => void) => {
      try {
        body()
      } catch (error) {
        if (observerFaults.length < 8) {
          const phase = phases.at(-1) ?? 'before-observation'
          let message = '[nontext observer fault]',
            stack = ''
          try {
            if (error instanceof Error) {
              message =
                typeof error.message === 'string' ? error.message.slice(0, 384) : '[observer message unavailable]'
              const value = error.stack
              if (typeof value === 'string') stack = value.slice(0, 2500)
            }
          } catch {
            message = '[observer fault text unavailable]'
          }
          observerFaults.push(phase + ': ' + message)
          try {
            console.info(
              'NPC_PICKUP_NORMAL_AGENDA_PRODUCER_OBSERVER_FAULT ' +
                JSON.stringify({ phase, index: observerFaults.length, message, stack }),
            )
          } catch {}
        }
      }
    },
    mark = (phase: string, rich = true) => {
      assert.equal(phases.length < 12, true)
      phases.push(phase)
      console.info(
        'NPC_PICKUP_NORMAL_AGENDA_PRODUCER ' +
          JSON.stringify({
            phase,
            producer: 'seeded-original-lcg15-normal-driver',
            ...(rich
              ? { clock: server.scripts.clockMs, nativeClock: world.animationSchedulerSnapshot().clockNative }
              : {}),
          }),
      )
    },
    wrap = (owner: any, key: string, body: (delegate: Function, receiver: any, args: any[]) => any) => {
      const prior = descriptor(owner, key),
        delegate = owner[key]
      assert.equal(typeof delegate, 'function')
      define(owner, key, {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          return body(delegate, this, args)
        },
      })
      restores.push(() => {
        if (prior) define(owner, key, prior)
        else remove(owner, key)
      })
    },
    pickupShape = () => {
      const current = state(),
        core: import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationSchedulerView =
          world.animationSchedulerSnapshot(),
        view = server.ownership.itemView(itemId),
        slot = api.readAuthorityOriginalNpcRunGoalSlot(selected.queue, world, null),
        saved = world.npcMovementCheckpointSnapshot().actors.find((row: any) => row.sourcePath === HUMAN)?.run
      assert.deepEqual(
        [current.active, current.frames[0]?.goal, current.flags, current.process, current.dueAnimationMs],
        [true, 15, 0x4001, null, initialCore.clockNative + 5],
      )
      assert.equal(view.entity === target, true)
      assert.equal(view.parent, null)
      assert.equal(view.projectedInventory, false)
      assert.deepEqual([view.entity.base.location.x, view.entity.base.location.y], spawnPoint)
      assert.equal(
        actor.npc.flags.has('CheckWield'),
        false,
        'actual normal Agenda callback completed equipment maintenance',
      )
      assert.ok(slot.commonCell)
      assert.equal(slot.commonCell.key === oldCell, false, 'actual constructor replaced the original old7 cell')
      assert.deepEqual(
        [slot.commonCell.lane, slot.commonCell.subject],
        ['run', HUMAN],
        'the live common cell belongs to the actual Human run',
      )
      assert.equal(
        core.cells.some(
          cell =>
            cell.slot === slot.commonCell.slot &&
            cell.generation === slot.commonCell.generation &&
            cell.allocationSerial === slot.commonCell.allocationSerial &&
            cell.lane === slot.commonCell.lane &&
            cell.subject === slot.commonCell.subject,
        ),
        true,
        'the live run cell matches its complete saved scheduler tuple',
      )
      assert.ok(current.frames[0].objectTarget)
      assert.equal(server.liveReferences.resolve(current.frames[0].objectTarget)?.entity === target, true)
      assert.deepEqual(current.frames[0].objectTarget, server.liveReferences.handleFor(target))
      assert.equal(saved?.version, 2)
      assert.equal(saved.profile, 'source-npc-run-shared-pickup-checkpoint-v1')
      assert.equal(saved.pickupTarget?.lineage.sourcePath, itemId)
      assert.equal(saved.pickupTarget.slots.length, 5)
      assert.equal(
        saved.pickupTarget.slots.every(
          (row: any) =>
            typeof row.rawObjectId === 'string' &&
            /^[a-f0-9]{48}$/i.test(row.rawObjectId) &&
            !Object.hasOwn(row, 'currentHandle'),
        ),
        true,
      )
      assert.equal(
        saved.state.frames.every((frame: any) => !Object.hasOwn(frame, 'objectTarget')),
        true,
      )
      return {
        clock: server.scripts.clockMs,
        calendarClock: server.calendar.snapshot().clockGameMs,
        nativeClock: core.clockNative,
        queue: JSON.stringify(current),
        targetHandle: JSON.stringify(current.frames[0].objectTarget),
        savedTarget: JSON.stringify(saved.pickupTarget),
        cell: { key: slot.commonCell.key, slot: slot.commonCell.slot, generation: slot.commonCell.generation },
      }
    },
    checkDueCallbacks = (after: any) => {
      assert.deepEqual(
        after.actors.map((row: any) => row.id),
        beforeAgenda.actors.map((row: any) => row.id),
      )
      for (let index = 0; index < beforeAgenda.actors.length; index++) {
        const before = beforeAgenda.actors[index]!,
          row = after.actors[index]!,
          expected = before.state.callbacks + (dueIds.has(before.id) ? 1 : 0)
        assert.equal(row.state.callbacks, expected, 'one original callback per genuine due actor: ' + before.id)
        if (dueIds.has(before.id))
          assert.equal(
            row.state.nextDueGameMs > initialClock,
            true,
            'original callback schedules its next actual deadline',
          )
        else assert.deepEqual(row, before)
      }
    }
  try {
    wrap(server, 'advanceNativeMovement', (delegate, receiver, args) => {
      movementCalls++
      observe(() => mark('movement-entry'))
      const result = apply(delegate, receiver, args)
      observe(() => mark('movement-return'))
      return result
    })
    wrap(server, 'advanceNpcAgenda', (delegate, receiver, args) => {
      agendaCalls++
      observe(() => mark('agenda-entry'))
      const result = apply(delegate, receiver, args)
      observe(() => {
        mark('agenda-return')
        agendaReturned = schedule()
        checkDueCallbacks(agendaReturned)
      })
      return result
    })
    wrap(world, 'prepareRegistration', (delegate, receiver, args) => {
      registrationCalls++
      observe(() => {
        assert.equal(inGenerator, true, 'registration belongs to the same actual generator call')
        mark('registration-entry', false)
      })
      return apply(delegate, receiver, args)
    })
    wrap(server, 'advanceOriginalGenerators', (delegate, receiver, args) => {
      generatorCalls++
      observe(() => {
        mark('generator-entry')
        assert.equal(args[0], initialClock)
        assert.ok(agendaReturned)
        assert.equal(manager.entities === beforeRegistry, true)
        assert.deepEqual(generatorGate(), { reason: 'eligible', count: 1 })
        atGenerator = pickupShape()
      })
      inGenerator = true
      try {
        const result = apply(delegate, receiver, args)
        observe(() => mark('generator-return'))
        return result
      } finally {
        inGenerator = false
      }
    })
    server.advanceSimulation(acceptedAt)
  } finally {
    for (let index = restores.length - 1; index >= 0; index--) restores[index]!()
  }
  assert.deepEqual(observerFaults, [])
  healthy()
  assert.ok(atGenerator)
  assert.deepEqual([movementCalls, agendaCalls, generatorCalls, registrationCalls], [1, 1, 1, 1])
  assert.deepEqual(phases, [
    'movement-entry',
    'movement-return',
    'agenda-entry',
    'agenda-return',
    'generator-entry',
    'registration-entry',
    'generator-return',
  ])
  assert.equal(server.scriptTickAt, acceptedAt)
  assert.equal(server.scripts.clockMs, initialClock)
  assert.equal(server.calendar.snapshot().clockGameMs, initialClock)
  assert.equal(world.animationSchedulerSnapshot().clockNative, initialCore.clockNative)
  const afterPickup = pickupShape()
  assert.equal(
    afterPickup.cell.key === atGenerator.cell.key,
    true,
    'the exact opaque common cell survives same-frame registration',
  )
  assert.deepEqual(
    afterPickup,
    atGenerator,
    'original pickup target, runtime handle, five saved slots and actual common cell survive same-frame registration',
  )
  checkDueCallbacks(schedule())
  assert.equal(manager.entities === beforeRegistry, false)
  assert.equal(manager.entities.size, beforeKeys.length + 8)
  assert.deepEqual([...manager.entities.keys()].slice(0, beforeKeys.length), beforeKeys)
  for (const [id, entity] of beforeRegistry)
    assert.equal(manager.entities.get(id) === entity, true, 'same-frame birth retains every original allocation')
  const afterBirths = json(births.snapshot())
  assert.equal(afterBirths.generator.births.length, 1)
  assert.equal(afterBirths.retained.length, 1)
  assert.equal(afterBirths.retained[0].active, true)
  console.info(
    'NPC_PICKUP_NORMAL_AGENDA_PRODUCER ' +
      JSON.stringify({
        phase: 'published',
        producer: 'seeded-original-lcg15-normal-driver',
        dueCallbacks: due.length,
        registryBefore: beforeKeys.length,
        registryAfter: manager.entities.size,
        births: 1,
        savedSlots: 5,
        samePickup: true,
      }),
  )
  t.diagnostic(
    'normal Server frame runs all actual due Agenda callbacks then one real eligible generator: seeded original-LCG15 selects Food before +8 publication, preserving target/handle/five slots/cell after explicit component PC/drop setup; no normal-from-boot or unseeded probability claim',
  )
}

interface ContinuousPickupPublicGroundObservation {
  readonly groundItems: readonly { readonly id: string }[]
  readonly nativePickupTargets?: readonly { readonly id: string }[]
  readonly nativeItems: { readonly objects: readonly { readonly id: string; readonly state: string }[] }
}

/** Positive normal-driver continuation after explicit component PC/drop setup
 * and the existing one-seed normal Agenda/birth prefix. Private native event,
 * clock, equipment and goal entry points are never driven by this helper. */
function completeSourcePickupThroughNormalServerFrames(
  t: import('node:test').TestContext,
  server: any,
  input: {
    itemId: string
    stockId: string
    spawnPoint: readonly number[]
    originalHuman: readonly { id: string; slot: number }[]
    originalStock: readonly { id: string; slot: number }[]
    initialFlags: readonly string[]
    timing: { rawFps: number; frameIntervalMs: number }
    registry: any
  },
  healthy: () => void,
): void {
  const { itemId, stockId, spawnPoint, originalHuman, originalStock, initialFlags, timing, registry } = input,
    world = server.sourceSpellWorld,
    selected = owners(api, server, HUMAN),
    actor = selected.options.actor,
    map = selected.options.map,
    manager = server.world.entityManager,
    item = server.ownership.itemView(itemId).entity,
    handle = server.liveReferences.handleFor(item),
    startingMotion: import('../src/server/authority/OriginalNpcMotionSnapshot').OriginalNpcMotionSnapshot =
      selected.options.motion.snapshot(),
    startingLocation = [actor.base.location.x, actor.base.location.y],
    state = (): import('../src/server/authority/OriginalQueuedRun').OriginalQueuedRunState =>
      api.inspectAuthorityOriginalNpcRunQueue(selected.queue).state,
    core = (): import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationSchedulerCheckpoint =>
      world.animationSchedulerSnapshot(),
    agenda = () => api.snapshotAuthorityOriginalNpcAgenda(server).actors.find((row: any) => row.id === HUMAN),
    entries = (id: string): { id: string; slot: number }[] =>
      server.ownership.inventoryOwnerView(id).entries.map((row: any) => ({ id: row.id, slot: row.slot })),
    initialCore = core(),
    initialScript = server.scripts.clockMs,
    initialCalendar = server.calendar.snapshot().clockGameMs,
    anchor = server.scriptTickAt,
    initialCell = api.readAuthorityOriginalNpcRunGoalSlot(selected.queue, world, null).commonCell,
    initialOwnershipRevision = server.ownership.lifecycleRevision,
    sameEvent = (event: import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationSavedEvent) =>
      event.slot === initialCell.slot &&
      event.generation === initialCell.generation &&
      event.allocationSerial === initialCell.allocationSerial,
    ACTIVE_DT = 50,
    MAX_PICKUP_FRAMES = 512,
    MAX_SWEEP_FRAMES = 4,
    MAX_SWEEP_REAL_MS = 1000,
    MAX_AGENDA_GAME_MS = 5000
  healthy()
  assert.ok(handle)
  assert.ok(initialCell)
  assert.deepEqual(
    [initialScript, initialCalendar, initialCore.clockNative],
    [initialScript, initialScript, initialScript],
  )
  assert.equal(Number.isFinite(anchor), true)
  assert.equal(initialCore.pumpRemainder, 0)
  assert.equal(initialCore.phase, 'idle')
  assert.equal(initialCore.inFlight, null)
  assert.equal(server.timer, null)
  assert.equal(server.movement, null)
  assert.equal(server.paused, false)
  assert.equal(server.checkpointBusy, false)
  assert.equal(manager.entities === registry, true)
  assert.equal(server.ownership.itemView(itemId).parent, null)
  assert.equal(state().frames[0]?.goal, 15)
  assert.equal(actor.npc.flags.has('CheckWield'), false)
  assert.equal(timing.frameIntervalMs, Math.floor(1000 / timing.rawFps) >>> 0)
  let frames = 0,
    acceptedRealMs = 0,
    acceptedAt = anchor,
    movementCalls = 0,
    agendaCalls = 0,
    generatorCalls = 0,
    aiCalls = 0,
    moved = false,
    tileCrossed = false,
    heldSeen = false,
    swept = false,
    completion: ReturnType<typeof snapshot> | null = null,
    sweepWitness: { beforeCallbacks: number; afterCallbacks: number; frame: number } | null = null,
    lastGood: ReturnType<typeof snapshot> | null = null,
    firstActualFault: {
      source: string
      stage: string
      message: string
      stack: string
      rows: PickupPathFaultRow[]
    } | null = null,
    currentStage = 'initial',
    lastDt = 0
  const restores: (() => void)[] = [],
    observerFaults: string[] = [],
    apply = Reflect.apply,
    define = Object.defineProperty,
    descriptor = Object.getOwnPropertyDescriptor,
    remove = Reflect.deleteProperty,
    faultText = (value: unknown) => {
      let message = typeof value === 'string' ? value.slice(0, 1536) : '[nontext fault]',
        stack = ''
      try {
        if (value instanceof Error) {
          message = typeof value.message === 'string' ? value.message.slice(0, 1536) : message
          const trace = value.stack
          if (typeof trace === 'string') stack = trace.slice(0, 2500)
        }
      } catch {}
      return { message, stack }
    },
    captureActual = (source: string, args: unknown[]) => {
      if (firstActualFault) return
      const messages: string[] = [],
        rows: PickupPathFaultRow[] = []
      let stack = ''
      for (let index = 0; index < Math.min(args.length, 4); index++) {
        const value = args[index],
          text = faultText(value)
        messages.push(text.message)
        if (!stack && text.stack) stack = text.stack
        try {
          const found = pickupPathFaultRows(value, 1)
          for (const row of found.rows) {
            if (rows.length >= 8) break
            rows.push(row)
          }
        } catch {}
      }
      firstActualFault = { source, stage: currentStage, message: messages.join('\n').slice(0, 2048), stack, rows }
    },
    call = (stage: string, delegate: Function, receiver: any, args: any[]) => {
      const prior = currentStage
      currentStage = stage
      try {
        return apply(delegate, receiver, args)
      } catch (error) {
        captureActual(stage + ' threw', [error])
        throw error
      } finally {
        currentStage = prior
      }
    },
    observe = (stage: string, body: () => void) => {
      const prior = currentStage
      currentStage = stage
      try {
        body()
      } catch (error) {
        if (observerFaults.length < 8) {
          const text = faultText(error)
          observerFaults.push(stage + ': ' + text.message.slice(0, 384))
          try {
            console.info(
              'NPC_PICKUP_CONTINUOUS_NORMAL_OBSERVER_FAULT ' +
                JSON.stringify({ stage, frame: frames, message: text.message.slice(0, 384), stack: text.stack }),
            )
          } catch {}
        }
      } finally {
        currentStage = prior
      }
    },
    wrap = (owner: any, key: string, body: (delegate: Function, receiver: any, args: any[]) => any) => {
      const own = descriptor(owner, key),
        delegate = owner[key]
      assert.equal(typeof delegate, 'function')
      define(owner, key, {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          return body(delegate, this, args)
        },
      })
      restores.push(() => {
        if (own) define(owner, key, own)
        else remove(owner, key)
      })
    },
    snapshot = (stage: string) => {
      const run = state(),
        scheduler = core(),
        view = server.ownership.itemView(itemId),
        motion: import('../src/server/authority/OriginalNpcMotionSnapshot').OriginalNpcMotionSnapshot =
          selected.options.motion.snapshot(),
        human = agenda()
      assert.ok(view)
      assert.ok(human)
      return {
        stage,
        frame: frames,
        acceptedRealMs,
        scriptClock: server.scripts.clockMs,
        calendarClock: server.calendar.snapshot().clockGameMs,
        nativeClock: scheduler.clockNative,
        pumpRemainder: scheduler.pumpRemainder,
        phase: scheduler.phase,
        inFlight: scheduler.inFlight !== null,
        mainDue: scheduler.main[0]?.dueNative ?? null,
        queue: {
          active: run.active,
          flags: run.flags,
          goals: run.frames.map(frame => frame.goal),
          process: run.process?.phase ?? null,
          origin: run.process?.origin ?? null,
          due: run.dueAnimationMs,
          frameIntervalMs: run.frameIntervalMs,
        },
        humanCells: scheduler.cells
          .filter(cell => cell.subject === HUMAN && cell.lane === 'run')
          .map(cell => ({
            slot: cell.slot,
            generation: cell.generation,
            allocationSerial: cell.allocationSerial,
            lane: cell.lane,
            subject: cell.subject,
          })),
        oldCellEvents:
          scheduler.main.some(sameEvent) ||
          scheduler.pending.some(sameEvent) ||
          (scheduler.inFlight !== null && sameEvent(scheduler.inFlight)),
        retainedTarget: selected.queue.hasRetainedPickupTarget(),
        actor: {
          location: [actor.base.location.x, actor.base.location.y],
          aid: motion.currentAid,
          revision: motion.revision,
          screenOffset: [...motion.locomotion.screenOffset],
          mode: motion.locomotion.mode,
          frame: motion.locomotion.frame,
          due: motion.locomotion.dueGameMs,
          segmentTarget: motion.locomotion.segmentTarget === null ? null : [...motion.locomotion.segmentTarget],
          awaitingCenter: motion.locomotion.awaitingCenter,
          runRequested: motion.runRequested,
          render: server.objectLights.renderState.read(actor),
        },
        item: {
          sameEntity: view.entity === item,
          sameMap: view.map === map,
          parent: view.parent,
          projectedInventory: view.projectedInventory,
          invLocation: view.invLocation,
          location: [item.base.location.x, item.base.location.y],
          flags: [...item.base.flags].sort(),
        },
        checkWield: actor.npc.flags.has('CheckWield'),
        humanCallbacks: human.state.callbacks,
        humanDue: human.state.nextDueGameMs,
        human: entries(HUMAN),
        pc: entries('0'),
        stock: entries(stockId),
        registrySame: manager.entities === registry,
        registrySize: manager.entities.size,
        handleSame: JSON.stringify(server.liveReferences.handleFor(item)) === JSON.stringify(handle),
        resolvedSame: server.liveReferences.resolve(handle)?.entity === item,
        ownershipRevision: server.ownership.lifecycleRevision,
      }
    },
    held = (value: ReturnType<typeof snapshot>) => value.item.parent === HUMAN && value.item.projectedInventory,
    complete = (value: ReturnType<typeof snapshot>) =>
      held(value) &&
      !value.queue.active &&
      value.queue.flags === 0 &&
      value.queue.goals.length === 0 &&
      value.queue.process === null,
    checkHeld = (value: ReturnType<typeof snapshot>) => {
      assert.equal(
        value.item.sameEntity && value.item.sameMap && value.handleSame && value.resolvedSame,
        true,
        'native pickup preserves the actual item/map/current handle',
      )
      assert.equal(held(value), true)
      assert.equal(
        Number.isInteger(value.item.invLocation) && value.item.invLocation >= 0 && value.item.invLocation < 120,
        true,
      )
      assert.equal(value.human.filter(row => row.id === itemId).length, 1)
      assert.deepEqual(value.human.slice(0, -1), originalHuman)
      assert.equal(value.human.at(-1)?.id, itemId)
      assert.equal(
        value.human.every((row, index) => row.slot === index),
        true,
      )
      assert.equal(new Set(value.human.map(row => row.id)).size, value.human.length)
      assert.equal(
        value.pc.some(row => row.id === itemId),
        false,
      )
      assert.deepEqual(value.stock, originalStock)
      assert.deepEqual(value.item.location, spawnPoint)
      assert.deepEqual(value.item.flags, initialFlags)
    },
    checkCompletion = (value: ReturnType<typeof snapshot>) => {
      checkHeld(value)
      assert.equal(complete(value), true)
      assert.deepEqual(value.humanCells, [])
      assert.equal(value.oldCellEvents, false)
      assert.equal(value.retainedTarget, false)
      assert.deepEqual(value.actor.location, spawnPoint)
      assert.equal((value.actor.aid >>> 6) & 31, 0)
      assert.equal((value.actor.aid >>> 14) & 31, 0)
      assert.equal(
        value.queue.frameIntervalMs,
        timing.frameIntervalMs,
        'native final Standing retains its actual clip interval after finish',
      )
      assert.equal(value.actor.mode, null)
      assert.equal(value.actor.frame, 0)
      assert.equal(value.actor.due, null)
      assert.equal(value.actor.segmentTarget, null)
      assert.equal(value.actor.awaitingCenter, false)
      assert.equal(value.actor.runRequested, false)
      assert.equal(
        (value.actor.render & 0x08000000) === 0,
        true,
        'final Standing render bit is clear; no forced render edit or invalidation-count claim',
      )
    },
    record = (stage: string) => {
      const value = snapshot(stage)
      lastGood = value
      if (heldSeen)
        assert.equal(held(value), true, 'once observed held, no later sampled stage may drop or re-pick the target')
      assert.equal(value.registrySame, true, 'ordinary continuation retains the genuine published registry')
      assert.equal(value.registrySize, registry.size)
      assert.equal(value.item.sameEntity && value.item.sameMap && value.handleSame && value.resolvedSame, true)
      moved ||= value.actor.revision > startingMotion.revision
      tileCrossed ||= value.actor.location[0] !== startingLocation[0] || value.actor.location[1] !== startingLocation[1]
      if (held(value)) {
        checkHeld(value)
        if (!heldSeen) {
          heldSeen = true
          console.info(
            'NPC_PICKUP_CONTINUOUS_NORMAL ' +
              JSON.stringify({
                phase: 'held',
                frame: frames,
                clock: value.scriptClock,
                invLocation: value.item.invLocation,
                checkWield: value.checkWield,
              }),
          )
        }
      }
      if (!completion && complete(value)) {
        checkCompletion(value)
        completion = value
        console.info(
          'NPC_PICKUP_CONTINUOUS_NORMAL ' +
            JSON.stringify({
              phase: 'queue-complete',
              frame: frames,
              clock: value.scriptClock,
              StandingInterval: value.queue.frameIntervalMs,
              screenOffset: value.actor.screenOffset,
            }),
        )
      }
      return value
    },
    telemetry = (reason: string, error?: unknown) => {
      let current: ReturnType<typeof snapshot> | null = null
      try {
        current = snapshot('failure')
      } catch {}
      try {
        console.info(
          'NPC_PICKUP_CONTINUOUS_NORMAL_FAILURE ' +
            JSON.stringify({
              reason,
              frame: frames,
              lastDt,
              acceptedAt,
              acceptedRealMs,
              stage: currentStage,
              stopped: server.stopped,
              worldFault: server.worldFault === null ? null : faultText(server.worldFault),
              scriptFault: server.scripts.fault === null ? null : faultText(server.scripts.fault),
              engineFault: server.scripts.engine.failure === null ? null : faultText(server.scripts.engine.failure),
              firstActualFault,
              observerFaults,
              lastGood,
              current,
              oracleFault: error === undefined ? null : faultText(error),
            }),
        )
      } catch {
        console.info(
          'NPC_PICKUP_CONTINUOUS_NORMAL_FAILURE ' +
            JSON.stringify({
              reason,
              frame: frames,
              lastDt,
              acceptedAt,
              acceptedRealMs,
              firstActualFault,
              observerFaults,
              detailUnavailable: true,
            }),
        )
      }
    },
    advance = (dt: number) => {
      assert.equal(Number.isInteger(dt) && dt >= 10 && dt <= 250, true)
      lastDt = dt
      frames++
      acceptedRealMs += dt
      acceptedAt = anchor + acceptedRealMs
      try {
        server.advanceSimulation(acceptedAt)
        if (
          server.stopped ||
          server.worldFault !== null ||
          server.scripts.fault !== null ||
          server.scripts.engine.failure !== null
        ) {
          telemetry('actual normal Server failed before healthy assertion')
          healthy()
        }
        const value = record('frame-return'),
          expected = initialScript + acceptedRealMs * 8
        assert.equal(server.scriptTickAt, acceptedAt)
        assert.deepEqual([value.scriptClock, value.calendarClock, value.nativeClock], [expected, expected, expected])
        assert.equal(value.pumpRemainder, 0)
        healthy()
        assert.deepEqual(observerFaults, [])
        if (frames <= 4 || frames % 16 === 0)
          console.info(
            'NPC_PICKUP_CONTINUOUS_NORMAL ' +
              JSON.stringify({
                phase: 'frame',
                frame: frames,
                dt,
                acceptedRealMs,
                clock: value.scriptClock,
                queue: value.queue,
                itemParent: value.item.parent,
                humanCallbacks: value.humanCallbacks,
                humanDue: value.humanDue,
              }),
          )
      } catch (error) {
        telemetry('normal frame or oracle refused', error)
        throw error
      }
    }
  try {
    wrap(console, 'error', (delegate, receiver, args) => {
      captureActual('console.error', args)
      return apply(delegate, receiver, args)
    })
    wrap(server.scripts.engine, 'diagnostic', (delegate, receiver, args) => {
      captureActual('Script diagnostic', args)
      return apply(delegate, receiver, args)
    })
    wrap(server, 'advanceNativeMovement', (delegate, receiver, args) => {
      movementCalls++
      const result = call('movement', delegate, receiver, args)
      observe('movement-return', () => {
        record('movement-return')
      })
      return result
    })
    wrap(server, 'advanceNpcAgenda', (delegate, receiver, args) => {
      agendaCalls++
      let before: ReturnType<typeof snapshot> | null = null
      observe('agenda-entry', () => {
        before = record('agenda-entry')
      })
      const result = call('agenda', delegate, receiver, args)
      observe('agenda-return', () => {
        const after = record('agenda-return')
        if (before && held(before) && before.checkWield && after.humanCallbacks > before.humanCallbacks) {
          assert.equal(after.humanCallbacks, before.humanCallbacks + 1)
          assert.equal(after.checkWield, false, 'actual due Human Agenda clears CheckWield')
          assert.ok(completion, 'maintenance follows real pickup Queue cleanup')
          checkHeld(after)
          assert.deepEqual(after.actor.location, completion.actor.location)
          assert.deepEqual(
            after.actor.screenOffset,
            completion.actor.screenOffset,
            'Standing accepted offset survives the actual equipment sweep',
          )
          swept = true
          sweepWitness = { beforeCallbacks: before.humanCallbacks, afterCallbacks: after.humanCallbacks, frame: frames }
          console.info(
            'NPC_PICKUP_CONTINUOUS_NORMAL ' + JSON.stringify({ phase: 'agenda-equipment-sweep', ...sweepWitness }),
          )
        }
      })
      return result
    })
    wrap(server, 'advanceOriginalGenerators', (delegate, receiver, args) => {
      generatorCalls++
      return call('generator', delegate, receiver, args)
    })
    wrap(server, 'syncAi', (delegate, receiver, args) => {
      aiCalls++
      return call('ai', delegate, receiver, args)
    })
    record('initial')
    // This selected adjacent fixture previously needed480 accepted real-ms in
    // the component witness.512x50 is broad scenario slack, not a general route
    // theorem and not a changed native event/callback/4096-operation allowance.
    for (let index = 0; index < MAX_PICKUP_FRAMES && !completion; index++) advance(ACTIVE_DT)
    if (!completion) {
      telemetry('finite selected-scenario pickup frame ceiling')
      assert.fail('actual normal pickup did not finish within512 frames/25600 accepted real-ms')
    }
    const beforeSweepReal = acceptedRealMs
    for (let index = 0; index < MAX_SWEEP_FRAMES && !swept; index++) {
      const human = agenda()
      assert.ok(human)
      const due = human.state.nextDueGameMs
      assert.equal(
        typeof due === 'number' && Number.isSafeInteger(due),
        true,
        'actual Human recurring deadline required',
      )
      assert.equal(
        due <= server.scripts.clockMs + MAX_AGENDA_GAME_MS,
        true,
        'native recurring delay is at most5000 game-ms',
      )
      const dt = Math.min(250, Math.max(10, Math.ceil((due - server.scripts.clockMs) / 8)))
      advance(dt)
      assert.equal(acceptedRealMs - beforeSweepReal <= MAX_SWEEP_REAL_MS, true)
    }
    if (!swept) {
      telemetry('finite actual Agenda maintenance deadline ceiling')
      assert.fail('actual Human Agenda did not complete the post-pickup equipment sweep')
    }
    assert.ok(completion)
    assert.ok(sweepWitness)
    assert.equal(moved && tileCrossed, true, 'actual normal frames move the genuine NPC to the dropped endpoint')
    assert.deepEqual([movementCalls, agendaCalls, generatorCalls], [frames, frames, frames])
    assert.equal(aiCalls >= frames, true, 'normal retained/generic AI remains active')
    const final = record('complete')
    checkHeld(final)
    assert.equal(final.checkWield, false)
    assert.equal(final.ownershipRevision > initialOwnershipRevision, true)
    assert.deepEqual(final.actor.location, completion.actor.location)
    assert.deepEqual(final.actor.screenOffset, completion.actor.screenOffset)
    assert.equal(
      server.ownership.groundItems().some((row: { id: string }) => row.id === itemId),
      false,
      'held target leaves the actual ownership ground roster',
    )
    const published: ContinuousPickupPublicGroundObservation | null = server.getSnapshot()
    assert.ok(published, 'actual final public snapshot required')
    assert.equal(
      published.groundItems.some(row => row.id === itemId),
      false,
    )
    assert.equal(
      (published.nativePickupTargets ?? []).some(row => row.id === itemId),
      false,
    )
    assert.equal(
      published.nativeItems.objects.some(row => row.id === itemId && row.state === 'ground'),
      false,
      'known held native item is hidden or absent, never a public ground target',
    )
    const births = json(server.npcBirths.snapshot())
    assert.equal(births.generator.births.length, 1)
    assert.equal(births.retained.length, 1)
    assert.equal(births.retained[0].active, true)
    assert.deepEqual(observerFaults, [])
    healthy()
    console.info(
      'NPC_PICKUP_CONTINUOUS_NORMAL ' +
        JSON.stringify({
          phase: 'complete',
          frames,
          acceptedRealMs,
          pickupCeilingFrames: MAX_PICKUP_FRAMES,
          maintenanceFramesAtMost: MAX_SWEEP_FRAMES,
          maintenanceRealMs: acceptedRealMs - beforeSweepReal,
          movementCalls,
          agendaCalls,
          generatorCalls,
          aiCalls,
          StandingInterval: completion.queue.frameIntervalMs,
          inventoryLocation: final.item.invLocation,
          queueCompletedBeforeAgenda: true,
          actualAgendaSweep: true,
          seededOriginalLcg15: true,
          componentPcPrecondition: true,
          normalFromBoot: false,
          responsivenessAcceptance: false,
        }),
    )
    t.diagnostic(
      'continuous normal Server pickup completed genuine movement, same-item insertion, native Standing and whole Human Queue/cell/retained-target cleanup, then actual due Human Agenda equipment maintenance; all normal services stayed active. Positive seeded integration after explicit component PC/drop setup; no injected fault or normal-from-boot/responsiveness claim',
    )
  } finally {
    for (let index = restores.length - 1; index >= 0; index--) restores[index]!()
  }
}

async function actualSourceFullPickup(
  t: import('node:test').TestContext,
  spawnDelta: 0 | 1,
  autonomousMode:
    | false
    | 'faults'
    | 'full'
    | 'normal-frame'
    | 'registered-frame'
    | 'normal-produced-registered-frame'
    | 'continuous-normal-frame'
    | 'direct-registered-frame'
    | 'first-population-read'
    | 'second-population-boundary'
    | 'common-before-boundary'
    | 'common-after-boundary'
    | 'preflight-after-boundary'
    | 'late-undo-only' = false,
): Promise<void> {
  const continuousNormalFrame = autonomousMode === 'continuous-normal-frame'
  const normalProducedRegisteredFrame = autonomousMode === 'normal-produced-registered-frame' || continuousNormalFrame
  const directRegisteredFrame =
      autonomousMode === 'direct-registered-frame' ||
      autonomousMode === 'first-population-read' ||
      autonomousMode === 'second-population-boundary' ||
      autonomousMode === 'common-before-boundary' ||
      autonomousMode === 'common-after-boundary' ||
      autonomousMode === 'preflight-after-boundary' ||
      autonomousMode === 'late-undo-only',
    autonomousComponents = autonomousMode !== false && !directRegisteredFrame,
    componentPcSetup = autonomousComponents || directRegisteredFrame
  if (autonomousComponents) {
    assert.equal(candidateHostSelected || normalProducedRegisteredFrame, true)
    assert.equal(spawnDelta, 1)
  } else assert.equal(candidateHostSelected, false)
  if (normalProducedRegisteredFrame) {
    assert.equal(normalProducedRegisteredFrameSelected || continuousNormalFrameSelected, true)
    assert.equal(spawnDelta, 1)
  }
  if (directRegisteredFrame) {
    assert.equal(spawnDelta, 1)
    assert.equal(
      directRegisteredFrameSelected ||
        firstPopulationReadSelected ||
        secondPopulationBoundarySelected ||
        commonBeforeBoundarySelected ||
        commonAfterBoundarySelected ||
        preflightAfterBoundarySelected ||
        lateUndoOnlySelected,
      true,
    )
  }
  const approachMaximum = spawnDelta === 0 ? 64 : 128
  let maximum = approachMaximum
  const directory = await fs.mkdtemp(
      path.join(
        root,
        'local-tmp/tests/source-npc-pickup-full-' + (spawnDelta === 0 ? 'same-location' : 'adjacent') + '-',
      ),
    ),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    itemId = MAP + '/Sector/1314/1409/Food/B33607C6-7B14-408E-9806-4190F12A35F4.json',
    stockId = MAP + '/Sector/1314/1409/Container/E31012F0-6F82-11D4-8F1D-00A0CC6511C6.json',
    invocation = {
      scriptId: 'engine:owned-source-npc-pickup-full-' + spawnDelta,
      playerId: '0',
      attacheeId: itemId,
      triggererId: '0',
    }
  let server: any = null,
    socket: import('socket.io-client').Socket | null = null,
    copied = false,
    boundary = 0,
    requested = false,
    saw8 = false,
    saw61 = false,
    sawMoveUpdate = false,
    positive61Path = false,
    tileCrossed = false,
    debit4Rows = 0,
    movementLogs = 0,
    terminalLogs = 0
  const healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
    },
    roster = () => owners(api, server, HUMAN),
    view = () => {
      const row = server.ownership.itemView(itemId)
      assert.ok(row)
      return row
    },
    state = () => api.inspectAuthorityOriginalNpcRunQueue(roster().queue).state,
    entries = (id: string) =>
      server.ownership.inventoryOwnerView(id).entries.map((row: any) => ({ id: row.id, slot: row.slot })),
    wield = () => roster().options.actor.npc.flags.has('CheckWield'),
    projection = () =>
      hash(
        JSON.stringify({
          queue: state(),
          core: server.sourceSpellWorld.animationSchedulerSnapshot(),
          motion: roster().options.motion.snapshot(),
          script: server.scripts.engine.snapshot(),
          ...(autonomousComponents ? { agenda: api.snapshotAuthorityOriginalNpcAgenda(server) } : {}),
          item: {
            parent: view().parent,
            invLocation: view().invLocation,
            projectedInventory: view().projectedInventory,
            location: [view().entity.base.location.x, view().entity.base.location.y],
            offset: [view().entity.base.offset.x, view().entity.base.offset.y],
            flags: [...view().entity.base.flags].sort(),
          },
          human: entries(HUMAN),
          pc: entries('0'),
          stock: entries(stockId),
          npcFlags: server.originalSocial.readFlags(HUMAN).npcFlags,
          render: server.objectLights.renderState.read(roster().options.actor),
        }),
      ),
    includes = (error: unknown, wanted: unknown) => {
      let count = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++count > 32 || depth > 8) return false
        if (value === wanted) return true
        if (value instanceof AggregateError) return value.errors.some((child: unknown) => visit(child, depth + 1))
        if (value instanceof Error) {
          const cause = Object.getOwnPropertyDescriptor(value, 'cause')
          return !!cause && Object.hasOwn(cause, 'value') && visit(cause.value, depth + 1)
        }
        return false
      }
      return visit(error, 0)
    },
    step = (beforeEvent?: (draft: any) => void) => {
      assert.equal(
        boundary < maximum,
        true,
        'full pickup uses its explicit finite genuine event/control boundary ceiling',
      )
      const world = server.sourceSpellWorld,
        elapsedMs = advanceSourceFullIdle(server)
      const prior = state()
      let result: any
      commit(server, draft => {
        beforeEvent?.(draft)
        result = api.stepAuthorityOriginalAnimationEvent(world, draft)
      })
      if (result === null) api.drainAuthorityOriginalAnimationScheduler(world)
      const s = state(),
        core = world.animationSchedulerSnapshot()
      const operation = result?.result?.operation ?? null
      saw8 ||= prior.frames.some((frame: any) => frame.goal === 8) || s.frames.some((frame: any) => frame.goal === 8)
      saw61 ||= prior.frames.some((frame: any) => frame.goal === 61) || s.frames.some((frame: any) => frame.goal === 61)
      positive61Path ||=
        (prior.frames.some((frame: any) => frame.goal === 61) && prior.path.count > 0) ||
        (s.frames.some((frame: any) => frame.goal === 61) && s.path.count > 0)
      sawMoveUpdate ||= operation === '004305D0'
      tileCrossed ||= actor.base.location.x !== pickupOrigin[0] || actor.base.location.y !== pickupOrigin[1]
      if (operation === '00433270') {
        assert.equal(prior.frames.at(-1)?.goal, 61)
        assert.equal(prior.currentState, 9)
        assert.equal(prior.process?.origin, 'event')
        assert.equal(prior.process?.phase, 'callback')
        debit4Rows++
      }
      if (
        boundary < 8 ||
        boundary === maximum - 1 ||
        (!s.active && s.process === null && terminalLogs++ === 0) ||
        (['004305D0', '0042E9B0', '00433270'].includes(operation) && movementLogs++ < 12)
      ) {
        const motion = roster().options.motion.snapshot(),
          aid = motion.currentAid
        console.info(
          'NPC_PICKUP_FULL_SOURCE ' +
            JSON.stringify({
              spawnDelta,
              boundary,
              operation,
              status: result?.result?.status ?? null,
              goals: s.frames.map((frame: any) => frame.goal),
              currentState: s.currentState,
              phase: s.process?.phase ?? null,
              flags: s.flags,
              clockNative: core.clockNative,
              elapsedMs,
              dueNative: s.dueAnimationMs,
              dueDelta: s.dueAnimationMs - core.clockNative,
              frameIntervalMs: s.frameIntervalMs,
              inFlight: core.inFlight?.eventId ?? null,
              path: { count: s.path.count, index: s.path.index, flags: s.path.flags, ownerDepth: s.path.ownerDepth },
              location: [actor.base.location.x, actor.base.location.y],
              aid,
              animation: (aid >>> 6) & 31,
              frame: (aid >>> 14) & 31,
              offset: motion.locomotion.screenOffset,
              dueGameMs: motion.locomotion.dueGameMs,
              awaitingCenter: motion.locomotion.awaitingCenter,
            }),
        )
      }
      boundary++
      healthy()
      return result
    },
    ready = (row: number) => {
      const s = state(),
        core = server.sourceSpellWorld.animationSchedulerSnapshot()
      return (
        s.active &&
        s.frames.length === 2 &&
        s.frames[0].goal === 15 &&
        s.frames[1].goal === 16 &&
        s.currentState === row &&
        s.process?.origin === 'event' &&
        s.process?.phase === 'callback' &&
        core.inFlight !== null
      )
    },
    copiedCensus = async () => {
      assert.deepEqual(await names(dataPath), report.files.map((row: any) => row.path).sort())
      for (const row of report.files)
        if (row.path !== MAP + '/Map.json')
          assert.deepEqual(
            await pin(path.join(dataPath, row.path)),
            { bytes: row.bytes, sha256: row.sha256 },
            'private unchanged Source byte: ' + row.path,
          )
    }
  t.after(async () => {
    try {
      if (socket) {
        socket.removeAllListeners()
        socket.disconnect()
        socket = null
      }
      if (server) {
        await server.stop()
        assert.equal(server.timer, null)
        server = null
      }
      if (copied) await copiedCensus()
      await originalCensus()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await originalCensus()
  await fs.cp(originalData, dataPath, {
    recursive: true,
    errorOnExist: true,
    force: false,
    mode: constants.COPYFILE_FICLONE,
  })
  await copiedCensus()
  copied = true
  const nativeHuman = JSON.parse(await fs.readFile(path.join(originalData, HUMAN), 'utf8')).Base.location,
    mapFile = path.join(dataPath, MAP, 'Map.json'),
    mapDocument = JSON.parse(await fs.readFile(mapFile, 'utf8')),
    mapRest = JSON.stringify({ ...mapDocument, startLocation: null })
  assert.equal(
    Array.isArray(nativeHuman) &&
      nativeHuman.length === 2 &&
      nativeHuman.every((n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n < 0x7ffffffe),
    true,
  )
  // The only copied-data change is owned modern PC spawn policy. Every NPC,
  // item, PRO, MOB, SEC and retail script byte remains identical to the source.
  const spawnPoint = [nativeHuman[0] + 1, nativeHuman[1]]
  mapDocument.startLocation = spawnPoint
  await fs.writeFile(mapFile, JSON.stringify(mapDocument, null, 2) + '\n')
  assert.equal(JSON.stringify({ ...JSON.parse(await fs.readFile(mapFile, 'utf8')), startLocation: null }), mapRest)
  const timing = await source16StandingTiming(dataPath, HUMAN)
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'source-critter-motion-v1' },
    npcRun: { profile: 'source-critter-scripted-movement-v1' },
    ...(autonomousComponents ? { npcAgenda: { profile: 'source-critter-recurring-agenda-v1' } } : {}),
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  let registry = server.world.entityManager.entities
  const setupRegistryRows: { phase: string; sameAsPrevious: boolean; entities: number }[] = [],
    setupRegistry = (phase: string) => {
      const current = server.world.entityManager.entities
      setupRegistryRows.push({ phase, sameAsPrevious: current === registry, entities: current.size })
      registry = current
    }
  const actor = roster().options.actor,
    map = roster().options.map,
    item = view().entity,
    initialFlags = [...item.base.flags].sort()
  let originalHuman = entries(HUMAN),
    originalStock = entries(stockId)
  assert.deepEqual([actor.base.location.x, actor.base.location.y], nativeHuman)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], spawnPoint)
  assert.deepEqual(
    [item.base.type, item.base.prototype, item.item.weight, item.item.magicWeightAdj, view().parent],
    ['Food', 10083, 1, 0, stockId],
  )
  assert.equal(item.base.flags.has('NoBlock'), true)
  assert.equal(view().map === map, true)
  if (!autonomousComponents) {
    commit(server, draft => assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true))
    assert.equal(wield(), false)
    originalHuman = entries(HUMAN)
  } else assert.equal(wield(), true, 'the actual due callback must perform its original initial maintenance')
  setupRegistry('boot')
  const beforeTier = api.readAuthorityOriginalNpcMotionInputs(roster().options.inputs, actor).encumbrance
  let acquired: any, dropped: any
  commit(server, draft => {
    acquired = server.nativeItemTransfers.transfer(itemId, '0', draft, invocation)
  })
  assert.equal(acquired.ok, true)
  assert.equal(acquired.source, 'held')
  setupRegistry('acquired')
  commit(server, draft => {
    dropped = server.nativeItemDrops.drop(itemId, server.player.sourcePath, draft, invocation)
  })
  assert.deepEqual(dropped, { ok: true, deferred: false })
  setupRegistry('dropped')
  assert.equal(view().parent, null)
  assert.equal(view().projectedInventory, false)
  assert.deepEqual([item.base.location.x, item.base.location.y], spawnPoint)
  assert.deepEqual(
    [...item.base.flags].sort(),
    initialFlags.filter((name: string) => name !== 'Inventory'),
  )
  // Vacate the actual dropped tile via public PC movement, never hide the PC or
  // move the NPC/item through a fixture edit. Both scenarios boot on the
  // valid adjacent tile; delta0 later uses actual goal7 to reach the dropped tile.
  socket = io(connection.url, {
    auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
    autoConnect: false,
    reconnection: false,
    forceNew: true,
    transports: ['websocket'],
    timeout: 5000,
  })
  await new Promise<void>((resolve, reject) => {
    const connected = () => {
        socket!.off('connect_error', failed)
        resolve()
      },
      failed = (error: Error) => {
        socket!.off('connect', connected)
        reject(error)
      }
    socket!.once('connect', connected)
    socket!.once('connect_error', failed)
    socket!.connect()
  })
  const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
  assert.equal(joined.ok, true)
  let commandId = joined.nextCommandId ?? 1,
    accepted: any = null
  for (const delta of [
    [1, 0],
    [1, 1],
    [0, 1],
    [0, -1],
    [1, -1],
    [-1, 1],
    [-1, -1],
    [-1, 0],
  ]) {
    const snapshot = server.getSnapshot(),
      target = [spawnPoint[0] + delta[0]!, spawnPoint[1] + delta[1]!],
      ack = await socket.timeout(20000).emitWithAck('authority:command', {
        version: api.PROTOCOL_VERSION,
        id: commandId++,
        actorId: '0',
        type: 'move',
        target,
        ...(snapshot.travel ? { mapEpoch: snapshot.mapEpoch } : {}),
      })
    if (ack.ok) {
      assert.equal(ack.status, 'accepted')
      assert.deepEqual(ack.path, [spawnPoint, target])
      accepted = ack
      break
    }
    assert.equal(ack.code, 'BLOCKED', 'only ordinary blocked public adjacent moves may try the next native neighbor')
    healthy()
  }
  assert.ok(accepted, 'the real original dropped tile has a public PC exit')
  // The optional candidate witness drives real service components separately.
  // It is not a normal advanceSimulation/birth/AI acceptance test: no service
  // is replaced, and the actual due callbacks below retain original order.
  for (let i = 0; server.movement && i < 32; i++) {
    if (componentPcSetup) server.advanceNativeMovement(250)
    else server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt + 250))
    await new Promise<void>(resolve => setImmediate(resolve))
    healthy()
  }
  assert.equal(server.movement, null)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], accepted.path.at(-1))
  setupRegistry('pc-walk-complete')
  console.info('NPC_PICKUP_SETUP_REGISTRIES ' + JSON.stringify({ spawnDelta, rows: setupRegistryRows }))
  // Equipment maintenance and native stock removal have already happened.
  // Pickup must preserve THIS actual ordered list and append its one new item.
  originalHuman = entries(HUMAN)
  originalStock = entries(stockId)
  assert.equal(
    server.player.base.location.x === spawnPoint[0] && server.player.base.location.y === spawnPoint[1],
    false,
  )
  assert.deepEqual([actor.base.location.x, actor.base.location.y], nativeHuman)
  assert.deepEqual([item.base.location.x, item.base.location.y], spawnPoint)
  // Same-location pickup needs a genuine centered NPC on the actual dropped
  // endpoint. Occupied PC spawn is forbidden, so first use the original shared
  // goal7 producer and its actual common event/goal5 locomotion/cleanup path.
  // This separate bounded setup creates no synthetic frame/pose/Off override.
  if (spawnDelta === 0) {
    assert.equal(actor.base.location.x === spawnPoint[0] && actor.base.location.y === spawnPoint[1], false)
    let acceptedNear = false,
      setupBoundaries = 0,
      setupSaw7 = false,
      setupSaw5 = false,
      setupSawUpdate = false,
      setupTileCrossed = false,
      setupComplete = false,
      setupMoveLogs = 0,
      setupTerminalLogs = 0
    commit(server, draft => {
      acceptedNear = api.requestAuthorityOriginalNpcMoveNearShared(
        roster().queue,
        { low: spawnPoint[1], high: spawnPoint[0] },
        1,
        draft,
      )
    })
    assert.equal(acceptedNear, true)
    assert.equal(state().frames[0].goal, 7)
    // Source176 witnessed centered walking at126/pop-cleanup127. Reserve32
    // further boundaries for the real5/7 cleanup before the separate pickup.
    for (; setupBoundaries < 160; ) {
      const world = server.sourceSpellWorld,
        before = state(),
        beforeCore = world.animationSchedulerSnapshot()
      if (!before.active && before.process === null && beforeCore.inFlight === null) {
        setupComplete = true
        break
      }
      setupSaw7 ||= before.frames.some((frame: any) => frame.goal === 7)
      setupSaw5 ||= before.frames.some((frame: any) => frame.goal === 5)
      const elapsedMs = advanceSourceFullIdle(server)
      let event: any
      commit(server, draft => {
        event = api.stepAuthorityOriginalAnimationEvent(world, draft)
      })
      if (event === null) api.drainAuthorityOriginalAnimationScheduler(world)
      const current = state(),
        core = world.animationSchedulerSnapshot(),
        operation = event?.result?.operation ?? null
      setupSaw7 ||= current.frames.some((frame: any) => frame.goal === 7)
      setupSaw5 ||= current.frames.some((frame: any) => frame.goal === 5)
      setupSawUpdate ||= operation === '004305D0'
      setupTileCrossed ||= actor.base.location.x !== nativeHuman[0] || actor.base.location.y !== nativeHuman[1]
      if (
        setupBoundaries < 4 ||
        setupBoundaries === 159 ||
        (!current.active && current.process === null && setupTerminalLogs++ === 0) ||
        (['004305D0', '0042E9B0'].includes(operation) && setupMoveLogs++ < 12)
      ) {
        const motion = roster().options.motion.snapshot(),
          aid = motion.currentAid
        console.info(
          'NPC_PICKUP_SAME_LOCATION_PRELUDE ' +
            JSON.stringify({
              boundary: setupBoundaries,
              operation,
              goals: current.frames.map((frame: any) => frame.goal),
              currentState: current.currentState,
              phase: current.process?.phase ?? null,
              clockNative: core.clockNative,
              elapsedMs,
              dueNative: current.dueAnimationMs,
              dueDelta: current.dueAnimationMs - core.clockNative,
              frameIntervalMs: current.frameIntervalMs,
              inFlight: core.inFlight?.eventId ?? null,
              path: {
                count: current.path.count,
                index: current.path.index,
                flags: current.path.flags,
                ownerDepth: current.path.ownerDepth,
              },
              location: [actor.base.location.x, actor.base.location.y],
              aid,
              animation: (aid >>> 6) & 31,
              frame: (aid >>> 14) & 31,
              offset: motion.locomotion.screenOffset,
              dueGameMs: motion.locomotion.dueGameMs,
              awaitingCenter: motion.locomotion.awaitingCenter,
            }),
        )
      }
      setupBoundaries++
      healthy()
    }
    // Natural slot cleanup releases its event before the common pump closes.
    // The next constructor belongs BETWEEN pumps, so use the genuine drain.
    const completedState = state(),
      completedCore = server.sourceSpellWorld.animationSchedulerSnapshot()
    if (
      !completedState.active &&
      completedState.process === null &&
      completedCore.inFlight === null &&
      completedCore.phase === 'pumping'
    )
      api.drainAuthorityOriginalAnimationScheduler(server.sourceSpellWorld)
    const setupState = state(),
      setupCore = server.sourceSpellWorld.animationSchedulerSnapshot(),
      setupMotion = roster().options.motion.snapshot()
    assert.equal(setupCore.phase, 'idle', 'finish the actual prelude pump before a new ordinary pickup constructor')
    if (!setupState.active && setupState.process === null && setupCore.inFlight === null) setupComplete = true
    assert.equal(
      setupComplete,
      true,
      'bounded actual goal7 prelude fully releases its selected event/stack before new15',
    )
    assert.deepEqual(
      { setupSaw7, setupSaw5, setupSawUpdate, setupTileCrossed },
      { setupSaw7: true, setupSaw5: true, setupSawUpdate: true, setupTileCrossed: true },
    )
    assert.deepEqual(
      [actor.base.location.x, actor.base.location.y],
      spawnPoint,
      'real goal7/5 moved the NPC to the real loose item endpoint',
    )
    assert.equal(setupState.active, false)
    assert.equal(setupState.process, null)
    assert.deepEqual(setupState.frames, [])
    assert.equal(setupCore.inFlight, null)
    assert.equal(
      setupCore.cells.some((cell: any) => cell.subject === HUMAN),
      false,
    )
    assert.equal(setupMotion.locomotion.mode, null)
    assert.equal(setupMotion.locomotion.dueGameMs, null)
    assert.equal(setupMotion.locomotion.segmentTarget, null)
    assert.deepEqual(setupMotion.locomotion.screenOffset, [0, 0])
    assert.equal(setupMotion.locomotion.awaitingCenter, false)
    assert.equal(setupMotion.runRequested, false)
    assert.equal((setupMotion.currentAid >>> 6) & 31, 0)
    assert.equal((setupMotion.currentAid >>> 14) & 31, 0)
    assert.equal(view().parent, null)
    assert.equal(view().projectedInventory, false)
    assert.equal(view().entity === item, true)
    assert.equal(view().map === map, true)
    assert.deepEqual([item.base.location.x, item.base.location.y], spawnPoint)
    assert.equal(server.world.entityManager.entities === registry, true)
    assert.deepEqual(entries(HUMAN), originalHuman)
    assert.equal(wield(), false)
    t.diagnostic(
      'genuine goal7 same-location prelude ' +
        JSON.stringify({ setupBoundaries, setupSaw7, setupSaw5, setupSawUpdate, setupTileCrossed }),
    )
  }
  // Pickup's separate64/128 ceiling starts only AFTER completed setup. Native
  // callback budgets and the existing64-bound prefix test remain unchanged.
  const pickupOrigin = [actor.base.location.x, actor.base.location.y]
  // Pin the ACTUAL request-time registry, after all legitimate player setup.
  assert.equal(
    server.world.entityManager.entities === registry,
    true,
    'completed setup/prelude keeps its current committed registry',
  )
  const clock = server.sourceSpellWorld.animationSchedulerSnapshot().clockNative
  if (normalProducedRegisteredFrame) {
    produceSourcePickupInNormalAgendaFrame(t, server, itemId, spawnPoint, healthy)
    requested = state().frames[0]?.goal === 15
    registry = server.world.entityManager.entities
    originalHuman = entries(HUMAN)
    originalStock = entries(stockId)
  } else if (!autonomousComponents)
    commit(server, draft => {
      requested = api.requestAuthorityOriginalNpcPickup(server.sourceSpellWorld, actor, item, draft) === 1
    })
  else {
    // Genuine old goal7 makes maintenance notify its actual slot80. The real
    // A8F90 constructor must cancel/reverse-clean/free it, retaining all Motion.
    commit(server, draft =>
      assert.equal(
        api.requestAuthorityOriginalNpcMoveNearShared(
          roster().queue,
          { low: spawnPoint[1], high: spawnPoint[0] },
          1,
          draft,
        ),
        true,
      ),
    )
    const oldCell = api.readAuthorityOriginalNpcRunGoalSlot(roster().queue, server.sourceSpellWorld, null).commonCell
      .key
    assert.equal(state().frames[0].goal, 7)
    commit(server, draft => {
      assert.equal(draft.randomProfile(), 'original-lcg15-v1')
      draft.seedOriginalRandom(0xf767031e)
    })
    const schedule = () => json(api.snapshotAuthorityOriginalNpcAgenda(server)),
      due = () =>
        schedule()
          .actors.map((row: any, index: number) => ({ row, index }))
          .filter(
            (entry: any) =>
              entry.row.state.nextDueGameMs !== null && entry.row.state.nextDueGameMs <= server.scripts.clockMs,
          )
          .sort((a: any, b: any) => a.row.state.nextDueGameMs - b.row.state.nextDueGameMs || a.index - b.index)[0]?.row,
      actualCallback = (id: string) => {
        const started = performance.now(),
          mark = (phase: string) =>
            console.info(
              'NPC_PICKUP_COMPONENT_CALLBACK ' +
                JSON.stringify({ id, phase, elapsedMs: Math.round(performance.now() - started) }),
            )
        mark('prepare')
        const prepared = api.prepareAuthorityOriginalNpcAgendaDueCallback(server, id)
        assert.ok(prepared)
        mark('commit')
        prepared.commit()
        mark('effects')
        prepared.flushEffects()
        assert.deepEqual(prepared.publicationErrors, [])
        healthy()
        mark('done')
      }
    assert.equal(
      schedule().actors.every((row: any) => row.state.callbacks === 0),
      true,
    )
    assert.equal(due()?.id, HALF, 'actual first due tie follows the Source roster')
    actualCallback(HALF)
    assert.equal(due()?.id, HUMAN, 'actual Human follows Half at its same original deadline')
    const callbackImage = () =>
      hash(
        JSON.stringify({
          projection: projection(),
          references: server.liveReferences.snapshot(),
          referenceDiagnostics: server.liveReferences.objectIdDiagnostics(),
          resources: server.resources.snapshot(),
          calendar: server.calendar.snapshot(),
          gear: server.ownership.inventoryOwnerView(HUMAN).entries.map((entry: any) => {
            const gear = server.ownership.itemView(entry.id)
            return {
              id: entry.id,
              slot: entry.slot,
              parent: gear.parent,
              invLocation: gear.invLocation,
              flags: [...gear.entity.base.flags].sort(),
            }
          }),
        }),
      )
    if (autonomousMode === 'faults') {
      const pathDescriptor = Object.getOwnPropertyDescriptor(item, 'sourcePath')
      assert.ok(
        pathDescriptor && Object.hasOwn(pathDescriptor, 'value') && pathDescriptor.value === itemId,
        'actual recipe Food owns its canonical sourcePath DATA',
      )
      assert.equal(
        pathDescriptor.configurable,
        true,
        'this genuine recipe-template Food must support the adversarial accessor domain; never weaken a fixed descriptor',
      )
      const beforePath = callbackImage(),
        beforePathRegistry = server.world.entityManager.entities,
        beforePathReference = server.liveReferences.allocationRevision(),
        beforePathResource = api.readAuthorityResourceRevision(server.resources),
        engine = server.scripts.engine,
        diagnosticOwn = Object.getOwnPropertyDescriptor(engine, 'diagnostic'),
        diagnostic = engine.diagnostic
      let semanticPathReads = 0,
        metadataPathRefusals = 0,
        pathDiagnosticCalls = 0,
        pathDiagnosticTruncated = false,
        pathDiagnosticObserverFault = false
      const pathObservedFaults: PickupPathFaultRow[] = []
      // Keep canonical accessor semantics. The actual ActorMetadata identity
      // census rejects its descriptor before AI selection; checker coverage is
      // explicitly unwitnessed, so no stack-dependent getter redirect is used.
      Object.defineProperty(item, 'sourcePath', {
        configurable: true,
        enumerable: pathDescriptor.enumerable,
        get() {
          semanticPathReads++
          return itemId
        },
      })
      Object.defineProperty(engine, 'diagnostic', {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          try {
            pathDiagnosticCalls++
            if (pathDiagnosticCalls <= 16 && pathObservedFaults.length < 128) {
              const result = pickupPathFaultRows(args[0], pathDiagnosticCalls)
              pathDiagnosticTruncated ||= result.truncated
              for (let index = 0; index < result.rows.length; index++) {
                if (pathObservedFaults.length >= 128) {
                  pathDiagnosticTruncated = true
                  break
                }
                const row = result.rows[index]!
                pathFaultAppend(pathObservedFaults, row)
                if (
                  row.message === 'Original actor metadata: native allocation identity DATA required' &&
                  row.code === 'UNSUPPORTED_OPERATION'
                )
                  metadataPathRefusals++
              }
            } else pathDiagnosticTruncated = true
          } catch {
            pathDiagnosticObserverFault = true
          }
          return pathFaultApply(diagnostic, this, args)
        },
      })
      try {
        assert.throws(
          () => actualCallback(HUMAN),
          (error: unknown) => {
            const publicRows = pickupPathFaultRows(error, 0),
              root = publicRows.rows[0],
              accepted = root?.code === 'SCRIPT_FAILED' && metadataPathRefusals > 0 && !pathDiagnosticObserverFault
            if (!accepted)
              console.info(
                'NPC_PICKUP_SOURCE_PATH_UNEXPECTED_FAULT ' +
                  JSON.stringify({
                    publicRows: publicRows.rows,
                    observedRows: pathObservedFaults,
                    diagnosticCalls: pathDiagnosticCalls,
                    truncated: publicRows.truncated || pathDiagnosticTruncated,
                    observerFault: pathDiagnosticObserverFault,
                    checkerAdversarialWitness: false,
                    limits: { nodes: 128, depth: 24, aggregateChildren: 16, messageChars: 768 },
                    diagnosticOnly: true,
                    functionalAcceptance: false,
                  }),
              )
            return accepted
          },
        )
      } finally {
        Object.defineProperty(item, 'sourcePath', pathDescriptor)
        if (diagnosticOwn) Object.defineProperty(engine, 'diagnostic', diagnosticOwn)
        else Reflect.deleteProperty(engine, 'diagnostic')
      }
      assert.equal(
        metadataPathRefusals > 0,
        true,
        'the actual heartbeat ActorMetadata global identity census refuses the Food accessor descriptor',
      )
      assert.equal(
        pathDiagnosticObserverFault,
        false,
        'bounded pre-wrap error observation must not alter diagnostic execution',
      )
      assert.deepEqual(Object.getOwnPropertyDescriptor(item, 'sourcePath'), pathDescriptor)
      assert.equal(callbackImage(), beforePath, 'failed preparation leaves all callback scalar images unchanged')
      assert.equal(server.world.entityManager.entities === beforePathRegistry, true)
      assert.equal(server.liveReferences.allocationRevision() === beforePathReference, true)
      assert.equal(
        api.readAuthorityResourceRevision(server.resources),
        beforePathResource,
        'preparation refusal applies no Resource participant',
      )
      assert.equal(due()?.id, HUMAN)
      assert.equal(state().frames[0].goal, 7)
      assert.equal(
        api.readAuthorityOriginalNpcRunGoalSlot(roster().queue, server.sourceSpellWorld, null).commonCell.key,
        oldCell,
      )
      healthy()
      t.diagnostic(
        'genuine ActorMetadata identity DATA census refused configurable recipe Food sourcePath accessor before AI selection; semantic reads=' +
          semanticPathReads +
          '; Host checker adversarial witness remains unavailable',
      )
      const beforeCallback = callbackImage(),
        beforeReferenceRevision = server.liveReferences.allocationRevision(),
        beforeResourceRevision = api.readAuthorityResourceRevision(server.resources),
        beforeRegistry = server.world.entityManager.entities,
        beforeGearFlags = server.ownership.inventoryOwnerView(HUMAN).entries.map((entry: any) => ({
          id: entry.id,
          flags: server.ownership.itemView(entry.id).entity.base.flags,
        })),
        callbackHost = server.scripts.engine.host,
        prior = Object.getOwnPropertyDescriptor(callbackHost, 'prepareFinalizedWorld'),
        delegate = callbackHost.prepareFinalizedWorld,
        late = new Error('owned actual maintenance+capture+pickup late apply fault')
      let applied = 0
      Object.defineProperty(callbackHost, 'prepareFinalizedWorld', {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          const real = Reflect.apply(delegate, this, args) as any
          assert.ok(real)
          return {
            rollbackBarrier: true,
            preflightApply() {
              real.preflightApply()
            },
            apply() {
              real.apply()
              applied++
              const current = api.readAuthorityOriginalNpcRunPrioritySlot(
                roster().queue,
                server.sourceSpellWorld,
                args[0],
                'applied',
              )
              assert.equal(current.rootGoal, 15)
              assert.equal(current.flags, 0x4001)
              assert.equal(current.cell.key === oldCell, false)
              assert.equal(wield(), false)
              assert.equal(view().parent, null)
              throw late
            },
            preflightRollback() {
              real.preflightRollback()
            },
            rollback() {
              real.rollback()
            },
            publish() {
              real.publish()
            },
            discard() {
              real.discard()
            },
          }
        },
      })
      try {
        assert.throws(
          () => actualCallback(HUMAN),
          (error: unknown) => includes(error, late),
        )
      } finally {
        if (prior) Object.defineProperty(callbackHost, 'prepareFinalizedWorld', prior)
        else Reflect.deleteProperty(callbackHost, 'prepareFinalizedWorld')
      }
      assert.equal(applied, 1)
      assert.equal(
        callbackImage(),
        beforeCallback,
        'actual gear, Social, CAP/cache/current IDs, resources, old7 cleanup/Motion, timers and RNG rewind together',
      )
      const resourceParts = beforeResourceRevision.split('/'),
        resourceRevision = Number(resourceParts[1])
      assert.equal(resourceParts.length, 4)
      assert.equal(
        Number.isSafeInteger(resourceRevision) && resourceRevision >= 0 && Number.isSafeInteger(resourceRevision + 2),
        true,
      )
      assert.equal(server.liveReferences.allocationRevision() === beforeReferenceRevision, true)
      assert.equal(
        api.readAuthorityResourceRevision(server.resources),
        [resourceParts[0], String(resourceRevision + 2), resourceParts[2], resourceParts[3]].join('/'),
      )
      assert.equal(server.world.entityManager.entities === beforeRegistry, true)
      assert.equal(
        beforeGearFlags.every((row: any) => server.ownership.itemView(row.id).entity.base.flags === row.flags),
        true,
        'actual original gear Flags allocations restore',
      )
      healthy()
    }
    assert.equal(due()?.id, HUMAN)
    actualCallback(HUMAN)
    requested = state().frames[0]?.goal === 15
    assert.equal(
      api.readAuthorityOriginalNpcRunGoalSlot(roster().queue, server.sourceSpellWorld, null).commonCell.key === oldCell,
      false,
    )
    assert.equal(schedule().actors.find((row: any) => row.id === HUMAN).state.callbacks, 1)
    assert.equal(wield(), false)
    originalHuman = entries(HUMAN)
    originalStock = entries(stockId)
    // Drain the remaining actual due heads in order. This is a bounded service
    // fixture, not a claim that ordinary generator/birth joins are implemented.
    if (autonomousMode === 'full' || autonomousMode === 'registered-frame') {
      for (let i = 0; i < 3 && due(); i++) {
        const next = due()!
        assert.notEqual(next.id, HUMAN)
        actualCallback(next.id)
      }
      assert.equal(due(), undefined)
    }
    t.diagnostic(
      'genuine candidate A8F90 and mixed callback passed; separate component drivers, no normal generator/birth/AI runtime acceptance',
    )
  }
  assert.equal(requested, true)
  assert.equal(
    server.world.entityManager.entities === registry,
    true,
    'pickup constructor retains its exact request registry',
  )
  assert.deepEqual([state().frames[0].goal, state().flags, state().dueAnimationMs], [15, 0x4001, clock + 5])
  if (continuousNormalFrame) {
    completeSourcePickupThroughNormalServerFrames(
      t,
      server,
      { itemId, stockId, spawnPoint, originalHuman, originalStock, initialFlags, timing, registry },
      healthy,
    )
    return
  }
  if (autonomousMode === 'normal-frame') {
    diagnoseSourceRetainedPickupNormalFrame(t, server, itemId, projection)
    return
  }
  if (autonomousMode === 'late-undo-only') {
    diagnoseSourceRetainedPickupNormalFrame(
      t,
      server,
      itemId,
      projection,
      true,
      'direct-original-constructor',
      false,
      false,
      false,
      false,
      false,
      true,
    )
    healthy()
    console.info(
      'NPC_PICKUP_LATE_UNDO_ONLY ' +
        JSON.stringify({ completed: true, producer: 'direct-original-constructor', retry: false, pickupTail: false }),
    )
    return
  }
  if (autonomousMode === 'preflight-after-boundary') {
    diagnoseSourceRetainedPickupNormalFrame(
      t,
      server,
      itemId,
      projection,
      false,
      'direct-original-constructor',
      false,
      false,
      false,
      false,
      true,
    )
    healthy()
    return
  }
  if (autonomousMode === 'common-after-boundary') {
    diagnoseSourceRetainedPickupNormalFrame(
      t,
      server,
      itemId,
      projection,
      false,
      'direct-original-constructor',
      false,
      false,
      false,
      true,
    )
    healthy()
    return
  }
  if (autonomousMode === 'common-before-boundary') {
    diagnoseSourceRetainedPickupNormalFrame(
      t,
      server,
      itemId,
      projection,
      false,
      'direct-original-constructor',
      false,
      false,
      true,
    )
    healthy()
    return
  }
  if (autonomousMode === 'second-population-boundary') {
    diagnoseSourceRetainedPickupNormalFrame(
      t,
      server,
      itemId,
      projection,
      false,
      'direct-original-constructor',
      false,
      true,
    )
    healthy()
    return
  }
  if (autonomousMode === 'first-population-read') {
    diagnoseSourceRetainedPickupNormalFrame(t, server, itemId, projection, false, 'direct-original-constructor', true)
    healthy()
    return
  }
  if (autonomousMode === 'registered-frame' || directRegisteredFrame) {
    diagnoseSourceRetainedPickupNormalFrame(
      t,
      server,
      itemId,
      projection,
      true,
      directRegisteredFrame ? 'direct-original-constructor' : 'seeded-component',
    )
    registry = server.world.entityManager.entities
    healthy()
  }
  if (autonomousMode === 'faults') {
    assert.equal(view().parent, null)
    assert.equal(wield(), false)
    healthy()
    t.diagnostic(
      'constructor faults mode stops after genuine maintained15 registration; no goal16/effect/full-pipeline claim',
    )
    return
  }
  while (!ready(0) && boundary < maximum) step()
  assert.equal(ready(0), true, 'actual root15 LOCATION selector reaches its pending goal16 effect callback')
  // Witness171 reached this boundary at128 after all11 real walking frames.
  // Bound approach and the NEW effect/finalART/whole-stack tail separately.
  const approachBoundaries = boundary
  maximum = approachBoundaries + 64
  assert.deepEqual(
    [actor.base.location.x, actor.base.location.y],
    spawnPoint,
    'real native movement reaches the actual dropped endpoint before16',
  )
  if (spawnDelta === 1)
    assert.deepEqual(
      { saw8, saw61, positive61Path, sawMoveUpdate, tileCrossed },
      { saw8: true, saw61: true, positive61Path: true, sawMoveUpdate: true, tileCrossed: true },
      'adjacent pickup traverses actual8/61, positive native path,4305D0 and committed tile crossing',
    )
  else
    assert.deepEqual(
      { saw8, saw61, sawMoveUpdate, tileCrossed },
      { saw8: false, saw61: false, sawMoveUpdate: false, tileCrossed: false },
      'same-location pickup uses actual direct15 to16 continuation',
    )
  assert.equal(view().parent, null)
  assert.equal(wield(), false)
  source16RejectExtraItemPartition(server, HUMAN, itemId, step, projection, () => ready(0), healthy)
  const goalSlot = api.readAuthorityOriginalNpcRunGoalSlot(roster().queue, server.sourceSpellWorld, null),
    commonKey = goalSlot.commonCell.key,
    beforeEffect = projection(),
    beforeEffectFlags = state().flags,
    host = server.scripts.engine.host,
    descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
    delegate = host.prepareFinalizedWorld,
    fault = new Error('owned actual goal16 insertion late apply fault')
  let effected = 0
  Object.defineProperty(host, 'prepareFinalizedWorld', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      const actual = Reflect.apply(delegate, this, args) as any
      assert.ok(actual)
      return {
        rollbackBarrier: true,
        preflightApply() {
          actual.preflightApply()
        },
        apply() {
          actual.apply()
          effected++
          const current = api.readAuthorityOriginalNpcRunPrioritySlot(
            roster().queue,
            server.sourceSpellWorld,
            args[0],
            'applied',
          )
          assert.equal(current.cell.key === commonKey, true)
          assert.equal(current.rootGoal, 15)
          assert.equal(current.flags, (beforeEffectFlags | 0x80) >>> 0)
          assert.equal(view().parent, HUMAN)
          assert.equal(view().projectedInventory, true)
          assert.equal(wield(), true)
          throw fault
        },
        preflightRollback() {
          actual.preflightRollback()
        },
        rollback() {
          actual.rollback()
        },
        publish() {
          actual.publish()
        },
        discard() {
          actual.discard()
        },
      }
    },
  })
  try {
    assert.throws(
      () => step(),
      (error: unknown) => includes(error, fault),
    )
  } finally {
    if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
    else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
  }
  assert.equal(effected, 1)
  assert.equal(
    projection(),
    beforeEffect,
    'native Get4/link/Pickup/CheckWield/Queue80/Insert21 and event rollback together',
  )
  assert.equal(ready(0), true)
  healthy()
  const effect = step()
  assert.equal(effect?.result?.operation, '0042A9B0')
  assert.equal(view().entity === item, true)
  assert.equal(view().map === map, true)
  assert.equal(server.world.entityManager.entities === registry, true)
  assert.equal(view().parent, HUMAN)
  assert.equal(view().projectedInventory, true)
  assert.equal(Number.isInteger(view().invLocation) && view().invLocation >= 0 && view().invLocation < 120, true)
  const insertedLocation = view().invLocation
  assert.deepEqual(entries(HUMAN).slice(0, -1), originalHuman)
  assert.equal(entries(HUMAN).at(-1).id, itemId)
  assert.equal(
    entries(HUMAN).every((row: any, index: number) => row.slot === index),
    true,
  )
  assert.equal(
    entries('0').some((row: any) => row.id === itemId),
    false,
  )
  assert.equal(
    entries(stockId).some((row: any) => row.id === itemId),
    false,
  )
  assert.equal(wield(), true)
  assert.equal(state().flags, (beforeEffectFlags | 0x80) >>> 0)
  assert.equal(
    api.readAuthorityOriginalNpcRunGoalSlot(roster().queue, server.sourceSpellWorld, null).commonCell.key === commonKey,
    true,
  )
  assert.equal(api.readAuthorityOriginalNpcMotionInputs(roster().options.inputs, actor).encumbrance, beforeTier)
  while (!source16Ready(api, server, HUMAN) && boundary < maximum) step()
  assert.equal(source16Ready(api, server, HUMAN), true)
  source16FinalArtWithLateUndo(api, server, HUMAN, timing, step, projection, includes)
  while (boundary < maximum) {
    const current = state(),
      core = server.sourceSpellWorld.animationSchedulerSnapshot()
    if (!current.active && current.process === null && core.inFlight === null) break
    step()
  }
  const complete = state(),
    core = server.sourceSpellWorld.animationSchedulerSnapshot()
  assert.equal(complete.active, false)
  assert.equal(complete.process, null)
  assert.deepEqual(complete.frames, [])
  assert.equal(complete.flags, 0)
  assert.equal(core.inFlight, null)
  assert.equal(
    core.cells.some((cell: any) => cell.subject === HUMAN),
    false,
  )
  assert.equal(view().parent, HUMAN)
  assert.equal(view().invLocation, insertedLocation)
  assert.equal(view().projectedInventory, true)
  assert.equal(server.world.entityManager.entities === registry, true)
  assert.equal(view().map === map, true)
  assert.deepEqual(
    [actor.base.location.x, actor.base.location.y],
    spawnPoint,
    'only actual native movement determined the final NPC LOCATION',
  )
  assert.equal(wield(), true, 'native CheckWield survives until the following actual equipment maintenance')
  commit(server, draft => assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true))
  assert.equal(wield(), false)
  assert.equal(view().parent, HUMAN)
  assert.equal(view().invLocation, insertedLocation)
  assert.deepEqual(entries(HUMAN).slice(0, -1), originalHuman)
  assert.deepEqual(
    entries(stockId),
    originalStock,
    'pickup/sweep never reorders the already removed-from stock inventory',
  )
  assert.equal(state().active, false)
  assert.equal(state().process, null)
  healthy()
  t.diagnostic(
    'full native pickup ' +
      JSON.stringify({
        spawnDelta,
        boundaries: boundary,
        approachBoundaries,
        tailBoundaries: boundary - approachBoundaries,
        maximum,
        saw8,
        saw61,
        positive61Path,
        sawMoveUpdate,
        tileCrossed,
        debit4Rows,
        rawStandingFps: timing.rawFps,
        frameIntervalMs: timing.frameIntervalMs,
        inventoryLocation: insertedLocation,
        goalsComplete: true,
      }),
  )
}

test(
  'actual same-location Source Food completes native goal15 to16 insertion, final Standing, whole-stack cleanup and following equipment sweep',
  { skip: !selected, timeout: 180000 },
  t => actualSourceFullPickup(t, 0),
)
test(
  'actual adjacent Source Food completes native goal15 through8 and61 movement to16 insertion, final Standing and whole-stack cleanup',
  { skip: !selected, timeout: 180000 },
  t => actualSourceFullPickup(t, 1),
)

// APPEND-ONLY actual Source test helper. The caller must first reach genuine
// root15/child16:0/event/callback via real request and common scheduler owners.
// It receives no callback permit and creates no frame, target or Source grant.
// Root changes its existing local step to accept optional beforeEvent(draft),
// invoking that body in the SAME real prepareDraft immediately before the
// ordinary stepAuthorityOriginalAnimationEvent(world,draft) call.
function source16RejectExtraItemPartition(
  server: any,
  human: string,
  itemId: string,
  step: (beforeEvent?: (draft: any) => void) => unknown,
  projection: () => string,
  ready: () => boolean,
  healthy: () => void,
): void {
  assert.equal(ready(), true, 'the partition refusal probe starts at the genuine pending16:0 callback')
  const before = projection(),
    registry = server.world.entityManager.entities,
    observed = {
      allocations: 0,
      sealed: 0,
      discarded: 0,
      applied: 0,
      rolledBack: 0,
      published: 0,
      stagedInsertion: false,
    }
  assert.equal(server.ownership.itemView(itemId)?.parent, null)
  assert.throws(
    () =>
      step((draft: any) => {
        // This is an ordinary owned zero-allocation contributor to the ACTUAL
        // ItemTransactions coordinator. Its real seal consumes the coordinator's
        // actual registration, never a caller-shaped ItemCandidate or registry.
        const contributor = {
          allocations() {
            observed.allocations++
            return []
          },
          seal(registration: any) {
            observed.sealed++
            assert.equal(
              registration.entityRegistry === registry,
              true,
              'genuine no-allocation registration keeps the committed Manager Map',
            )
            assert.equal(registration.entities.length, 0)
            const item = server.ownership.itemView(itemId, draft)
            assert.ok(item)
            assert.equal(
              item.parent,
              human,
              'real native16 insertion precedes coordinator sealing and lifecycle-only refusal',
            )
            assert.equal(item.projectedInventory, true)
            assert.equal(Number.isInteger(item.invLocation) && item.invLocation >= 0 && item.invLocation < 120, true)
            observed.stagedInsertion = true
            // Normal OwnershipTransaction shape. These counters observe lifecycle;
            // its methods perform no authoritative game mutation or allocation.
            return {
              preflight() {},
              apply() {
                observed.applied++
              },
              rollback() {
                observed.rolledBack++
              },
            }
          },
          publish() {
            observed.published++
          },
          discard() {
            observed.discarded++
          },
        }
        server.itemTransactions.contribute(draft, contributor)
      }),
    /pickup must retain its genuine allocation-free lifecycle-only registration/,
  )
  assert.deepEqual(observed, {
    allocations: 1,
    sealed: 1,
    discarded: 1,
    applied: 0,
    rolledBack: 0,
    published: 0,
    stagedInsertion: true,
  })
  assert.equal(
    projection(),
    before,
    'unrelated zero-allocation metadata rejects after native16 and rolls back the complete real effect/event',
  )
  assert.equal(server.world.entityManager.entities === registry, true)
  assert.equal(server.ownership.itemView(itemId)?.parent, null)
  assert.equal(ready(), true, 'the same genuine16:0 event boundary remains ready for honest retry')
  healthy()
}
// Inside actualSourceFullPickup, immediately before the existing beforeEffect
// late-apply fault probe (all prior ready(0)/loose ownership checks unchanged):
// source16RejectExtraItemPartition(server,HUMAN,itemId,step,projection,()=>ready(0),healthy)
// Then retain the existing real effect late-apply undo/retry and finalStanding
// late-apply undo/retry. No extra successful gameplay transition is introduced.

// APPEND-ONLY actual Source test. Requires the current Source harness and
// advanceSourceFullIdle/source16* helpers; Root integrates after positive full
// pickup. No saved/runtime frame, handle, actor pose or item flag is invented.
test('actual held Source Food at native16 control survives retained and fresh publicLoad then finishes without another transfer', {
  skip: !selected,
  timeout: 300000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-held-mid16-')),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    itemId = MAP + '/Sector/1314/1409/Food/B33607C6-7B14-408E-9806-4190F12A35F4.json',
    stockId = MAP + '/Sector/1314/1409/Container/E31012F0-6F82-11D4-8F1D-00A0CC6511C6.json',
    invocation = {
      scriptId: 'engine:owned-source-npc-held-mid16',
      playerId: '0',
      attacheeId: itemId,
      triggererId: '0',
    },
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null,
    command: any = null,
    copied = false,
    completed = false,
    stops = 0,
    phaseSteps = 0,
    phaseLimit = 128,
    phase = 'copy',
    tail = false,
    tailEffects = 0
  const mark = (value: string) => {
      phase = value
      t.diagnostic(value)
      console.info('NPC_PICKUP_HELD_CHECKPOINT ' + JSON.stringify({ phase, memory: process.memoryUsage() }))
    },
    healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.equal(server.scripts.engine.failure, null)
    },
    row = () => owners(api, server, HUMAN),
    view = () => {
      const value = server.ownership.itemView(itemId)
      assert.ok(value)
      return value
    },
    state = () => api.inspectAuthorityOriginalNpcRunQueue(row().queue).state,
    entries = (id: string) =>
      server.ownership.inventoryOwnerView(id).entries.map((entry: any) => ({ id: entry.id, slot: entry.slot })),
    run = () => {
      const found = server.sourceSpellWorld
        .npcMovementCheckpointSnapshot()
        .actors.find((actor: any) => actor.sourcePath === HUMAN)
      assert.ok(found)
      return json(found.run)
    },
    image = () =>
      hash(
        JSON.stringify({
          queue: state(),
          run: run(),
          core: server.sourceSpellWorld.animationSchedulerSnapshot(),
          motion: row().options.motion.snapshot(),
          script: server.scripts.engine.snapshot(),
          clock: server.scripts.clockMs,
          parent: view().parent,
          inventoryLocation: view().invLocation,
          projectedInventory: view().projectedInventory,
          flags: [...view().entity.base.flags].sort(),
          human: entries(HUMAN),
          pc: entries('0'),
          stock: entries(stockId),
          npcFlags: server.originalSocial.readFlags(HUMAN).npcFlags,
        }),
      ),
    copiedCensus = async () => {
      assert.deepEqual(await names(dataPath), report.files.map((file: any) => file.path).sort())
      for (const file of report.files)
        if (file.path !== MAP + '/Map.json')
          assert.deepEqual(
            await pin(path.join(dataPath, file.path)),
            { bytes: file.bytes, sha256: file.sha256 },
            'private unchanged Source byte: ' + file.path,
          )
    },
    boot = async () => {
      server = api.createAuthorityServer({
        dataPath,
        mapId: MAP,
        tickMs: 1000,
        checkpointPath,
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        npcMotion: { profile: 'source-critter-motion-v1' },
        npcRun: { profile: 'source-critter-scripted-movement-v1' },
      })
      const connection = await server.start()
      clearInterval(server.timer)
      server.timer = null
      healthy()
      return connection
    },
    connect = async (connection: any) => {
      for (const socket of sockets.splice(0)) {
        socket.removeAllListeners()
        socket.disconnect()
      }
      const socket = io(connection.url, {
        auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
        autoConnect: false,
        reconnection: false,
        forceNew: true,
        transports: ['websocket'],
        timeout: 5000,
      })
      sockets.push(socket)
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      let id = joined.nextCommandId ?? 1
      return async (type: string, target?: number[], expectedFailure = false) => {
        const snapshot = server.getSnapshot(),
          ack = await socket.timeout(20000).emitWithAck('authority:command', {
            version: api.PROTOCOL_VERSION,
            id: id++,
            actorId: '0',
            type,
            ...(target ? { target } : {}),
            ...(snapshot.travel ? { mapEpoch: snapshot.mapEpoch } : {}),
          })
        if (type !== 'move')
          console.info(
            'NPC_PICKUP_HELD_COMMAND ' +
              JSON.stringify({
                phase,
                type,
                ok: ack.ok === true,
                code: ack.code ?? null,
                ...(!ack.ok
                  ? { failure: server.checkpointFailure.slice(0, 8).map((message: string) => message.slice(0, 2048)) }
                  : {}),
              }),
          )
        if (!expectedFailure) assert.equal(ack.ok, true, ack.message)
        healthy()
        return ack
      }
    },
    stop = async () => {
      command = null
      for (const socket of sockets.splice(0)) {
        socket.removeAllListeners()
        socket.disconnect()
      }
      if (!server) return
      await server.stop()
      assert.equal(server.timer, null)
      assert.equal(server.world.entityManager.entities.size, 0)
      server = null
      stops++
      collect('held-mid16-stop-' + stops)
      await new Promise<void>(resolve => setImmediate(resolve))
      collect('held-mid16-stop-boundary-' + stops)
      assert.equal(
        process.memoryUsage().heapUsed <= 128 * 1024 * 1024,
        true,
        'stopped held-mid16 activation must release server graphs before another boot',
      )
    },
    step = () => {
      assert.equal(phaseSteps < phaseLimit, true, 'held-mid16 uses its separate finite approach/tail phase bound')
      advanceSourceFullIdle(server)
      let event: any
      commit(server, draft => {
        event = api.stepAuthorityOriginalAnimationEvent(server.sourceSpellWorld, draft)
      })
      if (event === null) api.drainAuthorityOriginalAnimationScheduler(server.sourceSpellWorld)
      const operation = event?.result?.operation ?? null
      if (tail && operation === '0042A9B0') tailEffects++
      if (phaseSteps < 4 || phaseSteps === phaseLimit - 1 || operation === '0042A9B0' || operation === '0042BD40') {
        const s = state()
        console.info(
          'NPC_PICKUP_HELD_STEP ' +
            JSON.stringify({
              phase,
              step: phaseSteps,
              operation,
              goals: s.frames.map((frame: any) => frame.goal),
              row: s.currentState,
              process: s.process?.phase ?? null,
              parent: view().parent,
            }),
        )
      }
      phaseSteps++
      healthy()
      return event
    },
    readyEffect = () => {
      const s = state()
      return (
        s.active &&
        s.frames.length === 2 &&
        s.frames[0].goal === 15 &&
        s.frames[1].goal === 16 &&
        s.currentState === 0 &&
        s.process?.origin === 'event' &&
        s.process?.phase === 'callback' &&
        server.sourceSpellWorld.animationSchedulerSnapshot().inFlight !== null
      )
    },
    held = (expected?: any) => {
      const owners = row(),
        actor = owners.options.actor,
        item = view().entity,
        s = state(),
        saved = run(),
        handle = server.liveReferences.handleFor(item)
      assert.ok(handle)
      assert.equal(view().parent, HUMAN)
      assert.equal(view().projectedInventory, true)
      assert.equal(view().map === owners.options.map, true)
      assert.equal(item.sourcePath, itemId)
      assert.equal(server.world.entityManager.entities.get(item.id) === item, true)
      assert.equal(server.ownership.isNativeItem(itemId), true)
      assert.equal(entries(HUMAN).filter((entry: any) => entry.id === itemId).length, 1)
      assert.equal(
        entries('0').some((entry: any) => entry.id === itemId),
        false,
      )
      assert.equal(
        entries(stockId).some((entry: any) => entry.id === itemId),
        false,
      )
      assert.equal(s.active, true)
      assert.deepEqual(
        s.frames.map((frame: any) => frame.goal),
        [15, 16],
      )
      assert.equal(s.currentState, 0)
      assert.equal(s.process?.origin, 'event')
      assert.equal(s.process?.phase, 'control')
      assert.equal(s.flags & 0x80, 0x80)
      assert.equal(actor.npc.flags.has('CheckWield'), true)
      for (const frame of s.frames) {
        assert.deepEqual(frame.objectTarget, { low: handle.low, high: handle.high })
        assert.equal(
          server.liveReferences.resolve(frame.objectTarget)?.entity === item,
          true,
          'every restored runtime target is reminted against the actual current Source allocation',
        )
      }
      assert.equal(saved.version, 2)
      assert.equal(saved.profile, 'source-npc-run-shared-pickup-checkpoint-v1')
      assert.equal(saved.pickupTarget.lineage.sourcePath, itemId)
      assert.equal(saved.pickupTarget.slots.length, 5)
      assert.equal(
        saved.pickupTarget.slots.every(
          (slot: any) =>
            typeof slot.rawObjectId === 'string' &&
            /^[a-f0-9]{48}$/i.test(slot.rawObjectId) &&
            !Object.hasOwn(slot, 'currentHandle'),
        ),
        true,
      )
      assert.equal(
        saved.state.frames.every((frame: any) => !Object.hasOwn(frame, 'objectTarget')),
        true,
        'public checkpoint carries Source ObjectIDs, never runtime handle authority',
      )
      if (expected) {
        assert.deepEqual(saved, expected.run)
        assert.equal(view().invLocation, expected.inventoryLocation)
        assert.deepEqual([actor.base.location.x, actor.base.location.y], expected.location)
      }
      healthy()
      return {
        run: saved,
        inventoryLocation: view().invLocation,
        location: [actor.base.location.x, actor.base.location.y],
      }
    }
  t.after(async () => {
    let cleanupReady = false
    try {
      await stop()
      if (copied) await copiedCensus()
      await originalCensus()
      cleanupReady = completed
    } finally {
      if (cleanupReady) await fs.rm(directory, { recursive: true, force: true })
      else console.info('NPC_PICKUP_HELD_RETAINED_FIXTURE ' + JSON.stringify({ directory, checkpointPath }))
    }
  })
  await originalCensus()
  await fs.cp(originalData, dataPath, {
    recursive: true,
    errorOnExist: true,
    force: false,
    mode: constants.COPYFILE_FICLONE,
  })
  await copiedCensus()
  copied = true
  const nativeHuman = JSON.parse(await fs.readFile(path.join(originalData, HUMAN), 'utf8')).Base.location,
    spawn = [nativeHuman[0] + 1, nativeHuman[1]],
    mapFile = path.join(dataPath, MAP, 'Map.json'),
    mapDocument = JSON.parse(await fs.readFile(mapFile, 'utf8')),
    mapRest = JSON.stringify({ ...mapDocument, startLocation: null })
  mapDocument.startLocation = spawn
  await fs.writeFile(mapFile, JSON.stringify(mapDocument, null, 2) + '\n')
  assert.equal(JSON.stringify({ ...JSON.parse(await fs.readFile(mapFile, 'utf8')), startLocation: null }), mapRest)
  const timing = await source16StandingTiming(dataPath, HUMAN)
  // This activation IIFE is a lifetime boundary: only detached DTO/scalar data
  // leaves it. Actor/item/Owner/Reference/Candidate/receipt locals stay inside.
  const expected = await (async () => {
    mark('first-boot-actual-ground-item')
    const connection = await boot()
    command = await connect(connection)
    const actor = row().options.actor,
      item = view().entity,
      map = row().options.map
    assert.deepEqual([actor.base.location.x, actor.base.location.y], nativeHuman)
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], spawn)
    assert.deepEqual([item.base.type, item.base.prototype, view().parent], ['Food', 10083, stockId])
    assert.equal(item.base.flags.has('NoBlock'), true)
    commit(server, draft => assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true))
    assert.equal(actor.npc.flags.has('CheckWield'), false)
    let acquired: any, dropped: any
    commit(server, draft => {
      acquired = server.nativeItemTransfers.transfer(itemId, '0', draft, invocation)
    })
    assert.equal(acquired.ok, true)
    commit(server, draft => {
      dropped = server.nativeItemDrops.drop(itemId, server.player.sourcePath, draft, invocation)
    })
    assert.deepEqual(dropped, { ok: true, deferred: false })
    assert.equal(view().parent, null)
    assert.deepEqual([item.base.location.x, item.base.location.y], spawn)
    let accepted: any = null
    for (const delta of [
      [1, 0],
      [1, 1],
      [0, 1],
      [0, -1],
      [1, -1],
      [-1, 1],
      [-1, -1],
      [-1, 0],
    ]) {
      const target = [spawn[0] + delta[0]!, spawn[1] + delta[1]!],
        ack = await command('move', target, true)
      if (ack.ok) {
        assert.equal(ack.status, 'accepted')
        assert.deepEqual(ack.path, [spawn, target])
        accepted = ack
        break
      }
      assert.equal(ack.code, 'BLOCKED')
    }
    assert.ok(accepted)
    for (let i = 0; server.movement && i < 32; i++) {
      server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt + 250))
      await new Promise<void>(resolve => setImmediate(resolve))
      healthy()
    }
    assert.equal(server.movement, null)
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], accepted.path.at(-1))
    assert.deepEqual([actor.base.location.x, actor.base.location.y], nativeHuman)
    await command('pause')
    assert.equal(server.getSnapshot().pause.paused, true)
    mark('approach-to-genuine16-effect')
    phaseSteps = 0
    phaseLimit = 128
    commit(server, draft =>
      assert.equal(api.requestAuthorityOriginalNpcPickup(server.sourceSpellWorld, actor, item, draft), 1),
    )
    while (!readyEffect() && phaseSteps < phaseLimit) step()
    assert.equal(readyEffect(), true)
    assert.deepEqual(
      [actor.base.location.x, actor.base.location.y],
      spawn,
      'real8/61 movement reached the actual dropped item',
    )
    const registry = server.world.entityManager.entities,
      commonKey = api.readAuthorityOriginalNpcRunGoalSlot(row().queue, server.sourceSpellWorld, null).commonCell.key
    phaseSteps = 0
    phaseLimit = 64
    const effect = step()
    assert.equal(effect?.result?.operation, '0042A9B0')
    assert.equal(view().entity === item, true)
    assert.equal(view().map === map, true)
    assert.equal(server.world.entityManager.entities === registry, true)
    assert.equal(
      api.readAuthorityOriginalNpcRunGoalSlot(row().queue, server.sourceSpellWorld, null).commonCell.key === commonKey,
      true,
    )
    const expected = held()
    mark('public-save-held16-control')
    command = await connect(connection)
    await command('save')
    const savedPin = await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES),
      document = JSON.parse(await fs.readFile(checkpointPath, 'utf8'))
    assert.equal(document.version, 71)
    assert.deepEqual(
      document.originalNpcMovement.actors.find((entry: any) => entry.sourcePath === HUMAN).run,
      expected.run,
    )
    // Public Load delegates to the real validator. Only its actual Reference
    // participant apply is wrapped, so this faults after genuine restore writes.
    mark('public-retained-load-late-undo')
    const prior = image(),
      priorRegistry = server.world.entityManager.entities,
      descriptor = Object.getOwnPropertyDescriptor(server, 'validateCheckpoint'),
      validate = server.validateCheckpoint,
      fault = new Error('owned held16 public Load late Reference apply fault')
    let applied = 0
    Object.defineProperty(server, 'validateCheckpoint', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const candidate = Reflect.apply(validate, this, args) as any,
          actual = candidate.objectReferences
        candidate.objectReferences = {
          rollbackBarrier: true,
          preflightApply() {
            actual.preflightApply()
          },
          apply() {
            actual.apply()
            applied++
            throw fault
          },
          preflightRollback() {
            actual.preflightRollback()
          },
          rollback() {
            actual.rollback()
          },
          publish() {
            actual.publish()
          },
          discard() {
            actual.discard()
          },
        }
        return candidate
      },
    })
    try {
      const rejected = await command('load', undefined, true)
      assert.equal(rejected.ok, false)
      assert.equal(rejected.code, 'CHECKPOINT_INVALID')
      assert.equal(applied, 1)
      assert.equal(
        server.checkpointFailure.some((message: string) => message.includes(fault.message)),
        true,
      )
    } finally {
      if (descriptor) Object.defineProperty(server, 'validateCheckpoint', descriptor)
      else Reflect.deleteProperty(server, 'validateCheckpoint')
    }
    assert.equal(image(), prior)
    assert.equal(server.world.entityManager.entities === priorRegistry, true)
    held(expected)
    mark('retained-public-load-retry')
    command = await connect(connection)
    await command('load')
    held(expected)
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
    return { ...expected, savedPin }
  })()
  mark('first-activation-release')
  await stop()
  // Fresh boot has its own genuine Item/Actor/registry owners. Numeric handle
  // words may be reused deterministically; resolve against THIS world instead
  // of asserting arbitrary numeric inequality between allocation generations.
  await (async () => {
    mark('fresh-boot-and-public-load')
    const connection = await boot()
    command = await connect(connection)
    assert.equal(state().active, false)
    assert.equal(view().parent, stockId)
    assert.deepEqual([row().options.actor.base.location.x, row().options.actor.base.location.y], nativeHuman)
    await command('pause')
    assert.equal(server.getSnapshot().pause.paused, true)
    await command('load')
    held(expected)
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), expected.savedPin)
    mark('resume-after-held-effect-without-transfer')
    tail = true
    tailEffects = 0
    phaseSteps = 0
    phaseLimit = 64
    while (!source16Ready(api, server, HUMAN) && phaseSteps < phaseLimit) step()
    assert.equal(source16Ready(api, server, HUMAN), true)
    const includes = (error: unknown, wanted: unknown) => {
      let nodes = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++nodes > 32 || depth > 8) return false
        if (value === wanted) return true
        if (value instanceof AggregateError) return value.errors.some((child: unknown) => visit(child, depth + 1))
        if (value instanceof Error) {
          const cause = Object.getOwnPropertyDescriptor(value, 'cause')
          return !!cause && Object.hasOwn(cause, 'value') && visit(cause.value, depth + 1)
        }
        return false
      }
      return visit(error, 0)
    }
    source16FinalArtWithLateUndo(api, server, HUMAN, timing, step, image, includes)
    while (phaseSteps < phaseLimit) {
      const s = state(),
        core = server.sourceSpellWorld.animationSchedulerSnapshot()
      if (!s.active && s.process === null && core.inFlight === null) break
      step()
    }
    assert.equal(state().active, false)
    assert.equal(state().process, null)
    assert.deepEqual(state().frames, [])
    assert.equal(server.sourceSpellWorld.animationSchedulerSnapshot().inFlight, null)
    assert.equal(tailEffects, 0, 'no actual0042A9B0 effect callback reruns after the saved held16 control point')
    assert.equal(view().parent, HUMAN)
    assert.equal(view().invLocation, expected.inventoryLocation)
    assert.equal(entries(HUMAN).filter((entry: any) => entry.id === itemId).length, 1)
    assert.equal(
      entries('0').some((entry: any) => entry.id === itemId),
      false,
    )
    assert.equal(
      entries(stockId).some((entry: any) => entry.id === itemId),
      false,
    )
    assert.equal(row().options.actor.npc.flags.has('CheckWield'), true)
    commit(server, draft => assert.equal(api.stageAuthorityOriginalNpcEquipment(server, HUMAN, draft), true))
    assert.equal(row().options.actor.npc.flags.has('CheckWield'), false)
    assert.equal(view().parent, HUMAN)
    assert.equal(view().invLocation, expected.inventoryLocation)
    healthy()
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), expected.savedPin)
  })()
  mark('fresh-activation-release')
  await stop()
  mark('complete')
  completed = true
})

// This opt-in witness compiles one frozen ignored Host candidate with actual
// Source factories. Production Host remains unchanged until normal-pump and
// birth/registration/adversarial gates pass; no fake owner or manual pickup.
test(
  'candidate original Source recurring callback rejects mutable Food identity and rolls back mixed constructor before honest15 retry',
  { skip: !selected || !candidateHostSelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'faults'),
)
test(
  'candidate original Source recurring callback maintains active7 then selects Food and completes actual pickup pipeline',
  { skip: !selected || !candidateHostSelected, timeout: 300000 },
  t => actualSourceFullPickup(t, 1, 'full'),
)

// Optional next-milestone diagnostic; existing component cases do not run it.
test(
  'diagnostic actual Source zero-elapsed normal frame records its first gate with a retained seeded-component pickup15',
  { skip: !selected || !candidateHostSelected || !normalFrameSelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'normal-frame'),
)

test(
  'actual normal Source frame registers a generator birth with retained pickup15 then finishes movement, insertion and cleanup',
  { skip: !selected || !candidateHostSelected || !registeredFrameSelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'registered-frame'),
)

// One genuine direct constructor precondition, then the ACTUAL normal Server
// frame/generator/registration and unchanged full native pickup tail. This does
// not run the frozen candidate Host or claim autonomous selection/Agenda work.
// Wall deadline covers full rollback, retry and pickup; native/event budgets stay unchanged.
test(
  'direct original Source pickup constructor survives normal birth registration outer undo retry and completes native pickup',
  { skip: !selected || candidateHostSelected || !directRegisteredFrameSelected, timeout: 1200000 },
  t => actualSourceFullPickup(t, 1, 'direct-registered-frame'),
)

// Intentionally fails preparation AFTER the first original population read,
// then proves rollback and releases the ordinary owned Source fixture.
test(
  'diagnostic direct original Source pickup stops after first allocating population read and cleanup',
  { skip: !selected || !firstPopulationReadSelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'first-population-read'),
)

// Separate boundary: generic reader entry OR named-native completed body/tail.
// Native API tail and private context clears precede deferred native delivery.
test(
  'diagnostic direct original Source pickup stops at second population boundary and natural cleanup',
  { skip: !selected || !secondPopulationBoundarySelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'second-population-boundary'),
)

test(
  'diagnostic direct original Source pickup stops before common after completed links and natural cleanup',
  { skip: !selected || !commonBeforeBoundarySelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'common-before-boundary'),
)

test(
  'diagnostic direct original Source pickup stops after common acquisition and natural cleanup',
  { skip: !selected || !commonAfterBoundarySelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'common-after-boundary'),
)

test(
  'diagnostic direct original Source pickup stops after finalized world preflight before apply and naturally cleans',
  { skip: !selected || !preflightAfterBoundarySelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'preflight-after-boundary'),
)

test(
  'diagnostic direct original Source pickup completes late common apply undo before retry',
  { skip: !selected || !lateUndoOnlySelected, timeout: 420000 },
  t => actualSourceFullPickup(t, 1, 'late-undo-only'),
)

// One explicitly seeded original-LCG due batch under the actual normal Server
// driver after component PC/drop setup; no direct pickup callback or birth replay.
// Existing full native movement/effect/Standing undo and cleanup tail is shared.
test(
  'normal original Source Agenda frame selects loose Food publishes a due birth and completes native pickup',
  { skip: !selected || candidateHostSelected || !normalProducedRegisteredFrameSelected, timeout: 1200000 },
  t => actualSourceFullPickup(t, 1, 'normal-produced-registered-frame'),
)

// Positive-only continuous Server continuation. The preceding direct and
// component scenarios independently retain their injected fault/undo coverage.
test(
  'normal original Source Server frames complete pickup movement insertion Standing cleanup and the following Agenda equipment sweep',
  { skip: !selected || candidateHostSelected || !continuousNormalFrameSelected, timeout: 1200000 },
  t => actualSourceFullPickup(t, 1, 'continuous-normal-frame'),
)
