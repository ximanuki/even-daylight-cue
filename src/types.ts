export type LocationSource = "preset" | "geolocation" | "bridge";

export type LanguageCode = "en" | "ja" | "zh" | "ko" | "de" | "fr" | "es" | "it";
export type LanguageMode = "auto" | "manual";

export interface CityPreset {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}

export interface ActiveLocation {
  source: LocationSource;
  presetId: string;
  label: string;
  latitude: number;
  longitude: number;
}

export type CaffeineAnchorMode = "sunset" | "bedtime";

export type HudPage = 0 | 1 | 2 | 3;
export type HudViewMode = "expanded" | "card";
export type HudOverlayMode = "none" | "baroDetail" | "card" | "eyeRest";

export interface AppPreferences {
  language: LanguageCode;
  /** Tracks whether language was auto-detected or manually picked by the user (default "auto"). */
  languageMode?: LanguageMode;
  caffeineAnchorMode: CaffeineAnchorMode;
  /** Minutes before sunset when caffeineAnchorMode === "sunset" (default 180 = 3h). */
  caffeineBeforeSunsetMinutes: number;
  /** Local bedtime hour in 24h decimal (e.g. 23 = 23:00) when caffeineAnchorMode === "bedtime"; cutoff is 9h prior. */
  targetBedtimeHour: number;
  activePage: HudPage;
  viewMode: HudViewMode;
  /** Daily hydration target in cups (adjustable 4..16, default 8). */
  waterGoalCups: number;
  /** Auto-pause running Focus/Break timer when G2 reports isWearing === false (default true). */
  autoPauseOnRemove: boolean;
  /** Opt-in IMU 20-20-20 eye-rest / posture break cue (default false). */
  imuPostureCueEnabled: boolean;
}

export interface ForecastPayload {
  latitude: number;
  longitude: number;
  utcOffsetSeconds: number;
  timezone: string;
  currentTimeSec: number;
  cloudCoverPct: number;
  uvIndex: number | null;
  surfacePressureHpa: number | null;
  temperatureC?: number | null;
  apparentTemperatureC?: number | null;
  humidityPct?: number | null;
  weatherCode?: number | null;
  windSpeedKmh?: number | null;
  precipitationProbPct?: number | null;
  hourlyTimeSec: number[];
  hourlyPressureHpa: Array<number | null>;
  hourlyCloudCoverPct: Array<number | null>;
  hourlyUvIndex: Array<number | null>;
  hourlyTemperatureC?: Array<number | null>;
  hourlyHumidityPct?: Array<number | null>;
  hourlyPrecipProbPct?: Array<number | null>;
  hourlyWeatherCode?: Array<number | null>;
  hourlyWindSpeedKmh?: Array<number | null>;
  dailySunriseSec: number[];
  dailySunsetSec: number[];
  dailyTempMaxC?: Array<number | null>;
  dailyTempMinC?: Array<number | null>;
  dailyUvIndexMax?: Array<number | null>;
  dailyPrecipProbMaxPct?: Array<number | null>;
}

export interface AirQualityPayload {
  currentTimeSec: number | null;
  usAqi: number | null;
  pm25: number | null;
}

export interface CachedEnvironmentData {
  locationKey: string;
  locationLabel: string;
  fetchedAtMs: number;
  forecast: ForecastPayload;
  airQuality: AirQualityPayload | null;
}

export type CircadianPhaseId =
  | "MORNING_LIGHT"
  | "DEEP_WORK_PEAK"
  | "CAFFEINE_CUTOFF"
  | "SUNSET";

export type CloudSkyCategory = "CLEAR" | "PARTLY_CLOUDY" | "OVERCAST";

export interface CircadianSnapshot {
  phase: CircadianPhaseId;
  phaseLabel: string;
  isPostSunsetWindDown: boolean;
  isPreSunrise: boolean;
  /** Countdown in ms for the currently active phase / next transition. */
  phaseCountdownMs: number;
  phaseCountdownLabel: string;
  guidance: string;
  cloudCoverPct: number;
  cloudCategory: CloudSkyCategory;
  recommendedLightMinutes: number;
  uvIndex: number | null;
  sunriseMs: number;
  morningEndMs: number;
  deepWorkEndMs: number;
  caffeineCutoffMs: number;
  sunsetMs: number;
  nextSunriseMs: number;
  /** Positive if cutoff is still ahead; 0 if past cutoff. */
  caffeineCountdownMs: number;
  isPastCaffeineCutoff: boolean;
  caffeineCue: string;
  /** Countdown to upcoming sunset (daytime) or next sunrise (nighttime). */
  solarEventLabel: "Sunset" | "Next Sunrise";
  solarCountdownMs: number;
  utcOffsetSeconds: number;
}

export type PressureStatus = "DROP_ALERT" | "WATCH" | "STABLE" | "RISING" | "UNAVAILABLE";

export interface BarometricSnapshot {
  currentHpa: number | null;
  delta3h: number | null;
  delta6h: number | null;
  /** Up to 13 hourly surface pressure points from -12h to current for 12h sparkline. */
  pressureHistory12h: number[];
  status: PressureStatus;
  statusLabel: string;
  cue: string;
}

