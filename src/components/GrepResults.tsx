import { useState } from 'react'
import { FileText, Search, ChevronDown, ChevronRight, Copy, Check, Maximize2, X } from 'lucide-react'

interface GrepMatch {
  file: string
  line: number
  content: string
  matchStart?: number
  matchEnd?: number
}

interface GrepResultsProps {
  pattern: string
  matches: GrepMatch[]
  totalFiles?: number
}

// Parse grep output into structured matches
export function parseGrepOutput(input: Record<string, any>, output?: string): {
  pattern: string
  matches: GrepMatch[]
} | null {
  const pattern = input.pattern || input.query || input.search || ''

  if (!output) return null

  const matches: GrepMatch[] = []
  const lines = output.split('\n').filter(l => l.trim())

  for (const line of lines) {
    // Try to parse common grep output formats:
    // file:line:content or file:line: content
    const match = line.match(/^(.+?):(\d+):(.*)$/)
    if (match) {
      matches.push({
        file: match[1],
        line: parseInt(match[2], 10),
        content: match[3],
      })
    } else if (line.trim()) {
      // If it's just a file path (files_with_matches mode)
      if (line.includes('/') || line.includes('.')) {
        matches.push({
          file: line.trim(),
          line: 0,
          content: '',
        })
      }
    }
  }

  if (matches.length === 0) return null

  return { pattern, matches }
}

// Group matches by file
function groupByFile(matches: GrepMatch[]): Record<string, GrepMatch[]> {
  return matches.reduce((acc, match) => {
    if (!acc[match.file]) {
      acc[match.file] = []
    }
    acc[match.file].push(match)
    return acc
  }, {} as Record<string, GrepMatch[]>)
}

// Modal for full results view
function GrepModal({
  isOpen,
  onClose,
  pattern,
  matches,
}: {
  isOpen: boolean
  onClose: () => void
  pattern: string
  matches: GrepMatch[]
}) {
  const [copied, setCopied] = useState(false)
  const grouped = groupByFile(matches)
  const fileCount = Object.keys(grouped).length

  const copyAllPaths = () => {
    const paths = Object.keys(grouped).join('\n')
    navigator.clipboard.writeText(paths)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-[95vw] h-[90vh] bg-gray-900 rounded-xl border border-gray-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-3">
            <Search className="w-5 h-5 text-orange-400" />
            <span className="text-base text-gray-200 font-medium">
              Search Results
            </span>
            <code className="px-2 py-0.5 bg-gray-700 rounded text-sm text-orange-300">
              {pattern}
            </code>
            <span className="text-sm text-gray-500">
              {matches.length} matches in {fileCount} files
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={copyAllPaths}
              className="p-2 hover:bg-gray-700 rounded transition-colors"
              title="Copy all file paths"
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

        <div className="flex-1 overflow-auto">
          {Object.entries(grouped).map(([file, fileMatches]) => (
            <FileMatchGroup key={file} file={file} matches={fileMatches} pattern={pattern} />
          ))}
        </div>
      </div>
    </div>
  )
}

function FileMatchGroup({
  file,
  matches,
  pattern,
}: {
  file: string
  matches: GrepMatch[]
  pattern: string
}) {
  const [isExpanded, setIsExpanded] = useState(true)

  return (
    <div className="border-b border-gray-800">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-800/50 transition-colors text-left"
      >
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-gray-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-500" />
        )}
        <FileText className="w-4 h-4 text-gray-400" />
        <span className="text-sm text-blue-400 font-medium truncate flex-1">
          {file}
        </span>
        <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">
          {matches.length} {matches.length === 1 ? 'match' : 'matches'}
        </span>
      </button>

      {isExpanded && matches[0].line > 0 && (
        <div className="font-mono text-sm">
          {matches.map((match, idx) => (
            <div
              key={idx}
              className="flex hover:bg-gray-800/30 border-l-2 border-transparent hover:border-orange-500 transition-colors"
            >
              <span className="w-16 text-right pr-3 py-1 text-gray-500 select-none bg-gray-900/50 flex-shrink-0">
                {match.line}
              </span>
              <span className="flex-1 px-3 py-1 text-gray-300 whitespace-pre overflow-x-auto">
                <HighlightedContent content={match.content} pattern={pattern} />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function HighlightedContent({ content, pattern }: { content: string; pattern: string }) {
  if (!pattern) return <>{content}</>

  try {
    // Create a case-insensitive regex from the pattern
    const regex = new RegExp(`(${escapeRegExp(pattern)})`, 'gi')
    const parts = content.split(regex)

    return (
      <>
        {parts.map((part, idx) => {
          const isMatch = part.toLowerCase() === pattern.toLowerCase()
          return isMatch ? (
            <span key={idx} className="bg-orange-500/30 text-orange-300 rounded px-0.5">
              {part}
            </span>
          ) : (
            <span key={idx}>{part}</span>
          )
        })}
      </>
    )
  } catch {
    return <>{content}</>
  }
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function GrepResults({ pattern, matches }: GrepResultsProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const grouped = groupByFile(matches)
  const fileCount = Object.keys(grouped).length
  const displayLimit = 5

  const copyAllPaths = () => {
    const paths = Object.keys(grouped).join('\n')
    navigator.clipboard.writeText(paths)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const heightClass = isExpanded ? 'max-h-[600px]' : 'max-h-48'
  const filesToShow = Object.entries(grouped).slice(0, displayLimit)
  const hasMore = fileCount > displayLimit

  return (
    <>
      <div className="border border-gray-700 rounded-lg overflow-hidden bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-gray-800 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <Search className="w-4 h-4 text-orange-400" />
            <code className="px-2 py-0.5 bg-gray-700 rounded text-xs text-orange-300 max-w-[150px] truncate">
              {pattern}
            </code>
            <span className="text-xs text-gray-500">
              {matches.length} matches in {fileCount} files
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                isExpanded
                  ? 'bg-gray-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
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
              onClick={copyAllPaths}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
              title="Copy file paths"
            >
              {copied ? (
                <Check className="w-4 h-4 text-green-400" />
              ) : (
                <Copy className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        {/* Results */}
        <div className={`overflow-y-auto transition-all ${heightClass}`}>
          {filesToShow.map(([file, fileMatches]) => (
            <div key={file} className="border-b border-gray-800 last:border-0">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-800/30">
                <FileText className="w-3 h-3 text-gray-500" />
                <span className="text-xs text-blue-400 truncate flex-1">
                  {file}
                </span>
                <span className="text-xs text-gray-600">
                  {fileMatches.length}
                </span>
              </div>

              {fileMatches[0].line > 0 && (
                <div className="font-mono text-xs">
                  {fileMatches.slice(0, 3).map((match, idx) => (
                    <div key={idx} className="flex">
                      <span className="w-10 text-right pr-2 py-0.5 text-gray-600 select-none border-r border-gray-800 flex-shrink-0">
                        {match.line}
                      </span>
                      <span className="flex-1 px-2 py-0.5 text-gray-400 whitespace-pre truncate">
                        <HighlightedContent content={match.content} pattern={pattern} />
                      </span>
                    </div>
                  ))}
                  {fileMatches.length > 3 && (
                    <div className="px-3 py-1 text-xs text-gray-600">
                      +{fileMatches.length - 3} more matches
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {hasMore && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="w-full py-2 text-xs text-gray-500 hover:text-gray-400 hover:bg-gray-800/50 transition-colors"
            >
              +{fileCount - displayLimit} more files
            </button>
          )}
        </div>
      </div>

      <GrepModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        pattern={pattern}
        matches={matches}
      />
    </>
  )
}
