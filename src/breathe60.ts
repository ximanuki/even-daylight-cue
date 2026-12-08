import type { Breathe60Phase, Breathe60Snapshot, Breathe60State } from "./types";

export const BREATHE60_TOTAL_MS = 60_000;
export const BREATHE60_INHALE_MS = 4_000;
export const BREATHE60_HOLD_MS = 4_000;
export const BREATHE60_EXHALE_MS = 6_000;
export const BREATHE60_CYCLE_MS = BREATHE60_INHALE_MS + BREATHE60_HOLD_MS + BREATHE60_EXHALE_MS; // 14s
export const BREATHE60_TOTAL_CYCLES = 4;

export function createInactiveBreathe60(): Breathe60State {
  return {
    status: "inactive",
    totalDurationMs: BREATHE60_TOTAL_MS,
    startedAtMs: null,
    elapsedBeforeRunMs: 0,
  };
}

export function startBreathe60(nowMs: number, totalDurationMs = BREATHE60_TOTAL_MS): Breathe60State {
  return {
    status: "running",
    totalDurationMs,
    startedAtMs: nowMs,
    elapsedBeforeRunMs: 0,
  };
}

export function stopBreathe60(): Breathe60State {
  return createInactiveBreathe60();
}

export function getBreathe60ElapsedMs(state: Breathe60State, nowMs: number): number {
  if (state.status === "inactive") return 0;
  if (state.status === "completed") return state.totalDurationMs;
  if (state.status === "paused" || state.startedAtMs === null) {
    return Math.max(0, Math.min(state.totalDurationMs, state.elapsedBeforeRunMs));
  }
  const elapsed = state.elapsedBeforeRunMs + Math.max(0, nowMs - state.startedAtMs);
  return Math.max(0, Math.min(state.totalDurationMs, elapsed));
}

export function togglePauseBreathe60(state: Breathe60State, nowMs: number): Breathe60State {
  if (state.status === "inactive" || state.status === "completed") {
    return startBreathe60(nowMs, state.totalDurationMs);
  }
  if (state.status === "running") {
    const elapsed = getBreathe60ElapsedMs(state, nowMs);
    if (elapsed >= state.totalDurationMs) {
      return {
        ...state,
        status: "completed",
        startedAtMs: null,
        elapsedBeforeRunMs: state.totalDurationMs,
      };
    }
    return {
      ...state,
      status: "paused",
      startedAtMs: null,
      elapsedBeforeRunMs: elapsed,
    };
  }
  // Resume from paused
  return {
    ...state,
    status: "running",
    startedAtMs: nowMs,
  };
}

export function reconcileBreathe60(state: Breathe60State, nowMs: number): Breathe60State {
  if (state.status !== "running") return state;
  const elapsed = getBreathe60ElapsedMs(state, nowMs);
  if (elapsed >= state.totalDurationMs) {
    return {
      ...state,
      status: "completed",
      startedAtMs: null,
      elapsedBeforeRunMs: state.totalDurationMs,
    };
  }
  return state;
}

/**
 * Compute current 4s Inhale -> 4s Hold -> 6s Exhale optical ring state across 60 seconds.
 */
export function getBreathe60Snapshot(state: Breathe60State, nowMs: number): Breathe60Snapshot {
  const elapsed = getBreathe60ElapsedMs(state, nowMs);
  const totalRemainingMs = Math.max(0, state.totalDurationMs - elapsed);
  const totalProgress01 =
    state.totalDurationMs > 0 ? Math.min(1, elapsed / state.totalDurationMs) : 1;

  if (state.status === "completed" || totalRemainingMs <= 0) {
    return {
      status: state.status === "inactive" ? "inactive" : "completed",
      phase: "exhale",
      ringFactor01: 0.2,
      phaseSecondsLeft: 0,
      totalRemainingMs: 0,
      totalProgress01: 1,
      cycleNumber: BREATHE60_TOTAL_CYCLES,
      totalCycles: BREATHE60_TOTAL_CYCLES,
    };
  }

  const posInCycle = elapsed % BREATHE60_CYCLE_MS;
  const cycleNumber = Math.min(
    BREATHE60_TOTAL_CYCLES,
    Math.floor(elapsed / BREATHE60_CYCLE_MS) + 1
  );

  let phase: Breathe60Phase;
  let ringFactor01: number;
  let phaseRemMs: number;

  if (posInCycle < BREATHE60_INHALE_MS) {
    phase = "inhale";
    ringFactor01 = posInCycle / BREATHE60_INHALE_MS;
    phaseRemMs = BREATHE60_INHALE_MS - posInCycle;
  } else if (posInCycle < BREATHE60_INHALE_MS + BREATHE60_HOLD_MS) {
    phase = "hold";
    ringFactor01 = 1;
    phaseRemMs = BREATHE60_INHALE_MS + BREATHE60_HOLD_MS - posInCycle;
  } else {
    phase = "exhale";
    const exhaleElapsed = posInCycle - (BREATHE60_INHALE_MS + BREATHE60_HOLD_MS);
    ringFactor01 = Math.max(0, 1 - exhaleElapsed / BREATHE60_EXHALE_MS);
    phaseRemMs = BREATHE60_CYCLE_MS - posInCycle;
  }

  return {
    status: state.status,
    phase,
    ringFactor01,
    phaseSecondsLeft: Math.max(1, Math.ceil(phaseRemMs / 1000)),
    totalRemainingMs,
    totalProgress01,
    cycleNumber,
    totalCycles: BREATHE60_TOTAL_CYCLES,
  };
}
