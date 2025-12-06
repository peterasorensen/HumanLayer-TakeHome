export type MessageRole = 'user' | 'assistant' | 'system';

export type AgentStatus = 'idle' | 'thinking' | 'running' | 'active' | 'completed' | 'error';

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, any>;
  result?: any;
  status: 'pending' | 'running' | 'success' | 'error';
  timestamp: number;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  toolCalls?: ToolCall[];
  timestamp: number;
  isStreaming?: boolean;
}

export interface Subagent {
  id: string;
  name: string;
  type: string;
  status: AgentStatus;
  currentTask?: string;
  output: string;
  toolCalls: ToolCall[];
  createdAt: number;
  isExpanded?: boolean;
}

export interface AgentState {
  messages: Message[];
  subagents: Subagent[];
  isConnected: boolean;
  isProcessing: boolean;
}

export interface WebSocketMessage {
  type:
    | 'connection_established'
    | 'text_delta'
    | 'agent_thinking'
    | 'tool_call'
    | 'tool_result'
    | 'subagent_spawned'
    | 'subagent_completed'
    | 'task_completed'
    | 'error'
    | 'pong';
  // Common fields
  timestamp?: number;
  agentId?: string;
  // text_delta
  delta?: string;
  // agent_thinking
  message?: string;
  // tool_call
  tool?: string;
  args?: Record<string, unknown>;
  toolCallId?: string;
  status?: 'started' | 'running' | 'completed' | 'failed';
  // tool_result
  result?: unknown;
  success?: boolean;
  // subagent events
  subagentId?: string;
  subagentType?: string;
  task?: string;
  // error
  error?: string;
  details?: string;
  // connection_established
  clientId?: string;
  sessionId?: string;
}
