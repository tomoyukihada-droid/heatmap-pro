-- =============================================
-- Migrate Existing Users to Organizations
-- =============================================

-- 既存ユーザー全員にデフォルト組織を作成
DO $$
DECLARE
    user_record RECORD;
    org_id UUID;
BEGIN
    FOR user_record IN 
        SELECT id, email, raw_user_meta_data
        FROM auth.users
        WHERE id NOT IN (SELECT user_id FROM organization_members)
    LOOP
        -- 組織を作成
        SELECT create_organization_for_existing_user(
            user_record.id,
            COALESCE(user_record.raw_user_meta_data->>'full_name', 'My Organization')
        ) INTO org_id;
        
        -- 既存のプロジェクトを組織に移行
        UPDATE projects
        SET organization_id = org_id
        WHERE user_id = user_record.id
        AND organization_id IS NULL;
    END LOOP;
END $$;

