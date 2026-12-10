# Privacy Policy / プライバシーポリシー — Daylight & Focus Cue

**Effective Date / 施行日:** 2026-12-11  
**App Name / アプリ名:** Daylight & Focus Cue  
**Package ID:** `studio.blubone.daylightcue`  
**Version / バージョン:** `0.5.1`  
**Developer / 開発者:** XIMANUKI

---

## English

### 1. Overview
Daylight & Focus Cue is a daily rhythm companion and Glasses Widget for Even Realities G2. The app is designed to work with zero account registration, zero API keys, zero advertising, and zero external user tracking.

### 2. Location Data (Optional)
- **Purpose:** Optional approximate location (GPS via Even App or browser geolocation) is used solely on your device to retrieve local sunrise and sunset times, cloud cover, UV index, barometric pressure, and air quality (US AQI / PM2.5) for your area.
- **Optional Use & Fallback:** Granting location permission is completely optional. If you decline or do not enable location access, the app works immediately using built-in worldwide city presets matched to your device timezone.
- **No Server Storage or User Profiling:** Your coordinates are never sent to a developer-owned server, never linked to your identity, and never stored as a location history profile.

### 3. External Network Connections (Whitelisted Only)
The app communicates only with the two whitelisted public weather and air-quality endpoints declared in `app.json` (including read-only refreshes for the Official Glasses Widget):
- `api.open-meteo.com` — Open-Meteo Forecast API (sunrise/sunset, cloud cover, UV index, and surface barometric pressure including 12-hour trend data)
- `air-quality-api.open-meteo.com` — Open-Meteo Air Quality / CAMS API (US AQI and PM2.5)

All requests are read-only `GET` queries that pass only approximate coordinates and requested weather parameters. No API keys, account credentials, or personal identifiers are transmitted. Weather and air-quality data are provided by Open-Meteo and the Copernicus Atmosphere Monitoring Service (CAMS) under the CC BY 4.0 license.

### 4. On-Device Local Storage Only
All user preferences and daily records stay strictly inside local storage on your device / Even App:
- Selected display language and Light / Dark / Auto appearance preference
- Active preset city or last approximate coordinates and recent cached weather/air readings
- Daily check-ins (morning light, avoiding late caffeine, completed focus session), focus streak, focus timer preset, 20-20-20 eye-rest preference, and daily water/coffee cup counts
- Official Glasses Widget display labels and location settings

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
- **利用目的:** 日の出・日の入り時刻、天気（雲量・UV 指数）、気圧推移、空気質（US AQI・PM2.5）をお住まいの地域に合わせて取得するためだけに端末上で利用します。
- **任意設定と代替動作:** 位置情報の許可は任意です。拒否または未許可のままでも、端末のタイムゾーンに合わせた世界のプリセット都市ですぐに利用できます。
- **外部保存の不存在:** 取得した位置座標を開発者サーバーへ送信・保存することや、ユーザー個人と紐づけて記録することは一切ありません。

### 3. 外部通信先（ホワイトリスト準拠）
本アプリおよび公式グラスウィジェットは、`app.json` に宣言した次の 2 つの公開データ取得先とのみ通信します。
- `api.open-meteo.com` — Open-Meteo 気象 API（日の出・日の入り、雲量、UV 指数、過去 12 時間を含む現地気圧データ）
- `air-quality-api.open-meteo.com` — Open-Meteo / CAMS 大気質 API（US AQI・PM2.5）

通信は気象・大気質データの読み取り専用リクエストのみで、API キーやログイン情報、個人を特定する識別子は送信しません。気象・大気質データは Open-Meteo および Copernicus Atmosphere Monitoring Service（CAMS）により CC BY 4.0 ライセンスのもとで提供されています。

### 4. 端末内ローカル保存のみ
次の設定および記録は、すべてユーザーの端末および Even App 内のローカルストレージにのみ保存されます。
- 表示言語、外観テーマ設定（自動・ライト・ダーク）
- 選択したプリセット都市または直近の地域設定、および一時キャッシュした気象・大気質データ
- 今日の記録（朝の光・カフェイン控えめ・集中完了のチェック、連続日数、水・コーヒーの杯数）、集中タイマー設定、目の休息通知のオン・オフ
- 公式グラスウィジェットの表示設定

外部のアクセス解析・行動トラッキング・広告 SDK は一切組み込んでおらず、第三者へのデータ提供・販売も行いません。保存データは Even App からのアンインストール、または端末上のストレージ消去によりいつでも削除できます。

### 5. 免責事項（参考情報のみ）
本アプリが表示する太陽光の目安、気圧変化のお知らせ、空気質、60 秒呼吸ガイド、目の休息案内、水分・カフェイン記録は、日常生活のリズムを整えるための参考情報です。医療的な診断・治療・助言を目的としたものではありません。

### 6. 改定およびお問い合わせ
今後のアップデートに伴い本ポリシーを改定する場合は、本リポジトリにて最新版を公開します。プライバシーに関するお問い合わせは、Even Hub のアプリ掲載ページまたは GitHub リポジトリを通じて開発者（XIMANUKI）までご連絡ください。
