import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isOrganizationMember, getOrganizationMembers } from '@/lib/organizations'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { OrganizationSettings } from '@/components/organizations/organization-settings'
import { OrganizationMembers } from '@/components/organizations/organization-members'
import { OrganizationProjects } from '@/components/organizations/organization-projects'
import type { Organization } from '@/types/database'

interface OrganizationPageProps {
  params: Promise<{ id: string }>
}

export default async function OrganizationPage({ params }: OrganizationPageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // 権限チェック
  const hasAccess = await isOrganizationMember(id, user.id)
  if (!hasAccess) {
    notFound()
  }

  // 組織情報を取得
  const { data: organization } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', id)
    .single()

  if (!organization) {
    notFound()
  }

  // メンバー一覧を取得
  const members = await getOrganizationMembers(id)

  // プロジェクト一覧を取得
  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .eq('organization_id', id)
    .order('created_at', { ascending: false })

  // 現在のユーザーのロールを取得
  const { data: currentMember } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', id)
    .eq('user_id', user.id)
    .single()

  const isOwner = currentMember?.role === 'owner'

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {organization.name}
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          {organization.slug}
        </p>
      </div>

      <Tabs defaultValue="projects" className="space-y-4">
        <TabsList>
          <TabsTrigger value="projects">プロジェクト</TabsTrigger>
          <TabsTrigger value="members">メンバー</TabsTrigger>
          {isOwner && <TabsTrigger value="settings">設定</TabsTrigger>}
        </TabsList>

        <TabsContent value="projects">
          <OrganizationProjects 
            projects={projects || []} 
            organizationId={id}
            isOwner={isOwner}
          />
        </TabsContent>

        <TabsContent value="members">
          <OrganizationMembers 
            members={members}
            organizationId={id}
            isOwner={isOwner}
          />
        </TabsContent>

        {isOwner && (
          <TabsContent value="settings">
            <OrganizationSettings organization={organization as Organization} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}

