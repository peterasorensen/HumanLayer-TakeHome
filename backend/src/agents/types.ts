import { CoreMessage, CoreTool } from 'ai';

export type SubagentType = 'file-explorer' | 'code-editor' | 'shell-executor' | 'researcher';

export interface AgentConfig {
  id: string;
  type: 'orchestrator' | SubagentType;
  model: string;
  systemPrompt: string;
  tools: Record<string, CoreTool>;
  maxSteps?: number;
}

export interface SubagentTask {
  id: string;
  type: SubagentType;
  task: string;
  context?: string;
  parentAgentId: string;
}

export interface SubagentResult {
  id: string;
  task: string;
  success: boolean;
  result: string;
  error?: string;
  toolCalls: ToolCallRecord[];
  fullConversation: CoreMessage[];
}

export interface ReducedContext {
  subagentId: string;
  task: string;
  keyFindings: string[];
  fileChanges: FileChange[];
  errorsEncountered: string[];
  summary: string;
  originalTokenCount: number;
  reducedTokenCount: number;
}

export interface FileChange {
  path: string;
  action: 'created' | 'modified' | 'deleted' | 'read';
  summary?: string;
}

export interface ToolCallRecord {
  tool: string;
  args: Record<string, unknown>;
  result: unknown;
  timestamp: number;
  agentId: string;
}

// WebSocket Event Types
export type WebSocketEventType =
  | 'tool_call'
  | 'tool_result'
  | 'text_delta'
  | 'subagent_spawned'
  | 'subagent_completed'
  | 'agent_thinking'
  | 'error'
  | 'task_completed';

export interface BaseWebSocketEvent {
  type: WebSocketEventType;
  timestamp: number;
  agentId: string;
}

export interface ToolCallEvent extends BaseWebSocketEvent {
  type: 'tool_call';
  tool: string;
  args: Record<string, unknown>;
  status: 'started' | 'running' | 'completed' | 'failed';
  toolCallId: string;
}

export interface ToolResultEvent extends BaseWebSocketEvent {
  type: 'tool_result';
  tool: string;
  result: unknown;
  toolCallId: string;
  success: boolean;
}

export interface TextDeltaEvent extends BaseWebSocketEvent {
  type: 'text_delta';
  delta: string;
}

export interface SubagentSpawnedEvent extends BaseWebSocketEvent {
  type: 'subagent_spawned';
  subagentId: string;
  subagentType: SubagentType;
  task: string;
}

export interface SubagentCompletedEvent extends BaseWebSocketEvent {
  type: 'subagent_completed';
  subagentId: string;
  task: string;
  result: ReducedContext;
  success: boolean;
}

export interface AgentThinkingEvent extends BaseWebSocketEvent {
  type: 'agent_thinking';
  message: string;
}

export interface ErrorEvent extends BaseWebSocketEvent {
  type: 'error';
  error: string;
  details?: string;
}

export interface TaskCompletedEvent extends BaseWebSocketEvent {
  type: 'task_completed';
  result: string;
  success: boolean;
}

export type WebSocketEvent =
  | ToolCallEvent
  | ToolResultEvent
  | TextDeltaEvent
  | SubagentSpawnedEvent
  | SubagentCompletedEvent
  | AgentThinkingEvent
  | ErrorEvent
  | TaskCompletedEvent;

// Streaming Manager Types
export interface StreamingClient {
  id: string;
  ws: import('ws').WebSocket;
  sessionId?: string;
}

export interface AgentExecutionContext {
  agentId: string;
  sessionId: string;
  messages: CoreMessage[];
  toolCallHistory: ToolCallRecord[];
  subagentResults: ReducedContext[];
}

// Tool Definition Types
export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

// Configuration
export interface ServerConfig {
  port: number;
  anthropicApiKey: string;
  orchestratorModel: string;
  subagentModel: string;
  contextReducerModel: string;
  maxContextTokens: number;
  enableContextReduction: boolean;
}
