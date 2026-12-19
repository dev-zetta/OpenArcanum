// SPDX-License-Identifier: GPL-3.0-or-later
// Test-only public-checkpoint provenance. This module owns no game capability.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { types } = require('node:util') as typeof import('node:util')

export type SourceNpcPhase = 'idle-producer' | 'departure-producer' | 'active-consumer'
export interface SourceNpcFilePin {
  readonly path: string
  readonly bytes: number
  readonly sha256: string
}
interface ContentPin {
  readonly bytes: number
  readonly sha256: string
}
interface Proof {
  readonly manifest: SourceNpcFilePin
  readonly receipt: SourceNpcFilePin
  readonly log: SourceNpcFilePin
}
interface Options {
  readonly root: string
  readonly directory: string
  readonly mode: SourceNpcPhase
  readonly cohort: any
  readonly stage: any
  readonly maximumCheckpointBytes: number
}
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex'),
  identity = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
function check(value: unknown, message: string): asserts value {
  assert.equal(!!value, true, message)
}
function content(pin: ContentPin): ContentPin {
  return { bytes: pin.bytes, sha256: pin.sha256 }
}
function plain(value: unknown): value is Record<string, any> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !types.isProxy(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  )
}
function detached(value: unknown): void {
  let nodes = 0
  const seen = new Set<object>()
  const visit = (v: unknown, depth: number): void => {
    check(++nodes <= 500000 && depth <= 64, 'bounded detached phase data required')
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return
    if (typeof v === 'number') {
      check(Number.isFinite(v), 'finite phase data required')
      return
    }
    check(
      !!v && typeof v === 'object' && !types.isProxy(v),
      'phase data cannot contain functions, references or proxies',
    )
    check(!seen.has(v), 'phase data cannot contain shared/cyclic object graphs')
    seen.add(v)
    check(
      Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null,
      'plain detached phase objects required',
    )
    for (const key of Reflect.ownKeys(v)) {
      if (Array.isArray(v) && key === 'length') continue
      check(typeof key === 'string', 'phase symbols are forbidden')
      const d = Object.getOwnPropertyDescriptor(v, key)
      check(d && Object.hasOwn(d, 'value'), 'phase accessors are forbidden')
      visit(d.value, depth + 1)
    }
    seen.delete(v)
  }
  visit(value, 0)
}
function canonical(value: unknown): string {
  detached(value)
  return JSON.stringify(value)
}
function same(left: unknown, right: unknown, message: string): void {
  check(hash(canonical(left)) === hash(canonical(right)), message)
}
async function read(file: string, maximum: number): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const before = await handle.stat()
    check(before.isFile() && before.size <= maximum, 'bounded regular phase file required')
    const result = Buffer.alloc(before.size)
    let offset = 0
    while (offset < result.length) {
      const next = await handle.read(result, offset, result.length - offset, offset)
      check(next.bytesRead > 0, 'phase file ended early')
      offset += next.bytesRead
    }
    same(identity(await handle.stat()), identity(before), 'phase file changed while reading')
    same(identity(await fs.stat(file)), identity(before), 'phase file path changed while reading')
    return result
  } finally {
    await handle.close()
  }
}
export async function pinSourceNpcPhaseFile(file: string, maximum = 64 * 1024 * 1024): Promise<SourceNpcFilePin> {
  const raw = await read(file, maximum)
  return { path: file, bytes: raw.length, sha256: hash(raw) }
}
function validPin(value: any): value is SourceNpcFilePin {
  return (
    plain(value) &&
    typeof value.path === 'string' &&
    Number.isSafeInteger(value.bytes) &&
    value.bytes > 0 &&
    typeof value.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(value.sha256)
  )
}
function under(root: string, file: string): boolean {
  return file.startsWith(root + path.sep)
}
async function privateFile(root: string, file: string): Promise<string> {
  const resolved = path.resolve(root, file)
  check(
    under(path.join(root, 'local-tmp'), resolved) || under(path.join(root, 'local-data', 'test-results'), resolved),
    'phase provenance path must stay in ignored project directories',
  )
  check((await fs.realpath(resolved)) === resolved, 'phase provenance symlinks are forbidden')
  return resolved
}
async function pinned(root: string, value: SourceNpcFilePin, maximum: number): Promise<Buffer> {
  check(validPin(value), 'valid phase file pin required')
  const file = await privateFile(root, value.path),
    raw = await read(file, maximum)
  same(content({ bytes: raw.length, sha256: hash(raw) }), content(value), 'phase provenance pin changed')
  return raw
}
function envPin(root: string, prefix: string): SourceNpcFilePin {
  const file = process.env[prefix],
    bytes = Number(process.env[prefix + '_BYTES']),
    sha256 = process.env[prefix + '_SHA256']
  check(
    typeof file === 'string' &&
      file.length > 0 &&
      Number.isSafeInteger(bytes) &&
      bytes > 0 &&
      typeof sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(sha256),
    'explicit pinned phase input and producer receipt are required',
  )
  return { path: path.resolve(root, file), bytes, sha256 }
}
function markers(log: string, name: string): any[] {
  return log
    .split('\n')
    .filter(line => line.startsWith(name + ' '))
    .map(line => JSON.parse(line.slice(name.length + 1)))
}

