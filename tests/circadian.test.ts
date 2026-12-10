import { describe, expect, it } from "vitest";
import {
  computeCaffeineCutoffMs,
  computeCircadianSnapshot,
  computeMorningLightDuration,
  formatDurationCompact,
  formatLocalClock,
} from "../src/circadian";
import type { ForecastPayload } from "../src/types";

const HOUR = 3600_000;
const MIN = 60_000;

function makeForecast(overrides?: Partial<ForecastPayload>): ForecastPayload {
  // Tokyo winter day (UTC+9): 2026-12-08 sunrise 06:39 JST, sunset 16:28 JST
  // 2026-12-08 00:00 JST = 2026-12-07T15:00:00Z
  const jstMidnightMs = Date.UTC(2026, 11, 7, 15, 0, 0);
  const yestRise = Math.floor((jstMidnightMs - 24 * HOUR + 6 * HOUR + 38 * MIN) / 1000);
  const yestSet = Math.floor((jstMidnightMs - 24 * HOUR + 16 * HOUR + 28 * MIN) / 1000);
  const todayRise = Math.floor((jstMidnightMs + 6 * HOUR + 39 * MIN) / 1000);
  const todaySet = Math.floor((jstMidnightMs + 16 * HOUR + 28 * MIN) / 1000);
  const tomRise = Math.floor((jstMidnightMs + 24 * HOUR + 6 * HOUR + 40 * MIN) / 1000);
  const tomSet = Math.floor((jstMidnightMs + 24 * HOUR + 16 * HOUR + 28 * MIN) / 1000);

  return {
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetSeconds: 9 * 3600,
    timezone: "Asia/Tokyo",
    currentTimeSec: todayRise + 1800,
    cloudCoverPct: 15,
    uvIndex: 1.8,
    surfacePressureHpa: 1013.2,
    hourlyTimeSec: [],
    hourlyPressureHpa: [],
    hourlyCloudCoverPct: [],
    hourlyUvIndex: [],
    dailySunriseSec: [yestRise, todayRise, tomRise],
    dailySunsetSec: [yestSet, todaySet, tomSet],
    ...overrides,
  };
}

describe("computeMorningLightDuration (cloudy-day adjustment)", () => {
  it("recommends 10m for clear sky (<30% cloud)", () => {
    const res = computeMorningLightDuration(12);
    expect(res.cloudCategory).toBe("CLEAR");
    expect(res.recommendedMinutes).toBe(10);
  });

  it("recommends 15m-20m for partly cloudy sky (30-74% cloud)", () => {
    expect(computeMorningLightDuration(40).recommendedMinutes).toBe(15);
    expect(computeMorningLightDuration(65).recommendedMinutes).toBe(20);
    expect(computeMorningLightDuration(65).cloudCategory).toBe("PARTLY_CLOUDY");
  });

  it("recommends 25m-30m for overcast / heavy cloud (>=75% cloud)", () => {
    expect(computeMorningLightDuration(80).recommendedMinutes).toBe(25);
    expect(computeMorningLightDuration(96).recommendedMinutes).toBe(30);
    expect(computeMorningLightDuration(96).cloudCategory).toBe("OVERCAST");
  });
});

