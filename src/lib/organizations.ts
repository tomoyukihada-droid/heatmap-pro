import { createClient } from '@/lib/supabase/server'
import type { Organization, OrganizationMember, Project } from '@/types/database'

/**
 * ユーザーが所属している組織一覧を取得
 */
export async function getUserOrganizations(userId: string) {
  try {
    const supabase = await createClient()
    
    // First, check if user exists in organization_members
    const { data: membersData, error: membersError } = await supabase
      .from('organization_members')
      .select('*')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false })

    if (membersError) {
      // エラーオブジェクトを文字列化してログ出力
      const errorStr = JSON.stringify(membersError, Object.getOwnPropertyNames(membersError))
      console.error('Error fetching organization_members:', errorStr || membersError, {
        message: membersError?.message,
        details: membersError?.details,
        hint: membersError?.hint,
        code: membersError?.code,
        userId,
      })
      return []
    }

    if (!membersData || membersData.length === 0) {
      // User has no organizations - this is OK, return empty array
      return []
    }

    // Get organization IDs
    const organizationIds = membersData.map(m => m.organization_id)

    // Fetch organizations
    const { data: orgsData, error: orgsError } = await supabase
      .from('organizations')
      .select('*')
      .in('id', organizationIds)

    if (orgsError) {
      console.error('Error fetching organizations:', {
        message: orgsError.message,
        details: orgsError.details,
        hint: orgsError.hint,
        code: orgsError.code,
        organizationIds,
      })
      return []
    }

    // Map members to organizations with role
    const orgMap = new Map((orgsData || []).map(org => [org.id, org]))
    
    return membersData
      .map((member) => {
        const org = orgMap.get(member.organization_id)
        if (!org) {
          console.warn('Organization not found for member:', member.id, 'org_id:', member.organization_id)
          return null
        }
        return {
          ...org,
          role: member.role,
          joinedAt: member.joined_at,
        }
      })
      .filter((org): org is Organization & { role: string; joinedAt: string } => org !== null)
  } catch (err) {
    console.error('Unexpected error in getUserOrganizations:', {
      error: err,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
      userId,
    })
    return []
  }
}

/**
 * 組織のメンバー一覧を取得
 */
export async function getOrganizationMembers(organizationId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('organization_members')
    .select(`
      *,
      profiles:user_id (
        id,
        email,
        full_name,
        avatar_url
      )
    `)
    .eq('organization_id', organizationId)
    .order('joined_at', { ascending: false })

  if (error) {
    console.error('Error fetching members:', error)
    return []
  }

  return data || []
}

/**
 * ユーザーが組織のメンバーかどうかをチェック
 */
export async function isOrganizationMember(
  organizationId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('organization_members')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('user_id', userId)
    .single()

  return !error && !!data
}

/**
 * ユーザーが組織のオーナーかどうかをチェック
 */
export async function isOrganizationOwner(
  organizationId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', userId)
    .single()

  return !error && data?.role === 'owner'
}

/**
 * プロジェクトへのアクセス権限をチェック
 */
export async function canAccessProject(
  projectId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient()
  
  // プロジェクトを取得
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('organization_id, user_id')
    .eq('id', projectId)
    .single()

  if (projectError || !project) {
    return false
  }

  // 個人プロジェクトの場合
  if (project.user_id === userId) {
    return true
  }

  // 組織プロジェクトの場合
  if (project.organization_id) {
    return await isOrganizationMember(project.organization_id, userId)
  }

  return false
}

/**
 * プロジェクトの所属組織を取得
 */
export async function getProjectOrganization(projectId: string) {
  const supabase = await createClient()
  
  const { data: project, error } = await supabase
    .from('projects')
    .select('organization_id, organizations (*)')
    .eq('id', projectId)
    .single()

  if (error || !project) {
    return null
  }

  return (project as unknown as { organizations: Organization | null }).organizations
}

