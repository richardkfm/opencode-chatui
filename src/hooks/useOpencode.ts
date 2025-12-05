import { useState, useEffect, useCallback, useRef } from 'react'
import { useTRPC } from '@/integrations/trpc/react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

export interface Model {
  id: string
  name: string
  providerId: string
  providerName: string
  contextLimit?: number
}

export interface Permission {
  id: string
  type: string
  pattern?: string | string[]
  sessionID: string
  messageID: string
  callID?: string
  title: string
  metadata: Record<string, unknown>
  time: { created: number }
}

export interface MessagePart {
  id: string
  type: 'text' | 'tool' | 'step-start' | 'step-finish' | string
  text?: string
  tool?: string
  callID?: string
  state?: {
    status: 'pending' | 'running' | 'completed' | 'error'
    input?: Record<string, any>
    output?: string
    error?: string
    title?: string
    metadata?: Record<string, any>
    time?: { start: number; end: number }
  }
  reason?: string
  cost?: number
  tokens?: {
    input: number
    output: number
    reasoning: number
    cache: { read: number; write: number }
  }
}

export interface MessageInfo {
  id: string
  role: 'user' | 'assistant'
  modelID?: string
  providerID?: string
  tokens?: {
    input: number
    output: number
    reasoning: number
    cache: { read: number; write: number }
  }
  finish?: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt?: number
  info?: MessageInfo
  parts?: MessagePart[]
}

export interface Session {
  id: string
  title?: string
  createdAt?: number
  parentId?: string
  share?: { url: string }
}

const STORAGE_KEY_MODEL = 'opencode-selected-model'

// Helper to save model to localStorage
function saveModelToStorage(model: Model) {
  try {
    localStorage.setItem(STORAGE_KEY_MODEL, JSON.stringify({
      id: model.id,
      providerId: model.providerId,
    }))
  } catch {
    // Ignore storage errors
  }
}

// Helper to load model from localStorage
function loadModelFromStorage(): { id: string; providerId: string } | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_MODEL)
    if (stored) {
      return JSON.parse(stored)
    }
  } catch {
    // Ignore storage errors
  }
  return null
}

