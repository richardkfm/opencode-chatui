import { useState, useMemo } from 'react'
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Pencil,
  FilePlus,
  FolderOpen,
  Search,
  Terminal,
  CheckCircle,
  XCircle,
  Loader2,
  Clock,
  GitCompare,
  ListTodo,
} from 'lucide-react'
import { DiffViewer, parseEditToolOutput } from './DiffViewer'
import { TodoList, parseTodoInput } from './TodoList'
import { FileViewer, parseWriteToolInput, parseReadToolOutput } from './FileViewer'
import { GrepResults, parseGrepOutput } from './GrepResults'
import { DirectoryTree, parseListToolOutput } from './DirectoryTree'

interface ToolCallProps {
  tool: string
  callID: string
  state: {
    status: 'pending' | 'running' | 'completed' | 'error'
    input?: Record<string, any>
    output?: string
    error?: string
    title?: string
    metadata?: Record<string, any>
    time?: { start: number; end: number }
  }
  defaultExpanded?: boolean
}

const toolIcons: Record<string, React.ReactNode> = {
  read: <FileText className="w-4 h-4" />,
  edit: <Pencil className="w-4 h-4" />,
  write: <FilePlus className="w-4 h-4" />,
  list: <FolderOpen className="w-4 h-4" />,
  glob: <Search className="w-4 h-4" />,
  bash: <Terminal className="w-4 h-4" />,
  search: <Search className="w-4 h-4" />,
  todowrite: <ListTodo className="w-4 h-4" />,
  todo: <ListTodo className="w-4 h-4" />,
}

const toolDisplayNames: Record<string, string> = {
  read: 'Read File',
  edit: 'Edit File',
  write: 'Write File',
  list: 'List Directory',
  glob: 'Find Files',
  bash: 'Run Command',
  search: 'Search',
  todowrite: 'Update Tasks',
  todo: 'Tasks',
}

const statusIcons: Record<string, React.ReactNode> = {
  pending: <Clock className="w-4 h-4 text-yellow-400" />,
  running: <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />,
  completed: <CheckCircle className="w-4 h-4 text-green-400" />,
  error: <XCircle className="w-4 h-4 text-red-400" />,
}

