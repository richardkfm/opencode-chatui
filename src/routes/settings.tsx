import { useState, useEffect } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useTRPC } from '@/integrations/trpc/react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getStoredOpencodeUrl,
  setStoredOpencodeUrl,
} from '@/integrations/tanstack-query/root-provider'
import {
  ArrowLeft,
  Check,
  X,
  ExternalLink,
  Key,
  Loader2,
  RefreshCw,
  Settings2,
  Wifi,
  WifiOff,
  Server,
  Cpu,
  GitBranch,
  Copy,
  ClipboardPaste,
  Link2,
  RotateCcw,
  Zap,
} from 'lucide-react'

interface OAuthPendingState {
  providerId: string
  methodIndex: number
  url: string
  instructions?: string
}

function SettingsPage() {
  const trpc = useTRPC()
  const queryClient = useQueryClient()

  // Queries
  const opencodeUrlQuery = useQuery(trpc.opencode.getOpencodeUrl.queryOptions())
  const configQuery = useQuery(trpc.opencode.getConfig.queryOptions())
  const providersQuery = useQuery(trpc.opencode.getProviders.queryOptions())
  const authMethodsQuery = useQuery(trpc.opencode.getProviderAuth.queryOptions())
  const vcsQuery = useQuery(trpc.opencode.getVcsInfo.queryOptions())
  const pathQuery = useQuery(trpc.opencode.getPathInfo.queryOptions())
  const mcpQuery = useQuery(trpc.opencode.getMcpStatus.queryOptions())
  const agentsQuery = useQuery(trpc.opencode.getAgents.queryOptions())

  // Mutations
  const startOAuthMutation = useMutation(trpc.opencode.startOAuth.mutationOptions())
  const completeOAuthMutation = useMutation(trpc.opencode.completeOAuth.mutationOptions())
  const setApiKeyMutation = useMutation(trpc.opencode.setProviderAuth.mutationOptions())

  const [apiKeyInputs, setApiKeyInputs] = useState<Record<string, string>>({})
  const [oauthStatus, setOauthStatus] = useState<Record<string, 'pending' | 'success' | 'error'>>({})
  const [oauthPending, setOauthPending] = useState<OAuthPendingState | null>(null)
  const [oauthCode, setOauthCode] = useState('')

  // OpenCode URL state
  const [urlInput, setUrlInput] = useState('')
  const [urlStatus, setUrlStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle')
  const [urlError, setUrlError] = useState<string | null>(null)

  // Initialize URL input from localStorage on mount
  useEffect(() => {
    const storedUrl = getStoredOpencodeUrl()
    if (storedUrl) {
      setUrlInput(storedUrl)
    } else if (opencodeUrlQuery.data?.url) {
      setUrlInput(opencodeUrlQuery.data.url)
    }
  }, [opencodeUrlQuery.data?.url])

  const handleTestConnection = async () => {
    if (!urlInput.trim()) return

    setUrlStatus('testing')
    setUrlError(null)

    try {
      // Test the connection by fetching config from the URL
      const response = await fetch(`${urlInput.trim()}/config`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      })

      if (response.ok) {
        setUrlStatus('success')
        setTimeout(() => setUrlStatus('idle'), 3000)
      } else {
        setUrlStatus('error')
        setUrlError(`Server returned ${response.status}`)
      }
    } catch (error: any) {
      setUrlStatus('error')
      setUrlError(error?.message || 'Failed to connect')
    }
  }

  const handleSaveUrl = () => {
    const trimmedUrl = urlInput.trim()
    if (trimmedUrl) {
      setStoredOpencodeUrl(trimmedUrl)
      // Invalidate all queries to refetch with new URL
      queryClient.invalidateQueries()
      setUrlStatus('success')
      setTimeout(() => setUrlStatus('idle'), 2000)
    }
  }

  const handleResetUrl = () => {
    setStoredOpencodeUrl(null)
    setUrlInput(opencodeUrlQuery.data?.url || 'http://localhost:4096')
    // Invalidate all queries to refetch with default URL
    queryClient.invalidateQueries()
    setUrlStatus('idle')
    setUrlError(null)
  }

  const isCustomUrl = getStoredOpencodeUrl() !== null

  const providers = providersQuery.data?.all || []
  const connectedProviders = providersQuery.data?.connected || []
  const authMethods = authMethodsQuery.data || {}

  const handleStartOAuth = async (providerId: string, methodIndex: number) => {
    try {
      setOauthStatus(prev => ({ ...prev, [providerId]: 'pending' }))
      const result = await startOAuthMutation.mutateAsync({ providerId, methodIndex })

      if (result?.url) {
        // Open OAuth URL in new window
        window.open(result.url, '_blank', 'width=600,height=700')

        // If this is a code-based OAuth flow, show the code input modal
        if (result.method === 'code') {
          setOauthPending({
            providerId,
            methodIndex,
            url: result.url,
            instructions: result.instructions || 'Paste the authorization code here:',
          })
          setOauthCode('')
        } else {
          // Poll for completion - check if provider becomes connected
          const pollInterval = setInterval(async () => {
            try {
              await queryClient.invalidateQueries({ queryKey: trpc.opencode.getProviders.queryKey() })
              const providers = await queryClient.fetchQuery(trpc.opencode.getProviders.queryOptions())

              if (providers?.connected?.includes(providerId)) {
                clearInterval(pollInterval)
                setOauthStatus(prev => ({ ...prev, [providerId]: 'success' }))
                setTimeout(() => {
                  setOauthStatus(prev => {
                    const { [providerId]: _, ...rest } = prev
                    return rest
                  })
                }, 3000)
              }
            } catch (err) {
              // Continue polling
            }
          }, 2000)

          setTimeout(() => {
            clearInterval(pollInterval)
            setOauthStatus(prev => {
              if (prev[providerId] === 'pending') {
                return { ...prev, [providerId]: 'error' }
              }
              return prev
            })
          }, 120000)
        }
      }
    } catch (error) {
      console.error('OAuth failed:', error)
      setOauthStatus(prev => ({ ...prev, [providerId]: 'error' }))
    }
  }

  const [oauthError, setOauthError] = useState<string | null>(null)

  const handleCompleteOAuth = async () => {
    if (!oauthPending || !oauthCode.trim()) return

    setOauthError(null)

    try {
      const result = await completeOAuthMutation.mutateAsync({
        providerId: oauthPending.providerId,
        methodIndex: oauthPending.methodIndex,
        code: oauthCode.trim(),
      })

      // Check if the result indicates failure
      if (result && typeof result === 'object' && 'name' in result && (result as any).name?.includes('Failed')) {
        setOauthError('Invalid authorization code. Please try again.')
        setOauthStatus(prev => ({ ...prev, [oauthPending.providerId]: 'error' }))
        return
      }

      // Success - refresh providers and close modal
      await queryClient.invalidateQueries({ queryKey: trpc.opencode.getProviders.queryKey() })
      setOauthStatus(prev => ({ ...prev, [oauthPending.providerId]: 'success' }))
      setOauthPending(null)
      setOauthCode('')

      // Clear success status after 3 seconds
      setTimeout(() => {
        setOauthStatus(prev => {
          const { [oauthPending.providerId]: _, ...rest } = prev
          return rest
        })
      }, 3000)
    } catch (error: any) {
      console.error('OAuth completion failed:', error)
      setOauthError(error?.message || 'Authentication failed. Please try again.')
      setOauthStatus(prev => ({ ...prev, [oauthPending.providerId]: 'error' }))
    }
  }

  const cancelOAuth = () => {
    if (oauthPending) {
      setOauthStatus(prev => {
        const { [oauthPending.providerId]: _, ...rest } = prev
        return rest
      })
    }
    setOauthPending(null)
    setOauthCode('')
    setOauthError(null)
  }

  const handleSetApiKey = async (providerId: string) => {
    const apiKey = apiKeyInputs[providerId]
    if (!apiKey?.trim()) return

    try {
      await setApiKeyMutation.mutateAsync({ providerId, apiKey: apiKey.trim() })
      setApiKeyInputs(prev => ({ ...prev, [providerId]: '' }))
      // Refresh providers
      queryClient.invalidateQueries({ queryKey: trpc.opencode.getProviders.queryKey() })
    } catch (error) {
      console.error('Failed to set API key:', error)
    }
  }

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: trpc.opencode.getProviders.queryKey() })
    queryClient.invalidateQueries({ queryKey: trpc.opencode.getProviderAuth.queryKey() })
    queryClient.invalidateQueries({ queryKey: trpc.opencode.getMcpStatus.queryKey() })
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="border-b border-gray-700 bg-gray-850">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-orange-500" />
              <h1 className="text-xl font-semibold">Settings</h1>
            </div>
          </div>
          <button
            onClick={refreshAll}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-8">
        {/* Server Connection */}
        <section>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Link2 className="w-5 h-5 text-orange-400" />
            Server Connection
          </h2>
          <div className="bg-gray-800 rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {configQuery.data?.connected ? (
                  <Wifi className="w-4 h-4 text-green-400" />
                ) : (
                  <WifiOff className="w-4 h-4 text-red-400" />
                )}
                <span className="text-sm text-gray-400">
                  {configQuery.data?.connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              {isCustomUrl && (
                <span className="text-xs px-2 py-0.5 bg-orange-500/20 text-orange-400 rounded">
                  Custom URL
                </span>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-sm text-gray-400">OpenCode Server URL</label>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  placeholder="http://localhost:4096"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value)
                    setUrlStatus('idle')
                    setUrlError(null)
                  }}
                  className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-500/50"
                />
                <button
                  onClick={handleTestConnection}
                  disabled={!urlInput.trim() || urlStatus === 'testing'}
                  className="px-3 py-2 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-700 disabled:opacity-50 rounded-lg text-sm transition-colors flex items-center gap-2"
                  title="Test Connection"
                >
                  {urlStatus === 'testing' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : urlStatus === 'success' ? (
                    <Check className="w-4 h-4 text-green-400" />
                  ) : urlStatus === 'error' ? (
                    <X className="w-4 h-4 text-red-400" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  Test
                </button>
              </div>
              {urlError && (
                <p className="text-xs text-red-400">{urlError}</p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={handleSaveUrl}
                disabled={!urlInput.trim()}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 rounded-lg text-sm transition-colors flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                Save & Connect
              </button>
              {isCustomUrl && (
                <button
                  onClick={handleResetUrl}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors flex items-center gap-2"
                  title="Reset to default URL"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset to Default
                </button>
              )}
            </div>

            <p className="text-xs text-gray-500 pt-2">
              Default: <code className="px-1 py-0.5 bg-gray-700 rounded">http://localhost:4096</code>
              {' '} — Changes take effect immediately after saving.
            </p>
          </div>
        </section>

        {/* Project Info */}
        {(pathQuery.data || vcsQuery.data) && (
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Server className="w-5 h-5 text-blue-400" />
              Project Info
            </h2>
            <div className="bg-gray-800 rounded-lg p-4 space-y-3">
              {pathQuery.data?.worktree && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Worktree</span>
                  <span className="text-sm font-mono text-gray-200">{pathQuery.data.worktree}</span>
                </div>
              )}
              {vcsQuery.data?.branch && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 flex items-center gap-2">
                    <GitBranch className="w-4 h-4" />
                    Branch
                  </span>
                  <span className="text-sm font-mono text-green-400">{vcsQuery.data.branch}</span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Providers */}
        <section>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-purple-400" />
            AI Providers
          </h2>

          {providersQuery.isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
            </div>
          ) : (
            <div className="space-y-4">
              {providers.map((provider: any) => {
                const isConnected = connectedProviders.includes(provider.id)
                const providerAuthMethods = authMethods[provider.id] || []
                const modelCount = Object.keys(provider.models || {}).length

                return (
                  <div
                    key={provider.id}
                    className="bg-gray-800 rounded-lg p-4 border border-gray-700"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        {isConnected ? (
                          <Wifi className="w-5 h-5 text-green-400" />
                        ) : (
                          <WifiOff className="w-5 h-5 text-gray-500" />
                        )}
                        <div>
                          <h3 className="font-medium">{provider.name}</h3>
                          <p className="text-xs text-gray-500">
                            {modelCount} models available
                          </p>
                        </div>
                      </div>
                      <div className={`px-2 py-1 rounded text-xs font-medium ${
                        isConnected
                          ? 'bg-green-500/20 text-green-400'
                          : 'bg-gray-700 text-gray-400'
                      }`}>
                        {isConnected ? 'Connected' : 'Not Connected'}
                      </div>
                    </div>

                    {/* Environment variables needed */}
                    {provider.env && provider.env.length > 0 && !isConnected && (
                      <div className="mb-3 text-xs text-gray-500">
                        Required env: {provider.env.join(', ')}
                      </div>
                    )}

                    {/* Auth methods - always show to allow updating */}
                    {providerAuthMethods.length > 0 && (
                      <div className="space-y-3 mt-4 pt-4 border-t border-gray-700">
                        <p className="text-sm text-gray-400">
                          {isConnected ? 'Update Authentication:' : 'Authentication Options:'}
                        </p>

                        {/* OAuth options - always show if available */}
                        {providerAuthMethods.filter((m: any) => m.type === 'oauth').map((method: any, idx: number) => {
                          const status = oauthStatus[provider.id]
                          const buttonClass = status === 'success'
                            ? 'bg-green-600 hover:bg-green-700'
                            : status === 'error'
                            ? 'bg-red-600 hover:bg-red-700'
                            : 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600'

                          return (
                            <button
                              key={`oauth-${idx}`}
                              onClick={() => handleStartOAuth(provider.id, providerAuthMethods.indexOf(method))}
                              disabled={status === 'pending'}
                              className={`flex items-center gap-2 px-4 py-2 ${buttonClass} rounded-lg text-sm transition-colors w-full justify-center`}
                            >
                              {status === 'pending' ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : status === 'success' ? (
                                <Check className="w-4 h-4" />
                              ) : status === 'error' ? (
                                <X className="w-4 h-4" />
                              ) : (
                                <ExternalLink className="w-4 h-4" />
                              )}
                              {status === 'pending'
                                ? 'Waiting for authentication...'
                                : status === 'success'
                                ? 'Connected!'
                                : status === 'error'
                                ? 'Authentication failed - try again'
                                : (method.label || 'Sign in with OAuth')}
                            </button>
                          )
                        })}

                        {/* API Key input - always show if available */}
                        {providerAuthMethods.some((m: any) => m.type === 'api') && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Key className="w-4 h-4 text-gray-400" />
                              <span className="text-sm text-gray-400">
                                {isConnected ? 'Update API Key' : 'Enter API Key'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="password"
                                placeholder="sk-ant-api03-..."
                                value={apiKeyInputs[provider.id] || ''}
                                onChange={(e) => setApiKeyInputs(prev => ({
                                  ...prev,
                                  [provider.id]: e.target.value
                                }))}
                                className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50"
                              />
                              <button
                                onClick={() => handleSetApiKey(provider.id)}
                                disabled={!apiKeyInputs[provider.id]?.trim() || setApiKeyMutation.isPending}
                                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 rounded-lg text-sm transition-colors flex items-center gap-2"
                              >
                                {setApiKeyMutation.isPending ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <>
                                    <Check className="w-4 h-4" />
                                    Save
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}

              {providers.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No providers found
                </div>
              )}
            </div>
          )}
        </section>

        {/* MCP Servers */}
        {mcpQuery.data && Object.keys(mcpQuery.data).length > 0 && (
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Server className="w-5 h-5 text-cyan-400" />
              MCP Servers
            </h2>
            <div className="bg-gray-800 rounded-lg divide-y divide-gray-700">
              {Object.entries(mcpQuery.data).map(([name, status]: [string, any]) => (
                <div key={name} className="p-4 flex items-center justify-between">
                  <span className="font-medium">{name}</span>
                  <div className={`flex items-center gap-2 px-2 py-1 rounded text-xs font-medium ${
                    status.status === 'connected'
                      ? 'bg-green-500/20 text-green-400'
                      : status.status === 'disabled'
                      ? 'bg-gray-700 text-gray-400'
                      : 'bg-red-500/20 text-red-400'
                  }`}>
                    {status.status === 'connected' && <Check className="w-3 h-3" />}
                    {status.status === 'failed' && <X className="w-3 h-3" />}
                    {status.status}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Agents */}
        {agentsQuery.data && agentsQuery.data.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-green-400" />
              Agents
            </h2>
            <div className="bg-gray-800 rounded-lg divide-y divide-gray-700">
              {agentsQuery.data.map((agent: any) => (
                <div key={agent.name} className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium" style={{ color: agent.color || 'inherit' }}>
                      {agent.name}
                    </span>
                    <span className="text-xs text-gray-500 px-2 py-0.5 bg-gray-700 rounded">
                      {agent.mode}
                    </span>
                  </div>
                  {agent.description && (
                    <p className="text-sm text-gray-400">{agent.description}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* OAuth Code Input Modal */}
      {oauthPending && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Key className="w-5 h-5 text-orange-500" />
                Authorization Code
              </h3>
              <button
                onClick={cancelOAuth}
                className="p-1 hover:bg-gray-700 rounded transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            <p className="text-sm text-gray-400 mb-4">
              {oauthPending.instructions}
            </p>

            {oauthError && (
              <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 text-sm">
                {oauthError}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  After authenticating in the browser, paste the code below:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Paste authorization code here..."
                    value={oauthCode}
                    onChange={(e) => setOauthCode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCompleteOAuth()
                    }}
                    className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 font-mono"
                    autoFocus
                  />
                  <button
                    onClick={async () => {
                      try {
                        const text = await navigator.clipboard.readText()
                        setOauthCode(text)
                      } catch (err) {
                        console.error('Failed to read clipboard:', err)
                      }
                    }}
                    className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                    title="Paste from clipboard"
                  >
                    <ClipboardPaste className="w-5 h-5 text-gray-400" />
                  </button>
                </div>
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  onClick={cancelOAuth}
                  className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCompleteOAuth}
                  disabled={!oauthCode.trim() || completeOAuthMutation.isPending}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 rounded-lg text-sm transition-colors flex items-center gap-2"
                >
                  {completeOAuthMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Complete Authentication
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
})
