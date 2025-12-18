'use client'

import { useState, useEffect } from 'react'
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
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import type { EventDefinition } from '@/types/database'

interface EditEventDefinitionDialogProps {
  eventDefinition: EventDefinition
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditEventDefinitionDialog({
  eventDefinition,
  open,
  onOpenChange,
}: EditEventDefinitionDialogProps) {
  const router = useRouter()
  const supabase = createClient()
  const [name, setName] = useState('')
  const [triggerType, setTriggerType] = useState<'click' | 'pageview' | 'form_submit' | 'custom'>('click')
  const [selector, setSelector] = useState('')
  const [pathMatch, setPathMatch] = useState('')
  const [pathMatchType, setPathMatchType] = useState<'exact' | 'contains' | 'starts_with' | 'regex'>('exact')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open && eventDefinition) {
      setName(eventDefinition.name)
      setTriggerType(eventDefinition.trigger_type as any)
      setSelector(eventDefinition.selector || '')
      setPathMatch(eventDefinition.path_match || '')
      setPathMatchType((eventDefinition.path_match_type as any) || 'exact')
    }
  }, [open, eventDefinition])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const { error } = await supabase
      .from('event_definitions')
      .update({
        name: name.trim(),
        trigger_type: triggerType,
        selector: selector.trim() || null,
        path_match: pathMatch.trim() || null,
        path_match_type: pathMatchType,
      })
      .eq('id', eventDefinition.id)

    if (error) {
      toast.error('イベント定義の更新に失敗しました')
      console.error(error)
    } else {
      toast.success('イベント定義を更新しました')
      onOpenChange(false)
      router.refresh()
    }

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>イベント定義を編集</DialogTitle>
            <DialogDescription>
              イベント定義の条件を変更します
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">イベント名 *</Label>
              <Input
                id="edit-name"
                placeholder="例: 購入ボタンクリック"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-triggerType">トリガータイプ *</Label>
              <Select value={triggerType} onValueChange={(v) => setTriggerType(v as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="click">クリック</SelectItem>
                  <SelectItem value="pageview">ページビュー</SelectItem>
                  <SelectItem value="form_submit">フォーム送信</SelectItem>
                  <SelectItem value="custom">カスタム</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-selector">CSSセレクタ</Label>
              <Input
                id="edit-selector"
                placeholder="例: #submit-btn, .buy-button"
                value={selector}
                onChange={(e) => setSelector(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-pathMatch">URLパス条件</Label>
              <div className="flex gap-2">
                <Select value={pathMatchType} onValueChange={(v) => setPathMatchType(v as any)}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="exact">完全一致</SelectItem>
                    <SelectItem value="contains">含む</SelectItem>
                    <SelectItem value="starts_with">で始まる</SelectItem>
                    <SelectItem value="regex">正規表現</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  id="edit-pathMatch"
                  placeholder="例: /checkout"
                  value={pathMatch}
                  onChange={(e) => setPathMatch(e.target.value)}
                  className="flex-1"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              キャンセル
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? '更新中...' : '更新'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