export function ToolCall({ tool, callID, state, defaultExpanded = false }: ToolCallProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)

  const toolLower = tool.toLowerCase()
  const icon = toolIcons[toolLower] || <Terminal className="w-4 h-4" />
  const displayName = toolDisplayNames[toolLower] || tool
  const statusIcon = statusIcons[state.status] || null

  const title = state.title || (state.input?.file_path || state.input?.filePath || state.input?.path || state.input?.pattern || callID)

  const duration = state.time ? state.time.end - state.time.start : null

  // Check if this is an edit operation with diff data
  const isEditTool = toolLower === 'edit'
  const diffData = useMemo(() => {
    if (!isEditTool || !state.input) return null
    return parseEditToolOutput(state.input, state.output)
  }, [isEditTool, state.input, state.output])
  const hasDiff = diffData && (diffData.oldContent || diffData.newContent)

  // Check if this is a todo operation
  const isTodoTool = toolLower.includes('todo')
  const todoData = useMemo(() => {
    if (!isTodoTool || !state.input) return null
    return parseTodoInput(state.input)
  }, [isTodoTool, state.input])
  const hasTodos = todoData && todoData.length > 0

  // Check if this is a write operation
  const isWriteTool = toolLower === 'write'
  const writeData = useMemo(() => {
    if (!isWriteTool || !state.input) return null
    return parseWriteToolInput(state.input)
  }, [isWriteTool, state.input])
  const hasWriteContent = writeData && writeData.content

  // Check if this is a read operation
  const isReadTool = toolLower === 'read'
  const readData = useMemo(() => {
    if (!isReadTool || !state.input) return null
    return parseReadToolOutput(state.input, state.output)
  }, [isReadTool, state.input, state.output])
  const hasReadContent = readData && readData.content

  // Check if this is a grep/search operation
  const isGrepTool = toolLower === 'grep' || toolLower === 'search' || toolLower === 'glob'
  const grepData = useMemo(() => {
    if (!isGrepTool || !state.input) return null
    return parseGrepOutput(state.input, state.output)
  }, [isGrepTool, state.input, state.output])
  const hasGrepResults = grepData && grepData.matches.length > 0

  // Check if this is a list directory operation
  const isListTool = toolLower === 'list'
  const listData = useMemo(() => {
    if (!isListTool || !state.input) return null
    return parseListToolOutput(state.input, state.output)
  }, [isListTool, state.input, state.output])
  const hasListContent = listData && listData.treeOutput

  // Check if we have any special rendering
  const hasSpecialRendering = hasDiff || hasTodos || hasWriteContent || hasReadContent || hasGrepResults || hasListContent

  return (
    <div className="my-2 border border-gray-700 rounded-lg overflow-hidden bg-gray-800/50">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-700/50 transition-colors text-left"
      >
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
        )}
        <span className="text-orange-400">{icon}</span>
        <span className="text-sm font-medium text-gray-200">{displayName}</span>
        <span className="text-xs text-gray-500 truncate flex-1">{title}</span>
        {hasDiff && (
          <GitCompare className="w-4 h-4 text-blue-400 flex-shrink-0" title="Has diff" />
        )}
        {duration !== null && (
          <span className="text-xs text-gray-500">{duration}ms</span>
        )}
        {statusIcon}
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="border-t border-gray-700">
          {/* Todo List for todo operations */}
          {hasTodos && todoData && (
            <div className="p-3">
              <TodoList todos={todoData} />
            </div>
          )}

          {/* Diff View for edit operations */}
          {hasDiff && diffData && (
            <div className="p-3">
              <DiffViewer
                oldValue={diffData.oldContent}
                newValue={diffData.newContent}
                filePath={diffData.filePath}
              />
            </div>
          )}

          {/* File View for write operations */}
          {hasWriteContent && writeData && (
            <div className="p-3">
              <FileViewer
                content={writeData.content}
                filePath={writeData.filePath}
                isNewFile={true}
              />
            </div>
          )}

          {/* File View for read operations */}
          {hasReadContent && readData && (
            <div className="p-3">
              <FileViewer
                content={readData.content}
                filePath={readData.filePath}
                isNewFile={false}
              />
            </div>
          )}

          {/* Grep Results for search operations */}
          {hasGrepResults && grepData && (
            <div className="p-3">
              <GrepResults
                pattern={grepData.pattern}
                matches={grepData.matches}
              />
            </div>
          )}

          {/* Directory Tree for list operations */}
          {hasListContent && listData && (
            <div className="p-3">
              <DirectoryTree
                rootPath={listData.path}
                treeOutput={listData.treeOutput}
              />
            </div>
          )}

          {/* Input (for regular tools without special rendering) */}
          {!hasSpecialRendering && state.input && Object.keys(state.input).length > 0 && (
            <div className="p-3 border-b border-gray-700">
              <div className="text-xs font-semibold text-gray-400 uppercase mb-2">Input</div>
              <pre className="text-xs text-gray-300 bg-gray-900 p-2 rounded overflow-x-auto">
                {JSON.stringify(state.input, null, 2)}
              </pre>
            </div>
          )}

          {/* Output (for regular tools without special rendering) */}
          {!hasSpecialRendering && state.output && (
            <div className="p-3">
              <div className="text-xs font-semibold text-gray-400 uppercase mb-2">Output</div>
              <pre className="text-xs text-gray-300 bg-gray-900 p-2 rounded overflow-x-auto max-h-64 overflow-y-auto whitespace-pre-wrap">
                {state.output}
              </pre>
            </div>
          )}

          {/* Error */}
          {state.error && (
            <div className="p-3">
              <div className="text-xs font-semibold text-red-400 uppercase mb-2">Error</div>
              <pre className="text-xs text-red-300 bg-red-900/20 p-2 rounded overflow-x-auto">
                {state.error}
              </pre>
            </div>
          )}

          {/* Metadata */}
          {state.metadata && Object.keys(state.metadata).length > 0 && (
            <div className="px-3 pb-3">
              <div className="flex gap-4 text-xs text-gray-500">
                {state.metadata.count !== undefined && (
                  <span>Count: {state.metadata.count}</span>
                )}
                {state.metadata.truncated !== undefined && (
                  <span>Truncated: {state.metadata.truncated ? 'Yes' : 'No'}</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function StepInfo({
  reason,
  tokens,
  cost,
}: {
  reason?: string
  tokens?: {
    input: number
    output: number
    reasoning: number
    cache: { read: number; write: number }
  }
  cost?: number
}) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!tokens) return null

  return (
    <div className="my-2 text-xs">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-400 transition-colors"
      >
        {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        <span>
          Tokens: {tokens.input + tokens.output} ({tokens.input} in / {tokens.output} out)
          {tokens.cache.read > 0 && ` • Cache: ${tokens.cache.read} read`}
        </span>
      </button>

      {isExpanded && (
        <div className="mt-2 ml-5 p-2 bg-gray-800/50 rounded text-gray-400">
          <div>Input: {tokens.input}</div>
          <div>Output: {tokens.output}</div>
          {tokens.reasoning > 0 && <div>Reasoning: {tokens.reasoning}</div>}
          <div>Cache Read: {tokens.cache.read}</div>
          <div>Cache Write: {tokens.cache.write}</div>
          {reason && <div>Finish: {reason}</div>}
          {cost !== undefined && cost > 0 && <div>Cost: ${cost.toFixed(6)}</div>}
        </div>
      )}
    </div>
  )
}
