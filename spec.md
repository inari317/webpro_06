# 開発者向け仕様書（共通仕様・一覧）

このファイルでは，レポート課題として実装した3つのWebアプリに共通する設計方針・ルート設計・データの持ち方をまとめている．各システム固有のデータ構造・ページ遷移図・機能詳細・授業で説明していない技術については，下記の `docs/` 以下の各仕様書を参照すること．

- GitHub リポジトリ：https://github.com/inari317/webpro_06

## 1. 対象システムと仕様書一覧

### 対象システム（3システム）

| システム | リソース名の先頭 | 配列名 | 初期データ件数 | 開発者向け詳細仕様書 |
|---|---|---|---|---|
| 友達の遅刻ランキング | `/chikoku` | `chikoku` | 5件 | [docs/dev_chikoku.md](docs/dev_chikoku.md) |
| パーマ記録 | `/perm` | `perm` | 3件 | [docs/dev_perm.md](docs/dev_perm.md) |
| 写真の撮影メモ帳 | `/photo` | `photo` | 3件 | [docs/dev_photo.md](docs/dev_photo.md) |

### 仕様書一覧（`docs/`）

| 区分 | 対象読者 | ファイル | 内容 |
|---|---|---|---|
| 開発者向け（1） | 開発者・保守担当者 | [docs/dev_chikoku.md](docs/dev_chikoku.md) | 友達の遅刻ランキングのデータ構造・ルート・遷移図・機能詳細 |
| 開発者向け（2） | 開発者・保守担当者 | [docs/dev_perm.md](docs/dev_perm.md) | パーマ記録のデータ構造・ルート・遷移図・機能詳細 |
| 開発者向け（3） | 開発者・保守担当者 | [docs/dev_photo.md](docs/dev_photo.md) | 写真の撮影メモ帳のデータ構造・ルート・遷移図・機能詳細 |
| 管理者向け | サービス立ち上げ・運用者 | [docs/admin_manual.md](docs/admin_manual.md) | 動作環境・導入・起動・停止・データ管理・既知の不具合と制限 |
| 利用者向け | 一般利用者（代表：遅刻ランキング） | [docs/user_manual.md](docs/user_manual.md) | スクリーンショット付きの操作手順とよくある質問 |

## 2. 実行環境とファイル構成（共通）

- プログラム本体：`report.js`（先頭に `"use strict";` を記述，待ち受けポート `8080`）
- 動作環境・使用ライブラリ：Node.js（18以上，動作確認は Node.js 22），Express（`^4.21.2`），EJS（`^3.1.10`）．React 等のフレームワークは使用していない．
- 起動コマンド：`npm start`（`node report.js`）
- 共通ファイル：
  - `public/report_index.html`：3システムへのリンクをまとめたトップページ
  - `public/report.css`：3システム共通のスタイルシート
  - `views/notfound.ejs`：存在しない番号指定時の 404 エラー画面
  - `views/error.ejs`：入力不正（400）や対象記録不一致（409）時のエラー画面
- 各システム専用ファイル（`<name>` は `chikoku` / `perm` / `photo`）：
  - `views/<name>.ejs`（一覧），`views/<name>_detail.ejs`（詳細），`views/<name>_edit.ejs`（編集），`views/<name>_delete.ejs`（削除確認）
  - `public/<name>_new.html`（新規登録フォーム）

## 3. データの持ち方（共通）

- データベースは使用せず，`report.js` 内の変数（配列 `chikoku`，`perm`，`photo`）にデータを保持する．
- サーバを停止・再起動すると，追加・変更・削除した内容はすべて消え，初期データに戻る．
- 各レコードの `id` は共通関数 `nextId(list)` により「現在残っている `id` の最大値 + 1」で採番する（授業例 `keiyo2` の「配列の長さ + 1」だと削除後の追加で `id` が重複するため）．
- URL の `:number` は `id` ではなく **0始まりの配列番号（添字）** である．レコードを削除すると，それより後ろのレコードの配列番号は1つずつ前にずれる．

## 4. 共通ルート設計（HTTPメソッドとリソース名）

トップページは `GET /` で `/public/report_index.html` へリダイレクトする．
3つのシステムはいずれも授業で扱った京葉線アプリ（`keiyo2`）に合わせ，以下の共通8ルート（`<r>` は `chikoku` / `perm` / `photo`）で操作を統一している．

| 機能 | メソッド | リソース名 | 処理 | 処理後に表示する内容 |
|---|---|---|---|---|
| 一覧 | GET | `/<r>` | 記録一覧を表示（集計・並べ替えを行うシステムあり） | 一覧ページ |
| 新規登録（フォーム） | GET | `/<r>/create` | 静的フォームへリダイレクト | `/public/<r>_new.html` |
| 新規登録（処理） | POST | `/<r>` | 入力検証のうえ配列の末尾に追加 | 一覧（`/<r>`）へリダイレクト |
| 詳細 | GET | `/<r>/:number` | 指定番号の1件を表示 | 詳細ページ |
| 編集（フォーム） | GET | `/<r>/edit/:number` | 現在の値を入れたフォームを表示 | 編集ページ |
| 更新（処理） | POST | `/<r>/update/:number` | ID一致確認・入力検証のうえ配列要素を書き換え | その記録の詳細（`/<r>/:number`）へリダイレクト |
| 削除（確認） | GET | `/<r>/delete/:number` | 削除対象の記録を表示して確認（データは変更しない） | 削除確認ページ |
| 削除（処理） | POST | `/<r>/delete/:number` | ID一致確認のうえ `splice` で配列から削除 | 一覧（`/<r>`）へリダイレクト |

- `/<r>/create`，`/<r>/edit/:number`，`/<r>/delete/:number` は `/<r>/:number` より**前**に定義し，固定パスが `:number` として解釈されるのを防いでいる．
- 登録・更新・削除の POST 処理後は `res.redirect` で遷移させ，ブラウザの再読み込みによる二重送信を防いでいる．

## 5. 共通のエラー処理・入力検証方針

- **404 Not Found（`notFound` → `views/notfound.ejs`）**：`parseIndex` で `:number` が0以上の10進整数かつ配列の範囲内かを確認し，数字以外や存在しない番号が指定された場合は 404 を返す．
- **400 Bad Request（`renderError` → `views/error.ejs`）**：新規登録・更新の POST 時に，サーバ側でも必須項目の空白チェック（`parseRequiredText`），実在する `YYYY-MM-DD` 日付チェック（`parseDateString`），数値の範囲チェック（`parseIntegerInRange` / `parseDecimalMin`）を行い，不正な入力は保存せず 400 を返す．
- **409 Conflict（`renderError` → `views/error.ejs`）**：編集・削除フォームに隠し項目 `<input type="hidden" name="record_id">` で対象記録の `id` を埋め込み，POST 時に `isMatchingRecord` で現在の対象要素の `id` と一致するか照合する．別タブでの削除などによる番号ずれが起きていた場合は 409 を返して更新・削除を拒否する．

## 6. `keiyo2` との違いおよびシステム固有の仕様

3システム共通の `keiyo2` との違い（削除確認ページ＋POST化，更新後の詳細リダイレクト，新規登録後のリダイレクト化，`nextId` によるID採番）の理由や，各システム固有のデータ構造・ページ遷移図・授業で説明していない技術の概要と採用理由は，以下の各詳細仕様書に記載している．

- [docs/dev_chikoku.md](docs/dev_chikoku.md)（友達の遅刻ランキング）
- [docs/dev_perm.md](docs/dev_perm.md)（パーマ記録）
- [docs/dev_photo.md](docs/dev_photo.md)（写真の撮影メモ帳）
