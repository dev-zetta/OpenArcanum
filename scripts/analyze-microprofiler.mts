#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {ChromeTraceDocument, ChromeTraceEvent} from "@openarcanum/agate/microprofiler";

type TimedSpan = ChromeTraceEvent & {ts: number; dur: number};

function percentile(values: number[], fraction: number) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
}

function traceIdentity(event: {pid: number; tid: number}) {
  return `${event.pid}:${event.tid}`;
}

export function analyzeProfileTrace(trace: ChromeTraceDocument) {
  if (!trace || !Array.isArray(trace.traceEvents)) throw new Error("traceEvents is missing");
  const events = trace.traceEvents;
  const threadNames = new Map<string, string>();
  for (const event of events) {
    if (event.ph === "M" && event.name === "thread_name") {
      threadNames.set(traceIdentity(event), String(event.args?.name ?? traceIdentity(event)));
    }
  }
  const spans = events.filter(
    (event): event is TimedSpan => event.ph === "X" && Number.isFinite(event.ts) && Number.isFinite(event.dur),
  );
  const spansByThread = new Map<string, TimedSpan[]>();
  for (const span of spans) {
    const key = traceIdentity(span);
    const entries = spansByThread.get(key) ?? [];
    entries.push(span);
    spansByThread.set(key, entries);
  }
  const timers = new Map<string, {name: string; category: string; thread: string; inclusiveUs: number[]; exclusiveUs: number[]}>();
  for (const [threadId, entries] of spansByThread) {
    const depthOf = (event: TimedSpan) => Number(event.args?.depth ?? 0);
    entries.sort((left, right) => left.ts - right.ts || depthOf(left) - depthOf(right));
    const children = new Map<TimedSpan, number>(), stack: TimedSpan[] = [];
    for (const span of entries) {
      while (stack.length) {
        const parent = stack.at(-1)!;
        if (depthOf(parent) < depthOf(span) && parent.ts + parent.dur >= span.ts + span.dur) break;
        stack.pop();
      }
      const parent = stack.at(-1);
      if (parent) children.set(parent, (children.get(parent) ?? 0) + span.dur);
      stack.push(span);
    }
    for (const span of entries) {
      if (span.args?.interrupted) continue;
      const childDuration = children.get(span) ?? 0;
      const key = `${threadId}|${span.cat ?? ""}|${span.name}`;
      const row = timers.get(key) ?? {
        name: span.name,
        category: span.cat ?? "",
        thread: threadNames.get(threadId) ?? threadId,
        inclusiveUs: [],
        exclusiveUs: [],
      };
      row.inclusiveUs.push(span.dur);
      row.exclusiveUs.push(Math.max(0, span.dur - childDuration));
      timers.set(key, row);
    }
  }
  const timerRows = [...timers.values()]
    .map((row) => ({
      name: row.name,
      category: row.category,
      thread: row.thread,
      calls: row.inclusiveUs.length,
      inclusiveMs: row.inclusiveUs.reduce((sum, value) => sum + value, 0) / 1_000,
      exclusiveMs: row.exclusiveUs.reduce((sum, value) => sum + value, 0) / 1_000,
      p95Ms: percentile(row.inclusiveUs, 0.95) / 1_000,
      maximumMs: Math.max(...row.inclusiveUs, 0) / 1_000,
    }))
    .sort((left, right) => right.inclusiveMs - left.inclusiveMs);
  const frameRows = events
    .filter(event => event.ph === "C" && ["Frame interval", "Tick wall time"].includes(event.name))
    .map(event => ({
      name: event.name,
      thread: threadNames.get(traceIdentity(event)) ?? traceIdentity(event),
      frameId: event.args?.frameId ?? null,
      durationMs: Number(event.args?.value),
      timestampUs: event.ts,
    }))
    .filter(row => Number.isFinite(row.durationMs))
    .sort((left, right) => right.durationMs - left.durationMs)
    .slice(0, 10);
  const counterGroups = new Map<string, {name: string; category: string; thread: string; unit: unknown; values: number[]}>();
  for (const counter of events.filter((event) => event.ph === "C")) {
    const value = Number(counter.args?.value);
    if (!Number.isFinite(value)) continue;
    const key = `${traceIdentity(counter)}|${counter.cat ?? ""}|${counter.name}`;
    const row = counterGroups.get(key) ?? {
      name: counter.name,
      category: counter.cat ?? "",
      thread: threadNames.get(traceIdentity(counter)) ?? traceIdentity(counter),
      unit: counter.args?.unit ?? "value",
      values: [] as number[],
    };
    row.values.push(value);
    counterGroups.set(key, row);
  }
  const counters = [...counterGroups.values()]
    .map((row) => ({
      name: row.name,
      category: row.category,
      thread: row.thread,
      unit: row.unit,
      samples: row.values.length,
      latest: row.values.at(-1),
      peak: Math.max(...row.values),
    }))
    .sort((left, right) => Math.abs(right.peak) - Math.abs(left.peak));
  const logs = events
    .filter(
      (event) =>
        event.ph === "i" &&
        event.cat === "log" &&
        (event.args?.level === "warn" || event.args?.level === "error"),
    )
    .map((event) => ({
      level: event.args?.level,
      event: event.name,
      thread: threadNames.get(traceIdentity(event)) ?? traceIdentity(event),
      fields: event.args,
    }));
  const profilerSpans = spans.filter(
    (event) => event.cat === "profiler" || event.cat === "profiler.ui",
  );
  const profilerCoordinationDurations = spans
    .filter((event) => event.cat === "profiler.coordination")
    .map((event) => event.dur / 1_000);
  const profilerDurations = [
    ...profilerSpans.map((event) => event.dur / 1_000),
    ...events.filter(event => event.ph === "C" && event.cat === "profiler.ui").map(event => Number(event.args?.value)).filter(Number.isFinite),
  ];
  return {
    fileVersion: trace.otherData?.schemaVersion ?? null,
    metadata: trace.otherData?.metadata ?? {},
    captureDurationSeconds:
      (Number(trace.otherData?.captureEndUs ?? 0) - Number(trace.otherData?.captureStartUs ?? 0)) /
      1_000_000,
    eventCount: events.length,
    contexts: [...threadNames.values()],
    missingLanes: Array.isArray(trace.otherData?.incompleteContexts) ? trace.otherData.incompleteContexts : [],
    droppedEvents: (Array.isArray(trace.otherData?.contexts) ? trace.otherData.contexts : []).reduce(
      (sum: number, context: {droppedEvents?: number}) => sum + Number(context.droppedEvents ?? 0), 0,
    ),
    worstFrames: frameRows,
    dominantTimers: timerRows.slice(0, 20),
    counterPeaks: counters.slice(0, 20),
    warningsAndErrors: logs,
    profilerOverhead: {
      samples: profilerDurations.length,
      p95Ms: percentile(profilerDurations, 0.95),
      maximumMs: Math.max(...profilerDurations, 0),
      totalMs: profilerDurations.reduce((sum, value) => sum + value, 0),
    },
    profilerCoordination: {
      samples: profilerCoordinationDurations.length,
      p95Ms: percentile(profilerCoordinationDurations, 0.95),
      maximumMs: Math.max(...profilerCoordinationDurations, 0),
    },
  };
}

