import { useState, useMemo } from 'react'
import {
  Folder,
  FolderOpen,
  FileText,
  FileCode,
  FileJson,
  Image,
  File,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  Maximize2,
  X,
} from 'lucide-react'

interface TreeNode {
  name: string
  path: string
  isDirectory: boolean
  children: TreeNode[]
  depth: number
}

interface DirectoryTreeProps {
  rootPath: string
  treeOutput: string
}

// Get appropriate icon for file type
function getFileIcon(name: string): React.ReactNode {
  const ext = name.split('.').pop()?.toLowerCase() || ''

  const codeExtensions = ['ts', 'tsx', 'js', 'jsx', 'py', 'rb', 'go', 'rs', 'java', 'c', 'cpp', 'h', 'hpp', 'vue', 'svelte']
  const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'ico']
  const jsonExtensions = ['json', 'yaml', 'yml', 'toml']

  if (codeExtensions.includes(ext)) {
    return <FileCode className="w-4 h-4 text-blue-400" />
  }
  if (imageExtensions.includes(ext)) {
    return <Image className="w-4 h-4 text-green-400" />
  }
  if (jsonExtensions.includes(ext)) {
    return <FileJson className="w-4 h-4 text-yellow-400" />
  }
  if (ext === 'md') {
    return <FileText className="w-4 h-4 text-gray-400" />
  }
  if (ext === 'css' || ext === 'scss') {
    return <FileCode className="w-4 h-4 text-pink-400" />
  }

  return <File className="w-4 h-4 text-gray-500" />
}

// Parse the tree output into a structured format
function parseTreeOutput(output: string): TreeNode[] {
  const lines = output.split('\n').filter(l => l.trim())
  if (lines.length === 0) return []

  const nodes: TreeNode[] = []
  const stack: { node: TreeNode; depth: number }[] = []

  for (const line of lines) {
    // Calculate depth based on leading spaces (2 spaces per level)
    const trimmedLine = line.trimStart()
    const leadingSpaces = line.length - trimmedLine.length
    const depth = Math.floor(leadingSpaces / 2)

    const name = trimmedLine.replace(/\/$/, '') // Remove trailing slash
    const isDirectory = trimmedLine.endsWith('/')

    const node: TreeNode = {
      name,
      path: name,
      isDirectory,
      children: [],
      depth,
    }

    // Find parent
    while (stack.length > 0 && stack[stack.length - 1].depth >= depth) {
      stack.pop()
    }

    if (stack.length > 0) {
      stack[stack.length - 1].node.children.push(node)
      node.path = `${stack[stack.length - 1].node.path}/${name}`
    } else {
      nodes.push(node)
    }

    if (isDirectory) {
      stack.push({ node, depth })
    }
  }

  return nodes
}

function TreeNodeItem({
  node,
  defaultExpanded = true,
}: {
  node: TreeNode
  defaultExpanded?: boolean
}) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded && node.depth < 2)

  if (!node.isDirectory) {
    return (
      <div className="flex items-center gap-2 py-0.5 px-2 hover:bg-gray-800/50 rounded text-sm">
        <span className="w-4" /> {/* Spacer for alignment */}
        {getFileIcon(node.name)}
        <span className="text-gray-300">{node.name}</span>
      </div>
    )
  }

  return (
    <div>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 py-0.5 px-2 hover:bg-gray-800/50 rounded text-sm w-full text-left"
      >
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-gray-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-500" />
        )}
        {isExpanded ? (
          <FolderOpen className="w-4 h-4 text-yellow-500" />
        ) : (
          <Folder className="w-4 h-4 text-yellow-500" />
        )}
        <span className="text-gray-200 font-medium">{node.name}</span>
        <span className="text-xs text-gray-600 ml-1">
          ({node.children.length})
        </span>
      </button>

      {isExpanded && node.children.length > 0 && (
        <div className="ml-4 border-l border-gray-700 pl-2">
          {node.children.map((child, idx) => (
            <TreeNodeItem key={`${child.path}-${idx}`} node={child} />
          ))}
        </div>
      )}
    </div>
  )
}

// Modal for full-screen tree view
function TreeModal({
  isOpen,
  onClose,
  rootPath,
  nodes,
}: {
  isOpen: boolean
  onClose: () => void
  rootPath: string
  nodes: TreeNode[]
}) {
  const [copied, setCopied] = useState(false)

  const copyPath = () => {
    navigator.clipboard.writeText(rootPath)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!isOpen) return null

  // Count total items
  const countItems = (nodes: TreeNode[]): { files: number; dirs: number } => {
    let files = 0
    let dirs = 0
    for (const node of nodes) {
      if (node.isDirectory) {
        dirs++
        const sub = countItems(node.children)
        files += sub.files
        dirs += sub.dirs
      } else {
        files++
      }
    }
    return { files, dirs }
  }

  const counts = countItems(nodes)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-[95vw] h-[90vh] bg-gray-900 rounded-xl border border-gray-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-3">
            <FolderOpen className="w-5 h-5 text-yellow-500" />
            <span className="text-base text-gray-200 font-medium truncate max-w-lg">
              {rootPath}
            </span>
            <span className="text-sm text-gray-500">
              {counts.dirs} folders, {counts.files} files
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={copyPath}
              className="p-2 hover:bg-gray-700 rounded transition-colors"
              title="Copy path"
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

        <div className="flex-1 overflow-auto p-4">
          {nodes.map((node, idx) => (
            <TreeNodeItem key={`${node.path}-${idx}`} node={node} defaultExpanded={true} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function DirectoryTree({ rootPath, treeOutput }: DirectoryTreeProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const nodes = useMemo(() => parseTreeOutput(treeOutput), [treeOutput])

  const copyPath = () => {
    navigator.clipboard.writeText(rootPath)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Count total items
  const countItems = (nodes: TreeNode[]): { files: number; dirs: number } => {
    let files = 0
    let dirs = 0
    for (const node of nodes) {
      if (node.isDirectory) {
        dirs++
        const sub = countItems(node.children)
        files += sub.files
        dirs += sub.dirs
      } else {
        files++
      }
    }
    return { files, dirs }
  }

  const counts = countItems(nodes)
  const heightClass = isExpanded ? 'max-h-[600px]' : 'max-h-48'

  return (
    <>
      <div className="border border-gray-700 rounded-lg overflow-hidden bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-gray-800 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <FolderOpen className="w-4 h-4 text-yellow-500" />
            <span className="text-sm text-gray-300 font-medium truncate max-w-[200px]">
              {rootPath.split('/').pop() || rootPath}
            </span>
            <span className="text-xs text-gray-500">
              {counts.dirs} folders, {counts.files} files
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
              onClick={copyPath}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
              title="Copy path"
            >
              {copied ? (
                <Check className="w-4 h-4 text-green-400" />
              ) : (
                <Copy className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        {/* Tree content */}
        <div className={`overflow-y-auto transition-all p-2 ${heightClass}`}>
          {nodes.map((node, idx) => (
            <TreeNodeItem key={`${node.path}-${idx}`} node={node} />
          ))}
        </div>
      </div>

      <TreeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        rootPath={rootPath}
        nodes={nodes}
      />
    </>
  )
}

// Helper to parse list tool output
export function parseListToolOutput(input: Record<string, any>, output?: string): {
  path: string
  treeOutput: string
} | null {
  const path = input.path || input.directory || input.dir || ''

  if (!output) return null

  return { path, treeOutput: output }
}
