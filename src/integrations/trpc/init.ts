import { initTRPC } from '@trpc/server'
import superjson from 'superjson'

export interface TRPCContext {
  opencodeUrl?: string
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
})

export const createTRPCRouter = t.router
export const publicProcedure = t.procedure
