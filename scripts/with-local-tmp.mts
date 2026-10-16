// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const projectRoot = path.resolve(import.meta.dirname, '..')
const temporaryRoot = path.join(projectRoot, 'local-tmp')
const scratch = path.join(temporaryRoot, 'scratch')
for (const directory of [temporaryRoot, scratch, path.join(temporaryRoot, 'logs')]) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  const stat = fs.lstatSync(directory)
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`Expected a local temporary directory: ${directory}`)
}

const env: NodeJS.ProcessEnv = { ...process.env, TMPDIR: scratch, TMP: scratch, TEMP: scratch,
  OPENARCANUM_LOCAL_TMP_ROOT: temporaryRoot }
// Scratch routing does not constrain anonymous process memory. A command
// child exhausted host RAM on 2026-10-16; cap JS heaps as well as Linux data
// allocations below. Descendants inherit both limits, including test workers.
// Nested npm scripts re-enter this launcher. Keep one effective heap option,
// replacing inherited alternatives rather than growing NODE_OPTIONS each time.
env.NODE_OPTIONS = [env.NODE_OPTIONS?.replace(/(?:^|\s)--max[-_]old[-_]space[-_]size(?:=|\s+)\d+(?=\s|$)/g, '').trim(),
  '--max-old-space-size=2048'].filter(Boolean).join(' ')
// Java does not use TMPDIR for java.io.tmpdir. Quote the complete JVM option
// so checkouts with spaces work too; preserve other user-supplied options.
const javaOption = `"-Djava.io.tmpdir=${scratch.replaceAll('\\', '/').replaceAll('"', '\\"')}"`
if (!env.JAVA_TOOL_OPTIONS?.includes(javaOption)) env.JAVA_TOOL_OPTIONS = [env.JAVA_TOOL_OPTIONS, javaOption].filter(Boolean).join(' ')

let [command, ...args] = process.argv.slice(2)
if (!command || command === '--print-temp') {
  process.stdout.write(`${scratch}\n`)
  if (!command) process.stderr.write('Run a command with project-local scratch: npm run local -- npm test\n')
  process.exit(0)
}
if (command === 'node') command = process.execPath
else if (command === 'npm') {
  // npm run local supplies the CLI path on every platform, avoiding .cmd
  // shell quoting on Windows and preserving literal child arguments.
  const npmCli = process.env.npm_execpath
  if (npmCli && fs.existsSync(npmCli)) { args.unshift(npmCli); command = process.execPath }
  else if (process.platform === 'win32') {
    const bundledCli = path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
    if (!fs.existsSync(bundledCli)) throw new Error('Use npm run local -- npm ... to resolve the npm CLI on Windows')
    args.unshift(bundledCli); command = process.execPath
  }
}

if (process.platform === 'linux') {
  const limiter = ['/usr/bin/prlimit', '/bin/prlimit'].find(filename => fs.existsSync(filename))
  if (!limiter) throw new Error('Project commands require prlimit (util-linux) on Linux to bound anonymous allocations')
  // RLIMIT_DATA includes writable anonymous mmap, unlike V8's JS heap limit.
  // Do not use RLIMIT_AS: Node and Java reserve large uncommitted address spaces.
  // Disable core dumps so an allocation failure cannot dump gigabytes to disk.
  args = ['--data=8589934592:8589934592', '--core=0:0', '--', command, ...args]
  command = limiter
}
const child = spawn(command, args, { env, stdio: 'inherit' })
child.once('error', error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1 })
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { if (child.exitCode === null) child.kill(signal) })
child.once('exit', (code, signal) => { process.exitCode = code ?? (signal === 'SIGINT' ? 130 : signal === 'SIGTERM' ? 143 : 1) })
