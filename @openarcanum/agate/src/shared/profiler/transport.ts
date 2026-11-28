// SPDX-License-Identifier: GPL-3.0-only
import type { Profiler, SnapshotRange } from "./profiler";
import {
  createSupportTraceLeaseController,
  isSupportTraceLease,
  isSupportTraceLeaseId,
} from "./support-trace-lease";
import {
  PROFILER_PROTOCOL_VERSION,
  type ProfilerBatch,
  type ProfilerClockSyncRequest,
  type ProfilerClockSyncResponse,
  type ProfilerContextSnapshot,
  type ProfilerControl,
  type ProfilerMessagePort,
  type ProfilerPortMessage,
  type ProfilerStandardControlAction,
  type SupportTraceLease,
} from "./types";

function controlEnvelope(
  value: unknown,
): value is Record<string, unknown> & { requestId: number; sessionId: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    ["profilerProtocolVersion", "type", "requestId", "sessionId", "action"].every((key) =>
      Object.hasOwn(candidate, key),
    ) &&
    candidate.profilerProtocolVersion === PROFILER_PROTOCOL_VERSION &&
    candidate.type === "profiler-control" &&
    Number.isSafeInteger(candidate.requestId) &&
    Number(candidate.requestId) >= 0 &&
    typeof candidate.sessionId === "string" &&
    candidate.sessionId.length > 0 &&
    candidate.sessionId.length <= 128
  );
}

/** Validate untrusted private controls before binding a session, forwarding or enabling recording. */
export function isProfilerControl(value: unknown, now = Date.now()): value is ProfilerControl {
  if (!controlEnvelope(value)) return false;
  const allowed = new Set(["profilerProtocolVersion", "type", "requestId", "sessionId", "action"]);
  if (value.action === "support-start") {
    allowed.add("lease");
    if (!isSupportTraceLease(value.lease, now)) return false;
  } else if (value.action === "support-stop") {
    allowed.add("leaseId");
    if (!isSupportTraceLeaseId(value.leaseId)) return false;
  } else if (value.action === "snapshot") {
    allowed.add("fromUs");
    allowed.add("toUs");
    if (
      (value.fromUs !== undefined &&
        (typeof value.fromUs !== "number" || !Number.isFinite(value.fromUs))) ||
      (value.toUs !== undefined && (typeof value.toUs !== "number" || !Number.isFinite(value.toUs)))
    )
      return false;
  } else if (!["pause", "resume", "live", "clear"].includes(String(value.action))) return false;
  return Object.keys(value).every((key) => allowed.has(key));
}

export interface ProfilerPortHostOptions {
  readonly captureOwned?: boolean;
  readonly additionalSnapshots?: (
    range: SnapshotRange,
  ) => readonly ProfilerContextSnapshot[] | Promise<readonly ProfilerContextSnapshot[]>;
  readonly forwardControl?: (control: ProfilerControl) => void | Promise<void>;
}

