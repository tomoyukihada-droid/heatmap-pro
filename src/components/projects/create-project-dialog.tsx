'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'

interface CreateProjectDialogProps {
  userId?: string
}

export function CreateProjectDialog({ userId }: CreateProjectDialogProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [domain, setDomain] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    // Validate domain
    let cleanDomain = domain.trim()
    if (cleanDomain.startsWith('http://') || cleanDomain.startsWith('https://')) {
      try {
        const url = new URL(cleanDomain)
        cleanDomain = url.hostname
      } catch {
        toast.error('無効なURLです')
        setLoading(false)
        return
      }
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      toast.error('ログインが必要です')
      setLoading(false)
      return
    }

    const { data: newProject, error } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        name: name.trim(),
        domain: cleanDomain,
      })
      .select()
      .single()

    if (error) {
      toast.error('プロジェクトの作成に失敗しました')
      console.error('Project creation error:', error)
      setLoading(false)
      return
    }

    if (!newProject) {
      toast.error('プロジェクトの作成に失敗しました')
      setLoading(false)
      return
    }

    // トリガーでproject_membersに追加されるまで少し待つ
    await new Promise(resolve => setTimeout(resolve, 500))

    toast.success('プロジェクトを作成しました')
    setOpen(false)
    setName('')
    setDomain('')
    
    // プロジェクト一覧ページにリダイレクトしてリフレッシュ
    router.push('/projects')
    router.refresh()

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-orange-500 to-pink-500 hover:from-orange-600 hover:to-pink-600 text-white">
          <PlusIcon className="w-4 h-4 mr-2" />
          新規プロジェクト
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>新規プロジェクト作成</DialogTitle>
            <DialogDescription>
              トラッキング対象のサイト情報を入力してください
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">プロジェクト名</Label>
              <Input
                id="name"
                placeholder="マイサイト"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="domain">ドメイン</Label>
              <Input
                id="domain"
                placeholder="example.com"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                required
              />
              <p className="text-xs text-slate-500">
                URLまたはドメイン名を入力してください（例: https://example.com または example.com）
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              キャンセル
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? '作成中...' : '作成'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  )
}

