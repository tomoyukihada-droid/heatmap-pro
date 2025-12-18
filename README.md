# HeatmapPro - ヒートマップ & ファネル分析ツール

Webサイトのユーザー行動を可視化するSaaS型ヒートマップおよびファネル分析ツールです。

## 機能

### ヒートマップ分析
- **クリックマップ**: ユーザーがクリックした場所を座標でヒートマップ表示
- **スクロールマップ（読了率）**: ページのどの位置までスクロールされたかを色分け表示
- **アテンションマップ（熟読率）**: 特定のセクションでの滞在時間を計測・表示

### ファネル分析
- ユーザー定義のステップごとのコンバージョン計測
- ページ閲覧、クリック、フォーム送信、カスタムイベントに対応
- 離脱率をグラフで可視化

### 管理機能
- プロジェクト/サイト管理
- トラッキングタグの発行
- デバイス別（PC/スマホ）のデータフィルタリング

## 技術スタック

- **Frontend**: Next.js 15 (App Router), Tailwind CSS v4, Shadcn/UI
- **Backend**: Next.js API Routes (Serverless)
- **Database**: Supabase (PostgreSQL)
- **Visualization**: Recharts, heatmap.js
- **Tracking Script**: Vanilla JavaScript

## セットアップ

### 1. 依存関係のインストール

```bash
cd heatmap-tool
npm install
```

### 2. 環境変数の設定

`.env.local` ファイルを作成し、以下の環境変数を設定してください：

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_TRACKER_URL=http://localhost:3000/tracker.js
```

### 3. データベースのセットアップ

Supabaseプロジェクトを作成し、`supabase/migrations/001_initial_schema.sql` のSQLを実行してテーブルを作成してください。

### 4. 開発サーバーの起動

```bash
npm run dev
```

http://localhost:3000 でアプリケーションにアクセスできます。

## トラッキングタグの設置

1. ダッシュボードでプロジェクトを作成
2. 発行されたトラッキングコードをコピー
3. 対象サイトの `<head>` タグ内に貼り付け

```html
<!-- Heatmap Tracking Code -->
<script src="https://your-domain.com/tracker.js" data-tracking-id="YOUR_TRACKING_ID" defer></script>
```

## ディレクトリ構造

```
heatmap-tool/
├── public/
│   └── tracker.js          # トラッキングスクリプト
├── src/
│   ├── app/
│   │   ├── (auth)/          # 認証ページ
│   │   ├── (dashboard)/     # ダッシュボード
│   │   ├── api/             # APIエンドポイント
│   │   └── page.tsx         # ランディングページ
│   ├── components/
│   │   ├── dashboard/       # ダッシュボードコンポーネント
│   │   ├── funnel/          # ファネル分析コンポーネント
│   │   ├── heatmap/         # ヒートマップコンポーネント
│   │   ├── projects/        # プロジェクト管理コンポーネント
│   │   └── ui/              # UIコンポーネント（Shadcn）
│   ├── lib/
│   │   └── supabase/        # Supabaseクライアント
│   └── types/
│       └── database.ts      # 型定義
└── supabase/
    └── migrations/          # データベースマイグレーション
```

## トラッキングスクリプトの機能

- セッションID/訪問者IDの自動生成・管理
- クリックイベントの座標取得（正規化座標対応）
- スクロール深度の計測
- アテンション（滞在時間）の計測
- フォーム送信の追跡
- カスタムイベントのサポート

### カスタムイベントの送信

```javascript
// トラッキングスクリプト設置後
HeatmapTracker.track('purchase_complete', {
  product_id: '12345',
  price: 1980
});
```

## 注意事項

### データ量への対策
ヒートマップツールはデータ量が膨大になります。本番環境では以下を検討してください：
- イベントのサンプリング
- Redisなどのキャッシュ層の追加
- 古いデータの定期削除（`cleanup_old_events`関数を活用）

### iframeの制約
管理画面で対象サイトを表示する際、`X-Frame-Options`等のセキュリティ制限で表示できないサイトがあります。その場合：
- スクリーンショット（Puppeteerで取得）を背景画像として利用
- ヒートマップデータは正常に表示されます

## ライセンス

MIT License
