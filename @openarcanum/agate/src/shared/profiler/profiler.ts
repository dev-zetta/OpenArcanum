// SPDX-License-Identifier: GPL-3.0-only
import {
  PROFILER_SCHEMA_VERSION,
  type ProfilerCaptureMetadata,
  type ProfilerContext,
  type ProfilerContextSnapshot,
  type ProfilerEvent,
  type ProfilerFlowPhase,
  type ProfilerFramePhase,
  type ProfilerLogLevel,
  type ProfilerSnapshot,
  type ProfilerState,
} from "./types";

const EventKind = {
  Span: 1,
  Counter: 2,
  Instant: 3,
  Flow: 4,
  Log: 5,
  Frame: 6,
} as const;
type EventKind = (typeof EventKind)[keyof typeof EventKind];

const EventFlag = {
  None: 0,
  Start: 1,
  Step: 2,
  End: 3,
  Debug: 4,
  Info: 5,
  Warn: 6,
  Error: 7,
  Thread: 8,
  Process: 9,
  Global: 10,
} as const;
type EventFlag = (typeof EventFlag)[keyof typeof EventFlag];

export interface ProfilerOptions {
  readonly context: Omit<ProfilerContext, "clockOffsetUs" | "clockUncertaintyUs"> & {
    readonly clockOffsetUs?: number;
    readonly clockUncertaintyUs?: number;
  };
  readonly capacity?: number;
  readonly retentionMs?: number;
  readonly enabled?: boolean;
  readonly clock?: () => number;
  readonly sessionId?: string;
}

export interface SnapshotRange {
  readonly fromUs?: number;
  readonly toUs?: number;
}