function printTable<T>(title: string, rows: T[], columns: [string, (row: T) => unknown][]) {
  console.log(`\n${title}`);
  if (rows.length === 0) {
    console.log("  none");
    return;
  }
  for (const row of rows) {
    console.log(`  ${columns.map(([label, value]) => `${label}=${value(row)}`).join(" · ")}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const filename = args.find((argument) => argument !== "--json");
  if (!filename) {
    throw new Error("usage: npm run analyze:profile -- <trace.json> [--json]");
  }
  const trace = JSON.parse(await readFile(path.resolve(filename), "utf8"));
  const report = analyzeProfileTrace(trace);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  console.log(
    `OpenArcanum profile · ${report.captureDurationSeconds.toFixed(2)} s · ${report.eventCount} events · ${report.contexts.length} lanes · ${report.droppedEvents} dropped`,
  );
  console.log(`Missing lanes: ${report.missingLanes.join(", ") || "none"}`);
  printTable("Worst renderer frames and authority ticks", report.worstFrames, [
    ["thread", (row) => row.thread],
    ["frame", (row) => row.frameId ?? "—"],
    ["duration", (row) => `${row.durationMs.toFixed(3)} ms`],
  ]);
  printTable("Dominant timers", report.dominantTimers.slice(0, 10), [
    ["timer", (row) => `${row.thread}/${row.name}`],
    ["calls", (row) => row.calls],
    ["inclusive", (row) => `${row.inclusiveMs.toFixed(3)} ms`],
    ["exclusive", (row) => `${row.exclusiveMs.toFixed(3)} ms`],
    ["p95", (row) => `${row.p95Ms.toFixed(3)} ms`],
    ["max", (row) => `${row.maximumMs.toFixed(3)} ms`],
  ]);
  printTable("Counter peaks", report.counterPeaks.slice(0, 10), [
    ["counter", (row) => `${row.thread}/${row.name}`],
    ["peak", (row) => `${row.peak} ${row.unit}`],
    ["latest", (row) => row.latest],
  ]);
  printTable("Warnings and errors", report.warningsAndErrors, [
    ["level", (row) => row.level],
    ["thread", (row) => row.thread],
    ["event", (row) => row.event],
  ]);
  console.log(
    `\nProfiler overhead · ${report.profilerOverhead.samples} spans · p95 ${report.profilerOverhead.p95Ms.toFixed(3)} ms · max ${report.profilerOverhead.maximumMs.toFixed(3)} ms`,
  );
  console.log(
    `Profiler coordination latency · ${report.profilerCoordination.samples} samples · p95 ${report.profilerCoordination.p95Ms.toFixed(3)} ms · max ${report.profilerCoordination.maximumMs.toFixed(3)} ms`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
