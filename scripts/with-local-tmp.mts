// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const projectRoot = path.resolve(import.meta.dirname, '..')
const temporaryRoot = path.join(projectRoot, 'local-tmp')
const scratch = path.join(temporaryRoot, 'scratch')
const logsDir = path.join(temporaryRoot, 'logs')
for (const directory of [temporaryRoot, scratch, logsDir]) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  const stat = fs.lstatSync(directory)
  if (!stat.isDirectory() || stat.isSymbolicLink())
    throw new Error(`Expected a local temporary directory: ${directory}`)
}

function purgeDirectoryChildren(directory: string, maxAgeMs = 0, deadlineMs = Infinity): number {
  if (!fs.existsSync(directory) || Date.now() >= deadlineMs) return 0
  const stat = fs.lstatSync(directory)
  if (!stat.isDirectory() || stat.isSymbolicLink()) return 0
  const cutoff = Date.now() - maxAgeMs
  let removed = 0
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (Date.now() >= deadlineMs) break
    const target = path.join(directory, entry.name)
    try {
      if (maxAgeMs > 0) {
        const entryStat = fs.lstatSync(target)
        if (entryStat.mtimeMs > cutoff) continue
      }
      fs.rmSync(target, { recursive: true, force: true })
      removed++
    } catch {
      // Concurrent active process or transient entry; leave untouched.
    }
  }
  return removed
}

function maybeSweepStaleScratch(): void {
  if (process.env.OPENARCANUM_LOCAL_TMP_ACTIVE === '1') return
  const ttlHours = Number(process.env.OPENARCANUM_SCRATCH_TTL_HOURS ?? '24')
  if (!Number.isFinite(ttlHours) || ttlHours <= 0) return
  const marker = path.join(temporaryRoot, '.last-gc')
  const intervalMs = 6 * 60 * 60 * 1000
  try {
    const stat = fs.statSync(marker)
    if (Date.now() - stat.mtimeMs < intervalMs) return
  } catch {}
  try {
    fs.writeFileSync(marker, `${new Date().toISOString()}\n`, { mode: 0o600 })
    const maxAgeMs = ttlHours * 60 * 60 * 1000
    const deadlineMs = Date.now() + 400
    for (const dir of [scratch, logsDir, path.join(temporaryRoot, 'tests'), path.join(temporaryRoot, 'typecheck')]) {
      purgeDirectoryChildren(dir, maxAgeMs, deadlineMs)
      if (Date.now() >= deadlineMs) break
    }
  } catch {}
}

