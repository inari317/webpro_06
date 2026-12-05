# webpro_06

Webプログラミングの授業で作ったプログラムを置くリポジトリ．

## レポート：基本的なデータ表示のWebアプリ開発

京葉線システム以外に，一覧表示をベースとした Web アプリケーションを3つ開発した．
どれも一覧・詳細表示・追加・削除・変更（CRUD）ができ，データは変数（配列）に記録する．

| システム | リソース名 | 内容 |
|---|---|---|
| 友達の遅刻ランキング | `/chikoku` | 授業に遅刻してくる友達の記録と，遅れた時間の合計のランキング |
| パーマ記録 | `/perm` | いつ・どこで・どんなパーマをかけて何日もったかの記録 |
| 写真の撮影メモ帳 | `/photo` | 撮った写真の場所・日付と設定（F値・SS・ISO）のメモ |

3つとも，授業の京葉線データベースアプリ（keiyo2）と同じ形のリソース名・ページ遷移にそろえている（統一した操作）．

### 仕様書

| 対象 | ファイル |
|---|---|
| 利用者向け（代表として遅刻ランキング） | [docs/user_manual.md](docs/user_manual.md) |
| 管理者向け | [docs/admin_manual.md](docs/admin_manual.md) |
| 開発者向け：友達の遅刻ランキング | [docs/dev_chikoku.md](docs/dev_chikoku.md) |
| 開発者向け：パーマ記録 | [docs/dev_perm.md](docs/dev_perm.md) |
| 開発者向け：写真の撮影メモ帳 | [docs/dev_photo.md](docs/dev_photo.md) |

### 動かし方

```
$ npm install
$ npm start
```

ブラウザで `http://localhost:8080/` を開く．くわしくは [管理者向け仕様書](docs/admin_manual.md)．

### プログラム

- サーバ：[report.js](report.js)
- 画面：`views/chikoku*.ejs`，`views/perm*.ejs`，`views/photo*.ejs`，`views/notfound.ejs`
- フォーム・見た目：`public/*_new.html`，`public/report_index.html`，`public/report.css`

### 3つのシステムで共通のリソース名（`○○` に chikoku / perm / photo が入る）

| 機能 | メソッド | リソース名 |
|---|---|---|
| 一覧 | GET | `/○○` |
| 新規登録（フォーム） | GET | `/○○/create` |
| 新規登録（処理） | POST | `/○○` |
| 詳細 | GET | `/○○/:number` |
| 編集（フォーム） | GET | `/○○/edit/:number` |
| 更新（処理） | POST | `/○○/update/:number` |
| 削除（確認） | GET | `/○○/delete/:number` |
| 削除（処理） | POST | `/○○/delete/:number` |
