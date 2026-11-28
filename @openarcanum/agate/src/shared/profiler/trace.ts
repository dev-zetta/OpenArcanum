// SPDX-License-Identifier: GPL-3.0-only
import type { ProfilerContextSnapshot, ProfilerEvent, ProfilerSnapshot } from "./types";

export interface ChromeTraceEvent {
  readonly name: string;
  readonly cat?: string;
  readonly ph: string;
  readonly ts?: number;
  readonly dur?: number;
  readonly pid: number;
  readonly tid: number;
  readonly s?: "t" | "p" | "g";
  readonly id?: string;
  readonly args?: Readonly<Record<string, unknown>>;
}

export interface ChromeTraceDocument {
  readonly traceEvents: readonly ChromeTraceEvent[];
  readonly displayTimeUnit: "ms";
  readonly otherData: Readonly<Record<string, unknown>>;
}

function numericIdentity(explicit: number | undefined, fallback: number): number {
  return explicit !== undefined && Number.isSafeInteger(explicit) ? explicit : fallback;
}

function eventArguments(event: ProfilerEvent): Readonly<Record<string, unknown>> {
  return {
    ...(event.fields ?? {}),
    ...(event.frameId !== undefined ? { frameId: event.frameId } : {}),
    ...(event.kind === "span" ? { depth: event.depth } : {}),
  };
}

function convertEvent(event: ProfilerEvent, pid: number, tid: number): ChromeTraceEvent {
  const common = {
    name: event.name,
    cat: event.category,
    ts: event.timestampUs,
    pid,
    tid,
  };
  if (event.kind === "span") {
    return { ...common, ph: "X", dur: event.durationUs, args: eventArguments(event) };
  }
  if (event.kind === "counter") {
    return {
      ...common,
      ph: "C",
      args: { value: event.value, unit: event.unit, ...eventArguments(event) },
    };
  }
  if (event.kind === "instant") {
    return {
      ...common,
      ph: "i",
      s: event.scope === "global" ? "g" : event.scope === "process" ? "p" : "t",
      args: eventArguments(event),
    };
  }
  if (event.kind === "flow") {
    return {
      ...common,
      ph: event.phase === "start" ? "s" : event.phase === "step" ? "t" : "f",
      id: event.flowId,
      args: eventArguments(event),
    };
  }
  if (event.kind === "log") {
    return {
      ...common,
      ph: "i",
      s: "t",
      args: { level: event.level, ...eventArguments(event) },
    };
  }
  return {
    ...common,
    ph: "i",
    s: "t",
    args: { phase: event.phase, frameId: event.frameId, ...(event.fields ?? {}) },
  };
}

function contextMetadata(
  snapshot: ProfilerContextSnapshot,
  processFallback: number,
  threadFallback: number,
): { pid: number; tid: number; events: ChromeTraceEvent[] } {
  const pid = numericIdentity(snapshot.context.processId, processFallback);
  const tid = numericIdentity(snapshot.context.threadId, threadFallback);
  return {
    pid,
    tid,
    events: [
      {
        name: "process_name",
        ph: "M",
        pid,
        tid: 0,
        args: { name: snapshot.context.processName },
      },
      {
        name: "thread_name",
        ph: "M",
        pid,
        tid,
        args: { name: snapshot.context.threadName },
      },
      {
        name: "thread_sort_index",
        ph: "M",
        pid,
        tid,
        args: { sort_index: threadFallback },
      },
    ],
  };
}

export function profilerSnapshotToTrace(snapshot: ProfilerSnapshot): ChromeTraceDocument {
  const traceEvents: ChromeTraceEvent[] = [];
  snapshot.contexts.forEach((context, index) => {
    const metadata = contextMetadata(context, index + 1, index + 1);
    traceEvents.push(...metadata.events);
    for (const event of context.events) {
      traceEvents.push(convertEvent(event, metadata.pid, metadata.tid));
    }
  });
  traceEvents.sort(
    (left, right) => (left.ts ?? Number.NEGATIVE_INFINITY) - (right.ts ?? Number.NEGATIVE_INFINITY),
  );
  return {
    traceEvents,
    displayTimeUnit: "ms",
    otherData: {
      schemaVersion: snapshot.schemaVersion,
      sessionId: snapshot.sessionId,
      capturedAt: snapshot.capturedAt,
      captureStartUs: snapshot.captureStartUs,
      captureEndUs: snapshot.captureEndUs,
      paused: snapshot.paused,
      incompleteContexts: snapshot.incompleteContexts,
      contexts: snapshot.contexts.map((context) => ({
        ...context.context,
        droppedEvents: context.droppedEvents,
        mismatchedScopes: context.mismatchedScopes,
      })),
      metadata: snapshot.metadata,
    },
  };
}
