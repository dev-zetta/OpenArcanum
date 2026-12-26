// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Local stdio MCP server for OpenArcanum's Ghidra 12.1.4 + Wine 11.0 Oracle.
 * Zero external dependencies — speaks JSON-RPC 2.0 MCP over stdin/stdout.
 *
 * Tools exposed:
 *  - oracle_status: Check local Ghidra, JDK, Wine, project .gpr, and game copy.
 *  - ghidra_ui_audit: Run ExportUiAudit.java headless (-noanalysis) into local-data/research/.
 *  - ghidra_decompile: Decompile one or more hex addresses from Arcanum.exe into local-data/research/.
 *  - oracle_wine_command: Run a bounded oracle.py subcommand (launch, capture, input, compare, stop, verify-source).
 */
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(SCRIPT_DIR, '../..')
const LAUNCHER = path.join(REPO_ROOT, 'scripts/with-local-tmp.mts')
const GHIDRA_SH = path.join(REPO_ROOT, 'scripts/oracle/ghidra.sh')
const WINE_SH = path.join(REPO_ROOT, 'scripts/oracle/wine.sh')
const ORACLE_PY = path.join(REPO_ROOT, 'scripts/oracle/oracle.py')
const PROJECTS_DIR = path.join(REPO_ROOT, 'local-data/reference/oracle/ghidra-projects')
const DEFAULT_PROJECT = 'Arcanum-a07f9ac1bb5a'
const RESEARCH_ROOT = path.join(REPO_ROOT, 'local-data/research')

interface JsonRpcRequest {
  readonly jsonrpc?: string
  readonly id?: string | number | null
  readonly method?: string
  readonly params?: Record<string, unknown>
}

interface ToolResult {
  readonly content: readonly { readonly type: 'text'; readonly text: string }[]
  readonly isError?: boolean
}

function sendResponse(id: string | number | null | undefined, result: unknown): void {
  if (id === undefined) return
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`)
}

function sendError(id: string | number | null | undefined, code: number, message: string): void {
  if (id === undefined) return
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } })}\n`)
}

function textResult(data: unknown, isError = false): ToolResult {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2)
  return { content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) }
}

function sanitizeOutputSubdir(raw: unknown, fallback: string): string {
  const candidate = typeof raw === 'string' && raw.trim() ? raw.trim() : fallback
  if (!/^[A-Za-z0-9._-]+$/.test(candidate)) {
    throw new Error('outputDirName must match /^[A-Za-z0-9._-]+$/')
  }
  return path.join(RESEARCH_ROOT, candidate)
}

async function runWrapped(
  command: string,
  args: readonly string[],
  timeoutMs = 180000,
): Promise<{ stdout: string; stderr: string }> {
  const res = await execFileAsync(process.execPath, [LAUNCHER, command, ...args], {
    cwd: REPO_ROOT,
    timeout: timeoutMs,
    maxBuffer: 8 * 1024 * 1024,
  })
  return { stdout: res.stdout, stderr: res.stderr }
}

async function handleOracleStatus(): Promise<ToolResult> {
  const toolsDir = path.join(REPO_ROOT, 'local-data/tools')
  const gprPath = path.join(PROJECTS_DIR, `${DEFAULT_PROJECT}.gpr`)
  const workingCopy = path.join(REPO_ROOT, 'local-data/reference/oracle/working-copy.json')
  const capturesDir = path.join(REPO_ROOT, 'local-data/reference/oracle/captures')

  let wineVersion = 'not installed'
  try {
    const out = await execFileAsync('bash', [WINE_SH, '--version'], { cwd: REPO_ROOT, timeout: 10000 })
    wineVersion = out.stdout.trim()
  } catch {
    wineVersion = 'unavailable'
  }

  let ghidraInstalled = false
  try {
    const prov = JSON.parse(fs.readFileSync(path.join(toolsDir, 'ghidra/provenance.json'), 'utf8')) as {
      directory?: string
    }
    ghidraInstalled = Boolean(
      prov.directory && fs.existsSync(path.join(toolsDir, 'ghidra', prov.directory, 'support/analyzeHeadless')),
    )
  } catch {
    ghidraInstalled = false
  }

  const captureCount = fs.existsSync(capturesDir)
    ? fs.readdirSync(capturesDir).filter(f => f.endsWith('.png')).length
    : 0

  return textResult({
    repoRoot: REPO_ROOT,
    ghidraInstalled,
    ghidraProjectExists: fs.existsSync(gprPath),
    ghidraProjectName: DEFAULT_PROJECT,
    wineVersion,
    workingCopyInitialized: fs.existsSync(workingCopy),
    existingWineCaptureCount: captureCount,
  })
}