// Pure transport validation; these detached scalar baselines confer no game authority.
export function checkSourceNpcPhaseWalkingBaselines(snapshots: any, roster: unknown): void {
  check(
    Array.isArray(roster) &&
      roster.length > 0 &&
      roster.length <= 32 &&
      roster.every(id => typeof id === 'string' && id.length > 0) &&
      new Set(roster).size === roster.length,
    'declared unique walking baseline roster required',
  )
  check(
    plain(snapshots) && Array.isArray(snapshots.departure) && Array.isArray(snapshots.beforeCallbacks),
    'original departure/callback baselines required',
  )
  const departure = snapshots.departure,
    callbacks = snapshots.beforeCallbacks
  check(
    departure.length === roster.length && callbacks.length === roster.length,
    'complete original walking baselines required',
  )
  for (const row of departure)
    check(
      plain(row) &&
        typeof row.id === 'string' &&
        Array.isArray(row.location) &&
        row.location.length === 2 &&
        row.location.every((coordinate: unknown) => Number.isSafeInteger(coordinate)),
      'safe original departure locations required',
    )
  for (const row of callbacks)
    check(
      Array.isArray(row) &&
        row.length === 2 &&
        typeof row[0] === 'string' &&
        Number.isSafeInteger(row[1]) &&
        row[1] >= 0,
      'safe original callback baselines required',
    )
  same(departure.map((row: any) => row.id).sort(), [...roster].sort(), 'original departure baseline roster differs')
  same(callbacks.map((row: any) => row[0]).sort(), [...roster].sort(), 'original callback baseline roster differs')
}

