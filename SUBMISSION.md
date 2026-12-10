# Even Hub Dev Portal Submission Guide — Daylight & Focus Cue (`v0.5.1`)

Ready-to-paste metadata, bilingual store listings (English & Japanese), 8-language release notes, compliance text, reviewer verification steps, and local CLI commands for **Daylight & Focus Cue** (`v0.5.1`) — **Even Hub "Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`, **Routines** track).

---

## 1. Store Listing Fields (English — Ready to Paste)

- **Challenge Track:** `Routines`
- **Package ID:** `studio.blubone.daylightcue`
- **App Name (<= 20 chars):** `Daylight & Focus Cue` (`20` chars)
- **Tagline (<= 50 chars):** `Daylight, pressure, focus & daily log on Even G2` (`48` chars)
- **Version:** `0.5.1`
- **Min SDK Version:** `0.0.16`
- **Min App Version:** `2.5.0` (required for official Glasses Widget support)
- **CLI Packer Validated:** `@evenrealities/evenhub-cli@0.3.1`
- **Supported Languages:** `en`, `de`, `fr`, `es`, `it`, `zh`, `ja`, `ko`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Changelog (`v0.5.1`, <= 500 chars)
Polished the mobile companion with crisp 24x24 pixel-grid icons across tabs, controls, and daily log sections, bundled the Paper Mono typeface for sharper clocks and numeric readouts offline, simplified the header status line so city and sync time stay readable on compact phones, and refined check-in rows with clean 1px borders across Light and Dark themes in all 8 languages.

### Short Description
Zero-setup 8-language daily rhythm companion for Even G2: daylight & pressure cues, focus/break timer, 60s guided breathing, and daily habit log.

### Full Description (< 2,000 chars)
Daylight & Focus Cue brings your daily light rhythm, focus sessions, breathing breaks, and habit check-ins to Even Realities G2 with zero setup, no account, and no API keys across 8 languages (English, Japanese, Chinese, Korean, German, French, Spanish, and Italian).

Four glanceable circular pages on your glasses:
1. Daylight, Pressure & Air (1/4) — View sunrise and sunset, cloud-adjusted morning light guidance, your peak focus window, and a sleep-friendly caffeine cutoff at a glance. Includes live barometric pressure trends and air quality (US AQI & PM2.5); tap to open the 12-hour pressure trend chart or hold to refresh.
2. Focus & Auto-Break (2/4) — Choose 25/5, 50/10, or 90/20 minute cycles. Completed focus blocks transition automatically into a calm break, automatically pause when you remove your glasses, and resume when you put them back on. Includes an optional 20-20-20 eye-rest reminder (OFF by default).
3. 60s Breathing Reset (3/4) — Guided 4-4-6 breathing (4s inhale, 4s hold, 6s exhale) with a gentle character illustration and live phase countdown so you can reset in one quiet minute between tasks.
4. Daily Log (4/4) — Log morning light, avoiding late caffeine, completing a focus session, water cups, and coffee cups right from your glasses. Your cursor stays in place as you log, long-press directly undoes or subtracts 1 on the selected row, and scrolling past the top or bottom row glides seamlessly to the neighboring page.

The companion app adapts automatically to Light and Dark appearance with clean typography, one-tap city presets, and comfortable touch controls. Also includes the official Glasses Widget to keep daylight times, cloud cover, and barometric pressure visible from your home view.

Data attribution (CC BY 4.0): Open-Meteo & CAMS. Informational wellness cues only — not medical advice or diagnosis.

---

## 2. 日本語ストア掲載文・リリースノート（一般ユーザー向け）

- **アプリ名（20文字以内）**: `Daylight & Focus Cue`（20文字）
- **タグライン（50文字以内）**: `光・気圧・集中・呼吸・日課をEven G2にひとまとめ`（27文字）

### ショート説明（日本語）
初期設定やAPIキー不要で使える、8言語対応のEven G2向け日常リズムアプリ。太陽の光と気圧の変化、集中タイマー、60秒呼吸、水分・カフェイン記録をメガネだけで静かに確認・記録できます。

