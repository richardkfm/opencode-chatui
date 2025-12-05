import { useState } from 'react'
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  X,
  Check,
  Ban,
  CheckCheck,
} from 'lucide-react'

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

interface PermissionModalProps {
  permission: Permission
  onRespond: (permissionId: string, response: 'once' | 'always' | 'reject') => void
  isLoading?: boolean
}

export function PermissionModal({ permission, onRespond, isLoading }: PermissionModalProps) {
  const [selectedResponse, setSelectedResponse] = useState<'once' | 'always' | 'reject' | null>(null)

  const handleRespond = (response: 'once' | 'always' | 'reject') => {
    setSelectedResponse(response)
    onRespond(permission.id, response)
  }

  // Determine permission type icon and color
  const getTypeInfo = (type: string) => {
    switch (type) {
      case 'edit':
        return { icon: <Shield className="w-6 h-6" />, color: 'text-blue-400', label: 'File Edit' }
      case 'bash':
        return { icon: <ShieldAlert className="w-6 h-6" />, color: 'text-yellow-400', label: 'Shell Command' }
      case 'webfetch':
        return { icon: <Shield className="w-6 h-6" />, color: 'text-cyan-400', label: 'Web Request' }
      case 'external_directory':
        return { icon: <ShieldAlert className="w-6 h-6" />, color: 'text-orange-400', label: 'External Directory' }
      default:
        return { icon: <Shield className="w-6 h-6" />, color: 'text-gray-400', label: type }
    }
  }

  const typeInfo = getTypeInfo(permission.type)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div className="relative w-full max-w-md bg-gray-900 rounded-xl border border-gray-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 bg-gray-800 border-b border-gray-700">
          <div className={typeInfo.color}>{typeInfo.icon}</div>
          <div className="flex-1">
            <h3 className="font-semibold text-white">Permission Required</h3>
            <p className="text-xs text-gray-400">{typeInfo.label}</p>
          </div>
        </div>

        {/* Content */}
        <div className="p-4">
          <div className="mb-4">
            <p className="text-gray-200 font-medium mb-2">{permission.title}</p>

            {/* Pattern display */}
            {permission.pattern && (
              <div className="bg-gray-800 rounded p-3 mt-2">
                <p className="text-xs text-gray-400 mb-1">Pattern:</p>
                <code className="text-sm text-orange-400 break-all">
                  {Array.isArray(permission.pattern)
                    ? permission.pattern.join(', ')
                    : permission.pattern}
                </code>
              </div>
            )}

            {/* Metadata */}
            {permission.metadata && Object.keys(permission.metadata).length > 0 && (
              <div className="bg-gray-800 rounded p-3 mt-2">
                <p className="text-xs text-gray-400 mb-1">Details:</p>
                <pre className="text-xs text-gray-300 overflow-x-auto">
                  {JSON.stringify(permission.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => handleRespond('once')}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded-lg font-medium transition-colors"
            >
              <Check className="w-4 h-4" />
              Allow Once
            </button>

            <button
              onClick={() => handleRespond('always')}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded-lg font-medium transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              Always Allow
            </button>

            <button
              onClick={() => handleRespond('reject')}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white rounded-lg font-medium transition-colors"
            >
              <Ban className="w-4 h-4" />
              Deny
            </button>
          </div>

          {isLoading && selectedResponse && (
            <p className="text-center text-sm text-gray-400 mt-3">
              Processing...
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// Toast notification for permission requests
export function PermissionToast({
  permission,
  onClick,
}: {
  permission: Permission
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="fixed bottom-4 right-4 z-40 flex items-center gap-3 px-4 py-3 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg shadow-lg transition-colors animate-pulse"
    >
      <ShieldAlert className="w-5 h-5" />
      <div className="text-left">
        <p className="font-medium text-sm">Permission Required</p>
        <p className="text-xs text-yellow-100">{permission.title}</p>
      </div>
    </button>
  )
}
