'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CreateProjectDialog } from '@/components/projects/create-project-dialog'
import type { Project } from '@/types/database'

interface OrganizationProjectsProps {
  projects: Project[]
  organizationId: string
  isOwner: boolean
}

export function OrganizationProjects({ projects, organizationId, isOwner }: OrganizationProjectsProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>プロジェクト</CardTitle>
          <CardDescription>この組織のプロジェクト一覧</CardDescription>
        </div>
        <CreateProjectDialog organizationId={organizationId} />
      </CardHeader>
      <CardContent>
        {projects.length > 0 ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="flex items-center justify-between py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-6 px-6 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 flex items-center justify-center">
                    <GlobeIcon className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{project.name}</p>
                    <p className="text-sm text-slate-500">{project.domain}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={project.is_active ? 'default' : 'secondary'}>
                    {project.is_active ? 'アクティブ' : '非アクティブ'}
                  </Badge>
                  <ChevronRightIcon className="w-5 h-5 text-slate-400" />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <GlobeIcon className="mx-auto h-12 w-12 text-slate-400" />
            <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
              プロジェクトがありません
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              最初のプロジェクトを作成して、ヒートマップ分析を始めましょう
            </p>
            <div className="mt-4">
              <CreateProjectDialog organizationId={organizationId} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function GlobeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
    </svg>
  )
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
    </svg>
  )
}

