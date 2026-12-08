import type { ImuSample, PostureCueState } from "./types";

export const DEFAULT_DOWNWARD_HOLD_MS = 20 * 60_000; // 20 minutes (20-20-20 rule)
export const EYE_REST_DURATION_MS = 20_000; // 20 seconds look-away rest
export const UPRIGHT_RESET_GRACE_MS = 4_000; // 4s sustained look-up resets downward accumulator
export const POSTURE_COOLDOWN_MS = 2 * 60_000; // 2 min cooldown after rest dismissal

export interface PostureCueConfig {
  downwardThresholdDeg: number;
  downwardHoldMs: number;
  restDurationMs: number;
  uprightResetGraceMs: number;
  cooldownMs: number;
}

export const DEFAULT_POSTURE_CONFIG: PostureCueConfig = {
  downwardThresholdDeg: 18,
  downwardHoldMs: DEFAULT_DOWNWARD_HOLD_MS,
  restDurationMs: EYE_REST_DURATION_MS,
  uprightResetGraceMs: UPRIGHT_RESET_GRACE_MS,
  cooldownMs: POSTURE_COOLDOWN_MS,
};

export function createInitialPostureCueState(): PostureCueState {
  return {
    phase: "monitoring",
    downwardSinceMs: null,
    uprightSinceMs: null,
    restStartedAtMs: null,
    restDurationMs: EYE_REST_DURATION_MS,
    cooldownUntilMs: 0,
    triggeredCount: 0,
  };
}

/**
 * Compute downward head pitch in degrees from a 3-axis accelerometer vector (scale-invariant).
 * On level glasses, gravity aligns predominantly along Z (or vertical axis) and pitches into +X/-X/+Y
 * when looking downward. We measure tilt angle relative to level horizontal (`atan2(abs(x), sqrt(y^2 + z^2))`
 * when looking downward with negative Z or positive forward tilt `x` > 0).
 * Accepts both g-normalized (~1.0) and m/s^2 (~9.81) sensor frames.
 */
export function computeDownwardPitchDeg(sample: ImuSample): number {
  const { x, y, z } = sample;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return 0;
  const mag = Math.hypot(x, y, z);
  if (mag < 1e-4) return 0;
  // Normalize forward/downward tilt component along X (positive = chin tilted down toward desk/screen)
  const nx = x / mag;
  const rad = Math.asin(Math.max(-1, Math.min(1, nx)));
  return (rad * 180) / Math.PI;
}

export function isDownwardPitch(sample: ImuSample, thresholdDeg = 18): boolean {
  return computeDownwardPitchDeg(sample) >= thresholdDeg;
}

export function getEyeRestRemainingMs(state: PostureCueState, nowMs: number): number {
  if (state.phase !== "resting" || state.restStartedAtMs === null) return 0;
  return Math.max(0, state.restStartedAtMs + state.restDurationMs - nowMs);
}

/** Trigger an immediate 20-second eye-rest overlay (for Companion UI Preview button). */
export function triggerPreviewEyeRest(
  state: PostureCueState,
  nowMs: number,
  restDurationMs = EYE_REST_DURATION_MS
): PostureCueState {
  return {
    ...state,
    phase: "resting",
    downwardSinceMs: null,
    uprightSinceMs: null,
    restStartedAtMs: nowMs,
    restDurationMs,
  };
}

export function dismissEyeRest(
  state: PostureCueState,
  nowMs: number,
  cooldownMs = POSTURE_COOLDOWN_MS
): PostureCueState {
  return {
    ...state,
    phase: "monitoring",
    downwardSinceMs: null,
    uprightSinceMs: null,
    restStartedAtMs: null,
    cooldownUntilMs: nowMs + cooldownMs,
  };
}

/** Advance eye-rest countdown on wall-clock tick (returns dismissed state once 20s finishes). */
export function tickPostureCue(
  state: PostureCueState,
  nowMs: number,
  config: PostureCueConfig = DEFAULT_POSTURE_CONFIG
): { state: PostureCueState; completedRest: boolean } {
  if (state.phase !== "resting") {
    return { state, completedRest: false };
  }
  if (getEyeRestRemainingMs(state, nowMs) <= 0) {
    return {
      state: dismissEyeRest(state, nowMs, config.cooldownMs),
      completedRest: true,
    };
  }
  return { state, completedRest: false };
}

/**
 * Process a 1Hz IMU sample while opt-in eye-rest monitoring is active.
 * - Accumulates sustained downward pitch duration during monitoring.
 * - Triggers the 20s eye-rest card once downward duration reaches `downwardHoldMs`.
 * - While resting, sustained look-up (pitch <= 5 deg for >= 4s) or elapsed 20s dismisses calmly.
 */
export function stepPostureCueWithImu(
  state: PostureCueState,
  sample: ImuSample,
  nowMs: number,
  config: PostureCueConfig = DEFAULT_POSTURE_CONFIG
): { state: PostureCueState; triggeredRest: boolean; completedRest: boolean } {
  const pitchDeg = computeDownwardPitchDeg(sample);
  const lookingDown = pitchDeg >= config.downwardThresholdDeg;

  if (state.phase === "resting") {
    if (getEyeRestRemainingMs(state, nowMs) <= 0) {
      return {
        state: dismissEyeRest(state, nowMs, config.cooldownMs),
        triggeredRest: false,
        completedRest: true,
      };
    }
    // Looking clearly up (<= 5 deg) for uprightResetGraceMs calmly completes the eye rest early
    if (pitchDeg <= 5) {
      const upSince = state.uprightSinceMs ?? nowMs;
      if (nowMs - upSince >= config.uprightResetGraceMs) {
        return {
          state: dismissEyeRest(state, nowMs, config.cooldownMs),
          triggeredRest: false,
          completedRest: true,
        };
      }
      return {
        state: { ...state, uprightSinceMs: upSince },
        triggeredRest: false,
        completedRest: false,
      };
    }
    return {
      state: { ...state, uprightSinceMs: null },
      triggeredRest: false,
      completedRest: false,
    };
  }

  // Monitoring phase
  if (nowMs < state.cooldownUntilMs) {
    return { state, triggeredRest: false, completedRest: false };
  }

  if (lookingDown) {
    const downSince = state.downwardSinceMs ?? nowMs;
    if (nowMs - downSince >= config.downwardHoldMs) {
      return {
        state: {
          ...state,
          phase: "resting",
          downwardSinceMs: null,
          uprightSinceMs: null,
          restStartedAtMs: nowMs,
          restDurationMs: config.restDurationMs,
          triggeredCount: state.triggeredCount + 1,
        },
        triggeredRest: true,
        completedRest: false,
      };
    }
    return {
      state: {
        ...state,
        downwardSinceMs: downSince,
        uprightSinceMs: null,
      },
      triggeredRest: false,
      completedRest: false,
    };
  }

  // Not looking down: apply brief grace window so micro-glances don't prematurely reset
  if (state.downwardSinceMs === null) {
    return { state, triggeredRest: false, completedRest: false };
  }
  const upSince = state.uprightSinceMs ?? nowMs;
  if (nowMs - upSince >= config.uprightResetGraceMs) {
    return {
      state: {
        ...state,
        downwardSinceMs: null,
        uprightSinceMs: null,
      },
      triggeredRest: false,
      completedRest: false,
    };
  }
  return {
    state: {
      ...state,
      uprightSinceMs: upSince,
    },
    triggeredRest: false,
    completedRest: false,
  };
}