export function installProfilerPortHost(
  profiler: Profiler,
  port: ProfilerMessagePort,
  options: ProfilerPortHostOptions = {},
): () => void {
  let activeSessionId: string | null = null;
  let disposed = false;
  const leases = createSupportTraceLeaseController(profiler);
  let activeSupport: Extract<ProfilerControl, { action: "support-start" }> | null = null;
  const forwardStop = (control: Extract<ProfilerControl, { action: "support-start" }>) => {
    const stop: ProfilerControl = {
      profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
      type: "profiler-control",
      requestId: control.requestId,
      sessionId: control.sessionId,
      action: "support-stop",
      leaseId: control.lease.leaseId,
    };
    void Promise.resolve()
      .then(() => options.forwardControl?.(stop))
      .catch(() => undefined);
  };
  const post = (message: ProfilerPortMessage) => {
    if (disposed) return;
    try {
      port.postMessage(message);
    } catch {
      dispose();
    }
  };
  const acknowledge = (
    message: { requestId: number; sessionId: string },
    controlError?: ProfilerBatch["controlError"],
  ) => {
    post({
      profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
      type: "profiler-batch",
      requestId: message.requestId,
      sessionId: message.sessionId,
      snapshots: [],
      ...(controlError ? { controlError } : {}),
    });
  };
  const control = async (message: ProfilerControl): Promise<void> => {
    if (message.action === "support-start") {
      if (!leases.start(message.lease)) {
        acknowledge(message, "lease-rejected");
        return;
      }
      activeSupport = { ...message, lease: { ...message.lease } };
      try {
        await options.forwardControl?.(message);
        if (disposed) return;
        if (leases.current()?.leaseId !== message.lease.leaseId) {
          acknowledge(message, "lease-rejected");
          return;
        }
        acknowledge(message);
      } catch {
        leases.stop(message.lease.leaseId);
        forwardStop(message);
        if (activeSupport?.lease.leaseId === message.lease.leaseId) activeSupport = null;
        acknowledge(message, "forward-failed");
      }
      return;
    }
    if (message.action === "support-stop") {
      if (!leases.stop(message.leaseId)) {
        acknowledge(message, "lease-rejected");
        return;
      }
      if (activeSupport?.lease.leaseId === message.leaseId) activeSupport = null;
      try {
        await options.forwardControl?.(message);
        acknowledge(message);
      } catch {
        acknowledge(message, "forward-failed");
      }
      return;
    }
    try {
      await options.forwardControl?.(message);
      if (disposed) return;
      if (message.action === "pause") profiler.pause();
      else if (message.action === "resume" || message.action === "live") {
        if (options.captureOwned) profiler.setEnabled(true);
        profiler.resume();
      }
      else if (message.action === "clear") profiler.clear();
      if (message.action !== "snapshot") {
        acknowledge(message);
        return;
      }
      const range = {
        ...(message.fromUs !== undefined ? { fromUs: message.fromUs } : {}),
        ...(message.toUs !== undefined ? { toUs: message.toUs } : {}),
      };
      const additional = (await options.additionalSnapshots?.(range)) ?? [];
      post({
        profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
        type: "profiler-batch",
        requestId: message.requestId,
        sessionId: message.sessionId,
        snapshots: [profiler.contextSnapshot(range), ...additional],
      });
    } catch {
      acknowledge(message, "forward-failed");
    }
  };
  const receive = (event: { readonly data: ProfilerPortMessage }): void => {
    const message = event.data;
    if (
      disposed ||
      !message ||
      typeof message !== "object" ||
      message.profilerProtocolVersion !== PROFILER_PROTOCOL_VERSION
    ) {
      return;
    }
    if (message.type === "profiler-clock-sync") {
      if (message.applyOffsetUs !== undefined && message.uncertaintyUs !== undefined) {
        profiler.updateClockAlignment(message.applyOffsetUs, message.uncertaintyUs);
      }
      const remoteReceiveUs = profiler.nowUs();
      const response: ProfilerClockSyncResponse = {
        profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
        type: "profiler-clock-sync-result",
        requestId: message.requestId,
        clientSendUs: message.clientSendUs,
        remoteReceiveUs,
        remoteSendUs: profiler.nowUs(),
      };
      post(response);
      return;
    }
    if (message.type !== "profiler-control") return;
    if (!isProfilerControl(message)) {
      if (controlEnvelope(message)) acknowledge(message, "invalid-control");
      return;
    }
    activeSessionId ??= message.sessionId;
    if (message.sessionId !== activeSessionId) return;
    void control(message);
  };
  function dispose() {
    if (disposed) return;
    disposed = true;
    leases.dispose();
    if (options.captureOwned) {
      profiler.setEnabled(false);
      profiler.clear();
      profiler.updateClockAlignment(0, 0);
    }
    if (activeSupport) forwardStop(activeSupport);
    activeSupport = null;
    port.removeEventListener("message", receive);
    port.removeEventListener("close", dispose);
    port.close();
  }
  port.addEventListener("message", receive);
  port.addEventListener("close", dispose);
  port.start();
  return dispose;
}

