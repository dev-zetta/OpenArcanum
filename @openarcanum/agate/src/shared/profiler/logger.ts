// SPDX-License-Identifier: GPL-3.0-only
import type { Profiler } from "./profiler";
import type { ProfilerLogLevel } from "./types";

const LEVEL_WEIGHT: Readonly<Record<ProfilerLogLevel, number>> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const SENSITIVE_KEY = /(authorization|cookie|credential|password|secret|token)/i;
const SENSITIVE_VALUE = /\b(?:bearer|basic|sbgame-(?:host|lan))\s+[^\s]+/gi;

export interface ProfilerLoggerOptions {
  readonly profiler: Profiler;
  readonly consoleMinimumLevel?: ProfilerLogLevel | "silent";
  readonly dedupeWindowMs?: number;
  readonly consoleObject?: Pick<Console, "debug" | "info" | "warn" | "error">;
  readonly clock?: () => number;
}

export interface StructuredLogger {
  log(level: ProfilerLogLevel, event: string, fields?: Readonly<Record<string, unknown>>): void;
}

interface ConsoleOccurrence {
  at: number;
  suppressed: number;
}

export function redactProfilerValue(value: unknown, key = ""): unknown {
  if (SENSITIVE_KEY.test(key)) return "[redacted]";
  if (typeof value === "string") return value.replaceAll(SENSITIVE_VALUE, "[redacted]");
  if (Array.isArray(value)) return value.map((entry) => redactProfilerValue(entry));
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      result[childKey] = redactProfilerValue(childValue, childKey);
    }
    return result;
  }
  return value;
}

export function redactProfilerFields(
  fields: Readonly<Record<string, unknown>> = {},
): Readonly<Record<string, unknown>> {
  return redactProfilerValue(fields) as Readonly<Record<string, unknown>>;
}

export function createProfilerLogger(options: ProfilerLoggerOptions): StructuredLogger {
  const consoleObject = options.consoleObject ?? console;
  const consoleMinimumLevel = options.consoleMinimumLevel ?? "warn";
  const dedupeWindowMs = options.dedupeWindowMs ?? 5_000;
  const clock = options.clock ?? Date.now;
  const consoleOccurrences = new Map<string, ConsoleOccurrence>();
  return {
    log(level, event, fields = {}) {
      const redacted = redactProfilerFields(fields);
      const now = clock();
      const key = `${level}:${event}:${JSON.stringify(redacted)}`;
      const previous = consoleOccurrences.get(key);
      let suppressed = 0;
      let writeConsole =
        consoleMinimumLevel !== "silent" &&
        LEVEL_WEIGHT[level] >= LEVEL_WEIGHT[consoleMinimumLevel];
      if (writeConsole && previous && now - previous.at < dedupeWindowMs) {
        previous.suppressed += 1;
        writeConsole = false;
        options.profiler.counter("logging", `${event}.suppressed`, previous.suppressed, "count");
      } else if (writeConsole) {
        suppressed = previous?.suppressed ?? 0;
        consoleOccurrences.set(key, { at: now, suppressed: 0 });
      }
      options.profiler.log(level, event, {
        ...redacted,
        ...(suppressed > 0 ? { suppressedSinceLastConsole: suppressed } : {}),
      });
      if (!writeConsole) return;
      const payload = JSON.stringify({
        timestamp: new Date(now).toISOString(),
        level,
        event,
        ...redacted,
        ...(suppressed > 0 ? { suppressedSinceLastConsole: suppressed } : {}),
      });
      consoleObject[level](payload);
    },
  };
}
