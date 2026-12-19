// SPDX-License-Identifier: GPL-3.0-or-later
/** Ordinary intentions stay responsive. Save/Load are explicit paused-world
 * bulk operations: an atomic original-data restore can exceed the gameplay
 * deadline. A bounded heartbeat grace also prevents that known work from
 * being mistaken for a dead local authority. Neither policy retries commands. */
export const AUTHORITY_COMMAND_TIMEOUT_MS = 10_000
export const AUTHORITY_CHECKPOINT_TIMEOUT_MS = 120_000
export const AUTHORITY_HEARTBEAT_TIMEOUT_MS = 120_000
