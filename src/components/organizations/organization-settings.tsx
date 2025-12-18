'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import type { Organization } from '@/types/database'

interface OrganizationSettingsProps {
  organization: Organization
}

export function OrganizationSettings({ organization }: OrganizationSettingsProps) {
  const router = useRouter()
  const supabase = createClient()
  const [name, setName] = useState(organization.name)
  const [loading, setLoading] = useState(false)

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const { error } = await supabase
      .from('organizations')
      .update({ name: name.trim() })
      .eq('id', organization.id)

    if (error) {
      toast.error('組織名の更新に失敗しました')
      console.error(error)
    } else {
      toast.success('組織名を更新しました')
      router.refresh()
    }

    setLoading(false)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>組織設定</CardTitle>
        <CardDescription>組織の基本情報を管理</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">組織名</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>スラッグ</Label>
            <Input
              value={organization.slug}
              disabled
              className="bg-slate-100 dark:bg-slate-800"
            />
            <p className="text-xs text-slate-500">スラッグは変更できません</p>
          </div>
          <Button type="submit" disabled={loading}>
            {loading ? '更新中...' : '更新'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

