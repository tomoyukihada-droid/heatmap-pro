'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'

interface Invitation {
  id: string
  email: string
  role: 'owner' | 'viewer'
  status: 'pending' | 'accepted' | 'expired'
  created_at: string
  expires_at: string
  accepted_at: string | null
}

interface InvitationsListProps {
  projectId: string
  isOwner: boolean
}

export function InvitationsList({ projectId, isOwner }: InvitationsListProps) {
  const router = useRouter()
  const supabase = createClient()
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    fetchInvitations()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, refreshKey])

  const fetchInvitations = async () => {
    try {
      const { data, error } = await supabase
        .from('project_invitations')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching invitations:', error)
        toast.error('招待一覧の取得に失敗しました: ' + error.message)
      } else {
        setInvitations((data as Invitation[]) || [])
      }
    } catch (error) {
      console.error('Error fetching invitations:', error)
      toast.error('招待一覧の取得に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const handleCancelInvitation = async (invitationId: string) => {
    setDeletingId(invitationId)
    try {
      const { data, error, count } = await supabase
        .from('project_invitations')
        .delete()
        .eq('id', invitationId)
        .select()

      if (error) {
        console.error('Error canceling invitation:', error)
        toast.error('招待の取り消しに失敗しました: ' + error.message)
        setDeletingId(null)
        return
      }

      console.log('Invitation deleted:', data)
      console.log('Deleted count:', data?.length || 0)

      // 削除が実際に成功したか確認
      if (!data || data.length === 0) {
        console.warn('No invitation was deleted. This might be a RLS policy issue.')
        toast.error('招待の取り消しに失敗しました。権限を確認してください。')
        setDeletingId(null)
        return
      }

      // 成功したら、ローカル状態からも削除（即座に反映）
      setInvitations(prev => {
        const filtered = prev.filter(inv => inv.id !== invitationId)
        console.log('Updated invitations list (before):', prev.length, 'items')
        console.log('Updated invitations list (after):', filtered.length, 'items')
        return filtered
      })
      
      toast.success('招待を取り消しました')
      
      // 少し待ってからサーバーから最新データを取得（確実に反映させるため）
      setTimeout(async () => {
        await fetchInvitations()
      }, 300)
    } catch (error) {
      console.error('Error canceling invitation:', error)
      toast.error('招待の取り消しに失敗しました')
    } finally {
      setDeletingId(null)
    }
  }

  const getStatusBadge = (invitation: Invitation) => {
    const isExpired = new Date(invitation.expires_at) < new Date()
    
    if (invitation.status === 'accepted') {
      return <Badge variant="default" className="bg-green-600">承認済み</Badge>
    } else if (invitation.status === 'expired' || isExpired) {
      return <Badge variant="secondary">期限切れ</Badge>
    } else {
      return <Badge variant="outline">保留中</Badge>
    }
  }

  const getRoleLabel = (role: string) => {
    return role === 'owner' ? 'オーナー' : 'ビューアー'
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>招待管理</CardTitle>
          <CardDescription>送信済みの招待一覧</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
            <p className="mt-4 text-slate-500">読み込み中...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>招待管理</CardTitle>
        <CardDescription>
          送信済みの招待一覧。保留中の招待は取り消すことができます。
        </CardDescription>
      </CardHeader>
      <CardContent>
        {invitations.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-slate-500">送信済みの招待はありません</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>メールアドレス</TableHead>
                <TableHead>ロール</TableHead>
                <TableHead>ステータス</TableHead>
                <TableHead>送信日時</TableHead>
                <TableHead>有効期限</TableHead>
                <TableHead className="text-right">アクション</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((invitation) => (
                <TableRow key={invitation.id}>
                  <TableCell className="font-medium">{invitation.email}</TableCell>
                  <TableCell>{getRoleLabel(invitation.role)}</TableCell>
                  <TableCell>{getStatusBadge(invitation)}</TableCell>
                  <TableCell className="text-sm text-slate-500">
                    {formatDate(invitation.created_at)}
                  </TableCell>
                  <TableCell className="text-sm text-slate-500">
                    {formatDate(invitation.expires_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    {isOwner && 
                     invitation.status === 'pending' && 
                     new Date(invitation.expires_at) >= new Date() && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700"
                            disabled={deletingId === invitation.id}
                          >
                            {deletingId === invitation.id ? '取り消し中...' : '取り消す'}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>招待を取り消しますか？</AlertDialogTitle>
                            <AlertDialogDescription>
                              {invitation.email} 宛ての招待を取り消します。
                              この操作は取り消せません。
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>キャンセル</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleCancelInvitation(invitation.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              取り消す
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

