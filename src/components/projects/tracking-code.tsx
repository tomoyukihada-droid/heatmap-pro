'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

interface TrackingCodeProps {
  trackingId: string
}

export function TrackingCode({ trackingId }: TrackingCodeProps) {
  const [copied, setCopied] = useState(false)
  const [trackerUrl, setTrackerUrl] = useState<string>('')
  const [code, setCode] = useState<string>('')

  // クライアント側でのみURLを生成してHydrationエラーを回避
  useEffect(() => {
    const url = typeof window !== 'undefined' 
      ? `${window.location.origin}/tracker.js`
      : `${process.env.NEXT_PUBLIC_APP_URL || 'https://your-domain.com'}/tracker.js`
    
    setTrackerUrl(url)
    setCode(`<!-- Heatmap Tracking Code -->
<script src="${url}" data-tracking-id="${trackingId}" defer></script>`)
  }, [trackingId])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      toast.success('コピーしました')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('コピーに失敗しました')
    }
  }

  // コードが生成されるまでローディング表示
  if (!code) {
    return (
      <div className="space-y-4">
        <div className="relative">
          <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-sm overflow-x-auto">
            <code>読み込み中...</code>
          </pre>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-sm overflow-x-auto">
          <code>{code}</code>
        </pre>
        <Button
          size="sm"
          variant="secondary"
          className="absolute top-2 right-2"
          onClick={handleCopy}
        >
          {copied ? (
            <>
              <CheckIcon className="w-4 h-4 mr-1" />
              コピー済み
            </>
          ) : (
            <>
              <CopyIcon className="w-4 h-4 mr-1" />
              コピー
            </>
          )}
        </Button>
      </div>

      <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
        <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
          設置手順
        </h4>
        <ol className="list-decimal list-inside space-y-1 text-sm text-blue-800 dark:text-blue-200">
          <li>上記のコードをコピーします</li>
          <li>対象サイトのHTMLファイルを開きます</li>
          <li><code className="px-1 py-0.5 rounded bg-blue-100 dark:bg-blue-800">&lt;head&gt;</code> タグ内に貼り付けます</li>
          <li>保存してサイトを公開します</li>
        </ol>
      </div>

      <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
        <h4 className="font-medium text-amber-900 dark:text-amber-100 mb-2">
          注意事項
        </h4>
        <ul className="list-disc list-inside space-y-1 text-sm text-amber-800 dark:text-amber-200">
          <li>トラッキングIDは外部に公開しないでください</li>
          <li>データの収集開始には数分かかる場合があります</li>
          <li>複数ページで計測する場合は、全ページに設置してください</li>
        </ul>
      </div>
    </div>
  )
}

function CopyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
    </svg>
  )
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  )
}

