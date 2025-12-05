import { Folder, FolderOpen, File, ChevronRight, ChevronDown } from 'lucide-react'
import { useState } from 'react'

interface TreeNode {
  name: string
  type: 'file' | 'directory'
  children?: TreeNode[]
  path: string
}

interface TreeViewProps {
  data: string
  className?: string
}

function parseDirectoryListing(listing: string): TreeNode[] {
  const lines = listing.trim().split('\n')
  const root: TreeNode = {
    name: 'root',
    type: 'directory',
    children: [],
    path: '/'
  }
  
  const stack: { node: TreeNode; indent: number }[] = [{ node: root, indent: -2 }]
  let rootPath = ''
  
  for (const line of lines) {
    if (!line.trim()) continue
    
    // Calculate indentation level (each 2 spaces = 1 level)
    const indent = line.search(/\S/)
    const cleanLine = line.trim()
    
    // Check if it's a root path line (ends with / and has no indentation)
    if (cleanLine.endsWith('/') && indent === 0 && !cleanLine.includes('  ')) {
      rootPath = cleanLine
      continue
    }
    
    // Determine if it's a file or directory
    const isDirectory = cleanLine.endsWith('/')
    const name = isDirectory ? cleanLine.slice(0, -1) : cleanLine
    
    // Create node
    const node: TreeNode = {
      name,
      type: isDirectory ? 'directory' : 'file',
      children: isDirectory ? [] : undefined,
      path: rootPath + name + (isDirectory ? '/' : '')
    }
    
    // Find the correct parent based on indentation
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop()
    }
    
    const parent = stack[stack.length - 1].node
    if (parent.children) {
      parent.children.push(node)
    }
    
    if (isDirectory) {
      stack.push({ node, indent })
    }
  }
  
  return root.children || []
}

function TreeNodeComponent({ 
  node, 
  level = 0,
  isLast = false,
  parentPath = []
}: { 
  node: TreeNode
  level?: number
  isLast?: boolean
  parentPath?: boolean[]
}) {
  const [isExpanded, setIsExpanded] = useState(level < 2) // Auto-expand first 2 levels
  const hasChildren = node.children && node.children.length > 0
  
  const handleToggle = () => {
    if (hasChildren) {
      setIsExpanded(!isExpanded)
    }
  }
  
  const getFileIcon = (filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase()
    const iconClass = "w-4 h-4"
    
    // Return different colors based on file type
    switch (ext) {
      case 'ts':
      case 'tsx':
        return <File className={`${iconClass} text-blue-400`} />
      case 'js':
      case 'jsx':
        return <File className={`${iconClass} text-yellow-400`} />
      case 'css':
      case 'scss':
        return <File className={`${iconClass} text-pink-400`} />
      case 'json':
        return <File className={`${iconClass} text-orange-400`} />
      case 'md':
        return <File className={`${iconClass} text-gray-400`} />
      case 'html':
        return <File className={`${iconClass} text-red-400`} />
      default:
        return <File className={`${iconClass} text-gray-500`} />
    }
  }
  
  return (
    <div>
      <div
        className={`flex items-center gap-1 py-1 px-2 hover:bg-gray-800 rounded cursor-pointer select-none`}
        onClick={handleToggle}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
      >
        {/* Tree lines */}
        {level > 0 && (
          <div className="flex items-center">
            {parentPath.map((isParentLast, idx) => (
              <div
                key={idx}
                className={`w-4 ${!isParentLast ? 'border-l border-gray-600' : ''}`}
                style={{ marginLeft: idx > 0 ? '16px' : '0' }}
              />
            ))}
            <div className={`w-4 h-full ${!isLast ? 'border-l' : ''} border-gray-600`}>
              <div className="w-2 border-b border-gray-600 mt-3" />
            </div>
          </div>
        )}
        
        {/* Expand/collapse icon for directories */}
        {node.type === 'directory' && hasChildren && (
          isExpanded ? 
            <ChevronDown className="w-3 h-3 text-gray-400 flex-shrink-0" /> : 
            <ChevronRight className="w-3 h-3 text-gray-400 flex-shrink-0" />
        )}
        {node.type === 'directory' && !hasChildren && (
          <div className="w-3" /> // Spacer
        )}
        
        {/* File/folder icon */}
        {node.type === 'directory' ? (
          isExpanded ? 
            <FolderOpen className="w-4 h-4 text-blue-500 flex-shrink-0" /> : 
            <Folder className="w-4 h-4 text-blue-500 flex-shrink-0" />
        ) : (
          getFileIcon(node.name)
        )}
        
        {/* Name */}
        <span className={`text-sm ${node.type === 'directory' ? 'text-gray-200 font-medium' : 'text-gray-300'}`}>
          {node.name}
        </span>
      </div>
      
      {/* Children */}
      {isExpanded && node.children && (
        <div>
          {node.children.map((child, index) => (
            <TreeNodeComponent
              key={child.path}
              node={child}
              level={level + 1}
              isLast={index === node.children!.length - 1}
              parentPath={[...parentPath, isLast]}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function TreeView({ data, className = '' }: TreeViewProps) {
  const nodes = parseDirectoryListing(data)
  
  if (nodes.length === 0) {
    return (
      <div className={`text-gray-500 text-sm p-4 ${className}`}>
        Empty directory
      </div>
    )
  }
  
  return (
    <div className={`bg-gray-900 rounded-lg border border-gray-700 p-2 font-mono text-xs ${className}`}>
      {nodes.map((node, index) => (
        <TreeNodeComponent 
          key={node.path} 
          node={node} 
          isLast={index === nodes.length - 1}
          parentPath={[]}
        />
      ))}
    </div>
  )
}