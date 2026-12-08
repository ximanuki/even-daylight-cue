import type { AqiTier, CircadianPhaseId, LanguageCode, PressureStatus } from "./types";

export const SUPPORTED_LANGUAGES: readonly LanguageCode[] = [
  "en",
  "ja",
  "zh",
  "ko",
  "de",
  "fr",
  "es",
  "it",
] as const;

export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: "English",
  ja: "日本語",
  zh: "中文",
  ko: "한국어",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  it: "Italiano",
};

export interface I18nStrings {
  appTitle: string;
  appSubtitle: string;
  bridgeConnecting: string;
  bridgeConnected: string;
  bridgePreview: string;
  btnCardView: string;
  btnExpandedView: string;
  hudMirrorLabel: string;
  hudModeExpanded: (page1Based: number) => string;
  hudModeCard: string;
  hudModeBreathe: string;
  hudModeEyeRest: string;
  controlsLabel: string;
  btnPrev: string;
  btnTap: string;
  btnHoldR: string;
  btnHoldL: string;
  btnDoubleExit: string;
  btnDoubleBack: string;
  btnNext: string;
  labelLocation: string;
  labelLanguage: string;
  btnUseGps: string;
  btnRefresh: string;
  sourcePreset: string;
  sourceGps: string;
  sourceBridgeGps: string;
  syncRefreshing: string;
  syncJustNow: string;
  syncMinsAgo: (m: number) => string;
  syncOfflineCached: (m: number) => string;
  syncOfflineEmpty: string;
  syncWaiting: string;
  tabCircadian: string;
  tabPressureAir: string;
  tabFocus: string;
  cardCircadianTitle: string;
  cardPressureTitle: string;
  cardFocusTitle: string;
  metricMorningLight: string;
  metricDeepWork: string;
  metricCaffeine: string;
  metricSunset: string;
  metricNextSunrise: string;
  caffeineAnchorLabel: string;
  caffeineOptSunset3: string;
  caffeineOptSunset2: string;
  caffeineOptSunset4: string;
  caffeineOptBed22: string;
  caffeineOptBed23: string;
  caffeineOptBed24: string;
  labelSurfacePressure: string;
  labelUsAqi: string;
  disclaimerInline: string;
  btnStartFocus: (min: number) => string;
  btnPauseFocus: string;
  btnResumeFocus: string;
  btnReset: string;
  dailyRhythmHeader: string;
  todayCount: (done: number, full: boolean) => string;
  streakBadge: (days: number) => string;
  chkDaylightFull: string;
  chkCaffeineFull: string;
  chkFocusFull: string;
  hardwareSectionTitle: string;
  toggleAutoPauseLabel: string;
  toggleAutoPauseHint: string;
  toggleImuLabel: string;
  toggleImuHint: string;
  btnPreviewEyeRest: string;
  attributionHtml: string;
  disclaimerFooterHtml: string;
  logSummary: string;

  // G2 HUD strings (STRICTLY ZERO EMOJIS, crisp for 576x288)
  hudHeaderP1: string;
  hudHeaderP2: string;
  hudHeaderP3: string;
  hudHeaderCard: string;
  hudHeaderBreathe: string;
  hudHeaderEyeRest: string;
  hudFooterP1P2: string;
  hudFooterP3: string;
  hudFooterCard: string;
  hudFooterBreathe: string;
  hudFooterEyeRest: string;
  hudPhase: Record<CircadianPhaseId, string>;
  hudPhasePreDawn: string;
  hudPhasePostSunset: string;
  hudCloudLabel: string;
  hudOutLight: (min: number) => string;
  hudPeakShort: string;
  hudRiseShort: string;
  hudSetShort: string;
  hudCafShort: string;
  hudCafPast: string;
  hudCafIn: (dur: string) => string;
  hudPressureStatus: Record<PressureStatus, string>;
  hudPressureCue: Record<PressureStatus, string>;
  hudAqiTier: Record<AqiTier, string>;
  hudAqiCue: Record<AqiTier, string>;
  hudInfoOnlyShort: string;
  hudDoneToday: (n: number) => string;
  hudWearingOff: string;
  hudImuActive: string;
  hudChkDaylight: string;
  hudChkCaffeine: string;
  hudChkFocus: string;
  hudBreatheInhale: string;
  hudBreatheHold: string;
  hudBreatheExhale: string;
  hudBreatheSub: string;
  hudEyeRestHeadline: string;
  hudEyeRestSub: string;
  hudEyeRestSec: (sec: number) => string;

  // G2 Contextual Menu labels (MUST be <= 32 UTF-8 bytes in EVERY language!)
  menuSummaryCard: string;
  menuBackExpanded: string;
  menuRefresh: string;
  menuStartFocus: string;
  menuPauseFocus: string;
  menuNextPreset: string;
  menuResetTimer: string;
  menuBreathe: string;
  menuDaylight: string;
  menuCaffeine: string;
  menuFocusDone: string;
  menuGoFocus: string;

  // Official Glasses Widget localized localStorage keys
  widgetTitle: string;
  widgetLblCloud: string;
  widgetLblBaro: string;
  widgetLblRise: string;
  widgetLblSet: string;
  widgetFoot: string;
}

