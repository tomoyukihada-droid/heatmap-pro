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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'

interface CreateEventDefinitionDialogProps {
  projectId: string
}

export function CreateEventDefinitionDialog({ projectId }: CreateEventDefinitionDialogProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [triggerType, setTriggerType] = useState<'click' | 'pageview' | 'form_submit' | 'custom'>('click')
  const [selector, setSelector] = useState('')
  const [pathMatch, setPathMatch] = useState('')
  const [pathMatchType, setPathMatchType] = useState<'exact' | 'contains' | 'starts_with' | 'regex'>('exact')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const { error } = await supabase.from('event_definitions').insert({
      project_id: projectId,
      name: name.trim(),
      trigger_type: triggerType,
      selector: selector.trim() || null,
      path_match: pathMatch.trim() || null,
      path_match_type: pathMatchType,
      is_active: true,
    })

    if (error) {
      toast.error('イベント定義の作成に失敗しました')
      console.error(error)
    } else {
      toast.success('イベント定義を作成しました')
      setOpen(false)
      setName('')
      setSelector('')
      setPathMatch('')
      setTriggerType('click')
      setPathMatchType('exact')
      router.refresh()
    }

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="w-4 h-4 mr-2" />
          イベント定義を作成
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>イベント定義を作成</DialogTitle>
            <DialogDescription>
              計測したいイベントの条件を設定します
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">イベント名 *</Label>
              <Input
                id="name"
                placeholder="例: 購入ボタンクリック"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <p className="text-xs text-slate-500">
                イベントを識別するための名前を入力してください
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="triggerType">トリガータイプ *</Label>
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
              <Label htmlFor="selector">CSSセレクタ</Label>
              <Input
                id="selector"
                placeholder="例: #submit-btn, .buy-button, button[type='submit']"
                value={selector}
                onChange={(e) => setSelector(e.target.value)}
              />
              <p className="text-xs text-slate-500">
                クリックイベントの場合、対象要素のCSSセレクタを指定できます（例: #submit-btn, .buy-button）
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pathMatch">URLパス条件</Label>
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
                  id="pathMatch"
                  placeholder="例: /checkout, /products/*"
                  value={pathMatch}
                  onChange={(e) => setPathMatch(e.target.value)}
                  className="flex-1"
                />
              </div>
              <p className="text-xs text-slate-500">
                特定のページパスでのみイベントを記録する場合に指定します
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-4 space-y-2">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                設定例:
              </p>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1 list-disc list-inside">
                <li>「購入ボタンクリック」: トリガー=クリック, セレクタ=#buy-button</li>
                <li>「チェックアウトページ表示」: トリガー=ページビュー, パス=/checkout</li>
                <li>「商品ページのCTAクリック」: トリガー=クリック, セレクタ=.cta-button, パス=/products/*</li>
              </ul>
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

