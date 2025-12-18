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
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import type { StepType, EventDefinition } from '@/types/database'

interface CreateFunnelDialogProps {
  projectId: string
  pages: { path: string; url: string }[]
  eventDefinitions: EventDefinition[]
}

interface FunnelStep {
  name: string
  type: StepType
  conditions: {
    url_pattern?: string
    url_match_type?: 'exact' | 'contains' | 'regex'
    element_selector?: string
    event_name?: string
    event_definition_id?: string
  }
}

export function CreateFunnelDialog({ projectId, pages, eventDefinitions }: CreateFunnelDialogProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [steps, setSteps] = useState<FunnelStep[]>([
    { name: 'ステップ 1', type: 'pageview', conditions: { url_pattern: '', url_match_type: 'contains' } },
    { name: 'ステップ 2', type: 'pageview', conditions: { url_pattern: '', url_match_type: 'contains' } },
  ])
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const addStep = () => {
    setSteps([
      ...steps,
      { 
        name: `ステップ ${steps.length + 1}`, 
        type: 'pageview', 
        conditions: { url_pattern: '', url_match_type: 'contains' } 
      },
    ])
  }

  const removeStep = (index: number) => {
    if (steps.length <= 2) {
      toast.error('最低2つのステップが必要です')
      return
    }
    setSteps(steps.filter((_, i) => i !== index))
  }

  const updateStep = (index: number, updates: Partial<FunnelStep>) => {
    setSteps(steps.map((step, i) => i === index ? { ...step, ...updates } : step))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    // Validate
    if (steps.some(s => !s.name.trim())) {
      toast.error('すべてのステップに名前を入力してください')
      setLoading(false)
      return
    }

    // Create funnel
    const { data: funnel, error: funnelError } = await supabase
      .from('funnels')
      .insert({
        project_id: projectId,
        name: name.trim(),
        description: description.trim() || null,
      })
      .select()
      .single()

    if (funnelError || !funnel) {
      toast.error('ファネルの作成に失敗しました')
      console.error(funnelError)
      setLoading(false)
      return
    }

    // Create steps
    const { error: stepsError } = await supabase
      .from('funnel_steps')
      .insert(
        steps.map((step, index) => ({
          funnel_id: funnel.id,
          step_order: index + 1,
          name: step.name.trim(),
          type: step.type,
          conditions: step.conditions,
        }))
      )

    if (stepsError) {
      toast.error('ステップの作成に失敗しました')
      console.error(stepsError)
      // Clean up funnel
      await supabase.from('funnels').delete().eq('id', funnel.id)
    } else {
      toast.success('ファネルを作成しました')
      setOpen(false)
      setName('')
      setDescription('')
      setSteps([
        { name: 'ステップ 1', type: 'pageview', conditions: { url_pattern: '', url_match_type: 'contains' } },
        { name: 'ステップ 2', type: 'pageview', conditions: { url_pattern: '', url_match_type: 'contains' } },
      ])
      router.refresh()
    }

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white">
          <PlusIcon className="w-4 h-4 mr-2" />
          新規ファネル
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>新規ファネル作成</DialogTitle>
            <DialogDescription>
              コンバージョン経路を定義してください
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">ファネル名</Label>
                <Input
                  id="name"
                  placeholder="例: 商品購入ファネル"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">説明（任意）</Label>
                <Textarea
                  id="description"
                  placeholder="このファネルの説明を入力..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>ステップ</Label>
                <Button type="button" variant="outline" size="sm" onClick={addStep}>
                  <PlusIcon className="w-4 h-4 mr-1" />
                  ステップ追加
                </Button>
              </div>

              <div className="space-y-4">
                {steps.map((step, index) => (
                  <div
                    key={index}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white text-xs flex items-center justify-center font-medium">
                          {index + 1}
                        </span>
                        <Input
                          value={step.name}
                          onChange={(e) => updateStep(index, { name: e.target.value })}
                          className="w-48"
                          placeholder="ステップ名"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeStep(index)}
                        disabled={steps.length <= 2}
                      >
                        <TrashIcon className="w-4 h-4 text-slate-400" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">タイプ</Label>
                        <Select
                          value={step.type}
                          onValueChange={(v) => updateStep(index, { type: v as StepType })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pageview">ページ閲覧</SelectItem>
                            <SelectItem value="click">クリック</SelectItem>
                            <SelectItem value="form_submit">フォーム送信</SelectItem>
                            <SelectItem value="custom">カスタムイベント</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {step.type === 'pageview' && (
                        <>
                          <div className="space-y-1">
                            <Label className="text-xs">マッチタイプ</Label>
                            <Select
                              value={step.conditions.url_match_type || 'contains'}
                              onValueChange={(v) => updateStep(index, { 
                                conditions: { ...step.conditions, url_match_type: v as 'exact' | 'contains' | 'regex' } 
                              })}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="exact">完全一致</SelectItem>
                                <SelectItem value="contains">部分一致</SelectItem>
                                <SelectItem value="regex">正規表現</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="col-span-2 space-y-1">
                            <Label className="text-xs">URLパターン</Label>
                            <div className="flex gap-2">
                              <Input
                                value={step.conditions.url_pattern || ''}
                                onChange={(e) => updateStep(index, { 
                                  conditions: { ...step.conditions, url_pattern: e.target.value } 
                                })}
                                placeholder="/products/checkout"
                                className="flex-1"
                              />
                              {pages.length > 0 && (
                                <Select
                                  value=""
                                  onValueChange={(v) => updateStep(index, { 
                                    conditions: { ...step.conditions, url_pattern: v } 
                                  })}
                                >
                                  <SelectTrigger className="w-32">
                                    <SelectValue placeholder="選択..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {pages.map((page) => (
                                      <SelectItem key={page.path} value={page.path}>
                                        {page.path}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                            </div>
                          </div>
                        </>
                      )}

                      {step.type === 'click' && (
                        <>
                          {eventDefinitions.length > 0 && (
                            <div className="col-span-2 space-y-1">
                              <Label className="text-xs">イベント定義を使用（推奨）</Label>
                              <Select
                                value={step.conditions.event_definition_id || ''}
                                onValueChange={(v) => updateStep(index, { 
                                  conditions: { 
                                    ...step.conditions, 
                                    event_definition_id: v || undefined,
                                    element_selector: v ? undefined : step.conditions.element_selector
                                  } 
                                })}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="イベント定義を選択..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="">カスタムセレクタを使用</SelectItem>
                                  {eventDefinitions
                                    .filter(def => def.trigger_type === 'click')
                                    .map((def) => (
                                      <SelectItem key={def.id} value={def.id}>
                                        {def.name}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          {(!step.conditions.event_definition_id) && (
                            <div className="col-span-2 space-y-1">
                              <Label className="text-xs">要素セレクター</Label>
                              <Input
                                value={step.conditions.element_selector || ''}
                                onChange={(e) => updateStep(index, { 
                                  conditions: { ...step.conditions, element_selector: e.target.value } 
                                })}
                                placeholder="#submit-button, .buy-now"
                              />
                            </div>
                          )}
                        </>
                      )}

                      {step.type === 'custom' && (
                        <>
                          {eventDefinitions.length > 0 && (
                            <div className="col-span-2 space-y-1">
                              <Label className="text-xs">イベント定義を使用（推奨）</Label>
                              <Select
                                value={step.conditions.event_definition_id || ''}
                                onValueChange={(v) => updateStep(index, { 
                                  conditions: { 
                                    ...step.conditions, 
                                    event_definition_id: v || undefined,
                                    event_name: v ? undefined : step.conditions.event_name
                                  } 
                                })}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="イベント定義を選択..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="">カスタムイベント名を使用</SelectItem>
                                  {eventDefinitions
                                    .filter(def => def.trigger_type === 'custom')
                                    .map((def) => (
                                      <SelectItem key={def.id} value={def.id}>
                                        {def.name}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          {(!step.conditions.event_definition_id) && (
                            <div className="col-span-2 space-y-1">
                              <Label className="text-xs">イベント名</Label>
                              <Input
                                value={step.conditions.event_name || ''}
                                onChange={(e) => updateStep(index, { 
                                  conditions: { ...step.conditions, event_name: e.target.value } 
                                })}
                                placeholder="purchase_complete"
                              />
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {index < steps.length - 1 && (
                      <div className="flex justify-center pt-2">
                        <ArrowDownIcon className="w-5 h-5 text-slate-400" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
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

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  )
}

function ArrowDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" />
    </svg>
  )
}

