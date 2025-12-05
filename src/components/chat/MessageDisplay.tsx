import { useEffect, useRef } from 'react'
import { Loader2, Cpu } from 'lucide-react'
import ConfiguredStreamdown from '@/components/StreamdownConfig'
import { ToolCall } from '@/components/ToolCall'
import type { Message, MessagePart, MessageInfo } from '@/hooks/useOpencode'

interface MessageMetadataProps {
  info: MessageInfo
}

export function MessageMetadata({ info }: MessageMetadataProps) {
  const { modelID, providerID, tokens } = info

  const formatTokens = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k`
    }
    return count.toString()
  }

  const totalTokens = tokens
    ? tokens.input + tokens.output + (tokens.cache?.read || 0)
    : 0

  if (!modelID && !tokens) return null

  return (
    <div className="mt-3 pt-2 border-t border-gray-700/50 flex items-center gap-3 text-xs text-gray-500">
      {modelID && (
        <span className="flex items-center gap-1.5">
          <Cpu className="w-3 h-3" />
          <span className="font-mono">
            {providerID && <span className="text-gray-600">{providerID}/</span>}
            {modelID}
          </span>
        </span>
      )}
      {tokens && totalTokens > 0 && (
        <span className="flex items-center gap-1.5" title={`Input: ${tokens.input}, Output: ${tokens.output}, Cache read: ${tokens.cache?.read || 0}`}>
          <span className="text-gray-600">tokens:</span>
          <span>{formatTokens(tokens.input)} in</span>
          <span className="text-gray-600">/</span>
          <span>{formatTokens(tokens.output)} out</span>
          {tokens.cache?.read > 0 && (
            <>
              <span className="text-gray-600">/</span>
              <span className="text-green-600">{formatTokens(tokens.cache.read)} cached</span>
            </>
          )}
        </span>
      )}
    </div>
  )
}

interface MessagePartRendererProps {
  part: MessagePart
  showToolCalls: boolean
}

export function MessagePartRenderer({ part, showToolCalls }: MessagePartRendererProps) {
  if (part.type === 'text' && part.text) {
    return (
      <div className="prose dark:prose-invert max-w-none prose-sm">
        <ConfiguredStreamdown>{part.text}</ConfiguredStreamdown>
      </div>
    )
  }

  if (part.type === 'tool' && showToolCalls && part.tool && part.state) {
    return (
      <ToolCall
        tool={part.tool}
        callID={part.callID || ''}
        state={part.state}
      />
    )
  }

  return null
}

export function partHasVisibleContent(part: MessagePart, showToolCalls: boolean): boolean {
  if (part.type === 'text' && part.text) return true
  if (part.type === 'tool' && showToolCalls && part.tool && part.state) return true
  return false
}

export function messageHasVisibleContent(message: Message, showToolCalls: boolean): boolean {
  if (message.parts && message.parts.length > 0) {
    return message.parts.some(part => partHasVisibleContent(part, showToolCalls))
  }
  return !!message.content
}

interface MessagesProps {
  messages: Message[]
  isLoading: boolean
  showToolCalls: boolean
}

export function Messages({ messages, isLoading, showToolCalls }: MessagesProps) {
  const messagesContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight
    }
  }, [messages, isLoading])

  const visibleMessages = messages.filter(msg => messageHasVisibleContent(msg, showToolCalls))

  if (!visibleMessages.length && !isLoading) {
    return null
  }

  return (
    <div
      ref={messagesContainerRef}
      className="flex-1 overflow-y-auto pb-4 min-h-0"
    >
      <div className="max-w-3xl mx-auto w-full px-4">
        {visibleMessages.map((message) => (
          <div
            key={message.id}
            className={`p-4 ${
              message.role === 'assistant'
                ? 'bg-gradient-to-r from-orange-500/5 to-red-600/5'
                : 'bg-transparent'
            }`}
          >
            <div className="flex items-start gap-4 max-w-3xl mx-auto w-full">
              {message.role === 'assistant' ? (
                <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 mt-2 flex items-center justify-center text-sm font-medium text-white flex-shrink-0">
                  AI
                </div>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center text-sm font-medium text-white flex-shrink-0">
                  Y
                </div>
              )}
              <div className="flex-1 min-w-0">
                {message.parts && message.parts.length > 0 ? (
                  message.parts
                    .filter(part => partHasVisibleContent(part, showToolCalls))
                    .map((part) => (
                      <MessagePartRenderer
                        key={part.id}
                        part={part}
                        showToolCalls={showToolCalls}
                      />
                    ))
                ) : (
                  <div className="prose dark:prose-invert max-w-none prose-sm">
                    <ConfiguredStreamdown>{message.content}</ConfiguredStreamdown>
                  </div>
                )}

                {message.role === 'assistant' && message.info && (
                  <MessageMetadata info={message.info} />
                )}
              </div>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="p-4 bg-gradient-to-r from-orange-500/5 to-red-600/5">
            <div className="flex items-start gap-4 max-w-3xl mx-auto w-full">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 mt-2 flex items-center justify-center text-sm font-medium text-white flex-shrink-0">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <div className="flex-1 min-w-0 py-2">
                <div className="flex items-center gap-2 text-gray-400">
                  <span>Thinking...</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
