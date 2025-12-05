import { createOpencodeClient } from '@opencode-ai/sdk/client'

const OPENCODE_URL = process.env.OPENCODE_URL || 'http://localhost:4096'

console.log('[opencode.server] Initializing OpenCode client with URL:', OPENCODE_URL)

export const opencode = createOpencodeClient({
  baseUrl: OPENCODE_URL
})

export function getOpencodeUrl() {
  return OPENCODE_URL
}
