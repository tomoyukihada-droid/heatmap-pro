-- =============================================
-- Fix Infinite Recursion in organization_members RLS Policies (Version 2)
-- =============================================
-- 問題: RLSポリシー内でorganization_membersを参照すると無限再帰が発生
-- 解決策: ポリシーを簡素化し、直接的なチェックのみを使用

-- 既存のポリシーをすべて削除
DROP POLICY IF EXISTS "Users can view own membership" ON organization_members;
DROP POLICY IF EXISTS "Members can view same organization members" ON organization_members;
DROP POLICY IF EXISTS "Owners can manage members" ON organization_members;
DROP POLICY IF EXISTS "Members can view own organization members" ON organization_members;

-- ヘルパー関数: ユーザーが組織のメンバーかどうかをチェック（RLSをバイパス）
CREATE OR REPLACE FUNCTION is_organization_member(p_organization_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM organization_members
    WHERE organization_id = p_organization_id
    AND user_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ヘルパー関数: ユーザーが組織のオーナーかどうかをチェック（RLSをバイパス）
CREATE OR REPLACE FUNCTION is_organization_owner(p_organization_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM organization_members
    WHERE organization_id = p_organization_id
    AND user_id = p_user_id
    AND role = 'owner'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ポリシー1: ユーザーは自分のメンバーシップを閲覧可能
CREATE POLICY "Users can view own membership" ON organization_members
    FOR SELECT USING (user_id = auth.uid());

-- ポリシー2: ユーザーは自分の所属組織の他のメンバーも閲覧可能
-- 注意: ヘルパー関数を使用して無限再帰を回避
CREATE POLICY "Members can view same organization members" ON organization_members
    FOR SELECT USING (
        -- 自分自身のレコード
        user_id = auth.uid()
        OR
        -- 同じ組織のメンバー（ヘルパー関数を使用）
        is_organization_member(organization_id, auth.uid())
    );

-- ポリシー3: オーナーはメンバーを追加・更新・削除可能
CREATE POLICY "Owners can manage members" ON organization_members
    FOR ALL USING (
        -- 自分自身のレコードで、かつオーナーである場合
        (user_id = auth.uid() AND role = 'owner')
        OR
        -- 同じ組織のオーナーである場合（ヘルパー関数を使用）
        is_organization_owner(organization_id, auth.uid())
    );

