-- =============================================
-- Add Project Members Table (プロジェクトメンバー管理)
-- =============================================
-- 組織ベースからプロジェクトベースのメンバー管理に変更

-- =============================================
-- 1. Project Members Table (プロジェクトメンバー)
-- =============================================
CREATE TYPE project_role AS ENUM ('owner', 'viewer');

CREATE TABLE IF NOT EXISTS project_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role project_role NOT NULL DEFAULT 'viewer',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- 同じユーザーが同じプロジェクトに重複して登録されないように
    UNIQUE (project_id, user_id)
);

-- インデックス
CREATE INDEX idx_project_members_project_id ON project_members(project_id);
CREATE INDEX idx_project_members_user_id ON project_members(user_id);
CREATE INDEX idx_project_members_role ON project_members(role);

-- RLS
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;

-- ポリシー1: ユーザーは自分のメンバーシップを閲覧可能
CREATE POLICY "Users can view own membership" ON project_members
    FOR SELECT USING (user_id = auth.uid());

-- ポリシー2: プロジェクトのメンバーは同じプロジェクトの他のメンバーも閲覧可能
CREATE POLICY "Project members can view same project members" ON project_members
    FOR SELECT USING (
        -- 自分自身のレコード
        user_id = auth.uid()
        OR
        -- 同じプロジェクトのメンバー（自分がメンバーである場合のみ）
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = project_members.project_id
            AND pm.user_id = auth.uid()
        )
    );

-- ポリシー3: プロジェクトのオーナーはメンバーを追加・更新・削除可能
CREATE POLICY "Project owners can manage members" ON project_members
    FOR ALL USING (
        -- 自分自身のレコードで、かつオーナーである場合
        (user_id = auth.uid() AND role = 'owner')
        OR
        -- 同じプロジェクトのオーナーである場合
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = project_members.project_id
            AND pm.user_id = auth.uid()
            AND pm.role = 'owner'
        )
    );

-- =============================================
-- 2. Update Projects Table RLS Policies
-- =============================================
-- 既存のプロジェクトRLSポリシーを削除
DROP POLICY IF EXISTS "Organization members can view projects" ON projects;
DROP POLICY IF EXISTS "Organization members can create projects" ON projects;
DROP POLICY IF EXISTS "Organization members can update projects" ON projects;
DROP POLICY IF EXISTS "Organization members can delete projects" ON projects;
DROP POLICY IF EXISTS "Users can view own projects" ON projects;
DROP POLICY IF EXISTS "Users can create projects" ON projects;
DROP POLICY IF EXISTS "Users can update own projects" ON projects;
DROP POLICY IF EXISTS "Users can delete own projects" ON projects;

-- 新しいポリシー: 自分が作成したプロジェクト、またはproject_membersに含まれているプロジェクトを閲覧可能
CREATE POLICY "Users can view accessible projects" ON projects
    FOR SELECT USING (
        -- 自分が作成したプロジェクト
        user_id = auth.uid()
        OR
        -- project_membersに自分が含まれているプロジェクト
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = projects.id
            AND pm.user_id = auth.uid()
        )
    );

-- プロジェクト作成: 認証済みユーザーは誰でも作成可能（作成者が自動的にオーナーになる）
CREATE POLICY "Authenticated users can create projects" ON projects
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- プロジェクト更新: 作成者またはオーナーメンバーのみ
CREATE POLICY "Project owners can update projects" ON projects
    FOR UPDATE USING (
        -- 自分が作成したプロジェクト
        user_id = auth.uid()
        OR
        -- project_membersでオーナー権限を持っている
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = projects.id
            AND pm.user_id = auth.uid()
            AND pm.role = 'owner'
        )
    );

-- プロジェクト削除: 作成者のみ
CREATE POLICY "Project creators can delete projects" ON projects
    FOR DELETE USING (user_id = auth.uid());

-- =============================================
-- 3. Migrate Existing Data
-- =============================================
-- 既存のプロジェクト作成者をproject_membersに追加（オーナーとして）
INSERT INTO project_members (project_id, user_id, role)
SELECT id, user_id, 'owner'::project_role
FROM projects
WHERE user_id IS NOT NULL
ON CONFLICT (project_id, user_id) DO NOTHING;

-- =============================================
-- 4. Helper Functions
-- =============================================
-- プロジェクト作成時に作成者を自動的にオーナーとして追加する関数
CREATE OR REPLACE FUNCTION add_project_owner_on_create()
RETURNS TRIGGER AS $$
BEGIN
    -- プロジェクト作成者をオーナーとして追加
    INSERT INTO project_members (project_id, user_id, role)
    VALUES (NEW.id, NEW.user_id, 'owner'::project_role)
    ON CONFLICT (project_id, user_id) DO NOTHING;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- トリガー: プロジェクト作成時に自動的にオーナーを追加
DROP TRIGGER IF EXISTS on_project_created_add_owner ON projects;
CREATE TRIGGER on_project_created_add_owner
    AFTER INSERT ON projects
    FOR EACH ROW
    EXECUTE FUNCTION add_project_owner_on_create();

-- =============================================
-- 5. Update Event Definitions RLS Policies
-- =============================================
-- 既存のイベント定義RLSポリシーを削除
DROP POLICY IF EXISTS "Organization members can manage event definitions" ON event_definitions;

-- 新しいポリシー: プロジェクトメンバーはイベント定義を閲覧・管理可能
CREATE POLICY "Project members can manage event definitions" ON event_definitions
    FOR ALL USING (
        -- プロジェクトの作成者
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = event_definitions.project_id
            AND projects.user_id = auth.uid()
        )
        OR
        -- project_membersに含まれている（オーナーまたはビューアー）
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = event_definitions.project_id
            AND pm.user_id = auth.uid()
        )
    );

