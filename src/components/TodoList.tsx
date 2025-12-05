import { CheckCircle2, Circle, Loader2, AlertCircle } from 'lucide-react'

interface Todo {
  content: string
  status: 'pending' | 'in_progress' | 'completed' | 'error' | string
  activeForm?: string
}

interface TodoListProps {
  todos: Todo[]
}

const statusConfig: Record<string, {
  icon: React.ReactNode
  bgColor: string
  borderColor: string
  textColor: string
  label: string
}> = {
  pending: {
    icon: <Circle className="w-4 h-4" />,
    bgColor: 'bg-gray-800/50',
    borderColor: 'border-gray-600',
    textColor: 'text-gray-400',
    label: 'Pending',
  },
  in_progress: {
    icon: <Loader2 className="w-4 h-4 animate-spin" />,
    bgColor: 'bg-blue-900/30',
    borderColor: 'border-blue-500/50',
    textColor: 'text-blue-400',
    label: 'In Progress',
  },
  completed: {
    icon: <CheckCircle2 className="w-4 h-4" />,
    bgColor: 'bg-green-900/30',
    borderColor: 'border-green-500/50',
    textColor: 'text-green-400',
    label: 'Completed',
  },
  error: {
    icon: <AlertCircle className="w-4 h-4" />,
    bgColor: 'bg-red-900/30',
    borderColor: 'border-red-500/50',
    textColor: 'text-red-400',
    label: 'Error',
  },
}

function getStatusConfig(status: string) {
  return statusConfig[status] || statusConfig.pending
}

export function TodoList({ todos }: TodoListProps) {
  if (!todos || todos.length === 0) {
    return null
  }

  const completedCount = todos.filter(t => t.status === 'completed').length
  const totalCount = todos.length
  const progress = Math.round((completedCount / totalCount) * 100)

  return (
    <div className="my-3 border border-gray-700 rounded-lg overflow-hidden bg-gray-800/50">
      {/* Header with progress */}
      <div className="px-3 py-2 bg-gray-800 border-b border-gray-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-200">Tasks</span>
          <span className="text-xs text-gray-500">
            {completedCount}/{totalCount}
          </span>
        </div>

        {/* Progress bar */}
        <div className="flex items-center gap-2">
          <div className="w-24 h-1.5 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-green-500 to-green-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-xs text-gray-500 w-8">{progress}%</span>
        </div>
      </div>

      {/* Todo items */}
      <div className="divide-y divide-gray-700/50">
        {todos.map((todo, index) => {
          const config = getStatusConfig(todo.status)

          return (
            <div
              key={index}
              className={`flex items-start gap-3 px-3 py-2.5 ${config.bgColor} transition-colors`}
            >
              {/* Status icon */}
              <div className={`mt-0.5 ${config.textColor}`}>
                {config.icon}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${
                  todo.status === 'completed'
                    ? 'text-gray-500 line-through'
                    : 'text-gray-200'
                }`}>
                  {todo.content}
                </p>
                {todo.activeForm && todo.status === 'in_progress' && (
                  <p className="text-xs text-blue-400 mt-0.5">
                    {todo.activeForm}...
                  </p>
                )}
              </div>

              {/* Status badge */}
              <span className={`text-xs px-2 py-0.5 rounded-full border ${config.borderColor} ${config.textColor} flex-shrink-0`}>
                {config.label}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Helper to parse todo tool input
export function parseTodoInput(input: Record<string, any>): Todo[] | null {
  if (!input) return null

  // Try different possible field names
  const todos = input.todos || input.items || input.tasks

  if (!todos || !Array.isArray(todos)) {
    return null
  }

  return todos.map(t => ({
    content: t.content || t.text || t.title || '',
    status: t.status || 'pending',
    activeForm: t.activeForm || t.active_form,
  }))
}
