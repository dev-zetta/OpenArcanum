// SPDX-License-Identifier: GPL-3.0-or-later
import os from 'node:os'
import { Worker } from 'node:worker_threads'
import type { OamodCompression } from '../modules/OamodArchive'

export interface OamodReadJob {
  readonly kind: 'oamod'
  readonly slot: number
  readonly archivePath: string
  readonly dataOffset: number
  readonly packedBytes: number
  readonly compression: OamodCompression
}

export interface LooseReadJob {
  readonly kind: 'loose'
  readonly slot: number
  readonly filePath: string
  readonly maxBytes: number
}

export type AssetWorkerReadJob = OamodReadJob | LooseReadJob

interface WorkerBatchReply {
  readonly reqId: number
  readonly results: readonly {
    readonly slot: number
    readonly buffer: ArrayBuffer | null
    readonly byteOffset?: number
    readonly byteLength?: number
  }[]
}

const WORKER_SCRIPT = `'use strict';
const { parentPort } = require('node:worker_threads');
const fs = require('node:fs');
const zlib = require('node:zlib');

const openFds = new Map();

function getFd(archivePath) {
  let fd = openFds.get(archivePath);
  if (fd === undefined) {
    fd = fs.openSync(archivePath, 'r');
    openFds.set(archivePath, fd);
  }
  return fd;
}

function toOwnedBuffer(buf) {
  if (buf.byteOffset === 0 && buf.byteLength === buf.buffer.byteLength) {
    return buf.buffer;
  }
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return copy.buffer;
}

parentPort.on('message', (msg) => {
  if (msg && msg.type === 'close') {
    for (const fd of openFds.values()) {
      try { fs.closeSync(fd); } catch {}
    }
    openFds.clear();
    process.exit(0);
    return;
  }
  const { reqId, jobs } = msg;
  const results = new Array(jobs.length);
  const transfer = [];
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    try {
      if (job.kind === 'oamod') {
        const fd = getFd(job.archivePath);
        const packed = Buffer.allocUnsafe(job.packedBytes);
        let offset = 0;
        while (offset < job.packedBytes) {
          const read = fs.readSync(fd, packed, offset, job.packedBytes - offset, job.dataOffset + offset);
          if (read <= 0) throw new Error('Short read');
          offset += read;
        }
        let out;
        if (job.compression === 'store') {
          out = packed;
        } else if (job.compression === 'deflate') {
          out = zlib.inflateRawSync(packed);
        } else {
          out = zlib.zstdDecompressSync(packed);
        }
        const ab = toOwnedBuffer(out);
        transfer.push(ab);
        results[i] = { slot: job.slot, buffer: ab, byteOffset: 0, byteLength: out.byteLength };
      } else {
        const stat = fs.statSync(job.filePath);
        if (!stat.isFile() || stat.size > job.maxBytes) {
          results[i] = { slot: job.slot, buffer: null };
        } else {
          const out = fs.readFileSync(job.filePath);
          const ab = toOwnedBuffer(out);
          transfer.push(ab);
          results[i] = { slot: job.slot, buffer: ab, byteOffset: 0, byteLength: out.byteLength };
        }
      }
    } catch {
      results[i] = { slot: job.slot, buffer: null };
    }
  }
  parentPort.postMessage({ reqId, results }, transfer);
});
`

interface WorkerSlot {
  readonly worker: Worker
  readonly pending: Map<number, { resolve: (reply: WorkerBatchReply) => void; reject: (err: Error) => void }>
  dead: boolean
}

/**
 * Multi-worker Node worker_threads pool for parallel .oamod decompression and
 * loose asset reads with zero-copy ArrayBuffer transfers back to the caller.
 */
export class AssetWorkerPool {
  private readonly size: number
  private workers: WorkerSlot[] = []
  private nextReqId = 1
  private disposed = false
  private failed = false

  constructor(workerCount?: number) {
    const cpus = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length
    this.size = Math.max(2, Math.min(4, workerCount ?? Math.max(2, cpus - 1)))
  }

  get workerCount(): number {
    return this.workers.length
  }

  private ensureStarted(): boolean {
    if (this.disposed || this.failed) return false
    if (this.workers.length > 0) return true
    try {
      for (let i = 0; i < this.size; i++) {
        const worker = new Worker(WORKER_SCRIPT, { eval: true })
        worker.unref()
        const slot: WorkerSlot = { worker, pending: new Map(), dead: false }
        worker.on('message', (msg: WorkerBatchReply) => {
          const entry = slot.pending.get(msg.reqId)
          if (!entry) return
          slot.pending.delete(msg.reqId)
          entry.resolve(msg)
        })
        worker.on('error', err => {
          slot.dead = true
          for (const [, entry] of slot.pending) entry.reject(err)
          slot.pending.clear()
        })
        worker.on('exit', () => {
          slot.dead = true
          for (const [, entry] of slot.pending) entry.reject(new Error('Asset worker exited'))
          slot.pending.clear()
        })
        this.workers.push(slot)
      }
      return true
    } catch {
      this.failed = true
      this.dispose()
      return false
    }
  }

  async readBatch(jobs: readonly AssetWorkerReadJob[]): Promise<Map<number, Uint8Array | null> | null> {
    if (jobs.length === 0) return new Map()
    if (!this.ensureStarted()) return null
    const live = this.workers.filter(w => !w.dead)
    if (live.length === 0) {
      this.failed = true
      return null
    }
    const shardCount = Math.min(live.length, jobs.length)
    const shards: AssetWorkerReadJob[][] = Array.from({ length: shardCount }, () => [])
    for (let i = 0; i < jobs.length; i++) {
      shards[i % shardCount]!.push(jobs[i]!)
    }
    try {
      const replies = await Promise.all(
        shards.map((shard, index) => {
          const workerSlot = live[index]!
          const reqId = this.nextReqId++
          return new Promise<WorkerBatchReply>((resolve, reject) => {
            workerSlot.pending.set(reqId, { resolve, reject })
            workerSlot.worker.postMessage({ reqId, jobs: shard })
          })
        }),
      )
      const out = new Map<number, Uint8Array | null>()
      for (const reply of replies) {
        for (const item of reply.results) {
          out.set(
            item.slot,
            item.buffer ? new Uint8Array(item.buffer, item.byteOffset ?? 0, item.byteLength ?? item.buffer.byteLength) : null,
          )
        }
      }
      return out
    } catch {
      return null
    }
  }

  dispose(): void {
    this.disposed = true
    const current = this.workers
    this.workers = []
    for (const slot of current) {
      slot.dead = true
      for (const [, entry] of slot.pending) entry.reject(new Error('AssetWorkerPool disposed'))
      slot.pending.clear()
      try {
        slot.worker.postMessage({ type: 'close' })
      } catch {
        /* ignore */
      }
      void slot.worker.terminate().catch(() => {})
    }
  }
}
