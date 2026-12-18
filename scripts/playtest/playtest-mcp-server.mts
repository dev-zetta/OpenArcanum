// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Local stdio MCP server for interactive OpenArcanum live playtesting & Google Perfetto SQL profiling.
 * Zero external dependencies — speaks JSON-RPC 2.0 MCP over stdin/stdout.
 */
import readline from 'node:readline'
import {
  callPlaytestApi,
  ensurePerfettoInstalled,
  launchPlaytestSession,
  PERFETTO_SQL_PRESETS,
  readSessionFile,
  runPerfettoQuery,
  stopPlaytestSession,
} from './playtest.mts'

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

const TOOLS = [
  {
    name: 'playtest_launch',
    description: 'Launch or reuse a persistent live WebGPU OpenArcanum Electron playtest session.',
    inputSchema: {
      type: 'object',
      properties: {
        show: { type: 'boolean', description: 'Show a visible desktop window (default false).' },
      },
    },
  },
  {
    name: 'playtest_status',
    description: 'Inspect live OpenArcanum game state (screen phase, hero vitals/tile, nearby NPCs/corpses/chests/ground items, active dialogue, open loot, quests, inventory, WebGPU adapter, errors, and Perfetto status).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'playtest_start_game',
    description: 'Navigate Main Menu -> Single Player -> New Game -> Pregen or Custom Hero and enter Crash Site.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['pregen', 'custom'], description: 'Character creation mode (default pregen).' },
        pregenIndex: { type: 'number', description: 'Pregen hero index (0 = Merwin Tumblebrook).' },
      },
    },
  },
  {
    name: 'playtest_walk',
    description: 'Walk the player character to tile coordinates [x, y] using A* pathfinding and wait for arrival.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number', description: 'Target tile X coordinate.' },
        y: { type: 'number', description: 'Target tile Y coordinate.' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'playtest_interact',
    description: 'Walk adjacent to a world entity (by ID or GUID substring) and interact: talk to living NPCs, open corpses/containers for looting, pick up ground items, or use doors.',
    inputSchema: {
      type: 'object',
      properties: {
        targetId: { type: 'string', description: 'Entity ID or GUID substring from nearbyEntities.' },
      },
      required: ['targetId'],
    },
  },
  {
    name: 'playtest_dialogue',
    description: 'Click a dialogue reply option by index or substring text (evaluating retail .dlg effects, quests, flags, reaction, and follower recruitment), or close dialogue.',
    inputSchema: {
      type: 'object',
      properties: {
        optionIndex: { type: 'number', description: 'Zero-based reply option index.' },
        optionText: { type: 'string', description: 'Case-insensitive reply text substring.' },
        close: { type: 'boolean', description: 'Close active dialogue without selecting an option.' },
      },
    },
  },
  {
    name: 'playtest_loot',
    description: 'Take an item or all items from the currently open corpse/container loot window, or close it.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['take-all', 'take', 'close'], description: 'Loot action (default take-all).' },
        itemId: { type: 'string', description: 'Specific item ID when action is take.' },
      },
    },
  },
  {
    name: 'playtest_attack',
    description: 'Walk into melee range of a hostile animal, monster, or NPC (by ID, GUID substring, or name) and attack with equipped weapon + active followers.',
    inputSchema: {
      type: 'object',
      properties: {
        targetId: { type: 'string', description: 'Target entity ID, GUID substring, or display name.' },
      },
      required: ['targetId'],
    },
  },
  {
    name: 'playtest_item',
    description: 'Equip/unequip a weapon, armor, shield, or ring onto the Paperdoll, examine quest documents/notes (Passport, Matchbook, letters), or consume healing items from inventory.',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: { type: 'string', description: 'Inventory item ID or case-insensitive display name substring.' },
      },
      required: ['itemId'],
    },
  },
  {
    name: 'playtest_travel',
    description: 'Travel overland across Arcanum to a discovered World Map area (e.g. "Shrouded Hills" or area ID "1"), streaming sectors on both authority server and WebGPU client.',
    inputSchema: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'Destination area name (e.g. "Shrouded Hills") or numeric area ID.' },
      },
      required: ['destination'],
    },
  },
  {
    name: 'playtest_barter',
    description: 'Buy or sell an item in the open merchant barter window (barterWin), or close barter.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['buy', 'sell', 'close'], description: 'Barter action (default buy).' },
        itemId: { type: 'string', description: 'Item ID or display name substring to buy or sell.' },
      },
    },
  },
  {
    name: 'playtest_spell',
    description: 'Learn a spell in one of the 16 Magick Colleges or cast a learned spell on a live world monster/NPC, locked door/chest, party member, or Teleport destination.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['learn', 'cast'], description: 'Spell action (learn or cast).' },
        spell: { type: 'string', description: 'Spell name (e.g. "Harm", "Minor Healing", "Unlocking Cantrip", "Teleport") or numeric spellId (0..79).' },
        targetId: { type: 'string', description: 'Optional world entity ID, GUID substring, or NPC/door/chest name.' },
        destination: { type: 'string', description: 'Optional overland destination when casting Teleport.' },
      },
      required: ['spell'],
    },
  },
  {
    name: 'playtest_craft',
    description: 'Learn a Technological Discipline degree (herbology, chemistry, electric, explosives, gun-smithy, mechanical, smithy, therapeutics), study a Found Schematic, or assemble a schematic from real inventory ingredients.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['learn-degree', 'learn-schematic', 'craft'], description: 'Tech/crafting action (default craft).' },
        discipline: { type: 'string', description: 'Tech discipline ID when action is learn-degree.' },
        schematic: { type: 'string', description: 'Schematic ID or display name (e.g. "Healing Salve", "Balanced Sword", "Pyrotechnic Axe") when action is craft or learn-schematic.' },
      },
    },
  },
  {
    name: 'playtest_ui',
    description: 'Open/close an Arcanum HUD modal window (character, inventory, records, overland, spells, schematics, saves, options, rest, fate, none), switch bottom drums or tabs, allocate attributes/skills, save/load/delete a full campaign save slot, press a key, or click a selector / [x, y] coordinate.',
    inputSchema: {
      type: 'object',
      properties: {
        window: { type: 'string', description: 'Modal window ID to open, or none to close.' },
        saveSlot: { type: 'string', description: 'Save full campaign state into named slot.' },
        loadSlot: { type: 'string', description: 'Restore full campaign state from named slot.' },
        deleteSlot: { type: 'string', description: 'Delete named campaign save slot.' },
        allocateAttribute: { type: 'string', description: 'Spend 1 unspent Character Point on an attribute.' },
        allocateSkill: { type: 'string', description: 'Spend 1 unspent Character Point on one of the 16 skills (e.g. firearms, melee, persuasion, pick-locks).' },
        skillCategory: { type: 'string', description: 'Select skill category tab (combat, thieving, social, tech).' },
        drum: { type: 'string', description: 'Switch bottom HUD drum (dialogPanel, skillsPanel, spellsPanel, schematicsPanel).' },
        bookTab: { type: 'string', description: 'Select Logbook tab (Note, Quest, Rep, BlessCurse, EgoInjure, BackGrnd, Keys).' },
        college: { type: 'string', description: 'Select Magick College on spellsTab / spellsPanel.' },
        discipline: { type: 'string', description: 'Select Technological Discipline on disciplinesTab / schemaWin.' },
        key: { type: 'string', description: 'Keyboard key to dispatch.' },
        clickSelector: { type: 'string', description: 'CSS selector to click.' },
        clickXY: { type: 'array', items: { type: 'number' }, description: 'Native [x, y] pointer click.' },
      },
    },
  },
  {
    name: 'playtest_screenshot',
    description: 'Capture an instant live WebGPU PNG screenshot from the active playtest session into local-data/research/.',
    inputSchema: {
      type: 'object',
      properties: {
        outDir: { type: 'string', description: 'Subdirectory under local-data/research/ (default playtest-captures).' },
        filename: { type: 'string', description: 'PNG filename (e.g. crash-site-loot.png).' },
      },
    },
  },
  {
    name: 'perfetto_start',
    description: 'Start recording a live Chromium + WebGPU + V8 + Vulkan Perfetto trace on the active playtest session.',
    inputSchema: {
      type: 'object',
      properties: {
        categories: { type: 'array', items: { type: 'string' }, description: 'Optional trace categories override.' },
      },
    },
  },
  {
    name: 'perfetto_stop',
    description: 'Stop recording the live Perfetto trace and save it under local-data/research/.',
    inputSchema: {
      type: 'object',
      properties: {
        outDir: { type: 'string', description: 'Subdirectory under local-data/research/ (default perfetto-traces).' },
        name: { type: 'string', description: 'Trace filename stem.' },
      },
    },
  },
  {
    name: 'perfetto_query',
    description: 'Run a PerfettoSQL query (or preset: top_slices, long_slices, webgpu_gpu, v8_js, process_threads) on any Perfetto .pftrace.json or MicroProfiler .trace.json file via local trace_processor_shell.',
    inputSchema: {
      type: 'object',
      properties: {
        tracePath: { type: 'string', description: 'Path to trace file.' },
        preset: { type: 'string', enum: Object.keys(PERFETTO_SQL_PRESETS), description: 'Built-in PerfettoSQL preset.' },
        sql: { type: 'string', description: 'Custom PerfettoSQL query string.' },
      },
      required: ['tracePath'],
    },
  },
  {
    name: 'playtest_stop',
    description: 'Stop the active live OpenArcanum playtest session and clean up its session socket.',
    inputSchema: { type: 'object', properties: {} },
  },
] as const

