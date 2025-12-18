-- =============================================
-- Fix Project Delete Policy (プロジェクト削除ポリシーの修正)
-- =============================================
-- オーナーメンバーもプロジェクトを削除できるようにする

-- 既存のポリシーを削除
DROP POLICY IF EXISTS "Project creators can delete projects" ON projects;

-- 新しいポリシー: プロジェクトの作成者またはオーナーメンバーが削除可能
CREATE POLICY "Project owners can delete projects" ON projects
    FOR DELETE USING (
        -- プロジェクトの作成者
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