export async function openSourceNpcPhaseHandoff(options: Options): Promise<any> {
  const root = path.resolve(options.root),
    directory = path.resolve(options.directory)
  check(
    options.mode === 'idle-producer' || options.mode === 'departure-producer' || options.mode === 'active-consumer',
    'known Source NPC phase required',
  )
  check(
    under(path.join(root, 'local-tmp', 'tests'), directory) ||
      under(path.join(root, 'local-data', 'test-results'), directory),
    'dedicated ignored phase scenario directory required',
  )
  check(
    Number.isSafeInteger(options.maximumCheckpointBytes) &&
      options.maximumCheckpointBytes > 0 &&
      options.maximumCheckpointBytes <= 64 * 1024 * 1024,
    'bounded checkpoint budget required',
  )
  const cohort = jsonData(options.cohort),
    stage = jsonData(options.stage),
    cohortSha256 = hash(canonical(cohort)),
    stageSha256 = hash(canonical(stage)),
    scenarioId = hash('source-npc-phase-chain-v1\n' + directory + '\n' + cohortSha256 + '\n' + stageSha256)
  const ownedPin = async (file: string, maximum = 64 * 1024 * 1024): Promise<SourceNpcFilePin> =>
    pinSourceNpcPhaseFile(await privateFile(root, file), maximum)
  const sessionPath = path.join(directory, 'session.json'),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    idleSave = path.join(directory, 'idle.json'),
    activeSave = path.join(directory, 'active.json')
  const session = {
    format: 'openarcanum-source-npc-phase-session',
    version: 1,
    scenarioId,
    directory,
    cohortSha256,
    stageSha256,
  }
  if (options.mode === 'idle-producer') {
    for (const prefix of ['OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT', 'OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT'])
      check(process.env[prefix] === undefined, 'initial phase must not consume a prior handoff')
    await fs.mkdir(path.dirname(directory), { recursive: true })
    check(
      (await fs.realpath(path.dirname(directory))) === path.dirname(directory),
      'canonical phase scenario parent required',
    )
    await fs.mkdir(directory, { mode: 0o700 })
    await fs.writeFile(sessionPath, canonical(session) + '\n', { flag: 'wx' })
  } else {
    check((await fs.realpath(directory)) === directory, 'canonical shared phase scenario required')
    await privateFile(root, sessionPath)
    same(JSON.parse((await read(sessionPath, 1024 * 1024)).toString('utf8')), session, 'phase session identity changed')
  }
  const sessionPin = await ownedPin(sessionPath, 1024 * 1024)
  const verify = async (
    manifestPin: SourceNpcFilePin,
    receiptPin: SourceNpcFilePin,
    expectedKind: 'idle' | 'active',
    depth = 0,
  ): Promise<{ document: any; proof: Proof }> => {
    check(depth <= 1, 'bounded phase lineage required')
    const raw = await pinned(root, manifestPin, 8 * 1024 * 1024),
      document = JSON.parse(raw.toString('utf8'))
    detached(document)
    check(
      plain(document) &&
        document.format === 'openarcanum-source-npc-phase-handoff' &&
        document.version === 1 &&
        document.kind === expectedKind,
      'compatible Source NPC handoff required',
    )
    check(
      document.scenarioId === scenarioId &&
        document.directory === directory &&
        document.cohortSha256 === cohortSha256 &&
        document.stageSha256 === stageSha256,
      'phase cohort or scenario identity changed',
    )
    same(document.sessionPin, sessionPin, 'phase session pin changed')
    same(document.cohort, cohort, 'compiled runtime cohort changed')
    same(document.stage, stage, 'stage/retail/settings cohort changed')
    const expectedMode = expectedKind === 'idle' ? 'idle-producer' : 'departure-producer',
      expectedOrdinal = expectedKind === 'idle' ? 1 : 2
    check(
      document.producerMode === expectedMode && document.teardowns === expectedOrdinal,
      'phase teardown ordinal changed',
    )
    const receipt = JSON.parse((await pinned(root, receiptPin, 16 * 1024 * 1024)).toString('utf8'))
    check(
      plain(receipt) &&
        receipt.outcome?.code === 0 &&
        receipt.outcome?.signal === null &&
        receipt.sourcesUnchanged === true &&
        receipt.watchdog === null,
      'handoff producer must have a closed successful stable-input receipt',
    )
    check(
      Array.isArray(receipt.args) &&
        receipt.args.includes('OPENARCANUM_SOURCE_NPC_AGENDA=1') &&
        receipt.args.includes('OPENARCANUM_SOURCE_NPC_PHASE=' + expectedMode),
      'producer receipt must select its exact phase',
    )
    const logPin = receipt.log
    check(validPin(logPin), 'producer log pin required')
    const log = (await pinned(root, logPin, 8 * 1024 * 1024)).toString('utf8')
    for (const line of ['# tests 1', '# pass 1', '# fail 0', '# cancelled 0', '# skipped 0'])
      check(log.split('\n').includes(line), 'producer must complete one non-skipped TAP case')
    const outputs = markers(log, 'NPC_AGENDA_PHASE_HANDOFF')
    check(
      outputs.length === 1 &&
        outputs[0].mode === expectedMode &&
        outputs[0].kind === expectedKind &&
        outputs[0].scenarioId === scenarioId,
      'producer handoff event mismatch',
    )
    same(outputs[0].file, manifestPin, 'producer event does not pin this handoff')
    const complete = markers(log, 'NPC_AGENDA_PHASE_SESSION_COMPLETE')
    check(
      complete.length === 1 && complete[0].mode === expectedMode && complete[0].scenarioId === scenarioId,
      'producer phase completion marker missing',
    )
    const commands = markers(log, 'NPC_AGENDA_COMMAND'),
      savedPhase = expectedKind === 'idle' ? 'idle-public-save-and-retained-load' : 'active-public-pause-save',
      loadedPhase = expectedKind === 'idle' ? savedPhase : 'retained-active-public-load'
    for (const [phase, type] of [
      [savedPhase, 'pause'],
      [savedPhase, 'save'],
      [loadedPhase, 'load'],
    ])
      check(
        commands.some(row => row.phase === phase && row.type === type && row.ok === true),
        'producer must witness its successful public Pause/Save/retained Load',
      )
    const watched = receipt.sourcesAfter
    check(Array.isArray(watched), 'producer input census required')
    for (const item of [cohort.fixture, cohort.originalFixture, cohort.helperSource])
      check(
        watched.some(
          (row: any) =>
            typeof row.path === 'string' &&
            path.resolve(root, row.path) === path.resolve(root, item.path) &&
            row.bytes === item.bytes &&
            row.sha256 === item.sha256,
        ),
        'producer did not monitor its fixture/helper source',
      )
    const expectedFile = expectedKind === 'idle' ? 'idle.json' : 'active.json'
    check(document.checkpointFile === expectedFile, 'fixed public checkpoint filename required')
    const checkpoint = await ownedPin(path.join(directory, expectedFile), options.maximumCheckpointBytes)
    same(content(checkpoint), document.checkpointPin, 'public Save checkpoint bytes changed')
    same(
      content(await ownedPin(path.join(dataPath, stage.map, 'Map.json'))),
      document.privateMapPin,
      'authored private Map bytes changed',
    )
    check(
      plain(document.facts) &&
        typeof document.facts.scriptContentIdentity === 'string' &&
        typeof document.facts.agendaContentIdentity === 'string',
      'actual producer content identities required',
    )
    check(plain(document.snapshots), 'detached expected phase images required')
    if (expectedKind === 'idle') {
      check(document.parent === null, 'idle handoff cannot have a parent')
      check(document.snapshots.idle && document.snapshots.idlePin, 'idle expected image required')
      same(document.snapshots.idlePin, document.checkpointPin, 'idle pin differs from public Save')
      check(
        document.snapshots.idle.agenda.contentIdentity === document.facts.agendaContentIdentity,
        'idle content identity differs',
      )
    } else {
      checkSourceNpcPhaseWalkingBaselines(document.snapshots, stage.roster)
      check(
        plain(document.parent) && validPin(document.parent.manifest) && validPin(document.parent.receipt),
        'active handoff needs the completed idle producer',
      )
      await verify(document.parent.manifest, document.parent.receipt, 'idle', depth + 1)
      check(
        document.snapshots.frozen && document.snapshots.activePin && Array.isArray(document.snapshots.seen),
        'active expected image and walking witnesses required',
      )
      same(document.snapshots.activePin, document.checkpointPin, 'active pin differs from public Save')
      check(
        document.snapshots.frozen.agenda.contentIdentity === document.facts.agendaContentIdentity,
        'active content identity differs',
      )
      same(
        document.snapshots.seen.map((row: any) => row[0]).sort(),
        [...stage.henchmen].sort(),
        'active walking witnesses have another roster',
      )
      for (const row of document.snapshots.seen)
        check(
          Array.isArray(row) &&
            row.length === 2 &&
            plain(row[1]) &&
            ['root7', 'walkWord', 'offset', 'crossed'].every(key => row[1][key] === true),
          'actual producer walking witnesses required',
        )
    }
    return { document, proof: { manifest: manifestPin, receipt: receiptPin, log: logPin } }
  }
  let input: any = null,
    parentProof: Proof | null = null
  if (options.mode !== 'idle-producer') {
    const verified = await verify(
      envPin(root, 'OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT'),
      envPin(root, 'OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT'),
      options.mode === 'departure-producer' ? 'idle' : 'active',
    )
    input = verified.document
    parentProof = verified.proof
    same(
      content(await ownedPin(checkpointPath, options.maximumCheckpointBytes)),
      input.checkpointPin,
      'current working checkpoint differs from producer public Save',
    )
  }
  const publish = async (
    kind: 'idle' | 'active',
    snapshots: any,
    teardowns: number,
    facts: any,
  ): Promise<SourceNpcFilePin> => {
    check(
      options.mode === (kind === 'idle' ? 'idle-producer' : 'departure-producer'),
      'phase cannot publish another phase output',
    )
    check(teardowns === (kind === 'idle' ? 1 : 2), 'original stopping guard must complete before handoff')
    const data = jsonData(snapshots),
      identities = jsonData(facts)
    if (kind === 'active') checkSourceNpcPhaseWalkingBaselines(data, stage.roster)
    check(
      plain(identities) &&
        typeof identities.scriptContentIdentity === 'string' &&
        typeof identities.agendaContentIdentity === 'string',
      'actual content identities required',
    )
    const expectedPin = kind === 'idle' ? data.idlePin : data.activePin,
      file = kind === 'idle' ? idleSave : activeSave
    check(
      expectedPin && Number.isSafeInteger(expectedPin.bytes) && typeof expectedPin.sha256 === 'string',
      'public Save pin required',
    )
    same(
      content(await ownedPin(file, options.maximumCheckpointBytes)),
      expectedPin,
      'exported public Save bytes changed',
    )
    same(
      content(await ownedPin(checkpointPath, options.maximumCheckpointBytes)),
      expectedPin,
      'working public checkpoint changed after retained Load',
    )
    const privateMapPin = content(await ownedPin(path.join(dataPath, stage.map, 'Map.json')))
    const document = {
      format: 'openarcanum-source-npc-phase-handoff',
      version: 1,
      kind,
      producerMode: options.mode,
      scenarioId,
      directory,
      cohortSha256,
      stageSha256,
      sessionPin,
      cohort,
      stage,
      teardowns,
      checkpointFile: path.basename(file),
      checkpointPin: expectedPin,
      privateMapPin,
      facts: identities,
      snapshots: data,
      parent: kind === 'idle' ? null : parentProof,
    }
    const raw = canonical(document) + '\n'
    check(Buffer.byteLength(raw) <= 8 * 1024 * 1024, 'bounded phase handoff required')
    const output = path.join(directory, kind + '-handoff.json')
    await fs.writeFile(output, raw, { flag: 'wx' })
    const outputPin = await ownedPin(output, 8 * 1024 * 1024)
    console.info(
      'NPC_AGENDA_PHASE_HANDOFF ' +
        JSON.stringify({ mode: options.mode, kind, scenarioId, teardowns, file: outputPin }),
    )
    return outputPin
  }
  const assertBoot = (facts: any): void => {
    if (input) same(facts, input.facts, 'fresh genuine world content differs from its producer')
  }
  const complete = (): void => {
    console.info(
      'NPC_AGENDA_PHASE_SESSION_COMPLETE ' +
        JSON.stringify({
          mode: options.mode,
          scenarioId,
          functionalPhaseOnly: true,
          monolithicAccepted: false,
          defaultTransportAccepted: false,
        }),
    )
  }
  return {
    mode: options.mode,
    directory,
    dataPath,
    checkpointPath,
    idleSave,
    activeSave,
    input,
    teardowns: input?.teardowns ?? 0,
    publish,
    assertBoot,
    complete,
  }
}
function jsonData(value: any): any {
  detached(value)
  return JSON.parse(JSON.stringify(value))
}
