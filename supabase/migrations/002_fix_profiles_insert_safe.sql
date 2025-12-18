-- =============================================
-- Fix: Add INSERT policy for profiles table (Safe Version)
-- =============================================

-- 既存のINSERTポリシーを削除（存在する場合）
DROP POLICY IF EXISTS "Allow trigger to insert profiles" ON profiles;

-- トリガー関数によるプロファイル作成を許可
CREATE POLICY "Allow trigger to insert profiles" ON profiles
    FOR INSERT WITH CHECK (TRUE);

-- 既存のユーザーがプロファイルを持っていない場合のフォールバック
CREATE OR REPLACE FUNCTION create_profile_for_user(user_id UUID, user_email TEXT)
RETURNS void AS $$
BEGIN
    INSERT INTO profiles (id, email, full_name, avatar_url)
    VALUES (
        user_id,
        user_email,
        NULL,
        NULL
    )
    ON CONFLICT (id) DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