export interface ProfilerWorkerConnection {
  readonly id: string;
  synchronize(): Promise<{ readonly offsetUs: number; readonly uncertaintyUs: number }>;
  control(action: ProfilerStandardControlAction): Promise<void>;
  startSupportTrace(lease: SupportTraceLease): Promise<void>;
  stopSupportTrace(leaseId: string): Promise<void>;
  snapshot(range?: SnapshotRange): Promise<readonly ProfilerContextSnapshot[]>;
  close(): void;
}

interface PendingRequest {
  readonly resolve: (value: ProfilerPortMessage) => void;
  readonly reject: (error: Error) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

export function connectProfilerWorker(
  id: string,
  worker: object,
  sessionId: string,
  timeoutMs = 500,
): ProfilerWorkerConnection {
  const channel = new MessageChannel() as unknown as {
    readonly port1: ProfilerMessagePort;
    readonly port2: ProfilerMessagePort;
  };
  let sequence = 0;
  let closed = false;
  let requestedSupportLeaseId: string | null = null;
  const pending = new Map<number, PendingRequest>();
  const receive = (event: { readonly data: ProfilerPortMessage }): void => {
    if (
      closed ||
      !event.data ||
      event.data.profilerProtocolVersion !== PROFILER_PROTOCOL_VERSION ||
      !Number.isSafeInteger(event.data.requestId)
    )
      return;
    const request = pending.get(event.data.requestId);
    if (!request) return;
    clearTimeout(request.timer);
    pending.delete(event.data.requestId);
    request.resolve(event.data);
  };
  channel.port1.addEventListener("message", receive);
  channel.port1.start();
  (
    worker as {
      postMessage(message: unknown, transfer: readonly object[]): void;
    }
  ).postMessage(
    {
      profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
      type: "profiler-attach",
      port: channel.port2,
    },
    [channel.port2],
  );
  const request = (message: ProfilerControl): Promise<ProfilerPortMessage> =>
    new Promise((resolve, reject) => {
      if (closed) {
        reject(new Error(`profiler context ${id} closed`));
        return;
      }
      const timer = setTimeout(() => {
        pending.delete(message.requestId);
        reject(new Error(`profiler context ${id} timed out`));
      }, timeoutMs);
      pending.set(message.requestId, { resolve, reject, timer });
      try {
        channel.port1.postMessage(message);
      } catch (error) {
        clearTimeout(timer);
        pending.delete(message.requestId);
        reject(error);
      }
    });
  const clockRequest = (message: ProfilerClockSyncRequest): Promise<ProfilerPortMessage> =>
    new Promise((resolve, reject) => {
      if (closed) {
        reject(new Error(`profiler context ${id} closed`));
        return;
      }
      const timer = setTimeout(() => {
        pending.delete(message.requestId);
        reject(new Error(`profiler clock ${id} timed out`));
      }, timeoutMs);
      pending.set(message.requestId, { resolve, reject, timer });
      try {
        channel.port1.postMessage(message);
      } catch (error) {
        clearTimeout(timer);
        pending.delete(message.requestId);
        reject(error);
      }
    });
  const clientNowUs = (): number => (performance.timeOrigin + performance.now()) * 1_000;
  const synchronize = async (): Promise<{
    readonly offsetUs: number;
    readonly uncertaintyUs: number;
  }> => {
    let best: { offsetUs: number; uncertaintyUs: number } | null = null;
    for (let sample = 0; sample < 3; sample += 1) {
      sequence += 1;
      const clientSendUs = clientNowUs();
      const response = await clockRequest({
        profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
        type: "profiler-clock-sync",
        requestId: sequence,
        clientSendUs,
      });
      const clientReceiveUs = clientNowUs();
      if (response.type !== "profiler-clock-sync-result") continue;
      const uncertaintyUs = Math.max(
        0,
        (clientReceiveUs - clientSendUs - (response.remoteSendUs - response.remoteReceiveUs)) / 2,
      );
      const offsetUs =
        (clientSendUs + clientReceiveUs - response.remoteReceiveUs - response.remoteSendUs) / 2;
      if (!best || uncertaintyUs < best.uncertaintyUs) best = { offsetUs, uncertaintyUs };
    }
    if (!best) throw new Error(`profiler clock ${id} returned no samples`);
    sequence += 1;
    await clockRequest({
      profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
      type: "profiler-clock-sync",
      requestId: sequence,
      clientSendUs: clientNowUs(),
      applyOffsetUs: best.offsetUs,
      uncertaintyUs: best.uncertaintyUs,
    });
    return best;
  };
  const requireAcknowledgement = (response: ProfilerPortMessage) => {
    if (
      response.type !== "profiler-batch" ||
      response.sessionId !== sessionId ||
      response.controlError
    )
      throw new Error(
        `profiler context ${id} rejected control${response.type === "profiler-batch" && response.controlError ? `: ${response.controlError}` : ""}`,
      );
  };
  return {
    id,
    synchronize,
    async control(action) {
      sequence += 1;
      const response = await request({
        profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
        type: "profiler-control",
        requestId: sequence,
        sessionId,
        action,
      });
      requireAcknowledgement(response);
    },
    async startSupportTrace(lease) {
      if (!isSupportTraceLease(lease))
        throw new Error(`profiler context ${id} rejected support lease`);
      requestedSupportLeaseId = lease.leaseId;
      sequence += 1;
      requireAcknowledgement(
        await request({
          profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
          type: "profiler-control",
          requestId: sequence,
          sessionId,
          action: "support-start",
          lease,
        }),
      );
    },
    async stopSupportTrace(leaseId) {
      if (!isSupportTraceLeaseId(leaseId))
        throw new Error(`profiler context ${id} rejected support lease`);
      sequence += 1;
      requireAcknowledgement(
        await request({
          profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
          type: "profiler-control",
          requestId: sequence,
          sessionId,
          action: "support-stop",
          leaseId,
        }),
      );
      if (requestedSupportLeaseId === leaseId) requestedSupportLeaseId = null;
    },
    async snapshot(range = {}) {
      sequence += 1;
      const response = await request({
        profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
        type: "profiler-control",
        requestId: sequence,
        sessionId,
        action: "snapshot",
        ...(range.fromUs !== undefined ? { fromUs: range.fromUs } : {}),
        ...(range.toUs !== undefined ? { toUs: range.toUs } : {}),
      });
      if (response.type !== "profiler-batch") {
        throw new Error(`profiler context ${id} returned no snapshot`);
      }
      if (response.sessionId !== sessionId) {
        throw new Error(`profiler context ${id} returned a stale snapshot`);
      }
      if (response.controlError)
        throw new Error(`profiler context ${id} rejected snapshot: ${response.controlError}`);
      return response.snapshots;
    },
    close() {
      if (closed) return;
      if (requestedSupportLeaseId) {
        try {
          channel.port1.postMessage({
            profilerProtocolVersion: PROFILER_PROTOCOL_VERSION,
            type: "profiler-control",
            requestId: ++sequence,
            sessionId,
            action: "support-stop",
            leaseId: requestedSupportLeaseId,
          });
        } catch {
          /* TTL/peer-close restoration remains authoritative. */
        }
      }
      closed = true;
      for (const request of pending.values()) {
        clearTimeout(request.timer);
        request.reject(new Error(`profiler context ${id} closed`));
      }
      pending.clear();
      channel.port1.removeEventListener("message", receive);
      channel.port1.close();
    },
  };
}