const EN: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Circadian light, barometric & air guard, ultradian focus",
  bridgeConnecting: "Bridge: connecting...",
  bridgeConnected: "Bridge: CONNECTED (Even G2)",
  bridgePreview: "Bridge: Browser Preview",
  btnCardView: "Card View",
  btnExpandedView: "Expanded View",
  hudMirrorLabel: "EVEN G2 OPTICAL HUD MIRROR (576x288)",
  hudModeExpanded: (p) => `Expanded · Page ${p}/3`,
  hudModeCard: "Summary Card Sub-View",
  hudModeBreathe: "Hold-to-Breathe Overlay",
  hudModeEyeRest: "20-20-20 Eye-Rest Overlay",
  controlsLabel: "R1 / Temple:",
  btnPrev: "Prev",
  btnTap: "Tap",
  btnHoldR: "R-Hold",
  btnHoldL: "L-Hold Breathe",
  btnDoubleExit: "2x Exit",
  btnDoubleBack: "2x Back",
  btnNext: "Next",
  labelLocation: "LOCATION",
  labelLanguage: "LANGUAGE",
  btnUseGps: "Use GPS",
  btnRefresh: "Refresh",
  sourcePreset: "Preset",
  sourceGps: "Device GPS",
  sourceBridgeGps: "Even App GPS",
  syncRefreshing: "Refreshing Open-Meteo...",
  syncJustNow: "Updated just now",
  syncMinsAgo: (m) => `Updated ${m}m ago`,
  syncOfflineCached: (m) => `Offline · Cached ${m}m ago`,
  syncOfflineEmpty: "Offline · No cached data",
  syncWaiting: "Waiting for data...",
  tabCircadian: "1. Circadian",
  tabPressureAir: "2. Pressure & Air",
  tabFocus: "3. Focus & Rhythm",
  cardCircadianTitle: "1. Circadian Cue",
  cardPressureTitle: "2. Pressure & Air Guard",
  cardFocusTitle: "3. Focus & Daily Check-In",
  metricMorningLight: "Morning Light",
  metricDeepWork: "Deep Work Peak",
  metricCaffeine: "Caffeine Cutoff",
  metricSunset: "Sunset",
  metricNextSunrise: "Next Sunrise",
  caffeineAnchorLabel: "Caffeine Anchor",
  caffeineOptSunset3: "3h before sunset (default)",
  caffeineOptSunset2: "2h before sunset",
  caffeineOptSunset4: "4h before sunset",
  caffeineOptBed22: "Bedtime 22:00 (cutoff 13:00)",
  caffeineOptBed23: "Bedtime 23:00 (cutoff 14:00)",
  caffeineOptBed24: "Bedtime 00:00 (cutoff 15:00)",
  labelSurfacePressure: "SURFACE PRESSURE",
  labelUsAqi: "US AQI & PM2.5",
  disclaimerInline: "Informational wellness cue only - not medical advice or diagnosis.",
  btnStartFocus: (m) => `Start ${m}m Focus`,
  btnPauseFocus: "Pause Focus",
  btnResumeFocus: "Resume Focus",
  btnReset: "Reset",
  dailyRhythmHeader: "DAILY RHYTHM CHECK-IN",
  todayCount: (d, full) => `${d}/3 today${full ? " · FULL" : ""}`,
  streakBadge: (d) => `Streak: ${d}d`,
  chkDaylightFull: "Morning Daylight",
  chkCaffeineFull: "Caffeine Cutoff Respected",
  chkFocusFull: "Focus Block Completed",
  hardwareSectionTitle: "G2 HARDWARE & OPT-IN SENSORS",
  toggleAutoPauseLabel: "Auto-pause when glasses removed",
  toggleAutoPauseHint: "Uses G2 isWearing status to pause/resume active focus.",
  toggleImuLabel: "Opt-in 20-20-20 Eye-Rest IMU cue",
  toggleImuHint: "OFF by default. Uses low-rate 1Hz IMU only while focus runs.",
  btnPreviewEyeRest: "Preview 20-20-20 Cue",
  attributionHtml:
    '<strong>Data Attribution (CC BY 4.0):</strong> Weather, solar, and barometric data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; air quality data by Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Atmosphere Monitoring Service (CAMS)</a> under CC BY 4.0. Zero API keys required.',
  disclaimerFooterHtml:
    "<strong>Informational Disclaimer:</strong> Circadian windows, barometric pressure alerts, eye-rest reminders, and air-quality indicators are provided strictly for general informational and daily routine awareness. They do not constitute medical advice, diagnosis, or treatment.",
  logSummary: "Bridge & Sync Log",

  hudHeaderP1: "1/3 CIRCADIAN",
  hudHeaderP2: "2/3 PRESSURE & AIR",
  hudHeaderP3: "3/3 FOCUS & RHYTHM",
  hudHeaderCard: "DAYLIGHT CUE",
  hudHeaderBreathe: "BREATHE GUIDE",
  hudHeaderEyeRest: "20-20-20 EYE REST",
  hudFooterP1P2: "[Scroll] Pg [Tap] Sync [Hold] Card [2x] Exit",
  hudFooterP3: "[Tap] Focus [Hold] Preset [Scroll] Pg [2x] Exit",
  hudFooterCard: "[Tap/2x] Back [Hold] Focus [Scroll] Page",
  hudFooterBreathe: "[Release] Return to HUD",
  hudFooterEyeRest: "[Tap/2x] Dismiss  Look 6m away",
  hudPhase: {
    MORNING_LIGHT: "MORNING LIGHT",
    DEEP_WORK_PEAK: "DEEP WORK PEAK",
    CAFFEINE_CUTOFF: "CAFFEINE CUTOFF",
    SUNSET: "SUNSET APPROACH",
  },
  hudPhasePreDawn: "PRE-DAWN",
  hudPhasePostSunset: "WIND-DOWN",
  hudCloudLabel: "Cloud",
  hudOutLight: (m) => `Out ~${m}m`,
  hudPeakShort: "Peak",
  hudRiseShort: "Rise",
  hudSetShort: "Set",
  hudCafShort: "Caf",
  hudCafPast: "Past cutoff",
  hudCafIn: (d) => `in ${d}`,
  hudPressureStatus: {
    DROP_ALERT: "DROP ALERT",
    WATCH: "WATCH",
    STABLE: "STABLE",
    RISING: "RISING",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Sharp drop - hydrate & pace tasks",
    WATCH: "Moderate dip - hydrate & pace breaks",
    STABLE: "Pressure steady - normal pace",
    RISING: "Pressure rising - settling trend",
    UNAVAILABLE: "Pressure data unavailable",
  },
  hudAqiTier: {
    GOOD: "GOOD",
    MODERATE: "MOD",
    USG: "SENS",
    UNHEALTHY: "POOR",
    VERY_UNHEALTHY: "V.POOR",
    HAZARDOUS: "HAZARD",
    UNAVAILABLE: "N/A",
  },
  hudAqiCue: {
    GOOD: "Clean air for outdoor breaks",
    MODERATE: "Acceptable outdoor air",
    USG: "Elevated haze - keep breaks brief",
    UNHEALTHY: "Poor air - prefer indoor breaks",
    VERY_UNHEALTHY: "Very poor air - stay indoors",
    HAZARDOUS: "Hazardous air - stay indoors",
    UNAVAILABLE: "Air quality syncing",
  },
  hudInfoOnlyShort: "Info cue only - not medical advice",
  hudDoneToday: (n) => `Done: ${n}`,
  hudWearingOff: "OFF-HEAD PAUSE",
  hudImuActive: "IMU 20-20-20 ON",
  hudChkDaylight: "Daylight",
  hudChkCaffeine: "Caf Cutoff",
  hudChkFocus: "Focus Block",
  hudBreatheInhale: "INHALE SLOWLY",
  hudBreatheHold: "HOLD GENTLY",
  hudBreatheExhale: "EXHALE CALMLY",
  hudBreatheSub: "4s in - 2s hold - 6s out",
  hudEyeRestHeadline: "LOOK 6M AWAY",
  hudEyeRestSub: "Relax eyes & lift posture",
  hudEyeRestSec: (s) => `${s}s left`,

  menuSummaryCard: "Summary Card",
  menuBackExpanded: "Back to Expanded",
  menuRefresh: "Refresh Now",
  menuStartFocus: "Start Focus",
  menuPauseFocus: "Pause Focus",
  menuNextPreset: "Next Preset",
  menuResetTimer: "Reset Timer",
  menuBreathe: "Breathe Guide",
  menuDaylight: "Toggle Daylight",
  menuCaffeine: "Toggle Caffeine",
  menuFocusDone: "Toggle Focus",
  menuGoFocus: "Go to Focus",

  widgetTitle: "DAYLIGHT",
  widgetLblCloud: "Cloud",
  widgetLblBaro: "Baro",
  widgetLblRise: "Rise",
  widgetLblSet: "Set",
  widgetFoot: "Open-Meteo",
};

