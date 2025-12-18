'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import type { ProjectMember, Profile } from '@/types/database'

interface MemberWithProfile extends ProjectMember {
  profile: Profile | null
}

interface ProjectMembersListProps {
  projectId: string
  members: MemberWithProfile[]
  isOwner: boolean
}

export function ProjectMembersList({ projectId, members, isOwner }: ProjectMembersListProps) {
  const router = useRouter()
  const supabase = createClient()
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'owner' | 'viewer'>('viewer')
  const [loading, setLoading] = useState(false)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [showInviteUrlDialog, setShowInviteUrlDialog] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (!projectId) {
        toast.error('プロジェクトIDが取得できませんでした')
        setLoading(false)
        return
      }

      const response = await fetch(`/api/projects/${projectId}/invite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          role: role,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        console.error('Invite error:', data)
        toast.error(data.error || '招待に失敗しました')
        setLoading(false)
        return
      }

      if (data.type === 'existing_user') {
        toast.success('メンバーを追加しました')
        setInviteDialogOpen(false)
        setEmail('')
        setRole('viewer')
        router.refresh()
      } else if (data.type === 'new_user') {
        // 新規ユーザーの場合、常に招待URLを表示するダイアログを開く
        if (data.inviteUrl) {
          setInviteUrl(data.inviteUrl as string)
          setShowInviteUrlDialog(true)
          toast.success('招待URLを生成しました')
        } else {
          toast.error('招待URLの生成に失敗しました')
        }
        setInviteDialogOpen(false)
        setEmail('')
        setRole('viewer')
        router.refresh()
      }
    } catch (error) {
      console.error('Error inviting member:', error)
      toast.error('招待に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('このメンバーを削除しますか？')) {
      return
    }

    const { error } = await supabase
      .from('project_members')
      .delete()
      .eq('id', memberId)

    if (error) {
      toast.error('メンバーの削除に失敗しました')
    } else {
      toast.success('メンバーを削除しました')
      router.refresh()
    }
  }

  const handleRoleChange = async (memberId: string, newRole: 'owner' | 'viewer') => {
    const { error } = await supabase
      .from('project_members')
      .update({ role: newRole })
      .eq('id', memberId)

    if (error) {
      toast.error('ロールの変更に失敗しました')
    } else {
      toast.success('ロールを変更しました')
      router.refresh()
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>メンバー</CardTitle>
          <CardDescription>プロジェクトのメンバー一覧と権限管理</CardDescription>
        </div>
        {isOwner && (
          <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <PlusIcon className="w-4 h-4 mr-2" />
                メンバーを招待
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleInvite}>
                <DialogHeader>
                  <DialogTitle>メンバーを招待</DialogTitle>
                  <DialogDescription>
                    メールアドレスでユーザーをプロジェクトに招待します。既存ユーザーは自動的に追加され、新規ユーザーには招待メールが送信されます。
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">メールアドレス</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="user@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">ロール</Label>
                    <Select value={role} onValueChange={(v) => setRole(v as 'owner' | 'viewer')}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="viewer">ビューアー（閲覧のみ）</SelectItem>
                        <SelectItem value="owner">オーナー（編集可能）</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setInviteDialogOpen(false)}>
                    キャンセル
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? '追加中...' : '追加'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent>
        {/* 招待URL表示ダイアログ（メール送信失敗時） */}
        <Dialog open={showInviteUrlDialog} onOpenChange={setShowInviteUrlDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>招待URL</DialogTitle>
              <DialogDescription>
                以下の招待URLをコピーして、招待したいユーザーに送信してください。
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="invite-url">招待URL</Label>
                <div className="flex gap-2">
                  <Input
                    id="invite-url"
                    value={inviteUrl || ''}
                    readOnly
                    className="font-mono text-sm"
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      if (inviteUrl) {
                        navigator.clipboard.writeText(inviteUrl)
                        toast.success('招待URLをクリップボードにコピーしました')
                      }
                    }}
                  >
                    コピー
                  </Button>
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  <strong>使用方法:</strong>
                </p>
                <ol className="list-decimal list-inside mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                  <li>上記のURLをコピーします</li>
                  <li>招待したいユーザーにメールまたはチャットで送信します</li>
                  <li>ユーザーがURLをクリックしてサインアップすると、自動的にプロジェクトに追加されます</li>
                </ol>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => setShowInviteUrlDialog(false)}>
                閉じる
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between py-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-500 to-pink-500 flex items-center justify-center text-white text-sm font-bold">
                  {member.profile?.full_name?.[0] || member.profile?.email?.[0]?.toUpperCase() || 'U'}
                </div>
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {member.profile?.full_name || member.profile?.email || 'Unknown User'}
                  </p>
                  <p className="text-sm text-slate-500">{member.profile?.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {isOwner ? (
                  <>
                    {mounted ? (
                      <Select
                        value={member.role}
                        onValueChange={(v) => handleRoleChange(member.id, v as 'owner' | 'viewer')}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="viewer">ビューアー</SelectItem>
                          <SelectItem value="owner">オーナー</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className="w-32 h-10 rounded-md border border-slate-300 dark:border-slate-700 flex items-center justify-center">
                        <span className="text-sm text-slate-500">
                          {member.role === 'owner' ? 'オーナー' : 'ビューアー'}
                        </span>
                      </div>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveMember(member.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </Button>
                  </>
                ) : (
                  <Badge variant={member.role === 'owner' ? 'default' : 'secondary'}>
                    {member.role === 'owner' ? 'オーナー' : 'ビューアー'}
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  )
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  )
}

