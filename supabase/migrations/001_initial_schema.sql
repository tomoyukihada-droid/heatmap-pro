-- =============================================
-- Heatmap & Funnel Analysis Tool - Database Schema
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- 1. Profiles Table (Supabase Auth連携)
-- =============================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- RLS (Row Level Security) を有効化
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- ユーザーは自分のプロファイルのみ閲覧・更新可能
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- =============================================
-- 2. Projects Table (サイト/プロジェクト管理)
-- =============================================
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    domain TEXT NOT NULL,
    tracking_id TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    settings JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- インデックス
CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_tracking_id ON projects(tracking_id);
CREATE INDEX idx_projects_domain ON projects(domain);

-- RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own projects" ON projects
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create projects" ON projects
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own projects" ON projects
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own projects" ON projects
    FOR DELETE USING (auth.uid() = user_id);

-- =============================================
-- 3. Sessions Table (訪問者セッション)
-- =============================================
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL, -- クライアント側で生成されたセッションID
    visitor_id TEXT, -- 永続的な訪問者ID（localStorage）
    user_agent TEXT,
    device_type TEXT CHECK (device_type IN ('desktop', 'mobile', 'tablet')),
    screen_width INTEGER,
    screen_height INTEGER,
    viewport_width INTEGER,
    viewport_height INTEGER,
    referrer TEXT,
    landing_page TEXT,
    country TEXT,
    city TEXT,
    ip_address INET,
    started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    ended_at TIMESTAMPTZ,
    is_bot BOOLEAN DEFAULT FALSE
);

-- インデックス
CREATE INDEX idx_sessions_project_id ON sessions(project_id);
CREATE INDEX idx_sessions_session_id ON sessions(session_id);
CREATE INDEX idx_sessions_visitor_id ON sessions(visitor_id);
CREATE INDEX idx_sessions_started_at ON sessions(started_at);
CREATE INDEX idx_sessions_device_type ON sessions(device_type);

-- RLS
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- プロジェクトオーナーのみセッションを閲覧可能
CREATE POLICY "Project owners can view sessions" ON sessions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM projects 
            WHERE projects.id = sessions.project_id 
            AND projects.user_id = auth.uid()
        )
    );

-- トラッキング用: サービスロールでの挿入を許可
CREATE POLICY "Service role can insert sessions" ON sessions
    FOR INSERT WITH CHECK (TRUE);

-- =============================================
-- 4. Events Table (イベントログ)
-- =============================================
CREATE TYPE event_type AS ENUM (
    'pageview',      -- ページビュー
    'click',         -- クリック
    'scroll',        -- スクロール
    'mousemove',     -- マウス移動（アテンション計測用）
    'attention',     -- 滞在時間（セクション別）
    'form_submit',   -- フォーム送信
    'form_focus',    -- フォームフォーカス
    'custom'         -- カスタムイベント
);

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    type event_type NOT NULL,
    page_url TEXT NOT NULL,
    page_path TEXT, -- URLのパス部分のみ
    page_title TEXT,
    
    -- イベント固有データ (JSONB)
    -- click: { x, y, element_id, element_class, element_tag, element_text, normalized_x, normalized_y }
    -- scroll: { depth_percent, max_depth_percent, viewport_height, document_height }
    -- attention: { section_id, duration_ms, viewport_time_ms }
    -- pageview: { referrer, load_time_ms }
    -- form_submit: { form_id, form_name, success }
    -- custom: { event_name, properties }
    data JSONB DEFAULT '{}'::JSONB NOT NULL,
    
    -- 正規化された座標（ヒートマップ用、0-1の範囲）
    normalized_x REAL,
    normalized_y REAL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- パーティション用に created_at でインデックス（大量データ対策）
CREATE INDEX idx_events_session_id ON events(session_id);
CREATE INDEX idx_events_type ON events(type);
CREATE INDEX idx_events_page_url ON events(page_url);
CREATE INDEX idx_events_page_path ON events(page_path);
CREATE INDEX idx_events_created_at ON events(created_at);
CREATE INDEX idx_events_type_created_at ON events(type, created_at);

-- GINインデックス（JSONB検索用）
CREATE INDEX idx_events_data ON events USING GIN (data);

-- RLS
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- プロジェクトオーナーのみイベントを閲覧可能
CREATE POLICY "Project owners can view events" ON events
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM sessions
            JOIN projects ON projects.id = sessions.project_id
            WHERE sessions.id = events.session_id
            AND projects.user_id = auth.uid()
        )
    );

-- トラッキング用: サービスロールでの挿入を許可
CREATE POLICY "Service role can insert events" ON events
    FOR INSERT WITH CHECK (TRUE);

-- =============================================
-- 5. Funnels Table (ファネル定義)
-- =============================================
CREATE TABLE IF NOT EXISTS funnels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- インデックス
CREATE INDEX idx_funnels_project_id ON funnels(project_id);

