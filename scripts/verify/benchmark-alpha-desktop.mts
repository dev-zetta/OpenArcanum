// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, existsSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import { readAlphaCampaignCheckpoint } from './alpha-desktop-authority.mts'
import { startAlphaDisplay } from './alpha-desktop-display.mts'

const { values } = parseArgs({
  options: {
    data: { type: 'string' },
    out: { type: 'string' },
    profile: { type: 'boolean' },
    xvfb: { type: 'boolean' },
    melee: { type: 'boolean' },
    'melee-seed': { type: 'string' },
    'travel-restart': { type: 'boolean' },
    campaign: { type: 'boolean' },
    'walk-store': { type: 'string' },
    microprofiler: { type: 'boolean' },
  },
})
assert.equal(process.platform, 'linux', 'This benchmark verifies Linux process limits')
assert.ok(
  values.data && values.out,
  'Use --data <imported world> --out <new receipt.json> [--melee [--melee-seed <uint32>]] [--profile] [--xvfb] [--travel-restart [--campaign]]',
)
const meleeSeed = values['melee-seed']
const travelRestart = values['travel-restart']
const nativeRestart = travelRestart && values.melee
assert.ok(
  !values.microprofiler || (values.campaign && !values.profile),
  '--microprofiler requires the full --campaign route and a separate run from --profile',
)
const walkStore = values['walk-store'] ?? 'default'
assert.ok(
  walkStore === 'default' || (values.melee && (walkStore === 'registry' || walkStore === 'txref')),
  'Use --walk-store registry or txref with --melee',
)
assert.ok(!values.campaign || nativeRestart, 'The campaign requires --melee --travel-restart')
if (meleeSeed !== undefined)
  assert.ok(
    values.melee && /^\d{1,10}$/.test(meleeSeed) && Number(meleeSeed) <= 0xffffffff,
    'A melee seed requires the melee scenario and an unsigned 32-bit integer',
  )
const root = path.resolve(import.meta.dirname, '../..')
const output = path.resolve(values.out)
const profileOutput = output.replace(/\.json$/, '') + '.cpuprofile'
assert.ok(!existsSync(output) && (!values.profile || !existsSync(profileOutput)), 'Use a new receipt path')
await mkdir(path.dirname(output), { recursive: true })
const work = await mkdtemp(path.join(tmpdir(), 'alpha-desktop-benchmark-'))
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
type FollowerPlacement = { mapId: string; location: number[] }
type CheckpointReading = {
  map: string
  location: number[]
  sound: number[]
  checkpoint: { savedAt: string }
  party?: { placement: FollowerPlacement | null }
}
type Vitals = { life: string; health: number; maxHealth: number; fatigue: number; maxFatigue: number }
type RestartPhase = {
  electronPid: number
  authorityPid: number
  saved?: CheckpointReading
  resumed?: CheckpointReading
  returnedVitals?: Vitals
  returnedEquipment?: { weapon: string; owned: boolean; ground: boolean; drawn: boolean }
  returnedParty?: { charisma: number; points: number; placement: FollowerPlacement }
}
type CheckpointResources = {
  action: string
  clockMs: number
  actor: { id: string }
  campaign?: ReturnType<typeof readAlphaCampaignCheckpoint>
}
type Samples = {
  worldSha256: string
  errors: string[]
  electron: string
  authority: {
    ticks: {
      ms: number
      map: string
      nativeMovement: boolean
      sameSector: number
      crossing: number
      travel: number
      melee: boolean
      nativeMotionDrafts: number
      versionedOffsetDrafts: number
      versionedWordDrafts: number
      versionedTileDrafts: number
      startIntervalMs?: number
      startDelayMs?: number
      missedStartSlots: number
    }[]
    placements: number[]
    profileParts: string[]
    checkpointResources: CheckpointResources[]
    overlap: number
    seededAttacks: number
    runtime: { argv: string[]; tickIntervalMs: number; dataSoftBytes: number; dataHardBytes: number }
  }
  origin: { location: number[] }
  melee: { target?: string; after?: Vitals }
  routes: unknown[]
  restart?: RestartPhase
  campaign?: {
    item: string
    nodes: string[]
    closed: boolean
    party?: {
      id: string
      initialCharisma: number
      purchasedCharisma: number
      points: number
      joined: { id: string; ownerId: string; order: string }
    }
  }
  microprofiler?: {
    name: string
    html: string
    trace: string
    events: number
    collectionP95Ms?: number
    collectionSamples: number
    exportLongTasks: number
  }[]
  renderer: {
    frames: number[]
    firstFrame: number
    lastFrame: number
    uses: { targetId: string; ackMs: number; path: number[][] }[]
    attackPoses: { weapon: number; frame: number }[]
    attackAcknowledgements: number[]
  }
}

