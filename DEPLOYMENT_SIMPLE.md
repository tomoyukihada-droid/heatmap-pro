# 公開手順（初心者向け）

このガイドでは、HeatmapProをインターネット上に公開する手順を、専門用語を使わずに説明します。

## 全体の流れ

1. **GitHubにコードをアップロード**（コードを保存する場所）
2. **Vercelで公開**（インターネット上に公開するサービス）
3. **設定を完了**（環境変数とSupabaseの設定）

---

## ステップ1: GitHubにコードをアップロード

### 1-1. GitHubアカウントの作成

1. ブラウザで [https://github.com](https://github.com) を開く
2. 「Sign up」をクリック
3. メールアドレス、パスワード、ユーザー名を入力してアカウントを作成

### 1-2. 新しいリポジトリ（保存場所）を作成

1. GitHubにログイン後、右上の「+」ボタンをクリック
2. 「New repository」を選択
3. 以下の情報を入力：
   - **Repository name**: `heatmap-pro`（好きな名前でOK）
   - **Description**: 「ヒートマップ分析ツール」（任意）
   - **Public** または **Private** を選択（どちらでもOK）
   - **「Add a README file」のチェックは外す**（既にコードがあるため）
4. 「Create repository」をクリック

### 1-3. ターミナル（コマンド入力画面）を開く

**Macの場合:**
1. 「Spotlight検索」（⌘ + スペース）を開く
2. 「ターミナル」と入力してEnter

**Windowsの場合:**
1. 「コマンドプロンプト」または「PowerShell」を開く

### 1-4. プロジェクトフォルダに移動

ターミナルで以下のコマンドを入力（1行ずつEnterキーを押す）：

```bash
cd Desktop/Cursor/ヒートマップツール/heatmap-tool
```

### 1-5. Gitを初期化してコードをアップロード

以下のコマンドを順番に実行（1行ずつEnterキーを押す）：

```bash
git init
git add .
git commit -m "Initial commit"
```

次に、GitHubで作成したリポジトリのURLをコピーします：
- GitHubのリポジトリページで、緑色の「Code」ボタンをクリック
- URLをコピー（例: `https://github.com/your-username/heatmap-pro.git`）

以下のコマンドを実行（`your-username`と`heatmap-pro`を実際の値に置き換える）：

```bash
git remote add origin https://github.com/your-username/heatmap-pro.git
git branch -M main
git push -u origin main
```

**GitHubのユーザー名とパスワードを求められたら入力**

---

## ステップ2: Vercelで公開

### 2-1. Vercelアカウントの作成

1. ブラウザで [https://vercel.com](https://vercel.com) を開く
2. 「Sign Up」をクリック
3. 「Continue with GitHub」をクリック（GitHubアカウントでログイン）

### 2-2. プロジェクトをインポート

1. Vercelのダッシュボードで「Add New...」ボタンをクリック
2. 「Project」を選択
3. 「Import Git Repository」で、先ほど作成したGitHubリポジトリを選択
4. 「Import」をクリック

### 2-3. プロジェクト設定

1. **Root Directory** の設定：
   - 「Edit」をクリック
   - `heatmap-tool` と入力
   - 「Continue」をクリック

2. **Framework Preset**: Next.js（自動で選択されているはず）

3. **Build Command** と **Output Directory** はそのまま（変更不要）

### 2-4. 環境変数の設定（重要！）

「Environment Variables」セクションで、以下の4つを追加：

#### 変数1: NEXT_PUBLIC_SUPABASE_URL
- **Name**: `NEXT_PUBLIC_SUPABASE_URL`
- **Value**: SupabaseのプロジェクトURL（例: `https://xxxxx.supabase.co`）
- **Environment**: Production, Preview, Development すべてにチェック

#### 変数2: NEXT_PUBLIC_SUPABASE_ANON_KEY
- **Name**: `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **Value**: Supabaseの「Settings」→「API」→「Project API keys」→「anon public」の値
- **Environment**: Production, Preview, Development すべてにチェック

#### 変数3: SUPABASE_SERVICE_ROLE_KEY
- **Name**: `SUPABASE_SERVICE_ROLE_KEY`
- **Value**: Supabaseの「Settings」→「API」→「Project API keys」→「service_role」の値（**秘密鍵なので注意！**）
- **Environment**: Production, Preview, Development すべてにチェック

#### 変数4: NEXT_PUBLIC_APP_URL
- **Name**: `NEXT_PUBLIC_APP_URL`
- **Value**: **最初は空欄のまま**（デプロイ後にVercelが生成するURLを後で設定）
- **Environment**: Production, Preview, Development すべてにチェック

### 2-5. デプロイ開始

1. 「Deploy」ボタンをクリック
2. デプロイが完了するまで待つ（2-3分程度）
3. 完了後、「Visit」ボタンでURLが表示される
4. そのURLをコピー（例: `https://heatmap-pro-xxx.vercel.app`）

### 2-6. NEXT_PUBLIC_APP_URLを更新

1. Vercelのプロジェクト設定に戻る
2. 「Settings」→「Environment Variables」
3. `NEXT_PUBLIC_APP_URL` を編集
4. 先ほどコピーしたURLを貼り付け（例: `https://heatmap-pro-xxx.vercel.app`）
5. 「Save」をクリック
6. 「Redeploy」をクリック（再デプロイ）

---

## ステップ3: Supabaseの設定

### 3-1. 本番環境用Supabaseプロジェクトの準備

**オプションA: 既存のSupabaseプロジェクトを使用**
- 現在使用しているSupabaseプロジェクトをそのまま使用

**オプションB: 新しいSupabaseプロジェクトを作成（推奨）**
- 開発環境と本番環境を分けるため、新しいプロジェクトを作成

### 3-2. データベースの設定

1. Supabaseダッシュボードにログイン
2. 左メニューから「SQL Editor」を選択
3. 以下のSQLファイルを**順番に**実行：

   **実行順序:**
   1. `001_initial_schema.sql`
   2. `002_fix_profiles_insert_safe.sql`
   3. `003_fix_trigger.sql`
   4. `008_add_project_members.sql`
   5. `009_fix_project_rls_policy.sql`
   6. `010_fix_project_members_rls.sql`
   7. `011_fix_profiles_rls_for_invites.sql`
   8. `012_add_project_invitations.sql`
   9. `013_fix_project_delete_policy.sql`
   10. `014_add_invitation_delete_policy.sql`

   **実行方法:**
   - 各SQLファイルを開く
   - SQL Editorに貼り付け
   - 「Run」ボタンをクリック
   - 「Success」と表示されることを確認

### 3-3. 認証設定

1. Supabaseダッシュボードで「Authentication」→「URL Configuration」を選択
2. **Site URL** に、Vercelで生成されたURLを入力（例: `https://heatmap-pro-xxx.vercel.app`）
3. **Redirect URLs** に以下を追加：
   ```
   https://heatmap-pro-xxx.vercel.app/**
   https://heatmap-pro-xxx.vercel.app/auth/callback
   ```
4. 「Save」をクリック

---

## ステップ4: 動作確認

### 4-1. 基本動作の確認

1. VercelのURLにアクセス
2. 以下を確認：
   - ✅ ログインページが表示される
   - ✅ 新規登録ができる
   - ✅ ログインができる
   - ✅ プロジェクトを作成できる
   - ✅ トラッキングコードが表示される

### 4-2. トラッキングコードの確認

1. プロジェクト詳細ページで「トラッキングコード」タブを開く
2. 表示されるコードのURLが、Vercelのドメインになっているか確認
   - ✅ 正しい例: `https://heatmap-pro-xxx.vercel.app/tracker.js`
   - ❌ 間違い: `http://localhost:3004/tracker.js`

---

## よくある質問

### Q: Gitコマンドがわからない
**A**: GitHub Desktopというアプリを使うと、コマンドを入力せずにアップロードできます。
1. [GitHub Desktop](https://desktop.github.com) をダウンロード
2. GitHubアカウントでログイン
3. 「File」→「Add Local Repository」でプロジェクトフォルダを選択
4. 「Publish repository」をクリック

### Q: デプロイエラーが出る
**A**: 以下を確認してください：
- 環境変数が正しく設定されているか
- Root Directoryが `heatmap-tool` になっているか
- SupabaseのURLとキーが正しいか

### Q: ログインできない
**A**: Supabaseの「URL Configuration」が正しく設定されているか確認してください。

### Q: トラッキングコードのURLが間違っている
**A**: `NEXT_PUBLIC_APP_URL` が正しく設定されているか確認し、再デプロイしてください。

---

## サポート

問題が発生した場合は、以下を確認してください：
1. Vercelのデプロイログ（エラーメッセージを確認）
2. ブラウザのコンソール（F12キーで開く）
3. Supabaseのログ