export interface Profiler {
  readonly context: ProfilerContext;
  readonly sessionId: string;
  nowUs(): number;
  begin(
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): number;
  end(token: number, fields?: Readonly<Record<string, unknown>>): void;
  scope<T>(
    category: string,
    name: string,
    callback: () => T,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): T;
  counter(
    category: string,
    name: string,
    value: number,
    unit?: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void;
  instant(
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    scope?: "thread" | "process" | "global",
    frameId?: number,
  ): void;
  flow(
    phase: ProfilerFlowPhase,
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void;
  flowStart(
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void;
  flowStep(
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void;
  flowEnd(
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void;
  log(level: ProfilerLogLevel, event: string, fields?: Readonly<Record<string, unknown>>): void;
  markFrame(
    frameId: number,
    phase: ProfilerFramePhase,
    fields?: Readonly<Record<string, unknown>>,
  ): void;
  setEnabled(enabled: boolean): void;
  pause(): void;
  resume(): void;
  clear(): void;
  state(): ProfilerState;
  contextSnapshot(range?: SnapshotRange): ProfilerContextSnapshot;
  snapshot(metadata?: ProfilerCaptureMetadata, range?: SnapshotRange): ProfilerSnapshot;
  updateClockAlignment(offsetUs: number, uncertaintyUs: number): void;
}

function createSessionId(): string {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject && "randomUUID" in cryptoObject) return cryptoObject.randomUUID();
  return `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function defaultClockMilliseconds(): number {
  return performance.timeOrigin + performance.now();
}

function flagForFlow(phase: ProfilerFlowPhase): EventFlag {
  if (phase === "start") return EventFlag.Start;
  if (phase === "step") return EventFlag.Step;
  return EventFlag.End;
}

function flagForLog(level: ProfilerLogLevel): EventFlag {
  if (level === "debug") return EventFlag.Debug;
  if (level === "info") return EventFlag.Info;
  if (level === "warn") return EventFlag.Warn;
  return EventFlag.Error;
}

function logForFlag(flag: EventFlag): ProfilerLogLevel {
  if (flag === EventFlag.Debug) return "debug";
  if (flag === EventFlag.Info) return "info";
  if (flag === EventFlag.Warn) return "warn";
  return "error";
}

function scopeForFlag(flag: EventFlag): "thread" | "process" | "global" {
  if (flag === EventFlag.Process) return "process";
  if (flag === EventFlag.Global) return "global";
  return "thread";
}

function mergeFields(
  first: Readonly<Record<string, unknown>> | undefined,
  second: Readonly<Record<string, unknown>> | undefined,
): Readonly<Record<string, unknown>> | undefined {
  if (!first) return second;
  if (!second) return first;
  return { ...first, ...second };
}

// Trace flow IDs are deliberately hashed instead of interned. Request/input IDs are
// unbounded over a long session; retaining their strings would defeat the fixed-size
// event buffer. Two independent 32-bit accumulators are folded into an exact 53-bit
// integer, then converted to text only when a snapshot is decoded.
function boundedFlowId(value: string | number): number {
  if (typeof value === "number" && Number.isSafeInteger(value)) {
    return Math.abs(value) % Number.MAX_SAFE_INTEGER;
  }
  const text = String(value);
  let low = 0x811c9dc5;
  let high = 0x9e3779b9;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    low = Math.imul(low ^ code, 0x01000193) >>> 0;
    high = Math.imul(high ^ (code >>> 8) ^ index, 0x85ebca6b) >>> 0;
  }
  return (high & 0x1f_ffff) * 0x1_0000_0000 + low;
}

class CircularProfiler implements Profiler {
  public readonly sessionId: string;
  public context: ProfilerContext;
  private readonly capacity: number;
  private readonly retentionUs: number;
  private readonly clock: () => number;
  private readonly kinds: Uint8Array;
  private readonly flags: Uint8Array;
  private readonly depths: Uint16Array;
  private readonly nameIds: Uint32Array;
  private readonly categoryIds: Uint32Array;
  private readonly auxiliaryIds: Uint32Array;
  private readonly sequences: Float64Array;
  private readonly timestampsUs: Float64Array;
  private readonly durationsOrValues: Float64Array;
  private readonly frameIds: Float64Array;
  private readonly strings: string[] = [""];
  private readonly stringIds = new Map<string, number>([["", 0]]);
  private readonly fields = new Map<number, Readonly<Record<string, unknown>>>();
  private readonly spanStack: number[] = [];
  private sequence = 0;
  private count = 0;
  private enabled: boolean;
  private paused = false;
  private pausedAtUs: number | null = null;
  private droppedEvents = 0;
  private mismatchedScopes = 0;
  private firstTimestampUs: number | null = null;
  private lastTimestampUs: number | null = null;

  public constructor(options: ProfilerOptions) {
    this.capacity = Math.min(65_536, Math.max(32, Math.floor(options.capacity ?? 65_536)));
    this.retentionUs = Math.max(100, options.retentionMs ?? 10_000) * 1_000;
    this.clock = options.clock ?? defaultClockMilliseconds;
    this.enabled = options.enabled ?? true;
    this.sessionId = options.sessionId ?? createSessionId();
    this.context = {
      ...options.context,
      clockOffsetUs: options.context.clockOffsetUs ?? 0,
      clockUncertaintyUs: options.context.clockUncertaintyUs ?? 0,
    };
    this.kinds = new Uint8Array(this.capacity);
    this.flags = new Uint8Array(this.capacity);
    this.depths = new Uint16Array(this.capacity);
    this.nameIds = new Uint32Array(this.capacity);
    this.categoryIds = new Uint32Array(this.capacity);
    this.auxiliaryIds = new Uint32Array(this.capacity);
    this.sequences = new Float64Array(this.capacity);
    this.timestampsUs = new Float64Array(this.capacity);
    this.durationsOrValues = new Float64Array(this.capacity);
    this.frameIds = new Float64Array(this.capacity);
    this.frameIds.fill(-1);
  }

  public nowUs(): number {
    return this.clock() * 1_000 + this.context.clockOffsetUs;
  }

  public begin(
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): number {
    if (!this.recording()) return 0;
    const token = this.write(
      EventKind.Span,
      category,
      name,
      0,
      EventFlag.None,
      "",
      fields,
      frameId,
      this.spanStack.length,
    );
    this.spanStack.push(token);
    return token;
  }

  public end(token: number, fields?: Readonly<Record<string, unknown>>): void {
    if (token === 0 || !this.recording()) return;
    const stackIndex = this.spanStack.lastIndexOf(token);
    if (stackIndex < 0) return; // Cleared or frozen before this scope completed.
    this.spanStack.splice(stackIndex, 1);
    const index = (token - 1) % this.capacity;
    if (this.sequences[index] !== token || this.kinds[index] !== EventKind.Span) {
      this.mismatchedScopes += 1;
      return;
    }
    this.durationsOrValues[index] = Math.max(
      0,
      this.nowUs() - (this.timestampsUs[index] ?? this.nowUs()),
    );
    if (fields) this.fields.set(token, mergeFields(this.fields.get(token), fields) ?? fields);
  }

  public scope<T>(
    category: string,
    name: string,
    callback: () => T,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): T {
    const token = this.begin(category, name, fields, frameId);
    try {
      const result = callback();
      if (result && typeof result === "object" && "then" in result) {
        return Promise.resolve(result).finally(() => this.end(token)) as T;
      }
      this.end(token);
      return result;
    } catch (error) {
      this.end(token, { failed: true });
      throw error;
    }
  }

  public counter(
    category: string,
    name: string,
    value: number,
    unit = "count",
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void {
    if (!Number.isFinite(value)) return;
    this.write(EventKind.Counter, category, name, value, EventFlag.None, unit, fields, frameId, 0);
  }

  public instant(
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    scope: "thread" | "process" | "global" = "thread",
    frameId?: number,
  ): void {
    const flag =
      scope === "global"
        ? EventFlag.Global
        : scope === "process"
          ? EventFlag.Process
          : EventFlag.Thread;
    this.write(EventKind.Instant, category, name, 0, flag, "", fields, frameId, 0);
  }

  public flow(
    phase: ProfilerFlowPhase,
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void {
    this.write(
      EventKind.Flow,
      category,
      name,
      boundedFlowId(flowId),
      flagForFlow(phase),
      "",
      fields,
      frameId,
      0,
    );
  }

  public flowStart(
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void {
    this.flow("start", flowId, category, name, fields, frameId);
  }

  public flowStep(
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void {
    this.flow("step", flowId, category, name, fields, frameId);
  }

  public flowEnd(
    flowId: string | number,
    category: string,
    name: string,
    fields?: Readonly<Record<string, unknown>>,
    frameId?: number,
  ): void {
    this.flow("end", flowId, category, name, fields, frameId);
  }

  public log(
    level: ProfilerLogLevel,
    event: string,
    fields?: Readonly<Record<string, unknown>>,
  ): void {
    this.write(EventKind.Log, "log", event, 0, flagForLog(level), "", fields, undefined, 0);
  }

  public markFrame(
    frameId: number,
    phase: ProfilerFramePhase,
    fields?: Readonly<Record<string, unknown>>,
  ): void {
    this.write(
      EventKind.Frame,
      "frame",
      "Frame",
      0,
      phase === "start" ? EventFlag.Start : EventFlag.End,
      "",
      fields,
      frameId,
      0,
    );
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.spanStack.length = 0;
  }

  public pause(): void {
    this.pausedAtUs ??= this.nowUs();
    this.paused = true;
    for (const token of this.spanStack) {
      const index = (token - 1) % this.capacity;
      if (this.sequences[index] !== token) continue;
      this.durationsOrValues[index] = Math.max(0, this.pausedAtUs - this.timestampsUs[index]!);
      this.fields.set(token, { ...this.fields.get(token), interrupted: true });
    }
    this.spanStack.length = 0;
  }

  public resume(): void {
    this.paused = false;
    this.pausedAtUs = null;
  }

  public clear(): void {
    this.kinds.fill(0);
    this.flags.fill(0);
    this.depths.fill(0);
    this.nameIds.fill(0);
    this.categoryIds.fill(0);
    this.auxiliaryIds.fill(0);
    this.sequences.fill(0);
    this.timestampsUs.fill(0);
    this.durationsOrValues.fill(0);
    this.frameIds.fill(-1);
    this.fields.clear();
    this.spanStack.length = 0;
    this.count = 0;
    this.droppedEvents = 0;
    this.mismatchedScopes = 0;
    this.firstTimestampUs = null;
    this.lastTimestampUs = null;
  }

  public state(): ProfilerState {
    return {
      enabled: this.enabled,
      paused: this.paused,
      eventCount: this.count,
      droppedEvents: this.droppedEvents,
      mismatchedScopes: this.mismatchedScopes,
      internedStringCount: this.strings.length,
      captureStartUs: this.firstTimestampUs,
      captureEndUs: this.lastTimestampUs,
    };
  }

  public contextSnapshot(range: SnapshotRange = {}): ProfilerContextSnapshot {
    const now = this.pausedAtUs ?? this.nowUs();
    const lowerBound = Math.max(range.fromUs ?? Number.NEGATIVE_INFINITY, now - this.retentionUs);
    const upperBound = range.toUs ?? Number.POSITIVE_INFINITY;
    const events: ProfilerEvent[] = [];
    let captureStartUs = Number.POSITIVE_INFINITY;
    let captureEndUs = Number.NEGATIVE_INFINITY;
    const firstSequence = Math.max(1, this.sequence - this.count + 1);
    for (let sequence = firstSequence; sequence <= this.sequence; sequence += 1) {
      const index = (sequence - 1) % this.capacity;
      if (this.sequences[index] !== sequence) continue;
      const timestampUs = this.timestampsUs[index] ?? 0;
      const duration = this.kinds[index] === EventKind.Span ? this.durationsOrValues[index]! : 0;
      if (timestampUs + duration < lowerBound || timestampUs > upperBound) continue;
      const event = this.decode(index, sequence);
      if (event) {
        events.push(event);
        captureStartUs = Math.min(captureStartUs, event.timestampUs);
        captureEndUs = Math.max(
          captureEndUs,
          event.timestampUs + (event.kind === "span" ? event.durationUs : 0),
        );
      }
    }
    return {
      context: this.context,
      events,
      ...(Number.isFinite(captureStartUs) ? { captureStartUs } : {}),
      ...(Number.isFinite(captureEndUs) ? { captureEndUs } : {}),
      droppedEvents: this.droppedEvents,
      mismatchedScopes: this.mismatchedScopes,
      internedStringCount: this.strings.length,
      retainedCapacity: this.capacity,
    };
  }

  public snapshot(
    metadata: ProfilerCaptureMetadata = {},
    range: SnapshotRange = {},
  ): ProfilerSnapshot {
    const context = this.contextSnapshot(range);
    const captureStartUs = context.captureStartUs ?? this.nowUs();
    const captureEndUs = context.captureEndUs ?? captureStartUs;
    return {
      schemaVersion: PROFILER_SCHEMA_VERSION,
      sessionId: this.sessionId,
      capturedAt: new Date().toISOString(),
      captureStartUs,
      captureEndUs,
      paused: this.paused,
      metadata,
      contexts: [context],
      incompleteContexts: [],
    };
  }

  public updateClockAlignment(offsetUs: number, uncertaintyUs: number): void {
    if (!Number.isFinite(offsetUs) || !Number.isFinite(uncertaintyUs)) return;
    this.context = {
      ...this.context,
      clockOffsetUs: offsetUs,
      clockUncertaintyUs: Math.max(0, uncertaintyUs),
    };
  }

  private recording(): boolean {
    return this.enabled && !this.paused;
  }

  private intern(value: string): number {
    value = value.slice(0, 128);
    const existing = this.stringIds.get(value);
    if (existing !== undefined) return existing;
    if (this.strings.length >= 1024) return 0;
    const id = this.strings.length;
    this.strings.push(value);
    this.stringIds.set(value, id);
    return id;
  }

  private write(
    kind: EventKind,
    category: string,
    name: string,
    durationOrValue: number,
    flag: EventFlag,
    auxiliary: string,
    fields: Readonly<Record<string, unknown>> | undefined,
    frameId: number | undefined,
    depth: number,
  ): number {
    if (!this.recording()) return 0;
    const timestampUs = this.nowUs();
    this.sequence += 1;
    const sequence = this.sequence;
    const index = (sequence - 1) % this.capacity;
    const overwrittenSequence = this.sequences[index] ?? 0;
    if (overwrittenSequence > 0) {
      if ((this.timestampsUs[index] ?? 0) >= timestampUs - this.retentionUs) {
        this.droppedEvents += 1;
      }
      this.fields.delete(overwrittenSequence);
    }
    this.kinds[index] = kind;
    this.flags[index] = flag;
    this.depths[index] = Math.min(65_535, depth);
    this.nameIds[index] = this.intern(name);
    this.categoryIds[index] = this.intern(category);
    this.auxiliaryIds[index] = this.intern(auxiliary);
    this.sequences[index] = sequence;
    this.timestampsUs[index] = timestampUs;
    this.durationsOrValues[index] = durationOrValue;
    this.frameIds[index] = frameId ?? -1;
    if (fields) this.fields.set(sequence, fields);
    this.count = Math.min(this.capacity, this.count + 1);
    this.firstTimestampUs ??= timestampUs;
    this.lastTimestampUs = timestampUs;
    return sequence;
  }

  private decode(index: number, sequence: number): ProfilerEvent | null {
    const kind = (this.kinds[index] ?? 0) as EventKind;
    const flag = (this.flags[index] ?? 0) as EventFlag;
    const frameId = this.frameIds[index] ?? -1;
    const categoryId = this.categoryIds[index] ?? 0;
    const nameId = this.nameIds[index] ?? 0;
    const auxiliaryId = this.auxiliaryIds[index] ?? 0;
    const storedFields = this.fields.get(sequence);
    const base = {
      sequence,
      timestampUs: this.timestampsUs[index] ?? 0,
      category: this.strings[categoryId] ?? "unknown",
      name: this.strings[nameId] ?? "unknown",
      ...(frameId >= 0 ? { frameId } : {}),
      ...(storedFields ? { fields: storedFields } : {}),
    };
    if (kind === EventKind.Span) {
      return {
        ...base,
        kind: "span",
        durationUs: this.durationsOrValues[index] ?? 0,
        depth: this.depths[index] ?? 0,
      };
    }
    if (kind === EventKind.Counter) {
      return {
        ...base,
        kind: "counter",
        value: this.durationsOrValues[index] ?? 0,
        unit: this.strings[auxiliaryId] ?? "count",
      };
    }
    if (kind === EventKind.Instant) {
      return { ...base, kind: "instant", scope: scopeForFlag(flag) };
    }
    if (kind === EventKind.Flow) {
      return {
        ...base,
        kind: "flow",
        phase: flag === EventFlag.Start ? "start" : flag === EventFlag.Step ? "step" : "end",
        flowId: Math.trunc(this.durationsOrValues[index] ?? 0).toString(36),
      };
    }
    if (kind === EventKind.Log) {
      return { ...base, kind: "log", level: logForFlag(flag) };
    }
    if (kind === EventKind.Frame && frameId >= 0) {
      return {
        ...base,
        kind: "frame",
        phase: flag === EventFlag.Start ? "start" : "end",
        frameId,
      };
    }
    return null;
  }
}

export function createProfiler(options: ProfilerOptions): Profiler {
  return new CircularProfiler(options);
}

export function mergeProfilerSnapshots(
  primary: ProfilerSnapshot,
  additionalContexts: readonly ProfilerContextSnapshot[],
  incompleteContexts: readonly string[] = [],
  metadata: ProfilerCaptureMetadata = {},
): ProfilerSnapshot {
  const contexts = [...primary.contexts, ...additionalContexts];
  let captureStartUs = Number.POSITIVE_INFINITY;
  let captureEndUs = Number.NEGATIVE_INFINITY;
  for (const context of contexts) {
    if (
      context.captureStartUs !== undefined &&
      context.captureEndUs !== undefined &&
      Number.isFinite(context.captureStartUs) &&
      Number.isFinite(context.captureEndUs)
    ) {
      captureStartUs = Math.min(captureStartUs, context.captureStartUs);
      captureEndUs = Math.max(captureEndUs, context.captureEndUs);
      continue;
    }
    // Additive protocol compatibility for snapshots produced by an older context.
    for (const event of context.events) {
      captureStartUs = Math.min(captureStartUs, event.timestampUs);
      captureEndUs = Math.max(
        captureEndUs,
        event.timestampUs + (event.kind === "span" ? event.durationUs : 0),
      );
    }
  }
  return {
    ...primary,
    captureStartUs: Number.isFinite(captureStartUs) ? captureStartUs : primary.captureStartUs,
    captureEndUs: Number.isFinite(captureEndUs) ? captureEndUs : primary.captureEndUs,
    metadata: { ...primary.metadata, ...metadata },
    contexts,
    incompleteContexts: [...new Set([...primary.incompleteContexts, ...incompleteContexts])],
  };
}
