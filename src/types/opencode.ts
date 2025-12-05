// OpenCode Message Part Types

export interface BasePart {
  id: string
  sessionID: string
  messageID: string
  type: string
}

export interface TextPart extends BasePart {
  type: 'text'
  text: string
  time?: {
    start: number
    end: number
  }
}

export interface StepStartPart extends BasePart {
  type: 'step-start'
}

export interface StepFinishPart extends BasePart {
  type: 'step-finish'
  reason: 'stop' | 'tool-calls' | 'error' | string
  cost: number
  tokens: {
    input: number
    output: number
    reasoning: number
    cache: {
      read: number
      write: number
    }
  }
}

export interface ToolState {
  status: 'pending' | 'running' | 'completed' | 'error'
  input?: Record<string, any>
  output?: string
  error?: string
  title?: string
  metadata?: Record<string, any>
  time?: {
    start: number
    end: number
  }
}

export interface ToolPart extends BasePart {
  type: 'tool'
  callID: string
  tool: 'read' | 'edit' | 'write' | 'list' | 'glob' | 'bash' | 'search' | string
  state: ToolState
}

export type MessagePart = TextPart | StepStartPart | StepFinishPart | ToolPart

export interface MessageInfo {
  id: string
  sessionID: string
  role: 'user' | 'assistant'
  time: {
    created: number
    completed?: number
  }
  parentID?: string
  modelID?: string
  providerID?: string
  mode?: string
  path?: {
    cwd: string
    root: string
  }
  cost?: number
  tokens?: {
    input: number
    output: number
    reasoning: number
    cache: {
      read: number
      write: number
    }
  }
  finish?: 'stop' | 'tool-calls' | 'error' | string
  summary?: {
    title: string
    body: string
    diffs: any[]
  }
  agent?: string
  model?: {
    providerID: string
    modelID: string
  }
}

export interface Message {
  info: MessageInfo
  parts: MessagePart[]
}

export interface Session {
  id: string
  version: string
  projectID: string
  directory: string
  title: string
  time: {
    created: number
    updated: number
  }
  summary: {
    additions: number
    deletions: number
    files: number
  }
}

// Helper to check part type
export function isTextPart(part: MessagePart): part is TextPart {
  return part.type === 'text'
}

export function isToolPart(part: MessagePart): part is ToolPart {
  return part.type === 'tool'
}

export function isStepStartPart(part: MessagePart): part is StepStartPart {
  return part.type === 'step-start'
}

export function isStepFinishPart(part: MessagePart): part is StepFinishPart {
  return part.type === 'step-finish'
}

// Tool display names
export const toolDisplayNames: Record<string, string> = {
  read: 'Read File',
  edit: 'Edit File',
  write: 'Write File',
  list: 'List Directory',
  glob: 'Find Files',
  bash: 'Run Command',
  search: 'Search',
}

// Tool icons (lucide icon names)
export const toolIcons: Record<string, string> = {
  read: 'FileText',
  edit: 'Pencil',
  write: 'FilePlus',
  list: 'FolderOpen',
  glob: 'Search',
  bash: 'Terminal',
  search: 'Search',
}
