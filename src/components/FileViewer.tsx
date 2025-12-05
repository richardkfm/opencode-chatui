import { useState, useEffect } from 'react'
import { FileText, Copy, Check, X, Maximize2, FilePlus } from 'lucide-react'

interface FileViewerProps {
  content: string
  filePath?: string
  isNewFile?: boolean
  maxHeight?: string
}

// Simple language detection based on file extension
function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() || ''
  const langMap: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    py: 'python',
    rb: 'ruby',
    go: 'go',
    rs: 'rust',
    java: 'java',
    c: 'c',
    cpp: 'cpp',
    h: 'c',
    hpp: 'cpp',
    css: 'css',
    scss: 'scss',
    html: 'html',
    json: 'json',
    yaml: 'yaml',
    yml: 'yaml',
    md: 'markdown',
    sh: 'bash',
    bash: 'bash',
    zsh: 'bash',
    sql: 'sql',
    graphql: 'graphql',
    vue: 'vue',
    svelte: 'svelte',
  }
  return langMap[ext] || 'text'
}

// Modal for full-screen file view
function FileModal({
  isOpen,
  onClose,
  content,
  filePath,
  isNewFile,
}: {
  isOpen: boolean
  onClose: () => void
  content: string
  filePath?: string
  isNewFile?: boolean
}) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isOpen, onClose])

  const copyContent = () => {
    navigator.clipboard.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!isOpen) return null

  const lines = content.split('\n')
  const lineCount = lines.length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-[95vw] h-[90vh] bg-gray-900 rounded-xl border border-gray-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-3">
            {isNewFile ? (
              <FilePlus className="w-5 h-5 text-green-400" />
            ) : (
              <FileText className="w-5 h-5 text-gray-400" />
            )}
            <span className="text-base text-gray-200 font-medium">
              {filePath || 'File'}
            </span>
            <span className="text-sm text-gray-500">
              {lineCount} lines
            </span>
            {isNewFile && (
              <span className="text-xs px-2 py-0.5 bg-green-500/20 text-green-400 rounded-full">
                New File
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={copyContent}
              className="p-2 hover:bg-gray-700 rounded transition-colors"
              title="Copy content"
            >
              {copied ? (
                <Check className="w-5 h-5 text-green-400" />
              ) : (
                <Copy className="w-5 h-5 text-gray-400" />
              )}
            </button>

            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-700 rounded transition-colors"
              title="Close (Esc)"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto font-mono text-sm">
          {lines.map((line, idx) => (
            <div
              key={idx}
              className={`flex ${isNewFile ? 'bg-green-900/20' : ''}`}
            >
              <span className="w-12 text-right pr-3 text-gray-500 select-none border-r border-gray-700 flex-shrink-0 py-0.5">
                {idx + 1}
              </span>
              {isNewFile && (
                <span className="w-5 text-center text-green-400 flex-shrink-0 py-0.5">
                  +
                </span>
              )}
              <span className={`flex-1 px-3 whitespace-pre overflow-x-auto py-0.5 ${
                isNewFile ? 'text-green-300' : 'text-gray-300'
              }`}>
                {line || ' '}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function FileViewer({
  content,
  filePath,
  isNewFile = false,
  maxHeight = 'max-h-48',
}: FileViewerProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const copyContent = () => {
    navigator.clipboard.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const lines = content.split('\n')
  const lineCount = lines.length
  const heightClass = isExpanded ? 'max-h-[600px]' : maxHeight

  return (
    <>
      <div className="border border-gray-700 rounded-lg overflow-hidden bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-gray-800 border-b border-gray-700">
          <div className="flex items-center gap-3">
            {isNewFile ? (
              <FilePlus className="w-4 h-4 text-green-400" />
            ) : (
              <FileText className="w-4 h-4 text-gray-400" />
            )}
            <span className="text-sm text-gray-300 font-medium truncate max-w-[200px]">
              {filePath || 'File'}
            </span>
            <span className="text-xs text-gray-500">
              {lineCount} lines
            </span>
            {isNewFile && (
              <span className="text-xs text-green-400">+{lineCount}</span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                isExpanded
                  ? 'bg-gray-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              title={isExpanded ? 'Collapse' : 'Expand height'}
            >
              {isExpanded ? 'Less' : 'More'}
            </button>

            <button
              onClick={() => setIsModalOpen(true)}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
              title="Full screen"
            >
              <Maximize2 className="w-4 h-4 text-gray-400" />
            </button>

            <button
              onClick={copyContent}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
              title="Copy content"
            >
              {copied ? (
                <Check className="w-4 h-4 text-green-400" />
              ) : (
                <Copy className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className={`overflow-x-auto overflow-y-auto transition-all font-mono text-xs ${heightClass}`}>
          {lines.map((line, idx) => (
            <div
              key={idx}
              className={`flex ${isNewFile ? 'bg-green-900/20' : ''}`}
            >
              <span className="w-10 text-right pr-2 text-gray-500 select-none border-r border-gray-700 flex-shrink-0">
                {idx + 1}
              </span>
              {isNewFile && (
                <span className="w-5 text-center text-green-400 flex-shrink-0">
                  +
                </span>
              )}
              <span className={`flex-1 px-2 whitespace-pre ${
                isNewFile ? 'text-green-300' : 'text-gray-300'
              }`}>
                {line || ' '}
              </span>
            </div>
          ))}
        </div>
      </div>

      <FileModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        content={content}
        filePath={filePath}
        isNewFile={isNewFile}
      />
    </>
  )
}

// Helper to parse write tool input
export function parseWriteToolInput(input: Record<string, any>): {
  filePath: string
  content: string
} | null {
  const filePath = input.file_path || input.filePath || input.path || ''
  const content = input.content || input.text || ''

  if (!content) return null

  return { filePath, content }
}

// Helper to parse read tool output
export function parseReadToolOutput(input: Record<string, any>, output?: string): {
  filePath: string
  content: string
} | null {
  const filePath = input.file_path || input.filePath || input.path || ''

  if (!output) return null

  return { filePath, content: output }
}
