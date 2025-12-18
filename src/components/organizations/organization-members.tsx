'use client'

import { useState } from 'react'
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
import type { Profile } from '@/types/database'

interface Member {
  id: string
  organization_id: string
  user_id: string
  role: 'owner' | 'member'
  joined_at: string
  profiles: Profile | null
}

interface OrganizationMembersProps {
  members: Member[]
  organizationId: string
  isOwner: boolean
}

export function OrganizationMembers({ members, organizationId, isOwner }: OrganizationMembersProps) {
  const router = useRouter()
  const supabase = createClient()
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'owner' | 'member'>('member')
  const [loading, setLoading] = useState(false)

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    // メールアドレスからユーザーを検索
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', email.trim())
      .single()

    if (userError || !userData) {
      toast.error('ユーザーが見つかりませんでした')
      setLoading(false)
      return
    }

    // 既にメンバーかチェック
    const { data: existingMember } = await supabase
      .from('organization_members')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('user_id', userData.id)
      .single()

    if (existingMember) {
      toast.error('このユーザーは既にメンバーです')
      setLoading(false)
      return
    }

    // メンバーを追加
    const { error } = await supabase
      .from('organization_members')
      .insert({
        organization_id: organizationId,
        user_id: userData.id,
        role: role,
      })

    if (error) {
      toast.error('メンバーの追加に失敗しました')
      console.error(error)
    } else {
      toast.success('メンバーを追加しました')
      setInviteDialogOpen(false)
      setEmail('')
      setRole('member')
      router.refresh()
    }

    setLoading(false)
  }

  const handleRoleChange = async (memberId: string, newRole: 'owner' | 'member') => {
    const { error } = await supabase
      .from('organization_members')
      .update({ role: newRole })
      .eq('id', memberId)

    if (error) {
      toast.error('ロールの変更に失敗しました')
    } else {
      toast.success('ロールを変更しました')
      router.refresh()
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('このメンバーを削除しますか？')) {
      return
    }

    const { error } = await supabase
      .from('organization_members')
      .delete()
      .eq('id', memberId)

    if (error) {
      toast.error('メンバーの削除に失敗しました')
    } else {
      toast.success('メンバーを削除しました')
      router.refresh()
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>メンバー</CardTitle>
          <CardDescription>組織のメンバー一覧と権限管理</CardDescription>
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
                    メールアドレスで既存ユーザーを組織に招待します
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
                    <Select value={role} onValueChange={(v) => setRole(v as 'owner' | 'member')}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="member">メンバー</SelectItem>
                        <SelectItem value="owner">オーナー</SelectItem>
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
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between py-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-500 to-pink-500 flex items-center justify-center text-white text-sm font-bold">
                  {member.profiles?.full_name?.[0] || member.profiles?.email?.[0]?.toUpperCase() || 'U'}
                </div>
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {member.profiles?.full_name || member.profiles?.email || 'Unknown User'}
                  </p>
                  <p className="text-sm text-slate-500">{member.profiles?.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {isOwner ? (
                  <>
                    <Select
                      value={member.role}
                      onValueChange={(v) => handleRoleChange(member.id, v as 'owner' | 'member')}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="member">メンバー</SelectItem>
                        <SelectItem value="owner">オーナー</SelectItem>
                      </SelectContent>
                    </Select>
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
                    {member.role === 'owner' ? 'オーナー' : 'メンバー'}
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

