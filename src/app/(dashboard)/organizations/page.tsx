import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getUserOrganizations } from '@/lib/organizations'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'

export default async function OrganizationsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const organizations = await getUserOrganizations(user.id)

  // 組織が1つしかない場合は自動的にその組織のダッシュボードにリダイレクト
  if (organizations.length === 1) {
    redirect(`/organizations/${organizations[0].id}`)
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          組織を選択
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          作業する組織を選択してください
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {organizations.map((org) => (
          <Link key={org.id} href={`/organizations/${org.id}`}>
            <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">{org.name}</CardTitle>
                  <Badge variant={org.role === 'owner' ? 'default' : 'secondary'}>
                    {org.role === 'owner' ? 'オーナー' : 'メンバー'}
                  </Badge>
                </div>
                <CardDescription className="text-xs font-mono text-slate-500">
                  {org.slug}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" variant="outline">
                  選択 →
                </Button>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {organizations.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-slate-500">組織が見つかりませんでした</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

