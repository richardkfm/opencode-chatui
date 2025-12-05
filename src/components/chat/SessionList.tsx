import { useState, useMemo } from 'react'
import { Plus, MessageSquare, Trash2, ChevronDown, ChevronRight, Share2 } from 'lucide-react'
import type { Session } from '@/hooks/useOpencode'

interface SessionListProps {
  sessions: Session[]
  currentSession: Session | null
  onSelect: (session: Session) => void
  onDelete: (sessionId: string) => void
  onNew: () => void
}

export function SessionList({
  sessions,
  currentSession,
  onSelect,
  onDelete,
  onNew,
}: SessionListProps) {
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set())

  const { topLevel, children } = useMemo(() => {
    const topLevel: Session[] = []
    const children: Record<string, Session[]> = {}

    for (const session of sessions) {
      if (session.parentId) {
        if (!children[session.parentId]) {
          children[session.parentId] = []
        }
        children[session.parentId].push(session)
      } else {
        topLevel.push(session)
      }
    }

    return { topLevel, children }
  }, [sessions])

  const toggleExpand = (sessionId: string) => {
    setExpandedSessions(prev => {
      const next = new Set(prev)
      if (next.has(sessionId)) {
        next.delete(sessionId)
      } else {
        next.add(sessionId)
      }
      return next
    })
  }

  const renderSession = (session: Session, depth = 0) => {
    const hasChildren = children[session.id]?.length > 0
    const isExpanded = expandedSessions.has(session.id)
    const childSessions = children[session.id] || []

    return (
      <div key={session.id}>
        <div
          className={`group flex items-center gap-1 p-2 rounded-lg cursor-pointer transition-colors ${
            currentSession?.id === session.id
              ? 'bg-gray-700'
              : 'hover:bg-gray-800'
          }`}
          style={{ paddingLeft: `${8 + depth * 16}px` }}
          onClick={() => onSelect(session)}
        >
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation()
                toggleExpand(session.id)
              }}
              className="p-0.5 hover:bg-gray-600 rounded"
            >
              {isExpanded ? (
                <ChevronDown className="w-3 h-3 text-gray-400" />
              ) : (
                <ChevronRight className="w-3 h-3 text-gray-400" />
              )}
            </button>
          ) : (
            <span className="w-4" />
          )}
          <MessageSquare className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <span className="flex-1 text-sm text-gray-300 truncate">
            {session.title || 'Untitled'}
          </span>
          {session.share?.url && (
            <Share2 className="w-3 h-3 text-blue-400 flex-shrink-0" title="Shared" />
          )}
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDelete(session.id)
            }}
            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-600 rounded transition-all"
          >
            <Trash2 className="w-3 h-3 text-gray-400 hover:text-red-400" />
          </button>
        </div>

        {hasChildren && isExpanded && (
          <div className="ml-2 border-l border-gray-700">
            {childSessions.map((child) => renderSession(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="w-64 bg-gray-850 border-r border-gray-700 flex flex-col h-full">
      <div className="p-3 border-b border-gray-700">
        <button
          onClick={onNew}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {topLevel.map((session) => renderSession(session))}

        {sessions.length === 0 && (
          <div className="text-center py-8 text-gray-500 text-sm">
            No conversations yet
          </div>
        )}
      </div>
    </div>
  )
}
