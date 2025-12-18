import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    // Next.js 15ではparamsがPromiseの場合がある
    const resolvedParams = 'then' in params ? await params : params
    const projectId = resolvedParams.id

    if (!projectId) {
      return NextResponse.json(
        { error: 'プロジェクトIDが必要です' },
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

    // リクエストボディを取得
    const body = await request.json()
    const { email, role } = body

    if (!email || !role) {
      return NextResponse.json(
        { error: 'メールアドレスとロールが必要です' },
        { status: 400 }
      )
    }

    // プロジェクトのオーナー権限をチェック
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, user_id')
      .eq('id', projectId)
      .single()

    if (projectError) {
      console.error('Error fetching project:', projectError)
      return NextResponse.json(
        { error: 'プロジェクトが見つかりません', details: projectError.message },
        { status: 404 }
      )
    }

    if (!project) {
      console.error('Project not found:', projectId)
      return NextResponse.json(
        { error: 'プロジェクトが見つかりません' },
        { status: 404 }
      )
    }

    // オーナー権限をチェック（作成者またはproject_membersでオーナー）
    const { data: member } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', user.id)
      .single()

    const isOwner = project.user_id === user.id || member?.role === 'owner'

    if (!isOwner) {
      return NextResponse.json(
        { error: 'オーナー権限が必要です' },
        { status: 403 }
      )
    }

    // 既存ユーザーかチェック
    const serviceClient = createServiceClient()
    const { data: existingProfile } = await serviceClient
      .from('profiles')
      .select('id')
      .eq('email', email.trim())
      .single()

    if (existingProfile) {
      // 既存ユーザーの場合、直接project_membersに追加
      const { data: existingMember } = await supabase
        .from('project_members')
        .select('id')
        .eq('project_id', projectId)
        .eq('user_id', existingProfile.id)
        .single()

      if (existingMember) {
        return NextResponse.json(
          { error: 'このユーザーは既にメンバーです' },
          { status: 400 }
        )
      }

      const { error: insertError } = await supabase
        .from('project_members')
        .insert({
          project_id: projectId,
          user_id: existingProfile.id,
          role: role,
        })

      if (insertError) {
        console.error('Error adding member:', insertError)
        return NextResponse.json(
          { error: 'メンバーの追加に失敗しました' },
          { status: 500 }
        )
      }

      return NextResponse.json({
        success: true,
        message: 'メンバーを追加しました',
        type: 'existing_user',
      })
    } else {
      // 新規ユーザーの場合、招待を作成してメール送信
      // 既存の招待をチェック
      const { data: existingInvitation } = await supabase
        .from('project_invitations')
        .select('id')
        .eq('project_id', projectId)
        .eq('email', email.trim())
        .eq('status', 'pending')
        .single()

      if (existingInvitation) {
        return NextResponse.json(
          { error: 'このメールアドレスには既に招待を送信しています' },
          { status: 400 }
        )
      }

      // 招待を作成
      const { data: invitation, error: invitationError } = await supabase
        .from('project_invitations')
        .insert({
          project_id: projectId,
          email: email.trim(),
          role: role,
          invited_by: user.id,
        })
        .select('token')
        .single()

      if (invitationError || !invitation) {
        console.error('Error creating invitation:', invitationError)
        return NextResponse.json(
          { error: '招待の作成に失敗しました' },
          { status: 500 }
        )
      }

      // 招待URLを生成
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3004'
      const inviteUrl = `${appUrl}/auth/accept-invite?token=${invitation.token}`

      // 初期段階ではメール送信をスキップし、招待URLのみを返す
      // ユーザーは招待URLをコピーして手動で共有できます
      return NextResponse.json({
        success: true,
        message: '招待URLを生成しました。URLをコピーして送信してください。',
        type: 'new_user',
        warning: true, // 警告として表示（メール送信されていないことを示す）
        inviteUrl: inviteUrl,
        token: invitation.token,
      })
    }
  } catch (error) {
    console.error('Error in invite endpoint:', error)
    return NextResponse.json(
      { error: 'サーバーエラーが発生しました' },
      { status: 500 }
    )
  }
}

