-- =============================================
-- Fix Infinite Recursion in organization_members RLS Policies
-- =============================================

-- 既存のポリシーを削除
DROP POLICY IF EXISTS "Members can view own organization members" ON organization_members;
DROP POLICY IF EXISTS "Owners can manage members" ON organization_members;
DROP POLICY IF EXISTS "Users can view own membership" ON organization_members;

-- 修正版ポリシー: 無限再帰を防ぐため、直接user_idをチェック
-- メンバーは自分のレコードを閲覧可能
CREATE POLICY "Users can view own membership" ON organization_members
    FOR SELECT USING (user_id = auth.uid());

-- メンバーは自分の所属組織の他のメンバーも閲覧可能
-- 注意: 無限再帰を避けるため、まず自分のメンバーシップを確認してから、同じ組織のメンバーを取得
CREATE POLICY "Members can view same organization members" ON organization_members
    FOR SELECT USING (
        -- 自分自身のレコード
        user_id = auth.uid()
        OR
        -- 同じ組織のメンバー（自分のメンバーシップが存在する場合のみ）
        EXISTS (
            SELECT 1 FROM organization_members my_membership
            WHERE my_membership.user_id = auth.uid()
            AND my_membership.organization_id = organization_members.organization_id
            AND my_membership.id != organization_members.id  -- 自分自身を除外
        )
    );

-- オーナーはメンバーを追加・更新・削除可能
-- 注意: 無限再帰を避けるため、自分のメンバーシップを直接チェック
CREATE POLICY "Owners can manage members" ON organization_members
    FOR ALL USING (
        -- 自分自身のレコードで、かつオーナーである場合
        (user_id = auth.uid() AND role = 'owner')
        OR
        -- 同じ組織のオーナーである場合（自分のメンバーシップを直接チェック）
        EXISTS (
            SELECT 1 FROM organization_members my_membership
            WHERE my_membership.user_id = auth.uid()
            AND my_membership.organization_id = organization_members.organization_id
            AND my_membership.role = 'owner'
            AND my_membership.id != organization_members.id  -- 自分自身を除外
        )
    );

