import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TrackingCode } from '@/components/projects/tracking-code'
import { ProjectStats } from '@/components/projects/project-stats'
import { PagesList } from '@/components/projects/pages-list'
import { EventDefinitionsList } from '@/components/events/event-definitions-list'
import { ProjectMembersList } from '@/components/projects/members/project-members-list'
import { InvitationsList } from '@/components/projects/invitations/invitations-list'
import { DeleteProjectButton } from '@/components/projects/delete-project-button'
import { canAccessProject, isProjectOwner, getProjectMembers } from '@/lib/projects'
import type { Project, EventDefinition } from '@/types/database'

interface ProjectPageProps {
  params: Promise<{ id: string }>
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // 権限チェック
  const hasAccess = await canAccessProject(id, user!.id)
  if (!hasAccess) {
    notFound()
  }

  const { data: projectData } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single()

  const project = projectData as Project | null

  if (!project) {
    notFound()
  }

  // Get sessions count
  const { count: sessionCount } = await supabase
    .from('sessions')
    .select('*', { count: 'exact', head: true })
    .eq('project_id', project.id)

  // Get events count
  const { count: eventCount } = await supabase
    .from('events')
    .select('*, sessions!inner(project_id)', { count: 'exact', head: true })
    .eq('sessions.project_id', project.id)

  // Get unique pages
  const { data: pagesDataRaw } = await supabase
    .from('events')
    .select('page_path, page_url, sessions!inner(project_id)')
    .eq('sessions.project_id', project.id)
    .eq('type', 'pageview')

  const pages = pagesDataRaw as { page_path: string | null; page_url: string }[] | null
  const uniquePages = pages 
    ? [...new Map(pages.map(p => [p.page_path, p])).values()]
    : []

  // Get event definitions
  const { data: eventDefinitions } = await supabase
    .from('event_definitions')
    .select('*')
    .eq('project_id', project.id)
    .order('created_at', { ascending: false })

  // Get project members
  const members = await getProjectMembers(project.id)

  // Check if user is owner
  const userIsOwner = await isProjectOwner(project.id, user!.id)

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
            <Link href="/projects" className="hover:text-slate-700">プロジェクト</Link>
            <span>/</span>
            <span>{project.name}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {project.name}
          </h1>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            {project.domain}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/projects/${project.id}/heatmap`}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-pink-500 text-white font-medium text-sm hover:from-orange-600 hover:to-pink-600"
          >
            <HeatmapIcon className="w-4 h-4 mr-2" />
            ヒートマップ
          </Link>
          <Link
            href={`/projects/${project.id}/funnel`}
            className="inline-flex items-center px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FunnelIcon className="w-4 h-4 mr-2" />
            ファネル分析
          </Link>
        </div>
      </div>

      <ProjectStats 
        sessionCount={sessionCount || 0}
        eventCount={eventCount || 0}
        pageCount={uniquePages.length}
      />

      <Tabs defaultValue="tracking" className="space-y-4">
        <TabsList>
          <TabsTrigger value="tracking">トラッキングコード</TabsTrigger>
          <TabsTrigger value="events">イベント設定</TabsTrigger>
          <TabsTrigger value="members">メンバー設定</TabsTrigger>
          <TabsTrigger value="invitations">招待管理</TabsTrigger>
          <TabsTrigger value="pages">ページ一覧</TabsTrigger>
        </TabsList>

        <TabsContent value="tracking">
          <Card>
            <CardHeader>
              <CardTitle>トラッキングタグ</CardTitle>
              <CardDescription>
                以下のコードをサイトの &lt;head&gt; タグ内に貼り付けてください
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TrackingCode trackingId={project.tracking_id} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <EventDefinitionsList
            projectId={project.id}
            eventDefinitions={(eventDefinitions as EventDefinition[]) || []}
          />
        </TabsContent>

        <TabsContent value="members">
          <ProjectMembersList
            projectId={project.id}
            members={members}
            isOwner={userIsOwner}
          />
        </TabsContent>

        <TabsContent value="invitations">
          <InvitationsList
            projectId={project.id}
            isOwner={userIsOwner}
          />
        </TabsContent>

        <TabsContent value="pages">
          <Card>
            <CardHeader>
              <CardTitle>計測されたページ</CardTitle>
              <CardDescription>
                トラッキングデータが記録されているページの一覧
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PagesList 
                pages={uniquePages.map(p => ({ path: p.page_path || '/', url: p.page_url }))}
                projectId={project.id}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* プロジェクト削除セクション（オーナーのみ） */}
      {userIsOwner && (
        <Card className="border-red-200 dark:border-red-800">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">危険な操作</CardTitle>
            <CardDescription>
              プロジェクトを削除すると、すべてのデータが永久に失われます。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteProjectButton 
              projectId={project.id}
              projectName={project.name}
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function HeatmapIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  )
}

function FunnelIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" />
    </svg>
  )
}

