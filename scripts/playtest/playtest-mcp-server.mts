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
import { analyzeVideoProfileBundle } from '../verify/analyze-video-profile.mts'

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
    description:
      'Inspect live OpenArcanum game state (screen phase, hero vitals/tile, nearby NPCs/corpses/chests/ground items, active dialogue, open loot, quests, inventory, WebGPU adapter, errors, and Perfetto status).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'playtest_start_game',
    description:
      'Navigate Main Menu -> Single Player -> New Game -> Pregen or Custom Hero (with custom name, race, gender, background, portrait, and Starting Equipment Shop items) and enter Crash Site.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['pregen', 'custom'], description: 'Character creation mode (default pregen).' },
        pregenIndex: { type: 'number', description: 'Pregen hero index (0 = Merwin Tumblebrook).' },
        heroName: { type: 'string', description: 'Custom hero name when mode is custom.' },
        race: {
          type: 'string',
          description: 'Custom hero race (Human, Dwarf, Elf, Half-Elf, Gnome, Halfling, Half-Orc, Half-Ogre).',
        },
        gender: {
          type: 'string',
          enum: ['Male', 'Female'],
          description: 'Custom hero gender (Female available for Human, Elf, Half-Elf, Half-Orc).',
        },
        background: {
          type: 'string',
          description: 'Background name or ID (e.g. "Bandit", "Sold Your Soul", "Wealthy Merchant").',
        },
        portrait: { type: 'string', description: 'Optional portrait stem (e.g. hum1, huf1, elf1, dwm1).' },
        shopItems: {
          type: 'array',
          items: { type: 'string' },
          description: 'Items to buy in the Starting Equipment Shop (e.g. ["Revolver", "Bullets (20)", "Lockpicks"]).',
        },
        openShop: { type: 'boolean', description: 'Open the Starting Equipment Shop panel on chargen.' },
        pauseAtChargen: {
          type: 'boolean',
          description: 'Configure chargen/shop and stop before entering Crash Site (for visual inspection).',
        },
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
    description:
      'Walk adjacent to a world entity (by ID or GUID substring) and interact: talk to living NPCs, open corpses/containers for looting, pick up ground items, or use doors.',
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
    description:
      'Click a dialogue reply option by index or substring text (evaluating retail .dlg effects, quests, flags, reaction, and follower recruitment), or close dialogue.',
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
    description:
      'Attack a hostile monster or NPC with melee or ranged weapons (consuming Bullets/Arrows), switch combat mode (realtime, turn-based, fast-turn-based), set Called Shot zone (none, head, arms, legs), or end the current Turn-Based round.',
    inputSchema: {
      type: 'object',
      properties: {
        targetId: { type: 'string', description: 'Target entity ID, GUID substring, or display name.' },
        combatMode: {
          type: 'string',
          enum: ['realtime', 'turn-based', 'fast-turn-based'],
          description: 'Optional combat mode switch.',
        },
        calledShot: {
          type: 'string',
          enum: ['none', 'head', 'arms', 'legs'],
          description: 'Optional Called Shot body zone.',
        },
        endTurn: { type: 'boolean', description: 'End the active Turn-Based round and refill Action Points.' },
      },
    },
  },
  {
    name: 'playtest_thievery',
    description:
      'Execute stealth & thievery skills on live .oamod world entities: toggle Prowl stealth, pick locks on doors/chests, pickpocket NPCs, or spot and disarm traps.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['prowl', 'lockpick', 'pickpocket', 'spot-traps', 'disarm-trap'],
          description: 'Thievery skill action.',
        },
        targetId: { type: 'string', description: 'Optional door, chest, trap, or NPC target ID/name.' },
        enabled: { type: 'boolean', description: 'Explicit prowl state when action is prowl.' },
      },
      required: ['action'],
    },
  },
  {
    name: 'playtest_fate',
    description:
      'Award a deed-based Fate Point, queue one of the 12 Fate Point powers (critical-hit, heal-full, lockpick, pickpocket, disarm-trap, prowl, identify, good-reaction, max-damage, backstab), or cancel a queued Fate power.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['queue', 'award', 'cancel'],
          description: 'Fate Point action (default queue).',
        },
        power: { type: 'string', description: 'Fate Power ID when action is queue.' },
        deedId: { type: 'string', description: 'Deed ID when awarding a Fate Point.' },
      },
    },
  },
  {
    name: 'playtest_rest',
    description:
      'Rest / make camp (1-hour, 2-hours, 4-hours, 8-hours, until-morning, until-evening, until-healed), checking for nearby hostiles, advancing the world clock, and restoring Health & Fatigue.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: ['1-hour', '2-hours', '4-hours', '8-hours', 'until-morning', 'until-evening', 'until-healed'],
          description: 'Rest duration.',
        },
      },
    },
  },
  {
    name: 'playtest_item',
    description:
      'Equip/unequip a weapon, armor, shield, or ring onto the Paperdoll, examine quest documents/notes (Passport, Matchbook, letters), or consume healing items from inventory.',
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
    description:
      'Plot a dotted overland trail, travel overland across Arcanum (optionally triggering a random road/wilderness ambush), resolve an active overland random encounter (fight, evade, bribe), or book a Steam Rail / Commercial Passenger Ship fast-travel ticket (enforcing the +45 Magick-Aptitude Steam Train ban).',
    inputSchema: {
      type: 'object',
      properties: {
        destination: {
          type: 'string',
          description: 'Destination area name (e.g. "Shrouded Hills", "Tarant") or numeric area ID.',
        },
        fastTravel: {
          type: 'string',
          description:
            'Steam Rail or Passenger Ship routeId (e.g. "train:tarant-ashbury", "ship:tarant-caladon") or destination city name.',
        },
        transitKind: {
          type: 'string',
          enum: ['train', 'ship'],
          description: 'Preferred chartered transit mode when booking by destination city.',
        },
        plotOnly: {
          type: 'boolean',
          description: 'Select destination on mapWin to plot the dotted trail without moving yet.',
        },
        triggerEncounter: {
          type: 'boolean',
          description: 'Trigger an interactive overland random encounter midway along the trail.',
        },
        encounterKind: {
          type: 'string',
          enum: ['molochean', 'wolves', 'orcs'],
          description: 'Optional encounter type.',
        },
        resolveEncounter: {
          type: 'string',
          enum: ['fight', 'evade', 'bribe'],
          description: 'Resolve an active overland random encounter and arrive at destination.',
        },
      },
    },
  },
  {
    name: 'playtest_map',
    description:
      'Switch mapWin between World Map and Local Town Map (fog-of-war sector chart with landmarks), or pin/delete custom player Map Notes synced to the Logbook Note tab.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['world', 'local'], description: 'Map view mode.' },
        addNote: { type: 'string', description: 'Pin a custom map note with this title at the hero tile.' },
        noteText: { type: 'string', description: 'Optional detail text for the custom map note.' },
        deleteNote: { type: 'string', description: 'Note ID or title substring to remove.' },
      },
    },
  },
  {
    name: 'playtest_service',
    description:
      'Use the Repair or Medical Heal skills, inflict/treat crippling injuries & venom, deploy/fold technological Automatons & Arachnids, pay for NPC services (Blacksmith repair, Wise Woman identify, Healer heal, Innkeeper room), or gamble gold/items at dice.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'repair-skill',
            'medical-heal',
            'inflict-injury',
            'deploy-construct',
            'dismiss-ally',
            'merchant-repair',
            'identify',
            'heal',
            'inn-bed',
            'gamble',
          ],
          description: 'Service, medical, construct, or gambling action.',
        },
        item: { type: 'string', description: 'Optional target item/construct ID or name substring.' },
        npcName: { type: 'string', description: 'Optional NPC name providing the service.' },
        wager: { type: 'number', description: 'Gold wager amount when action is gamble (default 50).' },
        forItem: { type: 'boolean', description: 'Wager for an enchanted item prize when action is gamble.' },
        preWear: { type: 'number', description: 'Optional durability wear to apply before testing repair-skill.' },
        roll: { type: 'number', description: 'Optional deterministic d100 roll override for gamble.' },
        injury: {
          type: 'string',
          enum: ['crippled-arm', 'eye-injury', 'head-trauma', 'crippled-leg', 'scar', 'poison'],
          description: 'Condition kind when action is inflict-injury.',
        },
        poison: { type: 'number', description: 'Venom severity delta when action is inflict-injury.' },
      },
      required: ['action'],
    },
  },
  {
    name: 'playtest_follower',
    description:
      'Inspect a recruited companion Paperdoll inventory or Character Sheet, transfer/equip weapons & armor onto followers, take items back, or issue follow/wait orders.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['inspect-inventory', 'inspect-sheet', 'hero', 'give', 'take', 'equip', 'unequip', 'order'],
          description: 'Follower management action.',
        },
        follower: {
          type: 'string',
          description: 'Recruited companion name (e.g. "Virgil", "Sogg Mead Mug", "Magnus").',
        },
        item: { type: 'string', description: 'Item ID, name substring, or equipment slot.' },
        order: { type: 'string', enum: ['follow', 'wait'], description: 'Companion order when action is order.' },
      },
      required: ['action'],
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
    description:
      'Learn a spell in one of the 16 Magick Colleges, cast a learned spell (including summoning spells like Orcish Champion, Guardian Ogre, Hellgate, Elementals) on a live world target, or cancel an active maintained spell.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['learn', 'cast', 'cancel-maintained'],
          description: 'Spell action (learn, cast, or cancel-maintained).',
        },
        spell: {
          type: 'string',
          description:
            'Spell name (e.g. "Harm", "Orcish Champion", "Unlocking Cantrip", "Teleport"), maintained instanceId, or numeric spellId (0..79).',
        },
        targetId: { type: 'string', description: 'Optional world entity ID, GUID substring, or NPC/door/chest name.' },
        destination: { type: 'string', description: 'Optional overland destination when casting Teleport.' },
      },
    },
  },
  {
    name: 'playtest_craft',
    description:
      'Learn a Technological Discipline degree (herbology, chemistry, electric, explosives, gun-smithy, mechanical, smithy, therapeutics), study a Found Schematic, or assemble a schematic from real inventory ingredients.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['learn-degree', 'learn-schematic', 'craft'],
          description: 'Tech/crafting action (default craft).',
        },
        discipline: { type: 'string', description: 'Tech discipline ID when action is learn-degree.' },
        schematic: {
          type: 'string',
          description:
            'Schematic ID or display name (e.g. "Healing Salve", "Balanced Sword", "Pyrotechnic Axe") when action is craft or learn-schematic.',
        },
      },
    },
  },
  {
    name: 'playtest_ui',
    description:
      'Open/close an Arcanum HUD modal window (character, inventory, records, overland, spells, schematics, saves, options, rest, fate, none), switch bottom drums or tabs, allocate attributes/skills, save/load/delete a full campaign save slot, press a key, or click a selector / [x, y] coordinate.',
    inputSchema: {
      type: 'object',
      properties: {
        window: { type: 'string', description: 'Modal window ID to open, or none to close.' },
        saveSlot: { type: 'string', description: 'Save full campaign state into named slot.' },
        loadSlot: { type: 'string', description: 'Restore full campaign state from named slot.' },
        deleteSlot: { type: 'string', description: 'Delete named campaign save slot.' },
        allocateAttribute: { type: 'string', description: 'Spend 1 unspent Character Point on an attribute.' },
        allocateSkill: {
          type: 'string',
          description:
            'Spend 1 unspent Character Point on one of the 16 skills (e.g. firearms, melee, persuasion, pick-locks).',
        },
        autoLevel: {
          type: 'string',
          description:
            'Select and apply an Auto-Level Scheme (e.g. melee-dodge, gunslinger, elemental-mage, tech-smith, thief-prowler, diplomat-charlatan).',
        },
        grantXp: { type: 'number', description: 'Optional XP delta to grant before applying an Auto-Level Scheme.' },
        openBarter: {
          type: 'string',
          description: 'Open retail merchant barter by NPC name (tests Day/Night 07:00-20:00 shopkeeper hours).',
        },
        skillCategory: { type: 'string', description: 'Select skill category tab (combat, thieving, social, tech).' },
        drum: {
          type: 'string',
          description: 'Switch bottom HUD drum (dialogPanel, skillsPanel, spellsPanel, schematicsPanel).',
        },
        bookTab: {
          type: 'string',
          description: 'Select Logbook tab (Note, Quest, Rep, BlessCurse, EgoInjure, BackGrnd, Keys).',
        },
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
    description:
      'Capture an instant live WebGPU PNG screenshot from the active playtest session into local-data/research/.',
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
    description:
      'Start recording a live Chromium + WebGPU + V8 + Vulkan Perfetto trace on the active playtest session.',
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
    description:
      'Run a PerfettoSQL query (or preset: top_slices, long_slices, webgpu_gpu, v8_js, process_threads) on any Perfetto .pftrace.json or MicroProfiler .trace.json file via local trace_processor_shell.',
    inputSchema: {
      type: 'object',
      properties: {
        tracePath: { type: 'string', description: 'Path to trace file.' },
        preset: {
          type: 'string',
          enum: Object.keys(PERFETTO_SQL_PRESETS),
          description: 'Built-in PerfettoSQL preset.',
        },
        sql: { type: 'string', description: 'Custom PerfettoSQL query string.' },
      },
      required: ['tracePath'],
    },
  },
  {
    name: 'video_profile_start',
    description:
      'Start synchronized in-engine Gameplay Video (.mp4) + 3-lane MicroProfiler (renderer, authority, host) recording.',
    inputSchema: {
      type: 'object',
      properties: {
        outDir: { type: 'string', description: 'Subdirectory under local-data/research/ (default recordings).' },
        name: { type: 'string', description: 'Recording filename stem.' },
        fps: { type: 'number', description: 'Video framerate (2..30, default 10).' },
        maxDurationSec: { type: 'number', description: 'Automatic safety stop cap in seconds (default 30, max 120).' },
      },
    },
  },
  {
    name: 'video_profile_stop',
    description:
      'Stop synchronized Gameplay Video + 3-lane MicroProfiler recording, writing .mp4, .trace.json, .profile.html, .summary.txt, and frame-correlated .recording.json.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'video_profile_analyze',
    description:
      'Analyze a synchronized Video + MicroProfiler .recording.json bundle, correlating worst renderer/authority spikes to exact .mp4 video timestamps and optionally extracting keyframe PNGs.',
    inputSchema: {
      type: 'object',
      properties: {
        recordingPath: { type: 'string', description: 'Path to <name>.recording.json or its containing directory.' },
        extractSpikes: {
          type: 'boolean',
          description: 'Extract PNG keyframes from the .mp4 at top MicroProfiler spike timestamps.',
        },
      },
      required: ['recordingPath'],
    },
  },
  {
    name: 'oracle_visual_compare',
    description:
      'Capture OpenArcanum at exact 800x600 original-engine parity layout and generate a 3-panel side-by-side comparison sheet + UI chrome match report against original Wine Arcanum.exe 1.0.7.4.',
    inputSchema: {
      type: 'object',
      properties: {
        screen: {
          type: 'string',
          enum: [
            'hud',
            'inventory',
            'character',
            'tech',
            'spells',
            'sleep',
            'saves',
            'skills-drum',
            'spells-drum',
            'schematics-drum',
          ],
          description: 'Canonical screen to capture and compare at 800x600.',
        },
        outDir: {
          type: 'string',
          description: 'Output subdirectory under local-data/research/ (default oracle-parity).',
        },
        reference: { type: 'string', description: 'Optional explicit 800x600 Wine Arcanum.exe PNG path.' },
        threshold: { type: 'number', description: 'Per-channel RGB delta threshold (default 16).' },
      },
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
    case 'playtest_thievery':
      return textResult(await callPlaytestApi('POST', '/thievery', args))
    case 'playtest_fate':
      return textResult(await callPlaytestApi('POST', '/fate', args))
    case 'playtest_rest':
      return textResult(await callPlaytestApi('POST', '/rest', args))
    case 'playtest_item':
      return textResult(await callPlaytestApi('POST', '/item', args))
    case 'playtest_travel':
      return textResult(await callPlaytestApi('POST', '/travel', args))
    case 'playtest_map':
      return textResult(await callPlaytestApi('POST', '/map', args))
    case 'playtest_service':
      return textResult(await callPlaytestApi('POST', '/service', args))
    case 'playtest_follower':
      return textResult(await callPlaytestApi('POST', '/follower', args))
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
    case 'video_profile_start':
      return textResult(await callPlaytestApi('POST', '/record/start', args))
    case 'video_profile_stop':
      return textResult(await callPlaytestApi('POST', '/record/stop', {}))
    case 'video_profile_analyze':
      return textResult(
        await analyzeVideoProfileBundle({
          recordingOrDirPath: String(args.recordingPath ?? ''),
          extractSpikes: Boolean(args.extractSpikes),
        }),
      )
    case 'oracle_visual_compare':
      return textResult(await callPlaytestApi('POST', '/parity-compare', args))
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
    const toolArgs = (params?.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<
      string,
      unknown
    >
    void dispatchTool(toolName, toolArgs)
      .then(res => sendResponse(id, res))
      .catch(err => sendResponse(id, textResult(err instanceof Error ? err.message : String(err), true)))
    return
  }
  sendError(id, -32601, `Method not found: ${String(method)}`)
})
