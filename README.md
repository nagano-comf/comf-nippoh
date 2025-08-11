# 業務日報システム (Comf-Nippoh)

シンプルな業務日報管理システムです。10人程度の小規模チーム向けに設計されています。

## 機能

- ユーザー認証（セッションベース）
- 日報の作成・編集・削除
- 日報一覧表示・フィルタリング
- レスポンシブデザイン

## 技術スタック

- **Backend**: Node.js + Express.js
- **Database**: PostgreSQL
- **Frontend**: Vanilla JavaScript + HTML/CSS
- **Session**: express-session + connect-pg-simple
- **Deploy**: Heroku

## ローカル開発環境のセットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. PostgreSQLの設定

PostgreSQLをインストールし、データベースを作成:

```sql
CREATE DATABASE nippoh_dev;
CREATE USER nippoh_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE nippoh_dev TO nippoh_user;
```

### 3. 環境変数の設定

`.env.example`を`.env`にコピーし、設定を更新:

```bash
cp .env.example .env
```

`.env`ファイルを編集:
```
DATABASE_URL=postgresql://nippoh_user:your_password@localhost:5432/nippoh_dev
SESSION_SECRET=your-random-session-secret
PORT=3000
NODE_ENV=development
```

### 4. アプリケーションの起動

```bash
npm run dev
```

http://localhost:3000 でアプリケーションにアクセスできます。

デフォルトログイン情報:
- ユーザー名: `admin`
- パスワード: `admin123`

**本番環境では必ずパスワードを変更してください。**

## Herokuデプロイ

### 1. Heroku CLIのインストールと認証

```bash
# Heroku CLIをインストール
# https://devcenter.heroku.com/articles/heroku-cli からダウンロード

# Herokuにログイン
heroku login
```

### 2. Herokuアプリの作成

```bash
# アプリを作成
heroku create your-app-name

# PostgreSQLアドオンを追加
heroku addons:create heroku-postgresql:mini

# 環境変数を設定
heroku config:set SESSION_SECRET=your-random-session-secret-for-production
heroku config:set NODE_ENV=production
```

### 3. デプロイ

```bash
# Gitリポジトリを初期化（まだの場合）
git init
git add .
git commit -m "Initial commit"

# Herokuにデプロイ
git push heroku master

# ログの確認
heroku logs --tail
```

### 4. データベース接続の確認

```bash
# データベースURLの確認
heroku config:get DATABASE_URL

# アプリを開く
heroku open
```

## API エンドポイント

### 認証
- `POST /api/auth/login` - ログイン
- `POST /api/auth/logout` - ログアウト
- `GET /api/auth/status` - 認証状態確認
- `POST /api/auth/register` - ユーザー登録（要認証）

### 日報
- `GET /api/reports` - 日報一覧取得
- `GET /api/reports/date/:date` - 特定日の日報取得
- `POST /api/reports` - 日報作成
- `PUT /api/reports/:id` - 日報更新
- `DELETE /api/reports/:id` - 日報削除

## データベーススキーマ

### users テーブル
- `id` (SERIAL PRIMARY KEY)
- `username` (VARCHAR UNIQUE)
- `password_hash` (VARCHAR)
- `display_name` (VARCHAR)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### reports テーブル
- `id` (SERIAL PRIMARY KEY)
- `user_id` (INTEGER, FK)
- `report_date` (DATE)
- `work_content` (TEXT)
- `hours_worked` (DECIMAL)
- `comments` (TEXT)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

## セキュリティ

- パスワードはbcryptでハッシュ化
- セッション情報はPostgreSQLに保存
- HTTPS強制（本番環境）
- SQLインジェクション対策済み

## トラブルシューティング

### データベース接続エラー
```bash
# Herokuのログを確認
heroku logs --tail

# データベースの状態を確認
heroku pg:info
```

### アプリケーションがクラッシュする場合
```bash
# プロセスの状態を確認
heroku ps

# アプリを再起動
heroku restart
```

## 貢献

このプロジェクトは小規模チーム向けのシンプルなツールです。
機能拡張やバグ修正のPRは歓迎します。

## ライセンス

ISC