### ストア詳細説明文（日本語・2,000文字以内）
Daylight & Focus Cueは、日々の生活リズムと集中をEven Realities G2のシンプルな画面で整える日常サポートアプリです。面倒な初期設定やアカウント登録、APIキーは一切不要で、8言語（日本語・英語・中国語・韓国語・ドイツ語・フランス語・スペイン語・イタリア語）に対応しています。

【4つの画面を上下スクロールで切り替え】
1. 光と気圧・空気質（1/4）
日の出・日の入り、雲量に応じた朝の光のおすすめ時間、集中しやすい時間帯、睡眠を妨げにくいカフェイン控えめ目安を一目で確認。気圧の急な低下や空気質（AQI）も表示し、タップで過去12時間の気圧変化グラフを開けます。

2. 集中タイマー＆自動休憩（2/4）
25/5分・50/10分・90/20分の切り替えに対応。集中が終わると自動で休憩タイマーへ進み、メガネを外すと自動停止・再装着で自動再開します。長時間の集中中に目を休める「20-20-20 目の休息」通知も設定できます。

3. 60秒呼吸リセット（3/4）
4秒吸う・4秒止める・6秒吐くの心地よいリズムを、やさしいキャラクターの動きと秒数表示でガイド。集中の合間に1分で呼吸と気持ちを整えられます。

4. 今日の記録（4/4）
「朝の光」「カフェイン控えめ」「集中1回」「水（杯）」「コーヒー（杯）」の5項目をメガネ単体で記録。記録してもカーソル位置が戻らず、選んだ行を長押しするとチェック解除や「-1」取り消しがすぐに行えます。

【ライト・ダーク両対応スマホ画面＆公式ウィジェット】
スマホ側の操作画面はライト・ダークの両外観に自動対応し、タブ切り替えで選んでいる画面の操作へすぐアクセスできます。よく見る光の時間・雲量・気圧はホーム用の公式ウィジェットとしても表示できます。

※本アプリは日常の生活リズムを助ける参考情報であり、医療的な診断や助言を目的としたものではありません。データ提供：Open-Meteo / CAMS（CC BY 4.0）。

### リリースノート（日本語 `v0.5.1`・500文字以内）
スマホ画面の細部を磨き上げました。タブ・操作ボタン・記録見出し・外部リンクまでの全アイコンを視認性の高いドット絵調アイコンへ統一し、タイマーや数値表示には等幅フォント「Paper Mono」を同梱してオフライン環境でもくっきり見やすくしています。また、ヘッダーの都市・同期表示をすっきり整理し、達成チェック項目も洗練された1px枠へ整えました。

### 8-Language Release Notes (`v0.5.1`)
- **en**: Unified all companion icons to crisp pixel-grid graphics, bundled Paper Mono for sharper timers and metrics offline, streamlined the header status line for compact screens, and refined check-in rows with clean 1px borders.
- **ja**: スマホ画面の全アイコンを視認性の高いドット絵調へ統一し、等幅フォントPaper Monoを同梱してタイマーや数値を見やすく改善。ヘッダーの都市・同期表示もすっきり整理し、チェック項目を洗練された1px枠へ整えました。
- **zh**: 统一手机端像素风图标，内置 Paper Mono 等宽字体让计时与数值更清晰，精简顶部城市与同步状态显示，并以简洁 1px 细线优化打卡列表。
- **ko**: 모바일 화면 아이콘을 선명한 픽셀 스타일로 통일하고 Paper Mono 폰트를 내장해 타이머와 수치 가독성을 높였으며, 상단 도시·동기화 표시와 체크리스트 테두리를 깔끔하게 다듬었습니다.
- **de**: Einheitliche Pixel-Symbole in der Begleit-App, integrierte Paper-Mono-Schrift für klare Timer und Messwerte, kompaktere Statuszeile sowie saubere 1px-Rahmen für die Tagesliste.
- **fr**: Icônes pixel unifiées dans l'application compagnon, police Paper Mono intégrée pour des minuteries et valeurs plus nettes, ligne d'état affinée et bordures 1px épurées pour le journal.
- **es**: Iconos pixel unificados en la app móvil, tipografía Paper Mono integrada para relojes y datos más nítidos, barra de estado más clara y bordes finos de 1px en el registro diario.
- **it**: Icone pixel uniformate nell'app mobile, font Paper Mono integrato per timer e valori più nitidi, riga di stato più compatta e bordi puliti da 1px nel diario giornaliero.

