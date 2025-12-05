import { useState, useEffect } from 'react'
import { useTRPC } from '@/integrations/trpc/react'
import { useQuery } from '@tanstack/react-query'
import {
  CheckCircle2,
  Circle,
  Loader2,
  ListTodo,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-react'

interface SessionTodoPanelProps {
  sessionId: string
  isOpen: boolean
  onClose: () => void
}

export function SessionTodoPanel({ sessionId, isOpen, onClose }: SessionTodoPanelProps) {
  const trpc = useTRPC()
  const [isAnimating, setIsAnimating] = useState(false)
  const [shouldRender, setShouldRender] = useState(false)

  // Handle animation states
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true)
      // Small delay to trigger animation
      requestAnimationFrame(() => {
        setIsAnimating(true)
      })
    } else {
      setIsAnimating(false)
      // Wait for animation to complete before removing from DOM
      const timer = setTimeout(() => {
        setShouldRender(false)
      }, 300)
      return () => clearTimeout(timer)
    }
  }, [isOpen])

  const todosQuery = useQuery({
    ...trpc.opencode.getSessionTodos.queryOptions({ sessionId }),
    refetchInterval: 3000, // Refresh every 3 seconds
    enabled: isOpen,
  })

  const todos = todosQuery.data || []

  const completedCount = todos.filter((t: any) => t.status === 'completed').length
  const totalCount = todos.length
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0

  if (!shouldRender) return null

  return (
    <div
      className={`fixed right-0 top-[80px] bottom-[24px] w-80 bg-gray-900 border-l border-gray-700 shadow-xl z-20 flex flex-col transition-transform duration-300 ease-out ${
        isAnimating ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <ListTodo className="w-5 h-5 text-orange-500" />
          <span className="font-semibold text-white">Tasks</span>
          <span className="text-xs text-gray-500">
            ({completedCount}/{totalCount})
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-700 rounded transition-colors"
        >
          <X className="w-4 h-4 text-gray-400" />
        </button>
      </div>

      {/* Progress Bar */}
      {totalCount > 0 && (
        <div className="px-4 py-2 bg-gray-850">
          <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-green-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Todo List */}
      <div className="flex-1 overflow-y-auto p-4">
        {todosQuery.isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : todos.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <ListTodo className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No tasks yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {todos.map((todo: any, idx: number) => (
              <TodoItem key={todo.id || idx} todo={todo} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function TodoItem({ todo }: { todo: any }) {
  const statusConfig: Record<string, {
    icon: React.ReactNode
    bgColor: string
    textColor: string
  }> = {
    pending: {
      icon: <Circle className="w-4 h-4" />,
      bgColor: 'bg-gray-800/50',
      textColor: 'text-gray-400',
    },
    in_progress: {
      icon: <Loader2 className="w-4 h-4 animate-spin" />,
      bgColor: 'bg-blue-900/30',
      textColor: 'text-blue-400',
    },
    completed: {
      icon: <CheckCircle2 className="w-4 h-4" />,
      bgColor: 'bg-green-900/30',
      textColor: 'text-green-400',
    },
    cancelled: {
      icon: <X className="w-4 h-4" />,
      bgColor: 'bg-red-900/30',
      textColor: 'text-red-400',
    },
  }

  const config = statusConfig[todo.status] || statusConfig.pending

  return (
    <div className={`flex items-start gap-2 p-2 rounded-lg ${config.bgColor}`}>
      <div className={`mt-0.5 ${config.textColor}`}>
        {config.icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm ${todo.status === 'completed' ? 'line-through text-gray-500' : 'text-gray-200'}`}>
          {todo.content}
        </p>
        {todo.priority && todo.priority !== 'medium' && (
          <span className={`text-xs px-1.5 py-0.5 rounded mt-1 inline-block ${
            todo.priority === 'high' ? 'bg-red-500/20 text-red-400' : 'bg-gray-700 text-gray-400'
          }`}>
            {todo.priority}
          </span>
        )}
      </div>
    </div>
  )
}

// Floating button to toggle todo panel
export function TodoPanelToggle({
  onClick,
  todoCount,
  isActive,
}: {
  onClick: () => void
  todoCount: number
  isActive: boolean
}) {
  if (todoCount === 0) return null

  return (
    <button
      onClick={onClick}
      className={`fixed right-4 bottom-4 z-20 flex items-center gap-2 px-3 py-2 rounded-lg shadow-lg transition-colors ${
        isActive
          ? 'bg-orange-600 text-white'
          : 'bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-600'
      }`}
    >
      <ListTodo className="w-4 h-4" />
      <span className="text-sm font-medium">{todoCount} Tasks</span>
    </button>
  )
}