async function dispatchTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  switch (name) {
    case 'playtest_launch':
      return textResult(await launchPlaytestSession({ show: Boolean(args.show) }))
    case 'playtest_status': {
      const bin = await ensurePerfettoInstalled().catch(() => null)
      const session = readSessionFile()
      const live = session ? await callPlaytestApi('GET', '/status').catch(e => ({ error: String(e) })) : null
      return textResult({
        perfettoTraceProcessor: bin,
        perfettoPresets: Object.keys(PERFETTO_SQL_PRESETS),
        sessionActive: Boolean(session),
        live,
      })
    }
    case 'playtest_start_game':
      return textResult(await callPlaytestApi('POST', '/start-game', args))
    case 'playtest_walk':
      return textResult(await callPlaytestApi('POST', '/walk', args))
    case 'playtest_interact':
      return textResult(await callPlaytestApi('POST', '/interact', args))
    case 'playtest_dialogue':
      return textResult(await callPlaytestApi('POST', '/dialogue', args))
    case 'playtest_loot':
      return textResult(await callPlaytestApi('POST', '/loot', args))
    case 'playtest_attack':
      return textResult(await callPlaytestApi('POST', '/attack', args))
    case 'playtest_item':
      return textResult(await callPlaytestApi('POST', '/item', args))
    case 'playtest_travel':
      return textResult(await callPlaytestApi('POST', '/travel', args))
    case 'playtest_barter':
      return textResult(await callPlaytestApi('POST', '/barter', args))
    case 'playtest_spell':
      return textResult(await callPlaytestApi('POST', '/spell', args))
    case 'playtest_craft':
      return textResult(await callPlaytestApi('POST', '/craft', args))
    case 'playtest_ui':
      return textResult(await callPlaytestApi('POST', '/ui', args))
    case 'playtest_screenshot':
      return textResult(await callPlaytestApi('POST', '/screenshot', args))
    case 'perfetto_start':
      return textResult(await callPlaytestApi('POST', '/perfetto/start', args))
    case 'perfetto_stop':
      return textResult(await callPlaytestApi('POST', '/perfetto/stop', args))
    case 'perfetto_query':
      return textResult(
        await runPerfettoQuery({
          tracePath: String(args.tracePath ?? ''),
          ...(typeof args.sql === 'string' ? { sql: args.sql } : {}),
          ...(typeof args.preset === 'string' ? { preset: args.preset } : {}),
        }),
      )
    case 'playtest_stop':
      return textResult(await stopPlaytestSession())
    default:
      return textResult(`Unknown tool: ${name}`, true)
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false })
rl.on('line', line => {
  const trimmed = line.trim()
  if (!trimmed) return
  let req: JsonRpcRequest
  try {
    req = JSON.parse(trimmed) as JsonRpcRequest
  } catch {
    sendError(null, -32700, 'Parse error')
    return
  }

  const { id, method, params } = req
  if (method === 'initialize') {
    sendResponse(id, {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'openarcanum-playtest', version: '1.0.0' },
    })
    return
  }
  if (method === 'notifications/initialized') return
  if (method === 'tools/list') {
    sendResponse(id, { tools: TOOLS })
    return
  }
  if (method === 'tools/call') {
    const toolName = typeof params?.name === 'string' ? params.name : ''
    const toolArgs = (params?.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>
    void dispatchTool(toolName, toolArgs)
      .then(res => sendResponse(id, res))
      .catch(err => sendResponse(id, textResult(err instanceof Error ? err.message : String(err), true)))
    return
  }
  sendError(id, -32601, `Method not found: ${String(method)}`)
})
