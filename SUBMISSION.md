# Even Hub Dev Portal Submission Guide — Daylight & Focus Cue (`v0.4.2`)

Ready-to-paste metadata, bilingual store listings (English & Japanese), compliance text, reviewer verification steps, and local CLI commands for **Daylight & Focus Cue** (`v0.4.2`) — **Even Hub "Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`, **Routines** track).

---

## 1. Store Listing Fields (English — Ready to Paste)

- **Challenge Track:** `Routines`
- **Package ID:** `studio.blubone.daylightcue`
- **App Name (<= 20 chars):** `Daylight & Focus Cue` (`20` chars)
- **Tagline (<= 50 chars):** `Daylight, pressure, focus & daily log on Even G2` (`48` chars)
- **Version:** `0.4.2`
- **Min SDK Version:** `0.0.16`
- **Min App Version:** `2.5.0` (required for official Glasses Widget support)
- **CLI Packer Validated:** `@evenrealities/evenhub-cli@0.3.1`
- **Supported Languages:** `en`, `de`, `fr`, `es`, `it`, `zh`, `ja`, `ko`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Changelog (`v0.4.2`, <= 500 chars)
Refined all 4 glasses screens, companion app styling, and 8-language localization: fixed the break-complete notification, cloud cover and streak labels, restored breathing phase words (Inhale / Hold / Exhale), preserved the [+1] log hint on coffee after cutoff, localized city names and status badges across all 8 languages, and upgraded the companion app to a high-contrast Clear Slate Dark theme.

### Short Description
Zero-setup 8-language daily rhythm companion for Even G2: daylight & pressure cues, focus/break timer, 60s guided breathing, and daily habit log.

### Full Description (< 2,000 chars)
Daylight & Focus Cue brings your daily light rhythm, focus sessions, breathing breaks, and habit check-ins to Even Realities G2 with zero setup, no account, and no API keys across 8 languages (English, Japanese, Chinese, Korean, German, French, Spanish, and Italian).

Four glanceable circular pages on your glasses:
1. Daylight, Pressure & Air (1/4) — View sunrise and sunset, cloud-adjusted morning light guidance, your peak focus window, and a sleep-friendly caffeine cutoff at a glance. Includes live barometric pressure trends and air quality (US AQI & PM2.5); tap to open the 12-hour pressure trend chart or hold to refresh.
2. Focus & Auto-Break (2/4) — Choose 25/5, 50/10, or 90/20 minute cycles. Completed focus blocks transition automatically into a calm break, automatically pause when you remove your glasses, and resume when you put them back on. Includes an optional 20-20-20 eye-rest reminder (OFF by default).
3. 60s Breathing Reset (3/4) — Guided 4-4-6 breathing (4s inhale, 4s hold, 6s exhale) with a gentle character illustration and live phase countdown so you can reset in one quiet minute between tasks.
4. Daily Log (4/4) — Log morning light, avoiding late caffeine, completing a focus session, water cups, and coffee cups right from your glasses. Your cursor stays in place as you log, long-press directly undoes or subtracts 1 on the selected row, and scrolling past the top or bottom row glides seamlessly to the neighboring page.

Also includes the official Glasses Widget to keep daylight times, cloud cover, and barometric pressure visible from your home view.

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

【公式ウィジェット対応】
よく見る光の時間・雲量・気圧をホーム用ウィジェットとしても表示できます。

※本アプリは日常の生活リズムを助ける参考情報であり、医療的な診断や助言を目的としたものではありません。データ提供：Open-Meteo / CAMS（CC BY 4.0）。

### リリースノート（日本語 `v0.4.2`・500文字以内）
全4画面の日本語表示と操作ガイド、スマホ画面の配色・視認性を一新しました。休憩終了時の案内や晴天時の「雲量」表示、連続日数のラベル、60秒呼吸の「吸う・止める・吐く」ガイド、締切後のコーヒー記録ヒントを改善し、都市名や状態バッジを含む全8言語の翻訳を完全化しました。スマホ画面も見やすいClear Slate Dark配色へ刷新しています。

---

## 3. Permissions Rationale (`app.json`)

| Permission | Whitelist | Rationale |
| --- | --- | --- |
| `network` | `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Keyless, CORS-simple GET requests to Open-Meteo Forecast (with `past_days=1` for 12h barometric history & Δ3h/Δ6h) and Air Quality APIs (US AQI, PM2.5). |
| `location` | — | Optional approximate coordinates via Even App Location / Browser Geolocation; never blocks launch and falls back immediately to timezone-matched worldwide city presets. |

---

## 4. Reviewer Verification Steps

1. **Daylight, Pressure & Air (1/4) & 12h Trend:** Open Page 1 (`1/4`) and verify localized city name, cloud cover (`雲量 0%` on clear sky), caffeine cutoff time, and pressure/AQI cue. Single-tap to open the `12h Baro & AQI` sub-view; tap or double-tap to return cleanly without exiting. Long-press refreshes data.
2. **Focus & Auto-Break (2/4):** Scroll to Page 2 (`2/4`), verify `集中タイム` / `連続 0日` / `記録 0/3`, long-press while idle to cycle presets (`25/5` -> `50/10` -> `90/20`), tap to start/pause, and verify break-completion shows `"休憩完了 · 次の集中へ"` / `"Break done - Focus ready"`.
3. **60s Breathing Reset (3/4):** Scroll to Page 3 (`3/4`), tap to start/pause, and verify breathing action words (`吸う` / `止める` / `吐く` in JA; `Inhale` / `Hold` / `Exhale` in EN) appear crisply on a single line while the character tile updates strictly on phase transitions (3 PNGs per 14s cycle).
4. **Daily Log (4/4) & Root Exit:** Scroll to Page 4 (`4/4`), move the `>` cursor across Rows `0..4`, tap to log while keeping cursor position, long-press to undo (`[x]` → `[ ]` or `-1`), confirm `[+1]` remains visible on Coffee even after cutoff, and scroll past Row 0 / Row 4 to move to `3/4` or `1/4`. Double-tap on any root page (`1/4`..`4/4`) to confirm exit.
5. **Companion UI & Official Glasses Widget (`Even App >= 2.5.0`):** Verify Clear Slate Dark contrast, zero broken/wrapped badges on mobile width, zero English leaks in Japanese mode, and Widget Card (`352×288`) + Expanded (`576×288`) rendering.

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

# 3. Upload v0.4.2 build to existing Even Hub Draft/App (manual CLI)
npx --yes @evenrealities/evenhub-cli@0.3.1 upload even-daylight-cue.ehpk \
  -m "v0.4.2: Full 8-language localization & copy overhaul across G2 HUD, companion Clear Slate Dark UI, official widget, and store listings"
```
