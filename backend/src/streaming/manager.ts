import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import {
  StreamingClient,
  WebSocketEvent,
  ToolCallEvent,
  ToolResultEvent,
  TextDeltaEvent,
  SubagentSpawnedEvent,
  SubagentCompletedEvent,
  AgentThinkingEvent,
  ErrorEvent,
  TaskCompletedEvent,
} from '../agents/types.js';

export class StreamingManager {
  private clients: Map<string, StreamingClient> = new Map();

  constructor() {
    this.clients = new Map();
  }

  /**
   * Register a new WebSocket client
   */
  registerClient(ws: WebSocket, sessionId?: string): string {
    const clientId = uuidv4();
    const client: StreamingClient = {
      id: clientId,
      ws,
      sessionId,
    };

    this.clients.set(clientId, client);

    ws.on('close', () => {
      this.unregisterClient(clientId);
    });

    ws.on('error', (error) => {
      console.error(`WebSocket error for client ${clientId}:`, error);
      this.unregisterClient(clientId);
    });

    console.log(`Client ${clientId} registered. Total clients: ${this.clients.size}`);

    return clientId;
  }

  /**
   * Unregister a WebSocket client
   */
  unregisterClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      try {
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.close();
        }
      } catch (error) {
        console.error(`Error closing WebSocket for client ${clientId}:`, error);
      }
      this.clients.delete(clientId);
      console.log(`Client ${clientId} unregistered. Total clients: ${this.clients.size}`);
    }
  }

  /**
   * Send an event to all connected clients or specific session
   */
  private sendEvent(event: WebSocketEvent, sessionId?: string): void {
    const payload = JSON.stringify(event);

    this.clients.forEach((client) => {
      // If sessionId is specified, only send to clients in that session
      if (sessionId && client.sessionId !== sessionId) {
        return;
      }

      if (client.ws.readyState === WebSocket.OPEN) {
        try {
          client.ws.send(payload);
        } catch (error) {
          console.error(`Error sending event to client ${client.id}:`, error);
        }
      }
    });
  }

  /**
   * Emit a tool call event
   */
  emitToolCall(
    agentId: string,
    tool: string,
    args: Record<string, unknown>,
    toolCallId: string,
    status: 'started' | 'running' | 'completed' | 'failed' = 'started',
    sessionId?: string
  ): void {
    const event: ToolCallEvent = {
      type: 'tool_call',
      timestamp: Date.now(),
      agentId,
      tool,
      args,
      status,
      toolCallId,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Emit a tool result event
   */
  emitToolResult(
    agentId: string,
    tool: string,
    result: unknown,
    toolCallId: string,
    success: boolean = true,
    sessionId?: string
  ): void {
    const event: ToolResultEvent = {
      type: 'tool_result',
      timestamp: Date.now(),
      agentId,
      tool,
      result,
      toolCallId,
      success,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Emit a text delta event
   */
  emitTextDelta(agentId: string, delta: string, sessionId?: string): void {
    const event: TextDeltaEvent = {
      type: 'text_delta',
      timestamp: Date.now(),
      agentId,
      delta,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Emit a subagent spawned event
   */
  emitSubagentSpawned(
    agentId: string,
    subagentId: string,
    subagentType: string,
    task: string,
    sessionId?: string
  ): void {
    const event: SubagentSpawnedEvent = {
      type: 'subagent_spawned',
      timestamp: Date.now(),
      agentId,
      subagentId,
      subagentType: subagentType as any,
      task,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Emit a subagent completed event
   */
  emitSubagentCompleted(
    agentId: string,
    subagentId: string,
    task: string,
    result: any,
    success: boolean,
    sessionId?: string
  ): void {
    const event: SubagentCompletedEvent = {
      type: 'subagent_completed',
      timestamp: Date.now(),
      agentId,
      subagentId,
      task,
      result,
      success,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Emit an agent thinking event
   */
  emitAgentThinking(agentId: string, message: string, sessionId?: string): void {
    const event: AgentThinkingEvent = {
      type: 'agent_thinking',
      timestamp: Date.now(),
      agentId,
      message,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Emit an error event
   */
  emitError(agentId: string, error: string, details?: string, sessionId?: string): void {
    const event: ErrorEvent = {
      type: 'error',
      timestamp: Date.now(),
      agentId,
      error,
      details,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Emit a task completed event
   */
  emitTaskCompleted(agentId: string, result: string, success: boolean, sessionId?: string): void {
    const event: TaskCompletedEvent = {
      type: 'task_completed',
      timestamp: Date.now(),
      agentId,
      result,
      success,
    };

    this.sendEvent(event, sessionId);
  }

  /**
   * Get the number of connected clients
   */
  getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Get clients for a specific session
   */
  getSessionClients(sessionId: string): StreamingClient[] {
    return Array.from(this.clients.values()).filter((client) => client.sessionId === sessionId);
  }

  /**
   * Close all connections
   */
  closeAll(): void {
    this.clients.forEach((client) => {
      try {
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.close();
        }
      } catch (error) {
        console.error(`Error closing client ${client.id}:`, error);
      }
    });
    this.clients.clear();
  }
}

// Singleton instance
export const streamingManager = new StreamingManager();
