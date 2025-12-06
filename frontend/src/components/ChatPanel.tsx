import { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MessageCircle, Wifi, WifiOff } from 'lucide-react';
import { Message } from '../types';
import { MessageBubble } from './MessageBubble';
import clsx from 'clsx';

interface ChatPanelProps {
  messages: Message[];
  isConnected: boolean;
  isProcessing: boolean;
}

export function ChatPanel({ messages, isConnected, isProcessing }: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-dark-600 bg-dark-800/50 backdrop-blur-sm px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-cyan to-blue-500 flex items-center justify-center shadow-lg">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-100 glow-text">Agentic Codex</h1>
              <p className="text-xs text-gray-500">AI Coding Assistant</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isProcessing && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent-cyan/10 border border-accent-cyan/30"
              >
                <div className="w-2 h-2 bg-accent-cyan rounded-full animate-pulse" />
                <span className="text-xs text-accent-cyan font-medium">Processing</span>
              </motion.div>
            )}

            <div
              className={clsx(
                'flex items-center gap-2 px-3 py-1.5 rounded-full',
                isConnected
                  ? 'bg-green-500/10 border border-green-500/30'
                  : 'bg-red-500/10 border border-red-500/30'
              )}
            >
              {isConnected ? (
                <Wifi className="w-4 h-4 text-green-400" />
              ) : (
                <WifiOff className="w-4 h-4 text-red-400" />
              )}
              <span className={clsx('text-xs font-medium', isConnected ? 'text-green-400' : 'text-red-400')}>
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin px-6 py-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-12"
            >
              <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-accent-cyan/20 to-blue-500/20 border border-accent-cyan/30 flex items-center justify-center">
                <MessageCircle className="w-10 h-10 text-accent-cyan" />
              </div>
              <h2 className="text-2xl font-bold text-gray-100 mb-2">Welcome to Agentic Codex</h2>
              <p className="text-gray-400 max-w-md mx-auto">
                Your AI-powered coding assistant. Start a conversation to get help with coding tasks,
                debugging, or general programming questions.
              </p>
            </motion.div>
          ) : (
            messages.map((message) => <MessageBubble key={message.id} message={message} />)
          )}
        </div>
      </div>
    </div>
  );
}
