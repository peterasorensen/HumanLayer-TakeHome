import { useState, useCallback } from 'react';
import { AgentState, Message, Subagent, ToolCall, WebSocketMessage } from '../types';

export function useAgentState() {
  const [state, setState] = useState<AgentState>({
    messages: [],
    subagents: [],
    isConnected: false,
    isProcessing: false,
  });

  const addMessage = useCallback((message: Omit<Message, 'id' | 'timestamp'>) => {
    setState((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          ...message,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
        },
      ],
    }));
  }, []);

  const updateLastMessage = useCallback((content: string) => {
    setState((prev) => {
      const messages = [...prev.messages];
      const lastMessage = messages[messages.length - 1];

      if (lastMessage && lastMessage.role === 'assistant') {
        messages[messages.length - 1] = {
          ...lastMessage,
          content: lastMessage.content + content,
        };
      }

      return { ...prev, messages };
    });
  }, []);

  const updateLastAssistantMessage = useCallback((content: string) => {
    setState((prev) => {
      const messages = [...prev.messages];
      // Find last assistant message index (compatible with older TS targets)
      let lastAssistantIndex = -1;
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].role === 'assistant') {
          lastAssistantIndex = i;
          break;
        }
      }

      if (lastAssistantIndex !== -1) {
        messages[lastAssistantIndex] = {
          ...messages[lastAssistantIndex],
          content,
          isStreaming: false,
        };
      } else {
        messages.push({
          id: crypto.randomUUID(),
          role: 'assistant',
          content,
          timestamp: Date.now(),
          isStreaming: false,
        });
      }

      return { ...prev, messages };
    });
  }, []);

  const setMessageStreaming = useCallback((messageId: string, isStreaming: boolean) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((msg) =>
        msg.id === messageId ? { ...msg, isStreaming } : msg
      ),
    }));
  }, []);

  const addToolCall = useCallback((messageId: string, toolCall: ToolCall) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((msg) =>
        msg.id === messageId
          ? {
              ...msg,
              toolCalls: [...(msg.toolCalls || []), toolCall],
            }
          : msg
      ),
    }));
  }, []);

  const updateToolCall = useCallback((messageId: string, toolCallId: string, update: Partial<ToolCall>) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((msg) =>
        msg.id === messageId
          ? {
              ...msg,
              toolCalls: msg.toolCalls?.map((tc) =>
                tc.id === toolCallId ? { ...tc, ...update } : tc
              ),
            }
          : msg
      ),
    }));
  }, []);

  const addSubagent = useCallback((subagent: Omit<Subagent, 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      subagents: [
        ...prev.subagents,
        {
          ...subagent,
          createdAt: Date.now(),
        },
      ],
    }));
  }, []);

  const updateSubagent = useCallback((subagentId: string, update: Partial<Subagent>) => {
    setState((prev) => ({
      ...prev,
      subagents: prev.subagents.map((sa) =>
        sa.id === subagentId ? { ...sa, ...update } : sa
      ),
    }));
  }, []);

  const toggleSubagentExpanded = useCallback((subagentId: string) => {
    setState((prev) => ({
      ...prev,
      subagents: prev.subagents.map((sa) =>
        sa.id === subagentId ? { ...sa, isExpanded: !sa.isExpanded } : sa
      ),
    }));
  }, []);

  const setConnected = useCallback((isConnected: boolean) => {
    setState((prev) => ({ ...prev, isConnected }));
  }, []);

  const setProcessing = useCallback((isProcessing: boolean) => {
    setState((prev) => ({ ...prev, isProcessing }));
  }, []);

  const handleWebSocketMessage = useCallback((wsMessage: WebSocketMessage) => {
    switch (wsMessage.type) {
      case 'connection_established':
        console.log('WebSocket connected:', wsMessage);
        break;

      case 'text_delta':
        // Stream text from orchestrator or subagent
        updateLastMessage(wsMessage.delta || '');
        break;

      case 'agent_thinking':
        // Show agent is processing
        setProcessing(true);
        break;

      case 'tool_call':
        // Handle tool call from backend
        if (wsMessage.toolCallId) {
          const lastMsg = state.messages[state.messages.length - 1];
          if (lastMsg?.role === 'assistant') {
            addToolCall(lastMsg.id, {
              id: wsMessage.toolCallId,
              name: wsMessage.tool || '',
              arguments: wsMessage.args || {},
              status: wsMessage.status === 'completed' ? 'success' : wsMessage.status === 'failed' ? 'error' : 'running',
              timestamp: wsMessage.timestamp || Date.now(),
            });
          }
        }
        break;

      case 'tool_result':
        // Update tool call with result
        if (wsMessage.toolCallId) {
          const lastMsg = state.messages[state.messages.length - 1];
          if (lastMsg?.role === 'assistant') {
            updateToolCall(lastMsg.id, wsMessage.toolCallId, {
              result: wsMessage.result,
              status: wsMessage.success === false ? 'error' : 'success',
            });
          }
        }
        break;

      case 'subagent_spawned':
        addSubagent({
          id: wsMessage.subagentId || crypto.randomUUID(),
          name: wsMessage.subagentType || 'Subagent',
          type: wsMessage.subagentType || 'unknown',
          status: 'running',
          currentTask: wsMessage.task,
          output: '',
          toolCalls: [],
        });
        break;

      case 'subagent_completed':
        updateSubagent(wsMessage.subagentId || '', {
          status: wsMessage.success ? 'completed' : 'error',
          output: typeof wsMessage.result === 'string' ? wsMessage.result : JSON.stringify(wsMessage.result),
        });
        break;

      case 'task_completed':
        setProcessing(false);
        break;

      case 'error':
        console.error('Agent error:', wsMessage.error, wsMessage.details);
        setProcessing(false);
        break;

      default:
        console.log('Unknown message type:', wsMessage.type, wsMessage);
    }
  }, [
    state.messages,
    updateLastMessage,
    addToolCall,
    updateToolCall,
    addSubagent,
    updateSubagent,
    setProcessing,
  ]);

  return {
    state,
    addMessage,
    updateLastMessage,
    updateLastAssistantMessage,
    setMessageStreaming,
    addToolCall,
    updateToolCall,
    addSubagent,
    updateSubagent,
    toggleSubagentExpanded,
    setConnected,
    setProcessing,
    handleWebSocketMessage,
  };
}