const env: NodeJS.ProcessEnv = {
  ...process.env,
  TMPDIR: scratch,
  TMP: scratch,
  TEMP: scratch,
  OPENARCANUM_LOCAL_TMP_ROOT: temporaryRoot,
  OPENARCANUM_LOCAL_TMP_ACTIVE: '1',
}
// Scratch routing does not constrain anonymous process memory. A command
// child exhausted host RAM on 2026-10-16; cap JS heaps as well as Linux data
// allocations below. Descendants inherit both limits, including test workers.
// Nested npm scripts re-enter this launcher. Retain a smaller numeric heap
// selection and one effective option per selected generation. Token boundaries
// preserve unrelated quoted options (including preload paths containing spaces).
const optionTokens = env.NODE_OPTIONS?.match(/(?:[^\s"]+|"(?:\\.|[^"\\])*")+/g) || []
const retainedOptions: string[] = []
const heaps = { old: 2048, semi: 8 }
let semiSelected = false
for (let index = 0; index < optionTokens.length; index++) {
  const token = optionTokens[index]!,
    numeric = /^--max[-_](old|semi)[-_]space[-_]size(?:=(\d+))?$/.exec(token.replaceAll('"', ''))
  let value = numeric?.[2]
  if (numeric && value === undefined && /^\d+$/.test(optionTokens[index + 1]?.replaceAll('"', '') || ''))
    value = optionTokens[++index]!.replaceAll('"', '')
  if (!numeric || value === undefined) {
    retainedOptions.push(token)
    continue
  }
  const generation = numeric[1] as 'old' | 'semi',
    selected = Number(value)
  if (generation === 'semi') semiSelected = true
  // Zero asks Node to choose its default; it is not a smaller memory ceiling.
  if (Number.isSafeInteger(selected) && selected > 0) heaps[generation] = Math.min(heaps[generation], selected)
}
env.NODE_OPTIONS = [
  ...retainedOptions,
  `--max-old-space-size=${heaps.old}`,
  ...(semiSelected ? [`--max-semi-space-size=${heaps.semi}`] : []),
].join(' ')
// Java does not use TMPDIR for java.io.tmpdir. Quote the complete JVM option
// so checkouts with spaces work too; preserve other user-supplied options.
const javaOption = `"-Djava.io.tmpdir=${scratch.replaceAll('\\', '/').replaceAll('"', '\\"')}"`
if (!env.JAVA_TOOL_OPTIONS?.includes(javaOption))
  env.JAVA_TOOL_OPTIONS = [env.JAVA_TOOL_OPTIONS, javaOption].filter(Boolean).join(' ')

let [command, ...args] = process.argv.slice(2)
if (command === '--clean') {
  let removed = 0
  for (const sub of ['scratch', 'logs', 'tests', 'typecheck', 'profiles']) {
    removed += purgeDirectoryChildren(path.join(temporaryRoot, sub), 0)
  }
  process.stdout.write(`Cleaned ${removed} entries under ${temporaryRoot}\n`)
  process.exit(0)
}
if (!command || command === '--print-temp') {
  process.stdout.write(`${scratch}\n`)
  if (!command) process.stderr.write('Run a command with project-local scratch: npm run local -- npm test\n')
  process.exit(0)
}
maybeSweepStaleScratch()
if (command === 'node') command = process.execPath
else if (command === 'npm') {
  // npm run local supplies the CLI path on every platform, avoiding .cmd
  // shell quoting on Windows and preserving literal child arguments.
  const npmCli = process.env.npm_execpath
  if (npmCli && fs.existsSync(npmCli)) {
    args.unshift(npmCli)
    command = process.execPath
  } else if (process.platform === 'win32') {
    const bundledCli = path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
    if (!fs.existsSync(bundledCli)) throw new Error('Use npm run local -- npm ... to resolve the npm CLI on Windows')
    args.unshift(bundledCli)
    command = process.execPath
  }
} else if (process.platform === 'win32') {
  const directBins: Record<string, string> = {
    tsc: path.join(projectRoot, 'node_modules/typescript/bin/tsc'),
    vite: path.join(projectRoot, 'node_modules/vite/bin/vite.js'),
  }
  const direct = directBins[command]
  if (direct && fs.existsSync(direct)) {
    args.unshift(direct)
    command = process.execPath
  } else {
    const cmdBin = path.join(projectRoot, 'node_modules/.bin', `${command}.cmd`)
    if (fs.existsSync(cmdBin)) {
      args = ['/d', '/s', '/c', cmdBin, ...args]
      command = process.env.ComSpec || 'cmd.exe'
    }
  }
}

if (process.platform === 'linux') {
  const limiter = ['/usr/bin/prlimit', '/bin/prlimit'].find(filename => fs.existsSync(filename))
  if (!limiter) throw new Error('Project commands require prlimit (util-linux) on Linux to bound anonymous allocations')
  // RLIMIT_DATA includes writable anonymous mmap, unlike V8's JS heap limit.
  // Do not use RLIMIT_AS: Node and Java reserve large uncommitted address spaces.
  // Disable core dumps so an allocation failure cannot dump gigabytes to disk.
  const inheritedData = /^Max data size\s+(\d+|unlimited)\s+(\d+|unlimited)\s+bytes\s*$/m.exec(
    fs.readFileSync('/proc/self/limits', 'utf8'),
  )
  if (!inheritedData) throw new Error('Cannot determine inherited Linux data limits')
  const dataCeiling = inheritedData
    .slice(1)
    .reduce(
      (ceiling, value) => (value === 'unlimited' ? ceiling : BigInt(value) < ceiling ? BigInt(value) : ceiling),
      8589934592n,
    )
  // A nested launcher must never raise either inherited bound. Tighten both to
  // the smallest inherited limit and the project ceiling, including zero.
  args = [`--data=${dataCeiling}:${dataCeiling}`, '--core=0:0', '--', command, ...args]
  command = limiter
}
const child = spawn(command, args, { env, stdio: 'inherit' })
child.once('error', error => {
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
})
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    if (child.exitCode === null) child.kill(signal)
  })
child.once('exit', (code, signal) => {
  process.exitCode = code ?? (signal === 'SIGINT' ? 130 : signal === 'SIGTERM' ? 143 : 1)
})
