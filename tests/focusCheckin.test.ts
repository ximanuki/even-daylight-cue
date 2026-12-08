import { describe, expect, it } from "vitest";
import {
  adjustWaterCups,
  computeConsecutiveStreak,
  createInitialCheckInStore,
  createInitialFocusTimer,
  cycleTimerPreset,
  decrementCaffeineCup,
  formatCountdownMMSS,
  getBreakMinutesForPreset,
  getRemainingMs,
  getTodayEntry,
  logCaffeineCup,
  pauseTimer,
  reconcileTimer,
  resetTimer,
  selectTimerPreset,
  setCheckInItem,
  skipBreak,
  startOrResumeTimer,
  toggleCheckInItem,
} from "../src/focusCheckin";

const SEC = 1000;
const MIN = 60_000;

describe("suspension-resilient wall-clock focus & auto-break timer", () => {
  it("computes drift-free remaining time across simulated WebView suspension", () => {
    const t0 = 1_796_700_000_000;
    let timer = createInitialFocusTimer(25);
    timer = startOrResumeTimer(timer, t0);

    expect(timer.status).toBe("running");
    expect(timer.sessionMode).toBe("focus");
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

  it("auto-transitions Focus -> Break (5/10/20m) -> Focus idle and tracks daily focus minutes", () => {
    expect(getBreakMinutesForPreset(25)).toBe(5);
    expect(getBreakMinutesForPreset(50)).toBe(10);
    expect(getBreakMinutesForPreset(90)).toBe(20);

    const t0 = 1_796_700_000_000;
    const running = startOrResumeTimer(createInitialFocusTimer(25), t0);

    // Wake up at 26m (1m into the 5m auto-break)
    const afterFocus = reconcileTimer(running, t0 + 26 * MIN);
    expect(afterFocus.justCompleted).toBe(true);
    expect(afterFocus.justCompletedBreak).toBe(false);
    expect(afterFocus.state.sessionMode).toBe("break");
    expect(afterFocus.state.status).toBe("running");
    expect(afterFocus.state.completedCountToday).toBe(1);
    expect(afterFocus.state.completedFocusMinutesToday).toBe(25);
    expect(getRemainingMs(afterFocus.state, t0 + 26 * MIN)).toBe(4 * MIN);

    // Reconciling mid-break does not double-count completion
    const midBreak = reconcileTimer(afterFocus.state, t0 + 27 * MIN);
    expect(midBreak.justCompleted).toBe(false);
    expect(midBreak.justCompletedBreak).toBe(false);
    expect(midBreak.state.completedCountToday).toBe(1);

    // Wake up after the 5m break ends (31m total) -> back to Focus idle ready for next block
    const afterBreak = reconcileTimer(afterFocus.state, t0 + 31 * MIN);
    expect(afterBreak.justCompleted).toBe(false);
    expect(afterBreak.justCompletedBreak).toBe(true);
    expect(afterBreak.state.sessionMode).toBe("focus");
    expect(afterBreak.state.status).toBe("idle");
    expect(afterBreak.state.durationMs).toBe(25 * MIN);
    expect(afterBreak.state.completedCountToday).toBe(1);
    expect(afterBreak.state.completedFocusMinutesToday).toBe(25);
  });

  it("handles waking up past BOTH Focus and Auto-Break in one suspension gap", () => {
    const t0 = 1_796_700_000_000;
    const running = startOrResumeTimer(createInitialFocusTimer(25), t0);

    // Wake up 35m later (past 25m focus + 5m break)
    const res = reconcileTimer(running, t0 + 35 * MIN);
    expect(res.justCompleted).toBe(true);
    expect(res.justCompletedBreak).toBe(true);
    expect(res.state.sessionMode).toBe("focus");
    expect(res.state.status).toBe("idle");
    expect(res.state.completedCountToday).toBe(1);
    expect(res.state.completedFocusMinutesToday).toBe(25);
  });

  it("supports skipBreak() and midnight daily counter rollover", () => {
    const t0 = Date.UTC(2026, 11, 8, 12, 0, 0);
    const running = startOrResumeTimer(createInitialFocusTimer(50), t0);
    const inBreak = reconcileTimer(running, t0 + 51 * MIN).state;
    expect(inBreak.sessionMode).toBe("break");

    const skipped = skipBreak(inBreak);
    expect(skipped.sessionMode).toBe("focus");
    expect(skipped.status).toBe("idle");
    expect(skipped.durationMs).toBe(50 * MIN);
    expect(skipped.completedFocusMinutesToday).toBe(50);

    // Next calendar day rollover resets daily counts cleanly
    const nextDay = reconcileTimer(skipped, Date.UTC(2026, 11, 10, 8, 0, 0)).state;
    expect(nextDay.completedCountToday).toBe(0);
    expect(nextDay.completedFocusMinutesToday).toBe(0);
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
    expect(t.sessionMode).toBe("focus");
    expect(t.durationMs).toBe(90 * MIN);
  });
});

describe("daily rhythm check-in, streak, hydration, and caffeine log", () => {
  it("tracks consecutive days and preserves streak in morning before today is logged", () => {
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-06", "morningDaylight", true);
    store = setCheckInItem(store, "2026-12-07", "focusBlock", true);

    expect(computeConsecutiveStreak(store.days, "2026-12-08")).toBe(2);

    store = toggleCheckInItem(store, "2026-12-08", "morningDaylight");
    expect(store.streak).toBe(3);

    store = toggleCheckInItem(store, "2026-12-08", "morningDaylight");
    expect(store.streak).toBe(2);
  });

  it("resets streak to 0 when a full calendar day is missed", () => {
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-05", "morningDaylight", true);
    store = setCheckInItem(store, "2026-12-06", "caffeineCutoff", true);

    expect(computeConsecutiveStreak(store.days, "2026-12-08")).toBe(0);

    store = setCheckInItem(store, "2026-12-08", "focusBlock", true);
    expect(store.streak).toBe(1);
  });

  it("tracks water cups (+1/-1 clamped) and clears caffeineCutoff when coffee is logged past cutoff", () => {
    let store = createInitialCheckInStore();
    const day = "2026-12-08";

    store = adjustWaterCups(store, day, 1);
    store = adjustWaterCups(store, day, 2);
    expect(getTodayEntry(store, day).waterCups).toBe(3);
    store = adjustWaterCups(store, day, -10);
    expect(getTodayEntry(store, day).waterCups).toBe(0);

    // Mark caffeineCutoff respected, then log a pre-cutoff coffee (keeps check-in intact)
    store = setCheckInItem(store, day, "caffeineCutoff", true);
    store = logCaffeineCup(store, day, false);
    expect(getTodayEntry(store, day).caffeineCups).toBe(1);
    expect(getTodayEntry(store, day).caffeineAfterCutoffCups).toBe(0);
    expect(getTodayEntry(store, day).caffeineCutoff).toBe(true);

    // Log a coffee AFTER cutoff -> increments after-cutoff count & clears caffeineCutoff check-in
    store = logCaffeineCup(store, day, true);
    expect(getTodayEntry(store, day).caffeineCups).toBe(2);
    expect(getTodayEntry(store, day).caffeineAfterCutoffCups).toBe(1);
    expect(getTodayEntry(store, day).caffeineCutoff).toBe(false);

    // Decrement coffee removes the after-cutoff cup cleanly
    store = decrementCaffeineCup(store, day);
    expect(getTodayEntry(store, day).caffeineCups).toBe(1);
    expect(getTodayEntry(store, day).caffeineAfterCutoffCups).toBe(0);
  });
});
