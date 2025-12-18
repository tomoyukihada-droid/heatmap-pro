'use client'

import { useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import Link from 'next/link'

export default function AcceptInvitePage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const supabase = createClient()
  const token = searchParams.get('token')
  
  const [loading, setLoading] = useState(true)
  const [invitation, setInvitation] = useState<{
    email: string
    projectName: string
    role: string
    expiresAt: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    if (!token) {
      setError('招待トークンが指定されていません')
      setLoading(false)
      return
    }

    checkInvitation()
    checkAuth()
  }, [token])

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    setIsAuthenticated(!!user)
  }

  const checkInvitation = async () => {
    if (!token) return

    try {
      // 招待情報を取得（Service Roleを使用する必要があるため、APIエンドポイント経由で取得）
      const response = await fetch(`/api/invitations/${token}`)
      const data = await response.json()

      if (!response.ok) {
        setError(data.error || '招待情報の取得に失敗しました')
        setLoading(false)
        return
      }

      setInvitation(data.invitation)
      setLoading(false)
    } catch (err) {
      console.error('Error checking invitation:', err)
      setError('招待情報の確認中にエラーが発生しました')
      setLoading(false)
    }
  }

  const handleAccept = async () => {
    if (!token || !isAuthenticated) {
      // 未認証の場合はサインアップページにリダイレクト
      router.push(`/signup?token=${token}&email=${encodeURIComponent(invitation?.email || '')}`)
      return
    }

    setLoading(true)
    try {
      // 招待を承認
      const response = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || '招待の承認に失敗しました')
        setLoading(false)
        return
      }

      toast.success('プロジェクトに参加しました！')
      router.push('/dashboard')
    } catch (err) {
      console.error('Error accepting invitation:', err)
      toast.error('招待の承認中にエラーが発生しました')
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
              <p className="mt-4 text-slate-600 dark:text-slate-400">招待情報を確認中...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">エラー</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login">
              <Button className="w-full">ログインページに戻る</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>招待が見つかりません</CardTitle>
            <CardDescription>
              招待が無効または期限切れの可能性があります
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login">
              <Button className="w-full">ログインページに戻る</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const isExpired = new Date(invitation.expiresAt) < new Date()

  if (isExpired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">招待の有効期限が切れています</CardTitle>
            <CardDescription>
              この招待は期限切れです。新しい招待を依頼してください。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login">
              <Button className="w-full">ログインページに戻る</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>プロジェクトへの招待</CardTitle>
          <CardDescription>
            {invitation.email} 宛ての招待です
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">プロジェクト名</p>
            <p className="text-lg font-semibold text-slate-900 dark:text-white">{invitation.projectName}</p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">ロール</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {invitation.role === 'owner' ? 'オーナー' : 'ビューアー'}
            </p>
          </div>

          {isAuthenticated ? (
            <Button 
              onClick={handleAccept} 
              className="w-full"
              disabled={loading}
            >
              {loading ? '処理中...' : 'プロジェクトに参加する'}
            </Button>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                プロジェクトに参加するには、アカウントが必要です。
              </p>
              <div className="flex gap-2">
                <Button 
                  onClick={handleAccept} 
                  className="flex-1"
                  disabled={loading}
                >
                  新規登録
                </Button>
                <Link href={`/login?token=${token}`} className="flex-1">
                  <Button variant="outline" className="w-full">
                    ログイン
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

