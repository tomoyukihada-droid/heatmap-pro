import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProjectList } from '@/components/projects/project-list'
import { CreateProjectDialog } from '@/components/projects/create-project-dialog'

export default async function ProjectsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // RLSポリシーにより、自分が作成したプロジェクトまたはproject_membersに含まれているプロジェクトのみ取得される
  const { data: projects, error: projectsError } = await supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false })

  if (projectsError) {
    // エラーオブジェクトを文字列化してログ出力
    const errorStr = JSON.stringify(projectsError, Object.getOwnPropertyNames(projectsError))
    console.error('Error fetching projects:', errorStr || projectsError, {
      message: projectsError?.message,
      details: projectsError?.details,
      hint: projectsError?.hint,
      code: projectsError?.code,
    })
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            プロジェクト
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            トラッキング対象のサイトを管理
          </p>
        </div>
        <CreateProjectDialog />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>登録サイト一覧</CardTitle>
          <CardDescription>
            各サイトのトラッキングタグを取得してHTMLに埋め込んでください
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectList projects={projects || []} />
        </CardContent>
      </Card>
    </div>
  )
}

