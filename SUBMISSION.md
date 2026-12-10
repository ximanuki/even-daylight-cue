# Even Hub Dev Portal Submission Guide — Daylight & Focus Cue (`v0.5.0`)

Ready-to-paste metadata, bilingual store listings (English & Japanese), 8-language release notes, compliance text, reviewer verification steps, and local CLI commands for **Daylight & Focus Cue** (`v0.5.0`) — **Even Hub "Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`, **Routines** track).

---

## 1. Store Listing Fields (English — Ready to Paste)

- **Challenge Track:** `Routines`
- **Package ID:** `studio.blubone.daylightcue`
- **App Name (<= 20 chars):** `Daylight & Focus Cue` (`20` chars)
- **Tagline (<= 50 chars):** `Daylight, pressure, focus & daily log on Even G2` (`48` chars)
- **Version:** `0.5.0`
- **Min SDK Version:** `0.0.16`
- **Min App Version:** `2.5.0` (required for official Glasses Widget support)
- **CLI Packer Validated:** `@evenrealities/evenhub-cli@0.3.1`
- **Supported Languages:** `en`, `de`, `fr`, `es`, `it`, `zh`, `ja`, `ko`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Changelog (`v0.5.0`, <= 500 chars)
Redesigned the mobile companion and Even G2 visuals: added automatic Light & Dark theme support with instant one-tap switching, unified tabbed page switching so the active controls stay right under the glasses preview, enlarged touch targets with a quick city preset bar, and refined Even G2 screens with cleaner hairline framing and improved widget footer readability across all 8 languages.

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

### リリースノート（日本語 `v0.5.0`・500文字以内）
スマホ画面とEven G2の表示デザインを全面刷新しました。スマホ側はライト・ダーク両外観に自動対応し、ワンタップ切り替え、タブ連動のスッキリした1画面表示、押しやすいボタンサイズ、ワンタップ都市バーを採用。Even G2側も不要な囲い枠を削ぎ落とした洗練されたヘアライン表現へ磨き上げ、公式ウィジェット下段の視認性も高めています。

### 8-Language Release Notes (`v0.5.0`)
- **en**: Added Light & Dark mobile themes with instant switching, tabbed active-page layout, quick city presets, comfortable touch targets, and cleaner hairline graphics on Even G2.
- **ja**: ライト・ダーク両外観への対応とワンタップ切り替え、タブ連動の1画面構成、都市クイックバー、押しやすい操作サイズ、Even G2の洗練されたヘアライン表示へ刷新しました。
- **zh**: 新增浅色/深色自动外观与一键切换、标签页联动单页布局、快捷城市栏、更舒适的触控尺寸，并优化了Even G2极简细线界面与组件页脚清晰度。
- **ko**: 라이트/다크 자동 테마 및 원탭 전환, 탭 연동 단일 화면 구성, 빠른 도시 선택 바, 넉넉한 터치 영역을 적용하고 Even G2 화면을 깔끔한 헤어라인 디자인으로 다듬었습니다.
- **de**: Hell- und Dunkelmodus mit Sofortwechsel, kompakte Tab-Ansicht, Schnellauswahl für Städte, größere Tippflächen sowie klarere Haarlinien-Grafiken auf der Even G2.
- **fr**: Ajout des thèmes Clair et Sombre avec bascule instantanée, affichage par onglets épuré, barre de villes rapides, zones tactiles agrandies et graphismes affinés sur Even G2.
- **es**: Nuevos temas Claro y Oscuro con cambio inmediato, vista por pestañas más limpia, barra rápida de ciudades, botones táctiles más cómodos y gráficos de líneas finas en Even G2.
- **it**: Nuovi temi Chiaro e Scuro con cambio immediato, vista a schede pulita, barra rapida delle città, pulsanti più comodi e grafica a linee sottili perfezionata su Even G2.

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

# 3. Upload v0.5.0 build to existing Even Hub Draft/App (manual CLI)
npx --yes @evenrealities/evenhub-cli@0.3.1 upload even-daylight-cue.ehpk \
  -m "v0.5.0: Adaptive Light & Dark companion UI, tabbed single-panel mobile IA, quick city presets, and Refined Optical Hairline on Even G2"
```
