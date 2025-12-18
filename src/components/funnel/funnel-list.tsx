'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FunnelChart } from './funnel-chart'
import type { Funnel, FunnelStep } from '@/types/database'

interface FunnelWithSteps extends Funnel {
  funnel_steps: FunnelStep[]
}

interface FunnelListProps {
  funnels: FunnelWithSteps[]
  projectId: string
}

export function FunnelList({ funnels, projectId }: FunnelListProps) {
  const [expandedFunnel, setExpandedFunnel] = useState<string | null>(null)

  if (funnels.length === 0) {
    return (
      <div className="text-center py-12">
        <FunnelIcon className="mx-auto h-12 w-12 text-slate-400" />
        <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
          ファネルがありません
        </h3>
        <p className="mt-2 text-sm text-slate-500">
          「新規ファネル」ボタンからコンバージョン経路を定義してください
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {funnels.map((funnel) => (
        <div
          key={funnel.id}
          className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div
            className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
            onClick={() => setExpandedFunnel(expandedFunnel === funnel.id ? null : funnel.id)}
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                <FunnelIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white">{funnel.name}</p>
                <p className="text-sm text-slate-500">
                  {funnel.funnel_steps.length} ステップ
                  {funnel.description && ` • ${funnel.description}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={funnel.is_active ? 'default' : 'secondary'}>
                {funnel.is_active ? 'アクティブ' : '非アクティブ'}
              </Badge>
              <ChevronIcon 
                className={`w-5 h-5 text-slate-400 transition-transform ${
                  expandedFunnel === funnel.id ? 'rotate-180' : ''
                }`} 
              />
            </div>
          </div>

          {expandedFunnel === funnel.id && (
            <div className="border-t border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-800/30">
              <FunnelChart 
                funnel={funnel} 
                steps={funnel.funnel_steps.sort((a, b) => a.step_order - b.step_order)} 
                projectId={projectId}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function FunnelIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" />
    </svg>
  )
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
    </svg>
  )
}

