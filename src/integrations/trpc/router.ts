import { z } from 'zod'
import { opencode, getOpencodeUrl } from '@/lib/opencode.server'

import { createTRPCRouter, publicProcedure } from './init'

import type { TRPCRouterRecord } from '@trpc/server'

// OpenCode router
const opencodeRouter = {
  // Get connection status and config
  getConfig: publicProcedure.query(async () => {
    try {
      const res = await opencode.config.get()
      return { connected: true, config: res.data }
    } catch (error) {
      console.error('[getConfig] Connection failed:', error)
      return { connected: false, config: null }
    }
  }),

  // Get available models from all providers
  getModels: publicProcedure.query(async () => {
    try {
      const res = await opencode.config.providers()
      const data = res.data

      // Try different possible structures
      let providers = data?.providers
      if (!providers && Array.isArray(data)) {
        providers = data
      }

      if (!providers || !Array.isArray(providers)) {
        return []
      }

      const models: Array<{
        id: string
        name: string
        providerId: string
        providerName: string
        contextLimit?: number
      }> = []

      for (const provider of providers) {
        if (provider.models && typeof provider.models === 'object') {
          // Models is an object with model IDs as keys, not an array
          const modelList = Object.values(provider.models) as any[]
          for (const model of modelList) {
            models.push({
              id: model.id,
              name: model.name || model.id,
              providerId: provider.id,
              providerName: provider.name || provider.id,
              contextLimit: model.limit?.context,
            })
          }
        }
      }

      return models
    } catch (error) {
      console.error('[getModels] Failed:', error)
      return []
    }
  }),

  // Get all sessions
  getSessions: publicProcedure.query(async () => {
    try {
      const res = await opencode.session.list()
      const sessions = res.data
      if (!sessions || !Array.isArray(sessions)) return []

      return sessions.map((s: any) => ({
        id: s.id,
        title: s.title || 'Untitled',
        createdAt: s.time?.created || s.createdAt,
        parentId: s.parentID,
        share: s.share,
      }))
    } catch (error) {
      console.error('[getSessions] Failed:', error)
      return []
    }
  }),

  // Create a new session
  createSession: publicProcedure.mutation(async () => {
    const res = await opencode.session.create()
    if (!res.data) throw new Error('Failed to create session')

    return {
      id: res.data.id,
      title: res.data.title || 'New Chat',
      createdAt: res.data.createdAt,
    }
  }),

  // Delete a session
  deleteSession: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ input }) => {
      await opencode.session.delete({ path: { id: input.sessionId } })
      return { success: true }
    }),

  // Get messages for a session (returns full parts for rich rendering)
  getMessages: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        const res = await opencode.session.messages({ path: { id: input.sessionId } })
        const messagesData = res.data
        if (!messagesData || !Array.isArray(messagesData)) return []

        return messagesData.map((m: any) => {
          // Extract text content for simple display
          let textContent = ''
          if (m.parts && Array.isArray(m.parts)) {
            for (const part of m.parts) {
              if (part.type === 'text' && part.text) {
                textContent += part.text
              }
            }
          }

          return {
            id: m.info?.id || m.id,
            role: (m.info?.role || m.role) as 'user' | 'assistant',
            content: textContent,
            createdAt: m.info?.time?.created || m.createdAt,
            // Full message data for advanced rendering
            info: m.info,
            parts: m.parts || [],
          }
        })
      } catch (error) {
        console.error('[getMessages] Failed:', error)
        return []
      }
    }),

  // Send a message (prompt)
  sendMessage: publicProcedure
    .input(
      z.object({
        sessionId: z.string(),
        text: z.string(),
        model: z.object({
          providerId: z.string(),
          modelId: z.string(),
        }),
      })
    )
    .mutation(async ({ input }) => {
      console.log('[tRPC] sendMessage:', {
        sessionId: input.sessionId,
        text: input.text.substring(0, 50),
        model: input.model,
      })
      try {
        const res = await opencode.session.prompt({
          path: { id: input.sessionId },
          body: {
            model: {
              providerID: input.model.providerId,
              modelID: input.model.modelId,
            },
            parts: [{ type: 'text', text: input.text }],
          },
        })
        console.log('[tRPC] sendMessage response:', res)
        return { success: true }
      } catch (err) {
        console.error('[tRPC] sendMessage error:', err)
        throw err
      }
    }),

  // Abort current generation
  abortGeneration: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ input }) => {
      await opencode.session.abort({ path: { id: input.sessionId } })
      return { success: true }
    }),

  // Get OpenCode URL for client-side SSE
  getEventUrl: publicProcedure.query(() => {
    return { url: `${getOpencodeUrl()}/event` }
  }),

  // Export raw session data for debugging
  exportSession: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        const sessionRes = await opencode.session.get({ path: { id: input.sessionId } })
        const messagesRes = await opencode.session.messages({ path: { id: input.sessionId } })

        return {
          session: sessionRes.data,
          messages: messagesRes.data,
          exportedAt: new Date().toISOString(),
        }
      } catch (error) {
        console.error('[exportSession] Failed:', error)
        throw error
      }
    }),

  // Get full session details
  getSession: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        const res = await opencode.session.get({ path: { id: input.sessionId } })
        return res.data
      } catch (error) {
        console.error('[getSession] Failed:', error)
        return null
      }
    }),

  // Update session title
  updateSession: publicProcedure
    .input(z.object({ sessionId: z.string(), title: z.string() }))
    .mutation(async ({ input }) => {
      const res = await opencode.session.update({
        path: { id: input.sessionId },
        body: { title: input.title },
      })
      return res.data
    }),

  // Get child sessions
  getChildSessions: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        const res = await opencode.session.children({ path: { id: input.sessionId } })
        return res.data || []
      } catch (error) {
        console.error('[getChildSessions] Failed:', error)
        return []
      }
    }),

  // Get session todo list
  getSessionTodos: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        const res = await opencode.session.todo({ path: { id: input.sessionId } })
        return res.data || []
      } catch (error) {
        console.error('[getSessionTodos] Failed:', error)
        return []
      }
    }),

  // Get session diff
  getSessionDiff: publicProcedure
    .input(z.object({ sessionId: z.string(), messageId: z.string().optional() }))
    .query(async ({ input }) => {
      try {
        const res = await opencode.session.diff({
          path: { id: input.sessionId },
          query: input.messageId ? { messageID: input.messageId } : undefined,
        })
        return res.data || []
      } catch (error) {
        console.error('[getSessionDiff] Failed:', error)
        return []
      }
    }),

  // Fork session
  forkSession: publicProcedure
    .input(z.object({ sessionId: z.string(), messageId: z.string().optional() }))
    .mutation(async ({ input }) => {
      const res = await opencode.session.fork({
        path: { id: input.sessionId },
        body: input.messageId ? { messageID: input.messageId } : undefined,
      })
      return res.data
    }),

  // Share session
  shareSession: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ input }) => {
      const res = await opencode.session.share({ path: { id: input.sessionId } })
      return res.data
    }),

  // Unshare session
  unshareSession: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ input }) => {
      const res = await opencode.session.unshare({ path: { id: input.sessionId } })
      return res.data
    }),

  // Summarize session
  summarizeSession: publicProcedure
    .input(z.object({
      sessionId: z.string(),
      providerId: z.string(),
      modelId: z.string(),
    }))
    .mutation(async ({ input }) => {
      const res = await opencode.session.summarize({
        path: { id: input.sessionId },
        body: { providerID: input.providerId, modelID: input.modelId },
      })
      return res.data
    }),

  // Revert message
  revertMessage: publicProcedure
    .input(z.object({
      sessionId: z.string(),
      messageId: z.string(),
      partId: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const res = await opencode.session.revert({
        path: { id: input.sessionId },
        body: {
          messageID: input.messageId,
          partID: input.partId,
        },
      })
      return res.data
    }),

  // Unrevert (restore) all reverted messages
  unrevertSession: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ input }) => {
      const res = await opencode.session.unrevert({ path: { id: input.sessionId } })
      return res.data
    }),

  // Respond to permission request
  respondToPermission: publicProcedure
    .input(z.object({
      sessionId: z.string(),
      permissionId: z.string(),
      response: z.enum(['once', 'always', 'reject']),
    }))
    .mutation(async ({ input }) => {
      const res = await opencode.postSessionIdPermissionsPermissionId({
        path: { id: input.sessionId, permissionID: input.permissionId },
        body: { response: input.response },
      })
      return res.data
    }),

  // Get session status (all sessions)
  getSessionStatus: publicProcedure.query(async () => {
    try {
      const res = await opencode.session.status()
      return res.data || {}
    } catch (error) {
      console.error('[getSessionStatus] Failed:', error)
      return {}
    }
  }),

  // Get VCS info
  getVcsInfo: publicProcedure.query(async () => {
    try {
      const res = await opencode.vcs.get()
      return res.data
    } catch (error) {
      console.error('[getVcsInfo] Failed:', error)
      return null
    }
  }),

  // Get path info
  getPathInfo: publicProcedure.query(async () => {
    try {
      const res = await opencode.path.get()
      return res.data
    } catch (error) {
      console.error('[getPathInfo] Failed:', error)
      return null
    }
  }),

  // Get all providers with connection status
  getProviders: publicProcedure.query(async () => {
    try {
      const res = await opencode.provider.list()
      return res.data
    } catch (error) {
      console.error('[getProviders] Failed:', error)
      return { all: [], default: {}, connected: [] }
    }
  }),

  // Get provider auth methods
  getProviderAuth: publicProcedure.query(async () => {
    try {
      const res = await opencode.provider.auth()
      return res.data || {}
    } catch (error) {
      console.error('[getProviderAuth] Failed:', error)
      return {}
    }
  }),

  // Start OAuth authorization
  startOAuth: publicProcedure
    .input(z.object({ providerId: z.string(), methodIndex: z.number() }))
    .mutation(async ({ input }) => {
      const res = await opencode.provider.oauth.authorize({
        path: { id: input.providerId },
        body: { method: input.methodIndex },
      })
      return res.data
    }),

  // Complete OAuth callback
  completeOAuth: publicProcedure
    .input(z.object({
      providerId: z.string(),
      methodIndex: z.number(),
      code: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const res = await opencode.provider.oauth.callback({
        path: { id: input.providerId },
        body: { method: input.methodIndex, code: input.code },
      })
      return res.data
    }),

  // Set API key for provider
  setProviderAuth: publicProcedure
    .input(z.object({
      providerId: z.string(),
      apiKey: z.string(),
    }))
    .mutation(async ({ input }) => {
      const res = await opencode.auth.set({
        path: { id: input.providerId },
        body: { type: 'api', key: input.apiKey },
      })
      return res.data
    }),

  // Get available commands
  getCommands: publicProcedure.query(async () => {
    try {
      const res = await opencode.command.list()
      return res.data || []
    } catch (error) {
      console.error('[getCommands] Failed:', error)
      return []
    }
  }),

  // Get agents
  getAgents: publicProcedure.query(async () => {
    try {
      const res = await opencode.app.agents()
      return res.data || []
    } catch (error) {
      console.error('[getAgents] Failed:', error)
      return []
    }
  }),

  // Get MCP status
  getMcpStatus: publicProcedure.query(async () => {
    try {
      const res = await opencode.mcp.status()
      return res.data || {}
    } catch (error) {
      console.error('[getMcpStatus] Failed:', error)
      return {}
    }
  }),

  // Get current project
  getCurrentProject: publicProcedure.query(async () => {
    try {
      const res = await opencode.project.current()
      return res.data
    } catch (error) {
      console.error('[getCurrentProject] Failed:', error)
      return null
    }
  }),

  // Get session context usage - based on last assistant message tokens
  getSessionContext: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        const res = await opencode.session.messages({ path: { id: input.sessionId } })
        const messages = res.data || []

        // Find the last assistant message with tokens (this reflects current context)
        let lastAssistantTokens: {
          input: number
          output: number
          cache?: { read: number; write: number }
        } | null = null

        for (let i = messages.length - 1; i >= 0; i--) {
          const msg = messages[i] as any
          if (msg.info?.role === 'assistant' && msg.info?.tokens) {
            lastAssistantTokens = msg.info.tokens
            break
          }
        }

        if (!lastAssistantTokens) {
          return {
            contextUsed: 0,
            inputTokens: 0,
            outputTokens: 0,
            cacheRead: 0,
            messageCount: messages.length,
          }
        }

        // Context usage = input + cache.read + output (as per OpenCode source)
        const contextUsed =
          (lastAssistantTokens.input || 0) +
          (lastAssistantTokens.cache?.read || 0) +
          (lastAssistantTokens.output || 0)

        return {
          contextUsed,
          inputTokens: lastAssistantTokens.input || 0,
          outputTokens: lastAssistantTokens.output || 0,
          cacheRead: lastAssistantTokens.cache?.read || 0,
          messageCount: messages.length,
        }
      } catch (error) {
        console.error('[getSessionContext] Failed:', error)
        return null
      }
    }),
} satisfies TRPCRouterRecord

export const trpcRouter = createTRPCRouter({
  opencode: opencodeRouter,
})
export type TRPCRouter = typeof trpcRouter
