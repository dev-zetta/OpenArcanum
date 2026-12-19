// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  readSoundSchemeCatalog,
  assertSoundLoopPcmHeader,
  type SoundSchemeCatalog,
} from '../../shared/audio/SoundSchemes'
const assertDraft = ScriptEngine.prototype.assertDraft
export default class AuthoritySoundSchemes {
  readonly catalog: SoundSchemeCatalog
  readonly identity: string
  #engine: ScriptEngine | null = null
  #root: string
  #files = new Map<string, { path: string; signature: string }>()
  #catalogBytes: Buffer
  constructor(directory: string) {
    this.#root = fs.realpathSync(directory)
    const metadata = fs.lstatSync(path.join(this.#root, 'catalog.json'))
    if (!metadata.isFile() || metadata.isSymbolicLink() || metadata.size > 1048576)
      throw Error('Bounded regular sound catalog required')
    this.#catalogBytes = fs.readFileSync(path.join(this.#root, 'catalog.json'))
    if (this.#catalogBytes.length > 1048576) throw Error('Sound catalog exceeds bound')
    this.identity = createHash('sha256').update(this.#catalogBytes).digest('hex')
    this.catalog = readSoundSchemeCatalog(JSON.parse(this.#catalogBytes.toString('utf8')))
    for (const s of this.catalog.schemes)
      for (const t of s.tracks)
        if (!this.#files.has(t.file)) {
          const file = path.join(this.#root, t.file),
            st = fs.lstatSync(file)
          if (!st.isFile() || st.isSymbolicLink() || st.size > 64 * 1024 * 1024 || fs.realpathSync(file) !== file)
            throw Error('Sound track must be a bounded contained regular file')
          const fd = fs.openSync(file, 'r'),
            h = createHash('sha256'),
            b = Buffer.allocUnsafe(65536)
          try {
            const header = Buffer.alloc(44)
            if (fs.readSync(fd, header, 0, 44, 0) !== 44) throw Error('Truncated sound PCM')
            assertSoundLoopPcmHeader(header, st.size)
            for (;;) {
              const n = fs.readSync(fd, b, 0, b.length, null)
              if (!n) break
              h.update(b.subarray(0, n))
            }
          } finally {
            fs.closeSync(fd)
          }
          if (h.digest('hex') !== t.sha256) throw Error('Sound track hash mismatch')
          this.#files.set(t.file, { path: file, signature: this.#signature(file) })
        }
    Object.freeze(this)
  }
  #signature(file: string): string {
    const s = fs.lstatSync(file)
    if (!s.isFile() || s.isSymbolicLink()) throw Error('Sound asset replaced')
    return [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs].join('/')
  }
  bind(engine: ScriptEngine): void {
    if (this.#engine) throw Error('Sound owner already bound')
    this.#engine = engine
  }
  select(music: number, ambient: number, draft: ScriptTransactionDraft): string {
    const engine = this.#engine
    if (!engine) throw Error('Sound owner is not bound')
    assertDraft.call(engine, draft)
    return draft.guard(() => {
      const selected = [music, ambient].map(id => {
        const row = this.catalog.schemes.find(s => s.id === id)
        if (!row) throw Error('Unsupported sound scheme ' + id + ' requested as ' + music + '/' + ambient)
        return row
      })
      const review = () => {
        if (this.#engine !== engine) throw Error('Sound world retired')
        for (const s of selected)
          for (const t of s.tracks) {
            const file = this.#files.get(t.file)!
            if (this.#signature(file.path) !== file.signature) throw Error('Sound asset changed before publication')
          }
      }
      review()
      draft.enlist({ preflightApply: review, apply: review, rollback() {}, publish: review })
      return this.identity
    })
  }
  serve(request: IncomingMessage, response: ServerResponse): boolean {
    const url = new URL(request.url || '/', 'http://localhost')
    if (!url.pathname.startsWith('/sound/')) return false
    const file = url.pathname.slice(7)
    response.setHeader('Access-Control-Allow-Origin', '*')
    response.setHeader('Cache-Control', 'no-store')
    if (request.method !== 'GET') {
      response.writeHead(405)
      response.end()
      return true
    }
    if (file === 'catalog.json') {
      response.setHeader('Content-Type', 'application/json')
      response.end(this.#catalogBytes)
      return true
    }
    const row = this.#files.get(file)
    if (!row || this.#signature(row.path) !== row.signature) {
      response.writeHead(404)
      response.end()
      return true
    }
    response.setHeader(
      'Content-Type',
      file.endsWith('.wav') ? 'audio/wav' : file.endsWith('.mp3') ? 'audio/mpeg' : 'audio/ogg',
    )
    fs.createReadStream(row.path)
      .on('error', () => response.destroy())
      .pipe(response)
    return true
  }
  dispose(): void {
    this.#engine = null
    this.#files.clear()
  }
}
