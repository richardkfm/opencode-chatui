import { useTRPC } from '@/integrations/trpc/react'
import { useQuery } from '@tanstack/react-query'
import {
  GitBranch,
  Folder,
  Wifi,
  WifiOff,
  Loader2,
  Server,
} from 'lucide-react'

interface StatusBarProps {
  connected: boolean
  sessionStatus?: { type: string; attempt?: number; message?: string } | null
}

export function StatusBar({ connected, sessionStatus }: StatusBarProps) {
  const trpc = useTRPC()

  const vcsQuery = useQuery({
    ...trpc.opencode.getVcsInfo.queryOptions(),
    staleTime: 30000, // 30 seconds
  })

  const pathQuery = useQuery({
    ...trpc.opencode.getPathInfo.queryOptions(),
    staleTime: 60000, // 1 minute
  })

  const projectQuery = useQuery({
    ...trpc.opencode.getCurrentProject.queryOptions(),
    staleTime: 60000,
  })

  const worktree = pathQuery.data?.worktree || projectQuery.data?.worktree
  const branch = vcsQuery.data?.branch

  return (
    <div className="fixed bottom-0 left-0 right-0 h-6 bg-gray-900 border-t border-gray-800 flex items-center justify-between px-4 text-xs z-50">
      {/* Left side */}
      <div className="flex items-center gap-4">
        {/* Connection status */}
        <div className={`flex items-center gap-1 ${connected ? 'text-green-400' : 'text-red-400'}`}>
          {connected ? (
            <>
              <Wifi className="w-3 h-3" />
              <span>Connected</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3 h-3" />
              <span>Disconnected</span>
            </>
          )}
        </div>

        {/* Session status */}
        {sessionStatus && sessionStatus.type !== 'idle' && (
          <div className={`flex items-center gap-1 ${
            sessionStatus.type === 'busy' ? 'text-orange-400' :
            sessionStatus.type === 'retry' ? 'text-yellow-400' : 'text-gray-400'
          }`}>
            {sessionStatus.type === 'busy' && (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Processing...</span>
              </>
            )}
            {sessionStatus.type === 'retry' && (
              <span>Retrying (attempt {sessionStatus.attempt})</span>
            )}
          </div>
        )}
      </div>

      {/* Right side */}
      <div className="flex items-center gap-4">
        {/* Git branch */}
        {branch && (
          <div className="flex items-center gap-1 text-green-400">
            <GitBranch className="w-3 h-3" />
            <span>{branch}</span>
          </div>
        )}

        {/* Working directory */}
        {worktree && (
          <div className="flex items-center gap-1 text-gray-400">
            <Folder className="w-3 h-3" />
            <span className="truncate max-w-[200px]" title={worktree}>
              {worktree.split('/').slice(-2).join('/')}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
