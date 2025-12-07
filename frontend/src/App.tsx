import { useCallback, useEffect, useState } from 'react';
import { ChatPanel } from './components/ChatPanel';
import { SubagentSidebar } from './components/SubagentSidebar';
import { InputBar } from './components/InputBar';
import { useWebSocket } from './hooks/useWebSocket';
import { useAgentState } from './hooks/useAgentState';

const API_BASE = '/api';

function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(true);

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
  const createSession = useCallback(async () => {
    setIsCreatingSession(true);
    setSessionError(null);

    try {
      const res = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workingDirectory: '/' }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const data = await res.json();
      setSessionId(data.sessionId);
      console.log('Session created:', data.sessionId);
    } catch (error) {
      console.error('Failed to create session:', error);
      setSessionError('Failed to connect to backend. Make sure the server is running on port 3001.');
    } finally {
      setIsCreatingSession(false);
    }
  }, []);

  useEffect(() => {
    createSession();
  }, [createSession]);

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
          {sessionError ? (
            <div className="border-t border-dark-600 bg-dark-800/50 backdrop-blur-sm p-4">
              <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 bg-red-900/20 border border-red-500/30 rounded-xl p-4">
                <p className="text-red-400 text-sm">{sessionError}</p>
                <button
                  onClick={createSession}
                  disabled={isCreatingSession}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  {isCreatingSession ? 'Connecting...' : 'Retry'}
                </button>
              </div>
            </div>
          ) : (
            <InputBar
              onSend={handleSendMessage}
              onSpawnSubagent={handleSpawnSubagent}
              disabled={state.isProcessing || !sessionId}
              isProcessing={state.isProcessing}
              placeholder={
                isCreatingSession
                  ? "Connecting to backend..."
                  : sessionId
                  ? "Ask me anything about coding..."
                  : "Waiting for session..."
              }
            />
          )}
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
