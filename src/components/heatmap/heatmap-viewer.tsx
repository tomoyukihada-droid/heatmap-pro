'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { ScrollDepthOverlay } from './scroll-depth-overlay'
import type { Event } from '@/types/database'

// Dynamic import for heatmap.js (client-side only)
let h337: typeof import('heatmap.js') | null = null
if (typeof window !== 'undefined') {
  import('heatmap.js').then(mod => {
    h337 = mod.default || mod
  })
}

interface EventWithSession extends Event {
  sessions?: {
    device_type: string | null
    viewport_width: number | null
    viewport_height: number | null
  }
}

interface HeatmapViewerProps {
  projectId: string
  domain: string
  pages: { path: string; url: string }[]
  selectedPath: string
  selectedType: 'click' | 'scroll' | 'attention'
  events: EventWithSession[]
  pageUrl: string
}

interface ClickData {
  x: number
  y: number
  normalizedX?: number
  normalizedY?: number
  viewportWidth?: number
  documentWidth?: number
  documentHeight?: number
}

export function HeatmapViewer({
  projectId,
  domain,
  pages,
  selectedPath,
  selectedType,
  events,
  pageUrl,
}: HeatmapViewerProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const containerRef = useRef<HTMLDivElement>(null)
  const heatmapRef = useRef<HTMLDivElement>(null)
  const heatmapInstanceRef = useRef<unknown>(null)
  
  const [deviceFilter, setDeviceFilter] = useState<'all' | 'desktop' | 'mobile'>('all')
  const [iframeError, setIframeError] = useState(false)
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 })

  // Filter events by device
  const filteredEvents = events.filter(event => {
    if (deviceFilter === 'all') return true
    return event.sessions?.device_type === deviceFilter
  })

  // Handle page selection
  const handlePageChange = (path: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('path', path)
    router.push(`/projects/${projectId}/heatmap?${params.toString()}`)
  }

  // Handle type selection
  const handleTypeChange = (type: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('type', type)
    router.push(`/projects/${projectId}/heatmap?${params.toString()}`)
  }

  // Initialize heatmap
  const initHeatmap = useCallback(() => {
    if (!heatmapRef.current || !h337 || selectedType !== 'click') return

    // Clear existing heatmap
    if (heatmapInstanceRef.current) {
      heatmapRef.current.innerHTML = ''
    }

    const heatmapInstance = h337.create({
      container: heatmapRef.current,
      radius: 25,
      maxOpacity: 0.6,
      minOpacity: 0.1,
      blur: 0.85,
      gradient: {
        0.1: '#3b82f6',
        0.25: '#22d3ee',
        0.5: '#22c55e',
        0.75: '#eab308',
        1.0: '#ef4444',
      },
    })

    heatmapInstanceRef.current = heatmapInstance

    // Process click events
    const clickPoints = filteredEvents
      .filter(e => e.type === 'click' && e.data)
      .map(e => {
        const data = e.data as unknown as ClickData
        // Use normalized coordinates if available
        if (data.normalizedX !== undefined && data.normalizedY !== undefined) {
          return {
            x: Math.round(data.normalizedX * containerSize.width),
            y: Math.round(data.normalizedY * containerSize.height),
            value: 1,
          }
        }
        // Fallback to absolute coordinates
        if (data.x !== undefined && data.y !== undefined && data.documentWidth && data.documentHeight) {
          return {
            x: Math.round((data.x / data.documentWidth) * containerSize.width),
            y: Math.round((data.y / data.documentHeight) * containerSize.height),
            value: 1,
          }
        }
        return null
      })
      .filter((p): p is { x: number; y: number; value: number } => p !== null)

    if (clickPoints.length > 0) {
      heatmapInstance.setData({
        min: 0,
        max: Math.max(5, Math.ceil(clickPoints.length / 20)),
        data: clickPoints,
      })
    }
  }, [filteredEvents, containerSize, selectedType])

  // Update container size on resize
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setContainerSize({
          width: rect.width,
          height: Math.max(600, rect.width * 1.5), // Approximate page aspect ratio
        })
      }
    }

    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  // Initialize heatmap when data or type changes
  useEffect(() => {
    if (selectedType === 'click') {
      const timer = setTimeout(() => initHeatmap(), 100)
      return () => clearTimeout(timer)
    }
  }, [initHeatmap, selectedType])

  // Calculate scroll depth stats
  const scrollStats = selectedType === 'scroll' ? calculateScrollStats(filteredEvents) : null

  return (
    <div className="space-y-4">
      {/* Controls */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">
                ページ
              </label>
              <Select value={selectedPath} onValueChange={handlePageChange}>
                <SelectTrigger>
                  <SelectValue placeholder="ページを選択" />
                </SelectTrigger>
                <SelectContent>
                  {pages.map((page) => (
                    <SelectItem key={page.path} value={page.path}>
                      {page.path}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">
                デバイス
              </label>
              <Select value={deviceFilter} onValueChange={(v) => setDeviceFilter(v as typeof deviceFilter)}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">すべて</SelectItem>
                  <SelectItem value="desktop">PC</SelectItem>
                  <SelectItem value="mobile">スマホ</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">
                表示タイプ
              </label>
              <Tabs value={selectedType} onValueChange={handleTypeChange}>
                <TabsList>
                  <TabsTrigger value="click">クリック</TabsTrigger>
                  <TabsTrigger value="scroll">スクロール</TabsTrigger>
                  <TabsTrigger value="attention">アテンション</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <Badge variant="outline">
                {filteredEvents.length.toLocaleString()} イベント
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Heatmap Display */}
      <Card>
        <CardContent className="p-4">
          <div 
            ref={containerRef}
            className="relative bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden"
            style={{ minHeight: containerSize.height }}
          >
            {/* Background: iframe or placeholder */}
            {!iframeError ? (
              <iframe
                src={pageUrl}
                className="absolute inset-0 w-full h-full border-0"
                style={{ pointerEvents: 'none' }}
                onError={() => setIframeError(true)}
                sandbox="allow-same-origin"
                title="Page Preview"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500">
                <WarningIcon className="w-16 h-16 mb-4" />
                <p className="text-lg font-medium">プレビューを読み込めません</p>
                <p className="text-sm mt-2">
                  X-Frame-Options制限により、このサイトはiframeで表示できません
                </p>
                <p className="text-xs mt-1 text-slate-400">
                  ヒートマップデータは引き続き表示されます
                </p>
              </div>
            )}

            {/* Heatmap Overlay */}
            {selectedType === 'click' && (
              <div
                ref={heatmapRef}
                className="absolute inset-0 pointer-events-none"
                style={{ zIndex: 10 }}
              />
            )}

            {/* Scroll Depth Overlay */}
            {selectedType === 'scroll' && scrollStats && (
              <ScrollDepthOverlay stats={scrollStats} height={containerSize.height} />
            )}

            {/* Attention Overlay */}
            {selectedType === 'attention' && (
              <AttentionOverlay events={filteredEvents} height={containerSize.height} />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Legend */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {selectedType === 'click' && 'クリック密度'}
                {selectedType === 'scroll' && 'スクロール到達率'}
                {selectedType === 'attention' && 'アテンション密度'}
              </span>
              <div className="flex items-center gap-1">
                <span className="text-xs text-slate-500">低</span>
                <div className="w-32 h-3 rounded-full bg-gradient-to-r from-blue-500 via-green-500 via-yellow-500 to-red-500" />
                <span className="text-xs text-slate-500">高</span>
              </div>
            </div>
            <div className="text-sm text-slate-500">
              {selectedType === 'scroll' && scrollStats && (
                <span>平均読了率: {scrollStats.average.toFixed(1)}%</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// Calculate scroll depth statistics
function calculateScrollStats(events: Event[]) {
  const scrollEvents = events.filter(e => e.type === 'scroll')
  
  if (scrollEvents.length === 0) {
    return { average: 0, depths: { 25: 0, 50: 0, 75: 0, 100: 0 } }
  }

  // Get max depth per session
  const sessionMaxDepths = new Map<string, number>()
  
  scrollEvents.forEach(e => {
    const data = e.data as unknown as { maxDepthPercent?: number }
    const depth = data.maxDepthPercent || 0
    const current = sessionMaxDepths.get(e.session_id) || 0
    if (depth > current) {
      sessionMaxDepths.set(e.session_id, depth)
    }
  })

  const depths = Array.from(sessionMaxDepths.values())
  const average = depths.reduce((a, b) => a + b, 0) / depths.length

  const totalSessions = depths.length
  const depths25 = depths.filter(d => d >= 25).length
  const depths50 = depths.filter(d => d >= 50).length
  const depths75 = depths.filter(d => d >= 75).length
  const depths100 = depths.filter(d => d >= 100).length

  return {
    average,
    depths: {
      25: (depths25 / totalSessions) * 100,
      50: (depths50 / totalSessions) * 100,
      75: (depths75 / totalSessions) * 100,
      100: (depths100 / totalSessions) * 100,
    },
  }
}

// Attention Overlay Component
function AttentionOverlay({ events, height }: { events: Event[]; height: number }) {
  // Group attention events by viewport position
  const attentionData = events
    .filter(e => e.type === 'attention')
    .map(e => {
      const data = e.data as unknown as { viewportScrollY?: number; timeOnPageMs?: number }
      return {
        y: data.viewportScrollY || 0,
        time: data.timeOnPageMs || 0,
      }
    })

  if (attentionData.length === 0) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <p className="text-slate-500">アテンションデータがありません</p>
      </div>
    )
  }

  // Create segments based on scroll position
  const segments = 10
  const segmentHeight = height / segments
  const segmentTimes = Array(segments).fill(0)

  attentionData.forEach(d => {
    const segmentIndex = Math.min(Math.floor((d.y / height) * segments), segments - 1)
    segmentTimes[segmentIndex] += d.time
  })

  const maxTime = Math.max(...segmentTimes)

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 10 }}>
      {segmentTimes.map((time, i) => {
        const opacity = maxTime > 0 ? (time / maxTime) * 0.7 : 0
        return (
          <div
            key={i}
            className="absolute left-0 right-0"
            style={{
              top: i * segmentHeight,
              height: segmentHeight,
              background: `rgba(239, 68, 68, ${opacity})`,
            }}
          />
        )
      })}
    </div>
  )
}

function WarningIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  )
}

