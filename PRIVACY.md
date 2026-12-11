# Privacy Policy / プライバシーポリシー — Daylight & Focus Cue

**Effective Date / 施行日:** 2026-12-11  
**App Name / アプリ名:** Daylight & Focus Cue  
**Package ID:** `studio.blubone.daylightcue`  
**Version / バージョン:** `0.7.0`  
**Developer / 開発者:** XIMANUKI

---

## English

### 1. Overview
Daylight & Focus Cue is a daily rhythm companion and Glasses Widget for Even Realities G2. The app is designed to work with zero account registration, zero API keys, zero advertising, and zero external user tracking.

### 2. Location Data (Optional)
- **Purpose:** Optional approximate location (GPS via Even App or browser geolocation) is used solely to retrieve local weather (temperature, feels-like, humidity, precipitation probability, UV, wind), sunrise and sunset times, barometric pressure, and air quality for your area.
- **Optional Use & Fallback:** Granting location permission is completely optional. If you decline or do not enable location access, the app and Glasses Widget work immediately using built-in worldwide city presets.
- **No User Storage or Profiling:** Coordinates are never linked to your identity, never stored as a location history profile, and never logged to a database. For the Official Glasses Widget, optional coordinates are quantized to one decimal place (~11 km precision) solely for short-lived stateless edge caching.

### 3. External Network Connections (Whitelisted Only)
The app communicates only with the three whitelisted public endpoints declared in `app.json`:
- `api.open-meteo.com` — Direct read-only Open-Meteo Forecast API used by the main G2 & mobile companion app (temperature, feels-like, humidity, precipitation probability, weather condition, wind, UV index, sunrise/sunset, and 12-hour forecast/barometric pressure history).
- `air-quality-api.open-meteo.com` — Direct read-only Open-Meteo / CAMS Air Quality API used by the main G2 & mobile companion app to compute plain-language air comfort verdicts.
- `daylight-cue-widget-proxy.ximanuki-qota.workers.dev` — Stateless Cloudflare Edge caching proxy used **exclusively by the Official Glasses Widget** to combine Open-Meteo Forecast and Air Quality into lightweight localized text and monochrome graphics (`solarArc`, `baroSpark`). It accepts only optional city preset or quantized approximate coordinates (`lat`/`lon`) and display language (`lang`). When language or location is set to `auto`, it may transiently inspect the standard HTTP `Accept-Language` header or Cloudflare's coarse country/edge region hint solely to pick the matching display language and nearby timezone/city out-of-the-box. It requires no account or API key, stores no personal data or user identifiers, and emits only non-PII routing telemetry (language source and cache status — never IP addresses or GPS coordinates). The main G2 app continues to fetch Open-Meteo directly with zero backend dependency.

Weather and air-quality data are provided by Open-Meteo and the Copernicus Atmosphere Monitoring Service (CAMS) under the CC BY 4.0 license.

### 4. On-Device Local Storage Only
All user preferences and daily records stay strictly inside local storage on your device / Even App:
- Selected display language and Light / Dark / Auto appearance preference
- Active preset city or last approximate coordinates and recent cached weather/air readings
- Daily check-ins (morning light, avoiding late caffeine, completed focus session), focus streak, focus timer preset, 20-20-20 eye-rest preference, daily 60s breathing completion count, and daily water/coffee cup counts
- Official Glasses Widget display language and city/location preferences

We do not use analytics services, crash-reporting trackers, advertising SDKs, or third-party data brokers. We never collect, sell, rent, or share personal data with third parties. You can erase all stored data at any time by clearing the app's local storage or removing the app from Even App.

### 5. Informational-Only Disclaimer
All solar light timing suggestions, barometric pressure alerts, air quality summaries, breathing exercises, eye-rest cues, and hydration/caffeine logs are provided strictly for general daily routine awareness. They are **not** medical advice, clinical guidance, diagnosis, or treatment.

### 6. Changes & Contact
If this privacy policy is updated for a future version, the revised policy will be published in this repository alongside the corresponding release. For questions regarding this policy, please contact the developer (XIMANUKI) via the project's Even Hub listing or GitHub repository.