const JA: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "体内時計の光・気圧と空気ガード・集中タイマー",
  bridgeConnecting: "接続確認中...",
  bridgeConnected: "G2 接続済み (Even G2)",
  bridgePreview: "ブラウザプレビュー",
  btnCardView: "カード表示",
  btnExpandedView: "3ページ表示",
  hudMirrorLabel: "EVEN G2 光学HUDミラー (576x288)",
  hudModeExpanded: (p) => `通常表示 · ページ ${p}/3`,
  hudModeCard: "サマリーカード表示",
  hudModeBreathe: "深呼吸ガイド表示中",
  hudModeEyeRest: "20-20-20 目の休息キュー",
  controlsLabel: "R1 / テンプル:",
  btnPrev: "前へ",
  btnTap: "タップ",
  btnHoldR: "右長押し",
  btnHoldL: "左長押し(呼吸)",
  btnDoubleExit: "2回タップ終了",
  btnDoubleBack: "2回タップ戻る",
  btnNext: "次へ",
  labelLocation: "エリア",
  labelLanguage: "言語",
  btnUseGps: "現在地GPS",
  btnRefresh: "更新",
  sourcePreset: "都市",
  sourceGps: "端末GPS",
  sourceBridgeGps: "EvenアプリGPS",
  syncRefreshing: "Open-Meteo 取得中...",
  syncJustNow: "たった今更新",
  syncMinsAgo: (m) => `${m}分前に更新`,
  syncOfflineCached: (m) => `オフライン · ${m}分前のキャッシュ`,
  syncOfflineEmpty: "オフライン · キャッシュなし",
  syncWaiting: "データ待機中...",
  tabCircadian: "1. 光・体内時計",
  tabPressureAir: "2. 気圧・空気",
  tabFocus: "3. 集中・記録",
  cardCircadianTitle: "1. 光とサーカディアン指標",
  cardPressureTitle: "2. 気圧変化・空気質ガード",
  cardFocusTitle: "3. 集中タイマー・日次チェック",
  metricMorningLight: "朝の屋外光目安",
  metricDeepWork: "深い集中ピーク",
  metricCaffeine: "カフェイン締切",
  metricSunset: "日の入り",
  metricNextSunrise: "次の日の出",
  caffeineAnchorLabel: "カフェイン基準",
  caffeineOptSunset3: "日没3時間前 (標準)",
  caffeineOptSunset2: "日没2時間前",
  caffeineOptSunset4: "日没4時間前",
  caffeineOptBed22: "就寝22:00 (締切13:00)",
  caffeineOptBed23: "就寝23:00 (締切14:00)",
  caffeineOptBed24: "就寝00:00 (締切15:00)",
  labelSurfacePressure: "現地気圧",
  labelUsAqi: "US AQI / PM2.5",
  disclaimerInline: "一般的な日常目安です。医療助言・診断ではありません。",
  btnStartFocus: (m) => `${m}分 集中を開始`,
  btnPauseFocus: "一時停止",
  btnResumeFocus: "再開する",
  btnReset: "リセット",
  dailyRhythmHeader: "今日のリズムチェック",
  todayCount: (d, full) => `本日 ${d}/3${full ? " · 達成" : ""}`,
  streakBadge: (d) => `連続 ${d}日`,
  chkDaylightFull: "朝の光を浴びた",
  chkCaffeineFull: "カフェイン締切を守った",
  chkFocusFull: "集中ブロックを完了",
  hardwareSectionTitle: "G2 ハードウェア連携・任意センサー",
  toggleAutoPauseLabel: "外したら自動で一時停止 (isWearing)",
  toggleAutoPauseHint: "G2を外すと集中を一時停止し、再装着で自動再開します。",
  toggleImuLabel: "20-20-20 目の休息IMU通知 (任意)",
  toggleImuHint: "既定OFF。集中稼働中のみ低負荷1Hz IMUで下向き姿勢を検知。",
  btnPreviewEyeRest: "20-20-20 プレビュー",
  attributionHtml:
    '<strong>データ出典 (CC BY 4.0):</strong> 気象・日出没・気圧は <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>、大気質は Open-Meteo および <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Atmosphere Monitoring Service (CAMS)</a>（CC BY 4.0）を利用。APIキー不要。',
  disclaimerFooterHtml:
    "<strong>免責事項（情報提供のみ）:</strong> 体内時計・気圧変化・大気質・目の休息キューは日常リズムの参考情報であり、医療行為・診断・治療を目的としたものではありません。",
  logSummary: "ブリッジ・同期ログ",

  hudHeaderP1: "1/3 光・体内時計",
  hudHeaderP2: "2/3 気圧・空気質",
  hudHeaderP3: "3/3 集中・リズム",
  hudHeaderCard: "デイライトキュー",
  hudHeaderBreathe: "呼吸リセット",
  hudHeaderEyeRest: "20-20-20 目の休息",
  hudFooterP1P2: "[上下] 切替 [押] 更新 [長押] カード [2x] 終了",
  hudFooterP3: "[押] 開始/停止 [長押] 時間 [上下] 頁 [2x] 終了",
  hudFooterCard: "[押/2x] 戻る [長押] 集中 [上下] ページ",
  hudFooterBreathe: "[離す] 元の画面へ戻る",
  hudFooterEyeRest: "[押/2x] 閉じる · 6m先を見る",
  hudPhase: {
    MORNING_LIGHT: "朝の光タイム",
    DEEP_WORK_PEAK: "集中ピーク",
    CAFFEINE_CUTOFF: "カフェイン締切前",
    SUNSET: "日没アプローチ",
  },
  hudPhasePreDawn: "夜明け前",
  hudPhasePostSunset: "夜間リラックス",
  hudCloudLabel: "雲量",
  hudOutLight: (m) => `屋外目安 ~${m}分`,
  hudPeakShort: "ピーク",
  hudRiseShort: "日出",
  hudSetShort: "日没",
  hudCafShort: "カフェイン",
  hudCafPast: "締切経過",
  hudCafIn: (d) => `あと ${d}`,
  hudPressureStatus: {
    DROP_ALERT: "急降下注意",
    WATCH: "低下傾向",
    STABLE: "安定",
    RISING: "上昇傾向",
    UNAVAILABLE: "取得なし",
  },
  hudPressureCue: {
    DROP_ALERT: "気圧急低下 - 水分補給と休憩を",
    WATCH: "緩やかな低下 - ペース配分を意識",
    STABLE: "気圧安定 - 通常ペースでOK",
    RISING: "気圧上昇中 - 落ち着いた推移",
    UNAVAILABLE: "気圧データを取得できません",
  },
  hudAqiTier: {
    GOOD: "良好",
    MODERATE: "普通",
    USG: "注意",
    UNHEALTHY: "不良",
    VERY_UNHEALTHY: "悪化",
    HAZARDOUS: "警戒",
    UNAVAILABLE: "N/A",
  },
  hudAqiCue: {
    GOOD: "屋外での光浴に好適",
    MODERATE: "通常の屋外休憩は問題なし",
    USG: "長時間の激しい屋外活動は控えめに",
    UNHEALTHY: "窓際や室内での休憩推奨",
    VERY_UNHEALTHY: "室内環境を優先してください",
    HAZARDOUS: "屋外を避け室内でお過ごしください",
    UNAVAILABLE: "大気質を同期中",
  },
  hudInfoOnlyShort: "参考目安のみ・医療助言ではありません",
  hudDoneToday: (n) => `本日完了: ${n}回`,
  hudWearingOff: "外れ検知で停止中",
  hudImuActive: "IMU 20-20-20 稼働",
  hudChkDaylight: "朝の光",
  hudChkCaffeine: "カフェイン",
  hudChkFocus: "集中完了",
  hudBreatheInhale: "ゆっくり吸う",
  hudBreatheHold: "軽く止める",
  hudBreatheExhale: "長く吐き出す",
  hudBreatheSub: "4秒吸う · 2秒止める · 6秒吐く",
  hudEyeRestHeadline: "6m先を見て20秒休息",
  hudEyeRestSub: "顔を上げて目と首をほぐす",
  hudEyeRestSec: (s) => `残り ${s}秒`,

  // Strictly <= 32 UTF-8 bytes (each CJK char = 3 bytes -> max 10 chars)
  menuSummaryCard: "カード表示",
  menuBackExpanded: "通常表示に戻る",
  menuRefresh: "今すぐ更新",
  menuStartFocus: "集中を開始",
  menuPauseFocus: "集中を一時停止",
  menuNextPreset: "時間プリセット",
  menuResetTimer: "タイマー初期化",
  menuBreathe: "呼吸ガイド",
  menuDaylight: "朝の光チェック",
  menuCaffeine: "カフェイン締切",
  menuFocusDone: "集中完了マーク",
  menuGoFocus: "集中ページへ",

  widgetTitle: "光・気圧",
  widgetLblCloud: "雲量",
  widgetLblBaro: "気圧",
  widgetLblRise: "日出",
  widgetLblSet: "日没",
  widgetFoot: "Open-Meteo",
};

