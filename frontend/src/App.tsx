import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatPanel } from './components/ChatPanel';
import { SubagentSidebar } from './components/SubagentSidebar';
import { InputBar } from './components/InputBar';
import { useWebSocket } from './hooks/useWebSocket';
import { useAgentState } from './hooks/useAgentState';

const API_BASE = '/api';

function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionCreatedRef = useRef(false);

  const {
    state,
    addMessage,
    updateLastAssistantMessage,
    toggleSubagentExpanded,
    setConnected,
    setProcessing,
    handleWebSocketMessage,
  } = useAgentState();

  // Create session on mount
  useEffect(() => {
    if (sessionCreatedRef.current) return;
    sessionCreatedRef.current = true;

    const createSession = async () => {
      try {
        const res = await fetch(`${API_BASE}/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workingDirectory: process.cwd?.() || '/' }),
        });
        const data = await res.json();
        setSessionId(data.sessionId);
        console.log('Session created:', data.sessionId);
      } catch (error) {
        console.error('Failed to create session:', error);
      }
    };

    createSession();
  }, []);

  const wsUrl = sessionId
    ? `ws://localhost:3001?sessionId=${sessionId}`
    : 'ws://localhost:3001';

  const handleMessage = useCallback(
    (message: any) => {
      handleWebSocketMessage(message);
    },
    [handleWebSocketMessage]
  );

  const handleOpen = useCallback(() => {
    setConnected(true);
  }, [setConnected]);

  const handleClose = useCallback(() => {
    setConnected(false);
  }, [setConnected]);

  const { sendMessage } = useWebSocket({
    url: wsUrl,
    onMessage: handleMessage,
    onOpen: handleOpen,
    onClose: handleClose,
    autoReconnect: true,
    reconnectInterval: 3000,
  });

  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!sessionId) {
        console.error('No session ID');
        return;
      }

      addMessage({
        role: 'user',
        content,
      });

      setProcessing(true);

      try {
        const res = await fetch(`${API_BASE}/sessions/${sessionId}/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ task: content }),
        });
        const data = await res.json();

        if (data.result) {
          updateLastAssistantMessage(data.result);
        }
      } catch (error) {
        console.error('Failed to execute task:', error);
        addMessage({
          role: 'assistant',
          content: 'Sorry, there was an error processing your request.',
        });
      } finally {
        setProcessing(false);
      }
    },
    [sessionId, addMessage, setProcessing, updateLastAssistantMessage]
  );

  const handleSpawnSubagent = useCallback(() => {
    sendMessage({
      type: 'spawn_subagent',
      data: {
        name: 'Custom Subagent',
        type: 'custom',
      },
    });
  }, [sendMessage]);

  return (
    <div className="h-screen w-screen overflow-hidden bg-dark-900">
      <div className="h-full flex">
        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <ChatPanel
            messages={state.messages}
            isConnected={state.isConnected}
            isProcessing={state.isProcessing}
          />
          <InputBar
            onSend={handleSendMessage}
            onSpawnSubagent={handleSpawnSubagent}
            disabled={state.isProcessing || !sessionId}
            isProcessing={state.isProcessing}
            placeholder={sessionId ? "Ask me anything about coding..." : "Initializing session..."}
          />
        </div>

        {/* Subagent Sidebar */}
        <SubagentSidebar
          subagents={state.subagents}
          onToggleSubagentExpanded={toggleSubagentExpanded}
        />
      </div>
    </div>
  );
}

export default App;
