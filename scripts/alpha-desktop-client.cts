// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import childProcess, {type ChildProcess} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {app, type WebContents} from 'electron'

const {ALPHA_BENCH_WORK: work, ALPHA_BENCH_PROFILE: profile} = process.env
assert.ok(work)
const root = process.cwd(), engine = path.join(root, '@openarcanum/agate/dist/authority.cjs')
let authority: ChildProcess | undefined
const originalFork = childProcess.fork
childProcess.fork = function(filename, ...args: unknown[]) {
  if (path.resolve(String(filename)) !== engine) return Reflect.apply(originalFork, this, [filename, ...args])
  assert.equal(authority, undefined, 'Expected a single local authority')
  authority = Reflect.apply(originalFork, this, [path.join(work, 'authority.cjs'), ...args]) as ChildProcess
  return authority
}

app.setPath('userData', path.join(work, 'electron-profile'))
const town = 'Arcanum1-024-fixed', temple = 'Shrouded Hills-Panarii Temple Lev 1'
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')
const entrance = town + '/Sector/1315/1409/Scenery/static-' + hash(JSON.stringify([town, 1409, 1315, 83])) + '.json'
const exit = temple + '/Sector/1/1/Scenery/27848CE5-A764-4660-B979-1A6C6FEC4CC9.json'
const errors: string[] = []

interface State {
  click: {x: number; y: number} | null
  error: string | null
  ready: boolean
  frame: number
  map: string
  location: number[]
  epoch: number
  sound: number[] | null
  targets: string[]
}

async function state(contents: WebContents): Promise<State> {
  return contents.executeJavaScript(`(() => {
    const client = globalThis.AGate?._engine?.client, snapshot = client?.authorityState;
    const start = document.querySelector('[data-action="start-game"]:enabled')?.getBoundingClientRect();
    const frame = client?.scene?.frameCount ?? 0;
    return {click: start ? {x: Math.round(start.x + start.width / 2), y: Math.round(start.y + start.height / 2)} : null,
      error: document.querySelector('[role="alert"]')?.textContent ?? null,
      ready: client?.ready === true && !client.mapLoading && !client.mapActivationPending && !!document.querySelector('canvas'),
      frame, map: snapshot?.mapId, location: snapshot?.actors?.find(actor => actor.id === '0')?.location,
      epoch: snapshot?.mapEpoch, sound: snapshot?.soundScheme ? [snapshot.soundScheme.music, snapshot.soundScheme.ambient] : null,
      targets: snapshot?.scriptTargets?.map(target => target.id) ?? []};
  })()`)
}

async function waitFor(contents: WebContents, predicate: (value: State) => boolean, timeout: number) {
  let value
  for (const deadline = Date.now() + timeout; Date.now() < deadline; await delay(200)) {
    value = await state(contents)
    if (value.error) throw new Error(value.error)
    if (predicate(value)) return value
  }
  throw new Error('Timed out waiting for desktop state ' + JSON.stringify(value))
}

async function request(type: 'start' | 'stop') {
  const child = authority
  assert.ok(child)
  const reply = type === 'start' ? 'alpha-bench-started' : 'alpha-bench-samples'
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const settle = (error: Error | null, message?: Record<string, unknown>) => {
      child.off('message', onMessage)
      child.off('exit', onExit)
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(message!)
    }
    const onMessage = (message: unknown) => {
      if (!message || typeof message !== 'object' || !('type' in message)) return
      if (message.type === 'alpha-bench-error') settle(new Error(String('error' in message && message.error)))
      if (message.type === reply) settle(null, message as Record<string, unknown>)
    }
    const onExit = () => settle(new Error('The local authority exited during measurement'))
    const timer = setTimeout(() => settle(new Error('The local authority did not confirm measurement')), 10_000)
    child.on('message', onMessage)
    child.once('exit', onExit)
    child.send({type: 'alpha-bench-' + type, profile: profile === '1'}, error => {if (error) settle(error)})
  })
}

