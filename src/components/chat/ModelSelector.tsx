import { useState, useEffect, useRef, useMemo } from 'react'
import { ChevronDown, Search, X, Check } from 'lucide-react'
import type { Model } from '@/hooks/useOpencode'

interface ModelSelectorProps {
  models: Model[]
  selectedModel: Model | null
  onSelect: (model: Model) => void
}

export function ModelSelector({ models, selectedModel, onSelect }: ModelSelectorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setSearchQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen])

  const filteredModels = useMemo(() => {
    if (!searchQuery.trim()) return models
    const query = searchQuery.toLowerCase()
    return models.filter(
      (model) =>
        model.name.toLowerCase().includes(query) ||
        model.providerName.toLowerCase().includes(query) ||
        model.id.toLowerCase().includes(query)
    )
  }, [models, searchQuery])

  const groupedModels = useMemo(() => {
    return filteredModels.reduce((acc, model) => {
      if (!acc[model.providerName]) {
        acc[model.providerName] = []
      }
      acc[model.providerName].push(model)
      return acc
    }, {} as Record<string, Model[]>)
  }, [filteredModels])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false)
      setSearchQuery('')
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-600 transition-colors"
      >
        <span className="truncate max-w-[200px]">
          {selectedModel ? selectedModel.name : 'Select model'}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full mt-1 left-0 w-80 bg-gray-800 border border-gray-600 rounded-lg shadow-xl z-50 overflow-hidden">
          {/* Search Input */}
          <div className="p-2 border-b border-gray-700">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search models..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-gray-700 text-white placeholder-gray-400 rounded-md border border-gray-600 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-transparent"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-600 rounded transition-colors"
                >
                  <X className="w-3 h-3 text-gray-400" />
                </button>
              )}
            </div>
          </div>

          {/* Models List */}
          <div className="max-h-72 overflow-y-auto">
            {Object.keys(groupedModels).length === 0 ? (
              <div className="px-4 py-6 text-center text-gray-400 text-sm">
                No models found for "{searchQuery}"
              </div>
            ) : (
              Object.entries(groupedModels).map(([provider, providerModels]) => (
                <div key={provider}>
                  <div className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider bg-gray-750 sticky top-0">
                    {provider}
                    <span className="ml-2 text-gray-500 normal-case font-normal">
                      ({providerModels.length})
                    </span>
                  </div>
                  {providerModels.map((model) => {
                    const isSelected =
                      selectedModel?.id === model.id && selectedModel?.providerId === model.providerId
                    return (
                      <button
                        key={`${model.providerId}-${model.id}`}
                        onClick={() => {
                          onSelect(model)
                          setIsOpen(false)
                          setSearchQuery('')
                        }}
                        className={`w-full px-3 py-2.5 text-left text-sm hover:bg-gray-700 transition-colors flex items-center justify-between gap-2 ${
                          isSelected ? 'bg-orange-500/20 text-orange-400' : 'text-gray-300'
                        }`}
                      >
                        <span className="truncate">{model.name}</span>
                        {isSelected && <Check className="w-4 h-4 flex-shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              ))
            )}
          </div>

          {/* Footer with count */}
          <div className="px-3 py-2 border-t border-gray-700 text-xs text-gray-500">
            {filteredModels.length} of {models.length} models
          </div>
        </div>
      )}
    </div>
  )
}