function summarize(samples: number[]) {
  if (!samples.length) return { count: 0 }
  const sorted = samples.toSorted((a, b) => a - b)
  const percentile = (p: number) => Number(sorted[Math.ceil(sorted.length * p) - 1]!.toFixed(3))
  return { count: sorted.length, p50Ms: percentile(0.5), p95Ms: percentile(0.95), maxMs: percentile(1) }
}

let display: ChildProcess | undefined
try {
  const data = path.resolve(values.data)
  const manifest = await readFile(path.join(data, 'alpha-world-manifest.json'))
  const worldHash = hash(manifest)
  const world = JSON.parse(manifest.toString()) as {
    melee?: { opponent: string; spawn: number[]; dagger?: string; sogg?: string }
  }
  const sogg = values.campaign ? world.melee?.sogg : undefined
  assert.equal(!!world.melee, !!values.melee, 'Choose the world/ or melee-world/ directory for the requested scenario')
  assert.equal(!!world.melee?.dagger, !!values.campaign, 'Choose the dagger-enabled import for --campaign')
  const bundle = {
    absWorkingDir: root,
    bundle: true,
    format: 'cjs' as const,
    platform: 'node' as const,
    target: 'node24',
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' as const },
  }
  await Promise.all([
    build({
      ...bundle,
      stdin: {
        resolveDir: root,
        contents: `
      import {AuthorityServer} from '../@openarcanum/agate/src/server/authority/AuthorityServer';
      import AuthorityObjectLights from '../@openarcanum/agate/src/server/authority/AuthorityObjectLights';
      import {readAuthorityOriginalSourcePcAttackRequest} from '../@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld';
      import './@openarcanum/agate/src/server/authority/entry';
      import {instrumentAlphaDesktopAuthority} from '../scripts/verify/alpha-desktop-authority.mts';
      ${
        walkStore === 'default'
          ? ''
          : `
        import {installPcMotionBenchmarkStore} from '../@openarcanum/agate/src/server/authority/AuthorityPcMotionState';
        import {${walkStore === 'registry' ? 'createRegistryWalkState' : 'createTxRefWalkState'} as createWalkState} from '../scripts/verify/alpha-walk-state.mts';
        installPcMotionBenchmarkStore(createWalkState);
      `
      }
      const readAttack = process.env.ALPHA_BENCH_MELEE === '1' ? server =>
        !!server.sourceSpellWorld && readAuthorityOriginalSourcePcAttackRequest(server.sourceSpellWorld, server.player).length > 0 : undefined;
      const seed = process.env.ALPHA_BENCH_MELEE_SEED;
      instrumentAlphaDesktopAuthority(AuthorityServer, readAttack, seed === undefined ? undefined : server => {
        // Wait until the real wind-up has consumed its voice and approach rolls.
        if (server.pcMotionOwner?.sourcePose().attack?.frame !== 2) return false;
        const tx = server.scripts.engine.prepareDraft(draft => draft.seedOriginalRandom(Number(seed)),
          {scriptId: 'engine:alpha-desktop-melee-seed', line: 0});
        tx.commit(); tx.flushEffects();
        if (tx.publicationErrors.length) throw new Error('Failed to publish benchmark RNG seed');
        return true;
      }, ${JSON.stringify(nativeRestart ? world.melee?.opponent : undefined)}, ${!!values.campaign}, AuthorityObjectLights);
    `,
      },
      outfile: path.join(work, 'authority.cjs'),
    }),
    build({ ...bundle, entryPoints: ['scripts/verify/alpha-desktop-client.cts'], outfile: path.join(work, 'desktop.cjs') }),
  ])
  let env = { ...process.env }
  if (values.xvfb) {
    const privateDisplay = await startAlphaDisplay(root, work)
    display = privateDisplay.server
    env = privateDisplay.env
  }
  delete env.ELECTRON_RUN_AS_NODE
  delete env.OPENARCANUM_DEVELOPMENT_MAP
  delete env.OPENARCANUM_SCRIPT_MANIFEST
  delete env.OPENARCANUM_MODULE
  delete env.ALPHA_BENCH_MELEE_SEED
  delete env.ALPHA_BENCH_TRAVEL_RESTART
  delete env.ALPHA_BENCH_DAGGER
  delete env.ALPHA_BENCH_SOGG
  if (world.melee?.dagger) env.ALPHA_BENCH_DAGGER = world.melee.dagger
  if (sogg) env.ALPHA_BENCH_SOGG = sogg
  if (meleeSeed !== undefined) env.ALPHA_BENCH_MELEE_SEED = meleeSeed
  Object.assign(env, {
    OPENARCANUM_DATA_PATH: data,
    OPENARCANUM_ALPHA_SAVE_DIR: path.join(work, 'saves'),
    ALPHA_BENCH_WORK: work,
    ALPHA_BENCH_PROFILE: values.profile ? '1' : '0',
    ALPHA_BENCH_MELEE: values.melee ? '1' : '0',
    ALPHA_BENCH_MICROPROFILER: values.microprofiler ? '1' : '0',
    NODE_OPTIONS: '--max-old-space-size=512 --max-semi-space-size=8',
  })
  const electron = createRequire(import.meta.url)('electron') as string
  const softwareWebGL =
    display && values.melee
      ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : []
  const args = [
    ...(display ? ['--ozone-platform=x11'] : []),
    ...softwareWebGL,
    '--js-flags=--max-old-space-size=512 --max-semi-space-size=8',
    path.join(work, 'desktop.cjs'),
    ...(values.melee ? ['--source-pc-walk'] : []),
  ]
  async function runDesktop(phase?: 'save' | 'load'): Promise<Samples> {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(electron, args, {
        cwd: root,
        env: phase ? { ...env, ALPHA_BENCH_TRAVEL_RESTART: phase } : env,
        stdio: 'inherit',
        signal: AbortSignal.timeout(
          values.campaign && phase === 'save'
            ? 1_100_000
            : nativeRestart
              ? 480_000
              : values.melee
                ? 360_000
                : phase
                  ? 240_000
                  : 160_000,
        ),
      })
      child.once('error', reject)
      child.once('close', (code, signal) =>
        code === 0 ? resolve() : reject(new Error(`Electron benchmark exited (${signal ?? code})`)),
      )
    })
    const samples: Samples = JSON.parse(await readFile(path.join(work, 'samples.json'), 'utf8'))
    assert.equal(samples.worldSha256, worldHash)
    assert.deepEqual(samples.errors, [])
    return samples
  }
  const samples = await runDesktop(travelRestart ? 'save' : undefined)
  let restart
  if (travelRestart) {
    const initial = samples.restart
    assert.ok(initial?.saved)
    assert.throws(
      () => process.kill(initial.authorityPid, 0),
      { code: 'ESRCH' },
      'The first authority must shut down before restart',
    )
    const file = path.join(env.OPENARCANUM_ALPHA_SAVE_DIR!, `alpha-${worldHash}.json`)
    const savedBytes = await readFile(file),
      checkpointSha256 = hash(savedBytes)
    const next = await runDesktop('load'),
      loaded = next.restart
    assert.ok(loaded?.resumed)
    assert.notEqual(loaded.electronPid, initial.electronPid)
    assert.notEqual(loaded.authorityPid, initial.authorityPid)
    assert.throws(
      () => process.kill(loaded.authorityPid, 0),
      { code: 'ESRCH' },
      'The second authority must shut down after returning',
    )
    const { map, location, sound, checkpoint } = initial.saved
    assert.deepEqual(
      [loaded.resumed.map, loaded.resumed.location, loaded.resumed.sound, loaded.resumed.checkpoint.savedAt],
      [map, location, sound, checkpoint.savedAt],
    )
    assert.equal(hash(await readFile(file)), checkpointSha256, 'Load must not change the saved file')
    assert.deepEqual(next.authority.runtime, samples.authority.runtime)
    let opponentAtCheckpoint
    if (nativeRestart) {
      assert.equal(samples.routes.length, 2, 'Finish both legs before closing the first process')
      assert.equal(next.routes.length, 1, 'Return to town after the fresh-process load')
      const savedDocument = JSON.parse(savedBytes.toString()) as Parameters<typeof readAlphaCampaignCheckpoint>[0] & {
        resources: { clockMs: number; actors: { id: string }[] }
      }
      const { resources } = savedDocument
      const campaignState = values.campaign
        ? readAlphaCampaignCheckpoint(savedDocument, world.melee!.opponent, sogg)
        : undefined
      if (campaignState) {
        assert.equal(campaignState.completedDialogue, 1)
        assert.ok(campaignState.dialogueAttachment && (campaignState.dialogueAttachment.flags & 4) !== 0)
        assert.equal(campaignState.equipment?.slots.find(slot => slot.slot === 'weapon')?.itemId, world.melee!.dagger)
        for (const phase of [initial, loaded]) {
          const equipment = phase.returnedEquipment
          assert.ok(equipment?.owned && !equipment.ground && !equipment.drawn)
          assert.equal(equipment.weapon, world.melee!.dagger)
        }
        assert.equal(samples.campaign?.item, world.melee!.dagger)
        assert.deepEqual(samples.campaign?.nodes, ['1', '13', '17', '38'])
        assert.equal(samples.campaign?.closed, true)
        assert.ok(
          samples.renderer.attackPoses.some(pose => pose.weapon === 2 && pose.frame === 3),
          'The dagger strike frame was not presented',
        )
        if (sogg) {
          assert.deepEqual(samples.campaign?.party, {
            id: sogg,
            initialCharisma: 8,
            purchasedCharisma: 9,
            points: 4,
            joined: { id: sogg, ownerId: '0', order: 'follow' },
          })
          const party = campaignState.party
          assert.ok(party?.member && party.flags !== undefined)
          assert.deepEqual(
            [party.member.id, party.member.leaderId, party.member.state, party.listed, party.flags & 8],
            [sogg, '0', 'waiting', false, 8],
          )
          assert.deepEqual([party.charisma, party.points, party.charismaPurchases], [9, 4, 1])
          assert.ok(initial.saved.party?.placement && initial.returnedParty?.placement)
          assert.equal(initial.saved.party.placement.mapId, 'Arcanum1-024-fixed')
          assert.deepEqual(
            initial.returnedParty.placement,
            initial.saved.party.placement,
            'Sogg must stay on the same waiting tile',
          )
          assert.deepEqual(
            loaded.returnedParty,
            initial.returnedParty,
            'Fresh return must preserve Sogg’s town placement and the purchased Charisma',
          )
        }
      }
      opponentAtCheckpoint = {
        clockMs: resources.clockMs,
        actor: resources.actors.find(row => row.id === world.melee?.opponent),
        ...(campaignState ? { campaign: campaignState } : {}),
      }
      assert.ok(opponentAtCheckpoint.actor, 'Checkpoint omitted the town encounter')
      assert.deepEqual(samples.authority.checkpointResources, [
        { action: 'save', ...opponentAtCheckpoint },
        ...(sogg ? [{ action: 'load', ...opponentAtCheckpoint }] : []),
      ])
      assert.deepEqual(next.authority.checkpointResources, [{ action: 'load', ...opponentAtCheckpoint }])
      const hit = samples.melee.after
      assert.ok(hit)
      for (const returned of [initial.returnedVitals, loaded.returnedVitals]) {
        assert.ok(returned)
        assert.deepEqual(
          [returned.life, returned.health, returned.maxHealth, returned.maxFatigue],
          [hit.life, hit.health, hit.maxHealth, hit.maxFatigue],
        )
        assert.ok(
          returned.fatigue >= hit.fatigue && returned.fatigue <= hit.maxFatigue,
          'Unexpected post-hit fatigue recovery',
        )
      }
    }
    restart = {
      initial,
      loaded,
      checkpointSha256,
      checkpointBytes: savedBytes.length,
      ...(opponentAtCheckpoint ? { opponentAtCheckpoint } : {}),
    }
    samples.routes.push(...next.routes)
    samples.renderer.frames.push(...next.renderer.frames)
    samples.renderer.uses.push(...next.renderer.uses)
    samples.authority.ticks.push(...next.authority.ticks)
    samples.authority.placements.push(...next.authority.placements)
    samples.authority.profileParts.push(...next.authority.profileParts)
    samples.authority.overlap += next.authority.overlap
    samples.microprofiler?.push(...(next.microprofiler ?? []))
  }
  const { authority, renderer } = samples
  if (values.melee) {
    assert.deepEqual(samples.origin.location, world.melee?.spawn)
    assert.equal(samples.melee.target, world.melee?.opponent)
    assert.ok(
      authority.ticks.some(tick => tick.melee),
      'No authoritative melee ticks were recorded',
    )
    assert.ok(renderer.attackAcknowledgements.length > 0, 'No attack acknowledgement was recorded')
    if (nativeRestart) {
      const town = 'Arcanum1-024-fixed',
        temple = 'Shrouded Hills-Panarii Temple Lev 1'
      const transitions = renderer.uses.filter(
        row => row.targetId.startsWith(town + '/Sector/1315/1409/Scenery/') || row.targetId.startsWith(temple + '/'),
      )
      assert.equal(transitions.length, 3, 'Use both temple legs and the fresh-process exit')
    }
  } else {
    assert.equal(authority.placements.length, 65)
    assert.equal(
      authority.ticks.reduce((sum, tick) => sum + tick.sameSector + tick.crossing, 0),
      65,
    )
    assert.equal(
      authority.ticks.reduce((sum, tick) => sum + tick.travel, 0),
      2,
    )
    assert.equal(authority.overlap, 0, 'Overlapping work makes tick attribution ambiguous')
    assert.equal(renderer.uses.length, 2)
  }
  assert.ok(renderer.frames.length > 10 && renderer.lastFrame > 2, 'Renderer did not present the route')
  assert.ok(
    authority.runtime.argv.includes('--max-old-space-size=512') &&
      authority.runtime.argv.includes('--max-semi-space-size=8'),
  )
  // The existing original follower runtime uses a 25 ms cadence.
  assert.equal(authority.runtime.tickIntervalMs, sogg ? 25 : 50)
  assert.equal(authority.runtime.dataSoftBytes, 8589934592)
  assert.equal(authority.runtime.dataHardBytes, 8589934592)
  if (meleeSeed !== undefined)
    assert.equal(
      authority.seededAttacks,
      renderer.attackAcknowledgements.length,
      'Some benchmark swings missed the RNG fence',
    )
  const active = authority.ticks
    .filter(
      tick =>
        tick.nativeMovement || tick.nativeMotionDrafts || tick.sameSector || tick.crossing || tick.travel || tick.melee,
    )
    .map(tick => tick.ms)
  const sameSector = authority.ticks
    .filter(tick => tick.sameSector && !tick.crossing && !tick.travel)
    .map(tick => tick.ms)
  const crossings = authority.ticks.filter(tick => tick.crossing && !tick.travel).map(tick => tick.ms)
  const travel = authority.ticks.filter(tick => tick.travel).map(tick => tick.ms)
  const melee = authority.ticks.filter(tick => tick.melee).map(tick => tick.ms)
  const nativeMovement = authority.ticks.filter(tick => tick.nativeMovement).map(tick => tick.ms)
  const versionedOffset = authority.ticks
    .filter(tick => tick.versionedOffsetDrafts && !tick.sameSector && !tick.crossing && !tick.travel)
    .map(tick => tick.ms)
  const startInterval = authority.ticks.flatMap(tick =>
    tick.startIntervalMs === undefined ? [] : [tick.startIntervalMs],
  )
  const startDelay = authority.ticks.flatMap(tick => (tick.startDelayMs === undefined ? [] : [tick.startDelayMs]))
  if (values.campaign) {
    assert.ok(versionedOffset.length > 0, 'The campaign must exercise versioned offset-only Walk')
    assert.ok(
      authority.ticks.some(tick => tick.sameSector > 0),
      'The campaign must also exercise the crossing path',
    )
  }
  const profilePrefix = path.basename(output).replace(/\.json$/, '')
  const profiles = authority.profileParts.map(part => {
    assert.match(part, /^(save|load)-\d+\.cpuprofile$/)
    return { part, filename: `${profilePrefix}.${part}` }
  })
  const report = {
    ...samples,
    walkStore,
    profile: !!values.profile,
    ...(restart ? { restart } : {}),
    ...(meleeSeed === undefined ? {} : { meleeSeed: Number(meleeSeed) }),
    ...(profiles.length ? { profiles } : {}),
    display: display
      ? softwareWebGL.length
        ? 'Xvfb 1280x900x24 with SwiftShader WebGL'
        : 'Xvfb 1280x900x24'
      : 'desktop session',
    authoritySha256: hash(await readFile(path.join(work, 'authority.cjs'))),
    desktopSha256: hash(await readFile(path.join(root, 'dist-electron/main.cjs'))),
    uiSha256: hash(await readFile(path.join(root, 'dist/index.html'))),
    measurements: {
      ticks: summarize(authority.ticks.map(tick => tick.ms)),
      activeTicks: summarize(active),
      nativeMovementTicks: summarize(nativeMovement),
      versionedOffsetTicks: summarize(versionedOffset),
      nativeMotionDrafts: authority.ticks.reduce((sum, tick) => sum + tick.nativeMotionDrafts, 0),
      versionedOffsetDrafts: authority.ticks.reduce((sum, tick) => sum + tick.versionedOffsetDrafts, 0),
      versionedWordDrafts: authority.ticks.reduce((sum, tick) => sum + tick.versionedWordDrafts, 0),
      versionedTileDrafts: authority.ticks.reduce((sum, tick) => sum + tick.versionedTileDrafts, 0),
      tickStartIntervals: summarize(startInterval),
      tickStartDelays: summarize(startDelay),
      estimatedMissedStartSlots: authority.ticks.reduce((sum, tick) => sum + tick.missedStartSlots, 0),
      sameSectorTicks: summarize(sameSector),
      crossingTicks: summarize(crossings),
      travelTicks: summarize(travel),
      activeTicksOver50ms: active.filter(value => value > 50).length,
      placements: summarize(authority.placements),
      meleeTicks: summarize(melee),
      meleeTicksOver50ms: melee.filter(value => value > 50).length,
      attackAcknowledgement: summarize(renderer.attackAcknowledgements),
      acknowledgement: summarize(renderer.uses.map(use => use.ackMs)),
      rendererFrameIntervals: summarize(renderer.frames),
    },
  }
  for (const { part, filename } of profiles)
    await copyFile(path.join(work, part), path.join(path.dirname(output), filename), constants.COPYFILE_EXCL)
  for (const capture of samples.microprofiler ?? []) {
    for (const kind of ['html', 'trace'] as const) {
      const source = path.resolve(work, capture[kind])
      assert.ok(source.startsWith(work + path.sep), 'Capture escaped benchmark scratch')
      const filename = `${profilePrefix}.${capture.name}.${kind === 'html' ? 'html' : 'trace.json'}`
      await copyFile(source, path.join(path.dirname(output), filename), constants.COPYFILE_EXCL)
      capture[kind] = filename
    }
  }
  if (values.profile && !travelRestart)
    await copyFile(path.join(work, 'authority.cpuprofile'), profileOutput, constants.COPYFILE_EXCL)
  await writeFile(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.info(report.measurements)
} finally {
  display?.kill()
  await rm(work, { recursive: true, force: true })
}