-- RLS
ALTER TABLE funnels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Project owners can manage funnels" ON funnels
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM projects 
            WHERE projects.id = funnels.project_id 
            AND projects.user_id = auth.uid()
        )
    );

-- =============================================
-- 6. Funnel Steps Table (ファネルステップ)
-- =============================================
CREATE TYPE step_type AS ENUM (
    'pageview',     -- ページ閲覧
    'click',        -- クリック（要素指定）
    'form_submit',  -- フォーム送信
    'custom'        -- カスタムイベント
);

CREATE TABLE IF NOT EXISTS funnel_steps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    funnel_id UUID NOT NULL REFERENCES funnels(id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL,
    name TEXT NOT NULL,
    type step_type NOT NULL,
    
    -- ステップの条件 (JSONB)
    -- pageview: { url_pattern, url_match_type: 'exact' | 'contains' | 'regex' }
    -- click: { element_selector, element_text }
    -- form_submit: { form_id, form_name }
    -- custom: { event_name, properties }
    conditions JSONB DEFAULT '{}'::JSONB NOT NULL,
    
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- 同じファネル内でステップ順序は一意
    UNIQUE (funnel_id, step_order)
);

-- インデックス
CREATE INDEX idx_funnel_steps_funnel_id ON funnel_steps(funnel_id);

-- RLS
ALTER TABLE funnel_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Project owners can manage funnel steps" ON funnel_steps
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM funnels
            JOIN projects ON projects.id = funnels.project_id
            WHERE funnels.id = funnel_steps.funnel_id
            AND projects.user_id = auth.uid()
        )
    );

-- =============================================
-- 7. Pages Table (ページ情報キャッシュ)
-- =============================================
CREATE TABLE IF NOT EXISTS pages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    path TEXT NOT NULL,
    title TEXT,
    screenshot_url TEXT, -- スクリーンショット保存先
    document_height INTEGER, -- ドキュメントの高さ
    last_captured_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    UNIQUE (project_id, path)
);

-- インデックス
CREATE INDEX idx_pages_project_id ON pages(project_id);
CREATE INDEX idx_pages_path ON pages(path);

-- RLS
ALTER TABLE pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Project owners can manage pages" ON pages
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM projects 
            WHERE projects.id = pages.project_id 
            AND projects.user_id = auth.uid()
        )
    );

-- =============================================
-- Functions & Triggers
-- =============================================

-- 更新時のタイムスタンプ自動更新
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 各テーブルにトリガー適用
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_funnels_updated_at
    BEFORE UPDATE ON funnels
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pages_updated_at
    BEFORE UPDATE ON pages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 新規ユーザー作成時にプロファイルを自動作成
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO profiles (id, email, full_name, avatar_url)
    VALUES (
        NEW.id,
        NEW.email,
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'avatar_url'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- auth.users に対するトリガー
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- =============================================
-- Aggregation Views (分析用ビュー)
-- =============================================

-- ページ別クリック数ビュー
CREATE OR REPLACE VIEW page_click_stats AS
SELECT 
    s.project_id,
    e.page_path,
    COUNT(*) as total_clicks,
    COUNT(DISTINCT e.session_id) as unique_sessions,
    DATE(e.created_at) as date
FROM events e
JOIN sessions s ON s.id = e.session_id
WHERE e.type = 'click'
GROUP BY s.project_id, e.page_path, DATE(e.created_at);

-- スクロール深度統計ビュー
CREATE OR REPLACE VIEW scroll_depth_stats AS
SELECT 
    s.project_id,
    e.page_path,
    CASE 
        WHEN (e.data->>'max_depth_percent')::INTEGER <= 25 THEN '0-25%'
        WHEN (e.data->>'max_depth_percent')::INTEGER <= 50 THEN '26-50%'
        WHEN (e.data->>'max_depth_percent')::INTEGER <= 75 THEN '51-75%'
        ELSE '76-100%'
    END as depth_range,
    COUNT(DISTINCT e.session_id) as session_count,
    DATE(e.created_at) as date
FROM events e
JOIN sessions s ON s.id = e.session_id
WHERE e.type = 'scroll' 
AND e.data->>'max_depth_percent' IS NOT NULL
GROUP BY s.project_id, e.page_path, depth_range, DATE(e.created_at);

-- =============================================
-- Cleanup: 古いデータの自動削除（オプション）
-- =============================================

-- 30日以上前のイベントを削除する関数（定期実行用）
CREATE OR REPLACE FUNCTION cleanup_old_events(days_to_keep INTEGER DEFAULT 30)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM events 
    WHERE created_at < NOW() - (days_to_keep || ' days')::INTERVAL;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- Seed Data for Testing (開発環境用)
-- =============================================

-- コメントアウト: 本番環境では使用しない
-- INSERT INTO profiles (id, email, full_name) VALUES
-- ('00000000-0000-0000-0000-000000000001', 'test@example.com', 'Test User');

