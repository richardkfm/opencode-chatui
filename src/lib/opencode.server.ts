import { createOpencodeClient } from '@opencode-ai/sdk/client'

const DEFAULT_OPENCODE_URL = process.env.OPENCODE_URL || 'http://localhost:4096'

// Cache clients by URL to avoid recreating them
const clientCache = new Map<string, ReturnType<typeof createOpencodeClient>>()

export function getOpencodeClient(customUrl?: string) {
  const url = customUrl || DEFAULT_OPENCODE_URL

  // Check cache first
  let client = clientCache.get(url)
  if (!client) {
    console.log('[opencode.server] Creating OpenCode client for URL:', url)
    client = createOpencodeClient({ baseUrl: url })
    clientCache.set(url, client)
  }

  return client
}

export function getDefaultOpencodeUrl() {
  return DEFAULT_OPENCODE_URL
}

// Legacy export for backwards compatibility
export const opencode = getOpencodeClient()

export function getOpencodeUrl() {
  return DEFAULT_OPENCODE_URL
}
