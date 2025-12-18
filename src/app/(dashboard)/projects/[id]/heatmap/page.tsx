import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { HeatmapViewer } from '@/components/heatmap/heatmap-viewer'
import { canAccessProject } from '@/lib/projects'
import type { Project, Event } from '@/types/database'

interface HeatmapPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ path?: string; type?: string }>
}

export default async function HeatmapPage({ params, searchParams }: HeatmapPageProps) {
  const { id } = await params
  const { path, type = 'click' } = await searchParams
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

  // Get unique pages for selector
  const { data: pagesDataRaw } = await supabase
    .from('events')
    .select('page_path, page_url, sessions!inner(project_id)')
    .eq('sessions.project_id', project.id)
    .eq('type', 'pageview')

  const pagesData = pagesDataRaw as { page_path: string | null; page_url: string }[] | null
  const uniquePages = pagesData 
    ? [...new Map(pagesData.map(p => [p.page_path, { path: p.page_path || '/', url: p.page_url }])).values()]
    : []

  const selectedPath = path || (uniquePages[0]?.path || '/')

  // Get events for selected page
  const eventType = type as 'click' | 'scroll' | 'attention'
  
  const { data: eventsData } = await supabase
    .from('events')
    .select('*, sessions!inner(project_id, device_type, viewport_width, viewport_height)')
    .eq('sessions.project_id', project.id)
    .eq('type', eventType)
    .eq('page_path', selectedPath)
    .order('created_at', { ascending: false })
    .limit(1000)

  const events = (eventsData || []) as (Event & { sessions?: { project_id: string; device_type: string | null; viewport_width: number | null; viewport_height: number | null } })[]

  // Get page info for the selected path
  const pageUrl = uniquePages.find(p => p.path === selectedPath)?.url || `https://${project.domain}${selectedPath}`

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
          <Link href="/projects" className="hover:text-slate-700">プロジェクト</Link>
          <span>/</span>
          <Link href={`/projects/${project.id}`} className="hover:text-slate-700">{project.name}</Link>
          <span>/</span>
          <span>ヒートマップ</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          ヒートマップ分析
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          {project.domain}
        </p>
      </div>

      <HeatmapViewer
        projectId={project.id}
        domain={project.domain}
        pages={uniquePages}
        selectedPath={selectedPath}
        selectedType={eventType}
        events={events}
        pageUrl={pageUrl}
      />
    </div>
  )
}

