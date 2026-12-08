import type {
  CheckInItemKey,
  DailyCheckInEntry,
  DailyCheckInStore,
  FocusPresetMinutes,
  FocusTimerState,
} from "./types";

export const FOCUS_PRESETS: readonly FocusPresetMinutes[] = [25, 50, 90] as const;

export const CHECKIN_LABELS: Record<CheckInItemKey, string> = {
  morningDaylight: "Morning Daylight",
  caffeineCutoff: "Caffeine Cutoff",
  focusBlock: "Focus Block",
};

export function createInitialFocusTimer(presetMinutes: FocusPresetMinutes = 25): FocusTimerState {
  return {
    presetMinutes,
    status: "idle",
    startedAt: null,
    durationMs: presetMinutes * 60_000,
    remainingAtPauseMs: null,
    pausedByRemove: false,
    lastCompletedDate: null,
    completedCountToday: 0,
  };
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
  return state.presetMinutes * 60_000;
}

export function formatCountdownMMSS(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function startOrResumeTimer(state: FocusTimerState, nowMs: number): FocusTimerState {
  if (state.status === "running") return state;
  if (state.status === "paused" && state.remainingAtPauseMs !== null && state.remainingAtPauseMs > 0) {
    return {
      ...state,
      status: "running",
      startedAt: nowMs,
      durationMs: state.remainingAtPauseMs,
      remainingAtPauseMs: null,
      pausedByRemove: false,
    };
  }
  const durationMs = state.presetMinutes * 60_000;
  return {
    ...state,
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
    const todayKey = toLocalDateKey(nowMs);
    const sameDay = state.lastCompletedDate === todayKey;
    return {
      ...state,
      status: "completed",
      startedAt: null,
      remainingAtPauseMs: 0,
      pausedByRemove: false,
      lastCompletedDate: todayKey,
      completedCountToday: sameDay ? state.completedCountToday + 1 : 1,
    };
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

export function reconcileTimer(
  state: FocusTimerState,
  nowMs: number
): { state: FocusTimerState; justCompleted: boolean } {
  if (state.status !== "running" || state.startedAt === null) {
    return { state, justCompleted: false };
  }
  const remaining = getRemainingMs(state, nowMs);
  if (remaining > 0) {
    return { state, justCompleted: false };
  }
  const todayKey = toLocalDateKey(nowMs);
  const sameDay = state.lastCompletedDate === todayKey;
  return {
    state: {
      ...state,
      status: "completed",
      startedAt: null,
      remainingAtPauseMs: 0,
      lastCompletedDate: todayKey,
      completedCountToday: sameDay ? state.completedCountToday + 1 : 1,
    },
    justCompleted: true,
  };
}

/** Local calendar date key YYYY-MM-DD (uses local system clock unless offsetMinutes is supplied). */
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
  return store.days[todayKey] ?? emptyCheckInEntry();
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
