import { QueryClient } from '@tanstack/react-query'
import superjson from 'superjson'
import { createTRPCClient, httpBatchStreamLink } from '@trpc/client'
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query'

import type { TRPCRouter } from '@/integrations/trpc/router'

import { TRPCProvider } from '@/integrations/trpc/react'

const OPENCODE_URL_KEY = 'opencode-url'

export function getStoredOpencodeUrl(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(OPENCODE_URL_KEY)
}

export function setStoredOpencodeUrl(url: string | null) {
  if (typeof window === 'undefined') return
  if (url) {
    localStorage.setItem(OPENCODE_URL_KEY, url)
  } else {
    localStorage.removeItem(OPENCODE_URL_KEY)
  }
}

function getUrl() {
  const base = (() => {
    if (typeof window !== 'undefined') return ''
    return `http://localhost:${process.env.PORT ?? 3000}`
  })()
  return `${base}/api/trpc`
}

export const trpcClient = createTRPCClient<TRPCRouter>({
  links: [
    httpBatchStreamLink({
      transformer: superjson,
      url: getUrl(),
      headers: () => {
        const customUrl = getStoredOpencodeUrl()
        if (customUrl) {
          return { 'x-opencode-url': customUrl }
        }
        return {}
      },
    }),
  ],
})

export function getContext() {
  const queryClient = new QueryClient({
    defaultOptions: {
      dehydrate: { serializeData: superjson.serialize },
      hydrate: { deserializeData: superjson.deserialize },
    },
  })

  const serverHelpers = createTRPCOptionsProxy({
    client: trpcClient,
    queryClient: queryClient,
  })
  return {
    queryClient,
    trpc: serverHelpers,
  }
}

export function Provider({
  children,
  queryClient,
}: {
  children: React.ReactNode
  queryClient: QueryClient
}) {
  return (
    <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
      {children}
    </TRPCProvider>
  )
}
