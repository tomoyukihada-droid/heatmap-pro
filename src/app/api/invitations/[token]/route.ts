import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> | { token: string } }
) {
  try {
    const resolvedParams = 'then' in params ? await params : params
    const token = resolvedParams.token

    if (!token) {
      return NextResponse.json(
        { error: 'トークンが必要です' },
        { status: 400 }
      )
    }

    const supabase = createServiceClient()

    // 招待情報を取得
    const { data: invitation, error: invitationError } = await supabase
      .from('project_invitations')
      .select(`
        *,
        projects:project_id (
          name
        )
      `)
      .eq('token', token)
      .single()

    if (invitationError || !invitation) {
      return NextResponse.json(
        { error: '招待が見つかりません' },
        { status: 404 }
      )
    }

    // 期限切れチェック
    if (new Date(invitation.expires_at) < new Date()) {
      return NextResponse.json(
        { error: '招待の有効期限が切れています' },
        { status: 400 }
      )
    }

    // 既に承認済みかチェック
    if (invitation.status !== 'pending') {
      return NextResponse.json(
        { error: 'この招待は既に使用されています' },
        { status: 400 }
      )
    }

    return NextResponse.json({
      invitation: {
        email: invitation.email,
        projectName: (invitation.projects as { name: string })?.name || 'Unknown Project',
        role: invitation.role,
        expiresAt: invitation.expires_at,
      },
    })
  } catch (error) {
    console.error('Error fetching invitation:', error)
    return NextResponse.json(
      { error: 'サーバーエラーが発生しました' },
      { status: 500 }
    )
  }
}

