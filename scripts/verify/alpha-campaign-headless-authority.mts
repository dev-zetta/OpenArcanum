// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { mock } from 'node:test'
import { setImmediate as nextJob } from 'node:timers/promises'
import { readAlphaCampaignCheckpoint } from './alpha-desktop-authority.mts'
import { alphaRegions } from '../import/alpha-source-profile.mts'

export const authorityArgs = ['--max-old-space-size=512', '--max-semi-space-size=8', '--v8-pool-size=1']
export const tickMs = 25
export const meleeSeed = 92
export type AuthorityRequest =
  | { type: 'start' | 'stop' | 'seed' }
  | { type: 'tick'; elapsedMs: number }
  | { type: 'facing'; actor: string }
  | { type: 'wait'; actor: string }
  | { type: 'checkpoint'; opponent: string; sogg: string }
export type AuthorityRuntime = { pid: number; node: string; argv: string[]; tickMs: number; dataLimitBytes: number }
export type AuthorityReply = {
  revision?: number
  turning?: boolean
  waitDurationMs?: number | null
  error?: string
  runtime?: AuthorityRuntime
  connection?: { url: string; token: string; protocolVersion: 53 }
  records?: ReturnType<typeof readAlphaCampaignCheckpoint>
}

type ServerModule = typeof import('../../@openarcanum/agate/dist-types/server/authority/AuthorityServer')

export async function serve(bundle: string, data: string, checkpoint: string) {
  assert.ok(authorityArgs.every(arg => process.execArgv.includes(arg)))
  const dataLimit = /^Max data size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(await readFile('/proc/self/limits', 'utf8'))
  assert.deepEqual(dataLimit?.slice(1), ['8589934592', '8589934592'])
  const { createAuthorityServer } = createRequire(import.meta.url)(bundle) as ServerModule
  let now = performance.now()
  const clock = mock.method(performance, 'now', () => now)
  const server = createAuthorityServer({
    dataPath: data,
    mapId: alphaRegions.town.name,
    tickMs,
    checkpointPath: checkpoint,
    scriptManifestPath: path.join(data, 'scripts/alpha/manifest.json'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  const scheduler = server as unknown as {
    sourceSpellWorld: { animationSchedulerView(): { cells: readonly { lane: string; subject: string }[] } }
  }
  const errors: string[] = []
  const originalError = console.error
  console.error = (...args) => {
    errors.push(args.map(String).join(' '))
    originalError(...args)
  }
  let closing = false
  const stop = async () => {
    if (closing) return
    closing = true
    try {
      await server.stop()
    } finally {
      clock.mock.restore()
      console.error = originalError
    }
    assert.deepEqual(errors, [], 'The headless authority logged errors')
  }
  const dispatch = async (request: AuthorityRequest): Promise<AuthorityReply> => {
    switch (request.type) {
      case 'start': {
        const { url, ownerToken, version } = await server.start()
        clearInterval(server.timer!)
        server.timer = null
        assert.equal(server.options.tickMs, tickMs)
        return {
          connection: { url, token: ownerToken, protocolVersion: version },
          runtime: {
            pid: process.pid,
            node: process.version,
            argv: process.execArgv,
            tickMs,
            dataLimitBytes: Number(dataLimit![1]),
          },
        }
      }
      case 'tick':
        now = Math.max(now, server.scriptTickAt) + request.elapsedMs
        await server.advanceSimulationAsync(now)
        await nextJob() // Release per-job WeakRef keep-alives after each committed frame.
        assert.deepEqual(errors, [], 'The headless authority logged errors')
        return { revision: server.revision }
      case 'facing':
        return {
          turning: scheduler.sourceSpellWorld
            .animationSchedulerView()
            .cells.some(cell => cell.lane === 'pc-turn' || (cell.lane === 'turn' && cell.subject === request.actor)),
        }
      case 'wait': {
        const deadline = server.originalSocial?.party.member(request.actor)?.waitDeadlineGameMs
        return { waitDurationMs: deadline == null ? null : deadline - server.scripts.clockMs }
      }
      case 'seed': {
        // Match the desktop benchmark's seed after the wind-up has consumed its native RNG reads.
        const tx = server.scripts.engine.prepareDraft(draft => draft.seedOriginalRandom(meleeSeed), {
          scriptId: 'engine:alpha-desktop-melee-seed',
          line: 0,
        })
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        return {}
      }
      case 'checkpoint':
        // The owner command already serialized the checkpoint. Read just the
        // four owners used in the comparison without building a second image.
        return {
          records: readAlphaCampaignCheckpoint(
            {
              scripts: server.scripts.snapshot(),
              originalSocial: server.originalSocial?.snapshot() ?? null,
              character: server.progression.checkpointState(),
              equipment: server.equipment.checkpointState(),
            },
            request.opponent,
            request.sogg,
          ),
        }
      case 'stop':
        await stop()
        return {}
    }
  }
  process.on('message', raw => {
    const request = raw as AuthorityRequest
    void dispatch(request)
      .then(result =>
        process.send?.(result, () => {
          if (request.type === 'stop' && process.connected) process.disconnect?.()
        }),
      )
      .catch((error: unknown) => {
        const message = error instanceof Error ? (error.stack ?? error.message) : String(error)
        process.send?.({ error: message })
        process.exitCode = 1
      })
  })
  process.once('disconnect', () => {
    void stop().catch(error => {
      console.error(error)
      process.exitCode = 1
    })
  })
}
