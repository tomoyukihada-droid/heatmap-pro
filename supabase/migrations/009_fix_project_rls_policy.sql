-- =============================================
-- Fix Project RLS Policy (プロジェクトRLSポリシーの修正)
-- =============================================
-- プロジェクト作成直後に表示されない問題を修正

-- 既存のポリシーを削除して再作成
DROP POLICY IF EXISTS "Users can view accessible projects" ON projects;

-- 新しいポリシー: 自分が作成したプロジェクト、またはproject_membersに含まれているプロジェクトを閲覧可能
-- 注意: user_id = auth.uid()を最初にチェックすることで、作成者は即座にアクセス可能
CREATE POLICY "Users can view accessible projects" ON projects
    FOR SELECT USING (
        -- 自分が作成したプロジェクト（最優先）
        user_id = auth.uid()
        OR
        -- project_membersに自分が含まれているプロジェクト
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = projects.id
            AND pm.user_id = auth.uid()
        )
    );

