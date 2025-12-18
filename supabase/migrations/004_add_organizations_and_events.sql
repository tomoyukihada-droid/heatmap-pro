-- =============================================
-- Add Organizations and Event Definitions
-- =============================================

-- =============================================
-- 1. Organizations Table (組織)
-- =============================================
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL, -- URL-friendly identifier
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- インデックス
CREATE INDEX idx_organizations_slug ON organizations(slug);

-- RLS（ポリシーはorganization_membersテーブル作成後に追加）
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- =============================================
-- 2. Organization Members Table (組織メンバー)
-- =============================================
CREATE TYPE member_role AS ENUM ('owner', 'member');

CREATE TABLE IF NOT EXISTS organization_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role member_role NOT NULL DEFAULT 'member',
    invited_by UUID REFERENCES profiles(id),
    joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- 1ユーザーは1組織に1回だけ参加可能
    UNIQUE (organization_id, user_id)
);

-- インデックス
CREATE INDEX idx_organization_members_org_id ON organization_members(organization_id);
CREATE INDEX idx_organization_members_user_id ON organization_members(user_id);
CREATE INDEX idx_organization_members_role ON organization_members(role);

-- RLS
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;

-- メンバーは自分の所属組織のメンバー一覧を閲覧可能
-- 注意: 無限再帰を避けるため、直接user_idをチェック
CREATE POLICY "Members can view own organization members" ON organization_members
    FOR SELECT USING (
        user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM organization_members om
            WHERE om.organization_id = organization_members.organization_id
            AND om.user_id = auth.uid()
            AND om.id != organization_members.id  -- 自分自身を除外して無限再帰を防ぐ
        )
    );

-- オーナーはメンバーを追加・更新・削除可能
CREATE POLICY "Owners can manage members" ON organization_members
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_id = organization_members.organization_id
            AND user_id = auth.uid()
            AND role = 'owner'
        )
    );

-- メンバーは自分のレコードを閲覧可能
CREATE POLICY "Users can view own membership" ON organization_members
    FOR SELECT USING (user_id = auth.uid());

-- =============================================
-- 2-1. Organizations Table Policies (組織テーブルのポリシー)
-- =============================================
-- organization_membersテーブル作成後にポリシーを追加

-- 組織メンバーは自分の組織を閲覧可能
CREATE POLICY "Members can view own organization" ON organizations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_members.organization_id = organizations.id
            AND organization_members.user_id = auth.uid()
        )
    );

-- オーナーは組織を更新可能
CREATE POLICY "Owners can update organization" ON organizations
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_members.organization_id = organizations.id
            AND organization_members.user_id = auth.uid()
            AND organization_members.role = 'owner'
        )
    );

-- =============================================
-- 3. Update Projects Table (プロジェクトに組織を紐付け)
-- =============================================
-- 既存のprojectsテーブルにorganization_idを追加
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;

-- インデックス
CREATE INDEX IF NOT EXISTS idx_projects_organization_id ON projects(organization_id);

-- 既存のプロジェクトを移行するための関数
-- 注意: 既存のuser_idベースのプロジェクトは、ユーザーのデフォルト組織に移行する必要があります
-- これは手動で実行する必要があります

-- RLSポリシーを更新（組織メンバーがプロジェクトを閲覧可能）
DROP POLICY IF EXISTS "Users can view own projects" ON projects;
DROP POLICY IF EXISTS "Users can create projects" ON projects;
DROP POLICY IF EXISTS "Users can update own projects" ON projects;
DROP POLICY IF EXISTS "Users can delete own projects" ON projects;

-- 組織メンバーは所属組織のプロジェクトを閲覧可能
CREATE POLICY "Organization members can view projects" ON projects
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_members.organization_id = projects.organization_id
            AND organization_members.user_id = auth.uid()
        )
        OR user_id = auth.uid() -- 後方互換性: 個人プロジェクトも閲覧可能
    );

-- 組織メンバーはプロジェクトを作成可能
CREATE POLICY "Organization members can create projects" ON projects
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_members.organization_id = projects.organization_id
            AND organization_members.user_id = auth.uid()
        )
        OR user_id = auth.uid() -- 後方互換性
    );

-- 組織メンバーはプロジェクトを更新可能
CREATE POLICY "Organization members can update projects" ON projects
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_members.organization_id = projects.organization_id
            AND organization_members.user_id = auth.uid()
        )
        OR user_id = auth.uid() -- 後方互換性
    );

-- オーナーとメンバーはプロジェクトを削除可能（メンバーも削除可能とする）
CREATE POLICY "Organization members can delete projects" ON projects
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_members.organization_id = projects.organization_id
            AND organization_members.user_id = auth.uid()
            AND organization_members.role = 'owner'
        )
        OR user_id = auth.uid() -- 後方互換性: 個人プロジェクトのオーナーは削除可能
    );

