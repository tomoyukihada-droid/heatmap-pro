import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token } = body

    if (!token) {
      return NextResponse.json(
        { error: 'トークンが必要です' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: '認証が必要です' },
        { status: 401 }
      )
    }

    // 招待情報を取得
    const { data: invitation, error: invitationError } = await supabase
      .from('project_invitations')
      .select('*')
      .eq('token', token)
      .single()

    if (invitationError || !invitation) {
      return NextResponse.json(
        { error: '招待が見つかりません' },
        { status: 404 }
      )
    }

    // メールアドレスの一致をチェック
    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', user.id)
      .single()

    if (!profile || profile.email !== invitation.email) {
      return NextResponse.json(
        { error: 'この招待は別のメールアドレス宛てです' },
        { status: 403 }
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

    // データベース関数を使用して招待を承認
    const { data: accepted, error: acceptError } = await supabase
      .rpc('accept_project_invitation', {
        p_token: token,
        p_user_id: user.id,
      })

    if (acceptError || !accepted) {
      console.error('Error accepting invitation:', acceptError)
      return NextResponse.json(
        { error: '招待の承認に失敗しました' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'プロジェクトに参加しました',
    })
  } catch (error) {
    console.error('Error in accept invitation endpoint:', error)
    return NextResponse.json(
      { error: 'サーバーエラーが発生しました' },
      { status: 500 }
    )
  }
}