const ZH: I18nStrings = {
  ...EN,
  appSubtitle: "昼夜节律采光、气压空气提醒与专注计时",
  bridgeConnecting: "桥接: 连接中...",
  bridgeConnected: "桥接: 已连接 (Even G2)",
  bridgePreview: "桥接: 浏览器预览",
  btnCardView: "卡片视图",
  btnExpandedView: "三页视图",
  btnPrev: "上页",
  btnTap: "轻点",
  btnHoldR: "右长按",
  btnHoldL: "左长按呼吸",
  btnDoubleExit: "双击退出",
  btnDoubleBack: "双击返回",
  btnNext: "下页",
  labelLocation: "位置",
  labelLanguage: "语言",
  btnUseGps: "定位GPS",
  btnRefresh: "刷新",
  tabCircadian: "1. 节律采光",
  tabPressureAir: "2. 气压空气",
  tabFocus: "3. 专注打卡",
  cardCircadianTitle: "1. 昼夜节律采光",
  cardPressureTitle: "2. 气压与空气提示",
  cardFocusTitle: "3. 专注计时与每日打卡",
  metricMorningLight: "晨间户外光",
  metricDeepWork: "高效专注峰",
  metricCaffeine: "咖啡因截止",
  metricSunset: "日落",
  metricNextSunrise: "下次日出",
  disclaimerInline: "仅供参考提示，不构成医疗建议或诊断。",
  btnStartFocus: (m) => `开始 ${m}分钟 专注`,
  btnPauseFocus: "暂停专注",
  btnResumeFocus: "继续专注",
  btnReset: "重置",
  dailyRhythmHeader: "今日节律打卡",
  todayCount: (d, full) => `今日 ${d}/3${full ? " · 完成" : ""}`,
  streakBadge: (d) => `连续 ${d}天`,
  chkDaylightFull: "晨间户外光",
  chkCaffeineFull: "遵守咖啡因截止",
  chkFocusFull: "完成专注区块",
  hardwareSectionTitle: "G2 硬件与可选传感器",
  toggleAutoPauseLabel: "摘镜自动暂停 (isWearing)",
  toggleAutoPauseHint: "摘下 G2 时自动暂停专注，戴回后继续。",
  toggleImuLabel: "可选 20-20-20 护眼IMU提示",
  toggleImuHint: "默认关闭，仅在专注运行时启用 1Hz IMU。",
  btnPreviewEyeRest: "预览护眼提示",
  attributionHtml:
    '<strong>数据署名 (CC BY 4.0):</strong> 气象与气压数据来自 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>；空气质量来自 Open-Meteo 及 <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a>（CC BY 4.0）。无需 API 密钥。',
  disclaimerFooterHtml:
    "<strong>免责声明:</strong> 采光、气压、空气质量及护眼提示仅供日常节律参考，不构成医疗建议或诊断。",

  hudHeaderP1: "1/3 节律采光",
  hudHeaderP2: "2/3 气压空气",
  hudHeaderP3: "3/3 专注打卡",
  hudHeaderCard: "日光节律",
  hudHeaderBreathe: "呼吸放松",
  hudHeaderEyeRest: "20-20-20 护眼",
  hudFooterP1P2: "[滚] 切页 [点] 刷新 [长按] 卡片 [2x] 退出",
  hudFooterP3: "[点] 启停 [长按] 时长 [滚] 切页 [2x] 退出",
  hudFooterCard: "[点/2x] 返回 [长按] 专注 [滚] 切页",
  hudFooterBreathe: "[松开] 返回主屏",
  hudFooterEyeRest: "[点/2x] 关闭 · 远眺6米",
  hudPhase: {
    MORNING_LIGHT: "晨光窗口",
    DEEP_WORK_PEAK: "深度专注峰",
    CAFFEINE_CUTOFF: "咖啡因截止前",
    SUNSET: "日落临近",
  },
  hudPhasePreDawn: "黎明前",
  hudPhasePostSunset: "夜间放松",
  hudCloudLabel: "云量",
  hudOutLight: (m) => `户外 ~${m}分`,
  hudPeakShort: "峰值",
  hudRiseShort: "日出",
  hudSetShort: "日落",
  hudCafShort: "咖啡",
  hudCafPast: "已过截止",
  hudCafIn: (d) => `剩 ${d}`,
  hudPressureStatus: {
    DROP_ALERT: "骤降提醒",
    WATCH: "气压走低",
    STABLE: "稳定",
    RISING: "回升",
    UNAVAILABLE: "无数据",
  },
  hudPressureCue: {
    DROP_ALERT: "气压骤降 - 补水并放缓节奏",
    WATCH: "气压缓降 - 注意补水休息",
    STABLE: "气压平稳 - 正常安排",
    RISING: "气压回升 - 趋于稳定",
    UNAVAILABLE: "暂无气压数据",
  },
  hudAqiTier: {
    GOOD: "优",
    MODERATE: "良",
    USG: "轻度",
    UNHEALTHY: "中度",
    VERY_UNHEALTHY: "重度",
    HAZARDOUS: "严重",
    UNAVAILABLE: "N/A",
  },
  hudInfoOnlyShort: "仅作日常参考，非医疗建议",
  hudDoneToday: (n) => `今日完成: ${n}`,
  hudWearingOff: "摘镜暂停中",
  hudImuActive: "IMU 护眼开启",
  hudChkDaylight: "晨光",
  hudChkCaffeine: "咖啡截止",
  hudChkFocus: "专注完成",
  hudBreatheInhale: "缓慢吸气",
  hudBreatheHold: "轻屏呼吸",
  hudBreatheExhale: "缓缓呼气",
  hudBreatheSub: "吸4秒 · 停2秒 · 呼6秒",
  hudEyeRestHeadline: "远眺6米休息20秒",
  hudEyeRestSub: "抬头放松双眼与肩颈",
  hudEyeRestSec: (s) => `剩余 ${s}秒`,

  menuSummaryCard: "摘要卡片",
  menuBackExpanded: "返回完整页",
  menuRefresh: "立即刷新",
  menuStartFocus: "开始专注",
  menuPauseFocus: "暂停专注",
  menuNextPreset: "切换时长",
  menuResetTimer: "重置计时",
  menuBreathe: "呼吸引导",
  menuDaylight: "晨光打卡",
  menuCaffeine: "咖啡因打卡",
  menuFocusDone: "专注打卡",
  menuGoFocus: "前往专注页",

  widgetTitle: "日光节律",
  widgetLblCloud: "云量",
  widgetLblBaro: "气压",
  widgetLblRise: "日出",
  widgetLblSet: "日落",
  widgetFoot: "Open-Meteo",
};

