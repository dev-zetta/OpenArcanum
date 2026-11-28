// SPDX-License-Identifier: GPL-3.0-only
export const PROFILER_SCHEMA_VERSION = 1 as const;
export const PROFILER_PROTOCOL_VERSION = 2 as const;

export type ProfilerLogLevel = "debug" | "info" | "warn" | "error";
export type ProfilerFlowPhase = "start" | "step" | "end";
export type ProfilerFramePhase = "start" | "end";

export interface ProfilerContext {
  readonly id: string;
  readonly processName: string;
  readonly threadName: string;
  readonly processId?: number;
  readonly threadId?: number;
  readonly clockOffsetUs: number;
  readonly clockUncertaintyUs: number;
}

interface ProfilerEventBase {
  readonly sequence: number;
  readonly timestampUs: number;
  readonly category: string;
  readonly name: string;
  readonly frameId?: number;
  readonly fields?: Readonly<Record<string, unknown>>;
}

export interface ProfilerSpanEvent extends ProfilerEventBase {
  readonly kind: "span";
  readonly durationUs: number;
  readonly depth: number;
}

export interface ProfilerCounterEvent extends ProfilerEventBase {
  readonly kind: "counter";
  readonly value: number;
  readonly unit: string;
}

export interface ProfilerInstantEvent extends ProfilerEventBase {
  readonly kind: "instant";
  readonly scope: "thread" | "process" | "global";
}

export interface ProfilerFlowEvent extends ProfilerEventBase {
  readonly kind: "flow";
  readonly phase: ProfilerFlowPhase;
  readonly flowId: string;
}

export interface ProfilerLogEvent extends ProfilerEventBase {
  readonly kind: "log";
  readonly level: ProfilerLogLevel;
}

export interface ProfilerFrameEvent extends ProfilerEventBase {
  readonly kind: "frame";
  readonly phase: ProfilerFramePhase;
  readonly frameId: number;
}

export type ProfilerEvent =
  | ProfilerSpanEvent
  | ProfilerCounterEvent
  | ProfilerInstantEvent
  | ProfilerFlowEvent
  | ProfilerLogEvent
  | ProfilerFrameEvent;

export interface ProfilerContextSnapshot {
  readonly context: ProfilerContext;
  readonly events: readonly ProfilerEvent[];
  /** Inclusive lower timestamp bound after clock alignment. */
  readonly captureStartUs?: number;
  /** Inclusive upper timestamp bound, including the end of the longest span. */
  readonly captureEndUs?: number;
  readonly droppedEvents: number;
  readonly mismatchedScopes: number;
  readonly internedStringCount: number;
  readonly retainedCapacity: number;
}

export interface ProfilerCaptureMetadata {
  readonly application?: string;
  readonly applicationVersion?: string;
  readonly rendererBundle?: string;
  readonly assetPackId?: string | null;
  readonly track?: string | null;
  readonly direction?: string | null;
  readonly chassisId?: string | null;
  readonly graphicsBackend?: string | null;
  readonly diagnosis?: string | null;
  readonly [key: string]: unknown;
}

export interface ProfilerSnapshot {
  readonly schemaVersion: typeof PROFILER_SCHEMA_VERSION;
  readonly sessionId: string;
  readonly capturedAt: string;
  readonly captureStartUs: number;
  readonly captureEndUs: number;
  readonly paused: boolean;
  readonly metadata: ProfilerCaptureMetadata;
  readonly contexts: readonly ProfilerContextSnapshot[];
  readonly incompleteContexts: readonly string[];
}

export interface SupportTraceLease {
  readonly leaseId: string;
  readonly expiresAtEpochMs: number;
}
export type ProfilerStandardControlAction = "live" | "pause" | "resume" | "clear" | "snapshot";
export type ProfilerControlAction =
  | ProfilerStandardControlAction
  | "support-start"
  | "support-stop";

interface ProfilerControlBase {
  readonly profilerProtocolVersion: typeof PROFILER_PROTOCOL_VERSION;
  readonly type: "profiler-control";
  readonly requestId: number;
  readonly sessionId: string;
}
export type ProfilerControl = ProfilerControlBase &
  (
    | {
        readonly action: ProfilerStandardControlAction;
        readonly fromUs?: number;
        readonly toUs?: number;
      }
    | { readonly action: "support-start"; readonly lease: SupportTraceLease }
    | { readonly action: "support-stop"; readonly leaseId: string }
  );

export interface ProfilerBatch {
  readonly profilerProtocolVersion: typeof PROFILER_PROTOCOL_VERSION;
  readonly type: "profiler-batch";
  readonly requestId: number;
  readonly sessionId: string;
  readonly snapshots: readonly ProfilerContextSnapshot[];
  readonly controlError?: "invalid-control" | "lease-rejected" | "forward-failed";
}

/** DOM-free structural subset shared by browser and Node MessagePort implementations. */
export interface ProfilerMessagePort {
  postMessage(message: ProfilerPortMessage): void;
  addEventListener(
    type: "message",
    listener: (event: { readonly data: ProfilerPortMessage }) => void,
  ): void;
  addEventListener(type: "close", listener: () => void): void;
  removeEventListener(
    type: "message",
    listener: (event: { readonly data: ProfilerPortMessage }) => void,
  ): void;
  removeEventListener(type: "close", listener: () => void): void;
  start(): void;
  close(): void;
}

export interface ProfilerPortAttachment {
  readonly profilerProtocolVersion: typeof PROFILER_PROTOCOL_VERSION;
  readonly type: "profiler-attach";
  readonly port: ProfilerMessagePort;
}

export interface ProfilerClockSyncRequest {
  readonly profilerProtocolVersion: typeof PROFILER_PROTOCOL_VERSION;
  readonly type: "profiler-clock-sync";
  readonly requestId: number;
  readonly clientSendUs: number;
  readonly applyOffsetUs?: number;
  readonly uncertaintyUs?: number;
}

export interface ProfilerClockSyncResponse {
  readonly profilerProtocolVersion: typeof PROFILER_PROTOCOL_VERSION;
  readonly type: "profiler-clock-sync-result";
  readonly requestId: number;
  readonly clientSendUs: number;
  readonly remoteReceiveUs: number;
  readonly remoteSendUs: number;
}

export type ProfilerPortMessage =
  | ProfilerControl
  | ProfilerBatch
  | ProfilerClockSyncRequest
  | ProfilerClockSyncResponse;

export function isProfilerPortAttachment(value: unknown): value is ProfilerPortAttachment {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.profilerProtocolVersion === PROFILER_PROTOCOL_VERSION &&
    candidate.type === "profiler-attach" &&
    typeof candidate.port === "object" &&
    candidate.port !== null
  );
}

export interface ProfilerState {
  readonly enabled: boolean;
  readonly paused: boolean;
  readonly eventCount: number;
  readonly droppedEvents: number;
  readonly mismatchedScopes: number;
  readonly internedStringCount: number;
  readonly captureStartUs: number | null;
  readonly captureEndUs: number | null;
}
