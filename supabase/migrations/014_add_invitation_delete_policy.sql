-- =============================================
-- Add Invitation Delete Policy (招待削除ポリシーの追加)
-- =============================================
-- プロジェクトのオーナーが招待を削除（取り消し）できるようにする

-- ポリシー: プロジェクトのオーナーは招待を削除可能
CREATE POLICY "Project owners can delete invitations" ON project_invitations
    FOR DELETE USING (
        -- プロジェクトの作成者
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_invitations.project_id
            AND projects.user_id = auth.uid()
        )
        OR
        -- project_membersでオーナー権限を持っている
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = project_invitations.project_id
            AND pm.user_id = auth.uid()
            AND pm.role = 'owner'
        )
    );