const KO: I18nStrings = {
  ...EN,
  appSubtitle: "생체리듬 햇빛, 기압·공기 가드, 집중 타이머",
  bridgeConnecting: "브리지: 연결 중...",
  bridgeConnected: "브리지: 연결됨 (Even G2)",
  bridgePreview: "브리지: 브라우저 미리보기",
  btnCardView: "카드 보기",
  btnExpandedView: "3페이지 보기",
  btnPrev: "이전",
  btnTap: "탭",
  btnHoldR: "우 길게",
  btnHoldL: "좌 길게(호흡)",
  btnDoubleExit: "2x 종료",
  btnDoubleBack: "2x 뒤로",
  btnNext: "다음",
  labelLocation: "위치",
  labelLanguage: "언어",
  btnUseGps: "GPS 사용",
  btnRefresh: "새로고침",
  tabCircadian: "1. 햇빛 리듬",
  tabPressureAir: "2. 기압·공기",
  tabFocus: "3. 집중·체크",
  cardCircadianTitle: "1. 생체리듬 햇빛 큐",
  cardPressureTitle: "2. 기압 및 공기질 가드",
  cardFocusTitle: "3. 집중 타이머 및 일일 체크",
  metricMorningLight: "아침 햇빛 권장",
  metricDeepWork: "집중 피크",
  metricCaffeine: "카페인 마감",
  metricSunset: "일몰",
  metricNextSunrise: "다음 일출",
  disclaimerInline: "일반 참고 정보이며 의학적 조언이나 진단이 아닙니다.",
  btnStartFocus: (m) => `${m}분 집중 시작`,
  btnPauseFocus: "일시정지",
  btnResumeFocus: "재개",
  btnReset: "초기화",
  dailyRhythmHeader: "오늘의 리듬 체크인",
  todayCount: (d, full) => `오늘 ${d}/3${full ? " · 완료" : ""}`,
  streakBadge: (d) => `연속 ${d}일`,
  chkDaylightFull: "아침 햇빛 쬐기",
  chkCaffeineFull: "카페인 마감 지키기",
  chkFocusFull: "집중 블록 완료",
  hardwareSectionTitle: "G2 하드웨어 및 선택 센서",
  toggleAutoPauseLabel: "벗으면 자동 일시정지 (isWearing)",
  toggleAutoPauseHint: "G2를 벗으면 집중을 멈추고 다시 쓰면 재개합니다.",
  toggleImuLabel: "선택형 20-20-20 눈 휴식 IMU 알림",
  toggleImuHint: "기본 꺼짐. 집중 중에만 1Hz IMU를 사용합니다.",
  btnPreviewEyeRest: "눈 휴식 미리보기",
  attributionHtml:
    '<strong>데이터 출처 (CC BY 4.0):</strong> 날씨·기압은 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>, 대기질은 Open-Meteo 및 <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). API 키 불필요.',
  disclaimerFooterHtml:
    "<strong>정보 안내:</strong> 생체리듬, 기압, 대기질 및 눈 휴식 큐는 일상 참고용이며 의학적 조언이나 진단이 아닙니다.",

  hudHeaderP1: "1/3 햇빛 리듬",
  hudHeaderP2: "2/3 기압·공기",
  hudHeaderP3: "3/3 집중·체크",
  hudHeaderCard: "데이라이트 큐",
  hudHeaderBreathe: "호흡 가이드",
  hudHeaderEyeRest: "20-20-20 눈 휴식",
  hudFooterP1P2: "[스크롤] 면 [탭] 갱신 [홀드] 카드 [2x] 종료",
  hudFooterP3: "[탭] 집중 [홀드] 시간 [스크롤] 면 [2x] 종료",
  hudFooterCard: "[탭/2x] 복귀 [홀드] 집중 [스크롤] 면",
  hudFooterBreathe: "[떼기] 화면 복귀",
  hudFooterEyeRest: "[탭/2x] 닫기 · 6m 먼 곳 보기",
  hudPhase: {
    MORNING_LIGHT: "아침 햇빛 시간",
    DEEP_WORK_PEAK: "집중 피크",
    CAFFEINE_CUTOFF: "카페인 마감 전",
    SUNSET: "일몰 접근",
  },
  hudPhasePreDawn: "일출 전",
  hudPhasePostSunset: "저녁 휴식",
  hudCloudLabel: "구름",
  hudOutLight: (m) => `야외 ~${m}분`,
  hudPeakShort: "피크",
  hudRiseShort: "일출",
  hudSetShort: "일몰",
  hudCafShort: "카페인",
  hudCafPast: "마감 경과",
  hudCafIn: (d) => `${d} 후`,
  hudPressureStatus: {
    DROP_ALERT: "급강하 주의",
    WATCH: "하락 주의",
    STABLE: "안정",
    RISING: "상승",
    UNAVAILABLE: "없음",
  },
  hudPressureCue: {
    DROP_ALERT: "기압 급하락 - 수분 섭취와 휴식",
    WATCH: "기압 하락세 - 페이스 조절",
    STABLE: "기압 안정 - 평소 페이스 유지",
    RISING: "기압 상승세 - 안정화 추세",
    UNAVAILABLE: "기압 데이터 없음",
  },
  hudAqiTier: {
    GOOD: "좋음",
    MODERATE: "보통",
    USG: "민감",
    UNHEALTHY: "나쁨",
    VERY_UNHEALTHY: "매우나쁨",
    HAZARDOUS: "위험",
    UNAVAILABLE: "N/A",
  },
  hudInfoOnlyShort: "참고 정보 전용 - 의학 조언 아님",
  hudDoneToday: (n) => `오늘 완료: ${n}`,
  hudWearingOff: "미착용 일시정지",
  hudImuActive: "IMU 휴식 켜짐",
  hudChkDaylight: "아침 햇빛",
  hudChkCaffeine: "카페인",
  hudChkFocus: "집중 완료",
  hudBreatheInhale: "천천히 들이마시기",
  hudBreatheHold: "잠시 멈춤",
  hudBreatheExhale: "길게 내쉬기",
  hudBreatheSub: "4초 들숨 · 2초 멈춤 · 6초 날숨",
  hudEyeRestHeadline: "6m 먼 곳 20초 보기",
  hudEyeRestSub: "고개를 들고 눈의 피로를 푸세요",
  hudEyeRestSec: (s) => `${s}초 남음`,

  menuSummaryCard: "요약 카드",
  menuBackExpanded: "전체 화면으로",
  menuRefresh: "지금 새로고침",
  menuStartFocus: "집중 시작",
  menuPauseFocus: "집중 일시정지",
  menuNextPreset: "시간 프리셋",
  menuResetTimer: "타이머 초기화",
  menuBreathe: "호흡 가이드",
  menuDaylight: "아침햇빛 체크",
  menuCaffeine: "카페인 체크",
  menuFocusDone: "집중완료 체크",
  menuGoFocus: "집중 페이지",

  widgetTitle: "햇빛·기압",
  widgetLblCloud: "구름",
  widgetLblBaro: "기압",
  widgetLblRise: "일출",
  widgetLblSet: "일몰",
  widgetFoot: "Open-Meteo",
};

