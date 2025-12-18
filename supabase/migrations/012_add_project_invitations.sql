-- =============================================
-- Add Project Invitations Table (プロジェクト招待機能)
-- =============================================
-- 新規ユーザーを招待するためのテーブル

CREATE TABLE IF NOT EXISTS project_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role project_role NOT NULL DEFAULT 'viewer',
    invited_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired')),
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '7 days') NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    accepted_at TIMESTAMPTZ,
    
    -- 同じプロジェクトに同じメールアドレスで重複招待を防ぐ
    UNIQUE (project_id, email, status) DEFERRABLE INITIALLY DEFERRED
);

-- インデックス
CREATE INDEX idx_project_invitations_project_id ON project_invitations(project_id);
CREATE INDEX idx_project_invitations_email ON project_invitations(email);
CREATE INDEX idx_project_invitations_token ON project_invitations(token);
CREATE INDEX idx_project_invitations_status ON project_invitations(status);

-- RLS
ALTER TABLE project_invitations ENABLE ROW LEVEL SECURITY;

-- ポリシー1: プロジェクトのメンバーは招待を閲覧可能
CREATE POLICY "Project members can view invitations" ON project_invitations
    FOR SELECT USING (
        -- プロジェクトの作成者
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_invitations.project_id
            AND projects.user_id = auth.uid()
        )
        OR
        -- project_membersに含まれている
        EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = project_invitations.project_id
            AND pm.user_id = auth.uid()
        )
    );

-- ポリシー2: プロジェクトのオーナーは招待を作成可能
CREATE POLICY "Project owners can create invitations" ON project_invitations
    FOR INSERT WITH CHECK (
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

-- ポリシー3: 招待されたユーザーは自分の招待を閲覧・更新可能（トークン経由）
-- 注意: トークン検証はアプリケーション層で行うため、ここでは簡易的に実装
CREATE POLICY "Invited users can view own invitation" ON project_invitations
    FOR SELECT USING (
        -- メールアドレスが一致し、かつ認証済みユーザーのメールアドレスと一致
        email = (SELECT email FROM profiles WHERE id = auth.uid())
    );

-- ポリシー4: 招待されたユーザーは自分の招待を承認可能
CREATE POLICY "Invited users can accept own invitation" ON project_invitations
    FOR UPDATE USING (
        email = (SELECT email FROM profiles WHERE id = auth.uid())
        AND status = 'pending'
        AND expires_at > NOW()
    );

-- =============================================
-- Helper Function: Accept Invitation
-- =============================================
-- 招待を承認してproject_membersに追加する関数
CREATE OR REPLACE FUNCTION accept_project_invitation(p_token TEXT, p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_invitation project_invitations%ROWTYPE;
    v_user_email TEXT;
BEGIN
    -- ユーザーのメールアドレスを取得
    SELECT email INTO v_user_email
    FROM profiles
    WHERE id = p_user_id;

    IF v_user_email IS NULL THEN
        RETURN FALSE;
    END IF;

    -- 招待を取得
    SELECT * INTO v_invitation
    FROM project_invitations
    WHERE token = p_token
    AND email = v_user_email
    AND status = 'pending'
    AND expires_at > NOW()
    LIMIT 1;

    IF v_invitation IS NULL THEN
        RETURN FALSE;
    END IF;

    -- project_membersに追加
    INSERT INTO project_members (project_id, user_id, role)
    VALUES (v_invitation.project_id, p_user_id, v_invitation.role)
    ON CONFLICT (project_id, user_id) DO NOTHING;

    -- 招待を承認済みに更新
    UPDATE project_invitations
    SET status = 'accepted',
        accepted_at = NOW()
    WHERE id = v_invitation.id;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- Trigger: Auto-accept invitations on user signup
-- =============================================
-- ユーザーがサインアップした時に、該当する招待を自動承認
CREATE OR REPLACE FUNCTION auto_accept_invitations_on_signup()
RETURNS TRIGGER AS $$
DECLARE
    v_invitation project_invitations%ROWTYPE;
BEGIN
    -- 新規ユーザーのメールアドレスに一致する保留中の招待を取得
    FOR v_invitation IN
        SELECT * FROM project_invitations
        WHERE email = NEW.email
        AND status = 'pending'
        AND expires_at > NOW()
    LOOP
        -- project_membersに追加
        INSERT INTO project_members (project_id, user_id, role)
        VALUES (v_invitation.project_id, NEW.id, v_invitation.role)
        ON CONFLICT (project_id, user_id) DO NOTHING;

        -- 招待を承認済みに更新
        UPDATE project_invitations
        SET status = 'accepted',
            accepted_at = NOW()
        WHERE id = v_invitation.id;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- トリガー: プロファイル作成時に自動承認
DROP TRIGGER IF EXISTS on_profile_created_auto_accept_invitations ON profiles;
CREATE TRIGGER on_profile_created_auto_accept_invitations
    AFTER INSERT ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION auto_accept_invitations_on_signup();

