import { describe, expect, it } from "vitest";
import {
  computeConsecutiveStreak,
  createInitialCheckInStore,
  createInitialFocusTimer,
  cycleTimerPreset,
  formatCountdownMMSS,
  getRemainingMs,
  pauseTimer,
  reconcileTimer,
  resetTimer,
  selectTimerPreset,
  setCheckInItem,
  startOrResumeTimer,
  toggleCheckInItem,
} from "../src/focusCheckin";

const SEC = 1000;
const MIN = 60_000;

describe("suspension-resilient wall-clock focus timer", () => {
  it("computes drift-free remaining time across simulated WebView suspension", () => {
    const t0 = 1_796_700_000_000;
    let timer = createInitialFocusTimer(25);
    timer = startOrResumeTimer(timer, t0);

    expect(timer.status).toBe("running");
    expect(timer.startedAt).toBe(t0);
    expect(timer.durationMs).toBe(25 * MIN);

    // Simulate WebView suspended for 14m 37s with zero JS interval ticks
    const tWake = t0 + 14 * MIN + 37 * SEC;
    const remaining = getRemainingMs(timer, tWake);
    expect(remaining).toBe(10 * MIN + 23 * SEC);
    expect(formatCountdownMMSS(remaining)).toBe("10:23");
  });

  it("preserves exact remaining time across pause, reload, and resume", () => {
    const t0 = 1_796_700_000_000;
    let timer = startOrResumeTimer(createInitialFocusTimer(50), t0);

    // Pause after 12m
    timer = pauseTimer(timer, t0 + 12 * MIN);
    expect(timer.status).toBe("paused");
    expect(timer.remainingAtPauseMs).toBe(38 * MIN);
    expect(timer.startedAt).toBeNull();

    // Wait 2 hours while paused -> remaining must not change
    expect(getRemainingMs(timer, t0 + 132 * MIN)).toBe(38 * MIN);

    // Resume at tResume
    const tResume = t0 + 132 * MIN;
    timer = startOrResumeTimer(timer, tResume);
    expect(timer.status).toBe("running");
    expect(timer.startedAt).toBe(tResume);
    expect(timer.durationMs).toBe(38 * MIN);
    expect(getRemainingMs(timer, tResume + 8 * MIN)).toBe(30 * MIN);
  });

  it("completes cleanly when reconciled after timer expires during suspension", () => {
    const t0 = 1_796_700_000_000;
    const running = startOrResumeTimer(createInitialFocusTimer(25), t0);

    // Wake up 30 minutes later (5m past expiration)
    const { state, justCompleted } = reconcileTimer(running, t0 + 30 * MIN);
    expect(justCompleted).toBe(true);
    expect(state.status).toBe("completed");
    expect(state.completedCountToday).toBe(1);
    expect(getRemainingMs(state, t0 + 30 * MIN)).toBe(0);

    // Reconciling a second time does not double-count completion
    const second = reconcileTimer(state, t0 + 31 * MIN);
    expect(second.justCompleted).toBe(false);
    expect(second.state.completedCountToday).toBe(1);
  });

  it("cycles presets 25 -> 50 -> 90 -> 25 and resets cleanly", () => {
    let t = createInitialFocusTimer(25);
    t = cycleTimerPreset(t);
    expect(t.presetMinutes).toBe(50);
    t = cycleTimerPreset(t);
    expect(t.presetMinutes).toBe(90);
    t = cycleTimerPreset(t);
    expect(t.presetMinutes).toBe(25);

    t = selectTimerPreset(t, 90);
    t = startOrResumeTimer(t, 1000);
    t = resetTimer(t);
    expect(t.status).toBe("idle");
    expect(t.durationMs).toBe(90 * MIN);
  });
});

describe("daily rhythm check-in & consecutive-day streak", () => {
  it("tracks consecutive days and preserves streak in morning before today is logged", () => {
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-06", "morningDaylight", true);
    store = setCheckInItem(store, "2026-12-07", "focusBlock", true);

    // Morning of Dec 8 before any check-in today: streak still holds at 2d
    expect(computeConsecutiveStreak(store.days, "2026-12-08")).toBe(2);

    // Checking in today advances streak to 3d
    store = toggleCheckInItem(store, "2026-12-08", "morningDaylight");
    expect(store.streak).toBe(3);

    // Unchecking today's only item reverts streak to 2d (Dec 6-7)
    store = toggleCheckInItem(store, "2026-12-08", "morningDaylight");
    expect(store.streak).toBe(2);
  });

  it("resets streak to 0 when a full calendar day is missed", () => {
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-05", "morningDaylight", true);
    store = setCheckInItem(store, "2026-12-06", "caffeineCutoff", true);

    // On Dec 8 (Dec 7 missed), streak is 0 until today is checked
    expect(computeConsecutiveStreak(store.days, "2026-12-08")).toBe(0);

    // Logging on Dec 8 starts a fresh 1-day streak
    store = setCheckInItem(store, "2026-12-08", "focusBlock", true);
    expect(store.streak).toBe(1);
  });
});