const DE: I18nStrings = {
  ...EN,
  appSubtitle: "Tageslicht, Luftdruck & Luftqualitaet, Fokus-Timer",
  bridgeConnected: "Bridge: VERBUNDEN (Even G2)",
  bridgePreview: "Bridge: Browser-Vorschau",
  btnCardView: "Kartenansicht",
  btnExpandedView: "3-Seiten-Ansicht",
  btnPrev: "Zurueck",
  btnTap: "Tippen",
  btnHoldR: "R-Halten",
  btnHoldL: "L-Atem",
  btnDoubleExit: "2x Beenden",
  btnDoubleBack: "2x Zurueck",
  btnNext: "Weiter",
  labelLocation: "ORT",
  labelLanguage: "SPRACHE",
  btnUseGps: "GPS nutzen",
  btnRefresh: "Aktualisieren",
  tabCircadian: "1. Tageslicht",
  tabPressureAir: "2. Druck & Luft",
  tabFocus: "3. Fokus & Check",
  cardCircadianTitle: "1. Zirkadianes Licht",
  cardPressureTitle: "2. Luftdruck & Luftqualitaet",
  cardFocusTitle: "3. Fokus & Tages-Check",
  metricMorningLight: "Morgenlicht",
  metricDeepWork: "Fokus-Hoch",
  metricCaffeine: "Koffein-Limit",
  metricSunset: "Sonnenuntergang",
  metricNextSunrise: "Naechster Aufgang",
  disclaimerInline: "Nur als Alltagshinweis - keine medizinische Beratung.",
  btnStartFocus: (m) => `${m}m Fokus starten`,
  btnPauseFocus: "Pause",
  btnResumeFocus: "Fortsetzen",
  btnReset: "Reset",
  streakBadge: (d) => `Serie: ${d}T`,
  chkDaylightFull: "Morgenlicht getankt",
  chkCaffeineFull: "Koffein-Limit eingehalten",
  chkFocusFull: "Fokusblock abgeschlossen",
  hardwareSectionTitle: "G2 HARDWARE & OPTIONALE SENSOREN",
  toggleAutoPauseLabel: "Auto-Pause beim Absetzen",
  toggleImuLabel: "Opt-in 20-20-20 Augenpause (IMU)",
  btnPreviewEyeRest: "20-20-20 Vorschau",
  attributionHtml:
    '<strong>Datenquelle (CC BY 4.0):</strong> Wetter & Luftdruck von <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; Luftqualitaet von Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Kein API-Key noetig.',
  disclaimerFooterHtml:
    "<strong>Hinweis:</strong> Licht-, Luftdruck-, Luftqualitaets- und Augenpausen-Signale dienen ausschliesslich der allgemeinen Orientierung und stellen keine medizinische Beratung dar.",

  hudHeaderP1: "1/3 TAGESLICHT",
  hudHeaderP2: "2/3 DRUCK & LUFT",
  hudHeaderP3: "3/3 FOKUS & TAKT",
  hudHeaderBreathe: "ATEM-GUIDE",
  hudHeaderEyeRest: "20-20-20 AUGENPAUSE",
  hudFooterP1P2: "[Scroll] S. [Tap] Sync [Hold] Karte [2x] Exit",
  hudFooterP3: "[Tap] Fokus [Hold] Zeit [Scroll] S. [2x] Exit",
  hudFooterCard: "[Tap/2x] Zurueck [Hold] Fokus [Scroll] S.",
  hudFooterBreathe: "[Loslassen] Zurueck",
  hudFooterEyeRest: "[Tap/2x] Weiter · 6m fernsehen",
  hudPhase: {
    MORNING_LIGHT: "MORGENLICHT",
    DEEP_WORK_PEAK: "FOKUS-HOCH",
    CAFFEINE_CUTOFF: "KOFFEIN-LIMIT",
    SUNSET: "ABENDLICHT",
  },
  hudPhasePreDawn: "VOR SONNENAUFGANG",
  hudPhasePostSunset: "RUHEPHASE",
  hudCloudLabel: "Wolken",
  hudOutLight: (m) => `Draussen ~${m}m`,
  hudRiseShort: "Aufg",
  hudSetShort: "Untg",
  hudCafShort: "Koff",
  hudCafPast: "Limit vorbei",
  hudPressureStatus: {
    DROP_ALERT: "DRUCKABFALL",
    WATCH: "SINKEND",
    STABLE: "STABIL",
    RISING: "STEIGEND",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Starker Abfall - Wasser & Pausen",
    WATCH: "Leichter Abfall - ruhig takten",
    STABLE: "Druck stabil - normaler Takt",
    RISING: "Druck steigt - ruhiger Trend",
    UNAVAILABLE: "Keine Druckdaten",
  },
  hudAqiTier: {
    GOOD: "GUT",
    MODERATE: "MAESSIG",
    USG: "SENS",
    UNHEALTHY: "SCHLECHT",
    VERY_UNHEALTHY: "SEHR SCHL",
    HAZARDOUS: "GEFAHR",
    UNAVAILABLE: "N/A",
  },
  hudInfoOnlyShort: "Nur Hinweis - kein Arzt-Rat",
  hudDoneToday: (n) => `Heute: ${n}`,
  hudWearingOff: "ABGESETZT PAUSE",
  hudChkDaylight: "Tageslicht",
  hudChkCaffeine: "Koffein",
  hudChkFocus: "Fokusblock",
  hudBreatheInhale: "LANGSAM EINATMEN",
  hudBreatheHold: "KURZ HALTEN",
  hudBreatheExhale: "RUHIG AUSATMEN",
  hudBreatheSub: "4s ein - 2s halten - 6s aus",
  hudEyeRestHeadline: "6M WEIT BLICKEN",
  hudEyeRestSub: "Augen entspannen & Kopf heben",
  hudEyeRestSec: (s) => `Noch ${s}s`,

  menuSummaryCard: "Kurz-Karte",
  menuBackExpanded: "Zurueck",
  menuRefresh: "Aktualisieren",
  menuStartFocus: "Fokus Start",
  menuPauseFocus: "Fokus Pause",
  menuNextPreset: "Naechste Zeit",
  menuResetTimer: "Timer Reset",
  menuBreathe: "Atem-Guide",
  menuDaylight: "Tageslicht",
  menuCaffeine: "Koffein-Limit",
  menuFocusDone: "Fokusblock",
  menuGoFocus: "Zum Fokus",

  widgetTitle: "LICHT",
  widgetLblCloud: "Wolken",
  widgetLblBaro: "Druck",
  widgetLblRise: "Aufg",
  widgetLblSet: "Untg",
  widgetFoot: "Open-Meteo",
};

