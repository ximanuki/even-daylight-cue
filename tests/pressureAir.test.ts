import { describe, expect, it } from "vitest";
import {
  classifyBarometricDeltas,
  classifyUsAqi,
  computeAirQualitySnapshot,
  computeBarometricSnapshot,
  formatSignedDelta,
} from "../src/pressureAir";
import type { ForecastPayload } from "../src/types";

function makeHourlyForecast(pressuresByOffsetHours: Record<number, number>): ForecastPayload {
  const nowSec = 1_796_680_000;
  const hourlyTimeSec: number[] = [];
  const hourlyPressureHpa: Array<number | null> = [];

  for (let offset = -12; offset <= 6; offset++) {
    hourlyTimeSec.push(nowSec + offset * 3600);
    hourlyPressureHpa.push(pressuresByOffsetHours[offset] ?? 1012.0);
  }

  return {
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetSeconds: 32400,
    timezone: "Asia/Tokyo",
    currentTimeSec: nowSec,
    cloudCoverPct: 50,
    uvIndex: 1.0,
    surfacePressureHpa: pressuresByOffsetHours[0] ?? 1012.0,
    hourlyTimeSec,
    hourlyPressureHpa,
    hourlyCloudCoverPct: [],
    hourlyUvIndex: [],
    dailySunriseSec: [nowSec - 3600],
    dailySunsetSec: [nowSec + 28800],
  };
}

describe("barometric delta calculation and alert classification", () => {
  it("triggers DROP_ALERT when delta3h <= -3.0 hPa", () => {
    const forecast = makeHourlyForecast({ [-6]: 1013.5, [-3]: 1013.2, [0]: 1010.0 });
    const snap = computeBarometricSnapshot(forecast);
    expect(snap.currentHpa).toBe(1010.0);
    expect(snap.delta3h).toBe(-3.2);
    expect(snap.delta6h).toBe(-3.5);
    expect(snap.status).toBe("DROP_ALERT");
    expect(snap.statusLabel).toBe("DROP ALERT");
  });

  it("triggers DROP_ALERT when delta6h <= -5.0 hPa even if delta3h is moderate", () => {
    const forecast = makeHourlyForecast({ [-6]: 1016.0, [-3]: 1013.2, [0]: 1010.8 });
    const snap = computeBarometricSnapshot(forecast);
    expect(snap.delta3h).toBe(-2.4);
    expect(snap.delta6h).toBe(-5.2);
    expect(snap.status).toBe("DROP_ALERT");
  });

  it("triggers WATCH for moderate drop (-1.5hPa/3h or -3.0hPa/6h)", () => {
    expect(classifyBarometricDeltas(1009.0, -1.8, -2.5).status).toBe("WATCH");
    expect(classifyBarometricDeltas(1009.0, -1.0, -3.4).status).toBe("WATCH");
  });

  it("classifies RISING and STABLE cleanly", () => {
    expect(classifyBarometricDeltas(1018.4, 1.9, 3.2).status).toBe("RISING");
    expect(classifyBarometricDeltas(1014.0, -0.4, 0.2).status).toBe("STABLE");
  });

  it("handles missing pressure data gracefully", () => {
    const snap = classifyBarometricDeltas(null, null, null);
    expect(snap.status).toBe("UNAVAILABLE");
    expect(formatSignedDelta(snap.delta3h)).toBe("--");
  });
});

describe("US AQI EPA tier mapping", () => {
  it("maps every US EPA AQI band accurately", () => {
    expect(classifyUsAqi(24, 5.4).tier).toBe("GOOD");
    expect(classifyUsAqi(50, 11.2).tier).toBe("GOOD");
    expect(classifyUsAqi(72, 21.6).tier).toBe("MODERATE");
    expect(classifyUsAqi(125, 44.1).tier).toBe("USG");
    expect(classifyUsAqi(178, 92.0).tier).toBe("UNHEALTHY");
    expect(classifyUsAqi(240, 160.5).tier).toBe("VERY_UNHEALTHY");
    expect(classifyUsAqi(355, 290.0).tier).toBe("HAZARDOUS");
  });

  it("handles null air quality payload without crashing", () => {
    const snap = computeAirQualitySnapshot(null);
    expect(snap.tier).toBe("UNAVAILABLE");
    expect(snap.usAqi).toBeNull();
    expect(snap.pm25).toBeNull();
  });
});
