import type {
  CheckInItemKey,
  DailyCheckInEntry,
  DailyCheckInStore,
  FocusPresetMinutes,
  FocusTimerState,
} from "./types";

export const FOCUS_PRESETS: readonly FocusPresetMinutes[] = [25, 50, 90] as const;

export const BREAK_MINUTES_BY_PRESET: Record<FocusPresetMinutes, number> = {
  25: 5,
  50: 10,
  90: 20,
};

export function getBreakMinutesForPreset(presetMinutes: FocusPresetMinutes): number {
  return BREAK_MINUTES_BY_PRESET[presetMinutes] ?? 5;
}

export const CHECKIN_LABELS: Record<CheckInItemKey, string> = {
  morningDaylight: "Morning Daylight",
  caffeineCutoff: "Caffeine Cutoff",
  focusBlock: "Focus Block",
};

export function createInitialFocusTimer(presetMinutes: FocusPresetMinutes = 25): FocusTimerState {
  return {
    presetMinutes,
    sessionMode: "focus",
    status: "idle",
    startedAt: null,
    durationMs: presetMinutes * 60_000,
    remainingAtPauseMs: null,
    pausedByRemove: false,
    lastCompletedDate: null,
    completedCountToday: 0,
    completedFocusMinutesToday: 0,
  };
}

/** Return the full span duration in ms for the current sessionMode (focus vs break). */
export function getActiveSessionTotalMs(state: FocusTimerState): number {
  const mins =
    state.sessionMode === "break"
      ? getBreakMinutesForPreset(state.presetMinutes)
      : state.presetMinutes;
  return mins * 60_000;
}

/**
 * Wall-clock drift-free remaining time calculation.
 * Survives Android Chromium WebView background suspension and reload without losing seconds.
 */
export function getRemainingMs(state: FocusTimerState, nowMs: number): number {
  if (state.status === "running" && state.startedAt !== null) {
    return Math.max(0, state.startedAt + state.durationMs - nowMs);
  }
  if (state.status === "paused" && state.remainingAtPauseMs !== null) {
    return Math.max(0, state.remainingAtPauseMs);
  }
  if (state.status === "completed") {
    return 0;
  }
  return getActiveSessionTotalMs(state);
}

/** Wall-clock epoch ms when the active (or prospective idle) focus/break session will finish. */
export function getProjectedEndMs(state: FocusTimerState, nowMs: number): number {
  return nowMs + getRemainingMs(state, nowMs);
}

/**
 * Humidity-linked daily hydration target: adds +1 cup when live humidity < 40% (dry air).
 */
export function getEffectiveWaterGoal(
  baseGoalCups: number,
  humidityPct: number | null | undefined
): { effectiveGoal: number; dryBonus: boolean } {
  const safeBase = Math.max(1, Math.round(baseGoalCups));
  const dryBonus =
    humidityPct !== null &&
    humidityPct !== undefined &&
    Number.isFinite(humidityPct) &&
    humidityPct < 40;
  return {
    effectiveGoal: dryBonus ? safeBase + 1 : safeBase,
    dryBonus,
  };
}