const FR: I18nStrings = {
  ...EN,
  appSubtitle: "Lumiere circadienne, pression & air, focus ultradien",
  bridgeConnected: "Pont: CONNECTE (Even G2)",
  bridgePreview: "Pont: Apercu navigateur",
  btnCardView: "Vue carte",
  btnExpandedView: "Vue 3 pages",
  btnPrev: "Prec",
  btnTap: "Tap",
  btnHoldR: "Maintien D",
  btnHoldL: "Maintien G",
  btnDoubleExit: "2x Quitter",
  btnDoubleBack: "2x Retour",
  btnNext: "Suiv",
  labelLocation: "LIEU",
  labelLanguage: "LANGUE",
  btnUseGps: "GPS",
  btnRefresh: "Actualiser",
  tabCircadian: "1. Lumiere",
  tabPressureAir: "2. Pression & Air",
  tabFocus: "3. Focus & Bilan",
  cardCircadianTitle: "1. Repere Circadien",
  cardPressureTitle: "2. Pression & Qualite Air",
  cardFocusTitle: "3. Focus & Bilan du Jour",
  disclaimerInline: "Information bien-etre uniquement - pas un avis medical.",
  btnStartFocus: (m) => `Lancer ${m}m`,
  btnPauseFocus: "Pause",
  btnResumeFocus: "Reprendre",
  btnReset: "Reinit",
  streakBadge: (d) => `Serie: ${d}j`,
  chkDaylightFull: "Lumiere du matin",
  chkCaffeineFull: "Limite cafeine respectee",
  chkFocusFull: "Bloc focus termine",
  hardwareSectionTitle: "MATERIEL G2 & CAPTEURS OPTIONNELS",
  toggleAutoPauseLabel: "Pause auto au retrait des lunettes",
  toggleImuLabel: "Pause yeux 20-20-20 IMU (optionnel)",
  btnPreviewEyeRest: "Apercu 20-20-20",
  attributionHtml:
    '<strong>Attribution (CC BY 4.0):</strong> Meteo et pression par <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> ; qualite de l\'air par Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Sans cle API.',
  disclaimerFooterHtml:
    "<strong>Avertissement:</strong> Les reperes de lumiere, pression, qualite de l'air et pause visuelle sont fournis a titre informatif uniquement et ne constituent pas un avis medical.",

  hudHeaderP1: "1/3 LUMIERE",
  hudHeaderP2: "2/3 PRESSION & AIR",
  hudHeaderP3: "3/3 FOCUS & RYTHME",
  hudHeaderBreathe: "RESPIRATION",
  hudHeaderEyeRest: "PAUSE YEUX 20-20-20",
  hudFooterP1P2: "[Scroll] P. [Tap] Sync [Hold] Carte [2x] Exit",
  hudFooterP3: "[Tap] Focus [Hold] Duree [Scroll] P. [2x] Exit",
  hudFooterCard: "[Tap/2x] Retour [Hold] Focus [Scroll] P.",
  hudFooterBreathe: "[Relacher] Retour",
  hudFooterEyeRest: "[Tap/2x] Fermer · Regard 6m",
  hudPhase: {
    MORNING_LIGHT: "LUMIERE MATIN",
    DEEP_WORK_PEAK: "PIC FOCUS",
    CAFFEINE_CUTOFF: "FIN CAFEINE",
    SUNSET: "COUCHER SOLEIL",
  },
  hudPhasePreDawn: "AVANT AUBE",
  hudPhasePostSunset: "SOIREE CALME",
  hudCloudLabel: "Nuages",
  hudOutLight: (m) => `Dehors ~${m}m`,
  hudRiseShort: "Lev",
  hudSetShort: "Cou",
  hudCafShort: "Caf",
  hudCafPast: "Limite passee",
  hudPressureStatus: {
    DROP_ALERT: "CHUTE",
    WATCH: "BAISSE",
    STABLE: "STABLE",
    RISING: "HAUSSE",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Chute pression - eau & pauses",
    WATCH: "Baisse moderee - garder le rythme",
    STABLE: "Pression stable - rythme normal",
    RISING: "Pression en hausse - temps calme",
    UNAVAILABLE: "Pression indisponible",
  },
  hudInfoOnlyShort: "Info seulement - non medical",
  hudDoneToday: (n) => `Fait: ${n}`,
  hudWearingOff: "PAUSE RETRAIT",
  hudChkDaylight: "Lumiere",
  hudChkCaffeine: "Cafeine",
  hudChkFocus: "Bloc Focus",
  hudBreatheInhale: "INSPIREZ DOUCEMENT",
  hudBreatheHold: "RETENEZ",
  hudBreatheExhale: "EXPIREZ LENTEMENT",
  hudBreatheSub: "4s insp - 2s pause - 6s exp",
  hudEyeRestHeadline: "REGARDEZ A 6M",
  hudEyeRestSub: "Relachez les yeux & la nuque",
  hudEyeRestSec: (s) => `${s}s restantes`,

  menuSummaryCard: "Carte Resume",
  menuBackExpanded: "Vue Complete",
  menuRefresh: "Actualiser",
  menuStartFocus: "Lancer Focus",
  menuPauseFocus: "Pause Focus",
  menuNextPreset: "Duree Suiv.",
  menuResetTimer: "Reinit Chrono",
  menuBreathe: "Respiration",
  menuDaylight: "Lumiere Matin",
  menuCaffeine: "Fin Cafeine",
  menuFocusDone: "Bloc Focus",
  menuGoFocus: "Page Focus",

  widgetTitle: "LUMIERE",
  widgetLblCloud: "Nuages",
  widgetLblBaro: "Pression",
  widgetLblRise: "Lever",
  widgetLblSet: "Coucher",
  widgetFoot: "Open-Meteo",
};

const ES: I18nStrings = {
  ...EN,
  appSubtitle: "Luz circadiana, presion y aire, foco ultradiano",
  bridgeConnected: "Puente: CONECTADO (Even G2)",
  bridgePreview: "Puente: Vista previa",
  btnCardView: "Vista tarjeta",
  btnExpandedView: "Vista 3 paginas",
  btnPrev: "Ant",
  btnTap: "Toque",
  btnHoldR: "Mant. D",
  btnHoldL: "Mant. I",
  btnDoubleExit: "2x Salir",
  btnDoubleBack: "2x Volver",
  btnNext: "Sig",
  labelLocation: "UBICACION",
  labelLanguage: "IDIOMA",
  btnUseGps: "Usar GPS",
  btnRefresh: "Actualizar",
  tabCircadian: "1. Luz Solar",
  tabPressureAir: "2. Presion y Aire",
  tabFocus: "3. Foco y Ritmo",
  cardCircadianTitle: "1. Guia Circadiana",
  cardPressureTitle: "2. Presion y Aire",
  cardFocusTitle: "3. Foco y Registro Diario",
  disclaimerInline: "Solo guia informativa - no es consejo medico ni diagnostico.",
  btnStartFocus: (m) => `Iniciar ${m}m`,
  btnPauseFocus: "Pausar",
  btnResumeFocus: "Reanudar",
  btnReset: "Reiniciar",
  streakBadge: (d) => `Racha: ${d}d`,
  chkDaylightFull: "Luz solar matinal",
  chkCaffeineFull: "Corte de cafeina cumplido",
  chkFocusFull: "Bloque de foco completado",
  hardwareSectionTitle: "HARDWARE G2 Y SENSORES OPCIONALES",
  toggleAutoPauseLabel: "Pausa auto al quitar las gafas",
  toggleImuLabel: "Descanso visual 20-20-20 IMU (opcional)",
  btnPreviewEyeRest: "Vista 20-20-20",
  attributionHtml:
    '<strong>Atribucion (CC BY 4.0):</strong> Clima y presion de <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; calidad del aire de Open-Meteo y <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Sin clave API.',
  disclaimerFooterHtml:
    "<strong>Aviso informativo:</strong> Las senales circadianas, de presion, aire y descanso visual son solo orientativas y no constituyen consejo medico.",

  hudHeaderP1: "1/3 LUZ SOLAR",
  hudHeaderP2: "2/3 PRESION Y AIRE",
  hudHeaderP3: "3/3 FOCO Y RITMO",
  hudHeaderBreathe: "RESPIRACION",
  hudHeaderEyeRest: "DESCANSO 20-20-20",
  hudFooterP1P2: "[Scroll] P. [Tap] Sync [Hold] Card [2x] Salir",
  hudFooterP3: "[Tap] Foco [Hold] Tiempo [Scroll] P. [2x] Salir",
  hudFooterCard: "[Tap/2x] Volver [Hold] Foco [Scroll] P.",
  hudFooterBreathe: "[Soltar] Volver",
  hudFooterEyeRest: "[Tap/2x] Cerrar · Mira a 6m",
  hudPhase: {
    MORNING_LIGHT: "LUZ DE MANANA",
    DEEP_WORK_PEAK: "PICO DE FOCO",
    CAFFEINE_CUTOFF: "CORTE CAFEINA",
    SUNSET: "ATARDECER",
  },
  hudPhasePreDawn: "ANTES DEL ALBA",
  hudPhasePostSunset: "DESCANSO NOCHE",
  hudCloudLabel: "Nubes",
  hudOutLight: (m) => `Exterior ~${m}m`,
  hudRiseShort: "Alba",
  hudSetShort: "Ocaso",
  hudCafShort: "Caf",
  hudCafPast: "Corte pasado",
  hudPressureStatus: {
    DROP_ALERT: "CAIDA BRUSCA",
    WATCH: "BAJANDO",
    STABLE: "ESTABLE",
    RISING: "SUBIENDO",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Caida fuerte - agua y pausas",
    WATCH: "Baja moderada - regula ritmo",
    STABLE: "Presion estable - ritmo normal",
    RISING: "Presion en alza - tiempo estable",
    UNAVAILABLE: "Sin datos de presion",
  },
  hudInfoOnlyShort: "Solo guia - no es consejo medico",
  hudDoneToday: (n) => `Hoy: ${n}`,
  hudWearingOff: "PAUSA SIN GAFAS",
  hudChkDaylight: "Luz manana",
  hudChkCaffeine: "Cafeina",
  hudChkFocus: "Bloque foco",
  hudBreatheInhale: "INHALA LENTO",
  hudBreatheHold: "MANTEN",
  hudBreatheExhale: "EXHALA CALMA",
  hudBreatheSub: "4s inh - 2s pausa - 6s exh",
  hudEyeRestHeadline: "MIRA A 6 METROS",
  hudEyeRestSub: "Relaja vista y levanta postura",
  hudEyeRestSec: (s) => `Quedan ${s}s`,

  menuSummaryCard: "Tarjeta Resumen",
  menuBackExpanded: "Volver",
  menuRefresh: "Actualizar",
  menuStartFocus: "Iniciar Foco",
  menuPauseFocus: "Pausar Foco",
  menuNextPreset: "Cambiar Tiempo",
  menuResetTimer: "Reiniciar",
  menuBreathe: "Respiracion",
  menuDaylight: "Luz Manana",
  menuCaffeine: "Corte Cafeina",
  menuFocusDone: "Bloque Foco",
  menuGoFocus: "Ir a Foco",

  widgetTitle: "LUZ SOLAR",
  widgetLblCloud: "Nubes",
  widgetLblBaro: "Presion",
  widgetLblRise: "Alba",
  widgetLblSet: "Ocaso",
  widgetFoot: "Open-Meteo",
};