async function handleGhidraUiAudit(args: Record<string, unknown>): Promise<ToolResult> {
  const outDir = sanitizeOutputSubdir(args.outputDirName, 'mcp-ui-audit')
  fs.mkdirSync(outDir, { recursive: true })
  const filterArg = typeof args.filter === 'string' && args.filter.trim() ? args.filter.trim() : 'all'
  const ghidraArgs = [
    GHIDRA_SH,
    '--headless',
    PROJECTS_DIR,
    DEFAULT_PROJECT,
    '-process',
    'Arcanum.exe',
    '-noanalysis',
    '-scriptPath',
    SCRIPT_DIR,
    '-postScript',
    'ExportUiAudit.java',
    outDir,
    filterArg,
  ]
  const res = await runWrapped('bash', ghidraArgs, 300000)
  const summaryPath = path.join(outDir, 'ui-audit-summary.json')
  const summary = fs.existsSync(summaryPath) ? JSON.parse(fs.readFileSync(summaryPath, 'utf8')) : null
  return textResult({
    ok: true,
    outputDir: outDir,
    summaryPath: fs.existsSync(summaryPath) ? summaryPath : null,
    summary,
    tailStdout: res.stdout.slice(-2000),
  })
}

async function handleGhidraDecompile(args: Record<string, unknown>): Promise<ToolResult> {
  const rawAddresses = Array.isArray(args.addresses) ? args.addresses : []
  const addresses = rawAddresses
    .filter((v): v is string => typeof v === 'string' && /^(0x)?[0-9a-fA-F]{6,8}$/.test(v.trim()))
    .map(v => v.trim())
  if (addresses.length === 0 || addresses.length > 20) {
    return textResult('Provide 1 to 20 valid hex addresses (e.g. ["0x00412340"]).', true)
  }
  const outDir = sanitizeOutputSubdir(args.outputDirName, 'mcp-decompile')
  fs.mkdirSync(outDir, { recursive: true })
  const project =
    typeof args.project === 'string' && /^[A-Za-z0-9._-]+$/.test(args.project.trim())
      ? args.project.trim()
      : DEFAULT_PROJECT
  const program =
    typeof args.program === 'string' && /^(Arcanum(-w|_window)?|WorldEd)\.exe$/.test(args.program.trim())
      ? args.program.trim()
      : 'Arcanum.exe'
  const ghidraArgs = [
    GHIDRA_SH,
    '--headless',
    PROJECTS_DIR,
    project,
    '-process',
    program,
    '-noanalysis',
    '-scriptPath',
    SCRIPT_DIR,
    '-postScript',
    'ExportUiAudit.java',
    outDir,
    `decompile:${addresses.join(',')}`,
  ]
  const res = await runWrapped('bash', ghidraArgs, 240000)
  const manifestPath = path.join(outDir, 'decompile-manifest.json')
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null
  return textResult({
    ok: true,
    outputDir: outDir,
    manifest,
    tailStdout: res.stdout.slice(-1500),
  })
}

const ALLOWED_ORACLE_ACTIONS = new Set(['launch', 'capture', 'input', 'compare', 'stop', 'verify-source'])