export function formatCountdownMMSS(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Reset daily completed counts if the local calendar date rolled past midnight. */
export function rolloverFocusDayCounters(state: FocusTimerState, nowMs: number): FocusTimerState {
  const todayKey = toLocalDateKey(nowMs);
  if (state.lastCompletedDate !== null && state.lastCompletedDate !== todayKey) {
    return {
      ...state,
      lastCompletedDate: todayKey,
      completedCountToday: 0,
      completedFocusMinutesToday: 0,
    };
  }
  return state;
}

export function startOrResumeTimer(state: FocusTimerState, nowMs: number): FocusTimerState {
  const rolled = rolloverFocusDayCounters(state, nowMs);
  if (rolled.status === "running") return rolled;
  if (
    rolled.status === "paused" &&
    rolled.remainingAtPauseMs !== null &&
    rolled.remainingAtPauseMs > 0
  ) {
    return {
      ...rolled,
      status: "running",
      startedAt: nowMs,
      durationMs: rolled.remainingAtPauseMs,
      remainingAtPauseMs: null,
      pausedByRemove: false,
    };
  }
  const durationMs = getActiveSessionTotalMs(rolled);
  return {
    ...rolled,
    status: "running",
    startedAt: nowMs,
    durationMs,
    remainingAtPauseMs: null,
    pausedByRemove: false,
  };
}

export function pauseTimer(
  state: FocusTimerState,
  nowMs: number,
  pausedByRemove = false
): FocusTimerState {
  if (state.status !== "running") return state;
  const remaining = getRemainingMs(state, nowMs);
  if (remaining <= 0) {
    return reconcileTimer(state, nowMs).state;
  }
  return {
    ...state,
    status: "paused",
    startedAt: null,
    remainingAtPauseMs: remaining,
    pausedByRemove,
  };
}

/** Handle G2 `isWearing` device status transitions without disturbing manual pauses. */
export function applyWearingStatusToTimer(
  state: FocusTimerState,
  isWearing: boolean,
  autoPauseOnRemove: boolean,
  nowMs: number
): { state: FocusTimerState; changed: "auto-paused" | "auto-resumed" | null } {
  if (!autoPauseOnRemove) return { state, changed: null };
  if (!isWearing && state.status === "running") {
    const next = pauseTimer(state, nowMs, true);
    return { state: next, changed: next.status === "paused" ? "auto-paused" : null };
  }
  if (isWearing && state.status === "paused" && state.pausedByRemove) {
    return { state: startOrResumeTimer(state, nowMs), changed: "auto-resumed" };
  }
  return { state, changed: null };
}

export function toggleStartPauseTimer(state: FocusTimerState, nowMs: number): FocusTimerState {
  return state.status === "running" ? pauseTimer(state, nowMs) : startOrResumeTimer(state, nowMs);
}

export function resetTimer(state: FocusTimerState): FocusTimerState {
  return {
    ...state,
    sessionMode: "focus",
    status: "idle",
    startedAt: null,
    durationMs: state.presetMinutes * 60_000,
    remainingAtPauseMs: null,
    pausedByRemove: false,
  };
}

/** Skip an active or paused auto-break and return cleanly to Focus idle. */
export function skipBreak(state: FocusTimerState): FocusTimerState {
  if (state.sessionMode !== "break") return state;
  return {
    ...state,
    sessionMode: "focus",
    status: "idle",
    startedAt: null,
    durationMs: state.presetMinutes * 60_000,
    remainingAtPauseMs: null,
    pausedByRemove: false,
  };
}

export function selectTimerPreset(
  state: FocusTimerState,
  presetMinutes: FocusPresetMinutes
): FocusTimerState {
  return {
    ...state,
    presetMinutes,
    sessionMode: "focus",
    status: "idle",
    startedAt: null,
    durationMs: presetMinutes * 60_000,
    remainingAtPauseMs: null,
    pausedByRemove: false,
  };
}

export function cycleTimerPreset(state: FocusTimerState): FocusTimerState {
  const idx = FOCUS_PRESETS.indexOf(state.presetMinutes);
  const next = FOCUS_PRESETS[(idx + 1) % FOCUS_PRESETS.length];
  return selectTimerPreset(state, next);
}

export interface ReconcileTimerResult {
  state: FocusTimerState;
  /** True when a Focus block just reached 00:00 (and auto-transitioned into Break or finished both). */
  justCompleted: boolean;
  /** True when an Auto-Break just finished and returned cleanly to Focus idle. */
  justCompletedBreak: boolean;
}

/**
 * Reconcile wall-clock Focus <-> Auto-Break transitions cleanly (even across WebView suspension):
 * - Focus reaching 00:00 -> increments completedCountToday & completedFocusMinutesToday,
 *   and automatically starts Break (`5m` / `10m` / `20m`).
 * - If WebView slept past BOTH the focus end AND the entire auto-break, completes the focus block
 *   and lands cleanly in Focus idle ready for next session.
 * - Break reaching 00:00 -> transitions cleanly back to Focus idle.
 */
export function reconcileTimer(state: FocusTimerState, nowMs: number): ReconcileTimerResult {
  const rolled = rolloverFocusDayCounters(state, nowMs);
  if (rolled.status !== "running" || rolled.startedAt === null) {
    return { state: rolled, justCompleted: false, justCompletedBreak: false };
  }

  const endAt = rolled.startedAt + rolled.durationMs;
  if (nowMs < endAt) {
    return { state: rolled, justCompleted: false, justCompletedBreak: false };
  }

  if (rolled.sessionMode === "focus") {
    const todayKey = toLocalDateKey(nowMs);
    const sameDay = rolled.lastCompletedDate === todayKey;
    const completedCountToday = sameDay ? rolled.completedCountToday + 1 : 1;
    const completedFocusMinutesToday = sameDay
      ? rolled.completedFocusMinutesToday + rolled.presetMinutes
      : rolled.presetMinutes;
    const breakDurationMs = getBreakMinutesForPreset(rolled.presetMinutes) * 60_000;

    // Check if the device remained suspended past the end of the auto-break too
    if (nowMs >= endAt + breakDurationMs) {
      return {
        state: {
          ...rolled,
          sessionMode: "focus",
          status: "idle",
          startedAt: null,
          durationMs: rolled.presetMinutes * 60_000,
          remainingAtPauseMs: null,
          pausedByRemove: false,
          lastCompletedDate: todayKey,
          completedCountToday,
          completedFocusMinutesToday,
        },
        justCompleted: true,
        justCompletedBreak: true,
      };
    }

    // Automatically start matching Auto-Break anchored at focus end wall-clock
    return {
      state: {
        ...rolled,
        sessionMode: "break",
        status: "running",
        startedAt: endAt,
        durationMs: breakDurationMs,
        remainingAtPauseMs: null,
        pausedByRemove: false,
        lastCompletedDate: todayKey,
        completedCountToday,
        completedFocusMinutesToday,
      },
      justCompleted: true,
      justCompletedBreak: false,
    };
  }

  // Break finished -> transition cleanly back to Focus idle ready for 1-tap start
  return {
    state: {
      ...rolled,
      sessionMode: "focus",
      status: "idle",
      startedAt: null,
      durationMs: rolled.presetMinutes * 60_000,
      remainingAtPauseMs: null,
      pausedByRemove: false,
    },
    justCompleted: false,
    justCompletedBreak: true,
  };
}

/** Local calendar date key YYYY-MM-DD. */
export function toLocalDateKey(nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function emptyCheckInEntry(): DailyCheckInEntry {
  return {
    morningDaylight: false,
    caffeineCutoff: false,
    focusBlock: false,
    waterCups: 0,
    caffeineCups: 0,
    caffeineAfterCutoffCups: 0,
    breatheCountToday: 0,
  };
}

export function createInitialCheckInStore(): DailyCheckInStore {
  return {
    days: {},
    streak: 0,
  };
}

export function countCheckedItems(entry: DailyCheckInEntry): number {
  return (
    (entry.morningDaylight ? 1 : 0) +
    (entry.caffeineCutoff ? 1 : 0) +
    (entry.focusBlock ? 1 : 0)
  );
}

export function isDayCheckedIn(entry: DailyCheckInEntry | undefined): boolean {
  return entry !== undefined && countCheckedItems(entry) >= 1;
}

/**
 * Compute consecutive-day streak ending at `todayKey` (or `yesterday` if today has not yet been logged,
 * so a morning streak does not prematurely zero out before the user logs their first check-in).
 */
export function computeConsecutiveStreak(
  days: Record<string, DailyCheckInEntry>,
  todayKey: string
): number {
  let cursor = todayKey;
  if (!isDayCheckedIn(days[todayKey])) {
    const yesterday = shiftDateKey(todayKey, -1);
    if (!isDayCheckedIn(days[yesterday])) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (isDayCheckedIn(days[cursor])) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function getTodayEntry(store: DailyCheckInStore, todayKey: string): DailyCheckInEntry {
  const existing = store.days[todayKey];
  if (!existing) return emptyCheckInEntry();
  return {
    morningDaylight: Boolean(existing.morningDaylight),
    caffeineCutoff: Boolean(existing.caffeineCutoff),
    focusBlock: Boolean(existing.focusBlock),
    waterCups: Math.max(0, Math.floor(existing.waterCups ?? 0)),
    caffeineCups: Math.max(0, Math.floor(existing.caffeineCups ?? 0)),
    caffeineAfterCutoffCups: Math.max(0, Math.floor(existing.caffeineAfterCutoffCups ?? 0)),
    breatheCountToday: Math.max(0, Math.floor(existing.breatheCountToday ?? 0)),
  };
}

/** Increment persisted daily 60s breathing completion count. */
export function incrementBreatheCount(
  store: DailyCheckInStore,
  todayKey: string
): DailyCheckInStore {
  const prev = getTodayEntry(store, todayKey);
  const nextCount = Math.min(99, (prev.breatheCountToday ?? 0) + 1);
  const nextDays: Record<string, DailyCheckInEntry> = {
    ...store.days,
    [todayKey]: {
      ...prev,
      breatheCountToday: nextCount,
    },
  };
  return {
    days: pruneOldCheckInDays(nextDays, todayKey, 120),
    streak: computeConsecutiveStreak(nextDays, todayKey),
  };
}

export function setCheckInItem(
  store: DailyCheckInStore,
  todayKey: string,
  item: CheckInItemKey,
  value: boolean
): DailyCheckInStore {
  const prev = getTodayEntry(store, todayKey);
  if (prev[item] === value) {
    const streak = computeConsecutiveStreak(store.days, todayKey);
    return streak === store.streak ? store : { ...store, streak };
  }
  const nextDays: Record<string, DailyCheckInEntry> = {
    ...store.days,
    [todayKey]: {
      ...prev,
      [item]: value,
    },
  };
  return {
    days: pruneOldCheckInDays(nextDays, todayKey, 120),
    streak: computeConsecutiveStreak(nextDays, todayKey),
  };
}

export function toggleCheckInItem(
  store: DailyCheckInStore,
  todayKey: string,
  item: CheckInItemKey
): DailyCheckInStore {
  const prev = getTodayEntry(store, todayKey);
  return setCheckInItem(store, todayKey, item, !prev[item]);
}

/** Increment or decrement daily water cups (clamped >= 0). */
export function adjustWaterCups(
  store: DailyCheckInStore,
  todayKey: string,
  delta: number
): DailyCheckInStore {
  const prev = getTodayEntry(store, todayKey);
  const nextWater = Math.max(0, Math.min(99, prev.waterCups + delta));
  if (nextWater === prev.waterCups) return store;
  const nextDays: Record<string, DailyCheckInEntry> = {
    ...store.days,
    [todayKey]: {
      ...prev,
      waterCups: nextWater,
    },
  };
  return {
    days: pruneOldCheckInDays(nextDays, todayKey, 120),
    streak: computeConsecutiveStreak(nextDays, todayKey),
  };
}

/**
 * Log +1 caffeine cup. When `isPastCutoff` is true, increments both `caffeineCups` and
 * `caffeineAfterCutoffCups`, and clears `caffeineCutoff = false`.
 */
export function logCaffeineCup(
  store: DailyCheckInStore,
  todayKey: string,
  isPastCutoff: boolean
): DailyCheckInStore {
  const prev = getTodayEntry(store, todayKey);
  const nextEntry: DailyCheckInEntry = {
    ...prev,
    caffeineCups: Math.min(99, prev.caffeineCups + 1),
    caffeineAfterCutoffCups: isPastCutoff
      ? Math.min(99, prev.caffeineAfterCutoffCups + 1)
      : prev.caffeineAfterCutoffCups,
    caffeineCutoff: isPastCutoff ? false : prev.caffeineCutoff,
  };
  const nextDays: Record<string, DailyCheckInEntry> = {
    ...store.days,
    [todayKey]: nextEntry,
  };
  return {
    days: pruneOldCheckInDays(nextDays, todayKey, 120),
    streak: computeConsecutiveStreak(nextDays, todayKey),
  };
}

/** Decrement daily caffeine cups (clamped >= 0, also clamps after-cutoff counter). */
export function decrementCaffeineCup(
  store: DailyCheckInStore,
  todayKey: string
): DailyCheckInStore {
  const prev = getTodayEntry(store, todayKey);
  if (prev.caffeineCups <= 0) return store;
  const nextTotal = prev.caffeineCups - 1;
  const nextAfter = Math.min(nextTotal, Math.max(0, prev.caffeineAfterCutoffCups - (prev.caffeineAfterCutoffCups > 0 ? 1 : 0)));
  const nextDays: Record<string, DailyCheckInEntry> = {
    ...store.days,
    [todayKey]: {
      ...prev,
      caffeineCups: nextTotal,
      caffeineAfterCutoffCups: nextAfter,
    },
  };
  return {
    days: pruneOldCheckInDays(nextDays, todayKey, 120),
    streak: computeConsecutiveStreak(nextDays, todayKey),
  };
}

function pruneOldCheckInDays(
  days: Record<string, DailyCheckInEntry>,
  todayKey: string,
  keepDays: number
): Record<string, DailyCheckInEntry> {
  const cutoff = shiftDateKey(todayKey, -keepDays);
  const pruned: Record<string, DailyCheckInEntry> = {};
  for (const [k, v] of Object.entries(days)) {
    if (k >= cutoff) pruned[k] = v;
  }
  return pruned;
}
