-- =============================================
-- Fix Profiles RLS for Member Invitations
-- =============================================
-- メンバー招待機能で他のユーザーのプロファイルを検索できるようにする
-- セキュリティを考慮して、専用の関数を作成

-- ヘルパー関数: メールアドレスからユーザーIDを取得（メンバー招待用）
-- この関数はRLSをバイパスして、メールアドレスからユーザーIDのみを返す
CREATE OR REPLACE FUNCTION get_user_id_by_email(p_email TEXT)
RETURNS UUID AS $$
DECLARE
  v_user_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM profiles
  WHERE email = p_email
  LIMIT 1;
  
  RETURN v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 注意: この関数はSECURITY DEFINERなので、RLSをバイパスします
-- メールアドレスからユーザーIDのみを返すため、プライバシーを保護します