const IT: I18nStrings = {
  ...EN,
  appSubtitle: "Luce circadiana, pressione e aria, focus ultradiano",
  bridgeConnected: "Bridge: CONNESSO (Even G2)",
  bridgePreview: "Bridge: Anteprima browser",
  btnCardView: "Vista scheda",
  btnExpandedView: "Vista 3 pagine",
  btnPrev: "Prec",
  btnTap: "Tap",
  btnHoldR: "Tieni D",
  btnHoldL: "Tieni S",
  btnDoubleExit: "2x Esci",
  btnDoubleBack: "2x Indietro",
  btnNext: "Succ",
  labelLocation: "LUOGO",
  labelLanguage: "LINGUA",
  btnUseGps: "Usa GPS",
  btnRefresh: "Aggiorna",
  tabCircadian: "1. Luce Solare",
  tabPressureAir: "2. Pressione & Aria",
  tabFocus: "3. Focus & Ritmo",
  cardCircadianTitle: "1. Guida Circadiana",
  cardPressureTitle: "2. Pressione e Qualita Aria",
  cardFocusTitle: "3. Focus e Check Giornaliero",
  disclaimerInline: "Solo guida informativa - non e parere medico o diagnosi.",
  btnStartFocus: (m) => `Avvia ${m}m`,
  btnPauseFocus: "Pausa",
  btnResumeFocus: "Riprendi",
  btnReset: "Reset",
  streakBadge: (d) => `Serie: ${d}g`,
  chkDaylightFull: "Luce del mattino",
  chkCaffeineFull: "Stop caffeina rispettato",
  chkFocusFull: "Blocco focus completato",
  hardwareSectionTitle: "HARDWARE G2 E SENSORI OPZIONALI",
  toggleAutoPauseLabel: "Pausa auto se togli gli occhiali",
  toggleImuLabel: "Pausa occhi 20-20-20 IMU (opzionale)",
  btnPreviewEyeRest: "Anteprima 20-20-20",
  attributionHtml:
    '<strong>Attribuzione (CC BY 4.0):</strong> Meteo e pressione da <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; qualita aria da Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Nessuna API key.',
  disclaimerFooterHtml:
    "<strong>Nota informativa:</strong> I segnali circadiani, di pressione, aria e pausa visiva sono puramente informativi e non costituiscono consulenza medica.",

  hudHeaderP1: "1/3 LUCE SOLARE",
  hudHeaderP2: "2/3 PRESSIONE & ARIA",
  hudHeaderP3: "3/3 FOCUS & RITMO",
  hudHeaderBreathe: "RESPIRO",
  hudHeaderEyeRest: "PAUSA OCCHI 20-20-20",
  hudFooterP1P2: "[Scroll] P. [Tap] Sync [Hold] Card [2x] Esci",
  hudFooterP3: "[Tap] Focus [Hold] Tempo [Scroll] P. [2x] Esci",
  hudFooterCard: "[Tap/2x] Indietro [Hold] Focus [Scroll] P.",
  hudFooterBreathe: "[Rilascia] Indietro",
  hudFooterEyeRest: "[Tap/2x] Chiudi · Guarda 6m",
  hudPhase: {
    MORNING_LIGHT: "LUCE MATTINA",
    DEEP_WORK_PEAK: "PICCO FOCUS",
    CAFFEINE_CUTOFF: "STOP CAFFEINA",
    SUNSET: "TRAMONTO",
  },
  hudPhasePreDawn: "PRIMA ALBA",
  hudPhasePostSunset: "RELAX SERA",
  hudCloudLabel: "Nuvole",
  hudOutLight: (m) => `Fuori ~${m}m`,
  hudRiseShort: "Alba",
  hudSetShort: "Tram",
  hudCafShort: "Caf",
  hudCafPast: "Oltre limite",
  hudPressureStatus: {
    DROP_ALERT: "CALO BRUSCO",
    WATCH: "IN CALO",
    STABLE: "STABILE",
    RISING: "IN SALITA",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Calo netto - acqua e pause",
    WATCH: "Calo lieve - ritmo costante",
    STABLE: "Pressione stabile - ritmo normale",
    RISING: "Pressione in rialzo - stabile",
    UNAVAILABLE: "Pressione non disp.",
  },
  hudInfoOnlyShort: "Solo info - non parere medico",
  hudDoneToday: (n) => `Oggi: ${n}`,
  hudWearingOff: "PAUSA RIMOSSO",
  hudChkDaylight: "Luce matt.",
  hudChkCaffeine: "Caffeina",
  hudChkFocus: "Blocco focus",
  hudBreatheInhale: "ISPIRA LENTO",
  hudBreatheHold: "TRATTIENI",
  hudBreatheExhale: "ESPIRA CALMO",
  hudBreatheSub: "4s in - 2s pausa - 6s out",
  hudEyeRestHeadline: "GUARDA A 6 METRI",
  hudEyeRestSub: "Rilassa occhi e alza il capo",
  hudEyeRestSec: (s) => `Restano ${s}s`,

  menuSummaryCard: "Scheda Sintesi",
  menuBackExpanded: "Vista Completa",
  menuRefresh: "Aggiorna Ora",
  menuStartFocus: "Avvia Focus",
  menuPauseFocus: "Pausa Focus",
  menuNextPreset: "Cambia Tempo",
  menuResetTimer: "Azzera Timer",
  menuBreathe: "Guida Respiro",
  menuDaylight: "Luce Mattina",
  menuCaffeine: "Stop Caffeina",
  menuFocusDone: "Blocco Focus",
  menuGoFocus: "Vai a Focus",

  widgetTitle: "LUCE",
  widgetLblCloud: "Nuvole",
  widgetLblBaro: "Press.",
  widgetLblRise: "Alba",
  widgetLblSet: "Tram.",
  widgetFoot: "Open-Meteo",
};

const DICTIONARY: Record<LanguageCode, I18nStrings> = {
  en: EN,
  ja: JA,
  zh: ZH,
  ko: KO,
  de: DE,
  fr: FR,
  es: ES,
  it: IT,
};

export function isSupportedLanguage(code: unknown): code is LanguageCode {
  return typeof code === "string" && (SUPPORTED_LANGUAGES as readonly string[]).includes(code);
}

export function detectInitialLanguage(navLanguage?: string): LanguageCode {
  const raw =
    navLanguage ??
    (typeof navigator !== "undefined" ? navigator.language || "en" : "en");
  const prefix = raw.toLowerCase().split(/[-_]/)[0];
  if (isSupportedLanguage(prefix)) return prefix;
  return "en";
}

export function getStrings(lang: LanguageCode): I18nStrings {
  return DICTIONARY[lang] ?? EN;
}