async function handleOracleWineCommand(args: Record<string, unknown>): Promise<ToolResult> {
  const action = typeof args.action === 'string' ? args.action.trim() : ''
  if (!ALLOWED_ORACLE_ACTIONS.has(action)) {
    return textResult(`Unsupported action "${action}". Allowed: ${[...ALLOWED_ORACLE_ACTIONS].join(', ')}`, true)
  }
  const extra = Array.isArray(args.args) ? args.args.filter((v): v is string => typeof v === 'string') : []
  const res = await runWrapped('python3', [ORACLE_PY, action, ...extra], 180000)
  return textResult({
    ok: true,
    action,
    stdout: res.stdout.trim(),
    stderr: res.stderr.trim().slice(-1500),
  })
}

const TOOLS = [
  {
    name: 'oracle_status',
    description:
      'Check local Ghidra 12.1.4, JDK 21, Wine 11.0, pre-analyzed Arcanum.exe Ghidra project, and Wine capture count.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ghidra_ui_audit',
    description:
      'Run headless Ghidra UI string/XREF/function extraction on Arcanum.exe (-noanalysis) into local-data/research/<outputDirName>.',
    inputSchema: {
      type: 'object',
      properties: {
        outputDirName: {
          type: 'string',
          description: 'Subdirectory name under local-data/research/ (alphanumeric, -, _, .).',
        },
        filter: { type: 'string', description: 'Optional substring filter or "all".' },
      },
    },
  },
  {
    name: 'ghidra_decompile',
    description:
      'Decompile 1 to 20 functions by hex address from the pre-analyzed Arcanum.exe Ghidra project into local-data/research/<outputDirName>.',
    inputSchema: {
      type: 'object',
      properties: {
        addresses: {
          type: 'array',
          items: { type: 'string' },
          description: 'Hex addresses to decompile, e.g. ["0x0044b120"].',
        },
        outputDirName: { type: 'string', description: 'Subdirectory name under local-data/research/.' },
        project: { type: 'string', description: 'Optional Ghidra project name (default: Arcanum-a07f9ac1bb5a).' },
        program: { type: 'string', description: 'Optional executable name (Arcanum.exe or WorldEd.exe).' },
      },
      required: ['addresses'],
    },
  },
  {
    name: 'oracle_wine_command',
    description:
      'Run a bounded Wine oracle.py action (launch, capture, input, compare, stop, verify-source) on the isolated Xvfb desktop (supports Arcanum.exe and WorldEd.exe).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['launch', 'capture', 'input', 'compare', 'stop', 'verify-source'] },
        args: {
          type: 'array',
          items: { type: 'string' },
          description: 'Arguments passed after the action to oracle.py.',
        },
      },
      required: ['action'],
    },
  },
] as const

async function handleRequest(req: JsonRpcRequest): Promise<void> {
  const { id, method, params } = req
  if (!method) return
  try {
    if (method === 'initialize') {
      sendResponse(id, {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'openarcanum-oracle', version: '1.0.0' },
      })
      return
    }
    if (method === 'notifications/initialized') return
    if (method === 'tools/list') {
      sendResponse(id, { tools: TOOLS })
      return
    }
    if (method === 'tools/call') {
      const name = typeof params?.name === 'string' ? params.name : ''
      const toolArgs = (params?.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<
        string,
        unknown
      >
      let result: ToolResult
      switch (name) {
        case 'oracle_status':
          result = await handleOracleStatus()
          break
        case 'ghidra_ui_audit':
          result = await handleGhidraUiAudit(toolArgs)
          break
        case 'ghidra_decompile':
          result = await handleGhidraDecompile(toolArgs)
          break
        case 'oracle_wine_command':
          result = await handleOracleWineCommand(toolArgs)
          break
        default:
          sendError(id, -32601, `Unknown tool: ${name}`)
          return
      }
      sendResponse(id, result)
      return
    }
    sendError(id, -32601, `Method not found: ${method}`)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (method === 'tools/call') {
      sendResponse(id, textResult(msg, true))
    } else {
      sendError(id, -32000, msg)
    }
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
rl.on('line', line => {
  const trimmed = line.trim()
  if (!trimmed) return
  try {
    const parsed = JSON.parse(trimmed) as JsonRpcRequest
    void handleRequest(parsed)
  } catch {
    sendError(null, -32700, 'Parse error')
  }
})