---

## 日本語

### 1. 基本方針
Daylight & Focus Cue は、Even Realities G2 向けの日課リズムサポートアプリおよび公式グラスウィジェットです。アカウント登録・API キー・広告・外部トラッキングを一切使わずに動作するよう設計しています。

### 2. 位置情報（GPS・任意）の取り扱い
- **利用目的:** 気温・体感温度・湿度・降水確率・天気・風速・紫外線・日の出/日の入り時刻、気圧推移、空気の状態をお住まいの地域に合わせて取得するためだけに利用します。
- **任意設定と代替動作:** 位置情報の許可は任意です。拒否または未許可のままでも、プリセット都市を使って本体アプリ・公式グラスウィジェットともにすぐ利用できます。
- **保存・追跡の不存在:** 位置座標をユーザー個人と紐づけて記録したり、位置履歴としてデータベースへ保存することは一切ありません。公式グラスウィジェット経由で任意座標を使う場合も、一時的なエッジキャッシュのために小数第 1 位（約 11 km 単位）へ粗く丸めて処理するのみで保存しません。

### 3. 外部通信先（ホワイトリスト準拠）
本アプリおよび公式グラスウィジェットは、`app.json` に宣言した次の 3 つの通信先とのみ通信します。
- `api.open-meteo.com` — 本体アプリが直接取得する Open-Meteo 気象 API（気温・体感温度・湿度・降水確率・天気・風速・紫外線・日の出/日の入り、12時間予報と過去12時間の気圧データ）
- `air-quality-api.open-meteo.com` — 本体アプリが直接取得する Open-Meteo / CAMS 大気質 API（わかりやすい空気の状態判定を算出）
- `daylight-cue-widget-proxy.ximanuki-qota.workers.dev` — **公式グラスウィジェット専用**のステートレスなエッジキャッシュ中継先。Open-Meteo の気象・大気質データを 1 回の軽量応答（多言語テキストとモノクロ図版）へまとめる用途にのみ使用します。送信するのは任意の都市・概算座標と表示言語のみで、言語や地域が `auto`（未設定）の場合に限り、標準の `Accept-Language` ヘッダや Cloudflare の粗い国・地域ヒントを一時的に参照して 8 言語の自動表示を行います。アカウントや個人識別子は不要で、サーバー側へ個人情報を保存せず、ログにも IP アドレスや GPS 座標を含めません（非 PII のルーティング状態のみ）。本体アプリは引き続き Open-Meteo へ直接通信し、中継先へ依存しません。

気象・大気質データは Open-Meteo および Copernicus Atmosphere Monitoring Service（CAMS）により CC BY 4.0 ライセンスのもとで提供されています。

### 4. 端末内ローカル保存のみ
次の設定および記録は、すべてユーザーの端末および Even App 内のローカルストレージにのみ保存されます。
- 表示言語、外観テーマ設定（自動・ライト・ダーク）
- 選択したプリセット都市または直近の地域設定、および一時キャッシュした気象・大気質データ
- 今日の記録（朝の光・カフェイン控えめ・集中完了のチェック、連続日数、60秒呼吸の完了回数、水・コーヒーの杯数）、集中タイマー設定、目の休息通知のオン・オフ
- 公式グラスウィジェットの言語・地域設定

外部のアクセス解析・行動トラッキング・広告 SDK は一切組み込んでおらず、第三者へのデータ提供・販売も行いません。保存データは Even App からのアンインストール、または端末上のストレージ消去によりいつでも削除できます。

### 5. 免責事項（参考情報のみ）
本アプリが表示する太陽光の目安、気圧変化のお知らせ、空気質、60 秒呼吸ガイド、目の休息案内、水分・カフェイン記録は、日常生活のリズムを整えるための参考情報です。医療的な診断・治療・助言を目的としたものではありません。

### 6. 改定およびお問い合わせ
今後のアップデートに伴い本ポリシーを改定する場合は、本リポジトリにて最新版を公開します。プライバシーに関するお問い合わせは、Even Hub のアプリ掲載ページまたは GitHub リポジトリを通じて開発者（XIMANUKI）までご連絡ください。