-- =============================================
-- 4. Event Definitions Table (イベント定義)
-- =============================================
CREATE TYPE trigger_type AS ENUM ('click', 'pageview', 'form_submit', 'custom');

CREATE TABLE IF NOT EXISTS event_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL, -- イベント名（例: 「購入ボタンクリック」）
    trigger_type trigger_type NOT NULL,
    selector TEXT, -- CSSセレクタ（例: '#submit-btn', '.buy-button'）
    path_match TEXT, -- URLパス条件（例: '/products/*', '/checkout'）
    path_match_type TEXT DEFAULT 'exact' CHECK (path_match_type IN ('exact', 'contains', 'starts_with', 'regex')), -- マッチタイプ
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- インデックス
CREATE INDEX idx_event_definitions_project_id ON event_definitions(project_id);
CREATE INDEX idx_event_definitions_trigger_type ON event_definitions(trigger_type);
CREATE INDEX idx_event_definitions_is_active ON event_definitions(is_active);

-- RLS
ALTER TABLE event_definitions ENABLE ROW LEVEL SECURITY;

-- 組織メンバーはイベント定義を閲覧・管理可能
CREATE POLICY "Organization members can manage event definitions" ON event_definitions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM projects
            JOIN organization_members ON organization_members.organization_id = projects.organization_id
            WHERE projects.id = event_definitions.project_id
            AND organization_members.user_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = event_definitions.project_id
            AND projects.user_id = auth.uid()
        )
    );

-- =============================================
-- 5. Update Events Table (イベントに定義IDを追加)
-- =============================================
-- イベントがどの定義にマッチしたかを記録
ALTER TABLE events
ADD COLUMN IF NOT EXISTS event_definition_id UUID REFERENCES event_definitions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_events_event_definition_id ON events(event_definition_id);

-- =============================================
-- 6. Functions & Triggers
-- =============================================

-- 組織の更新タイムスタンプ
CREATE TRIGGER update_organizations_updated_at
    BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- イベント定義の更新タイムスタンプ
CREATE TRIGGER update_event_definitions_updated_at
    BEFORE UPDATE ON event_definitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- 7. Helper Functions
-- =============================================

-- ユーザーのデフォルト組織を作成する関数
CREATE OR REPLACE FUNCTION create_default_organization_for_user()
RETURNS TRIGGER AS $$
DECLARE
    org_slug TEXT;
    org_id UUID;
BEGIN
    -- ユーザーのメールアドレスからスラッグを生成
    org_slug := lower(regexp_replace(NEW.email, '[^a-z0-9]', '-', 'g')) || '-' || substr(NEW.id::text, 1, 8);
    
    -- 組織を作成
    INSERT INTO organizations (name, slug)
    VALUES (COALESCE(NEW.raw_user_meta_data->>'full_name', 'My Organization'), org_slug)
    RETURNING id INTO org_id;
    
    -- ユーザーをオーナーとして追加
    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (org_id, NEW.id, 'owner');
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 新規ユーザー作成時にデフォルト組織を作成
CREATE TRIGGER on_user_created_create_organization
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION create_default_organization_for_user();

-- 既存ユーザー用: デフォルト組織を作成する関数
CREATE OR REPLACE FUNCTION create_organization_for_existing_user(p_user_id UUID, p_org_name TEXT DEFAULT NULL)
RETURNS UUID AS $$
DECLARE
    user_email TEXT;
    org_slug TEXT;
    org_id UUID;
BEGIN
    -- ユーザーのメールアドレスを取得
    SELECT email INTO user_email FROM auth.users WHERE id = p_user_id;
    
    IF user_email IS NULL THEN
        RAISE EXCEPTION 'User not found';
    END IF;
    
    -- 既に組織に所属している場合はスキップ
    IF EXISTS (SELECT 1 FROM organization_members WHERE user_id = p_user_id) THEN
        SELECT organization_id INTO org_id FROM organization_members WHERE user_id = p_user_id LIMIT 1;
        RETURN org_id;
    END IF;
    
    -- スラッグを生成
    org_slug := lower(regexp_replace(user_email, '[^a-z0-9]', '-', 'g')) || '-' || substr(p_user_id::text, 1, 8);
    
    -- 組織を作成
    INSERT INTO organizations (name, slug)
    VALUES (COALESCE(p_org_name, 'My Organization'), org_slug)
    RETURNING id INTO org_id;
    
    -- ユーザーをオーナーとして追加
    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (org_id, p_user_id, 'owner');
    
    RETURN org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

