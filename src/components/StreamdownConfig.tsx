import { Streamdown } from 'streamdown'
import TreeView from './TreeView'

// Custom component to detect and render directory listings
function DirectoryBlock({ children }: { children: string }) {
  // Check if this looks like a directory listing
  const lines = children.trim().split('\n')
  
  // More robust detection for directory listings
  let looksLikeDirectory = false
  let hasIndentedItems = false
  let hasDirectoryMarkers = false
  let hasFileExtensions = false
  
  for (const line of lines) {
    const trimmed = line.trim()
    // Check for root path (e.g., "/home/user/project/")
    if (trimmed.endsWith('/') && !trimmed.includes('  ') && lines.indexOf(line) < 3) {
      looksLikeDirectory = true
    }
    // Check for indented items
    if (line.startsWith('  ') && trimmed.length > 0) {
      hasIndentedItems = true
    }
    // Check for directory markers
    if (trimmed.endsWith('/') && line.includes('  ')) {
      hasDirectoryMarkers = true
    }
    // Check for file extensions
    if (line.includes('.') && line.includes('  ') && /\.\w+$/.test(trimmed)) {
      hasFileExtensions = true
    }
  }
  
  const isDirectoryListing = looksLikeDirectory || 
    (hasIndentedItems && (hasDirectoryMarkers || hasFileExtensions))
  
  if (isDirectoryListing) {
    return <TreeView data={children} className="my-2" />
  }
  
  // Otherwise render as normal code block
  return (
    <pre className="bg-gray-900 rounded-lg p-4 overflow-x-auto my-2">
      <code className="text-gray-300 text-sm">{children}</code>
    </pre>
  )
}

export default function ConfiguredStreamdown({ children }: { children: string }) {
  return (
    <Streamdown
      components={{
        pre: ({ children, ...props }) => {
          // Extract the text content from the code element
          if (children && typeof children === 'object' && 'props' in children) {
            const childElement = children as any
            if (childElement.props?.children && typeof childElement.props.children === 'string') {
              return <DirectoryBlock>{childElement.props.children}</DirectoryBlock>
            }
          }
          // Fallback to default pre rendering
          return <pre {...props}>{children}</pre>
        }
      }}
    >
      {children}
    </Streamdown>
  )
}