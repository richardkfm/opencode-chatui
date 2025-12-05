import { useEffect, useState, useMemo } from 'react'
import { createFileRoute, useNavigate, useSearch } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTRPC } from '@/integrations/trpc/react'
import { z } from 'zod'
import {
  Send,
  Square,
  Eye,
  EyeOff,
  Share2,
  GitFork,
  Download,
  ListTodo,
  Gauge,
  Zap,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { useOpencode } from '@/hooks/useOpencode'
import { PermissionModal } from '@/components/PermissionModal'
import { StatusBar } from '@/components/StatusBar'
import { SessionTodoPanel } from '@/components/SessionTodoPanel'
import {
  ConnectionStatus,
  InitialLayout,
  ChattingLayout,
  ShareUrlModal,
  Messages,
  SessionList,
  ModelSelector,
} from '@/components/chat'

import './index.css'

function ChatPage() {
  const {
    connected,
    models,
    selectedModel,
    setSelectedModel,
    sessions,
    currentSession,
    messages,
    isLoading,
    error,
    createSession,
    selectSession,
    sendMessage,
    stopGeneration,
    deleteSession,
    exportSession,
    pendingPermission,
    respondToPermission,
    shareSession,
    forkSession,
    sessionStatus,
  } = useOpencode()

  const trpc = useTRPC()
  const queryClient = useQueryClient()

  // Context usage query
  const contextQuery = useQuery({
    ...trpc.opencode.getSessionContext.queryOptions({ sessionId: currentSession?.id ?? '' }),
    enabled: !!currentSession?.id,
    refetchInterval: 10000,
  })

  // Compact mutation - uses session.summarize which requires a model
  const compactMutation = useMutation(trpc.opencode.summarizeSession.mutationOptions())

  const handleCompact = async () => {
    if (!currentSession?.id || !selectedModel) return
    try {
      await compactMutation.mutateAsync({
        sessionId: currentSession.id,
        providerId: selectedModel.providerId,
        modelId: selectedModel.id,
      })
      queryClient.invalidateQueries({ queryKey: trpc.opencode.getMessages.queryKey({ sessionId: currentSession.id }) })
      queryClient.invalidateQueries({ queryKey: trpc.opencode.getSessionContext.queryKey({ sessionId: currentSession.id }) })
    } catch (err) {
      console.error('[Compact] Failed:', err)
    }
  }

  // Calculate context percentage
  const contextPercentage = useMemo(() => {
    if (!contextQuery.data || !selectedModel?.contextLimit) return null
    const used = contextQuery.data.contextUsed || 0
    const limit = selectedModel.contextLimit
    return Math.min(100, Math.round((used / limit) * 100))
  }, [contextQuery.data, selectedModel?.contextLimit])

  const navigate = useNavigate()
  const { session: sessionIdFromUrl } = useSearch({ from: '/' })

  const [input, setInput] = useState('')
  const [showSidebar, setShowSidebar] = useState(true)
  const [showToolCalls, setShowToolCalls] = useState(true)
  const [showTodoPanel, setShowTodoPanel] = useState(false)
  const [initialSessionLoaded, setInitialSessionLoaded] = useState(false)
  const [sharedUrl, setSharedUrl] = useState<string | null>(null)

  const handleShare = async () => {
    if (currentSession?.share?.url) {
      setSharedUrl(currentSession.share.url)
      return
    }
    const result = await shareSession()
    if (result?.url) {
      setSharedUrl(result.url)
    }
  }

  // Restore session from URL on initial load
  useEffect(() => {
    if (initialSessionLoaded || !sessions.length) return
    if (sessionIdFromUrl) {
      const sessionFromUrl = sessions.find(s => s.id === sessionIdFromUrl)
      if (sessionFromUrl) {
        selectSession(sessionFromUrl)
      }
    }
    setInitialSessionLoaded(true)
  }, [sessions, sessionIdFromUrl, selectSession, initialSessionLoaded])

  // Update URL when session changes
  useEffect(() => {
    if (!initialSessionLoaded) return
    const currentUrl = currentSession?.id
    if (currentUrl !== sessionIdFromUrl) {
      navigate({
        to: '/',
        search: currentSession ? { session: currentSession.id } : {},
        replace: true,
      })
    }
  }, [currentSession, sessionIdFromUrl, navigate, initialSessionLoaded])

  const handleSend = () => {
    if (input.trim() && !isLoading) {
      sendMessage(input)
      setInput('')
    }
  }

  const Layout = messages.length > 0 ? ChattingLayout : InitialLayout

  return (
    <div className="relative flex h-[calc(100vh-80px-24px)] bg-gray-900">
      {/* Session Sidebar */}
      {showSidebar && (
        <SessionList
          sessions={sessions}
          currentSession={currentSession}
          onSelect={selectSession}
          onDelete={deleteSession}
          onNew={createSession}
        />
      )}

      {/* Main Chat Area */}
      <div className={`flex-1 flex flex-col min-h-0 transition-[margin] duration-300 ${showTodoPanel ? 'mr-80' : ''}`}>
        {/* Top Bar */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-700 bg-gray-850 relative z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSidebar(!showSidebar)}
              className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            >
              <ListTodo className="w-5 h-5 text-gray-400" />
            </button>
            <ModelSelector
              models={models}
              selectedModel={selectedModel}
              onSelect={setSelectedModel}
            />
          </div>
          <div className="flex items-center gap-2">
            {/* Tool calls toggle */}
            <button
              onClick={() => setShowToolCalls(!showToolCalls)}
              className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                showToolCalls
                  ? 'bg-orange-500/20 text-orange-400 border-orange-500/50 hover:bg-orange-500/30'
                  : 'bg-gray-800 hover:bg-gray-700 text-gray-300 border-gray-600'
              }`}
              title={showToolCalls ? 'Hide tool calls' : 'Show tool calls'}
            >
              {showToolCalls ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span className="hidden sm:inline">Tools</span>
            </button>

            {/* Tasks panel toggle */}
            <button
              onClick={() => setShowTodoPanel(!showTodoPanel)}
              className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                showTodoPanel
                  ? 'bg-blue-500/20 text-blue-400 border-blue-500/50 hover:bg-blue-500/30'
                  : 'bg-gray-800 hover:bg-gray-700 text-gray-300 border-gray-600'
              }`}
              title="Toggle task list"
            >
              <ListTodo className="w-4 h-4" />
              <span className="hidden sm:inline">Tasks</span>
            </button>

            {/* Context Usage */}
            {currentSession && contextPercentage !== null && (
              <div
                className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg border ${
                  contextPercentage > 80
                    ? 'bg-red-500/20 text-red-400 border-red-500/50'
                    : contextPercentage > 50
                    ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50'
                    : 'bg-gray-800 text-gray-400 border-gray-600'
                }`}
                title={`Context: ${contextQuery.data?.contextUsed?.toLocaleString() || 0} / ${selectedModel?.contextLimit?.toLocaleString() || '?'} tokens`}
              >
                <Gauge className="w-4 h-4" />
                <span>{contextPercentage}%</span>
              </div>
            )}

            {/* Compact Button */}
            {currentSession && (
              <button
                onClick={handleCompact}
                disabled={compactMutation.isPending}
                className="flex items-center gap-2 px-3 py-1.5 text-sm bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white rounded-lg transition-colors"
                title="Compact session"
              >
                {compactMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Compact</span>
              </button>
            )}

            {currentSession && (
              <>
                {/* Session Status */}
                {sessionStatus[currentSession.id]?.type === 'busy' && (
                  <div className="flex items-center gap-1 px-2 py-1 bg-orange-500/20 text-orange-400 rounded-lg text-xs">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Working...</span>
                  </div>
                )}
                {sessionStatus[currentSession.id]?.type === 'retry' && (
                  <div className="flex items-center gap-1 px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded-lg text-xs">
                    <AlertCircle className="w-3 h-3" />
                    <span>Retry #{sessionStatus[currentSession.id].attempt}</span>
                  </div>
                )}

                {/* Share */}
                <button
                  onClick={handleShare}
                  className={`p-1.5 text-sm rounded-lg border transition-colors ${
                    currentSession.share?.url
                      ? 'bg-blue-500/20 text-blue-400 border-blue-500/50 hover:bg-blue-500/30'
                      : 'bg-gray-800 hover:bg-gray-700 text-gray-300 border-gray-600'
                  }`}
                  title={currentSession.share?.url ? 'View share URL' : 'Share session'}
                >
                  <Share2 className="w-4 h-4" />
                </button>

                {/* Fork */}
                <button
                  onClick={() => forkSession()}
                  className="p-1.5 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-600 transition-colors"
                  title="Fork session"
                >
                  <GitFork className="w-4 h-4" />
                </button>

                {/* Export */}
                <button
                  onClick={() => exportSession(currentSession.id)}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-600 transition-colors"
                  title="Export session"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export</span>
                </button>
              </>
            )}

            <ConnectionStatus connected={connected} error={error} />
          </div>
        </div>

        {/* Messages */}
        <Messages messages={messages} isLoading={isLoading} showToolCalls={showToolCalls} />

        {/* Input Area */}
        <Layout>
          <div className="space-y-3">
            {isLoading && (
              <div className="flex items-center justify-center">
                <button
                  onClick={stopGeneration}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                >
                  <Square className="w-4 h-4 fill-current" />
                  Stop
                </button>
              </div>
            )}
            <form onSubmit={(e) => { e.preventDefault(); handleSend() }}>
              <div className="relative max-w-xl mx-auto">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={connected ? "Type something clever..." : "Connecting to OpenCode..."}
                  className="w-full rounded-lg border border-orange-500/20 bg-gray-800/50 pl-4 pr-12 py-3 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-transparent resize-none overflow-hidden shadow-lg"
                  rows={1}
                  style={{ minHeight: '44px', maxHeight: '200px' }}
                  disabled={isLoading || !connected}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement
                    target.style.height = 'auto'
                    target.style.height = Math.min(target.scrollHeight, 200) + 'px'
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && input.trim()) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading || !connected}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-orange-500 hover:text-orange-400 disabled:text-gray-500 transition-colors focus:outline-none"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </Layout>
      </div>

      {/* Permission Modal */}
      {pendingPermission && (
        <PermissionModal
          permission={pendingPermission}
          onRespond={respondToPermission}
        />
      )}

      {/* Share URL Modal */}
      {sharedUrl && (
        <ShareUrlModal
          url={sharedUrl}
          onClose={() => setSharedUrl(null)}
        />
      )}

      {/* Session Todo Panel */}
      {currentSession && (
        <SessionTodoPanel
          sessionId={currentSession.id}
          isOpen={showTodoPanel}
          onClose={() => setShowTodoPanel(false)}
        />
      )}

      {/* Status Bar */}
      <StatusBar
        connected={connected}
        sessionStatus={currentSession ? sessionStatus[currentSession.id] : null}
      />
    </div>
  )
}

const searchSchema = z.object({
  session: z.string().optional(),
})

export const Route = createFileRoute('/')({
  component: ChatPage,
  validateSearch: searchSchema,
})