describe("computeCircadianSnapshot", () => {
  const jstMidnightMs = Date.UTC(2026, 11, 7, 15, 0, 0);

  it("identifies MORNING_LIGHT with cloudy-day recommendation right after sunrise", () => {
    const forecast = makeForecast({ cloudCoverPct: 84, uvIndex: 0.9 });
    const nowMs = jstMidnightMs + 7 * HOUR + 9 * MIN; // 07:09 JST (30m after 06:39 sunrise)
    const snap = computeCircadianSnapshot(forecast, nowMs);

    expect(snap.phase).toBe("MORNING_LIGHT");
    expect(snap.phaseLabel).toBe("MORNING LIGHT WINDOW");
    expect(snap.recommendedLightMinutes).toBe(25);
    expect(snap.phaseCountdownMs).toBe(90 * MIN);
    expect(snap.isPastCaffeineCutoff).toBe(false);
  });

  it("identifies DEEP_WORK_PEAK between sunrise+2h and peak end", () => {
    const forecast = makeForecast({ cloudCoverPct: 20 });
    const nowMs = jstMidnightMs + 10 * HOUR; // 10:00 JST
    const snap = computeCircadianSnapshot(forecast, nowMs);

    expect(snap.phase).toBe("DEEP_WORK_PEAK");
    expect(snap.phaseLabel).toBe("DEEP WORK PEAK");
    expect(snap.phaseCountdownMs).toBeGreaterThan(2 * HOUR);
    expect(snap.isPastCaffeineCutoff).toBe(false);
  });

  it("identifies CAFFEINE_CUTOFF before sunset-3h cutoff", () => {
    const forecast = makeForecast();
    // Sunset is 16:28 JST -> default cutoff 13:28 JST; deep work ends min(12:39, 12:28) = 12:28
    const nowMs = jstMidnightMs + 12 * HOUR + 58 * MIN; // 12:58 JST (30m before 13:28)
    const snap = computeCircadianSnapshot(forecast, nowMs);

    expect(snap.phase).toBe("CAFFEINE_CUTOFF");
    expect(snap.phaseLabel).toBe("CAFFEINE CUTOFF");
    expect(snap.caffeineCountdownMs).toBe(30 * MIN);
    expect(snap.isPastCaffeineCutoff).toBe(false);
  });

  it("identifies post-cutoff SUNSET approach before sunset", () => {
    const forecast = makeForecast();
    const nowMs = jstMidnightMs + 14 * HOUR + 28 * MIN; // 14:28 JST (2h before sunset, 1h past cutoff)
    const snap = computeCircadianSnapshot(forecast, nowMs);

    expect(snap.phase).toBe("SUNSET");
    expect(snap.phaseLabel).toBe("SUNSET APPROACH");
    expect(snap.isPastCaffeineCutoff).toBe(true);
    expect(snap.caffeineCountdownMs).toBe(0);
    expect(snap.solarEventLabel).toBe("Sunset");
    expect(snap.solarCountdownMs).toBe(2 * HOUR);
  });

  it("identifies post-sunset wind-down with countdown to next sunrise", () => {
    const forecast = makeForecast();
    const nowMs = jstMidnightMs + 20 * HOUR; // 20:00 JST
    const snap = computeCircadianSnapshot(forecast, nowMs);

    expect(snap.phase).toBe("SUNSET");
    expect(snap.phaseLabel).toBe("POST-SUNSET WIND-DOWN");
    expect(snap.isPostSunsetWindDown).toBe(true);
    expect(snap.isPastCaffeineCutoff).toBe(true);
    expect(snap.solarEventLabel).toBe("Next Sunrise");
    expect(formatLocalClock(snap.nextSunriseMs, snap.utcOffsetSeconds)).toBe("06:40");
  });

  it("handles short high-latitude winter days without collapsing CAFFEINE_CUTOFF", () => {
    // Berlin winter day (UTC+1): sunrise 08:05, sunset 15:53 (7h48m daylight)
    const cetMidnightMs = Date.UTC(2026, 11, 7, 23, 0, 0);
    const rise = Math.floor((cetMidnightMs + 8 * HOUR + 5 * MIN) / 1000);
    const set = Math.floor((cetMidnightMs + 15 * HOUR + 53 * MIN) / 1000);
    const forecast = makeForecast({
      utcOffsetSeconds: 3600,
      timezone: "Europe/Berlin",
      dailySunriseSec: [rise - 86400, rise, rise + 86400],
      dailySunsetSec: [set - 86400, set, set + 86400],
    });
    // Cutoff is sunset - 3h = 12:53; deepWorkEnd capped at 11:53; 12:20 should be CAFFEINE_CUTOFF
    const snap = computeCircadianSnapshot(forecast, cetMidnightMs + 12 * HOUR + 20 * MIN);
    expect(snap.phase).toBe("CAFFEINE_CUTOFF");
    expect(snap.caffeineCountdownMs).toBe(33 * MIN);
  });

  it("supports custom bedtime-anchored caffeine cutoff", () => {
    const sunriseMs = jstMidnightMs + 6 * HOUR + 39 * MIN;
    const sunsetMs = jstMidnightMs + 16 * HOUR + 28 * MIN;
    // Bedtime 23:00 -> cutoff 14:00 JST
    const cutoffMs = computeCaffeineCutoffMs(sunriseMs, sunsetMs, 9 * 3600, {
      caffeineAnchorMode: "bedtime",
      targetBedtimeHour: 23,
    });
    expect(formatLocalClock(cutoffMs, 9 * 3600)).toBe("14:00");
  });

  it("formats compact durations cleanly", () => {
    expect(formatDurationCompact(0)).toBe("0m");
    expect(formatDurationCompact(25_000)).toBe("<1m");
    expect(formatDurationCompact(42 * MIN)).toBe("42m");
    expect(formatDurationCompact(2 * HOUR + 5 * MIN)).toBe("2h 05m");
  });

  it("normalizes multi-day solar offsets (stale offline cache >24h or future forecast date) so countdowns never exceed 24h", () => {
    // Forecast is for Dec 7-9; nowMs is Dec 11 10:00 JST (+3 days offline stale cache)
    const forecast = makeForecast();
    const staleNowMs = jstMidnightMs + 3 * 24 * HOUR + 10 * HOUR;
    const staleSnap = computeCircadianSnapshot(forecast, staleNowMs);
    expect(staleSnap.phase).toBe("DEEP_WORK_PEAK");
    expect(staleSnap.phaseCountdownMs).toBeLessThan(24 * HOUR);
    expect(staleSnap.solarCountdownMs).toBeLessThan(24 * HOUR);

    // Forecast is for Dec 10-12; nowMs is Dec 8 16:45 JST (reproduces the v0.4.1 37h54m scenario)
    const futureForecast = makeForecast({
      dailySunriseSec: forecast.dailySunriseSec.map((s) => s + 3 * 86400),
      dailySunsetSec: forecast.dailySunsetSec.map((s) => s + 3 * 86400),
    });
    const pastNowMs = jstMidnightMs + 16 * HOUR + 45 * MIN;
    const pastSnap = computeCircadianSnapshot(futureForecast, pastNowMs);
    expect(pastSnap.isPostSunsetWindDown).toBe(true);
    expect(pastSnap.phaseCountdownMs).toBeLessThan(24 * HOUR);
    expect(pastSnap.solarCountdownMs).toBeLessThan(24 * HOUR);
    expect(formatDurationCompact(pastSnap.phaseCountdownMs)).toBe("13h 53m");
  });
});
