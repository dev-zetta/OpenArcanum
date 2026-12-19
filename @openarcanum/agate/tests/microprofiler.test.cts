// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { Worker } = require('node:worker_threads') as typeof import('node:worker_threads')
const profiler = require('@openarcanum/agate/microprofiler') as typeof import('@openarcanum/agate/microprofiler')
type Request = import('@openarcanum/agate/microprofiler').ProfileRequest

const testLane = { id: 'test', processName: 'Test', threadName: 'Test' }

test('a frozen capture survives expiry and a cleared span cannot close a new span', () => {
  let now = 1000
  const recorder = profiler.createProfiler({ context: testLane, clock: () => now, retentionMs: 100 })
  const abandoned = recorder.begin('test', 'abandoned')
  recorder.clear()
  const parent = recorder.begin('test', 'parent')
  now += 5
  recorder.end(abandoned)
  const child = recorder.begin('test', 'child')
  now += 20
  recorder.end(child)
  now += 5
  recorder.pause()
  now += 60_000
  recorder.end(parent)
  const events = recorder.contextSnapshot().events
  assert.deepEqual(
    events.map(row => [row.name, row.kind === 'span' && row.depth, row.kind === 'span' && row.durationUs]),
    [
      ['parent', 0, 30_000],
      ['child', 1, 20_000],
    ],
  )
  assert.equal(events[0]?.fields?.interrupted, true)
  assert.equal(recorder.state().mismatchedScopes, 0)
})

test('bounded recording keeps recent late spans and admits only the current session', () => {
  const lane = new profiler.ProfileLane(testLane, 64)
  const request = (action: Request['action'], session = 'first') =>
    lane.request({ version: profiler.PROFILE_IPC_VERSION, action, session, requestId: 1 })
  assert.equal(lane.begin('test', 'inactive'), undefined)
  request('start')
  const span = lane.begin('test', 'old')
  request('stop')
  request('start', 'second')
  lane.end(span)
  lane.log('warn', 'sample', { sessionToken: 'private', detail: 'Bearer private' })
  const response = request('pause', 'second')
  assert.equal(request('stop').status, 'unavailable')
  assert.deepEqual(response.snapshot?.events[0]?.fields, { sessionToken: '[redacted]', detail: '[redacted]' })
  assert.equal(response.snapshot?.events.length, 1)
  const merged = profiler.mergeProfileCapture('second', 0, true, [response.snapshot!], ['test', 'missing'], 'test')
  const trace = profiler.profilerSnapshotToTrace(merged)
  assert.deepEqual(trace.otherData.incompleteContexts, ['missing'])
  assert.match(profiler.createProfilerHtml(trace), /sample/)
  assert.doesNotMatch(JSON.stringify(trace), /Bearer private/)
  assert.equal(
    profiler.readProfileRequest({ version: 1, action: 'start', session: 'abc', requestId: 10, fromUs: 3 }),
    null,
  )
})

test('clear and pause retire active frame and elapsed markers', () => {
  const lane = new profiler.ProfileLane(testLane)
  const request = (action: Request['action']) => lane.request({ version: 1, action, session: 'frames', requestId: 1 })
  request('start')
  const first = lane.startFrame(),
    load = lane.startElapsed()
  request('clear')
  assert.equal(lane.isCurrentFrame(first), false)
  lane.endElapsed(load, 'assets', 'Retired load')
  const second = lane.startFrame()
  request('pause')
  request('resume')
  assert.equal(lane.isCurrentFrame(second), false)
  lane.endFrame(second)
  assert.deepEqual(
    request('snapshot').snapshot?.events.map(event => (event.kind === 'frame' ? event.phase : event.name)),
    ['start'],
  )
})

test('30 minutes of virtual frames keep bounded rings, labels and instrumentation cost', t => {
  const lane = new profiler.ProfileLane(testLane, 4096)
  const request = (action: Request['action']) => lane.request({ version: 1, action, session: 'soak', requestId: 1 })
  const measure = (iterations: number) => {
    const samples: number[] = []
    for (let row = 0; row < iterations; row++) {
      const before = performance.now()
      const frame = lane.startFrame()
      const root = lane.begin('tick', 'step')
      for (let i = 0; i < 30; i++) {
        const span = lane.begin('motion', 'draft')
        lane.end(span)
      }
      lane.counter('tick', 'counter', row, 'count')
      lane.end(root)
      lane.endFrame(frame)
      if (row % 60 === 0) samples.push(performance.now() - before)
    }
    return samples.sort((a, b) => a - b)[Math.floor(samples.length * 0.95)]!
  }
  measure(1200)
  const closedP95Ms = measure(60 * 60)
  request('start')
  measure(1200)
  const recordingP95Ms = measure(30 * 60 * 60)
  const state = request('pause').snapshot!
  assert.equal(state.events.length, 4096)
  assert.ok(state.droppedEvents > 1_000_000)
  assert.ok(state.internedStringCount < 10)
  assert.equal(state.mismatchedScopes, 0)
  assert.ok(closedP95Ms <= 0.25)
  assert.ok(recordingP95Ms <= 0.75)
  t.diagnostic(JSON.stringify({ closedP95Ms, recordingP95Ms, retainedEvents: state.events.length }))
})

test('a real worker records its own lane and the host can request a snapshot', async t => {
  const modulePath = require.resolve('@openarcanum/agate/microprofiler')
  const worker = new Worker(
    `
    const {parentPort, workerData} = require('node:worker_threads')
    const {createProfiler, installProfilerPortHost, isProfilerPortAttachment} = require(workerData)
    const recorder = createProfiler({context: {id: 'worker', processName:'Node', threadName:'Worker'}})
    parentPort.on('message', value => {
      if (!isProfilerPortAttachment(value)) return
      installProfilerPortHost(recorder, value.port)
      recorder.scope('worker', 'Actual worker work', () => {})
    })
  `,
    {
      eval: true,
      workerData: modulePath,
      resourceLimits: { codeRangeSizeMb: 32, maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 8 },
    },
  )
  const connection = profiler.connectProfilerWorker('worker', worker, 'test-session', 500)
  t.after(async () => {
    connection.close()
    await worker.terminate()
  })
  const clock = await connection.synchronize()
  assert.ok(clock && clock.uncertaintyUs >= 0)
  const contexts = await connection.snapshot({})
  assert.match(JSON.stringify(contexts), /Actual worker work/)
})