export type AqiTier =
  | "GOOD"
  | "MODERATE"
  | "USG"
  | "UNHEALTHY"
  | "VERY_UNHEALTHY"
  | "HAZARDOUS"
  | "UNAVAILABLE";

export type AirQualityVerdict = "CLEAN" | "FAIR" | "ELEVATED" | "HIGH" | "UNAVAILABLE";

export type WeatherConditionKind =
  | "CLEAR"
  | "PARTLY_CLOUDY"
  | "CLOUDY"
  | "FOG"
  | "DRIZZLE"
  | "RAIN"
  | "SNOW"
  | "STORM"
  | "UNKNOWN";

export type HumidityComfortTier = "DRY" | "COMFORT" | "HUMID" | "UNAVAILABLE";
export type UvTier = "LOW" | "MODERATE" | "HIGH" | "VERY_HIGH" | "UNAVAILABLE";
export type WindTier = "CALM" | "BREEZY" | "WINDY" | "STRONG" | "UNAVAILABLE";

export interface HourlyForecastPoint {
  timeSec: number;
  offsetHours: number;
  tempC: number | null;
  precipProbPct: number | null;
  weatherCode: number | null;
  condition: WeatherConditionKind;
  pressureHpa: number | null;
}

export interface EverydayWeatherSnapshot {
  tempC: number | null;
  feelsLikeC: number | null;
  weatherCode: number | null;
  condition: WeatherConditionKind;
  precipProbNowPct: number | null;
  precipProbMax12hPct: number | null;
  firstRainHourSec: number | null;
  umbrellaNeeded: boolean;
  humidityPct: number | null;
  humidityTier: HumidityComfortTier;
  isDryAir: boolean;
  uvIndex: number | null;
  uvTier: UvTier;
  windSpeedKmh: number | null;
  windTier: WindTier;
  todayMaxC: number | null;
  todayMinC: number | null;
  utcOffsetSeconds: number;
  hourly12h: HourlyForecastPoint[];
}

export interface AirQualitySnapshot {
  usAqi: number | null;
  pm25: number | null;
  tier: AqiTier;
  verdict: AirQualityVerdict;
  tierLabel: string;
  cue: string;
}

export type FocusPresetMinutes = 25 | 50 | 90;
export type FocusSessionMode = "focus" | "break";
export type FocusTimerStatus = "idle" | "running" | "paused" | "completed";

export interface FocusTimerState {
  presetMinutes: FocusPresetMinutes;
  sessionMode: FocusSessionMode;
  status: FocusTimerStatus;
  /** Wall-clock epoch ms when the current running span started. */
  startedAt: number | null;
  /** Duration of the current running span in ms (survives WebView suspension). */
  durationMs: number;
  /** Remaining ms frozen at pause time. */
  remainingAtPauseMs: number | null;
  /** True only when paused automatically because G2 isWearing became false. */
  pausedByRemove?: boolean;
  /** Local date key YYYY-MM-DD of the most recent completed focus block. */
  lastCompletedDate: string | null;
  /** Number of focus sessions completed on lastCompletedDate. */
  completedCountToday: number;
  /** Cumulative focus minutes completed on lastCompletedDate. */
  completedFocusMinutesToday: number;
}

export type CheckInItemKey = "morningDaylight" | "caffeineCutoff" | "focusBlock";

export interface DailyCheckInEntry {
  morningDaylight: boolean;
  caffeineCutoff: boolean;
  focusBlock: boolean;
  waterCups: number;
  caffeineCups: number;
  caffeineAfterCutoffCups: number;
  breatheCountToday?: number;
}

export interface DailyCheckInStore {
  days: Record<string, DailyCheckInEntry>;
  streak: number;
}

export interface ImuSample {
  x: number;
  y: number;
  z: number;
}

export type PostureCuePhase = "monitoring" | "resting";

export interface PostureCueState {
  phase: PostureCuePhase;
  downwardSinceMs: number | null;
  uprightSinceMs: number | null;
  restStartedAtMs: number | null;
  restDurationMs: number;
  cooldownUntilMs: number;
  triggeredCount: number;
}

export type Breathe60Phase = "inhale" | "hold" | "exhale";
export type Breathe60Status = "inactive" | "running" | "paused" | "completed";

export interface Breathe60State {
  status: Breathe60Status;
  totalDurationMs: number;
  startedAtMs: number | null;
  elapsedBeforeRunMs: number;
}

export interface Breathe60Snapshot {
  status: Breathe60Status;
  phase: Breathe60Phase;
  /** 0..1 expansion factor for optical concentric rings. */
  ringFactor01: number;
  /** Remaining whole seconds in the current 4s/4s/6s phase. */
  phaseSecondsLeft: number;
  /** Remaining total ms in the 60s breathing session. */
  totalRemainingMs: number;
  /** Overall 0..1 progress across 60s. */
  totalProgress01: number;
  /** Current breath cycle (1..4). */
  cycleNumber: number;
  totalCycles: number;
}
