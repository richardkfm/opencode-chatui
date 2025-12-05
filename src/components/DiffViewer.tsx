import { useState, useMemo, useEffect } from 'react'
import * as Diff from 'diff'
import { ChevronDown, ChevronRight, FileText, Copy, Check, X, Maximize2 } from 'lucide-react'

interface DiffViewerProps {
  oldValue: string
  newValue: string
  oldTitle?: string
  newTitle?: string
  filePath?: string
  splitView?: boolean
}

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged' | 'empty'
  content: string
  oldLineNumber?: number
  newLineNumber?: number
}

interface DiffHunk {
  oldStart: number
  oldLines: number
  newStart: number
  newLines: number
  lines: DiffLine[]
}

function parseDiff(oldValue: string, newValue: string): DiffHunk[] {
  const changes = Diff.diffLines(oldValue, newValue)
  const hunks: DiffHunk[] = []
  let currentHunk: DiffHunk | null = null
  let oldLineNum = 1
  let newLineNum = 1

  // Context lines to show before/after changes
  const contextLines = 3

  const allLines: Array<{
    type: 'added' | 'removed' | 'unchanged'
    content: string
    oldLine?: number
    newLine?: number
  }> = []

  for (const change of changes) {
    const lines = change.value.split('\n')
    // Remove last empty line from split if it's just trailing newline
    if (lines[lines.length - 1] === '') {
      lines.pop()
    }

    for (const line of lines) {
      if (change.added) {
        allLines.push({ type: 'added', content: line, newLine: newLineNum++ })
      } else if (change.removed) {
        allLines.push({ type: 'removed', content: line, oldLine: oldLineNum++ })
      } else {
        allLines.push({ type: 'unchanged', content: line, oldLine: oldLineNum++, newLine: newLineNum++ })
      }
    }
  }

  // Group lines into hunks with context
  let i = 0
  while (i < allLines.length) {
    // Find next changed line
    while (i < allLines.length && allLines[i].type === 'unchanged') {
      i++
    }
    if (i >= allLines.length) break

    // Start of a hunk - include context before
    const hunkStart = Math.max(0, i - contextLines)
    const hunkLines: DiffLine[] = []

    // Add context lines before
    for (let j = hunkStart; j < i; j++) {
      const line = allLines[j]
      hunkLines.push({
        type: 'unchanged',
        content: line.content,
        oldLineNumber: line.oldLine,
        newLineNumber: line.newLine,
      })
    }

    // Add changed lines and context after
    while (i < allLines.length) {
      const line = allLines[i]

      if (line.type !== 'unchanged') {
        hunkLines.push({
          type: line.type,
          content: line.content,
          oldLineNumber: line.oldLine,
          newLineNumber: line.newLine,
        })
        i++
      } else {
        // Check if there are more changes within context range
        let hasMoreChanges = false
        for (let j = i + 1; j < Math.min(i + contextLines * 2, allLines.length); j++) {
          if (allLines[j].type !== 'unchanged') {
            hasMoreChanges = true
            break
          }
        }

        if (hasMoreChanges) {
          // Include this unchanged line and continue
          hunkLines.push({
            type: 'unchanged',
            content: line.content,
            oldLineNumber: line.oldLine,
            newLineNumber: line.newLine,
          })
          i++
        } else {
          // Add remaining context and end hunk
          for (let j = 0; j < contextLines && i < allLines.length && allLines[i].type === 'unchanged'; j++) {
            const ctxLine = allLines[i]
            hunkLines.push({
              type: 'unchanged',
              content: ctxLine.content,
              oldLineNumber: ctxLine.oldLine,
              newLineNumber: ctxLine.newLine,
            })
            i++
          }
          break
        }
      }
    }

    if (hunkLines.length > 0) {
      const firstOld = hunkLines.find(l => l.oldLineNumber)?.oldLineNumber || 1
      const firstNew = hunkLines.find(l => l.newLineNumber)?.newLineNumber || 1
      const oldCount = hunkLines.filter(l => l.type !== 'added').length
      const newCount = hunkLines.filter(l => l.type !== 'removed').length

      hunks.push({
        oldStart: firstOld,
        oldLines: oldCount,
        newStart: firstNew,
        newLines: newCount,
        lines: hunkLines,
      })
    }
  }

  return hunks
}