---

## 3. Permissions Rationale (`app.json`)

| Permission | Whitelist | Rationale |
| --- | --- | --- |
| `network` | `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Keyless, CORS-simple GET requests to Open-Meteo Forecast (with `past_days=1` for 12h barometric history & Δ3h/Δ6h) and Air Quality APIs (US AQI, PM2.5). |
| `location` | — | Optional approximate coordinates via Even App Location / Browser Geolocation; never blocks launch and falls back immediately to timezone-matched worldwide city presets. |

---

## 4. Reviewer Verification Steps

1. **Companion Light & Dark Appearance & Tabbed Layout:** Toggle the top-right appearance button (`Auto` / `Light` / `Dark`) and verify immediate contrast-safe switching without flicker. Switch across the 4 tabs (`1. Light` .. `4. Log`) above the glasses preview and verify the active panel and G2 preview stay synchronized with comfortable `>= 44px` touch targets and zero horizontal overflow on `375px` mobile screens.
2. **Daylight, Pressure & Air (1/4) & 12h Trend:** Open Page 1 (`1/4`) and verify Refined Optical Hairline framing (clean top hairlines and left accent bar on hero/alert states), localized city name, cloud cover (`雲量 0%` on clear sky), caffeine cutoff time, and pressure/AQI cue. Single-tap to open the `12h Baro & AQI` sub-view; tap or double-tap to return cleanly without exiting. Long-press refreshes data.
3. **Focus & Auto-Break (2/4):** Scroll to Page 2 (`2/4`), verify the frameless floating focus ring, `集中タイム` / `連続 0日` / `記録 0/3`, long-press while idle to cycle presets (`25/5` -> `50/10` -> `90/20`), tap to start/pause, and verify break-completion shows `"休憩完了 · 次の集中へ"` / `"Break done - Focus ready"`.
4. **60s Breathing Reset (3/4):** Scroll to Page 3 (`3/4`), tap to start/pause, and verify the frameless floating chibi character illustration updates strictly on phase transitions (3 images per 14s cycle) alongside single-line phase guidance (`吸う` / `止める` / `吐く` in JA; `Inhale` / `Hold` / `Exhale` in EN).
5. **Daily Log (4/4), Quick City Rail & Official Widget (`Even App >= 2.5.0`):** Scroll to Page 4 (`4/4`), move the `>` cursor across Rows `0..4`, tap to log while keeping cursor position, long-press to undo (`[x]` → `[ ]` or `-1`), confirm `[+1]` remains visible on Coffee even after cutoff, and test quick city chip switching. Verify Widget Card (`352×288`) and Expanded (`576×288`) rendering with improved footer brightness (`4/3/2` hierarchy). Double-tap on any root page (`1/4`..`4/4`) to confirm exit.

---

## 5. TOMO's Local Commands (Manual Execution Only)

```bash
# 1. Verify tests, typecheck, production build, and 0.3.1 .ehpk pack
npm run test
npx tsc --noEmit
npm run build
npm run pack

# 2. Live LAN preview on physical Even G2 via QR code
npm run dev
npx --yes @evenrealities/evenhub-cli@0.3.1 qr --port 5173

# 3. Upload v0.5.1 build to existing Even Hub Draft/App (manual CLI)
npx --yes @evenrealities/evenhub-cli@0.3.1 upload even-daylight-cue.ehpk \
  -m "v0.5.1: minimal-editorial polish with unified 24x24 pixelarticons SVGs, bundled Paper Mono (OFL 1.1), cleaner telemetry row, and 1px hairline check-ins"
```
