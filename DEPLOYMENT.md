# デプロイ手順書

このドキュメントでは、HeatmapProを本番環境に公開する手順を説明します。

## 前提条件

- GitHubアカウント
- Vercelアカウント（無料プランで利用可能）
- Supabaseプロジェクト（本番環境用）

## デプロイ手順

### 1. Gitリポジトリの準備

#### 1.1 プロジェクトをGitリポジトリとして初期化（まだの場合）

```bash
cd heatmap-tool
git init
git add .
git commit -m "Initial commit"
```

#### 1.2 GitHubにリポジトリを作成

1. GitHubにログイン
2. 新しいリポジトリを作成（例: `heatmap-pro`）
3. リモートリポジトリを追加してプッシュ

```bash
git remote add origin https://github.com/your-username/heatmap-pro.git
git branch -M main
git push -u origin main
```

### 2. Vercelへのデプロイ

#### 2.1 Vercelアカウントの作成

1. [Vercel](https://vercel.com) にアクセス
2. GitHubアカウントでサインアップ/ログイン

#### 2.2 プロジェクトのインポート

1. Vercelダッシュボードで「Add New...」→「Project」をクリック
2. GitHubリポジトリを選択
3. プロジェクト設定：
   - **Framework Preset**: Next.js（自動検出されるはず）
   - **Root Directory**: `./heatmap-tool`（リポジトリのルートが`heatmap-tool`の場合）
   - **Build Command**: `npm run build`（デフォルト）
   - **Output Directory**: `.next`（デフォルト）

#### 2.3 環境変数の設定

Vercelのプロジェクト設定で、以下の環境変数を追加：

```
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_APP_URL=https://your-vercel-domain.vercel.app
```

**重要**: 
- `NEXT_PUBLIC_APP_URL`は、Vercelが自動生成するドメイン（例: `https://heatmap-pro.vercel.app`）に設定
- カスタムドメインを使用する場合は、そのドメインに変更

### 3. Supabaseの本番環境設定

#### 3.1 本番用Supabaseプロジェクトの作成（推奨）

開発環境と本番環境を分けるため、別のSupabaseプロジェクトを作成することを推奨します。

1. [Supabase](https://supabase.com) にログイン
2. 新しいプロジェクトを作成
3. プロジェクトURLとAPIキーを取得

#### 3.2 データベースマイグレーションの実行

本番環境のSupabaseプロジェクトで、以下のSQLファイルを順番に実行：

1. `001_initial_schema.sql`
2. `002_fix_profiles_insert_safe.sql`
3. `003_fix_trigger.sql`
4. `004_add_organizations_and_events.sql`（使用する場合）
5. `005_migrate_existing_users.sql`（使用する場合）
6. `006_fix_organization_members_rls.sql`（使用する場合）
7. `007_fix_organization_members_rls_v2.sql`（使用する場合）
8. `008_add_project_members.sql`
9. `009_fix_project_rls_policy.sql`
10. `010_fix_project_members_rls.sql`
11. `011_fix_profiles_rls_for_invites.sql`
12. `012_add_project_invitations.sql`
13. `013_fix_project_delete_policy.sql`
14. `014_add_invitation_delete_policy.sql`

#### 3.3 Supabase Auth設定

1. **Authentication** → **URL Configuration**
   - **Site URL**: Vercelのドメイン（例: `https://heatmap-pro.vercel.app`）
   - **Redirect URLs**: 
     - `https://your-domain.vercel.app/auth/callback`
     - `https://your-domain.vercel.app/**`

2. **Authentication** → **Email Templates**
   - 必要に応じてメールテンプレートをカスタマイズ

### 4. カスタムドメインの設定（オプション）

#### 4.1 Vercelでカスタムドメインを追加

1. Vercelプロジェクトの「Settings」→「Domains」
2. カスタムドメインを追加
3. DNS設定を指示に従って設定

#### 4.2 環境変数の更新

カスタムドメインを使用する場合、`NEXT_PUBLIC_APP_URL`を更新：

```
NEXT_PUBLIC_APP_URL=https://your-custom-domain.com
```

### 5. デプロイの確認

#### 5.1 動作確認

1. Vercelのデプロイが完了したら、生成されたURLにアクセス
2. 以下を確認：
   - ログイン/サインアップが動作するか
   - プロジェクト作成ができるか
   - トラッキングコードが正しく生成されるか
   - ヒートマップ/ファネル分析が表示されるか

#### 5.2 トラッキングコードの確認

プロジェクト詳細ページで生成されるトラッキングコードのURLが、本番環境のドメインを指しているか確認してください。

### 6. 本番環境での注意事項

#### 6.1 セキュリティ

- `SUPABASE_SERVICE_ROLE_KEY`は絶対に公開しないでください
- 環境変数はVercelのダッシュボードでのみ管理してください

#### 6.2 パフォーマンス

- Vercelの無料プランには制限があります（月100GBの帯域幅など）
- トラフィックが多い場合は、有料プランを検討してください

#### 6.3 データバックアップ

- 定期的にSupabaseのデータをバックアップすることを推奨します
- Supabaseダッシュボードから手動でエクスポート可能

## トラブルシューティング

### デプロイエラー

- ビルドログを確認してエラーを特定
- 環境変数が正しく設定されているか確認
- `package.json`の依存関係が正しいか確認

### 認証エラー

- SupabaseのURL設定を確認
- Redirect URLsが正しく設定されているか確認

### データベースエラー

- RLSポリシーが正しく設定されているか確認
- マイグレーションが全て実行されているか確認

## 次のステップ

デプロイ後は以下を検討してください：

1. **カスタムドメインの設定**
2. **SSL証明書の確認**（Vercelが自動で設定）
3. **監視とアラートの設定**
4. **パフォーマンス最適化**

