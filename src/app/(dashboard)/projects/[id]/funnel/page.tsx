import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FunnelList } from '@/components/funnel/funnel-list'
import { CreateFunnelDialog } from '@/components/funnel/create-funnel-dialog'
import { canAccessProject } from '@/lib/projects'
import type { Project, Funnel, FunnelStep, EventDefinition } from '@/types/database'

interface FunnelPageProps {
  params: Promise<{ id: string }>
}

interface FunnelWithSteps extends Funnel {
  funnel_steps: FunnelStep[]
}

export default async function FunnelPage({ params }: FunnelPageProps) {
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

  // Get funnels with steps
  const { data: funnelsData } = await supabase
    .from('funnels')
    .select(`
      *,
      funnel_steps (*)
    `)
    .eq('project_id', project.id)
    .order('created_at', { ascending: false })

  const funnels = funnelsData as FunnelWithSteps[] | null

  // Get unique pages for step creation
  const { data: pagesDataRaw } = await supabase
    .from('events')
    .select('page_path, page_url, sessions!inner(project_id)')
    .eq('sessions.project_id', project.id)
    .eq('type', 'pageview')

  const pagesData = pagesDataRaw as { page_path: string | null; page_url: string }[] | null
  const uniquePages = pagesData 
    ? [...new Map(pagesData.map(p => [p.page_path, { path: p.page_path || '/', url: p.page_url }])).values()]
    : []

  // Get event definitions
  const { data: eventDefinitions } = await supabase
    .from('event_definitions')
    .select('*')
    .eq('project_id', project.id)
    .eq('is_active', true)
    .order('name', { ascending: true })

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
          <Link href="/projects" className="hover:text-slate-700">プロジェクト</Link>
          <span>/</span>
          <Link href={`/projects/${project.id}`} className="hover:text-slate-700">{project.name}</Link>
          <span>/</span>
          <span>ファネル分析</span>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              ファネル分析
            </h1>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              ユーザーのコンバージョン経路を分析
            </p>
          </div>
          <CreateFunnelDialog 
            projectId={project.id} 
            pages={uniquePages}
            eventDefinitions={(eventDefinitions as EventDefinition[]) || []}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>ファネル一覧</CardTitle>
          <CardDescription>
            定義されたファネルとそのコンバージョン率を確認
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FunnelList 
            funnels={funnels || []} 
            projectId={project.id}
          />
        </CardContent>
      </Card>
    </div>
  )
}