export function useOpencode() {
  const trpc = useTRPC()
  const queryClient = useQueryClient()

  const [selectedModel, setSelectedModelState] = useState<Model | null>(null)
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingPermission, setPendingPermission] = useState<Permission | null>(null)
  const [sessionStatus, setSessionStatus] = useState<Record<string, { type: string; attempt?: number; message?: string }>>({})
  const eventSourceRef = useRef<EventSource | null>(null)

  // Wrap setSelectedModel to also persist to localStorage
  const setSelectedModel = useCallback((model: Model | null) => {
    setSelectedModelState(model)
    if (model) {
      saveModelToStorage(model)
    }
  }, [])

  // Fetch config/connection status
  const configQuery = useQuery(trpc.opencode.getConfig.queryOptions())
  const connected = configQuery.data?.connected ?? false

  // Fetch available models
  const modelsQuery = useQuery(trpc.opencode.getModels.queryOptions())
  const models = modelsQuery.data ?? []

  // Set default model when models are loaded (restore from localStorage first)
  useEffect(() => {
    if (models.length > 0 && !selectedModel) {
      // Try to restore from localStorage first
      const stored = loadModelFromStorage()
      if (stored) {
        const restoredModel = models.find(
          m => m.id === stored.id && m.providerId === stored.providerId
        )
        if (restoredModel) {
          setSelectedModelState(restoredModel)
          return
        }
      }

      // Fall back to claude model or first model
      const claudeModel = models.find(m => m.id.includes('claude'))
      const defaultModel = claudeModel || models[0]
      setSelectedModelState(defaultModel)
      saveModelToStorage(defaultModel)
    }
  }, [models, selectedModel])

  // Fetch sessions
  const sessionsQuery = useQuery(trpc.opencode.getSessions.queryOptions())
  const sessions = sessionsQuery.data ?? []

  // Fetch messages for current session
  const messagesQuery = useQuery({
    ...trpc.opencode.getMessages.queryOptions({ sessionId: currentSession?.id ?? '' }),
    enabled: !!currentSession?.id,
  })
  const messages = messagesQuery.data ?? []

  // Get event URL for SSE
  const eventUrlQuery = useQuery({
    ...trpc.opencode.getEventUrl.queryOptions(),
    enabled: connected,
  })

  // Mutations
  const createSessionMutation = useMutation(trpc.opencode.createSession.mutationOptions())
  const deleteSessionMutation = useMutation(trpc.opencode.deleteSession.mutationOptions())
  const sendMessageMutation = useMutation(trpc.opencode.sendMessage.mutationOptions())
  const abortMutation = useMutation(trpc.opencode.abortGeneration.mutationOptions())
  const respondToPermissionMutation = useMutation(trpc.opencode.respondToPermission.mutationOptions())
  const revertMessageMutation = useMutation(trpc.opencode.revertMessage.mutationOptions())
  const unrevertMutation = useMutation(trpc.opencode.unrevertSession.mutationOptions())
  const shareSessionMutation = useMutation(trpc.opencode.shareSession.mutationOptions())
  const forkSessionMutation = useMutation(trpc.opencode.forkSession.mutationOptions())

  // Subscribe to SSE events for real-time updates
  useEffect(() => {
    if (!connected || !eventUrlQuery.data?.url) {
      console.log('[SSE] Not connecting:', { connected, url: eventUrlQuery.data?.url })
      return
    }

    console.log('[SSE] Connecting to:', eventUrlQuery.data.url)
    // Connect to OpenCode SSE endpoint for real-time updates
    const eventSource = new EventSource(eventUrlQuery.data.url)
    eventSourceRef.current = eventSource

    eventSource.onopen = () => {
      console.log('[SSE] Connection opened')
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        console.log('[SSE] Event received:', data.type, data)
        handleSSEEvent(data)
      } catch (err) {
        console.error('[SSE] Failed to parse event:', err, event.data)
      }
    }

    eventSource.onerror = (err) => {
      console.error('[SSE] Connection error:', err)
    }

    return () => {
      console.log('[SSE] Closing connection')
      eventSource.close()
      eventSourceRef.current = null
    }
  }, [connected, eventUrlQuery.data?.url])

  const handleSSEEvent = useCallback((event: any) => {
    if (!event.type) {
      console.log('[SSE] Event without type:', event)
      return
    }

    console.log('[SSE] Handling event:', event.type, 'currentSession:', currentSession?.id)

    switch (event.type) {
      case 'message.created':
      case 'message.updated':
      case 'message.part.updated':
        // Refetch messages and context when they change
        const eventSessionId = event.properties?.sessionID
        console.log('[SSE] Message event, eventSessionId:', eventSessionId, 'currentSession:', currentSession?.id)
        if (eventSessionId) {
          // Always invalidate for the session in the event
          queryClient.invalidateQueries({
            queryKey: trpc.opencode.getMessages.queryKey({ sessionId: eventSessionId })
          })
          queryClient.invalidateQueries({
            queryKey: trpc.opencode.getSessionContext.queryKey({ sessionId: eventSessionId })
          })
        } else if (currentSession) {
          queryClient.invalidateQueries({
            queryKey: trpc.opencode.getMessages.queryKey({ sessionId: currentSession.id })
          })
          queryClient.invalidateQueries({
            queryKey: trpc.opencode.getSessionContext.queryKey({ sessionId: currentSession.id })
          })
        }
        break
      case 'session.created':
      case 'session.updated':
      case 'session.deleted':
        // Refetch sessions
        console.log('[SSE] Session event:', event.type)
        queryClient.invalidateQueries({
          queryKey: trpc.opencode.getSessions.queryKey()
        })
        break
      case 'permission.updated':
        // Show permission modal
        console.log('[SSE] Permission updated:', event.properties)
        if (event.properties) {
          setPendingPermission(event.properties as Permission)
        }
        break
      case 'permission.replied':
        // Clear permission modal
        console.log('[SSE] Permission replied:', event.properties)
        if (pendingPermission?.id === event.properties?.permissionID) {
          setPendingPermission(null)
        }
        break
      case 'session.status':
        // Update session status
        console.log('[SSE] Session status:', event.properties)
        if (event.properties?.sessionID && event.properties?.status) {
          setSessionStatus(prev => ({
            ...prev,
            [event.properties.sessionID]: event.properties.status
          }))
        }
        break
      case 'session.idle':
        // Session is now idle
        console.log('[SSE] Session idle:', event.properties)
        if (event.properties?.sessionID) {
          setSessionStatus(prev => ({
            ...prev,
            [event.properties.sessionID]: { type: 'idle' }
          }))
        }
        break
      case 'session.error':
        // Handle session errors (e.g., authentication failures)
        console.log('[SSE] Session error:', event.properties)
        if (event.properties?.error) {
          const errorMsg = event.properties.error.data?.message || event.properties.error.message || 'Unknown error'
          setError(errorMsg)
          // Also update session status to show error
          if (event.properties?.sessionID) {
            setSessionStatus(prev => ({
              ...prev,
              [event.properties.sessionID]: { type: 'error', message: errorMsg }
            }))
          }
        }
        break
      default:
        console.log('[SSE] Unhandled event type:', event.type)
        break
    }
  }, [currentSession, queryClient, trpc, pendingPermission])

  const createSession = async () => {
    try {
      setError(null)
      const newSession = await createSessionMutation.mutateAsync()
      setCurrentSession(newSession)
      queryClient.invalidateQueries({ queryKey: trpc.opencode.getSessions.queryKey() })
      return newSession
    } catch (err) {
      console.error('Failed to create session:', err)
      setError('Failed to create session')
      return null
    }
  }

  const selectSession = async (session: Session) => {
    setCurrentSession(session)
  }

  const sendMessage = async (text: string) => {
    console.log('[Chat] sendMessage called:', { text: text.substring(0, 50), selectedModel, currentSession: currentSession?.id })

    if (!text.trim() || !selectedModel) {
      console.log('[Chat] Aborting - missing text or model:', { hasText: !!text.trim(), hasModel: !!selectedModel })
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      // Create session if needed
      let session = currentSession
      if (!session) {
        console.log('[Chat] No session, creating new one...')
        session = await createSession()
        if (!session) {
          console.log('[Chat] Failed to create session')
          setIsLoading(false)
          return
        }
      }

      console.log('[Chat] Sending message to session:', session.id, 'with model:', selectedModel.providerId, selectedModel.id)

      const result = await sendMessageMutation.mutateAsync({
        sessionId: session.id,
        text,
        model: {
          providerId: selectedModel.providerId,
          modelId: selectedModel.id,
        },
      })

      console.log('[Chat] Message sent, result:', result)

      // Refetch messages after sending
      queryClient.invalidateQueries({
        queryKey: trpc.opencode.getMessages.queryKey({ sessionId: session.id })
      })
    } catch (err) {
      console.error('[Chat] Failed to send message:', err)
      setError('Failed to send message')
    } finally {
      console.log('[Chat] sendMessage completed')
      setIsLoading(false)
    }
  }

  const stopGeneration = async () => {
    if (!currentSession) return
    try {
      await abortMutation.mutateAsync({ sessionId: currentSession.id })
    } catch (err) {
      console.error('Failed to abort:', err)
    }
  }

  const deleteSession = async (sessionId: string) => {
    try {
      await deleteSessionMutation.mutateAsync({ sessionId })
      if (currentSession?.id === sessionId) {
        setCurrentSession(null)
      }
      queryClient.invalidateQueries({ queryKey: trpc.opencode.getSessions.queryKey() })
    } catch (err) {
      console.error('Failed to delete session:', err)
    }
  }

  const exportSession = async (sessionId: string) => {
    try {
      const data = await queryClient.fetchQuery(
        trpc.opencode.exportSession.queryOptions({ sessionId })
      )

      // Create and download file
      const content = JSON.stringify(data, null, 2)
      const blob = new Blob([content], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `session-${sessionId}-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      return data
    } catch (err) {
      console.error('Failed to export session:', err)
      setError('Failed to export session')
      return null
    }
  }

  const respondToPermission = async (permissionId: string, response: 'once' | 'always' | 'reject') => {
    if (!currentSession) return
    try {
      await respondToPermissionMutation.mutateAsync({
        sessionId: currentSession.id,
        permissionId,
        response,
      })
      setPendingPermission(null)
    } catch (err) {
      console.error('Failed to respond to permission:', err)
    }
  }

  const revertMessage = async (messageId: string, partId?: string) => {
    if (!currentSession) return
    try {
      await revertMessageMutation.mutateAsync({
        sessionId: currentSession.id,
        messageId,
        partId,
      })
      // Refresh messages
      queryClient.invalidateQueries({
        queryKey: trpc.opencode.getMessages.queryKey({ sessionId: currentSession.id })
      })
    } catch (err) {
      console.error('Failed to revert message:', err)
    }
  }

  const unrevertSession = async () => {
    if (!currentSession) return
    try {
      await unrevertMutation.mutateAsync({ sessionId: currentSession.id })
      // Refresh messages
      queryClient.invalidateQueries({
        queryKey: trpc.opencode.getMessages.queryKey({ sessionId: currentSession.id })
      })
    } catch (err) {
      console.error('Failed to unrevert session:', err)
    }
  }

  const shareSession = async () => {
    if (!currentSession) return null
    try {
      const result = await shareSessionMutation.mutateAsync({ sessionId: currentSession.id })
      queryClient.invalidateQueries({ queryKey: trpc.opencode.getSessions.queryKey() })
      return result
    } catch (err) {
      console.error('Failed to share session:', err)
      return null
    }
  }

  const forkSession = async (messageId?: string) => {
    if (!currentSession) return null
    try {
      const newSession = await forkSessionMutation.mutateAsync({
        sessionId: currentSession.id,
        messageId,
      })
      queryClient.invalidateQueries({ queryKey: trpc.opencode.getSessions.queryKey() })
      if (newSession) {
        setCurrentSession({
          id: newSession.id,
          title: newSession.title,
          createdAt: newSession.time?.created,
        })
      }
      return newSession
    } catch (err) {
      console.error('Failed to fork session:', err)
      return null
    }
  }

  return {
    connected,
    models,
    selectedModel,
    setSelectedModel,
    sessions,
    currentSession,
    messages,
    isLoading: isLoading || sendMessageMutation.isPending,
    error,
    createSession,
    selectSession,
    sendMessage,
    stopGeneration,
    deleteSession,
    exportSession,
    // Permission handling
    pendingPermission,
    respondToPermission,
    // Session actions
    revertMessage,
    unrevertSession,
    shareSession,
    forkSession,
    // Session status
    sessionStatus,
  }
}
