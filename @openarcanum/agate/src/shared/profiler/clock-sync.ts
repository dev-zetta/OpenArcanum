// SPDX-License-Identifier: GPL-3.0-only
export interface ClockSyncSample {
  readonly clientSendUs: number;
  readonly remoteReceiveUs: number;
  readonly remoteSendUs: number;
  readonly clientReceiveUs: number;
}

export interface ClockAlignment {
  /** Offset added to the remote clock to align it with the client clock. */
  readonly offsetUs: number;
  readonly uncertaintyUs: number;
  readonly roundTripUs: number;
}

export function estimateClockAlignment(sample: ClockSyncSample): ClockAlignment {
  const remoteElapsed = Math.max(0, sample.remoteSendUs - sample.remoteReceiveUs);
  const roundTripUs = Math.max(0, sample.clientReceiveUs - sample.clientSendUs - remoteElapsed);
  const remoteToClientOffset =
    (sample.clientSendUs -
      sample.remoteReceiveUs +
      (sample.clientReceiveUs - sample.remoteSendUs)) /
    2;
  return {
    offsetUs: remoteToClientOffset,
    uncertaintyUs: roundTripUs / 2,
    roundTripUs,
  };
}

export function bestClockAlignment(samples: readonly ClockSyncSample[]): ClockAlignment | null {
  let best: ClockAlignment | null = null;
  for (const sample of samples) {
    const alignment = estimateClockAlignment(sample);
    if (!best || alignment.roundTripUs < best.roundTripUs) best = alignment;
  }
  return best;
}
