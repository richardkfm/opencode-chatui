interface LayoutProps {
  children: React.ReactNode
}

export function InitialLayout({ children }: LayoutProps) {
  return (
    <div className="flex-1 flex items-center justify-center px-4">
      <div className="text-center max-w-3xl mx-auto w-full">
        <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-orange-500 to-red-600 text-transparent bg-clip-text">
          <span className="text-white">OpenCode</span> ChatUI
        </h1>
        <p className="text-gray-400 mb-6 w-2/3 mx-auto text-lg">
          Web interface for OpenCode. Select a model and start a conversation.
        </p>
        {children}
      </div>
    </div>
  )
}

export function ChattingLayout({ children }: LayoutProps) {
  return (
    <div className="sticky bottom-0 left-0 right-0 bg-gray-900/80 backdrop-blur-sm border-t border-orange-500/10 z-10">
      <div className="max-w-3xl mx-auto w-full px-4 py-3">{children}</div>
    </div>
  )
}
