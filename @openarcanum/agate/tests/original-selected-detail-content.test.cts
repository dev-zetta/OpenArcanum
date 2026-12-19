// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalSelectedDetailContent'; export {parseOriginalDescriptionMessages} from './server/authority/OriginalObjectDescription';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-selected-detail-content.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const sha = (bytes: Uint8Array) => crypto.createHash('sha256').update(bytes).digest('hex')
const statuses = '{27}{Owned magic lock}\n{9}{Owned locked}\n{26}{Owned jammed}\n{10}{Owned unlocked}\n'
function input(raw: Uint8Array = Buffer.from(statuses)) {
  const files = new Map<string, Uint8Array>([['source/intgame.mes', raw]])
  const document: any = {
    format: 'openarcanum-original-selected-details',
    version: 1,
    profile: 'native-selected-detail-text-v1',
    intgame: { path: 'source/intgame.mes', sourceEntry: 'owned/mes/intgame.mes', sha256: sha(raw) },
  }
  return {
    raw,
    files,
    document,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}
test('explicit whole source supplies required status rows without sorting or rewriting bytes', async () => {
  const f = input(),
    originalHash = sha(f.raw),
    content = await api.loadOriginalSelectedDetailContent(f.document, f.reader)
  api.assertOriginalSelectedDetailContent(content)
  assert.equal(content.message(9), 'Owned locked')
  assert.equal(content.message(10), 'Owned unlocked')
  assert.equal(content.message(26), 'Owned jammed')
  assert.equal(content.message(27), 'Owned magic lock')
  assert.equal(content.message(0), null)
  assert.equal(content.message(-1), null)
  assert.equal(content.source.sha256, originalHash)
  assert.equal(sha(f.raw), originalHash)
  assert.equal(Object.isFrozen(content), true)
  assert.equal(Object.isFrozen(content.source), true)
})
test('CP1252, complete-row annotations and exact empty status text share the accepted description grammar', async () => {
  const raw = Buffer.concat([
    Buffer.from(statuses.replace('{9}{Owned locked}', '{9}{}') + '{99}{Owned '),
    Buffer.from([0x80, 0xe9]),
    Buffer.from('} human annotation\r\n// {comment braces}\r\n{1}{First}\n'),
  ])
  const f = input(raw),
    content = await api.loadOriginalSelectedDetailContent(f.document, f.reader)
  assert.equal(content.message(9), '')
  assert.equal(content.message(99), 'Owned €é')
  assert.equal(api.parseOriginalDescriptionMessages(raw).get(99), content.message(99))
})
test('content detaches descriptor and raw bytes and binds identity to exact supplier provenance', async () => {
  const f = input(),
    first = await api.loadOriginalSelectedDetailContent(f.document, f.reader)
  const g = input(),
    same = await api.loadOriginalSelectedDetailContent(g.document, g.reader)
  assert.equal(first.identity, same.identity)
  g.document.intgame.sourceEntry = 'another-archive/MES/INTGAME.MES'
  const other = await api.loadOriginalSelectedDetailContent(g.document, g.reader)
  assert.notEqual(first.identity, other.identity)
  f.raw.fill(0)
  f.document.intgame.path = 'changed.mes'
  f.files.clear()
  assert.equal(first.message(9), 'Owned locked')
  assert.equal(first.source.path, 'source/intgame.mes')
})
test('required status coverage never borrows another file or an authored fallback', async () => {
  for (const id of [9, 10, 26, 27]) {
    const f = input(
      Buffer.from(
        statuses
          .split('\n')
          .filter(row => !row.startsWith(`{${id}}`))
          .join('\n'),
      ),
    )
    await assert.rejects(api.loadOriginalSelectedDetailContent(f.document, f.reader), /required selected status/)
  }
})
test('strict descriptor and contained MES identity reject foreign fields, paths and archive guesses', async () => {
  for (const change of [
    (f: any) => {
      f.document.extra = true
    },
    (f: any) => {
      f.document.profile = 'guessed'
    },
    (f: any) => {
      f.document.intgame.extra = 1
    },
    (f: any) => {
      f.document.intgame.path = '../outside'
    },
    (f: any) => {
      f.document.intgame.path = '/absolute'
    },
    (f: any) => {
      f.document.intgame.sourceEntry = 'mes/not-intgame.mes'
    },
    (f: any) => {
      f.document.intgame.sourceEntry = 'archive/../mes/intgame.mes'
    },
    (f: any) => {
      f.document.intgame.sourceEntry = 'archive\\mes\\intgame.mes'
    },
    (f: any) => {
      f.document.intgame.sha256 = 'A'.repeat(64)
    },
  ]) {
    const f = input()
    change(f)
    await assert.rejects(api.loadOriginalSelectedDetailContent(f.document, f.reader), /selected details/)
  }
})
test('descriptor accessors and proxies are rejected before observation', async () => {
  const f = input()
  let reads = 0
  Object.defineProperty(f.document, 'intgame', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  await assert.rejects(api.loadOriginalSelectedDetailContent(f.document, f.reader), /own descriptor/)
  const proxy = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('observed')
      },
      getPrototypeOf() {
        reads++
        throw Error('observed')
      },
    },
  )
  await assert.rejects(api.loadOriginalSelectedDetailContent(proxy, f.reader), /plain descriptor/)
  assert.equal(reads, 0)
})
test('source hash, missing bytes, non-byte arrays and proxy source boundaries fail explicitly', async () => {
  const f = input()
  f.document.intgame.sha256 = '0'.repeat(64)
  await assert.rejects(api.loadOriginalSelectedDetailContent(f.document, f.reader), /hash differs/)
  const missing = input()
  missing.files.clear()
  await assert.rejects(api.loadOriginalSelectedDetailContent(missing.document, missing.reader), /Uint8Array/)
  const wide = input()
  wide.files.set('source/intgame.mes', new Uint16Array(wide.raw.length) as any)
  await assert.rejects(api.loadOriginalSelectedDetailContent(wide.document, wide.reader), /Uint8Array/)
  let thenReads = 0,
    otherReads = 0
  const proxy = new Proxy(Buffer.from(statuses), {
    get(_target, key) {
      if (key === 'then') {
        thenReads++
        return undefined
      }
      otherReads++
      throw Error('source proxy observed')
    },
  })
  const p = input()
  p.files.set('source/intgame.mes', proxy)
  await assert.rejects(api.loadOriginalSelectedDetailContent(p.document, p.reader), /Uint8Array/)
  assert.equal(thenReads, 1, 'only async thenable assimilation observes then')
  assert.equal(otherReads, 0)
})
test('intrinsic byte intake ignores own byteLength and iteration overrides', async () => {
  const f = input()
  let reads = 0
  Object.defineProperty(f.raw, 'byteLength', {
    get() {
      reads++
      throw Error('own length observed')
    },
  })
  Object.defineProperty(f.raw, Symbol.iterator, {
    get() {
      reads++
      throw Error('iterator observed')
    },
  })
  const content = await api.loadOriginalSelectedDetailContent(f.document, f.reader)
  assert.equal(content.message(9), 'Owned locked')
  assert.equal(reads, 0)
})
test('malformed rows and text exceeding the 1999-byte CP1252 caller bound reject', async () => {
  for (const bad of [
    '{99}{one}{99}{two}',
    '{99}{nested{bad}}',
    '{99}',
    '{99}{bad\0text}',
    '{99}{' + 'x'.repeat(2000) + '}',
    '{99}{one}annotation {100}{two}',
    'leading unbraced text\n{99}{one}',
    '{99}{one}\nunbraced next line',
  ]) {
    const f = input(Buffer.from(statuses + bad))
    await assert.rejects(api.loadOriginalSelectedDetailContent(f.document, f.reader), /description/)
  }
  const valid = input(Buffer.from(statuses + '{99}{' + 'x'.repeat(1999) + '}'))
  assert.equal((await api.loadOriginalSelectedDetailContent(valid.document, valid.reader)).message(99).length, 1999)
})
test('source and row bounds reject before unbounded catalog construction', async () => {
  const large = input(Buffer.alloc(4 * 1024 * 1024 + 1))
  await assert.rejects(api.loadOriginalSelectedDetailContent(large.document, large.reader), /oversized/)
  const rows: string[] = [statuses]
  for (let id = 100; id < 100097; id++) rows.push(`{${id}}{}`)
  const crowded = input(Buffer.from(rows.join('\n')))
  await assert.rejects(api.loadOriginalSelectedDetailContent(crowded.document, crowded.reader), /row limit/)
})
test('lookup requires signed scalar IDs and assertion rejects forged content without invoking it', async () => {
  const f = input(),
    content = await api.loadOriginalSelectedDetailContent(f.document, f.reader)
  for (const id of [NaN, 1.5, 0x80000000, '9', Promise.resolve(9)])
    assert.throws(() => content.message(id), /signed message/)
  let reads = 0
  assert.throws(
    () =>
      api.assertOriginalSelectedDetailContent({
        message() {
          reads++
          return 'forged'
        },
      }),
    /foreign/,
  )
  assert.equal(reads, 0)
})
