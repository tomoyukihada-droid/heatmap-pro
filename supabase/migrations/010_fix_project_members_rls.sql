-- =============================================
-- Fix Infinite Recursion in project_members RLS Policies
-- =============================================
-- 問題: RLSポリシー内でproject_membersを参照すると無限再帰が発生
-- 解決策: セキュリティ定義関数を使用してRLSをバイパス

-- 既存のポリシーをすべて削除
DROP POLICY IF EXISTS "Users can view own membership" ON project_members;
DROP POLICY IF EXISTS "Project members can view same project members" ON project_members;
DROP POLICY IF EXISTS "Project owners can manage members" ON project_members;

-- ヘルパー関数: ユーザーがプロジェクトのメンバーかどうかをチェック（RLSをバイパス）
CREATE OR REPLACE FUNCTION is_project_member(p_project_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = p_project_id
    AND user_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ヘルパー関数: ユーザーがプロジェクトのオーナーかどうかをチェック（RLSをバイパス）
CREATE OR REPLACE FUNCTION is_project_owner_member(p_project_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = p_project_id
    AND user_id = p_user_id
    AND role = 'owner'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ポリシー1: ユーザーは自分のメンバーシップを閲覧可能
CREATE POLICY "Users can view own membership" ON project_members
    FOR SELECT USING (user_id = auth.uid());

-- ポリシー2: プロジェクトのメンバーは同じプロジェクトの他のメンバーも閲覧可能
-- 注意: ヘルパー関数を使用して無限再帰を回避
CREATE POLICY "Project members can view same project members" ON project_members
    FOR SELECT USING (
        -- 自分自身のレコード
        user_id = auth.uid()
        OR
        -- 同じプロジェクトのメンバー（ヘルパー関数を使用）
        is_project_member(project_id, auth.uid())
    );

-- ポリシー3: プロジェクトのオーナーはメンバーを追加・更新・削除可能
CREATE POLICY "Project owners can manage members" ON project_members
    FOR ALL USING (
        -- 自分自身のレコードで、かつオーナーである場合
        (user_id = auth.uid() AND role = 'owner')
        OR
        -- 同じプロジェクトのオーナーである場合（ヘルパー関数を使用）
        is_project_owner_member(project_id, auth.uid())
    );

