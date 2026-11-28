// SPDX-License-Identifier: GPL-3.0-only
import type { ProfilerContextSnapshot, ProfilerEvent, ProfilerLogLevel } from "./types";

export interface ProfilerEventFilter {
  readonly search?: string;
  readonly contextId?: string;
  readonly category?: string;
  readonly logLevel?: ProfilerLogLevel;
}

export function profilerEventMatches(
  context: ProfilerContextSnapshot,
  event: ProfilerEvent,
  filter: ProfilerEventFilter,
): boolean {
  if (filter.contextId && context.context.id !== filter.contextId) return false;
  if (filter.category && event.category !== filter.category) return false;
  if (filter.logLevel && (event.kind !== "log" || event.level !== filter.logLevel)) return false;
  const search = filter.search?.trim().toLocaleLowerCase();
  if (!search) return true;
  return `${event.name} ${event.category} ${context.context.processName} ${context.context.threadName} ${JSON.stringify(event.fields ?? {})}`
    .toLocaleLowerCase()
    .includes(search);
}
