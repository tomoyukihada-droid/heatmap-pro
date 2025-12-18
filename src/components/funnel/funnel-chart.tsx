'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
} from 'recharts'
import type { Funnel, FunnelStep } from '@/types/database'

interface FunnelChartProps {
  funnel: Funnel
  steps: FunnelStep[]
  projectId: string
}

interface StepData {
  name: string
  users: number
  conversionRate: number
  dropoffRate: number
}

export function FunnelChart({ funnel, steps, projectId }: FunnelChartProps) {
  const [data, setData] = useState<StepData[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const calculateFunnelData = async () => {
      setLoading(true)

      // Get all sessions for this project
      const { data: sessions } = await supabase
        .from('sessions')
        .select('id')
        .eq('project_id', projectId)

      if (!sessions || sessions.length === 0) {
        setData(steps.map(step => ({
          name: step.name,
          users: 0,
          conversionRate: 0,
          dropoffRate: 0,
        })))
        setLoading(false)
        return
      }

      const sessionIds = sessions.map(s => s.id)

      // Calculate users at each step
      const stepData: StepData[] = []
      let previousUsers = 0

      for (let i = 0; i < steps.length; i++) {
        const step = steps[i]
        let matchingSessionIds: string[] = sessionIds

        // Filter sessions that match this step's conditions
        if (i > 0 && stepData[i - 1]) {
          // For subsequent steps, only consider sessions that passed previous step
          // This is a simplified implementation - real funnel analysis would track sequence
        }

        const users = await countMatchingSessions(supabase, matchingSessionIds, step)
        
        const conversionRate = i === 0 
          ? 100 
          : previousUsers > 0 
            ? (users / previousUsers) * 100 
            : 0

        const dropoffRate = i === 0 
          ? 0 
          : previousUsers > 0 
            ? ((previousUsers - users) / previousUsers) * 100 
            : 0

        stepData.push({
          name: step.name,
          users,
          conversionRate: Math.round(conversionRate * 10) / 10,
          dropoffRate: Math.round(dropoffRate * 10) / 10,
        })

        previousUsers = users
      }

      setData(stepData)
      setLoading(false)
    }

    calculateFunnelData()
  }, [funnel.id, steps, projectId, supabase])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500" />
      </div>
    )
  }

  const totalConversion = data.length >= 2 && data[0].users > 0
    ? ((data[data.length - 1].users / data[0].users) * 100).toFixed(1)
    : 0

  const colors = ['#8b5cf6', '#a855f7', '#c084fc', '#d8b4fe', '#e9d5ff']

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <p className="text-sm text-slate-500 dark:text-slate-400">入口ユーザー</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {data[0]?.users.toLocaleString() || 0}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <p className="text-sm text-slate-500 dark:text-slate-400">完了ユーザー</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {data[data.length - 1]?.users.toLocaleString() || 0}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <p className="text-sm text-slate-500 dark:text-slate-400">総コンバージョン率</p>
          <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
            {totalConversion}%
          </p>
        </div>
      </div>

      {/* Funnel Visualization */}
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" barSize={40}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" domain={[0, 'dataMax']} />
            <YAxis type="category" dataKey="name" width={120} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload[0]) return null
                const item = payload[0].payload as StepData
                return (
                  <div className="bg-white dark:bg-slate-800 p-3 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700">
                    <p className="font-medium text-slate-900 dark:text-white">{item.name}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      ユーザー: {item.users.toLocaleString()}
                    </p>
                    <p className="text-sm text-purple-600 dark:text-purple-400">
                      通過率: {item.conversionRate}%
                    </p>
                    {item.dropoffRate > 0 && (
                      <p className="text-sm text-red-600 dark:text-red-400">
                        離脱率: {item.dropoffRate}%
                      </p>
                    )}
                  </div>
                )
              }}
            />
            <Bar dataKey="users" radius={[0, 4, 4, 0]}>
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Step Details */}
      <div className="space-y-2">
        {data.map((step, index) => (
          <div
            key={index}
            className="flex items-center gap-4 p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <div 
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: colors[index % colors.length] }}
            />
            <span className="font-medium text-slate-900 dark:text-white flex-1">
              {step.name}
            </span>
            <span className="text-sm text-slate-600 dark:text-slate-300">
              {step.users.toLocaleString()} ユーザー
            </span>
            {index > 0 && (
              <>
                <span className="text-sm text-purple-600 dark:text-purple-400">
                  {step.conversionRate}% 通過
                </span>
                <span className="text-sm text-red-600 dark:text-red-400">
                  {step.dropoffRate}% 離脱
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// Helper function to count matching sessions
async function countMatchingSessions(
  supabase: ReturnType<typeof createClient>,
  sessionIds: string[],
  step: FunnelStep
): Promise<number> {
  const conditions = step.conditions as {
    url_pattern?: string
    url_match_type?: string
    element_selector?: string
    event_name?: string
    event_definition_id?: string
  }

  let query = supabase
    .from('events')
    .select('session_id', { count: 'exact', head: false })
    .in('session_id', sessionIds)

  // If event_definition_id is set, use it to match events
  if (conditions.event_definition_id) {
    query = query.eq('event_definition_id', conditions.event_definition_id)
  } else {
    // Fallback to legacy matching logic
    // Add type filter
    if (step.type === 'pageview') {
      query = query.eq('type', 'pageview')
      
      if (conditions.url_pattern) {
        if (conditions.url_match_type === 'exact') {
          query = query.eq('page_path', conditions.url_pattern)
        } else if (conditions.url_match_type === 'contains') {
          query = query.ilike('page_path', `%${conditions.url_pattern}%`)
        }
        // Note: regex matching would need custom handling
      }
    } else if (step.type === 'click') {
      query = query.eq('type', 'click')
      // For click events, we'd need to check the data JSON for element_selector
      // This is a simplified implementation - in production, you'd parse the JSONB data field
    } else if (step.type === 'form_submit') {
      query = query.eq('type', 'form_submit')
    } else if (step.type === 'custom') {
      query = query.eq('type', 'custom')
      if (conditions.event_name) {
        query = query.contains('data', { eventName: conditions.event_name })
      }
    }
  }

  const { data, error } = await query

  if (error) {
    console.error('Error counting sessions:', error)
    return 0
  }

  // Count unique sessions
  const uniqueSessionIds = new Set(data?.map(e => e.session_id) || [])
  return uniqueSessionIds.size
}