function UnifiedDiffView({ hunks, filePath }: { hunks: DiffHunk[]; filePath?: string }) {
  return (
    <div className="font-mono text-xs">
      {hunks.map((hunk, hunkIdx) => (
        <div key={hunkIdx} className="mb-2">
          {/* Hunk header */}
          <div className="bg-blue-900/30 text-blue-300 px-3 py-1 border-y border-gray-700">
            @@ -{hunk.oldStart},{hunk.oldLines} +{hunk.newStart},{hunk.newLines} @@
          </div>

          {/* Lines */}
          <div>
            {hunk.lines.map((line, lineIdx) => (
              <div
                key={lineIdx}
                className={`flex ${
                  line.type === 'added'
                    ? 'bg-green-900/30'
                    : line.type === 'removed'
                    ? 'bg-red-900/30'
                    : ''
                }`}
              >
                {/* Line numbers */}
                <span className="w-10 text-right pr-2 text-gray-500 select-none border-r border-gray-700 flex-shrink-0">
                  {line.type !== 'added' ? line.oldLineNumber : ''}
                </span>
                <span className="w-10 text-right pr-2 text-gray-500 select-none border-r border-gray-700 flex-shrink-0">
                  {line.type !== 'removed' ? line.newLineNumber : ''}
                </span>

                {/* Sign */}
                <span
                  className={`w-5 text-center flex-shrink-0 ${
                    line.type === 'added'
                      ? 'text-green-400'
                      : line.type === 'removed'
                      ? 'text-red-400'
                      : 'text-gray-500'
                  }`}
                >
                  {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                </span>

                {/* Content */}
                <span
                  className={`flex-1 px-2 whitespace-pre ${
                    line.type === 'added'
                      ? 'text-green-300'
                      : line.type === 'removed'
                      ? 'text-red-300'
                      : 'text-gray-300'
                  }`}
                >
                  {line.content}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function SplitDiffView({ hunks }: { hunks: DiffHunk[] }) {
  // Pair up removed/added lines for side-by-side view
  const pairedHunks = useMemo(() => {
    return hunks.map(hunk => {
      const pairs: Array<{
        left: DiffLine | null
        right: DiffLine | null
      }> = []

      let i = 0
      while (i < hunk.lines.length) {
        const line = hunk.lines[i]

        if (line.type === 'unchanged') {
          pairs.push({ left: line, right: line })
          i++
        } else if (line.type === 'removed') {
          // Collect consecutive removed lines
          const removedLines: DiffLine[] = []
          while (i < hunk.lines.length && hunk.lines[i].type === 'removed') {
            removedLines.push(hunk.lines[i])
            i++
          }

          // Collect consecutive added lines
          const addedLines: DiffLine[] = []
          while (i < hunk.lines.length && hunk.lines[i].type === 'added') {
            addedLines.push(hunk.lines[i])
            i++
          }

          // Pair them up
          const maxLen = Math.max(removedLines.length, addedLines.length)
          for (let j = 0; j < maxLen; j++) {
            pairs.push({
              left: removedLines[j] || null,
              right: addedLines[j] || null,
            })
          }
        } else if (line.type === 'added') {
          // Added line without corresponding removed
          pairs.push({ left: null, right: line })
          i++
        } else {
          i++
        }
      }

      return { ...hunk, pairs }
    })
  }, [hunks])

  return (
    <div className="font-mono text-xs">
      {pairedHunks.map((hunk, hunkIdx) => (
        <div key={hunkIdx} className="mb-2">
          {/* Hunk header */}
          <div className="bg-blue-900/30 text-blue-300 px-3 py-1 border-y border-gray-700 text-center">
            @@ -{hunk.oldStart},{hunk.oldLines} +{hunk.newStart},{hunk.newLines} @@
          </div>

          {/* Split view lines */}
          <div className="flex">
            {/* Left side (old) */}
            <div className="flex-1 border-r border-gray-600">
              {hunk.pairs.map((pair, pairIdx) => {
                const line = pair.left
                const isEmpty = !line
                const isRemoved = line?.type === 'removed'

                return (
                  <div
                    key={pairIdx}
                    className={`flex ${
                      isRemoved
                        ? 'bg-red-900/30'
                        : isEmpty
                        ? 'bg-gray-800/50'
                        : ''
                    }`}
                  >
                    <span className="w-10 text-right pr-2 text-gray-500 select-none border-r border-gray-700 flex-shrink-0">
                      {line?.oldLineNumber || ''}
                    </span>
                    <span
                      className={`w-5 text-center flex-shrink-0 ${
                        isRemoved ? 'text-red-400' : 'text-gray-500'
                      }`}
                    >
                      {isRemoved ? '-' : isEmpty ? '' : ' '}
                    </span>
                    <span
                      className={`flex-1 px-2 whitespace-pre overflow-x-auto ${
                        isRemoved
                          ? 'text-red-300'
                          : isEmpty
                          ? ''
                          : 'text-gray-300'
                      }`}
                    >
                      {line?.content || ''}
                    </span>
                  </div>
                )
              })}
            </div>

            {/* Right side (new) */}
            <div className="flex-1">
              {hunk.pairs.map((pair, pairIdx) => {
                const line = pair.right
                const isEmpty = !line
                const isAdded = line?.type === 'added'

                return (
                  <div
                    key={pairIdx}
                    className={`flex ${
                      isAdded
                        ? 'bg-green-900/30'
                        : isEmpty
                        ? 'bg-gray-800/50'
                        : ''
                    }`}
                  >
                    <span className="w-10 text-right pr-2 text-gray-500 select-none border-r border-gray-700 flex-shrink-0">
                      {line?.newLineNumber || ''}
                    </span>
                    <span
                      className={`w-5 text-center flex-shrink-0 ${
                        isAdded ? 'text-green-400' : 'text-gray-500'
                      }`}
                    >
                      {isAdded ? '+' : isEmpty ? '' : ' '}
                    </span>
                    <span
                      className={`flex-1 px-2 whitespace-pre overflow-x-auto ${
                        isAdded
                          ? 'text-green-300'
                          : isEmpty
                          ? ''
                          : 'text-gray-300'
                      }`}
                    >
                      {line?.content || ''}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// Modal component for full-screen diff view
function DiffModal({
  isOpen,
  onClose,
  newValue,
  filePath,
  hunks,
  stats,
}: {
  isOpen: boolean
  onClose: () => void
  newValue: string
  filePath?: string
  hunks: DiffHunk[]
  stats: { additions: number; deletions: number }
}) {
  const [copied, setCopied] = useState(false)

  // Handle escape key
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

  const copyNewContent = () => {
    navigator.clipboard.writeText(newValue)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal content */}
      <div className="relative w-[95vw] h-[90vh] bg-gray-900 rounded-xl border border-gray-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-gray-400" />
            <span className="text-base text-gray-200 font-medium">
              {filePath || 'Changes'}
            </span>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-green-400 font-medium">+{stats.additions}</span>
              <span className="text-red-400 font-medium">-{stats.deletions}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Copy button */}
            <button
              onClick={copyNewContent}
              className="p-2 hover:bg-gray-700 rounded transition-colors"
              title="Copy new content"
            >
              {copied ? (
                <Check className="w-5 h-5 text-green-400" />
              ) : (
                <Copy className="w-5 h-5 text-gray-400" />
              )}
            </button>

            {/* Close button */}
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-700 rounded transition-colors"
              title="Close (Esc)"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Diff content - full height, unified view */}
        <div className="flex-1 overflow-auto">
          <UnifiedDiffView hunks={hunks} filePath={filePath} />
        </div>
      </div>
    </div>
  )
}

export function DiffViewer({
  oldValue,
  newValue,
  oldTitle = 'Original',
  newTitle = 'Modified',
  filePath,
  splitView = false,
}: DiffViewerProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [copied, setCopied] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const hunks = useMemo(() => parseDiff(oldValue, newValue), [oldValue, newValue])

  const stats = useMemo(() => {
    let additions = 0
    let deletions = 0
    for (const hunk of hunks) {
      for (const line of hunk.lines) {
        if (line.type === 'added') additions++
        if (line.type === 'removed') deletions++
      }
    }
    return { additions, deletions }
  }, [hunks])

  const copyNewContent = () => {
    navigator.clipboard.writeText(newValue)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (hunks.length === 0) {
    return (
      <div className="text-gray-400 text-sm p-4 text-center">
        No changes detected
      </div>
    )
  }

  // Height classes based on expanded state
  const heightClass = isExpanded ? 'max-h-[600px]' : 'max-h-48'

  return (
    <>
      <div className="border border-gray-700 rounded-lg overflow-hidden bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-gray-800 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <FileText className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-300 font-medium truncate max-w-[200px]">
              {filePath || 'Changes'}
            </span>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-green-400">+{stats.additions}</span>
              <span className="text-red-400">-{stats.deletions}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Expand height toggle */}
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

            {/* Full screen button */}
            <button
              onClick={() => setIsModalOpen(true)}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
              title="Full screen"
            >
              <Maximize2 className="w-4 h-4 text-gray-400" />
            </button>

            {/* Copy button */}
            <button
              onClick={copyNewContent}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
              title="Copy new content"
            >
              {copied ? (
                <Check className="w-4 h-4 text-green-400" />
              ) : (
                <Copy className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        {/* Diff content - unified view */}
        <div className={`overflow-x-auto overflow-y-auto transition-all ${heightClass}`}>
          <UnifiedDiffView hunks={hunks} filePath={filePath} />
        </div>
      </div>

      {/* Full screen modal */}
      <DiffModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        newValue={newValue}
        filePath={filePath}
        hunks={hunks}
        stats={stats}
      />
    </>
  )
}

// Helper to parse edit tool output and extract old/new content
export function parseEditToolOutput(input: Record<string, any>, output?: string): {
  filePath: string
  oldContent: string
  newContent: string
} | null {
  // The edit tool typically has:
  // input: { filePath, oldString, newString } or similar
  // We need to reconstruct the diff from the input parameters

  const filePath = input.file_path || input.filePath || input.path || ''
  const oldString = input.old_string || input.oldString || ''
  const newString = input.new_string || input.newString || ''

  if (!oldString && !newString) {
    return null
  }

  return {
    filePath,
    oldContent: oldString,
    newContent: newString,
  }
}
