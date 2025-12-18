'use client'

import Link from 'next/link'

interface PagesListProps {
  pages: { path: string; url: string }[]
  projectId: string
}

export function PagesList({ pages, projectId }: PagesListProps) {
  if (pages.length === 0) {
    return (
      <div className="text-center py-12">
        <PageIcon className="mx-auto h-12 w-12 text-slate-400" />
        <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
          データがありません
        </h3>
        <p className="mt-2 text-sm text-slate-500">
          トラッキングコードを設置すると、ページデータが表示されます
        </p>
      </div>
    )
  }

  return (
    <div className="divide-y divide-slate-200 dark:divide-slate-800">
      {pages.map((page, index) => (
        <div
          key={index}
          className="flex items-center justify-between py-3"
        >
          <div className="flex items-center gap-3">
            <PageIcon className="w-5 h-5 text-slate-400" />
            <div>
              <p className="font-medium text-slate-900 dark:text-white">{page.path}</p>
              <p className="text-sm text-slate-500 truncate max-w-md">{page.url}</p>
            </div>
          </div>
          <Link
            href={`/projects/${projectId}/heatmap?path=${encodeURIComponent(page.path)}`}
            className="text-sm font-medium text-orange-600 hover:text-orange-500"
          >
            ヒートマップを見る →
          </Link>
        </div>
      ))}
    </div>
  )
}

function PageIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  )
}

