import { createClient } from '@/lib/supabase/server'
import type { Project, ProjectMember, Profile } from '@/types/database'

/**
 * ユーザーがプロジェクトにアクセス可能かチェック
 */
export async function canAccessProject(
  projectId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient()
  
  // プロジェクトを取得
  const { data: project } = await supabase
    .from('projects')
    .select('user_id')
    .eq('id', projectId)
    .single()

  if (!project) {
    return false
  }

  // 作成者の場合
  if (project.user_id === userId) {
    return true
  }

  // project_membersに含まれているかチェック
  const { data: member } = await supabase
    .from('project_members')
    .select('id')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .single()

  return !!member
}

/**
 * ユーザーがプロジェクトのオーナーかチェック
 */
export async function isProjectOwner(
  projectId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient()
  
  // プロジェクトの作成者かチェック
  const { data: project } = await supabase
    .from('projects')
    .select('user_id')
    .eq('id', projectId)
    .single()

  if (project?.user_id === userId) {
    return true
  }

  // project_membersでオーナー権限を持っているかチェック
  const { data: member } = await supabase
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .single()

  return member?.role === 'owner'
}

/**
 * プロジェクトのメンバー一覧を取得
 */
export async function getProjectMembers(projectId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('project_members')
    .select(`
      *,
      profiles:user_id (
        id,
        email,
        full_name,
        avatar_url
      )
    `)
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching project members:', error)
    return []
  }

  return (data || []).map((member: ProjectMember & { profiles: Profile | null }) => ({
    ...member,
    profile: member.profiles,
  }))
}

