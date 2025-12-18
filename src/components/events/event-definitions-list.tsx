'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CreateEventDefinitionDialog } from './create-event-definition-dialog'
import { EditEventDefinitionDialog } from './edit-event-definition-dialog'
import { toast } from 'sonner'
import type { EventDefinition } from '@/types/database'

interface EventDefinitionsListProps {
  projectId: string
  eventDefinitions: EventDefinition[]
}

export function EventDefinitionsList({ projectId, eventDefinitions }: EventDefinitionsListProps) {
  const router = useRouter()
  const supabase = createClient()
  const [editingId, setEditingId] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (!confirm('このイベント定義を削除しますか？')) {
      return
    }

    const { error } = await supabase
      .from('event_definitions')
      .delete()
      .eq('id', id)

    if (error) {
      toast.error('イベント定義の削除に失敗しました')
    } else {
      toast.success('イベント定義を削除しました')
      router.refresh()
    }
  }

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    const { error } = await supabase
      .from('event_definitions')
      .update({ is_active: !currentActive })
      .eq('id', id)

    if (error) {
      toast.error('ステータスの更新に失敗しました')
    } else {
      toast.success('ステータスを更新しました')
      router.refresh()
    }
  }

  const getTriggerTypeLabel = (type: string) => {
    switch (type) {
      case 'click':
        return 'クリック'
      case 'pageview':
        return 'ページビュー'
      case 'form_submit':
        return 'フォーム送信'
      case 'custom':
        return 'カスタム'
      default:
        return type
    }
  }

  const getPathMatchTypeLabel = (type: string) => {
    switch (type) {
      case 'exact':
        return '完全一致'
      case 'contains':
        return '含む'
      case 'starts_with':
        return 'で始まる'
      case 'regex':
        return '正規表現'
      default:
        return type
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>イベント定義</CardTitle>
          <CardDescription>
            計測したいイベントを定義します。定義されたイベントはファネル分析で使用できます。
          </CardDescription>
        </div>
        <CreateEventDefinitionDialog projectId={projectId} />
      </CardHeader>
      <CardContent>
        {eventDefinitions.length > 0 ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {eventDefinitions.map((def) => (
              <div
                key={def.id}
                className="flex items-start justify-between py-4"
              >
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3">
                    <h3 className="font-medium text-slate-900 dark:text-white">
                      {def.name}
                    </h3>
                    <Badge variant={def.is_active ? 'default' : 'secondary'}>
                      {def.is_active ? '有効' : '無効'}
                    </Badge>
                    <Badge variant="outline">
                      {getTriggerTypeLabel(def.trigger_type)}
                    </Badge>
                  </div>
                  
                  <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                    {def.selector && (
                      <div>
                        <span className="font-medium">セレクタ:</span>{' '}
                        <code className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-xs">
                          {def.selector}
                        </code>
                      </div>
                    )}
                    {def.path_match && (
                      <div>
                        <span className="font-medium">パス条件:</span>{' '}
                        <code className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-xs">
                          {def.path_match}
                        </code>
                        {' '}
                        <span className="text-xs">
                          ({getPathMatchTypeLabel(def.path_match_type || 'exact')})
                        </span>
                      </div>
                    )}
                    {!def.selector && !def.path_match && (
                      <div className="text-slate-400 italic">
                        条件なし（すべての{getTriggerTypeLabel(def.trigger_type)}を記録）
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleActive(def.id, def.is_active)}
                  >
                    {def.is_active ? '無効化' : '有効化'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingId(def.id)}
                  >
                    編集
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(def.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    削除
                  </Button>
                </div>

                {editingId === def.id && (
                  <EditEventDefinitionDialog
                    eventDefinition={def}
                    open={editingId === def.id}
                    onOpenChange={(open) => !open && setEditingId(null)}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="mx-auto h-12 w-12 text-slate-400 mb-4">
              <EventIcon />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
              イベント定義がありません
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              最初のイベント定義を作成して、計測を開始しましょう
            </p>
            <div className="mt-4">
              <CreateEventDefinitionDialog projectId={projectId} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function EventIcon() {
  return (
    <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-full h-full">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  )
}