const startFrames = `(() => {
  const client = globalThis.AGate._engine.client;
  const capture = {active: true, frames: [], uses: [], firstFrame: client.scene.frameCount};
  let previous;
  const sample = time => {
    if (!capture.active) return;
    if (previous !== undefined && capture.frames.length < 10000) capture.frames.push(time - previous);
    previous = time;
    requestAnimationFrame(sample);
  };
  const use = client.authority.use;
  client.authority.use = async function(...args) {
    const start = performance.now();
    const ack = await use.apply(this, args);
    capture.uses.push({ackMs: performance.now() - start, path: ack.path});
    return ack;
  };
  globalThis.__alphaDesktopCapture = capture;
  requestAnimationFrame(sample);
})()`

app.once('browser-window-created', (_event, window) => {
  const contents = window.webContents
  contents.setAudioMuted(true)
  contents.on('console-message', details => {
    if (details.level === 'error' && errors.length < 50) errors.push(details.message)
  })
  contents.once('did-finish-load', () => {
    void (async () => {
      const menu = await waitFor(contents, value => !!value.click, 20_000)
      assert.ok(menu.click)
      window.focus()
      contents.sendInputEvent({type: 'mouseMove', ...menu.click})
      contents.sendInputEvent({type: 'mouseDown', button: 'left', clickCount: 1, ...menu.click})
      contents.sendInputEvent({type: 'mouseUp', button: 'left', clickCount: 1, ...menu.click})
      const origin = await waitFor(contents, value => value.ready && value.map === town && value.frame > 2, 60_000)
      assert.deepEqual(origin.location, [84191, 90237])
      assert.ok(origin.targets.includes(entrance))
      const melee = await contents.executeJavaScript(`(async () => {
        const client = globalThis.AGate._engine.client;
        const combat = await client.refreshCombat();
        return {supported: combat?.supported === true, targets: combat?.targets?.length ?? 0,
          attackButton: !!document.querySelector('[data-action="attack-target"]:enabled')};
      })()`)

      await contents.executeJavaScript(startFrames)
      await request('start')
      const follow = async (id: string, map: string, epoch: number) => {
        const start = performance.now()
        const [landing] = await Promise.all([
          waitFor(contents, value => value.ready && value.map === map && value.epoch > epoch, 95_000),
          contents.executeJavaScript(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)}).then(() => true)`),
        ])
        return {map, location: landing.location, sound: landing.sound, epoch: landing.epoch, elapsedMs: performance.now() - start}
      }
      const inside = await follow(entrance, temple, origin.epoch)
      assert.deepEqual(inside.location, [83, 98])
      assert.deepEqual(inside.sound, [0, 0])
      const returned = await follow(exit, town, inside.epoch)
      assert.deepEqual(returned.location, [84178, 90220])
      assert.deepEqual(returned.sound, [4, 30])
      const renderer = await contents.executeJavaScript(`(() => {
        const capture = globalThis.__alphaDesktopCapture, client = globalThis.AGate._engine.client;
        capture.active = false;
        return {...capture, lastFrame: client.scene.frameCount};
      })()`)
      const {profile: cpu, ...samples} = await request('stop')
      const manifest = readFileSync(path.join(process.env.OPENARCANUM_DATA_PATH!, 'alpha-world-manifest.json'))
      writeFileSync(path.join(work, 'samples.json'), JSON.stringify({
        worldSha256: hash(manifest), electron: process.versions.electron, origin, routes: [inside, returned], melee, renderer, authority: samples, errors,
      }) + '\n')
      if (cpu) writeFileSync(path.join(work, 'authority.cpuprofile'), JSON.stringify(cpu))
      assert.equal(errors.length, 0, 'Renderer logged errors')
      app.quit()
    })().catch(error => {
      console.error(error)
      app.exit(1)
    })
  })
})

require(path.join(root, 'dist-electron/main.cjs'))
