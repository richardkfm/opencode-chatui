import { AlertCircle } from 'lucide-react'

interface ConnectionStatusProps {
  connected: boolean
  error: string | null
}

export function ConnectionStatus({ connected, error }: ConnectionStatusProps) {
  if (error) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/20 text-red-400 rounded-lg text-sm">
        <AlertCircle className="w-4 h-4" />
        <span>{error}</span>
      </div>
    )
  }

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm ${
      connected ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
    }`}>
      <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-yellow-400 animate-pulse'}`} />
      <span>{connected ? 'Connected' : 'Connecting...'}</span>
    </div>
  )
}
