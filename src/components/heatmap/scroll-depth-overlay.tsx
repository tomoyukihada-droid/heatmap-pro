'use client'

interface ScrollDepthOverlayProps {
  stats: {
    average: number
    depths: {
      25: number
      50: number
      75: number
      100: number
    }
  }
  height: number
}

export function ScrollDepthOverlay({ stats, height }: ScrollDepthOverlayProps) {
  const depthMarkers = [
    { percent: 25, label: '25%', color: 'bg-green-500' },
    { percent: 50, label: '50%', color: 'bg-yellow-500' },
    { percent: 75, label: '75%', color: 'bg-orange-500' },
    { percent: 100, label: '100%', color: 'bg-red-500' },
  ]

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 10 }}>
      {/* Gradient overlay showing scroll depth */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(
            to bottom,
            rgba(34, 197, 94, 0.4) 0%,
            rgba(34, 197, 94, ${stats.depths[25] / 100 * 0.5}) 25%,
            rgba(234, 179, 8, ${stats.depths[50] / 100 * 0.5}) 50%,
            rgba(249, 115, 22, ${stats.depths[75] / 100 * 0.5}) 75%,
            rgba(239, 68, 68, ${stats.depths[100] / 100 * 0.5}) 100%
          )`,
        }}
      />

      {/* Depth markers */}
      {depthMarkers.map((marker) => (
        <div
          key={marker.percent}
          className="absolute left-0 right-0 flex items-center"
          style={{ top: `${marker.percent}%` }}
        >
          <div className={`h-0.5 flex-1 ${marker.color} opacity-50`} />
          <div className="absolute right-4 flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-xs font-medium text-white ${marker.color}`}>
              {marker.label}
            </span>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 bg-white/80 dark:bg-slate-800/80 px-2 py-0.5 rounded">
              {stats.depths[marker.percent as 25 | 50 | 75 | 100].toFixed(1)}% 到達
            </span>
          </div>
        </div>
      ))}

      {/* Stats panel */}
      <div className="absolute top-4 left-4 bg-white/90 dark:bg-slate-800/90 rounded-lg p-4 shadow-lg">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
          スクロール深度統計
        </h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-400">平均読了率</span>
            <span className="font-medium text-slate-900 dark:text-white">
              {stats.average.toFixed(1)}%
            </span>
          </div>
          {depthMarkers.map((marker) => (
            <div key={marker.percent} className="flex justify-between gap-4">
              <span className="text-slate-600 dark:text-slate-400">{marker.label} 到達</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {stats.depths[marker.percent as 25 | 50 | 75 | 100].toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

